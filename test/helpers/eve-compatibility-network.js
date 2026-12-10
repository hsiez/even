const catalogUrl = 'https://ai-gateway.vercel.sh/v1/models/catalog';
const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const fetchLoopback = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
  if (url.href === catalogUrl && method === 'GET') {
    return Response.json({ models: [], providerAliases: {} });
  }
  if (loopback.has(url.hostname) && ['http:', 'https:'].includes(url.protocol)) {
    return fetchLoopback(input, { ...init, redirect: 'error' });
  }
  throw new Error('External fetch is disabled in the Eve compatibility fixture: ' + url.origin);
};
