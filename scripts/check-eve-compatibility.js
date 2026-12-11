import { spawnSync } from 'node:child_process';
import { appendFile, copyFile, cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import supportedVersions from '../src/eve-versions.json' with { type: 'json' };

const repo = fileURLToPath(new URL('../', import.meta.url));
const fixture = join(repo, 'test/fixtures/project');
const registryVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const stableVersion = /^\d+\.\d+\.\d+$/;
const integrationTests = ['test/inspection.test.js', 'test/integration.test.js', 'test/replay.test.js', 'test/traces.test.js'];
const requiredChecks = [
  'real Eve inspection never evaluates authored modules or creates runtime state',
  'empty and malformed traces are omitted and detail returns 404 until a valid span exists',
  'real Eve delivers messages, replays events and records traces through HTTP',
  'installed Eve client detects incomplete finite replay on EOF and socket loss',
  'Eve trace store follows linked spools, reads new segments, and filters exact session identity',
];
function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: repo,
    encoding: 'utf8',
    timeout: 6 * 60 * 1000,
    maxBuffer: 4 * 1024 * 1024,
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

function candidateVersions() {
  const result = run('npm', ['view', 'eve', 'versions', 'time', 'dist-tags', '--json']);
  if (result.status !== 0) throw new Error(result.stderr.trim() || 'Could not read Eve registry metadata.');
  return selectCandidates(JSON.parse(result.stdout), supportedVersions);
}

export function selectCandidates(metadata, supported) {
  const versions = metadata.versions.filter(version => registryVersion.test(version));
  const newest = list => list.toSorted((a, b) => Date.parse(metadata.time[b]) - Date.parse(metadata.time[a]))[0];
  const latest = metadata['dist-tags']?.latest;
  const stable = stableVersion.test(latest) && versions.includes(latest)
    ? latest
    : newest(versions.filter(version => stableVersion.test(version)));
  const prerelease = newest(versions.filter(version => !stableVersion.test(version)));
  return [...new Set([stable, prerelease].filter(Boolean))]
    .filter(version => !supported.includes(version));
}

async function install(version, workspace, baseline) {
  const dependencyRoot = join(workspace, 'dependencies');
  await mkdir(dependencyRoot);
  if (baseline) {
    await copyFile(join(fixture, 'package.json'), join(dependencyRoot, 'package.json'));
    await copyFile(join(fixture, 'package-lock.json'), join(dependencyRoot, 'package-lock.json'));
  } else {
    const manifest = await readJson(join(fixture, 'package.json'));
    await writeFile(join(dependencyRoot, 'package.json'), JSON.stringify({
      ...manifest,
      dependencies: { ...manifest.dependencies, eve: version },
    }));
  }
  const args = [baseline ? 'ci' : 'install', '--ignore-scripts', '--no-audit', '--no-fund'];
  const result = run('npm', args, { cwd: dependencyRoot });
  if (result.status !== 0) throw new Error((result.stderr || result.stdout).trim());
  const modules = join(dependencyRoot, 'node_modules');
  const installed = await readJson(join(modules, 'eve/package.json'));
  if (installed.version !== version) throw new Error('Installed Eve version differs from the requested version.');
  return modules;
}

async function prepareTests(workspace, version) {
  await cp(join(repo, 'src'), join(workspace, 'src'), { recursive: true });
  await cp(join(repo, 'test'), join(workspace, 'test'), {
    recursive: true,
    filter: path => !['node_modules', '.eve'].includes(basename(path)),
  });
  const testProject = join(workspace, 'test/fixtures/project');
  for (const file of ['package.json', 'package-lock.json']) {
    await copyFile(join(workspace, 'dependencies', file), join(testProject, file));
  }
  for (const file of ['package.json', 'openapi.yaml']) {
    await copyFile(join(repo, file), join(workspace, file));
  }
  await symlink(join(repo, 'node_modules'), join(workspace, 'node_modules'));
  await writeFile(join(workspace, 'src/eve-versions.json'), JSON.stringify([version]));
}

export function classifyProbe(version, { status, stdout }) {
  const passed = new Set(Array.from(stdout.matchAll(/^ok \d+ - (.+)$/gm), match => match[1]));
  if (status !== 0 || !/^# skipped 0$/m.test(stdout) || !requiredChecks.every(name => passed.has(name))) {
    return { version, status: 'Failed', details: 'One or more real-Eve checks failed or were skipped' };
  }
  return { version, status: 'Passed', details: 'Discovery, chat streaming, replay and trace checks passed' };
}

async function probe(version, baseline, tarball) {
  const workspace = await mkdtemp(join(tmpdir(), 'even-eve-compat-'));
  try {
    const modules = await install(version, workspace, baseline);
    await prepareTests(workspace, version);
    const networkFixture = pathToFileURL(join(workspace, 'test/helpers/eve-compatibility-network.js'));
    const env = {
      PATH: process.env.PATH,
      CI: process.env.CI,
      HOME: workspace,
      NODE_OPTIONS: '--import=' + networkFixture.href,
      EVEN_TEST_NODE_MODULES: modules,
    };
    const result = run(process.execPath, ['--test', '--test-reporter=tap', ...integrationTests], { cwd: workspace, env });
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
    const compatibility = classifyProbe(version, result);
    if (!tarball || compatibility.status !== 'Passed') return compatibility;
    const packed = run(process.execPath, ['scripts/verify-pack.js', tarball, join(workspace, 'dependencies')], { env });
    process.stdout.write(packed.stdout);
    process.stderr.write(packed.stderr);
    return packed.status === 0
      ? { ...compatibility, details: 'Real-Eve checks and installed tarball passed' }
      : { version, status: 'Failed', details: 'The installed tarball smoke test failed' };
  } catch (error) {
    console.error(error.message);
    return { version, status: 'Blocked', details: 'Could not install Eve or run the compatibility harness' };
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}

async function main() {
  const [requested, argument, ...unexpected] = process.argv.slice(2);
  const tarball = requested === '--tarball' && argument ? resolve(argument) : undefined;
  if (unexpected.length || (!tarball && (argument || (requested && requested !== '--discover' && !registryVersion.test(requested))))) {
    throw new Error('Usage: npm run test:eve-compatibility -- [--discover | exact-version | --tarball path]');
  }

  const fixtureManifest = await readJson(join(fixture, 'package.json'));
  const baseline = fixtureManifest.dependencies.eve;
  if (!supportedVersions.includes(baseline) || !supportedVersions.every(version => registryVersion.test(version))) {
    throw new Error('The Eve fixture must pin a supported version and the support list must contain exact versions.');
  }

  const results = [await probe(baseline, true, tarball)];
  if (results[0].status === 'Passed') {
    const additional = requested === '--discover'
      ? candidateVersions()
      : requested && !tarball ? [requested] : supportedVersions.filter(version => version !== baseline);
    for (const version of additional) {
      if (version !== baseline) results.push(await probe(version, false, tarball));
    }
  }
  const summary = [
    '### Eve compatibility',
    '',
    '| Eve version | Result | Details |',
    '| --- | --- | --- |',
    ...results.map(({ version, status, details }) => '| ' + version + ' | ' + status + ' | ' + details + ' |'),
    '',
  ].join('\n');
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
  if (results[0].status !== 'Passed' || (requested !== '--discover' && results.some(result => result.status !== 'Passed'))) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
