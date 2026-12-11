import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const coreVersion = '(?:0|[1-9][0-9]*)';
const versionCore = coreVersion + '\\.' + coreVersion + '\\.' + coreVersion;
const stableVersion = new RegExp('^' + versionCore + '$');
const exactVersion = new RegExp('^' + versionCore + '(?:-[0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*)?$');

export function validateTag(tag, version) {
  if (!exactVersion.test(version) || tag !== 'v' + version) {
    throw new Error('Release tag ' + tag + ' must match package version ' + version + '.');
  }
}

function newerThan(left, right) {
  const leftParts = left.split('.').map(BigInt);
  const rightParts = right.split('.').map(BigInt);
  const difference = leftParts.findIndex((part, index) => part !== rightParts[index]);
  return difference !== -1 && leftParts[difference] > rightParts[difference];
}

export function nextCompatibilityIndex(previous, eveVersions, version) {
  if (!stableVersion.test(version)) throw new Error('The compatibility index requires a stable workbench version.');
  const recommended = previous?.recommended;
  if (previous?.schemaVersion !== 1 || !recommended || typeof recommended !== 'object' || Array.isArray(recommended)) {
    throw new Error('The previous compatibility index has an invalid schema.');
  }
  for (const [eve, workbench] of Object.entries(recommended)) {
    if (!exactVersion.test(eve) || typeof workbench !== 'string' || !stableVersion.test(workbench)) {
      throw new Error('The previous compatibility index contains an invalid version.');
    }
    if (newerThan(workbench, version)) throw new Error('A newer stable workbench release already exists.');
  }
  if (!Array.isArray(eveVersions) || !eveVersions.length
    || !eveVersions.every(eve => typeof eve === 'string' && exactVersion.test(eve))) {
    throw new Error('The supported Eve list must contain at least one exact version.');
  }
  const tested = Object.fromEntries(eveVersions.map(eve => [eve, version]));
  return { schemaVersion: 1, recommended: { ...recommended, ...tested } };
}

export function releaseNotes(changelog, version, eveVersions, publish) {
  const sections = changelog.split(/^## /m).slice(1);
  const versionHeading = heading => [version, '[' + version + ']'].some(label =>
    heading === label || heading.startsWith(label + ' ') || heading.startsWith(label + '('));
  const section = sections.find(part => versionHeading(part.split('\n', 1)[0]));
  const notes = section ?? (!publish ? sections.find(part => part.startsWith('Unreleased\n')) : null);
  if (!notes) throw new Error('Add a changelog section for ' + version + ' before publishing.');
  return notes.slice(notes.indexOf('\n') + 1).trim() + '\n\n'
    + '### Tested Eve versions\n\n' + eveVersions.map(eve => '- `' + eve + '`\n').join('');
}

async function main() {
  const { values } = parseArgs({ options: {
    tag: { type: 'string' },
    output: { type: 'string' },
    previous: { type: 'string' },
    publish: { type: 'boolean', default: false },
  } });
  const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
  const { version } = await readJson(new URL('../package.json', import.meta.url));
  const eveVersions = await readJson(new URL('../src/eve-versions.json', import.meta.url));
  validateTag(values.tag ?? 'v' + version, version);
  const notes = releaseNotes(await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8'), version, eveVersions, values.publish);
  const previous = values.previous ? await readJson(values.previous) : { schemaVersion: 1, recommended: {} };
  const index = stableVersion.test(version) ? nextCompatibilityIndex(previous, eveVersions, version) : null;
  const output = resolve(values.output);
  await mkdir(output, { recursive: true });
  await writeFile(join(output, 'release-notes.md'), notes);
  if (index) await writeFile(join(output, 'eve-compatibility.json'), JSON.stringify(index, null, 2) + '\n');
  console.log('Prepared v' + version + ' for Eve ' + eveVersions.join(', ') + '.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
