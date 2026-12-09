import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyProbe, selectCandidates } from '../scripts/check-eve-compatibility.js';

test('selects the stable tag and the most recently published prerelease without rechecking supported versions', () => {
  const registry = {
    versions: ['1.0.0-rc.6', '1.0.0-rc.18', '1.10.0', '2.0.0-beta.1', '2.0.0-beta.2'],
    time: {
      '1.0.0-rc.6': '2026-10-01',
      '1.0.0-rc.18': '2026-10-19',
      '1.10.0': '2026-11-12',
      '2.0.0-beta.1': '2026-12-01',
      '2.0.0-beta.2': '2026-12-02',
    },
    'dist-tags': { latest: '1.10.0', beta: '2.0.0-beta.1' },
  };
  assert.deepEqual(selectCandidates(registry, ['1.0.0-rc.6']), ['1.10.0', '2.0.0-beta.2']);
  assert.deepEqual(selectCandidates(registry, ['1.10.0']), ['2.0.0-beta.2']);
});

test('requires passing real-Eve checks and fails partial, skipped and failing probes', () => {
  const valid = { status: 0, stdout: '# tests 7\n# skipped 0\n' };
  assert.equal(classifyProbe('1.10.0', valid, 4).status, 'Passed');
  assert.equal(classifyProbe('1.10.0', { ...valid, status: 1 }, 4).status, 'Failed');
  assert.equal(classifyProbe('1.10.0', { ...valid, stdout: '# tests 7\n# skipped 1\n' }, 4).status, 'Failed');
  assert.equal(classifyProbe('1.10.0', { ...valid, stdout: '' }, 4).status, 'Failed');
});
