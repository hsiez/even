import { parentPort, workerData } from 'node:worker_threads';
import { loadEve } from '../eve-adapter.js';
import { openTraceSearchIndex } from './index.js';

let index;
async function initialize() {
  const adapter = await loadEve(workerData.project);
  const modules = await Promise.all([
    adapter.internal('tracing/local/trace-reader.js'),
    adapter.internal('tracing/local/trace-summary.js'),
    adapter.internal('tracing/local/trace-operations.js'),
  ]);
  return openTraceSearchIndex(
    adapter.project,
    adapter.traceSources(),
    Object.assign({}, ...modules)
  );
}
let queue = Promise.resolve();
parentPort.on('message', ({ id, options }) => {
  queue = queue.then(async () => {
    try {

      index ??= await initialize();
      parentPort.postMessage({ id, result: await index.search(options) });
    } catch (error) {
      parentPort.postMessage({
        id,
        error: { message: error.message, status: error.status ?? 503 },
      });
    }
  });
});
