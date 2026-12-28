// Runs nodes outside of the page, so that the page doesn't freeze.
// Uses the same node classes as the page.

import { createElement } from './environment.js';
import { Jimp } from "jimp";
import functions from '../functions.js';
import { pack, unpack, unpackInputs, unpackFields, packResult } from './transfer.js';


const fakeGraph = {
  svg: createElement(),
  viewedNode: null
};


function runNode(job, transfer) {
  const NodeClass = functions.getClassFromName(job.className);
  const node = new NodeClass(job.className, fakeGraph, 0, 0, {});
  unpackFields(node, job.settings);
  unpackInputs(node, job.inputs);

  // called instead of showing the image and running children
  let isFinished = false;
  node.onFinished = () => {
    isFinished = true;
  };

  node.run(null);
  if (!isFinished) {
    throw new Error(job.className + ' did not finish');
  }
  delete node.onFinished;

  return packResult(node, job.settings, transfer);
}


async function encodeImage(job, transfer) {
  const buffer = new Uint8Array(await unpack(job.image).getBuffer(job.mime));
  transfer.push(buffer.buffer);
  return buffer;
}


async function readImage(job, transfer) {
  return pack(await Jimp.read(job.url), transfer);
}


const jobTypes = {
  run: runNode,
  encode: encodeImage,
  read: readImage
};


self.onmessage = async event => {
  const job = event.data;
  const transfer = [];

  try {
    const result = await jobTypes[job.type](job, transfer);
    self.postMessage({ result }, transfer);
  } catch (error) {
    self.postMessage({ error: String(error && error.stack || error) });
  }
};

self.postMessage({ isReady: true });
