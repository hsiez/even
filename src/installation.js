import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { basename, dirname, isAbsolute, join, relative, sep } from 'node:path';
import { parseJson, projectFolder, resolveInstalledEve } from './eve-project.js';
import { exactVersion, newerThan, readRecommendations } from './compatibility-index.js';

const execute = promisify(execFile);
const packageName = 'eve-lens';
const releaseList = 'https://github.com/hsiez/eve-lens/releases';
export const releases = releaseList + '/latest';
const indexUrl = releases + '/download/eve-compatibility.json';

async function readJson(path) {
  return parseJson(await readFile(path, 'utf8'), path, 'verify the installed version');
}

export function noRelease(eve) {
  return Object.assign(new Error('No tested eve-lens release is listed for Eve ' + eve + '. Check releases for supported versions.'), { heading: 'No compatible release found.', link: releases });
}

export function loadIndex(status, eve) {
  return status.progress('Checking compatibility with Eve ' + eve, fetchIndex);
}

async function fetchIndex() {
  let response;
  try {
    response = await fetch(indexUrl, { signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new Error('Could not check compatible eve-lens versions. Check your connection to GitHub and retry.');
  }
  if (response.status === 404) {
    throw Object.assign(new Error('GitHub has no compatibility list for the latest eve-lens release. Check releases before retrying.'), { link: releaseList });
  }
  if (!response.ok) {
    throw Object.assign(new Error('GitHub could not return compatible versions (HTTP ' + response.status + '). Try again later.'), { link: releases });
  }
  const index = await response.json().catch(() => null);
  try {
    return readRecommendations(index);
  } catch (error) {
    const issue = error.code === 'INVALID_SCHEMA' ? 'has an invalid format' : 'contains an invalid version';
    throw Object.assign(new Error('Cannot verify compatibility. The release list ' + issue + '. Check for a corrected release.', { cause: error }), { link: releases });
  }
}

export function workbenchManifest(manifestPath) {
  return createRequire(manifestPath).resolve(packageName + '/package.json');
}

async function installedWorkbench(manifestPath) {
  try {
    const path = workbenchManifest(manifestPath);
    const { version } = await readJson(path);
    return { version, folder: dirname(path) };
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    return null;
  }
}

function runNpm(project, args) {
  const options = { cwd: project, encoding: 'utf8' };
  const npmPath = process.env.npm_execpath;
  if (npmPath && basename(npmPath) === 'npm-cli.js') {
    return execute(process.execPath, [npmPath, ...args], options);
  }
  if (process.platform === 'win32') {
    return execute('npm.cmd ' + args.join(' '), { ...options, shell: true });
  }
  return execute('npm', args, options);
}

function declaredEve(manifest) {
  return manifest.optionalDependencies?.eve ?? manifest.dependencies?.eve ?? manifest.devDependencies?.eve;
}

async function confirmLockedEve(project, manifest, version) {
  const declared = declaredEve(manifest);
  if (declared === version) return;
  const result = await runNpm(project, ['ls', 'eve', '--depth=0', '--package-lock-only', '--json']).catch(error => {
    if (error.code === 'ENOENT') throw error;
    return null;
  });
  if (result) {
    const { dependencies } = JSON.parse(result.stdout);
    const locked = dependencies?.[manifest.name]?.dependencies?.eve ?? dependencies?.eve;
    if (locked?.version === version) return;
  }
  throw new Error('The npm lockfile does not confirm Eve ' + version + '. Sync package-lock.json with the installed Eve version to prevent npm from changing Eve.');
}

function installPlan(manifest, installed, pinned, version) {
  const target = manifest.dependencies?.[packageName] !== undefined && manifest.devDependencies?.[packageName] === undefined
    ? 'dependencies' : 'devDependencies';
  const versions = [installed, pinned].filter(value => typeof value === 'string' && exactVersion.test(value));
  const newer = versions.find(value => newerThan(value.split('-')[0], version));
  const from = newer ?? versions[0];
  const spec = packageName + '@' + version;
  if (!from) return { target, action: 'install', change: 'install ' + spec };
  if (from === version) {
    const action = installed === version ? 'pin' : 'reinstall';
    return { target, action, change: action + ' ' + spec };
  }
  const action = newer ? 'downgrade' : 'upgrade';
  return { target, action, from, change: action + ' ' + packageName + '@' + from + ' to ' + spec, downgrade: Boolean(newer) };
}

function missingManifest(project) {
  return new Error('No package.json in ' + project + '. To save eve-lens, set --project to the folder containing package.json and agent/ or agents/.');
}

async function findManifest(folder) {
  const project = await projectFolder(folder);
  let root = project;
  for (;;) {
    const manifestPath = join(root, 'package.json');
    try {
      const text = await readFile(manifestPath, 'utf8');
      const manifest = parseJson(text, 'package.json in ' + root, 'read project dependencies');
      if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
        throw new Error('Invalid package.json in ' + root + '. Put project dependencies in a JSON object enclosed in {}.');
      }
      if (root !== project && !declaredEve(manifest)) throw missingManifest(project);
      return { project: root, manifestPath, manifest };
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const parent = dirname(root);
      if (root === parent || (!['agent', 'agents'].includes(basename(root)) && basename(parent) !== 'agents')) {
        throw missingManifest(project);
      }
      root = parent;
    }
  }
}

export async function readProject(folder) {
  const { project, manifestPath, manifest } = await findManifest(folder);
  if (manifest.packageManager && !/^npm@/.test(manifest.packageManager)) {
    throw new Error('This installer needs an npm project. Choose an npm project with --project.');
  }
  if (manifest.optionalDependencies?.[packageName] !== undefined ||
      (manifest.dependencies?.[packageName] !== undefined && manifest.devDependencies?.[packageName] !== undefined)) {
    const fix = manifest.optionalDependencies?.[packageName] !== undefined
      ? 'Remove eve-lens from optionalDependencies.'
      : 'Keep eve-lens in only one section, dependencies or devDependencies.';
    throw new Error('Edit package.json. ' + fix);
  }
  return { project, manifestPath, manifest };
}

export async function prepareInstall(context, eve, version) {
  const { project, manifest, manifestPath } = context;
  const pinned = manifest.devDependencies?.[packageName] ?? manifest.dependencies?.[packageName];
  const installed = (await installedWorkbench(manifestPath))?.version ?? null;
  if (pinned === version && installed === version) return null;
  await confirmLockedEve(project, manifest, eve);
  return { ...installPlan(manifest, installed, pinned, version), project, manifestPath, eve, version, installed };
}

export async function installWorkbench({ project, manifestPath, eve, target, version }, status) {
  const packageSpec = packageName + '@' + version;
  const args = ['install', target === 'dependencies' ? '--save-prod' : '--save-dev', '--save-exact',
    '--package-lock', '--ignore-scripts', '--include=dev', '--no-fund', '--no-audit', '--no-progress', packageSpec];
  const result = await status.progress('Installing eve-lens ' + version, () => runNpm(project, args)).catch(error => {
    if (error.code === 'ENOENT') throw error;
    if (!status.json && error.stderr) process.stderr.write(error.stderr);
    throw new Error('npm could not install ' + packageSpec + '. Review the npm log and retry.', { cause: error });
  });
  if (!status.json && result.stderr) process.stderr.write(result.stderr);
  return status.progress('Verifying installation', async () => {
    const { version: installedEve } = await resolveInstalledEve(project);
    if (installedEve !== eve) throw new Error('npm changed Eve from ' + eve + ' to ' + installedEve + '. Review package-lock.json and restore the expected Eve version before retrying.');
    const updated = await readJson(manifestPath);
    const installed = await installedWorkbench(manifestPath);
    if (updated[target]?.[packageName] !== version || installed?.version !== version) {
      throw new Error('npm finished without installing and pinning ' + packageSpec + '. Check ' + target + ' in package.json and the installed version in node_modules/eve-lens.');
    }
    const { folder } = installed;
    const path = relative(project, folder);
    return isAbsolute(path) || path.startsWith('..' + sep) ? folder : '.' + sep + path;
  });
}
