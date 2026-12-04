import { fork } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import lockfile from 'proper-lockfile';
import { loadEve } from './eve-adapter.js';

const worker = fileURLToPath(new URL('./reader-server.js', import.meta.url));

export async function readerRegistry(projectPath) {
  const project = await realpath(projectPath);
  const uid = process.getuid?.();
  const directory = join(tmpdir(), 'even-reader' + (uid === undefined ? '' : '-' + uid));
  await mkdir(directory, { mode: 0o700, recursive: true });
  const info = await lstat(directory);
  if (!info.isDirectory() || (uid !== undefined && (info.uid !== uid || (info.mode & 0o077) !== 0))) {
    throw new Error('Even reader requires a private runtime directory.');
  }
  const key = createHash('sha256').update(project).digest('hex');
  const path = join(directory, key + '.json');
  return {
    project,
    async locked(action) {
      const release = await lockfile.lock(path, {
        realpath: false,
        stale: 10000,
        retries: { retries: 75, minTimeout: 20, maxTimeout: 250 },
      });
      try {
        return await action();
      } finally {
        await release();
      }
    },
    async active() {
      try {
        const record = JSON.parse(await readFile(path, 'utf8'));
        const url = new URL(record.url);
        if (
          record.project !== project ||
          url.href !== url.origin + '/' ||
          url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port ||
          !/^[a-f0-9]{64}$/.test(record.token) ||
          !/^[a-f0-9]{32}$/.test(record.workspaceId)
        ) return;
        const response = await fetch(new URL('/api/v1/reader/status', url), {
          headers: { authorization: 'Bearer ' + record.token },
          redirect: 'error',
          signal: AbortSignal.timeout(750),
        });
        if (!response.ok) return;
        const status = await response.json();
        if (status.workspaceId !== record.workspaceId) return;
        return record;
      } catch (error) {
        if (error.code && error.code !== 'ENOENT' && error.code !== 'ERR_INVALID_URL') throw error;
      }
    },
    async publish(server, background = false) {
      const temporary = path + '.' + randomUUID();
      try {
        await writeFile(temporary, JSON.stringify({
          project,
          url: server.url,
          token: server.token,
          workspaceId: server.workspaceId,
          pid: server.pid ?? process.pid,
          background,
        }), { mode: 0o600, flag: 'wx' });
        await rename(temporary, path);
      } finally {
        await rm(temporary, { force: true });
      }
    },
  };
}

function startBackground(registry) {
  return new Promise((resolve, reject) => {
    const child = fork(worker, [registry.project], {
      cwd: registry.project, detached: true, execArgv: [], stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    const deadline = setTimeout(() => {
      child.kill();
      reject(new Error('Timed out starting Even.'));
    }, 8000);
    function exited() {
      clearTimeout(deadline);
      reject(new Error('Even exited before the reader could connect.'));
    }
    child.once('exit', exited);
    child.once('error', (error) => {
      clearTimeout(deadline);
      reject(error);
    });
    child.once('message', (message) => {
      if (message.error) {
        clearTimeout(deadline);
        child.disconnect();
        reject(new Error(message.error));
        return;
      }
      const server = { ...message, pid: child.pid };
      registry.publish(server, true).then(() => {
        child.send({ type: 'adopt' }, (error) => {
          clearTimeout(deadline);
          if (child.connected) child.disconnect();
          if (error) {
            child.kill();
            reject(error);
          } else {
            child.removeListener('exit', exited);
            child.unref();
            resolve(server);
          }
        });
      }, (error) => {
        clearTimeout(deadline);
        child.kill();
        reject(error);
      });
    });
  });
}

async function traceDestination(project, prefix, agentId) {
  const adapter = await loadEve(project);
  const sources = agentId ? [adapter.selectAgent(agentId)] : adapter.traceSources();
  const { createTraceStore } = await adapter.internal('cli/dev/tui/traces/trace-store.js');
  const matching = (await Promise.all(sources.map(async ({ id, appRoot }) => {
    const traces = await createTraceStore({ appRoot }).list();
    return traces.filter(({ traceId }) => traceId.startsWith(prefix))
      .map(({ traceId }) => [id, traceId]);
  }))).flat();
  if (!matching.length) throw new Error('No recorded trace matches ' + prefix + '.');
  if (matching.length > 1) throw new Error('More than one trace matches ' + prefix + '. Supply a longer prefix or --agent.');
  return matching[0];
}

export async function launchReader({ project, prefix, session, agent }) {
  if (prefix && session) throw new Error('Choose a trace prefix or --session.');
  if (prefix && !/^[a-f0-9]{1,32}$/i.test(prefix)) {
    throw new Error('A trace prefix must contain 1 to 32 hexadecimal characters.');
  }
  if (session !== undefined && (!session || session.length > 160)) {
    throw new Error('Supply a valid recorded Eve session ID.');
  }

  const registry = await readerRegistry(project);
  const params = new URLSearchParams({ layout: 'project', view: 'traces' });
  if (prefix) {
    const [agentId, traceId] = await traceDestination(registry.project, prefix.toLowerCase(), agent);
    params.set('view', 'trace');
    params.set('agent', agentId);
    params.set('trace', traceId);
  } else {
    if (agent) {
      const adapter = await loadEve(registry.project);
      adapter.selectAgent(agent);
      params.set('agent', agent);
    }
    if (session) {
      params.set('session', session);
      const query = [agent && `agent:${JSON.stringify(agent)}`, `session:${JSON.stringify(session)}`].filter(Boolean).join(' ');
      params.set('q', query);
    }
  }

  const server = await registry.locked(async () =>
    await registry.active() ?? await startBackground(registry)
  );
  const link = new URL(server.url);
  link.search = params.toString();
  link.hash = 'token=' + server.token;
  return link.href;
}

export async function stopReader(project) {
  const registry = await readerRegistry(project);
  return registry.locked(async () => {
    const server = await registry.active();
    if (!server?.background) return false;
    process.kill(server.pid, 'SIGTERM');
    for (let attempt = 0; attempt < 50 && await registry.active(); attempt++) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    if (await registry.active()) throw new Error('Even did not stop.');
    return true;
  });
}
