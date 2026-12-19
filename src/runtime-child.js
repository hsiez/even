import lockfile from 'proper-lockfile';
import { loadEve } from './eve-adapter.js';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { probeServer, requireServer } from './development-server.js';
import { publishPolicy, readPolicy } from './runtime-policy.js';
import { preflightAttachments } from './attachment-policy.js';

let server;
let policyServer;
let stopping;
const startup = start();

function send(message) {
  if (process.connected) process.send(message);
}

async function start() {
  const adapter = await loadEve(process.cwd());
  const { resolveDiscoveryProject } = await adapter.internal('discover/project.js');
  const roots = await resolveDiscoveryProject(adapter.project);
  if (roots.appRoot !== adapter.project) {
    throw new Error('Select the Eve application root for execution: ' + roots.appRoot);
  }
  try {
    if (!(await stat(join(adapter.project, '.eve'))).isDirectory()) {
      throw new Error('The project .eve path must resolve to a directory.');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const { loadDevelopmentEnvironmentFiles } = await adapter.internal('cli/dev/environment.js');
  await loadDevelopmentEnvironmentFiles(adapter.project);
  delete process.env.EVE_DEV_STATE_DIR;
  const { DevelopmentServerState } = await adapter.internal('internal/nitro/host/dev-server-state.js');
  const state = new DevelopmentServerState({ appRoot: adapter.project });
  const developmentExtensions = { enabled: [] };
  async function existing() {
    const record = await state.read();
    if (await probeServer(adapter.internal, record)) return record;
  }
  async function ready(record, ownership) {
    const { url, id } = record;
    if (ownership === 'started') {
      policyServer = await publishPolicy(adapter.internal, id, roots.agentRoot, developmentExtensions);
    }
    send({ type: 'ready', url, id, ownership });
    return {
      internal: adapter.internal,
      async uploadPolicy() {
        await requireServer(adapter.internal, record);
        return policyServer ? policyServer.current() : readPolicy(id);
      },
    };
  }
  const release = await lockfile.lock(adapter.project, {
    lockfilePath: join(adapter.project, '.eve-lens-startup.lock'),
    retries: { retries: 180, minTimeout: 1000, maxTimeout: 1000 },
  });
  try {
    const record = await existing();
    if (record) {
      return ready(record, 'attached');
    }
    const { createInProcessDevelopmentServer } = await adapter.internal('cli/dev/in-process-dev.js');
    server = createInProcessDevelopmentServer(adapter.project, {
      host: '127.0.0.1', port: 0, existing: 'reject',
      developmentExtensions,
    });
    try {
      const handle = await server.start();
      const record = await existing();
      if (!record || record.url !== handle.url || record.pid !== process.pid) throw new Error('Could not verify the new Eve server.');
      return await ready(record, 'started');
    } catch (error) {
      await server.close();
      server = undefined;
      const record = await existing();
      if (!record) throw error;
      return ready(record, 'attached');
    }
  } finally {
    await release();
  }
}

function stop(code = 0) {
  return stopping ??= (async () => {
    await startup.catch(() => {});
    policyServer?.close();
    await server?.close();
    process.exit(code);
  })();
}

process.on('message', message => {
  if (message?.type === 'close') stop();
  else if (message?.type === 'attachments') {
    startup.then(context => preflightAttachments(context, message.metadata)).then(
      result => send({ type: 'attachments-result', id: message.id, result }),
      error => send({ type: 'attachments-result', id: message.id, error: { message: error.message, status: error.status ?? 503 } }),
    );
  }
});
process.once('disconnect', () => stop());
process.once('SIGTERM', () => stop());
process.once('SIGINT', () => stop());
startup.catch(error => {
  send({ type: 'error', message: error.message });
  stop(1);
});
