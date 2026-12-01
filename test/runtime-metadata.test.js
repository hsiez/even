import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { startRuntime } from '../src/runtime.js';

function fixture() {
  const child = Object.assign(new EventEmitter(), { connected: true, exitCode: null, signalCode: null, sent: [] });
  child.send = (message, callback) => {
    child.sent.push(message);
    callback?.(null);
    if (message.type === 'close') { child.exitCode = 0; child.connected = false; child.emit('exit', 0); }
  };
  const runtime = startRuntime('/fixture', { fork: () => child });
  child.emit('message', { type: 'ready', ownership: 'attached', url: 'http://127.0.0.1:1' });
  return { child, runtime };
}

test('metadata IPC correlates concurrent requests and keeps native policy errors', async t => {
  const { child, runtime } = fixture();
  t.after(() => runtime.close());
  const first = runtime.preflightAttachments({ files: [], textParts: 0 });
  const second = runtime.preflightAttachments({ files: [], textParts: 1 });
  child.emit('message', { type: 'attachments-result', id: child.sent[1].id, error: { message: 'Native policy rejected the file.', status: 413 } });
  child.emit('message', { type: 'attachments-result', id: child.sent[0].id, result: { accepted: true } });
  assert.deepEqual(await first, { accepted: true });
  await assert.rejects(second, { status: 413, message: 'Native policy rejected the file.' });
});

test('aborted metadata requests release listeners and ignore late receipts', async t => {
  const { child, runtime } = fixture();
  t.after(() => runtime.close());
  const controller = new AbortController();
  const pending = runtime.preflightAttachments({}, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  child.emit('message', { type: 'attachments-result', id: child.sent[0].id, result: { accepted: true } });
  const before = child.sent.length;
  await assert.rejects(runtime.preflightAttachments({}, { signal: controller.signal }), { name: 'AbortError' });
  assert.equal(child.sent.length, before);
});

for (const ending of ['disconnect', 'exit', 'send-error', 'close']) {
  test('metadata requests reject on ' + ending + ' instead of hanging', async t => {
    const { child, runtime } = fixture();
    t.after(() => runtime.close());
    if (ending === 'send-error') child.send = () => { throw new Error('Channel closed'); };
    const pending = runtime.preflightAttachments({});
    if (ending === 'send-error') {
      child.send = message => { if (message.type === 'close') child.emit('exit', 0); };
    } else if (ending === 'close') runtime.close();
    else child.emit(ending, 0);
    await assert.rejects(pending);
  });
}
