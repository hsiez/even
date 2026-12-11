#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { resolveInstalledEve } from './eve-project.js';
import { readRecommendations } from './compatibility-index.js';

const packageName = 'even-workbench';
const indexUrl = 'https://github.com/hsiez/even/releases/latest/download/eve-compatibility.json';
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

  return readRecommendations(await response.json().catch(() => null));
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

function runNpm(project, args, stdio) {
  const options = { cwd: project, stdio, encoding: 'utf8' };
  const npmPath = process.env.npm_execpath;
  if (npmPath && basename(npmPath) === 'npm-cli.js') {
    return spawnSync(process.execPath, [npmPath, ...args], options);
  }
  if (process.platform === 'win32') {
    return spawnSync('npm.cmd ' + args.join(' '), { ...options, shell: true });
  }
  return spawnSync('npm', args, options);
}

function confirmLockedEve(project, manifest, version) {
  const declared = manifest.optionalDependencies?.eve ?? manifest.dependencies?.eve ?? manifest.devDependencies?.eve;
  if (declared === version) return;
  const result = runNpm(project, ['ls', 'eve', '--depth=0', '--package-lock-only', '--json'], 'pipe');
  if (result.error) throw result.error;
  if (result.status === 0) {
    const { dependencies } = JSON.parse(result.stdout);
    const locked = dependencies?.[manifest.name]?.dependencies?.eve ?? dependencies?.eve;
    if (locked?.version === version) return;
  }
  throw new Error('The npm lockfile does not confirm Eve ' + version + '. Align the project lockfile and installed Eve before installing eve-reader.');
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

  confirmLockedEve(project, manifest, eve);
  const result = runNpm(project, ['install', '--save-dev', '--save-exact', '--package-lock', '--ignore-scripts', packageSpec], 'inherit');
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('npm did not finish installing ' + packageSpec + '.');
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
