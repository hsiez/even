import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, cp, symlink, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';

const [tarball, fixture, ...unexpected] = process.argv.slice(2);
if (unexpected.length || Boolean(tarball) !== Boolean(fixture)) {
  throw new Error('Usage: node scripts/verify-pack.js [tarball isolated-fixture]');
}
if (!fixture && !process.env.EVEN_TEST_NODE_MODULES) {
  throw new Error('Set EVEN_TEST_NODE_MODULES to an installation containing a supported Eve version.');
}
const temp = await mkdtemp(join(tmpdir(), 'even-pack-'));
let child;
try {
  const project = fixture ? resolve(fixture) : join(temp, 'project');
  const installRoot = fixture ? project : temp;
  let archive = tarball && resolve(tarball);
  if (!archive) {
    const [packed] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', temp], { encoding: 'utf8' }));
    archive = join(temp, packed.filename);
  }
  const fixtureSource = new URL('../test/fixtures/project/', import.meta.url);
  if (fixture) {
    await cp(new URL('agent/', fixtureSource), join(project, 'agent'), { recursive: true });
  } else {
    await cp(fixtureSource, project, { recursive: true });
    await symlink(resolve(process.env.EVEN_TEST_NODE_MODULES), join(project, 'node_modules'));
  }
  execFileSync('npm', ['install', '--prefix', installRoot, '--ignore-scripts', '--no-save', '--no-audit', '--no-fund', archive], { stdio: 'inherit' });
  if (fixture) {
    const manifest = JSON.parse(await readFile(join(project, 'package.json'), 'utf8'));
    const installed = JSON.parse(await readFile(join(project, 'node_modules/eve/package.json'), 'utf8'));
    assert.equal(installed.version, manifest.dependencies.eve, 'Installing the workbench changed the fixture Eve version.');
  }
  const headerFile = join(temp, 'eve-headers.json');
  await writeFile(headerFile, JSON.stringify({ Authorization: 'Basic ' + Buffer.from('tester:pack-secret').toString('base64') }), { mode: 0o600 });
  await writeFile(join(project, 'agent/channels/eve.js'),
    'import { eveChannel } from "eve/channels/eve"; import { httpBasic } from "eve/channels/auth"; export default eveChannel({ auth: httpBasic({ username: "tester", password: "pack-secret" }) });');
  child = spawn(join(installRoot, 'node_modules/.bin/even'), ['--project', project, '--eve-headers', headerFile, '--no-open'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let errors = '';
  child.stderr.on('data', bytes => { errors += bytes; });
  const launch = await new Promise((resolveLaunch, reject) => {
    let output = '';
    const timer = setTimeout(() => reject(new Error('CLI startup timed out: ' + errors)), 15000);
    child.once('exit', code => { clearTimeout(timer); reject(new Error('CLI exited ' + code + ': ' + errors)); });
    child.stdout.on('data', bytes => {
      output += bytes;
      const end = output.indexOf('\n');
      if (end >= 0) {
        clearTimeout(timer);
        try { resolveLaunch(JSON.parse(output.slice(0, end))); } catch (error) { reject(error); }
      }
    });
  });
  const headers = { authorization: 'Bearer ' + launch.token, 'content-type': 'application/json' };
  const html = await (await fetch(launch.browserUrl)).text();
  assert.ok(html.includes('<div id="root"></div>'));
  assert.ok(!html.includes(launch.token));
  const script = /src="([^"]+\.js)"/.exec(html)?.[1];
  assert.ok(script);
  assert.equal((await fetch(launch.url + script)).status, 200);
  assert.equal((await fetch(launch.url + '/api/v1/agents')).status, 401);
  assert.equal((await fetch(launch.url + '/api/v1/agents', { headers })).status, 200);
  const browserSession = await fetch(launch.url + '/api/v1/browser-session', { method: 'POST', headers: { ...headers, origin: launch.url } });
  assert.equal(browserSession.status, 200);
  const cookie = browserSession.headers.get('set-cookie').split(';')[0];
  assert.equal((await fetch(launch.url + '/api/v1/agents', { headers: { cookie, 'sec-fetch-site': 'same-origin' } })).status, 200);
  const created = await fetch(launch.url + '/api/v1/sessions', { method: 'POST', headers, body: '{}' });
  const session = await created.json();
  assert.equal(created.status, 201, JSON.stringify(session));
  const base = launch.url + '/api/v1/sessions/' + session.id;
  const sent = await fetch(base + '/messages', { method: 'POST', headers, body: JSON.stringify({ message: 'hello' }) });
  assert.equal(sent.status, 202, await sent.text());
  const response = await fetch(base + '/events', { headers, signal: AbortSignal.timeout(60000) });
  let events = '';
  for await (const bytes of response.body) {
    events += new TextDecoder().decode(bytes);
    if (events.includes('"type":"delivery.settled"')) break;
  }
  assert.ok(events.includes('Even fixture reply'));
  const ids = [...events.matchAll(/^id: (.+)$/gm)].map(match => match[1]);
  const replay = await (await fetch(base + '/events?follow=false', { headers: { ...headers, 'last-event-id': ids[1] } })).text();
  assert.ok(replay.startsWith('id: ' + ids[2] + '\n'));
  const traces = await (await fetch(launch.url + '/api/v1/agents/root/traces', { headers })).json();
  assert.ok(traces.traces.some(trace => trace.conversationIds.includes(session.id)));
  const search = await (await fetch(launch.url + '/api/v1/traces/search?q=' + encodeURIComponent('session:' + session.id), { headers })).json();
  assert.ok(search.results.some(result => result.trace.sessionIds.includes(session.id)));
  assert.equal(search.coverage.complete, true);
  const exited = once(child, 'exit');
  child.kill('SIGTERM');
  assert.equal((await exited)[0], 0);
  child = undefined;
  console.log('Packed CLI verified: authentication, inventory, sessions, messaging, live events, replay, traces, indexed search, shutdown.');
} finally {
  child?.kill('SIGKILL');
  await rm(temp, { recursive: true, force: true });
}
