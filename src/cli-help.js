const shared = [
  ['--project PATH', 'Use this folder instead of the current one.'],
  ['--no-color', 'Disable terminal styling.'],
  ['--non-interactive', 'Skip prompts, animation and browser launch.'],
  ['--json', 'Print a machine-readable result.'],
  ['-v, --version', 'Print the eve-lens version.'],
  ['-h, --help', 'Show help.'],
];

const commands = {
  install: {
    description: 'Install or update eve-lens for the installed Eve version.',
    options: [
      ['--dry-run', 'Preview changes without installing.'],
      ['--allow-downgrade', 'Allow an older eve-lens version for the installed Eve.'],
    ],
    example: 'npx eve-lens install --dry-run',
  },
  start: {
    description: 'Start the local workbench and open it in your browser.',
    options: [
      ['--port PORT', 'Use a specific port. The default is a free port.'],
      ['--eve-headers FILE', 'Read Eve request headers from JSON.'],
      ['--no-open', 'Skip opening the browser.'],
    ],
    example: 'npx eve-lens start --no-open --port 3000',
  },
};

export function showHelp(output, command) {
  const entry = commands[command];
  output.line(output.bold(command ? 'npx eve-lens ' + command + ' [options]' : 'eve-lens'));
  output.line(entry?.description ?? 'Local workbench for Eve agents');
  output.line();
  if (entry) {
    output.line(output.bold('Options'));
    output.fields([...entry.options, ...shared]);
    output.action(entry.example, 'Example');
  } else {
    output.line(output.bold('Commands'));
    output.fields([['install', 'Install or update eve-lens.'], ['start', 'Open the workbench (default).']]);
    output.line('\n' + output.bold('Options'));
    output.fields(shared);
    output.line('\n' + output.bold('Get started'));
    output.line('  ' + output.command('npx eve-lens install'));
    output.line('  ' + output.command('npx eve-lens start'));
  }
}
