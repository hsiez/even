import { once } from 'node:events';
import { createConnection, createServer } from 'node:net';
import { createHash } from 'node:crypto';

function endpoint(id) {
  const name = 'eve-lens-' + createHash('sha256').update(id).digest('hex').slice(0, 32);
  return process.platform === 'win32' ? '\\\\.\\pipe\\' + name : '.eve/' + name + '.sock';
}

export function sessionPolicy(agent) {
  const route = agent.compiled.graph.root.agent.channels.find(channel => channel.method === 'POST' && channel.urlPath === '/eve/v1/session');
  if (!route?.adapter) throw new Error('The selected channel does not expose an Eve upload policy.');
  const policy = route.adapter.uploadPolicy;
  if (policy === 'disabled') return policy;
  return { maxBytes: policy?.maxBytes, allowedMediaTypes: policy?.allowedMediaTypes };
}

export async function publishPolicy(internal, id, agentRoot, extensions) {
  const { resolveHeldSessionAgent } = await internal('runtime/sessions/session-agent.js');
  const reference = 'in-process:' + agentRoot + ':' + JSON.stringify(extensions) + ':' + (process.env.EVE_E2E_MODEL ?? '');
  const current = () => sessionPolicy(resolveHeldSessionAgent(reference));
  const server = createServer(socket => {
    socket.on('error', () => socket.destroy());
    try {
      socket.end(JSON.stringify(current()));
    } catch {
      socket.destroy();
    }
  });
  server.listen(endpoint(id));
  await once(server, 'listening');
  return { current, close: () => server.close() };
}

export async function readPolicy(id) {
  const socket = createConnection(endpoint(id));
  try {
    await once(socket, 'connect');
    let result = '';
    socket.setEncoding('utf8');
    socket.setTimeout(1000, () => socket.destroy(new Error('Eve upload policy timed out.')));
    for await (const chunk of socket) {
      result += chunk;
      if (result.length > 65536) throw new Error('Invalid Eve upload policy.');
    }
    return JSON.parse(result);
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw new Error('Uploads unavailable. Retry when the agent is ready.', { cause: error });
  } finally {
    socket.destroy();
  }
}
