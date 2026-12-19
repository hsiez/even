import { summarizeTrace } from "./trace-metrics.js";

export function createTraceReader(internal) {
  const stores = new Map();
  const pending = new Map();

  const helpers = () => Promise.all([
    internal('cli/dev/tui/traces/trace-store.js'),
    internal('instrumentation/tracing/local/trace-summary.js'),
    internal('instrumentation/tracing/local/trace-query.js'),
  ]);
  return async (appRoot, requestedId, sessionId) => {

    if (requestedId !== undefined && !/^[a-f0-9]{32}$/.test(requestedId)) return undefined;
    const [{ createTraceStore }, summaryHelpers, { queryLocalTraceSummaries }] = await helpers();
    const { summarizeLocalTrace } = summaryHelpers;
    let store = stores.get(appRoot);
    if (!store) {
      store = createTraceStore({ appRoot });
      stores.set(appRoot, store);
    }

    const operation = (pending.get(appRoot) ?? Promise.resolve()).then(async () => {
      if (requestedId !== undefined) {
        const trace = await store.read(requestedId);
        return trace && {
          ...trace,
          ...summarizeTrace(requestedId, trace.spans, summaryHelpers),
        };
      }
      const traces = [];
      for (const { traceId } of await store.list()) {
        const trace = await store.read(traceId);
        if (trace) traces.push(trace);
      }
      if (sessionId === undefined) return traces;
      const summaries = traces.map(trace => summarizeLocalTrace(trace.traceId, trace.spans));
      const { matches } = queryLocalTraceSummaries(summaries, {
        sessionId, limit: summaries.length, sortBy: 'latest',
      });
      const byId = new Map(traces.map(trace => [trace.traceId, trace]));
      return matches.map(summary => byId.get(summary.traceId));
    });
    const settled = operation.then(() => {}, () => {});
    pending.set(appRoot, settled);
    try {
      return await operation;
    } finally {
      if (pending.get(appRoot) === settled) pending.delete(appRoot);
    }
  };
}
