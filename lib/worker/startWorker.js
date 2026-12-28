// Not imported by pool.js, because the worker itself also contains pool.js and
// would then contain itself.  See setWorkerStarter() in pool.js.
export default function startWorker() {
  return new Worker(new URL('./worker.js', import.meta.url));
}
