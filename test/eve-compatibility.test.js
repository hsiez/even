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
  const checks = [
    'ok 1 - real Eve inspection never evaluates authored modules or creates runtime state',
    'ok 2 - empty and malformed traces are omitted and detail returns 404 until a valid span exists',
    'ok 3 - real Eve delivers messages, replays events and records traces through HTTP',
    'ok 4 - installed Eve client detects incomplete finite replay on EOF and socket loss',
    'ok 5 - Eve trace store follows linked spools, reads new segments, and filters exact session identity',
  ];
  const valid = { status: 0, stdout: [...checks, '# skipped 0'].join('\n') };
  assert.equal(classifyProbe('1.10.0', valid).status, 'Passed');
  assert.equal(classifyProbe('1.10.0', { ...valid, status: 1 }).status, 'Failed');
  assert.equal(classifyProbe('1.10.0', { ...valid, stdout: valid.stdout.replace('# skipped 0', '# skipped 1') }).status, 'Failed');
  assert.equal(classifyProbe('1.10.0', { status: 0, stdout: [...checks.slice(1), '# skipped 0'].join('\n') }).status, 'Failed');
});
