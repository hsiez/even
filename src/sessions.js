import { createEveClient } from './eve-client.js';
import { startRuntime } from './runtime.js';

export function createSessions(adapter, { eveHeaders, runtimeFactory = startRuntime } = {}) {
  let closed = false;
  const connections = new Map();
  const sessions = new Map();
  async function connection(agentId) {
    if (closed) throw new Error('Execution is closed.');
    const agent = adapter.selectAgent(agentId);
    let entry = connections.get(agent.id);
    if (!entry) {
      const runtime = runtimeFactory(agent.appRoot);
      entry = { runtime, agentId: agent.id, status: 'starting' };
      connections.set(agent.id, entry);
      entry.promise = (async () => {
        const ready = await runtime.ready;
        entry.status = ready.ownership;
        entry.url = ready.url;
        return createEveClient(adapter, ready.url, eveHeaders);
      })().catch(async error => {
        entry.status = 'failed';
        await runtime.close();
        connections.delete(agent.id);
        throw error;
      });
    }
    if (!entry.runtime.alive) throw new Error('Eve connection has stopped. Restart Even to execute again.');
    return { client: await entry.promise, agent };
  }
  function get(id) {
    const entry = sessions.get(id);
    if (!entry) throw Object.assign(new Error('Session not found in this Even launch.'), { status: 404 });
    return entry.session;
  }
  return {
    async create(agentId) {
      const { client, agent } = await connection(agentId);
      const { session } = await client.sessions.create();
      sessions.set(session.id, { session, agentId: agent.id });
      return { id: session.id, agentId: agent.id };
    },
    async runtime(agentId) {
      const entry = connections.get(agentId);
      if (!entry) return { state: 'disconnected', ownership: null };
      if (entry.status === 'starting') return { state: 'starting', ownership: null };
      const { readDevelopmentRuntimeArtifactsRevision } = await adapter.internal('services/dev-client/runtime-artifacts.js');
      const revision = entry.runtime.alive
        ? await readDevelopmentRuntimeArtifactsRevision({ serverUrl: entry.url, timeoutMs: 1000 })
        : undefined;
      return {
        state: revision === undefined ? 'unavailable' : 'ready',
        ownership: entry.status,
        url: entry.url,
      };
    },
    list(agentId) {
      if (agentId !== undefined) adapter.selectAgent(agentId);
      return [...sessions].filter(([, entry]) => agentId === undefined || entry.agentId === agentId)
        .map(([id, entry]) => ({ id, agentId: entry.agentId }));
    },
    async send(id, message) {
      const delivery = await get(id).send(message);
      return { sessionId: delivery.sessionId, deliveryId: delivery.deliveryId };
    },
    async preflightAttachments(agentId, metadata, options) {
      const { agent } = await connection(agentId);
      return connections.get(agent.id).runtime.preflightAttachments(metadata, options);
    },
    async forward(agentId, path, options) {
      const agent = adapter.selectAgent(agentId);
      const target = new URL(path, 'http://eve.local');
      const match = /^\/eve\/v1\/session(?:\/([^/]+)(?:\/(stream|descendants\/stream|cancel|clear|compact|end))?)?$/.exec(target.pathname);
      const creating = options.method === 'POST' && match?.[1] === undefined && match?.[0] === '/eve/v1/session';
      if (!match || (!creating && !(match[1] && (
        (options.method === 'GET' && ['stream', 'descendants/stream'].includes(match[2])) ||
        (options.method === 'POST' && [undefined, 'cancel', 'clear', 'compact', 'end'].includes(match[2]))
      )))) throw Object.assign(new Error('Unsupported Eve playground route.'), { status: 404 });
      if (!creating) {
        const entry = sessions.get(decodeURIComponent(match[1]));
        if (!entry || entry.agentId !== agent.id) throw Object.assign(new Error('Session not found in this Even launch.'), { status: 404 });
      }
      const { client } = await connection(agent.id);
      const response = await client.fetch(path, options);
      if (creating && response.ok) {
        const receipt = await response.clone().json();
        if (typeof receipt.sessionId !== 'string' || !receipt.sessionId) throw new Error('Eve returned an invalid session receipt.');
        sessions.set(receipt.sessionId, { session: client.sessions.attach(receipt.sessionId), agentId: agent.id });
      }
      return response;
    },
    get,
    async close() {
      closed = true;
      await Promise.all([...connections.values()].map(async entry => {
        await entry.runtime.close();
        await entry.promise.catch(() => {});
      }));
    },
  };
}

export function parseCursor(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !/^\d+:\d+$/.test(value)) throw Object.assign(new Error('Invalid event cursor.'), { status: 400 });
  const [line, index] = value.split(':').map(Number);
  if (!Number.isSafeInteger(line) || !Number.isSafeInteger(index)) throw Object.assign(new Error('Invalid event cursor.'), { status: 400 });
  return { line, index };
}

export async function* replayEvents(session, { cursor, follow, signal }) {
  let caughtUp = false;
  for await (const event of session.stream({
    startIndex: cursor?.line ?? 0, follow, signal, reconnect: false,
    onCaughtUp: follow === false ? () => { caughtUp = true; } : undefined,
  })) {
    const { line, index } = event.meta.position;
    if (cursor && (line < cursor.line || (line === cursor.line && index <= cursor.index))) continue;
    yield { id: line + ':' + index, event };
  }
  if (follow === false && !signal?.aborted && !caughtUp) {
    throw new Error('Replay ended before reaching the captured history tail.');
  }
}
