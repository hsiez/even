import { requireServer } from './development-server.js';

export async function createEveClient(adapter, record, headers) {
  const [{ Client }, { resolveLocalDevelopmentClientOptions }, { resolveLinkedDevelopmentOidcToken }] =
    await Promise.all([
      adapter.internal('client/index.js'),
      adapter.internal('services/dev-client/client-options.js'),
      adapter.internal('services/dev-client/request-headers.js'),
    ]);
  const options = resolveLocalDevelopmentClientOptions({
    serverUrl: record.url,
    headers,
    token: () => resolveLinkedDevelopmentOidcToken(adapter.environmentRoot ?? adapter.project),
  });
  return new Client({
    ...options,
    async headers() {
      await requireServer(adapter.internal, record);
      return options.headers ?? {};
    },
  });
}
