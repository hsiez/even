import { probeServer } from './development-server.js';
import { randomUUID } from 'node:crypto';

export function createReloadMonitor(adapter, { intervalMs = 1000, request = fetch } = {}) {
  const entries = new Map();
  let closed = false;
  async function readSample(appRoot) {
    const { DevelopmentServerState } = await adapter.internal('internal/nitro/host/dev-server-state.js');
    const record = await new DevelopmentServerState({ appRoot }).read();
    const revision = await probeServer(adapter.internal, record, request);
    if (revision) return { id: record.id, revision };
  }

  function sample(entry) {
    if (entry.pending) return entry.pending;
    clearTimeout(entry.timer);
    entry.pending = (async () => {
      const current = await readSample(entry.appRoot).catch(() => undefined);
      entry.available = Boolean(current);
      if (!entry.available) return;
      if (entry.sample?.id === current.id && current.revision !== entry.sample.revision) {
        entry.reloads.push({ id: randomUUID(), type: 'agent.reloaded', observedAt: new Date().toISOString() });
      }
      entry.sample = current;
    })().finally(() => {
      entry.pending = undefined;
      if (!closed) entry.timer = setTimeout(() => { void sample(entry); }, intervalMs).unref();
    });
    return entry.pending;
  }

  return {
    async list(agentId) {
      if (closed) throw new Error('Reload observation is closed.');
      const agent = adapter.selectAgent(agentId);
      let entry = entries.get(agent.appRoot);
      if (!entry) {
        entry = { appRoot: agent.appRoot, observingSince: new Date().toISOString(), reloads: [], available: false };
        entries.set(agent.appRoot, entry);
      }
      await sample(entry);
      return { observingSince: entry.observingSince, available: entry.available, reloads: entry.reloads.map(item => ({ ...item })) };
    },
    async close() {
      closed = true;
      for (const entry of entries.values()) clearTimeout(entry.timer);
      await Promise.allSettled([...entries.values()].map(entry => entry.pending));
    },
  };
}
