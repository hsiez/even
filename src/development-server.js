export async function probeServer(internal, record, request = fetch) {
  if (!record?.id || !URL.canParse(record.url)) return;
  const url = new URL(record.url);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.username || url.password) return;
  const { EVE_DEV_RUNTIME_ARTIFACTS_ROUTE_PATH } = await internal('protocol/routes.js');
  try {
    const response = await request(new URL(EVE_DEV_RUNTIME_ARTIFACTS_ROUTE_PATH, url), {
      redirect: 'error', signal: AbortSignal.timeout(1000),
    });
    if (!response.ok) return;
    const { serverId, revision } = await response.json();
    if (serverId === record.id && typeof revision === 'string' && revision) return revision;
  } catch {
    return undefined;
  }
}

export async function requireServer(internal, record) {
  if (!await probeServer(internal, record)) {
    throw Object.assign(new Error('Eve server changed or stopped. Restart eve-lens to reconnect.'), { status: 503 });
  }
}
