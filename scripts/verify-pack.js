import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const [project] = process.argv.slice(2);
if (!project) {
  const folder = await mkdtemp(join(tmpdir(), 'eve-lens-pack-'));
  try {
    const [packed] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', folder], { encoding: 'utf8' }));
    execFileSync(process.execPath, [
      'scripts/check-eve-compatibility.js', '--tarball', join(folder, packed.filename),
    ], { stdio: 'inherit' });
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
} else {
  const cli = join(project, 'node_modules/.bin/eve-lens');
  const { default: manifest } = await import('../package.json', { with: { type: 'json' } });
  assert.equal(execFileSync(cli, ['--version'], { encoding: 'utf8' }).trim(), manifest.version);
  const child = spawn(cli, ['start', '--project', project, '--no-open'], {
    stdio: ['ignore', 'pipe', 'inherit'],
    signal: AbortSignal.timeout(30_000),
    killSignal: 'SIGKILL',
  });
  const exited = once(child, 'exit');
  const stdout = createInterface({ input: child.stdout });
  try {
    const [line] = await Promise.race([once(stdout, 'line'), exited.then(() => [])]);
    assert.ok(line, 'The packaged CLI exited before starting the server.');
    const launch = JSON.parse(line);
    const home = await fetch(launch.browserUrl);
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.ok(html.includes('<div id="root"></div>'));
    assert.ok(!html.includes(launch.token));
    const script = /src="([^"]+\.js)"/.exec(html)?.[1];
    assert.ok(script);
    assert.equal((await fetch(launch.url + script)).status, 200);
    assert.equal((await fetch(launch.url + '/api/v1/agents')).status, 401);
    const headers = { authorization: 'Bearer ' + launch.token, origin: launch.url };
    const session = await fetch(launch.url + '/api/v1/browser-session', { method: 'POST', headers });
    assert.equal(session.status, 200);
    const cookie = session.headers.get('set-cookie').split(';')[0];
    assert.equal((await fetch(launch.url + '/api/v1/agents', { headers: { cookie, 'sec-fetch-site': 'same-origin' } })).status, 200);
    child.kill('SIGTERM');
    assert.equal((await exited)[0], 0);
    console.log('The packed CLI served the app, authenticated requests, and shut down cleanly.');
  } finally {
    stdout.close();
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }
}
