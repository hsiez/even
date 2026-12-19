import { resolveInstalledEve } from './eve-project.js';
import { installWorkbench, loadIndex, prepareInstall, readProject, noRelease } from './installation.js';
import { projectCommand } from './terminal.js';

export async function installCommand(values, output, status) {
  const context = await readProject(values.project);
  const { project } = context;
  const { version: eve } = await resolveInstalledEve(project);
  const preview = values['dry-run'];
  const recommended = await loadIndex(status, eve);
  if (!Object.hasOwn(recommended, eve)) {
    throw noRelease(eve);
  }
  const version = recommended[eve];
  const plan = await prepareInstall(context, eve, version);
  const start = projectCommand('npx eve-lens start', project);
  const install = projectCommand('npx eve-lens install' + (plan?.downgrade ? ' --allow-downgrade' : ''), project);
  const blocked = plan?.downgrade && !values['allow-downgrade'];
  const result = { project, eve, version, previousVersion: plan ? plan.installed : version };
  if (plan && !preview && blocked) {
    if (status.interactive) {
      status.warning('Downgrade needs approval.', 'Eve ' + eve + ' matches an older eve-lens release.');
      status.planDetails(plan, 5);
      status.action(install, 'Approve downgrade');
      process.exitCode = 1;
      return;
    }
    throw Object.assign(new Error('Eve ' + eve + ' matches an older eve-lens release. Approve the downgrade from ' + plan.from + ' to ' + version + '.'), { command: install });
  }
  const location = plan && !preview ? await installWorkbench(plan, status) : null;
  const outcome = !plan ? 'unchanged' : preview ? 'planned' : plan.installed ? 'updated' : 'installed';
  if (values.json) {
    output.line(JSON.stringify({ ...result, outcome, target: plan?.target, downgrade: Boolean(plan?.downgrade) }));
    return;
  }
  if (outcome === 'planned') {
    if (output.interactive) {
      output.installPreview(plan);
      status.action(install);
    } else {
      output.line('Would ' + plan.change + ' in ' + plan.target + '.');
      status.action(install, blocked ? 'Approve downgrade' : 'Apply changes');
    }
    return;
  }
  if (output.interactive) output.installReceipt(plan ?? result, location);
  else if (!plan) output.success('eve-lens ' + version + ' is already installed and pinned.');
  else output.success((plan.downgrade ? 'Downgraded' : plan.installed ? 'Updated' : 'Installed') + ' eve-lens ' + version);
  status.action(start);
}
