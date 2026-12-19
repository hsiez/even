import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { once } from 'node:events';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import manifest from '../package.json' with { type: 'json' };
import { projectCommand, quotePath } from './terminal.js';
import { installWorkbench, loadIndex, noRelease, prepareInstall, readProject, releases, workbenchManifest } from './installation.js';

async function confirmUpgrade(status) {
  const terminal = createInterface({ input: process.stdin, output: process.stderr });
  try {
    terminal.setPrompt(status.question('Update and start?'));
    terminal.prompt();
    for await (const line of terminal) {
      const answer = line.trim().toLowerCase();
      if (['', 'y', 'yes'].includes(answer)) return true;
      if (['n', 'no'].includes(answer)) return false;
      terminal.prompt();
    }
    return false;
  } finally {
    terminal.close();
  }
}

async function installedCli(manifestPath) {
  const cli = join(dirname(workbenchManifest(manifestPath)), 'src/cli.js');
  await access(cli).catch(error => {
    throw new Error('Cannot open ' + cli + '. Reinstall project dependencies and run npx eve-lens start.', { cause: error });
  });
  return cli;
}

async function relaunch(manifestPath) {
  const cli = await installedCli(manifestPath);
  const child = spawn(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit' });
  const interrupt = () => child.kill('SIGINT');
  const terminate = () => child.kill('SIGTERM');
  process.on('SIGINT', interrupt);
  process.on('SIGTERM', terminate);
  try {
    const [code, signal] = await once(child, 'exit');
    process.exitCode = code ?? (signal === 'SIGINT' ? 130 : 1);
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
  }
}

export async function offerUpgrade({ project, version: eve, message }, status) {
  const retry = projectCommand('npx eve-lens install', project);
  if (!process.stdin.isTTY || !status.interactive) {
    throw Object.assign(new Error(message + ' Automatic updates need an interactive terminal.'), { heading: 'Manual update required.', command: retry });
  }
  const recommendations = await loadIndex(status, eve);
  if (!Object.hasOwn(recommendations, eve)) throw noRelease(eve);
  const version = recommendations[eve];
  if (version === manifest.version) {
    throw Object.assign(new Error('eve-lens ' + version + ' lists Eve ' + eve + ' as compatible but cannot run it. Check for a corrected release.'), { heading: 'Compatibility mismatch.', link: releases });
  }
  const context = await readProject(project);
  const plan = await prepareInstall(context, eve, version);
  if (!plan) {
    const cli = await installedCli(context.manifestPath);
    throw Object.assign(new Error('You started eve-lens ' + manifest.version + '. This project already has ' + version + ' for Eve ' + eve + '. Start the project copy.'), {
      heading: 'Use the project copy.',
      command: projectCommand('node ' + quotePath(cli) + ' start', project),
    });
  }
  if (plan.downgrade) {
    throw Object.assign(new Error('eve-lens ' + plan.from + ' is too new for Eve ' + eve + '. Preview the downgrade to eve-lens ' + version + '.'), {
      heading: 'Downgrade required.',
      command: projectCommand('npx eve-lens install --dry-run', project),
    });
  }
  if (plan.installed !== manifest.version) {
    const local = plan.installed ? 'This project uses eve-lens ' + plan.installed : 'This project has no local eve-lens';
    throw Object.assign(new Error('You started eve-lens ' + manifest.version + '. ' + local + '. Install eve-lens ' + version + ' for Eve ' + eve + '.'), { heading: 'Manual update required.', command: retry });
  }
  status.warning('Update required', 'eve-lens cannot start with Eve ' + eve + '.');
  status.planDetails(plan, 5);
  status.line();
  if (!await confirmUpgrade(status)) {
    status.warning('Update declined.', 'eve-lens did not start. No changes made.');
    status.action(retry);
    process.exitCode = 1;
    return;
  }
  await installWorkbench(plan, status);
  await relaunch(plan.manifestPath);
}
