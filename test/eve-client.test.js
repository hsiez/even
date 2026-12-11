import test from 'node:test';
import assert from 'node:assert/strict';
import { createEveClient } from '../src/eve-client.js';
import { loadEve } from '../src/eve-adapter.js';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { replayEvents } from '../src/sessions.js';

test('client uses Eve credential callback per request and explicit authorization takes precedence', {
  skip: !process.env.EVEN_TEST_NODE_MODULES,
}, async () => {
  const installed = await loadEve(resolve(process.env.EVEN_TEST_NODE_MODULES, '..'));
  let calls = 0;
  const project = '/selected/project';
  const adapter = {
    project,
    async internal(path) {
      if (path === 'services/dev-client/request-headers.js') {
        return { async resolveLinkedDevelopmentOidcToken(root) {
          assert.equal(root, project);
          return 'credential-' + ++calls;
        } };
      }
      if (path === 'client/index.js') {
        return { Client: class { constructor(options) { this.options = options; } } };
      }
      return installed.internal(path);
    },
  };
  const client = await createEveClient(adapter, 'http://127.0.0.1:1234');
  assert.equal(client.options.redirect, 'manual');
  assert.equal(await client.options.auth.bearer(), 'credential-1');
  assert.equal(await client.options.auth.bearer(), 'credential-2');
  assert.equal(client.options.headers?.['x-eve-dev-interactive-client'], undefined);
  const explicit = await createEveClient(adapter, 'http://127.0.0.1:1234', { Authorization: 'Bearer custom' });
  assert.equal(explicit.options.auth, undefined);
  assert.equal(explicit.options.headers.Authorization, 'Bearer custom');
  assert.equal(calls, 2);
});

test('installed Eve client detects incomplete finite replay on EOF and socket loss', {
  skip: !process.env.EVEN_TEST_NODE_MODULES,
}, async t => {
  const { Client } = await import(pathToFileURL(resolve(process.env.EVEN_TEST_NODE_MODULES, 'eve/dist/src/client/index.js')).href);
  let disconnect = false;
  const upstream = createServer((_request, response) => {
    response.writeHead(200, {
      'x-eve-stream-version': '27', 'x-eve-stream-tail-index': '5',
      'content-type': 'application/x-ndjson',
    });
    response.write(JSON.stringify({ at: '2026-01-01T00:00:00Z', facts: [
      { type: 'delivery.settled', data: { deliveryId: 'example' } },
    ] }) + '\n');
    if (disconnect) setImmediate(() => response.destroy());
    else response.end();
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  t.after(() => { upstream.closeAllConnections(); upstream.close(); });
  const client = new Client({ baseUrl: 'http://127.0.0.1:' + upstream.address().port });
  for (const loseSocket of [false, true]) {
    disconnect = loseSocket;
    await assert.rejects(Array.fromAsync(replayEvents(client.sessions.attach('example'), {
      follow: false,
    })), /captured history tail/);
  }
});
