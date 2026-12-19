import assert from 'node:assert/strict';
import test from 'node:test';
import { stripVTControlCharacters } from 'node:util';
import { terminal } from '../src/terminal.js';

function capture(isTTY, columns = 80) {
  const writes = [];
  const ui = terminal({ isTTY, columns, write: text => writes.push(text) }, {});
  return { ui, writes };
}

test('redirected output has no terminal control codes or transient progress', async () => {
  const { ui, writes } = capture(false);
  await ui.progress('Checking', async () => ui.success('Installed'));
  assert.equal(writes.join(''), 'Installed\n');
});

test('a failed install clears its animated line and stops drawing', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { ui, writes } = capture(true);
  await assert.rejects(ui.progress('Installing', async () => {
    t.mock.timers.tick(100);
    assert.notEqual(stripVTControlCharacters(writes[0]), stripVTControlCharacters(writes[1]));
    throw new Error('Offline');
  }), /Offline/);
  assert.equal(writes.at(-1), '\r\x1b[2K');
  const count = writes.length;
  t.mock.timers.tick(1000);
  assert.equal(writes.length, count);
});

test('short terminals avoid wrapping live progress onto a second line', async () => {
  const { ui, writes } = capture(true, 18);
  await ui.progress('Installing', async () => {});
  assert.deepEqual(writes, ['  Installing…\n']);
  assert.doesNotMatch(writes.join(''), /\r/);
});

test('plain presentation preserves meaning and narrow output keeps values intact', async () => {
  const writes = [];
  const ui = terminal({ isTTY: true, columns: 40, write: text => writes.push(text) }, {}, { 'no-color': true });
  const project = '/projects/workspace with spaces/my-agent';
  ui.planDetails({ project, version: '0.1.0', target: 'devDependencies' });
  await ui.progress('Checking releases', async () => {});
  ui.warning('Downgrade needs approval.');
  ui.action('npx eve-lens install --allow-downgrade');
  const output = writes.join('');
  assert.equal(stripVTControlCharacters(output), output);
  assert.ok(output.includes('Checking releases…'));
  assert.ok(output.includes('Project\n    ' + project));
  assert.ok(output.includes('  !  Downgrade needs approval.'));
  assert.ok(output.includes('  ↳  npx eve-lens install --allow-downgrade'));
});

test('install plans separate the version and align both destination values under it', () => {
  for (const inset of [2, 5]) {
    const { ui, writes } = capture(true, 80);
    ui.planDetails({ from: '0.1.0', version: '0.2.0', project: '/my-agent', target: 'devDependencies' }, inset);
    const indent = ' '.repeat(inset);
    assert.equal(stripVTControlCharacters(writes.join('')), [
      indent + 'eve-lens   0.1.0 → 0.2.0',
      '',
      indent + ' Project   /my-agent',
      indent + ' Save to   devDependencies',
      '',
    ].join('\n'));
  }
});

test('dry-run headings identify each change without repeating the version or adding an action row', () => {
  for (const [action, from, heading] of [
    ['install', undefined, 'Install eve-lens 0.1.0'],
    ['pin', undefined, 'Pin eve-lens 0.1.0'],
    ['reinstall', undefined, 'Reinstall eve-lens 0.1.0'],
    ['upgrade', '0.0.9', 'Update eve-lens 0.0.9 → 0.1.0'],
    ['downgrade', '0.2.0', 'Downgrade eve-lens 0.2.0 → 0.1.0'],
  ]) {
    const { ui, writes } = capture(true, 40);
    ui.installPreview({ action, from, version: '0.1.0', project: '/my-agent', target: 'devDependencies' });
    assert.equal(stripVTControlCharacters(writes.join('')),
      '  ' + heading + '\n\n   Project   /my-agent\n   Save to   devDependencies\n\n  i  No changes made.\n\n');
  }
});

test('field keys are dimmed without affecting values or alignment', () => {
  const { ui, writes } = capture(true, 40);
  ui.fields([['Project', 'my-agent'], ['Save to', 'devDependencies']]);
  assert.equal(writes[0], '  \x1b[2mProject\x1b[22m   my-agent\n');
  assert.equal(stripVTControlCharacters(writes[1]), '  Save to   devDependencies\n');
});

test('long installs keep progress on one line and clear it on success at any terminal height', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  for (const [columns, rows] of [[67, 30], [80, 11], [120, 40]]) {
    const writes = [];
    const ui = terminal({ isTTY: true, columns, rows, write: text => writes.push(text) }, {});
    await ui.progress('Checking Eve', async () => t.mock.timers.tick(1100));
    assert.equal(writes.at(-1), '\r\x1b[2K');
    assert.equal(writes.length, 13);
    assert.equal(writes[0], writes[10]);
    for (const frame of writes.slice(0, -1)) {
      assert.match(stripVTControlCharacters(frame), /^\r {2}[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] {2}Checking Eve$/);
    }
  }
});

test('Orbit fills its own cell, grows a five-cell brush and returns without moving the label', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { ui, writes } = capture(true);
  await ui.progress('Checking compatibility', async () => {});
  const start = writes.length;
  await ui.progress('Installing', async () => {
    t.mock.timers.tick(540);
    const frames = writes.slice(start).map(stripVTControlCharacters);
    assert.equal(frames.length, 28);
    assert.ok(frames.every(frame => frame.startsWith('\r  ') && frame.length === frames[0].length));
    for (let count = 1; count <= 5; count++) {
      assert.equal(frames[count - 1], '\r  ' + '⠿'.repeat(count) + '   Checking compatibility'.slice(count));
    }
    assert.ok(frames.some(frame => frame.includes('Inst⠿⠿⠿⠿⠿') && frame.endsWith('ity')));
    assert.equal(frames.at(-1).trimEnd(), '\r     Installing');
    t.mock.timers.tick(20);
    assert.equal(writes.at(-1), '\r  ⠋  Installing');
    t.mock.timers.tick(100);
    assert.equal(writes.at(-1), '\r  ⠙  Installing');
  });
  assert.equal(writes.at(-1), '\r\x1b[2K');
});

test('fast work interrupts the sweep and a prompt breaks the transition chain', async t => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const { ui, writes } = capture(true);
  await ui.progress('Checking', async () => {});
  assert.equal(await ui.progress('Installing', async () => 42), 42);
  assert.equal(writes.at(-1), '\r\x1b[2K');
  const count = writes.length;
  t.mock.timers.tick(1000);
  assert.equal(writes.length, count);
  await ui.progress('Checking', async () => {});
  ui.line(ui.question('Continue?'));
  await ui.progress('Verifying', async () => assert.equal(writes.at(-1), '\r  ⠋  Verifying'));
});

test('wrapped notices align continuation lines with the message after the status marker', () => {
  const message = 'Update declined. eve-lens cannot start with Eve 1.0.0-rc.18 until you update.';
  for (const columns of [40, 80]) {
    const { ui, writes } = capture(true, columns);
    ui.warning(message);
    ui.error(message);
    ui.success(message);
    for (const write of writes) {
      const lines = stripVTControlCharacters(write).trimEnd().split('\n');
      assert.ok(lines.length > 1);
      assert.ok(lines.every(line => line.length <= columns));
      assert.ok(lines.slice(1).every(line => /^ {5}\S/.test(line)));
      assert.equal(lines.map(line => line.slice(5)).join(' '), message);
    }
  }
  const plain = capture(false, 40);
  plain.ui.warning(message);
  assert.deepEqual(plain.writes, ['Warning: ' + message + '\n']);
});

test('terminal emphasis stops before explanations, questions, versions and recovery commands', () => {
  for (const columns of [40, 80]) {
    const { ui, writes } = capture(true, columns);
    ui.warning('Update required', 'eve-lens cannot start with Eve 1.0.0-rc.18.');
    ui.line(ui.question('Update and start?'));
    ui.error('Check the release list.', 'No compatible release found.');
    ui.error('Unknown failure. Try again.');
    ui.action('npx eve-lens install');
    const plan = { action: 'install', version: '0.1.0', project: '/app', target: 'devDependencies' };
    ui.installPreview(plan);
    ui.installReceipt(plan, './node_modules/eve-lens');
    const output = writes.join('');
    const headings = output.split('\x1b[1m').slice(1).map(part => part.split('\x1b[22m')[0]);
    assert.deepEqual(headings, ['Update required', 'No compatible release found.', 'Install eve-lens', 'Installed eve-lens']);
    assert.ok(stripVTControlCharacters(output).includes('  ×  No compatible release found.\n     Check the release list.'));
  }
});

test('version changes appear once in the first receipt field, separate from the outcome', () => {
  for (const [action, verb, from, version] of [
    ['upgrade', 'Updated', '0.1.0', '0.2.0'],
    ['downgrade', 'Downgraded', '0.2.0', '0.1.0'],
  ]) {
    const { ui, writes } = capture(true, 40);
    ui.installReceipt({ action, from, version, project: '/app', target: 'devDependencies' }, './node_modules/eve-lens');
    assert.equal(stripVTControlCharacters(writes.join('')), [
      '  ✓  ' + verb + ' eve-lens',
      '',
      '      Version   ' + from + ' → ' + version,
      '      Project   /app',
      '     Location   ./node_modules/eve-lens',
      '     Saved to   devDependencies',
      '',
      '',
    ].join('\n'));
  }
});

test('suggested commands use purple on 256-color terminals and respect basic and unstyled output', () => {
  for (const [depth, disabled, expected] of [
    [8, false, '\x1b[38;5;141mstart\x1b[39m'],
    [24, false, '\x1b[38;5;141mstart\x1b[39m'],
    [4, false, '\x1b[35mstart\x1b[39m'],
    [8, true, 'start'],
  ]) {
    const ui = terminal({ isTTY: true, getColorDepth: () => depth }, {}, { 'no-color': disabled });
    assert.equal(ui.command('start'), expected);
  }
});
