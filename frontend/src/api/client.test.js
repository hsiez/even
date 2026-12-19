import { expect, test, vi } from "vitest";
import { createApiClient, takeLaunchToken } from "./client";

test("session listing reuses the launch-scoped authenticated endpoint and cancellation", async () => {
  const transport = vi.fn(async () => ({
    ok: true,
    json: async () => ({ sessions: [{ id: "existing", agentId: "root" }] }),
  }));
  const controller = new AbortController();
  const sessionReader = vi.fn(async () => ({
    state: { streamIndex: 1 },
    async *stream(options) {
      yield* [];
      options.onCaughtUp();
    },
  }));
  const client = createApiClient({ fetch: transport, sessionReader });
  expect(await client.sessions({ signal: controller.signal })).toEqual({
    sessions: [{ id: "existing", agentId: "root" }],
  });
  expect(transport).toHaveBeenCalledWith(
    "/api/v1/sessions",
    expect.objectContaining({
      method: "GET",
      signal: controller.signal,
      credentials: "same-origin",
    }),
  );
  expect(sessionReader).toHaveBeenCalledWith({
    id: "existing",
    agentId: "root",
    streamIndex: 0,
  });
});

test("project search omits the agent scope while preserving agent filters in the query", async () => {
  const transport = vi.fn(async () => ({
    ok: true,
    json: async () => ({ results: [] }),
  }));
  const client = createApiClient({ fetch: transport });
  await client.search({ query: "agent:research", agentId: "" });
  const url = new URL(transport.mock.calls[0][0], "http://local");
  expect(url.searchParams.has("agentId")).toBe(false);
  expect(url.searchParams.get("q")).toBe("agent:research");
});

test("consumes the launch credential before rendering and removes it from the URL", () => {
  const browser = {
    location: {
      hash: "#token=secret&view=traces",
      pathname: "/",
      search: "?a=b",
    },
    history: { replaceState: vi.fn() },
  };
  expect(takeLaunchToken(browser)).toBe("secret");
  expect(browser.history.replaceState).toHaveBeenCalledWith(
    null,
    "",
    "/?a=b#view=traces",
  );
});

test("uses same-origin cookie credentials and always requests newest-first search", async () => {
  const transport = vi.fn(async () => ({
    ok: true,
    json: async () => ({ results: [] }),
  }));
  const client = createApiClient({ fetch: transport });
  await client.search({
    query: 'output:"hello world"',
    agentId: "support",
    cursor: "next",
  });
  const [path, options] = transport.mock.calls[0];
  expect(path).not.toContain("secret");
  expect(new URL(path, "http://local").searchParams.get("direction")).toBe(
    "descending",
  );
  expect(new URL(path, "http://local").searchParams.get("sort")).toBe("latest");
  expect(options.headers).toBeUndefined();
  expect(options.credentials).toBe("same-origin");
  expect(options.redirect).toBe("error");
});

test("exchanges the launch token once without putting it in request URLs", async () => {
  const transport = vi.fn(async () => ({
    ok: true,
    json: async () => ({ connected: true }),
  }));
  const client = createApiClient({ fetch: transport });
  await client.connect("launch-secret");
  const [path, options] = transport.mock.calls[0];
  expect(path).toBe("/api/v1/browser-session");
  expect(options.method).toBe("POST");
  expect(options.headers.authorization).toBe("Bearer launch-secret");
  expect(options.credentials).toBe("same-origin");
});

test("preserves request errors without asking users for credentials", async () => {
  const client = createApiClient({
    fetch: async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: "Eve Lens authentication required" }),
    }),
  });
  await expect(client.inventory()).rejects.toMatchObject({ status: 401 });
});

test("attachment preflight sends only metadata with the same scoped authentication and cancellation", async () => {
  const transport = vi.fn(async () => ({
    ok: true,
    json: async () => ({ accepted: true }),
  }));
  const client = createApiClient({ fetch: transport });
  const controller = new AbortController();
  const metadata = {
    files: [{ filename: "local.txt", mediaType: "text/plain", size: 16 }],
    textParts: 1,
  };
  await client.preflightAttachments("support agent", metadata, {
    signal: controller.signal,
  });
  expect(transport).toHaveBeenCalledWith(
    "/api/v1/agents/support%20agent/attachments/preflight",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify(metadata),
      signal: controller.signal,
      credentials: "same-origin",
      redirect: "error",
    }),
  );
});
