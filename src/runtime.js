import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function startRuntime(project, { fork: spawn = fork } = {}) {
  const child = spawn(fileURLToPath(new URL('./runtime-child.js', import.meta.url)), [], {
    cwd: project,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    execArgv: [],
  });
  let settled = false;
  let nextRequest = 0;
  const requests = new Map();
  function rejectRequests(error) {
    for (const request of requests.values()) request.finish(error);
  }
  child.on('disconnect', () => rejectRequests(new Error('Eve metadata connection closed.')));
  child.on('error', rejectRequests);
  child.on('exit', () => rejectRequests(new Error('Eve runtime stopped.')));
  const ready = new Promise((resolve, reject) => {
    child.on('message', message => {
      if (message.type === 'ready') {
        settled = true;
        resolve(message);
      } else if (message.type === 'error') {
        settled = true;
        reject(new Error(message.message));
      } else if (message.type === 'attachments-result') {
        requests.get(message.id)?.finish(message.error ? Object.assign(new Error(message.error.message), { status: message.error.status }) : undefined, message.result);
      }
    });
    child.once('error', reject);
    child.once('exit', (code, signal) => {
      if (!settled) reject(new Error('Eve runtime exited before readiness (' + (signal ?? code) + ').'));
    });
  });
  const exited = new Promise(resolve => child.once('exit', resolve));
  let closing;
  return {
    ready,
    preflightAttachments(metadata, { signal } = {}) {
      if (signal?.aborted) return Promise.reject(signal.reason);
      if (!child.connected || closing) return Promise.reject(new Error('Eve metadata connection is closed.'));
      return new Promise((resolve, reject) => {
        const id = nextRequest++;
        const abort = () => finish(signal.reason);
        function finish(error, result) {
          if (!requests.delete(id)) return;
          signal?.removeEventListener('abort', abort);
          if (error) reject(error);
          else resolve(result);
        }
        requests.set(id, { finish });
        signal?.addEventListener('abort', abort, { once: true });
        try {
          child.send({ type: 'attachments', id, metadata }, error => {
            if (error) finish(error);
          });
        } catch (error) {
          finish(error);
        }
      });
    },
    get alive() { return child.exitCode === null && child.signalCode === null; },
    close() {
      return closing ??= (async () => {
        rejectRequests(new Error('Eve runtime is closing.'));
        if (child.connected) child.send({ type: 'close' });
        const timeout = setTimeout(() => child.kill('SIGKILL'), 20000);
        timeout.unref();
        await exited;
        clearTimeout(timeout);
      })();
    },
  };
}
