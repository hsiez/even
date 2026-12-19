import { readFile, realpath, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

const setup = 'https://eve.dev/docs/getting-started';

export async function projectFolder(path) {
  try {
    const project = await realpath(path);
    if ((await stat(project)).isDirectory()) return project;
  } catch (error) {
    if (!['ENOENT', 'ENOTDIR'].includes(error.code)) throw error;
  }
  throw new Error('Project folder not found at ' + resolve(path) + '. Set --project to the folder containing package.json and agent/ or agents/.');
}

export function parseJson(text, file, purpose) {
  try {
    return JSON.parse(text);
  } catch (error) {
    const point = error.message.match(/line \d+ column \d+/)?.[0];
    const location = point ? ' at ' + point : error.message.includes('Unexpected end') ? ' at the end of the file' : '';
    throw new Error('Invalid ' + file + location + '. Fix the JSON so eve-lens can ' + purpose + '.', { cause: error });
  }
}

export async function resolveInstalledEve(project) {
  const require = createRequire(join(project, 'package.json'));
  let entry;
  try {
    entry = require.resolve('eve');
  } catch (error) {
    if (error.code === 'ERR_INVALID_PACKAGE_CONFIG') {
      throw Object.assign(new Error('Invalid Eve package configuration. Check ' + error.message), { link: setup });
    }
    throw Object.assign(new Error('Eve is not installed.'), { code: 'EVE_MISSING', project, link: setup });
  }
  let packageRoot = dirname(entry);
  while (dirname(packageRoot) !== packageRoot) {
    const path = join(packageRoot, 'package.json');
    try {
      const metadata = parseJson(await readFile(path, 'utf8'), path, 'check the Eve version');
      if (metadata?.name === 'eve') {
        if (typeof metadata.version === 'string' && metadata.version) return { packageRoot, version: metadata.version };
        throw Object.assign(new Error('Missing Eve version in ' + path + '. Reinstall project dependencies.'), { link: setup });
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    packageRoot = dirname(packageRoot);
  }
  throw Object.assign(new Error('No Eve package.json found above ' + entry + '. Reinstall project dependencies.'), { link: setup });
}
