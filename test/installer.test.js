import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const olderEve = '1.0.0-rc.6';
const newerEve = '1.0.0-rc.18';
const previousReader = '0.1.0';
const currentReader = '0.2.0';
const run = promisify(execFile);
const packs = new Map();
let workspace, server, registry, env, launcher, response;

const manifest = { name: 'installer-fixture', private: true };
const supported = { schemaVersion: 1, recommended: { [olderEve]: previousReader, [newerEve]: currentReader } };

async function packFixture(name, version) {
  const cwd = join(workspace, name + '-' + version);
  await mkdir(cwd);
  const packageJson = { name, version, main: './dist/entry.cjs' };
  await writeFile(join(cwd, 'package.json'), JSON.stringify(packageJson));
  await mkdir(join(cwd, 'dist'));
  await writeFile(join(cwd, 'dist/entry.cjs'), 'module.exports = {};\n');
  const { stdout } = await run('npm', ['pack', '--json', '--ignore-scripts'], { cwd, env });
  const [packed] = JSON.parse(stdout);
  const data = await readFile(join(cwd, packed.filename));
  packs.set(name + '@' + version, {
    data,
    manifest: {
      ...packageJson,
      dist: {
        tarball: registry + '/' + packed.filename,
        integrity: packed.integrity,
      },
    },
    filename: packed.filename,
  });
}

function serve(request, reply) {
  if (request.url === '/index') {
    reply.writeHead(response.status, { 'content-type': 'application/json' });
    reply.end(response.body);
    return;
  }
  const path = request.url.slice(1);
  const versions = {};
  for (const { filename, manifest: pkg, data } of packs.values()) {
    if (path === filename) {
      reply.end(data);
      return;
    }
    if (path === pkg.name) versions[pkg.version] = pkg;
  }
  const latest = Object.keys(versions).at(-1);
  if (!latest) {
    reply.writeHead(404).end();
    return;
  }
  reply.setHeader('content-type', 'application/json');
  reply.end(JSON.stringify({ name: path, versions, 'dist-tags': { latest } }));
}

async function makeProject(name, version) {
  const cwd = join(workspace, name);
  await mkdir(cwd);
  await writeFile(join(cwd, 'package.json'), JSON.stringify(manifest));
  if (version) await run('npm', ['install', 'eve@' + version], { cwd, env });
  return cwd;
}

function runInstaller(cwd, ...args) {
  return run(process.execPath, [launcher, ...args], { cwd, env });
}

async function jsonFile(cwd, path) {
  return JSON.parse(await readFile(join(cwd, path), 'utf8'));
}

function sendIndex(body = supported, status = 200) {
  response = { status, body: JSON.stringify(body) };
}

before(async () => {
  workspace = await mkdtemp(join(tmpdir(), 'eve-reader-install-test-'));
  server = createServer(serve);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  registry = 'http://127.0.0.1:' + server.address().port;
  env = {
    PATH: process.env.PATH,
    HOME: workspace,
    npm_config_registry: registry,
    npm_config_cache: join(workspace, 'cache'),
    npm_config_ignore_scripts: 'true',
    npm_config_audit: 'false',
    npm_config_fund: 'false',
  };
  await packFixture('eve', olderEve);
  await packFixture('eve', newerEve);
  await packFixture('even-workbench', previousReader);
  await packFixture('even-workbench', currentReader);

  const source = join(workspace, 'source');
  const installer = join(source, 'installer');
  await cp(new URL('../installer/', import.meta.url), installer, { recursive: true, filter: path => basename(path) !== 'dist' });
  for (const directory of ['src', 'scripts']) await mkdir(join(source, directory));
  for (const path of ['LICENSE', 'src/eve-project.js', 'scripts/compatibility-index.js']) {
    await cp(new URL('../' + path, import.meta.url), join(source, path));
  }
  const { stdout } = await run('npm', ['pack', '--json', '--ignore-scripts=false'], { cwd: installer, env });
  const [packed] = JSON.parse(stdout);
  const host = await makeProject('launcher');
  await run('npm', ['install', join(installer, packed.filename)], { cwd: host, env });
  launcher = join(host, 'node_modules/.bin/eve-reader-install');

  const network = join(workspace, 'test-index.mjs');
  await writeFile(network, `const original = globalThis.fetch;
globalThis.fetch = (url, options) => original(
  url === 'https://github.com/hsiez/even/releases/latest/download/eve-compatibility.json'
    ? '${registry}/index' : url,
  options,
);
`);
  env.NODE_OPTIONS = '--import=' + pathToFileURL(network).href;
});

after(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  if (workspace) await rm(workspace, { recursive: true, force: true });
});

test('the packed launcher installs each mapped tarball and leaves Eve at its resolved version', async () => {
  sendIndex();
  for (const [eve, workbench] of [[olderEve, previousReader], [newerEve, currentReader]]) {
    const project = await makeProject('project-' + eve, eve);
    const { stdout } = await runInstaller(project);
    assert.match(stdout, /matches even-workbench@/);
    assert.equal((await jsonFile(project, 'package.json')).devDependencies['even-workbench'], workbench);
    assert.equal((await jsonFile(project, 'node_modules/even-workbench/package.json')).version, workbench);
    assert.equal((await jsonFile(project, 'node_modules/eve/package.json')).version, eve);
    const lock = await readFile(join(project, 'package-lock.json'), 'utf8');
    const repeat = await runInstaller(project);
    assert.match(repeat.stdout, /already installed and pinned/);
    assert.equal(await readFile(join(project, 'package-lock.json'), 'utf8'), lock);
  }
});

test('dry runs and failures leave the project files unchanged', async () => {
  const empty = await makeProject('no-eve');
  await assert.rejects(runInstaller(empty), /must have Eve installed/);
  const project = await makeProject('validation', olderEve);
  const beforeManifest = await readFile(join(project, 'package.json'), 'utf8');
  const beforeLock = await readFile(join(project, 'package-lock.json'), 'utf8');

  sendIndex();
  assert.match((await runInstaller(project, '--dry-run')).stdout, /Would install even-workbench@0\.1\.0/);
  sendIndex({ schemaVersion: 1, recommended: { [newerEve]: currentReader } });
  await assert.rejects(runInstaller(project), /No tested eve-reader release is listed/);
  sendIndex({ schemaVersion: 1, recommended: { [olderEve]: 'latest' } });
  await assert.rejects(runInstaller(project), /compatibility index contains an invalid version/);
  sendIndex(null, 404);
  await assert.rejects(runInstaller(project), /compatibility index is unavailable/);
  assert.equal(await readFile(join(project, 'package.json'), 'utf8'), beforeManifest);
  assert.equal(await readFile(join(project, 'package-lock.json'), 'utf8'), beforeLock);
});

test('a stale or missing lockfile stops a ranged Eve install before project changes', async () => {
  const project = await makeProject('drift', olderEve);
  const manifestPath = join(project, 'package.json');
  const lockPath = join(project, 'package-lock.json');
  const beforeManifest = await readFile(manifestPath, 'utf8');
  const lock = await jsonFile(project, 'package-lock.json');
  lock.packages['node_modules/eve'].version = newerEve;
  const beforeLock = JSON.stringify(lock);
  await writeFile(lockPath, beforeLock);

  sendIndex();
  await assert.rejects(runInstaller(project), /npm lockfile does not confirm Eve/);
  assert.equal(await readFile(manifestPath, 'utf8'), beforeManifest);
  assert.equal(await readFile(lockPath, 'utf8'), beforeLock);
  await rm(lockPath);
  await assert.rejects(runInstaller(project), /npm lockfile does not confirm Eve/);
  await assert.rejects(readFile(lockPath, 'utf8'), { code: 'ENOENT' });
  assert.equal((await jsonFile(project, 'node_modules/eve/package.json')).version, olderEve);
});
