import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { configureReader } from '../src/reader-setup.js';

test('setup defaults to no and sets consent only through the installed Eve capability', async t => {
  const project = await mkdtemp(join(tmpdir(), 'even-reader-setup-'));
  t.after(() => rm(project, { recursive: true, force: true }));
  const eve = join(project, 'node_modules', 'eve');
  await mkdir(eve, { recursive: true });
  await writeFile(join(eve, 'package.json'), JSON.stringify({
    name: 'eve', type: 'module',
    exports: { './experimental/trace-reader': './trace-reader.js' },
  }));
  await writeFile(join(eve, 'trace-reader.js'), `
    import { writeFile } from 'node:fs/promises';
    import { join } from 'node:path';
    export function setTraceReaderEnabled(project, enabled) {
      return writeFile(join(project, 'consent'), JSON.stringify(enabled));
    }
  `);
  const consent = join(project, 'consent');
  const adapter = { project, version: '1.0.0-rc.6' };
  const terminal = { input: { isTTY: true }, output: { isTTY: true } };
  assert.match(
    await configureReader(adapter, { input: {}, output: {} }),
    /requires an interactive terminal/,
  );
  assert.match(
    await configureReader(adapter, { ...terminal, ask: async () => '' }),
    /skipped/,
  );
  await assert.rejects(readFile(consent), { code: 'ENOENT' });
  assert.match(await configureReader(adapter, {
    ...terminal,
    ask: async (prompt) => {
      assert.match(prompt, /\[y\/N\]/);
      return 'yes';
    },
  }), /enabled/);
  assert.equal(await readFile(consent, 'utf8'), 'true');
  assert.match(await configureReader(adapter, { disable: true }), /disabled/);
  assert.equal(await readFile(consent, 'utf8'), 'false');
});
