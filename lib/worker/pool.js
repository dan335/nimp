// Runs jobs in a few web workers.  Workers are started when they are needed.

import { Jimp } from "jimp";
import { pack, unpack, packInputs, packSettings, unpackFields } from './transfer.js';

const START_TIMEOUT = 20000;

// jobs that didn't run because workers don't work in this browser
class NoWorkerError extends Error {}

let startWorker = null;
let isBroken = false;
let workers = [];
let queue = [];


function getMaxWorkers() {
  // each one needs memory for its images, and leave some cpu for the page
  return Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
}


// nodes run in the page until this is called
export function setWorkerStarter(callback) {
  startWorker = callback;
}


export function hasWorkers() {
  return Boolean(startWorker) && !isBroken && typeof Worker !== 'undefined';
}


function breakPool(error) {
  console.error('Could not start web worker.  Running nodes in the page.', error);
  isBroken = true;
  const jobs = queue.concat(workers.map(w => w.job).filter(job => job));
  workers.forEach(w => {
    clearTimeout(w.timer);
    w.worker.terminate();
  });
  workers = [];
  queue = [];
  jobs.forEach(job => job.reject(new NoWorkerError()));
}


function addWorker() {
  const w = { worker: null, job: null, isReady: false, timer: null };
  w.worker = startWorker();
  w.timer = setTimeout(() => breakPool('timeout'), START_TIMEOUT);

  w.worker.onmessage = event => {
    if (event.data.isReady) {
      clearTimeout(w.timer);
      w.isReady = true;
    } else {
      const job = w.job;
      w.job = null;
      if (event.data.error) {
        job.reject(new Error(event.data.error));
      } else {
        job.resolve(event.data.result);
      }
    }
    next();
  };

  w.worker.onerror = event => {
    event.preventDefault();
    if (!w.isReady) {
      breakPool(event.message);
      return;
    }
    // crashed.  a new one is started for the next job
    workers = workers.filter(other => other != w);
    w.worker.terminate();
    if (w.job) w.job.reject(new Error(event.message || 'Web worker crashed'));
    next();
  };

  w.worker.onmessageerror = () => {
    w.worker.onerror({ preventDefault() {}, message: 'Could not read result' });
  };

  workers.push(w);
}


function next() {
  workers.forEach(w => {
    if (w.isReady && !w.job && queue.length) {
      const job = queue.shift();
      w.job = job;
      try {
        // read at the last moment, so it's never out of date
        w.worker.postMessage(job.createMessage());
      } catch (error) {
        w.job = null;
        job.reject(error);
      }
    }
  });

  const numStarting = workers.filter(w => !w.isReady).length;
  if (queue.length > numStarting && workers.length < getMaxWorkers()) {
    try {
      addWorker();
    } catch (error) {
      breakPool(error);
      return;
    }
    next();
  }
}


function addJob(createMessage) {
  return new Promise((resolve, reject) => {
    queue.push({ createMessage, resolve, reject });
    next();
  });
}


// run node in a worker and copy what changed to node
export async function runInWorker(node) {
  try {
    const fields = await addJob(() => {
      node.onRunStart();
      return {
        type: 'run',
        className: node.className,
        settings: packSettings(node),
        inputs: packInputs(node)
      };
    });
    unpackFields(node, fields);
    return true;
  } catch (error) {
    if (error instanceof NoWorkerError) return false;
    throw error;
  }
}


// load an image from a url or data url
export async function readImage(url) {
  if (hasWorkers()) {
    try {
      return unpack(await addJob(() => ({ type: 'read', url: new URL(url, window.location.href).href })));
    } catch (error) {
      if (!(error instanceof NoWorkerError)) throw error;
    }
  }
  return Jimp.read(url);
}


// returns the bytes of an image file
export async function encodeImage(image, mime) {
  if (hasWorkers()) {
    try {
      return await addJob(() => ({ type: 'encode', image: pack(image), mime }));
    } catch (error) {
      if (!(error instanceof NoWorkerError)) throw error;
    }
  }
  return image.getBuffer(mime);
}
