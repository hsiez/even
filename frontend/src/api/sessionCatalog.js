function messageTitle(parts = []) {
  const text = parts
    .filter((part) => part.kind === "text")
    .map((part) => part.text)
    .join(" ")
    .replace(/\s+/gu, " ")
    .trim();
  const file = parts.find((part) => part.kind === "file");
  const title = text || file?.filename || (file ? "Attachment" : "");
  const characters = Array.from(title);
  return characters.length > 160
    ? `${characters.slice(0, 160).join("")}…`
    : title || undefined;
}

async function readSummary(reader, previous, signal) {
  let title = previous?.title;
  let lastActivityAt = previous?.lastActivityAt;
  let caughtUp = false;
  for await (const event of reader.stream({
    follow: false,
    reconnect: false,
    signal,
    onCaughtUp: () => {
      caughtUp = true;
    },
  })) {
    if (!title && event.type === "delivery.consumed")
      title = messageTitle(event.data.parts);
    const at = Date.parse(event.meta.at);
    if (
      Number.isFinite(at) &&
      (!lastActivityAt || at > Date.parse(lastActivityAt))
    )
      lastActivityAt = new Date(at).toISOString();
  }
  signal?.throwIfAborted();
  if (!caughtUp)
    throw new Error("Session details did not reach the recorded history tail.");
  return { title, lastActivityAt, streamIndex: reader.state.streamIndex };
}

export function createSessionCatalog(readSession) {
  const cache = new Map();
  return async function summarize(sessions, { signal } = {}) {
    const keyFor = (session) => JSON.stringify([session.agentId, session.id]);
    const keys = new Set(sessions.map(keyFor));
    for (const key of cache.keys()) if (!keys.has(key)) cache.delete(key);
    const results = [];
    for (let offset = 0; offset < sessions.length; offset += 4) {
      signal?.throwIfAborted();
      const batch = await Promise.all(
        sessions.slice(offset, offset + 4).map(async (session) => {
          const key = keyFor(session);
          const previous = cache.get(key);
          try {
            const reader = await readSession({
              ...session,
              streamIndex: previous?.streamIndex ?? 0,
            });
            signal?.throwIfAborted();
            const timeout = AbortSignal.timeout(5000);
            const summary = await readSummary(
              reader,
              previous,
              signal ? AbortSignal.any([signal, timeout]) : timeout,
            );
            if (
              !cache.has(key) ||
              summary.streamIndex >= cache.get(key).streamIndex
            )
              cache.set(key, summary);
            const latest = cache.get(key);
            return {
              ...session,
              title: latest.title,
              lastActivityAt: latest.lastActivityAt,
            };
          } catch {
            signal?.throwIfAborted();
            return { ...session, title: previous?.title };
          }
        }),
      );
      results.push(...batch);
    }
    return results.sort(
      (a, b) =>
        (Date.parse(b.lastActivityAt) || 0) -
        (Date.parse(a.lastActivityAt) || 0),
    );
  };
}
