const number = (value) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
};
const text = (value) => typeof value === 'string' && value.length ? value : undefined;

export function traceMetrics(spans, helpers = {}) {
  const unique = [...new Map(spans.map(span => [span.spanId, span])).values()];
  const byId = new Map(unique.map(span => [span.spanId, span]));
  const isActivation = helpers.isAgentTurnSpan ?? (span => span.attributes?.['gen_ai.operation.name'] === 'invoke_agent');
  const activations = unique.filter(isActivation);
  const roots = activations.filter(span => {
    const visited = new Set([span.spanId]);
    let parent = byId.get(span.parentSpanId);
    while (parent) {
      if (visited.has(parent.spanId) || isActivation(parent)) return false;
      visited.add(parent.spanId);
      parent = byId.get(parent.parentSpanId);
    }
    return true;
  });
  const owner = roots.length === 1 ? roots[0] : undefined;
  const steps = unique.filter(span => span.name === 'agent.step');
  const cost = helpers.localTraceSpanCostUsd ?? (span => number(span.attributes['gen_ai.usage.gateway_cost']) ?? number(span.attributes['gen_ai.usage.cost']));
  return {
    primarySessionId: text(owner?.attributes['agent.run.id']) ?? text(owner?.attributes['agent.session.id']),
    primaryAgentName: text(owner?.attributes['agent.name']),
    stepCount: steps.length,
    usageCoverage: {
      inputTokens: steps.filter(span => number(span.attributes['agent.usage.input_tokens']) !== undefined).length,
      outputTokens: steps.filter(span => number(span.attributes['agent.usage.output_tokens']) !== undefined).length,
      costUsd: steps.filter(span => cost(span) !== undefined).length,
    },
  };
}

export function summarizeTrace(traceId, spans, helpers) {
  const summary = { ...helpers.summarizeLocalTrace(traceId, spans), ...traceMetrics(spans, helpers) };
  const title = spans
    .map((span) => span.attributes['agent.session.title'])
    .find((value) => typeof value === 'string' && value.length);
  const firstError = spans.find((span) => span.statusCode === 2);
  if (firstError)
    summary.firstError = { spanId: firstError.spanId, name: firstError.name };
  summary.label = (
    title ??
    spans.find((span) => !span.parentSpanId)?.name ??
    traceId
  ).slice(0, 256);
  return summary;
}
