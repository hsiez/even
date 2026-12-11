import assert from 'node:assert/strict';
import test from 'node:test';
import { nextCompatibilityIndex, releaseNotes, validateTag } from '../scripts/release-plan.js';

test('a release tag must match the package version exactly', () => {
  assert.doesNotThrow(() => validateTag('v0.2.0', '0.2.0'));
  assert.doesNotThrow(() => validateTag('v0.2.0-rc.1', '0.2.0-rc.1'));
  assert.throws(() => validateTag('v0.2.1', '0.2.0'), /must match package version/);
  assert.throws(() => validateTag('vlatest', 'latest'), /must match package version/);
});

test('the stable release updates tested Eve versions and keeps older recommendations', () => {
  const previous = { schemaVersion: 1, recommended: { '1.0.0-rc.6': '0.1.0', '1.0.0-rc.7': '0.1.0' } };
  const expected = { schemaVersion: 1, recommended: { '1.0.0-rc.6': '0.1.0', '1.0.0-rc.7': '0.2.0', '1.1.0': '0.2.0' } };
  const index = nextCompatibilityIndex(previous, ['1.0.0-rc.7', '1.1.0'], '0.2.0');
  assert.deepEqual(index, expected);
  assert.deepEqual(nextCompatibilityIndex(index, ['1.0.0-rc.7', '1.1.0'], '0.2.0'), expected);
});

test('an invalid index or older release cannot replace the current stable index', () => {
  const supported = ['1.0.0-rc.6'];
  const previous = { schemaVersion: 1, recommended: { '1.0.0-rc.6': '0.10.0' } };
  assert.throws(() => nextCompatibilityIndex(previous, supported, '0.2.0'), /newer stable/);
  assert.throws(() => nextCompatibilityIndex(previous, supported, '0.11.0-rc.1'), /requires a stable/);
  assert.throws(() => nextCompatibilityIndex({ schemaVersion: 2, recommended: {} }, supported, '0.11.0'), /invalid schema/);
  assert.throws(() => nextCompatibilityIndex(previous, [], '0.11.0'), /at least one exact version/);
});

test('publishing needs notes for the exact version and records the tested Eve versions', () => {
  const changelog = '# Changelog\n\n## Unreleased\n\n- Pending change.\n\n'
    + '## [0.2.0](https://example.test/releases/v0.2.0) (2026-12-10)\n\n- Launch a chat.\n';
  const supported = ['1.0.0-rc.6'];
  assert.equal(releaseNotes(changelog, '0.2.0', supported, true), '- Launch a chat.\n\n### Tested Eve versions\n\n- `1.0.0-rc.6`\n');
  assert.match(releaseNotes(changelog, '0.3.0', supported, false), /Pending change/);
  assert.throws(() => releaseNotes(changelog, '0.3.0', supported, true), /Add a changelog section/);
});
