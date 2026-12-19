import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify, stripVTControlCharacters } from 'node:util';

const olderEve = '1.21.0';
const newerEve = '1.22.0';
const previousLens = '0.1.0';
const currentLens = '0.2.0';
const run = promisify(execFile);
const packs = new Map();
let workspace, server, registry, env, launcher, response;

const manifest = { name: 'installer-fixture', private: true };
const supported = { schemaVersion: 1, recommended: { [olderEve]: previousLens, [newerEve]: currentLens } };

async function packFixture(name, version) {
  const cwd = join(workspace, name + '-' + version);
  await mkdir(cwd);
  const packageJson = { name, version, main: './dist/entry.cjs' };
  await writeFile(join(cwd, 'package.json'), JSON.stringify(packageJson));
  await mkdir(join(cwd, 'dist'));
  await writeFile(join(cwd, 'dist/entry.cjs'), 'module.exports = {};\n');
  if (name === 'eve-lens' && version === currentLens) {
    await mkdir(join(cwd, 'src'));
    await writeFile(join(cwd, 'src/cli.js'), 'console.log(JSON.stringify(process.argv.slice(2)));');
  }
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

function noticeMatches(pattern) {
  return ({ stderr }) => {
    assert.match(stripVTControlCharacters(stderr).replace(/\n {5}/g, ' '), pattern);
    return true;
  };
}

function runInstaller(cwd, ...args) {
  return run(process.execPath, [launcher, 'install', ...args], { cwd, env });
}

async function jsonFile(cwd, path) {
  return JSON.parse(await readFile(join(cwd, path), 'utf8'));
}

function sendIndex(body = supported, status = 200) {
  response = { status, body: JSON.stringify(body) };
}

before(async () => {
  workspace = await mkdtemp(join(tmpdir(), 'eve-lens-install-test-'));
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
  await packFixture('eve-lens', previousLens);
  await packFixture('eve-lens', currentLens);

  launcher = fileURLToPath(new URL('../src/cli.js', import.meta.url));
  if (process.env.EVE_LENS_TARBALL) {
    await run('tar', ['-xzf', process.env.EVE_LENS_TARBALL, '-C', workspace]);
    launcher = join(workspace, 'package/src/cli.js');
  }

  const network = join(workspace, 'test-index.mjs');
  await writeFile(network, `const original = globalThis.fetch;
globalThis.fetch = (url, options) => original(
  url === 'https://github.com/hsiez/eve-lens/releases/latest/download/eve-compatibility.json'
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

test('the launcher installs each mapped tarball and leaves Eve at its resolved version', async () => {
  sendIndex();
  for (const [eve, workbench] of [[olderEve, previousLens], [newerEve, currentLens]]) {
    const project = await makeProject('project-' + eve, eve);
    const { stdout } = await runInstaller(project);
    assert.equal(stdout.trim(), 'Installed eve-lens ' + workbench);
    assert.equal((await jsonFile(project, 'package.json')).devDependencies['eve-lens'], workbench);
    assert.equal((await jsonFile(project, 'node_modules/eve-lens/package.json')).version, workbench);
    assert.equal((await jsonFile(project, 'node_modules/eve/package.json')).version, eve);
    const lock = await readFile(join(project, 'package-lock.json'), 'utf8');
    const preview = await runInstaller(project, '--dry-run');
    assert.match(preview.stdout, /already installed and pinned/);
    assert.doesNotMatch(preview.stdout, /Would install/);
    const repeat = await runInstaller(project);
    assert.match(repeat.stdout, /already installed and pinned/);
    assert.equal(await readFile(join(project, 'package-lock.json'), 'utf8'), lock);
  }
});

test('interactive installation clears each phase and reports the verified package location once', async () => {
  sendIndex();
  const project = await makeProject('receipt', olderEve);
  const tty = join(workspace, 'receipt-tty.mjs');
  await writeFile(tty, 'process.stdout.isTTY = process.stderr.isTTY = true; process.stderr.columns = 80;');
  const { stdout, stderr } = await run(process.execPath, ['--import', tty, launcher, 'install'], { cwd: project, env });
  const phases = stderr.split('\r\x1b[2K');
  assert.match(stripVTControlCharacters(phases.pop()), /npx eve-lens start/);
  assert.equal(phases.length, 3);
  assert.ok(phases[0].startsWith('\r  ⠋  Checking compatibility with Eve ' + olderEve));
  assert.match(stripVTControlCharacters(phases[1]), /^\r {2}⠿ {2}Checking compatibility/);
  assert.match(stripVTControlCharacters(phases[2]), /^\r {2}(?:⠋ {2}Verifying installation|⠿ {2}Installing)/);
  assert.doesNotMatch(stderr, /Project|Save to/);
  const receipt = stripVTControlCharacters(stdout);
  assert.ok(receipt.startsWith('  ✓  Installed eve-lens\n\n      Version   ' + previousLens + '\n'));
  assert.ok(receipt.includes(await realpath(project)));
  assert.match(receipt, /Location +\.[/\\]node_modules[/\\]eve-lens/);
  assert.match(receipt, /Saved to +devDependencies/);

  const repeated = await run(process.execPath, ['--import', tty, launcher, 'install'], { cwd: project, env });
  const current = stripVTControlCharacters(repeated.stdout);
  assert.ok(current.startsWith('  ✓  eve-lens is up to date\n\n      Version   ' + previousLens + '\n      Project'));
  assert.ok(current.includes(await realpath(project)));
  assert.doesNotMatch(current, /Location|Saved to/);
});

test('reduced motion preserves the exact phase names without a sweep', async () => {
  sendIndex();
  const project = await makeProject('static-receipt', olderEve);
  const tty = join(workspace, 'static-tty.mjs');
  await writeFile(tty, 'process.stderr.isTTY = true; process.stderr.columns = 80;');
  const { stderr } = await run(process.execPath, ['--import', tty, launcher, 'install'], {
    cwd: project, env: { ...env, NO_MOTION: '1' },
  });
  assert.deepEqual(stderr.split('\n').slice(0, 3), [
    '  Checking compatibility with Eve ' + olderEve + '…',
    '  Installing eve-lens ' + previousLens + '…',
    '  Verifying installation…',
  ]);
  assert.doesNotMatch(stderr, /\r/);
});

test('missing Eve stops install and start with setup docs and leaves the project untouched', async () => {
  const project = await makeProject('no-eve');
  const before = await readFile(join(project, 'package.json'), 'utf8');
  const link = 'https://eve.dev/docs/getting-started';
  for (const command of ['install', 'start']) {
    await assert.rejects(run(process.execPath, [launcher, command], { cwd: project, env }), error => {
      assert.equal(error.code, 1);
      assert.equal(error.stdout, '');
      assert.match(error.stderr, /Eve is not installed/);
      assert.ok(error.stderr.includes(link));
      assert.doesNotMatch(error.stderr, /npm install|Install dependencies/);
      return true;
    });
  }
  await assert.rejects(runInstaller(project, '--json'), error => {
    assert.equal(error.code, 1);
    assert.deepEqual(JSON.parse(error.stderr), { error: 'Eve is not installed.', code: 'EVE_MISSING', link });
    return true;
  });
  assert.deepEqual(await readdir(project), ['package.json']);
  assert.equal(await readFile(join(project, 'package.json'), 'utf8'), before);
});

test('dry runs and failures leave the project files unchanged', async () => {
  const project = await makeProject('validation', olderEve);
  const beforeManifest = await readFile(join(project, 'package.json'), 'utf8');
  const beforeLock = await readFile(join(project, 'package-lock.json'), 'utf8');

  sendIndex();
  assert.match((await runInstaller(project, '--dry-run')).stdout, /Would install eve-lens@0\.1\.0/);
  sendIndex({ schemaVersion: 1, recommended: { [newerEve]: currentLens } });
  await assert.rejects(runInstaller(project), /No tested eve-lens release is listed/);
  sendIndex({ schemaVersion: 1, recommended: { [olderEve]: 'latest' } });
  await assert.rejects(runInstaller(project), /release list contains an invalid version/);
  sendIndex(null, 404);
  await assert.rejects(runInstaller(project), ({ stderr }) => {
    assert.match(stderr, /no compatibility list/);
    assert.match(stderr, /Check releases before retrying/);
    assert.match(stderr, /https:\/\/github\.com\/hsiez\/eve-lens\/releases\s*$/);
    return true;
  });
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
  await assert.rejects(runInstaller(project, '--dry-run'), /npm lockfile does not confirm Eve/);
  await assert.rejects(runInstaller(project), /npm lockfile does not confirm Eve/);
  assert.equal(await readFile(manifestPath, 'utf8'), beforeManifest);
  assert.equal(await readFile(lockPath, 'utf8'), beforeLock);
  await rm(lockPath);
  await assert.rejects(runInstaller(project, '--dry-run'), /npm lockfile does not confirm Eve/);
  await assert.rejects(runInstaller(project), /npm lockfile does not confirm Eve/);
  await assert.rejects(readFile(lockPath, 'utf8'), { code: 'ENOENT' });
  assert.equal((await jsonFile(project, 'node_modules/eve/package.json')).version, olderEve);
});

test('the install command reports its version and help without an Eve project', async () => {
  const project = await makeProject('help');
  const { version } = await jsonFile(join(launcher, '../..'), 'package.json');
  assert.equal((await runInstaller(project, '--version')).stdout.trim(), version);
  assert.match((await runInstaller(project, '--help')).stdout, /--allow-downgrade/);
  await assert.rejects(run(process.execPath, [launcher, 'start', '--dry-run'], { cwd: project, env }), /Unknown option/);
  await assert.rejects(run(process.execPath, [launcher, 'install', '--port', '4321'], { cwd: project, env }), /Unknown option/);
  await writeFile(join(project, 'package.json'), '{');
  await assert.rejects(runInstaller(project), /Invalid package.json/);
  await writeFile(join(project, 'package.json'), JSON.stringify({ packageManager: 'pnpm@10.0.0' }));
  await assert.rejects(runInstaller(project), /needs an npm project/);
});

test('upgrades keep the dependency section and an older recommendation requires opt-in', async () => {
  const project = await makeProject('upgrade', olderEve);
  await run('npm', ['install', '--save-exact', 'eve-lens@' + previousLens], { cwd: project, env });
  sendIndex({ schemaVersion: 1, recommended: { [olderEve]: currentLens } });
  const preview = await runInstaller(project, '--dry-run');
  assert.match(preview.stdout, /Would upgrade eve-lens@0\.1\.0 to eve-lens@0\.2\.0 in dependencies/);
  assert.equal((await jsonFile(project, 'package.json')).dependencies['eve-lens'], previousLens);
  assert.match((await runInstaller(project)).stderr, /npx eve-lens start/);
  assert.equal((await jsonFile(project, 'package.json')).dependencies['eve-lens'], currentLens);

  sendIndex();
  const lock = await readFile(join(project, 'package-lock.json'), 'utf8');
  assert.match((await runInstaller(project, '--dry-run')).stderr, /--allow-downgrade/);
  await assert.rejects(runInstaller(project), /--allow-downgrade/);
  assert.equal((await jsonFile(project, 'package.json')).dependencies['eve-lens'], currentLens);
  assert.equal(await readFile(join(project, 'package-lock.json'), 'utf8'), lock);
  await runInstaller(project, '--allow-downgrade');
  assert.equal((await jsonFile(project, 'package.json')).dependencies['eve-lens'], previousLens);
  assert.equal((await jsonFile(project, 'node_modules/eve/package.json')).version, olderEve);
});

test('launch after an Eve update waits for consent and relaunches the upgraded CLI with the original arguments', async () => {
  const project = await makeProject('launch-upgrade', olderEve);
  sendIndex();
  await runInstaller(project);
  await run('npm', ['install', 'eve@' + newerEve], { cwd: project, env });
  const lens = join(project, 'node_modules/eve-lens');
  await cp(join(launcher, '..'), join(lens, 'src'), { recursive: true });
  await writeFile(join(lens, 'src/eve-versions.json'), JSON.stringify([olderEve]));
  await writeFile(join(lens, 'src/package.json'), '{"type":"module"}');
  const tty = join(workspace, 'terminal.mjs');
  await writeFile(tty, `process.stdin.isTTY = true; process.stderr.isTTY = true;`);
  const cli = join(lens, 'src/cli.js');
  const args = ['start', '--project', project, '--no-open', '--port', '4321'];
  const launch = answer => {
    const result = run(process.execPath, ['--import', tty, cli, ...args], { cwd: workspace, env, timeout: 10000 });
    result.child.stdin.end(answer);
    return result;
  };
  const lock = await readFile(join(project, 'package-lock.json'), 'utf8');
  await assert.rejects(run(process.execPath, [cli, ...args], { cwd: workspace, env, timeout: 5000 }), /npx eve-lens install/);
  sendIndex({ schemaVersion: 1, recommended: { [olderEve]: previousLens } });
  await assert.rejects(launch('y\n'), noticeMatches(/No tested eve-lens release is listed/));
  sendIndex({ schemaVersion: 1, recommended: { [newerEve]: previousLens } });
  await assert.rejects(launch('y\n'), noticeMatches(/cannot run it. Check for a corrected release/));
  sendIndex({ schemaVersion: 1, recommended: { [newerEve]: '0.0.9' } });
  await assert.rejects(launch('y\n'), noticeMatches(/eve-lens 0\.1\.0 is too new for Eve .*Preview the downgrade to eve-lens 0\.0\.9/));
  await assert.rejects(run(process.execPath, [cli, ...args, '--json'], { cwd: workspace, env }), ({ stderr }) => {
    const result = JSON.parse(stderr);
    assert.match(result.error, /interactive terminal/);
    assert.match(result.command, /npx eve-lens install --project/);
    return true;
  });
  sendIndex();
  await assert.rejects(launch('n\n'), ({ stderr }) => {
    assert.match(stripVTControlCharacters(stderr), /! {2}Update declined.\s+eve-lens did not start. No changes made./);
    assert.match(stderr, /npx eve-lens install --project/);
    return true;
  });
  assert.equal(await readFile(join(project, 'package-lock.json'), 'utf8'), lock);
  assert.equal((await jsonFile(project, 'package.json')).devDependencies['eve-lens'], previousLens);
  const { stdout, stderr } = await launch('y\n');
  assert.match(stderr, /0\.1\.0 → 0\.2\.0/);
  assert.match(stderr, /Update and start/);
  assert.match(stripVTControlCharacters(stderr), /Update required\s+eve-lens cannot start with Eve 1\.22\.0\.\s+eve-lens +0\.1\.0 → 0\.2\.0/);
  assert.ok(stderr.indexOf('devDependencies') < stderr.indexOf('Update and start'));
  assert.ok(stderr.includes(project));
  assert.deepEqual(JSON.parse(stdout), args);
  assert.equal((await jsonFile(project, 'package.json')).devDependencies['eve-lens'], currentLens);
  assert.equal((await jsonFile(project, 'node_modules/eve/package.json')).version, newerEve);
});

test('install previews preserve an explicit project path and expose one JSON result without mutating it', async () => {
  sendIndex();
  const project = await makeProject('another project', olderEve);
  const host = await makeProject('command-host');
  const args = ['--project', project, '--dry-run'];
  const preview = await runInstaller(host, ...args);
  assert.ok(preview.stderr.includes('npx eve-lens install --project'));
  assert.ok(preview.stderr.includes(project));
  assert.doesNotMatch(preview.stdout, /npx/);
  const { stdout, stderr } = await runInstaller(host, ...args, '--json');
  assert.equal(stderr, '');
  const result = JSON.parse(stdout);
  assert.equal(result.outcome, 'planned');
  assert.equal(result.project, await realpath(project));
  assert.equal(result.version, previousLens);
  assert.equal((await jsonFile(project, 'package.json')).devDependencies, undefined);
  const help = await runInstaller(host, '--help');
  assert.doesNotMatch(help.stdout, /--no-open/);
});

test('install finds the owning Eve manifest only from agent folders and respects package boundaries', async () => {
  sendIndex();
  const root = await makeProject('agent-parent', olderEve);
  for (const folder of ['agent', 'agents', 'agents/support', 'agents/support/agent']) {
    const path = join(root, folder);
    await mkdir(path, { recursive: true });
    const result = await runInstaller(path, '--dry-run', '--json');
    assert.equal(JSON.parse(result.stdout).project, await realpath(root));
  }
  const member = join(root, 'agents/support');
  await writeFile(join(member, 'package.json'), '{}');
  await assert.rejects(runInstaller(join(member, 'agent')), /No package.json .*--project/);
  await mkdir(join(root, 'other'));
  await assert.rejects(runInstaller(join(root, 'other')), /No package.json .*--project/);
  await assert.rejects(runInstaller(root, '--project', 'missing'), /Project folder not found .*agent\/ or agents\//);
  assert.equal((await jsonFile(root, 'package.json')).devDependencies, undefined);
});

test('install repairs a missing pinned package once and leaves the next run unchanged', async () => {
  sendIndex();
  const root = await makeProject('reinstall', olderEve);
  await runInstaller(root);
  await rm(join(root, 'node_modules/eve-lens'), { recursive: true });
  assert.match((await runInstaller(root, '--dry-run')).stdout, /Would reinstall eve-lens@0\.1\.0/);
  await runInstaller(root);
  assert.equal((await jsonFile(root, 'node_modules/eve-lens/package.json')).version, previousLens);
  assert.equal(JSON.parse((await runInstaller(root, '--json')).stdout).outcome, 'unchanged');
});

test('malformed project and header files identify the input and purpose without printing secrets', async () => {
  const root = await makeProject('bad-files');
  const text = '{\n "key": "private-value",\n}';
  await writeFile(join(root, 'package.json'), text);
  await assert.rejects(runInstaller(root), /Invalid package.json .*line 3 column 1.*read project dependencies/);
  await writeFile(join(root, 'headers.json'), text);
  const start = () => run(process.execPath, [launcher, 'start', '--eve-headers', 'headers.json'], { cwd: root, env });
  await assert.rejects(start(), ({ stderr }) => {
    assert.match(stderr, /headers.json at line 3 column 1.*load Eve request headers/);
    assert.doesNotMatch(stderr, /private-value/);
    return true;
  });
  await writeFile(join(root, 'headers.json'), '{"origin":"private-value"}');
  await assert.rejects(start(), /Remove origin from headers.json/);
});

test('another launcher points to the compatible local CLI or explains which package to install', async () => {
  sendIndex();
  const root = await makeProject('different-launcher', newerEve);
  const host = await makeProject('different-host');
  await cp(join(launcher, '..'), join(host, 'src'), { recursive: true });
  await writeFile(join(host, 'package.json'), JSON.stringify({ type: 'module', version: previousLens }));
  await writeFile(join(host, 'src/eve-versions.json'), JSON.stringify([olderEve]));
  const tty = join(host, 'tty.mjs');
  await writeFile(tty, 'process.stdin.isTTY = process.stderr.isTTY = true;');
  const launch = () => run(process.execPath, ['--import', tty, join(host, 'src/cli.js'), 'start', '--project', root], { cwd: host, env, timeout: 5000 });
  await assert.rejects(launch(), noticeMatches(/no local eve-lens. Install eve-lens 0.2.0 for Eve/));
  await runInstaller(root);
  await assert.rejects(launch(), ({ stderr }) => {
    assert.match(stderr, /already has 0.2.0/);
    assert.ok(stderr.includes(join('node_modules', 'eve-lens', 'src', 'cli.js')));
    assert.match(stderr, /start --project/);
    assert.doesNotMatch(stderr, /Update and start/);
    return true;
  });
});

test('missing Eve version identifies the package file before checking releases', async () => {
  const root = await makeProject('missing-version', olderEve);
  const path = join(root, 'node_modules/eve/package.json');
  const pkg = await jsonFile(root, 'node_modules/eve/package.json');
  delete pkg.version;
  await writeFile(path, JSON.stringify(pkg));
  await assert.rejects(runInstaller(root), ({ stderr }) => {
    assert.ok(stderr.includes(path));
    assert.match(stderr, /Missing Eve version .*Reinstall project dependencies/);
    return true;
  });
});
