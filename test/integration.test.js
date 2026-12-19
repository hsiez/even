import { checkResponse, checkSchema } from './helpers/contract.js';
import { fork } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, symlink, rm, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { loadEve } from '../src/eve-adapter.js';
import { createEveClient } from '../src/eve-client.js';
import { startRuntime } from '../src/runtime.js';
import { startServer } from '../src/server.js';

test('real Eve delivers messages, replays events and records traces through HTTP', {
  skip: !process.env.EVE_LENS_TEST_NODE_MODULES,
  timeout: 120000,
}, async t => {
  const project = await mkdtemp(join(tmpdir(), 'eve-lens-contract-'));

  await cp(new URL('./fixtures/project/', import.meta.url), project, { recursive: true });
  await symlink(resolve(process.env.EVE_LENS_TEST_NODE_MODULES), join(project, 'node_modules'));
  const server = await startServer(await loadEve(project));
  t.after(async () => {
    await server.close();
    await rm(project, { recursive: true, force: true });
  });
  const headers = { authorization: 'Bearer ' + server.token, 'content-type': 'application/json' };
  const post = (path, value) => fetch(server.url + path, { method: 'POST', headers, body: JSON.stringify(value) });
  const created = await post('/api/v1/sessions', {});
  const session = await created.json();
  assert.equal(created.status, 201, JSON.stringify(session));
  checkResponse('/sessions', 'post', created.status, session);
  const competing = startRuntime(project);
  try {
    assert.equal((await competing.ready).ownership, 'attached');
    const file = { filename: 'test.txt', mediaType: 'text/plain', size: 12 };
    assert.deepEqual(await competing.preflightAttachments({ files: [file], textParts: 1 }), { accepted: true });
  } finally {
    await competing.close();
  }
  const foreign = await post('/api/v1/sessions/not-owned/messages', { message: 'hello' });
  assert.equal(foreign.status, 404);
  const base = '/api/v1/sessions/' + session.id;
  const sent = await post(base + '/messages', { message: 'hello' });
  assert.equal(sent.status, 202);
  checkResponse('/sessions/{sessionId}/messages', 'post', sent.status, await sent.json());
  const controller = new AbortController();
  const response = await fetch(server.url + base + '/events', { headers, signal: controller.signal });
  assert.equal(response.status, 200);
  let text = '';
  for await (const bytes of response.body) {
    text += new TextDecoder().decode(bytes);
    if (text.includes('"type":"delivery.settled"')) break;
  }
  controller.abort();
  for (const match of text.matchAll(/^data: (.+)$/gm)) checkSchema('EveEvent', JSON.parse(match[1]));
  assert.ok(text.includes('Eve Lens fixture reply'));
  const ids = [...text.matchAll(/^id: (.+)$/gm)].map(match => match[1]);
  assert.ok(ids.length > 3);
  const replay = await fetch(server.url + base + '/events?follow=false', {
    headers: { ...headers, 'last-event-id': ids[1] },
  });
  const replayText = await replay.text();
  assert.ok(replayText.startsWith('id: ' + ids[2] + '\n'));
  assert.ok(replayText.includes('"type":"delivery.settled"'));
  await t.waitFor(async () => {
    const traces = await (await fetch(server.url + '/api/v1/agents/root/traces', { headers })).json();
    checkResponse('/agents/{agentId}/traces', 'get', 200, traces);
    return traces.traces.some(trace => trace.conversationIds.includes(session.id));
  }, { timeout: 5000 });

  const reloadUrl = server.url + '/api/v1/agents/root/reloads';
  const baseline = await (await fetch(reloadUrl, { headers })).json();
  checkResponse('/agents/{agentId}/reloads', 'get', 200, baseline);
  assert.equal(baseline.available, true);
  assert.deepEqual(baseline.reloads, []);
  const agentPath = join(project, 'agent/agent.js');
  const source = await readFile(agentPath, 'utf8');
  await writeFile(agentPath, source.replaceAll('Eve Lens fixture reply', 'Eve Lens fixture reply after reload'));
  let observed;
  for (let attempt = 0; attempt < 100; attempt++) {
    observed = await (await fetch(reloadUrl, { headers })).json();
    if (observed.reloads.length) break;
    await delay(100);
  }
  checkResponse('/agents/{agentId}/reloads', 'get', 200, observed);
  assert.equal(observed.reloads.length, 1, JSON.stringify(observed));
  assert.equal(observed.reloads[0].type, 'agent.reloaded');
  assert.equal((await (await fetch(reloadUrl, { headers })).json()).reloads.length, 1);
});

async function policyFixture(t) {
  const project = await mkdtemp(join(tmpdir(), 'eve-lens-policy-'));
  const runtimes = [];
  t.after(async () => {
    for (const runtime of runtimes.reverse()) await runtime.close();
    await rm(project, { recursive: true, force: true });
  });
  await cp(new URL('./fixtures/project/', import.meta.url), project, { recursive: true });
  await symlink(resolve(process.env.EVE_LENS_TEST_NODE_MODULES), join(project, 'node_modules'));
  const path = join(project, 'agent/channels/eve.js');
  const source = await readFile(path, 'utf8');
  const channel = limit => source.replace('auth: localDev()', 'auth: localDev(), uploadPolicy: { maxBytes: ' + limit + ' }');
  return { project, runtimes, setLimit: limit => writeFile(path, channel(limit)) };
}

function checkUpload(runtime, size) {
  return runtime.preflightAttachments({
    files: [{ filename: 'file.txt', mediaType: 'text/plain', size }], textParts: 1,
  });
}

test('attached clients share the live Eve upload limit across environment differences and reloads', {
  skip: !process.env.EVE_LENS_TEST_NODE_MODULES,
  timeout: 30000,
}, async t => {
  const { project, runtimes, setLimit } = await policyFixture(t);
  await setLimit('Number(process.env.TEST_UPLOAD_BYTES)');
  for (const limit of ['2', '1024']) {
    const runtime = startRuntime(project, {
      fork: (file, args, options) => fork(file, args, { ...options, env: { ...process.env, TEST_UPLOAD_BYTES: limit } }),
    });
    runtimes.push(runtime);
    assert.equal((await runtime.ready).ownership, limit === '2' ? 'started' : 'attached');
  }
  for (const runtime of runtimes) {
    assert.deepEqual(await checkUpload(runtime, 2), { accepted: true });
    await assert.rejects(checkUpload(runtime, 12), { status: 413 });
  }
  await setLimit('12');
  await t.waitFor(async () => (await checkUpload(runtimes[1], 12)).accepted, { timeout: 10000 });
  for (const runtime of runtimes) {
    assert.deepEqual(await checkUpload(runtime, 12), { accepted: true });
    await assert.rejects(checkUpload(runtime, 13), { status: 413 });
  }
});

test('a standalone Eve server enforces its own upload policy at send time', {
  skip: !process.env.EVE_LENS_TEST_NODE_MODULES,
  timeout: 30000,
}, async t => {
  const { project, runtimes, setLimit } = await policyFixture(t);
  await setLimit('2');
  const adapter = await loadEve(project);
  const { createInProcessDevelopmentServer } = await adapter.internal('cli/dev/in-process-dev.js');
  const server = createInProcessDevelopmentServer(adapter.project, { host: '127.0.0.1', port: 0, existing: 'reject', developmentExtensions: { enabled: [] } });
  runtimes.push(server);
  await server.start();
  const peer = startRuntime(project);
  runtimes.push(peer);
  const ready = await peer.ready;
  assert.equal(ready.ownership, 'attached');
  const result = await checkUpload(peer, 5);
  assert.deepEqual(result, { accepted: true, deferred: true });
  checkResponse('/agents/{agentId}/attachments/preflight', 'post', 200, result);
  const client = await createEveClient(adapter, ready);
  const response = await client.fetch('/eve/v1/session', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ message: [{ type: 'file', filename: 'file.txt', mediaType: 'text/plain', data: 'data:text/plain;base64,SGVsbG8=' }] }),
  });
  assert.equal(response.status, 413);
  assert.equal((await response.json()).violations[0].limit, 2);
});
