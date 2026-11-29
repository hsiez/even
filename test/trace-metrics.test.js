import test from 'node:test';
import assert from 'node:assert/strict';
import { traceMetrics } from '../src/trace-metrics.js';

const span = (spanId, name, attributes = {}, parentSpanId) => ({spanId, name, attributes, parentSpanId});
test('finds the owning activation rather than a sorted child session and counts unique recorded attempts', () => {
  const parent = span('parent', 'invoke_agent root', {'gen_ai.operation.name': 'invoke_agent', 'agent.name': 'Root', 'agent.run.id': 'z-root'}, 'channel');
  const child = span('child', 'invoke_agent child', {'gen_ai.operation.name': 'invoke_agent', 'agent.run.id': 'a-child'}, 'dispatch');
  const step = span('step', 'agent.step', {'agent.usage.input_tokens': '0', 'agent.usage.output_tokens': 12, 'gen_ai.usage.gateway_cost': 0}, 'parent');
  const metrics = traceMetrics([child, span('channel', 'channel'), parent, span('dispatch', 'execute_tool', {}, 'parent'), step, step, span('retry', 'agent.step', {'agent.step.index': 0, 'agent.step.attempt': 1, 'agent.usage.input_tokens': 20, 'gen_ai.usage.cost': '0.001'}, 'child'), span('model', 'chat', {'agent.usage.output_tokens': 500}, 'step')]);
  assert.equal(metrics.primarySessionId, 'z-root');
  assert.equal(metrics.primaryAgentName, 'Root');
  assert.equal(metrics.stepCount, 2);
  assert.deepEqual(metrics.usageCoverage, {inputTokens: 2, outputTokens: 1, costUsd: 2});
});

test('keeps missing and ambiguous owners unknown and rejects invalid recorded usage', () => {
  const root = id => span(id, 'invoke_agent', {'gen_ai.operation.name': 'invoke_agent', 'agent.run.id': id});
  assert.equal(traceMetrics([root('a'), root('b')]).primarySessionId, undefined);
  assert.equal(traceMetrics([span('orphan', 'agent.step')]).primarySessionId, undefined);
  const metrics = traceMetrics([span('bad', 'agent.step', {'agent.usage.input_tokens': '', 'agent.usage.output_tokens': -1, 'gen_ai.usage.cost': Infinity})]);
  assert.deepEqual(metrics.usageCoverage, {inputTokens: 0, outputTokens: 0, costUsd: 0});
  assert.equal(traceMetrics([span('cycle', 'invoke_agent', {'gen_ai.operation.name':'invoke_agent'}, 'cycle')]).primarySessionId, undefined);
});
