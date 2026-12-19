import { sessionPolicy } from '../src/runtime-policy.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { preflightAttachments } from '../src/attachment-policy.js';

function fixture({ policy = { maxBytes: 256, allowedMediaTypes: ['text/*'] }, allowed = true, snapshot = true } = {}) {
  const calls = [];
  const channel = { adapter: { uploadPolicy: policy } };
  const modules = {
    'shared/message-content.js': { MAX_MESSAGE_PARTS: 64 },
    'channel/upload-policy.js': {
      mergeUploadPolicy(value) { calls.push(['merge', value]); return value ?? { maxBytes: 25 * 1024 * 1024, allowedMediaTypes: '*' }; },
      isMediaTypeAllowed(type, value) { calls.push(['media', type, value]); return allowed; },
      formatUploadPolicyViolation(value) { calls.push(['format', value]); return value.kind + ': ' + value.filename; },
    },
  };
  const adapter = {
    internal: async path => { assert.ok(modules[path], path); return modules[path]; },
    async uploadPolicy() {
      calls.push(['policy']);
      if (!snapshot) throw new Error('Uploads unavailable.');
      const channels = [
        { method: 'GET', urlPath: '/eve/v1/session', adapter: { uploadPolicy: 'disabled' } },
        { method: 'POST', urlPath: '/eve/v1/session', ...channel },
      ];
      return sessionPolicy({ compiled: { graph: { root: { agent: { channels } } } } });
    },
  };
  return { calls, channel, adapter };
}
const metadata = size => ({ files: [{ filename: 'local.txt', mediaType: 'text/plain', size }], textParts: 1 });

test('preflight uses the effective compiled channel and Eve helpers without receiving file bytes', async () => {
  const { adapter, calls } = fixture();
  assert.deepEqual(await preflightAttachments(adapter, metadata(128)), { accepted: true });
  assert.deepEqual(calls.find(call => call[0] === 'media').slice(1), ['text/plain', { maxBytes: 256, allowedMediaTypes: ['text/*'] }]);
  await assert.rejects(preflightAttachments(adapter, metadata(512)), { status: 413, message: 'too-large: local.txt' });
});

test('disabled uploads and disallowed types use Eve error formatting before size checks', async () => {
  for (const policy of ['disabled', { maxBytes: 256, allowedMediaTypes: ['image/*'] }]) {
    const { adapter, calls } = fixture({ policy, allowed: false });
    await assert.rejects(preflightAttachments(adapter, metadata(1024)), { status: 415, message: 'disallowed-media-type: local.txt' });
    assert.equal(calls.find(call => call[0] === 'format')[1].kind, 'disallowed-media-type');
  }
});

test('unavailable or unsupported channel metadata fails closed', async () => {
  const unavailable = fixture({ snapshot: false });
  await assert.rejects(preflightAttachments(unavailable.adapter, metadata(1)), /unavailable/);
  const missing = fixture();
  missing.channel.adapter = undefined;
  await assert.rejects(preflightAttachments(missing.adapter, metadata(1)), /does not expose/);
});

test('native part limits and malformed metadata fail before reading the policy', async () => {
  const { adapter, calls } = fixture();
  for (const invalid of [null, [], {}, { files: [], textParts: 2 }, { ...metadata(1), data: 'bytes' }, metadata(-1), { files: [{ ...metadata(1).files[0], data: 'bytes' }], textParts: 0 }, { files: Array.from({ length: 64 }, () => metadata(1).files[0]), textParts: 1 }]) {
    await assert.rejects(preflightAttachments(adapter, invalid), { status: 400 });
  }
  assert.equal(calls.some(call => call[0] === 'policy'), false);
});
