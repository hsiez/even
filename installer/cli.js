#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { resolveInstalledEve } from './eve-project.js';

const packageName = 'even-workbench';
const indexUrl = 'https://github.com/hsiez/even/releases/latest/download/eve-compatibility.json';
const stableVersion = /^(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)$/;
const eveVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

async function readJson(path) {
  return JSON.parse(await readFile(path, 'utf8'));
}

async function loadIndex() {
  let response;
  try {
    response = await fetch(indexUrl, { signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new Error('Could not reach the eve-reader compatibility index. Try again.');
  }
  if (!response.ok) throw new Error('The eve-reader compatibility index is unavailable (HTTP ' + response.status + ').');

  const index = await response.json().catch(() => null);
  const recommended = index?.recommended;
  if (index?.schemaVersion !== 1 || !recommended || typeof recommended !== 'object' || Array.isArray(recommended)
    || !Object.entries(recommended).every(([eve, version]) =>
      eveVersion.test(eve) && typeof version === 'string' && stableVersion.test(version))) {
    throw new Error('The eve-reader compatibility index is invalid.');
  }
  return recommended;
}

async function installedWorkbenchVersion(manifestPath) {
  const require = createRequire(manifestPath);
  try {
    const manifest = await readJson(require.resolve(packageName + '/package.json'));
    return manifest.version;
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return null;
  }
}

function install(project, packageSpec) {
  const args = ['install', '--save-dev', '--save-exact', packageSpec];
  const npmPath = process.env.npm_execpath;
  const result = npmPath
    ? spawnSync(process.execPath, [npmPath, ...args], { cwd: project, stdio: 'inherit' })
    : spawnSync(process.platform === 'win32' ? 'npm.cmd ' + args.join(' ') : 'npm',
      process.platform === 'win32' ? [] : args,
      { cwd: project, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('npm did not finish installing ' + packageSpec + '.');
}

async function main() {
  const { values } = parseArgs({ options: {
    'dry-run': { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) {
    console.log('Run npx eve-reader-install [--dry-run] from an existing npm Eve project.');
    return;
  }
  const project = await realpath(process.cwd());
  const manifestPath = join(project, 'package.json');
  const manifest = await readJson(manifestPath).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    throw new Error('Run eve-reader-install from the Eve project root with its package.json.');
  });
  const { version: eve } = await resolveInstalledEve(project);
  const recommended = await loadIndex();
  if (!Object.hasOwn(recommended, eve)) {
    throw new Error('No tested eve-reader release is listed for Eve ' + eve + '.');
  }
  const version = recommended[eve];
  const packageSpec = packageName + '@' + version;
  console.log('Eve ' + eve + ' matches ' + packageSpec + '.');
  if (values['dry-run']) {
    console.log('Dry run. Would install ' + packageSpec + ' as an exact dev dependency.');
    return;
  }
  const pinned = manifest.devDependencies?.[packageName] ?? manifest.dependencies?.[packageName];
  if (pinned === version && await installedWorkbenchVersion(manifestPath) === version) {
    console.log(packageSpec + ' is already installed and pinned.');
    return;
  }

  install(project, packageSpec);
  const { version: installedEve } = await resolveInstalledEve(project);
  if (installedEve !== eve) throw new Error('npm changed Eve from ' + eve + ' to ' + installedEve + '. Check the project lockfile.');
  const updated = await readJson(manifestPath);
  if (updated.devDependencies?.[packageName] !== version || await installedWorkbenchVersion(manifestPath) !== version) {
    throw new Error('npm finished without installing and pinning ' + packageSpec + '. Check the project manifest.');
  }
  console.log('Installed ' + packageSpec + ' as an exact dev dependency.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
