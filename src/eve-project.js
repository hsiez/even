import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

export async function resolveInstalledEve(project) {
  const require = createRequire(join(project, 'package.json'));
  let entry;
  try {
    entry = require.resolve('eve');
  } catch {
    throw new Error('The selected project must have Eve installed. Run its package install first.');
  }
  let packageRoot = dirname(entry);
  let metadata;
  for (;;) {
    try {
      const candidate = JSON.parse(await readFile(join(packageRoot, 'package.json'), 'utf8'));
      if (candidate.name === 'eve') {
        metadata = candidate;
        break;
      }
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    const parent = dirname(packageRoot);
    if (parent === packageRoot) throw new Error('Cannot locate the installed Eve package.');
    packageRoot = parent;
  }
  return { packageRoot, version: metadata.version };
}
