import { styleText } from 'node:util';

const orbit = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';

const installVerbs = {
  install: ['Install', 'Installed'],
  upgrade: ['Update', 'Updated'],
  downgrade: ['Downgrade', 'Downgraded'],
  pin: ['Pin', 'Pinned'],
  reinstall: ['Reinstall', 'Reinstalled'],
};

const sweepFrames = 28;
const brush = '⠿⠿⠿⠿⠿';

const roles = {
  primary: 'bold', secondary: 'dim', action: 'magenta', link: 'underline',
  success: 'green', warning: 'yellow', error: 'red', info: 'blue',
};

function wrapNotice(text, columns) {
  const indent = '     ';
  const available = columns - indent.length;
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let rest = paragraph;
    while (rest.length > available) {
      const boundary = rest.lastIndexOf(' ', available);
      const end = boundary > 0 ? boundary : rest.indexOf(' ');
      if (end < 0) break;
      lines.push(rest.slice(0, end));
      rest = rest.slice(end + 1);
    }
    lines.push(rest);
  }
  return lines.join('\n' + indent);
}

export function terminal(stream, env = process.env, options = {}) {
  const interactive = Boolean(stream.isTTY && !env.CI && env.TERM !== 'dumb' &&
    !options['non-interactive'] && !options.json);
  const color = interactive && !options['no-color'] && !env.NO_COLOR && env.FORCE_COLOR !== '0';
  const paint = (role, text) => color ? styleText(roles[role], text, { validateStream: false }) : text;
  const bold = text => paint('primary', text);
  const muted = text => paint('secondary', text);
  const purple = color && stream.getColorDepth?.(env) >= 8;
  const command = text => purple ? '\x1b[38;5;141m' + text + '\x1b[39m' : paint('action', text);
  let previousLabel;
  const line = (text = '') => {
    previousLabel = undefined;
    stream.write(text + '\n');
  };
  const width = () => stream.columns || 80;

  function fields(rows, inset = 2, align = 'left', valueRole) {
    const indent = ' '.repeat(inset);
    const labelWidth = Math.max(8, ...rows.map(([label]) => label.length));
    const size = labelWidth + (align === 'right' ? 3 : 2);
    for (const [label, value] of rows) {
      const stacked = inset + size + value.length > width();
      const key = align === 'right' ? label.padStart(labelWidth) : label;
      const gap = stacked ? '\n' + indent + '  ' : ' '.repeat(size - key.length);
      line(indent + muted(key) + gap + (valueRole ? paint(valueRole, value) : value));
    }
  }

  function planVersion(plan) {
    return plan.from ? plan.from + (interactive ? ' → ' : ' -> ') + plan.version : plan.version;
  }

  function destination(plan, inset) {
    fields([['Project', plan.project], ['Save to', plan.target]], inset, 'right');
  }

  function planDetails(plan, inset) {
    fields([['eve-lens', planVersion(plan)]], inset, 'right');
    line();
    destination(plan, inset);
  }

  function installPreview(plan) {
    const [verb] = installVerbs[plan.action];
    line('  ' + bold(verb + ' eve-lens') + ' ' + planVersion(plan));
    line();
    destination(plan, 2);
    line();
    notice('info', 'i', '', 'No changes made.');
    line();
  }

  function installReceipt(plan, location) {
    const rows = [['Version', planVersion(plan)], ['Project', plan.project]];
    if (plan.action) rows.push(['Location', location], ['Saved to', plan.target]);
    success(plan.action ? installVerbs[plan.action][1] + ' eve-lens' : 'eve-lens is up to date');
    line();
    fields(rows, 5, 'right', 'info');
    line();
  }

  function notice(role, symbol, heading = '', detail = '') {
    if (!interactive) {
      const prefix = role === 'warning' ? 'Warning: ' : role === 'error' ? 'Error: ' : '';
      return line(prefix + [heading, detail].filter(Boolean).join(' '));
    }
    const title = heading ? bold(wrapNotice(heading, width())) : '';
    const body = detail ? wrapNotice(detail, width()) : '';
    line('  ' + paint(role, symbol) + '  ' + [title, body].filter(Boolean).join('\n     '));
  }

  const success = heading => notice('success', '✓', heading);
  const warning = (heading, detail) => notice('warning', '!', heading, detail);
  const error = (message, heading) => notice('error', '×', interactive ? heading : '', message);
  const link = url => line((interactive ? '     ' : '') + paint('link', url) + '\n');
  function action(text, label) {
    if (!interactive) return line((label ? label + '\n' : '') + text);
    if (label) line('\n  ' + label);
    line('  ' + muted('↳') + '  ' + command(text) + '\n');
  }
  const question = text => '  ' + paint('info', '?') + '  ' + text + (width() < text.length + 13 ? '\n     ' : ' ') + '(Y/n) ';

  function sweep(previous, label, frame) {
    const before = '   ' + previous;
    const after = '   ' + label;
    const length = Math.max(before.length, after.length);
    const head = frame <= brush.length ? frame : brush.length +
      Math.round(length * (frame - brush.length) / (sweepFrames - brush.length));
    const start = Math.max(0, head - brush.length);
    const revealed = after.padEnd(length).slice(0, start);
    const dots = brush.slice(0, Math.min(head, length) - start);
    const remaining = before.padEnd(length).slice(head);
    return revealed + dots + muted(remaining);
  }

  async function progress(label, operation) {
    if (!interactive) return operation();
    if (!color || env.NO_MOTION || width() < 20 || width() <= label.length + 5) {
      line('  ' + label + '…');
      return operation();
    }
    const previous = previousLabel;
    previousLabel = undefined;
    let index = 0;
    let timer;
    const draw = () => {
      stream.write('\r  ' + orbit[index % orbit.length] + '  ' + label);
      index++;
    };
    const spin = () => {
      draw();
      timer = setInterval(draw, 100);
    };
    if (previous && previous !== label && width() > previous.length + 5) {
      let frame = 0;
      const advance = () => {
        if (++frame > sweepFrames) {
          clearInterval(timer);
          spin();
          return;
        }
        stream.write('\r  ' + sweep(previous, label, frame));
      };
      advance();
      timer = setInterval(advance, 20);
    } else {
      spin();
    }
    try {
      const result = await operation();
      if (index) previousLabel = label;
      return result;
    } finally {
      clearInterval(timer);
      stream.write('\r\x1b[2K');
    }
  }
  return { interactive, json: Boolean(options.json), bold, command, line, fields, planDetails, installPreview, installReceipt, success, action, link, warning, error, question, progress };
}

export function projectCommand(command, project) {
  if (!project || project === process.cwd()) return command;
  return command + ' --project ' + quotePath(project);
}

export function quotePath(project) {
  return process.platform === 'win32' ? '"' + project + '"' : "'" + project.replaceAll("'", "'\\''") + "'";
}
