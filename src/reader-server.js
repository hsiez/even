import { loadEve } from './eve-adapter.js';
import { startServer } from './server.js';

let server;
let adopted = false;
async function stop() {
  await server?.close();
  process.exit(0);
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
process.once('message', (message) => {
  adopted = message?.type === 'adopt';
});
process.once('disconnect', () => {
  if (!adopted) void stop();
});

try {
  const adapter = await loadEve(process.argv[2]);
  server = await startServer(adapter);
  const { url, token, workspaceId } = server;
  if (!process.connected) await stop();
  process.send({ url, token, workspaceId });
} catch (error) {
  if (process.connected) process.send({ error: error.message });
  else process.exitCode = 1;
}
