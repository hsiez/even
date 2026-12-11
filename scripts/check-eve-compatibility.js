import { spawnSync } from 'node:child_process';
import { appendFile, copyFile, cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import workbenchManifest from '../package.json' with { type: 'json' };
import supportedVersions from '../src/eve-versions.json' with { type: 'json' };

const packageName = workbenchManifest.name;
const repo = fileURLToPath(new URL('../', import.meta.url));
const fixture = join(repo, 'test/fixtures/project');
const registryVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const stableVersion = /^\d+\.\d+\.\d+$/;
const integrationTests = ['test/inspection.test.js', 'test/integration.test.js', 'test/eve-client.test.js', 'test/traces.test.js'];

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

async function install(version, dependencyRoot, baseline, tarball) {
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
  const commands = [[baseline ? 'ci' : 'install']];
  if (tarball) commands.push(['install', '--no-save', tarball]);
  for (const command of commands) {
    const result = run('npm', [...command, '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: dependencyRoot });
    if (result.status !== 0) throw new Error((result.stderr || result.stdout).trim());
  }
  if (tarball) await cp(join(fixture, 'agent'), join(dependencyRoot, 'agent'), { recursive: true });
  const modules = join(dependencyRoot, 'node_modules');
  const installed = await readJson(join(modules, 'eve/package.json'));
  if (installed.version !== version) throw new Error('Installed Eve version differs from the requested version.');
  return modules;
}

async function prepareTests(workspace, version, workbench, tests) {
  if (workbench === repo) {
    await cp(join(repo, 'src'), join(workspace, 'src'), { recursive: true });
    await writeFile(join(workspace, 'src/eve-versions.json'), JSON.stringify([version]));
  } else {
    await symlink(join(workbench, 'src'), join(workspace, 'src'));
  }
  await cp(join(repo, 'test/helpers'), join(workspace, 'test/helpers'), { recursive: true });
  const testProject = join(workspace, 'test/fixtures/project');
  await cp(join(fixture, 'agent'), join(testProject, 'agent'), { recursive: true });
  for (const testFile of tests) {
    await copyFile(join(repo, testFile), join(workspace, testFile));
  }
  for (const file of ['package.json', 'package-lock.json']) {
    await copyFile(join(workspace, 'dependencies', file), join(testProject, file));
  }
  for (const file of ['package.json', 'openapi.yaml']) {
    await copyFile(join(workbench, file), join(workspace, file));
  }
  await symlink(join(repo, 'node_modules'), join(workspace, 'node_modules'));
}

async function probe(version, baseline, tarball) {
  const workspace = await mkdtemp(join(tmpdir(), 'even-eve-compat-'));
  try {
    const project = join(workspace, 'dependencies');
    const modules = await install(version, project, baseline, tarball);
    const workbench = tarball ? join(modules, packageName) : repo;
    const tests = tarball ? [...integrationTests, 'test/search-integration.test.js'] : integrationTests;
    await prepareTests(workspace, version, workbench, tests);
    const env = {
      PATH: process.env.PATH,
      CI: process.env.CI,
      HOME: workspace,
      NODE_OPTIONS: '--import=' + pathToFileURL(join(workspace, 'test/helpers/eve-compatibility-network.js')).href,
      EVEN_TEST_NODE_MODULES: modules,
    };
    const result = run(process.execPath, [join(repo, 'scripts/run-eve-tests.js'), ...tests], { cwd: workspace, env });
    process.stdout.write(result.stdout);
    process.stderr.write(result.stderr);
    if (result.status !== 0) return { version, status: 'Failed', details: 'One or more real-Eve checks failed or were skipped' };
    if (tarball) {
      const cli = run(process.execPath, ['scripts/verify-pack.js', project], { env });
      process.stdout.write(cli.stdout);
      process.stderr.write(cli.stderr);
      if (cli.status !== 0) return { version, status: 'Failed', details: 'The installed workbench CLI failed' };
    }
    return { version, status: 'Passed', details: tarball
      ? 'Real-Eve checks and installed workbench CLI passed'
      : 'Discovery, chat streaming, replay and trace checks passed' };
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
