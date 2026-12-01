import { createSessionCatalog } from "./sessionCatalog";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function takeLaunchToken(browser = window) {
  const hash = new URLSearchParams(browser.location.hash.slice(1));
  const token = hash.get("token") ?? "";
  if (hash.has("token")) {
    hash.delete("token");
    browser.history.replaceState(
      null,
      "",
      browser.location.pathname +
        browser.location.search +
        (hash.size ? `#${hash}` : ""),
    );
  }
  return token;
}

async function nativeSessionReader({ agentId, id, streamIndex }) {
  const { Client } = await import("eve/client");
  return new Client({
    baseUrl: `/api/v1/agents/${encodeURIComponent(agentId)}`,
  }).sessions.attach(id, { streamIndex });
}

export function createApiClient({
  fetch: transport = globalThis.fetch,
  sessionReader = nativeSessionReader,
} = {}) {
  const summarizeSessions = createSessionCatalog(sessionReader);
  async function request(path, { signal, method = "GET", headers, body } = {}) {
    const response = await transport(`/api/v1${path}`, {
      method,
      headers,
      credentials: "same-origin",
      redirect: "error",
      signal,
      ...(body !== undefined ? { body } : {}),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new ApiError(response.status, data.error ?? "The request failed.");
    }
    return data;
  }
  return {
    playgroundBaseUrl: (agentId) =>
      `/api/v1/agents/${encodeURIComponent(agentId)}`,
    preflightAttachments: (agentId, metadata, { signal } = {}) =>
      request(`/agents/${encodeURIComponent(agentId)}/attachments/preflight`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(metadata),
        signal,
      }),
    connect: (token) =>
      request("/browser-session", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      }),
    inventory: (options) => request("/agents", options),
    async sessions(options) {
      const result = await request("/sessions", options);
      return {
        ...result,
        sessions: await summarizeSessions(result.sessions, options),
      };
    },
    search({ query, agentId, cursor, signal }) {
      const params = new URLSearchParams({
        q: query,
        sort: "latest",
        direction: "descending",
      });
      if (agentId) params.set("agentId", agentId);
      if (cursor) params.set("cursor", cursor);
      return request(`/traces/search?${params}`, { signal });
    },
    trace: ({ agentId, traceId, signal }) =>
      request(
        `/agents/${encodeURIComponent(agentId)}/traces/${encodeURIComponent(traceId)}`,
        { signal },
      ),
    reloads: ({ agentId, signal }) =>
      request(`/agents/${encodeURIComponent(agentId)}/reloads`, { signal }),
  };
}
