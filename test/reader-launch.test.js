import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const cli = fileURLToPath(new URL('../src/cli.js', import.meta.url));
const dependencies = process.env.EVEN_TEST_NODE_MODULES;

test('reader opens recorded destinations, serializes cold starts and reuses a live project launch', { skip: !dependencies }, async t => {
  const root = await mkdtemp(join(tmpdir(), 'even-reader-contract-'));
  const project = join(root, 'project');
  await mkdir(project);
  const env = { ...process.env, TMPDIR: root, TEMP: root, TMP: root };
  const run = (...args) => execute(process.execPath, [cli, ...args, '--project', project], { env });
  t.after(async () => {
    await run('reader', '--stop').catch(() => {});
    await rm(root, { recursive: true, force: true });
  });
  await cp(new URL('./fixtures/project/', import.meta.url), project, { recursive: true });
  await symlink(resolve(dependencies), join(project, 'node_modules'), 'junction');
  await writeFile(join(project, 'agent/agent.js'), 'throw new Error("Reader must not execute the fixture agent");');
  const traceIds = ['abcd1234'.padEnd(32, '0'), 'abcd5678'.padEnd(32, '0')];
  for (const traceId of traceIds) {
    const spanId = 'a'.repeat(16);
    const spans = [{
      traceId, spanId, name: 'Local reader fixture',
      startTimeUnixNano: '1795200000000000000', endTimeUnixNano: '1795200001000000000',
      attributes: [
        { key: 'agent.run.id', value: { stringValue: 'fixture-session' } },
        { key: 'agent.name', value: { stringValue: 'root' } },
      ],
    }];
    const directory = join(project, '.eve/traces/v1', traceId, 'segments');
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, spanId + '.otlp.json'), JSON.stringify({
      resourceSpans: [{ scopeSpans: [{ spans }] }],
    }));
  }

  await assert.rejects(run('setup'), /does not expose a TUI command hook/);
  await assert.rejects(run('reader', 'abcd', '--no-open'), /More than one trace matches/);
  await assert.rejects(run('reader', 'ffff', '--no-open'), /No recorded trace matches/);
  const links = await Promise.all([
    run('reader', 'ABCD1234', '--no-open'),
    run('reader', '--session', 'fixture-session', '--no-open'),
    run('reader', '--no-open'),
  ]);
  const [specific, session, dashboard] = links.map(({ stdout }) => new URL(stdout.trim()));
  assert.equal(new Set([specific, session, dashboard].map(url => url.origin)).size, 1);
  assert.equal(specific.searchParams.get('view'), 'trace');
  assert.equal(specific.searchParams.get('agent'), 'root');
  assert.equal(specific.searchParams.get('trace'), traceIds[0]);
  assert.equal(session.searchParams.get('session'), 'fixture-session');
  assert.equal(session.searchParams.get('q'), 'session:"fixture-session"');
  assert.equal(dashboard.searchParams.get('view'), 'traces');
  assert.match(specific.hash, /^#token=[0-9a-f]{64}$/);
  const scopedQuery = new URL('/api/v1/traces/search', session);
  scopedQuery.searchParams.set('q', session.searchParams.get('q'));
  const response = await fetch(scopedQuery, { headers: { authorization: 'Bearer ' + session.hash.slice(7) } });
  assert.equal(response.status, 200);
  assert.deepEqual(new Set((await response.json()).results.map(({ trace }) => trace.traceId)), new Set(traceIds));
  assert.match((await run('reader', '--stop')).stdout, /Even reader stopped/);

  const foreground = spawn(process.execPath, [cli, '--no-open', '--project', project], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  const exited = once(foreground, 'exit');
  t.after(async () => {
    foreground.kill('SIGTERM');
    await exited;
  });
  const lines = createInterface({ input: foreground.stdout });
  const [line] = await once(lines, 'line');
  lines.close();
  const launch = JSON.parse(line);
  const warm = new URL((await run('reader', '--no-open')).stdout.trim());
  assert.equal(warm.origin, launch.url);
  assert.equal(warm.hash, '#token=' + launch.token);
  assert.match((await run('reader', '--stop')).stdout, /No reader-started Even server/);
});
