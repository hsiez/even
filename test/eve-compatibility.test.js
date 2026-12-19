import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { selectCandidates } from '../scripts/check-eve-compatibility.js';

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

test('the compatibility runner fails skipped, empty and failing test files', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'eve-lens-required-tests-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'contract.test.mjs');
  const runner = fileURLToPath(new URL('../scripts/run-eve-tests.js', import.meta.url));
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  for (const [body, expected] of [
    ["test('renamed contract', () => {});", 0],
    ["test.skip('contract', () => {});", 1],
    ['', 1],
    ["test('contract', () => { throw Error('failed'); });", 1],
  ]) {
    await writeFile(file, "import test from 'node:test';\n" + body);
    const result = spawnSync(process.execPath, [runner, file], { encoding: 'utf8', env });
    assert.equal(result.status, expected, result.stderr);
  }
});
