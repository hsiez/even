import test from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from '../src/server.js';
import { createSessions } from '../src/sessions.js';

function fixture() {
  const calls = [];
  let starts = 0;
  const client = {
    sessions: { attach: id => ({ id }) },
    async fetch(path, options) {
      const body = options.body === undefined ? undefined : await new Response(options.body).text();
      calls.push({ path, ...options, body });
      if (path === '/eve/v1/session') return Response.json({ sessionId: 'owned', deliveryId: 'delivery' }, { status: 202 });
      return Response.json({ sessionId: 'owned', deliveryId: 'command' }, { status: 202 });
    },
  };
  const adapter = {
    selectAgent(id) {
      if (!['support', 'research'].includes(id)) throw Object.assign(new Error('Unknown agent'), { status: 400 });
      return { id, appRoot: '/fixture/' + id };
    },
    async internal(path) {
      if (path === 'client/index.js') return { Client: class { constructor() { return client; } } };
      if (path.endsWith('client-options.js')) return { resolveLocalDevelopmentClientOptions: options => options };
      return { resolveLinkedDevelopmentOidcToken: async () => '' };
    },
  };
  const sessions = createSessions(adapter, { runtimeFactory: () => { starts++; return { alive: true, ready: Promise.resolve({ url: 'http://127.0.0.1:1', ownership: 'owned' }), close: async () => {} }; } });
  return { adapter, sessions, calls, client, starts: () => starts };
}

test('native session routes are scoped to their agent and this launch before starting runtimes', async t => {
  const { sessions, calls, starts } = fixture();
  t.after(() => sessions.close());
  await assert.rejects(sessions.forward('support', '/eve/v1/session/foreign/stream', { method: 'GET' }), { status: 404 });
  await assert.rejects(sessions.forward('support', '/eve/v1/dev/runtime-artifacts', { method: 'GET' }), { status: 404 });
  assert.equal(starts(), 0);
  await sessions.forward('support', '/eve/v1/session', { method: 'POST' });
  assert.deepEqual(sessions.list(), [{ id: 'owned', agentId: 'support' }]);
  await assert.rejects(sessions.forward('research', '/eve/v1/session/owned/stream', { method: 'GET' }), { status: 404 });
  assert.equal(starts(), 1);
  const path = '/eve/v1/session/owned/descendants/stream?children=%5B%5D&startIndex=5';
  await sessions.forward('support', path, { method: 'GET' });
  assert.equal(calls.at(-1).path, path);
});

test('playground proxy authenticates, preserves native framing and headers, and strips credentials', async t => {
  const { adapter, sessions, calls, client } = fixture();
  const server = await startServer(adapter, { sessions });
  t.after(() => server.close());
  const path = '/api/v1/agents/support/eve/v1/session';
  const headers = { authorization: 'Bearer ' + server.token, 'content-type': 'application/json' };
  assert.equal((await fetch(server.url + path, { method: 'POST' })).status, 401);
  assert.equal((await fetch(server.url + path, { method: 'POST', headers: { ...headers, origin: 'https://attacker.example' }, body: '{}' })).status, 403);
  assert.equal(calls.length, 0);
  const created = await fetch(server.url + path, { method: 'POST', headers, body: JSON.stringify({ message: 'Hello' }) });
  assert.equal(created.status, 202);
  assert.deepEqual(await created.json(), { sessionId: 'owned', deliveryId: 'delivery' });
  assert.deepEqual(calls[0].headers, { 'content-type': 'application/json' });
  assert.equal(calls[0].body, '{"message":"Hello"}');
  client.fetch = async (path, options) => {
    calls.push({ path, ...options });
    return new Response('{"$eve":"position","next":8}\n', { headers: {
      'content-type': 'application/x-ndjson', 'x-eve-stream-version': '27', 'x-eve-stream-format': 'ndjson',
      'x-eve-stream-tail-index': '7', 'x-eve-observation-key': 'fixture-provenance',
      'set-cookie': 'upstream=secret', authorization: 'Bearer runtime-secret',
    } });
  };
  const stream = await fetch(server.url + path + '/owned/descendants/stream?startIndex=4&includeTailIndex=1&children=%5B%5D', { headers });
  assert.equal(stream.headers.get('x-eve-stream-version'), '27');
  assert.equal(stream.headers.get('x-eve-stream-tail-index'), '7');
  assert.equal(stream.headers.get('x-eve-observation-key'), 'fixture-provenance');
  assert.equal(stream.headers.get('set-cookie'), null);
  assert.equal(stream.headers.get('authorization'), null);
  assert.equal(await stream.text(), '{"$eve":"position","next":8}\n');
  assert.equal(calls.at(-1).path, '/eve/v1/session/owned/descendants/stream?startIndex=4&includeTailIndex=1&children=%5B%5D');
});

test('proxy forwards answer/control payloads and Eve failures without accepting redirects', async t => {
  const { adapter, sessions, calls, client } = fixture();
  const server = await startServer(adapter, { sessions });
  t.after(() => server.close());
  const base = server.url + '/api/v1/agents/support/eve/v1/session';
  const headers = { authorization: 'Bearer ' + server.token, 'content-type': 'application/json' };
  const post = (suffix, value) => fetch(base + suffix, { method: 'POST', headers, body: JSON.stringify(value) });
  await (await post('', {})).body.cancel();
  for (const [suffix, value] of [
    ['/owned', { answers: [{ interactionId: 'approval', optionId: 'approve' }] }],
    ['/owned/cancel', { turnId: 'turn-1' }], ['/owned/clear', {}], ['/owned/compact', {}], ['/owned/end', {}],
  ]) {
    assert.equal((await post(suffix, value)).status, 202);
    assert.deepEqual(JSON.parse(calls.at(-1).body), value);
  }
  const large = { message: 'x'.repeat(65537) };
  assert.equal((await post('/owned', large)).status, 202);
  assert.deepEqual(JSON.parse(calls.at(-1).body), large);
  client.fetch = async () => Response.json({ code: 'session_not_active', error: 'Not ready' }, { status: 409 });
  const failed = await post('/owned', { message: 'hello' });
  assert.equal(failed.status, 409);
  assert.equal((await failed.json()).code, 'session_not_active');
  client.fetch = async () => new Response(null, { status: 302, headers: { location: 'https://outside.example' } });
  const redirected = await post('/owned', { message: 'hello' });
  assert.equal(redirected.status, 502);
  assert.equal(redirected.headers.get('location'), null);
});

test('closing a browser stream aborts its upstream read', async t => {
  const { adapter, sessions, client } = fixture();
  const server = await startServer(adapter, { sessions });
  t.after(() => server.close());
  const base = server.url + '/api/v1/agents/support/eve/v1/session';
  const headers = { authorization: 'Bearer ' + server.token };
  await (await fetch(base, { method: 'POST', headers })).body.cancel();
  let aborted;
  const finished = new Promise(resolve => { aborted = resolve; });
  client.fetch = async (_path, options) => {
    options.signal.addEventListener('abort', aborted, { once: true });
    return new Response(new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode('{"$eve":"position","next":1}\n')); } }));
  };
  const controller = new AbortController();
  const response = await fetch(base + '/owned/stream', { headers, signal: controller.signal });
  await response.body.getReader().read();
  controller.abort();
  await Promise.race([finished, new Promise((_, reject) => { const timer = setTimeout(() => reject(new Error('Upstream was not aborted')), 2000); timer.unref(); })]);
});

test('native attachment requests stream unchanged and Eve remains authoritative for rejection', async t => {
  const { adapter, sessions, client } = fixture();
  const server = await startServer(adapter, { sessions });
  t.after(() => server.close());
  const base = server.url + '/api/v1/agents/support/eve/v1/session';
  const headers = { authorization: 'Bearer ' + server.token, 'content-type': 'application/json' };
  await (await fetch(base, { method: 'POST', headers })).body.cancel();
  const payload = JSON.stringify({ message: [
    { type: 'text', text: 'Inspect this file.' },
    { type: 'file', filename: 'local.txt', mediaType: 'text/plain', data: 'data:text/plain;base64,' + Buffer.alloc(128 * 1024, 97).toString('base64') },
  ] }, null, 2);
  let received;
  client.fetch = async (_path, options) => {
    assert.equal(typeof options.body.getReader, 'function');
    assert.equal(options.duplex, 'half');
    received = await new Response(options.body).text();
    return Response.json({ code: 'attachment_too_large', error: 'Fixture Eve upload policy rejected local.txt.' }, { status: 413 });
  };
  const rejected = await fetch(base + '/owned', { method: 'POST', headers, body: payload });
  assert.equal(received, payload);
  assert.equal(rejected.status, 413);
  assert.deepEqual(await rejected.json(), { code: 'attachment_too_large', error: 'Fixture Eve upload policy rejected local.txt.' });
  const legacy = await fetch(server.url + '/api/v1/sessions', { method: 'POST', headers, body: JSON.stringify({ agentId: 'x'.repeat(65537) }) });
  assert.equal(legacy.status, 413);
});

test('native uploads reach Eve before the browser finishes sending and disconnects abort upstream', async t => {
  const { adapter, sessions, client } = fixture();
  const server = await startServer(adapter, { sessions });
  t.after(() => server.close());
  const base = server.url + '/api/v1/agents/support/eve/v1/session';
  const headers = { authorization: 'Bearer ' + server.token, 'content-type': 'application/json' };
  await (await fetch(base, { method: 'POST', headers })).body.cancel();
  let entered, aborted;
  const opened = new Promise(resolve => { entered = resolve; });
  const stopped = new Promise(resolve => { aborted = resolve; });
  client.fetch = async (_path, options) => {
    options.signal.addEventListener('abort', aborted, { once: true });
    entered();
    await new Response(options.body).text();
    return Response.json({});
  };
  const controller = new AbortController();
  const request = fetch(base + '/owned', {
    method: 'POST', headers, signal: controller.signal, duplex: 'half',
    body: new ReadableStream({ start(stream) { stream.enqueue(new TextEncoder().encode('{"message":')); } }),
  }).catch(error => error);
  await opened;
  controller.abort();
  await Promise.race([stopped, new Promise((_, reject) => { const timer = setTimeout(() => reject(new Error('Upload disconnect did not abort Eve')), 2000); timer.unref(); })]);
  assert.equal((await request).name, 'AbortError');
});

test('attachment preflight is authenticated, metadata-only, cancellable and creates no session', async t => {
  const { adapter, sessions, starts } = fixture();
  const inspected = [];
  sessions.preflightAttachments = async (agentId, metadata, options) => {
    inspected.push({ agentId, metadata, signal: options.signal });
    if (metadata.files[0]?.size > 256) throw Object.assign(new Error('Eve upload limit.'), { status: 413 });
    return { accepted: true };
  };
  const server = await startServer(adapter, { sessions });
  t.after(() => server.close());
  const path = '/api/v1/agents/support/attachments/preflight';
  const metadata = { files: [{ filename: 'local.txt', mediaType: 'text/plain', size: 16 }], textParts: 1 };
  const headers = { authorization: 'Bearer ' + server.token, 'content-type': 'application/json' };
  assert.equal((await fetch(server.url + path, { method: 'POST', body: JSON.stringify(metadata) })).status, 401);
  assert.equal(inspected.length, 0);
  const checked = await fetch(server.url + path, { method: 'POST', headers, body: JSON.stringify(metadata) });
  assert.equal(checked.status, 200);
  assert.deepEqual(await checked.json(), { accepted: true });
  assert.deepEqual(inspected[0].metadata, metadata);
  assert.equal(inspected[0].agentId, 'support');
  assert.ok(inspected[0].signal instanceof AbortSignal);
  const rejected = await fetch(server.url + path, { method: 'POST', headers, body: JSON.stringify({ ...metadata, files: [{ ...metadata.files[0], size: 512 }] }) });
  assert.equal(rejected.status, 413);
  assert.deepEqual(await rejected.json(), { error: 'Eve upload limit.' });
  assert.equal(starts(), 0);
  assert.deepEqual(sessions.list(), []);
});
