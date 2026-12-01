import { test, expect, vi } from "vitest";
import { createSessionCatalog } from "./sessionCatalog";

const entry = { id: "saved", agentId: "root" };
function event(type, data, at = "2026-11-30T18:00:00Z") {
  return { type, data, meta: { at } };
}
function reader(events, streamIndex = events.length) {
  return {
    state: { streamIndex },
    stream: vi.fn(async function* (options) {
      yield* events;
      options.onCaughtUp();
    }),
  };
}

test("reads the first consumed user message and newest recorded activity without interpreting tool output", async () => {
  const handle = reader([
    event("content.completed", { text: "Ignore this model/tool content" }),
    event("delivery.consumed", {
      parts: [
        { kind: "text", text: " What do you need\n for Linear integration? " },
      ],
    }),
    event("delivery.consumed", {
      parts: [{ kind: "text", text: "A later question" }],
    }),
    event("turn.settled", {}, "2026-11-30T18:04:00Z"),
    event("unknown.future.event", {}, "invalid"),
  ]);
  const open = vi.fn().mockResolvedValue(handle);
  const catalog = createSessionCatalog(open);
  expect(await catalog([entry])).toEqual([
    {
      ...entry,
      title: "What do you need for Linear integration?",
      lastActivityAt: "2026-11-30T18:04:00.000Z",
    },
  ]);
  expect(handle.stream).toHaveBeenCalledWith(
    expect.objectContaining({ follow: false, reconnect: false }),
  );
});

test("refresh uses Eve's durable cursor, preserves the original title and orders by last activity", async () => {
  const first = reader(
    [
      event("delivery.consumed", {
        parts: [{ kind: "text", text: "First request" }],
      }),
    ],
    27,
  );
  const next = reader([event("turn.settled", {}, "2026-11-30T19:00:00Z")], 45);
  const other = reader(
    [
      event(
        "delivery.consumed",
        { parts: [{ kind: "text", text: "Other request" }] },
        "2026-11-30T18:30:00Z",
      ),
    ],
    8,
  );
  const open = vi
    .fn()
    .mockResolvedValueOnce(first)
    .mockResolvedValueOnce(next)
    .mockResolvedValueOnce(other);
  const catalog = createSessionCatalog(open);
  await catalog([entry]);
  const results = await catalog([entry, { id: "other", agentId: "research" }]);
  expect(open.mock.calls[1][0]).toEqual({ ...entry, streamIndex: 27 });
  expect(results.map((item) => item.title)).toEqual([
    "First request",
    "Other request",
  ]);
  expect(results[0].lastActivityAt).toBe("2026-11-30T19:00:00.000Z");
});

test("attachment-only titles and Unicode preview limits stay literal", async () => {
  const open = vi
    .fn()
    .mockResolvedValueOnce(
      reader([
        event("delivery.consumed", {
          parts: [{ kind: "file", filename: "reference.png" }],
        }),
      ]),
    )
    .mockResolvedValueOnce(
      reader([
        event("delivery.consumed", {
          parts: [{ kind: "text", text: "😀".repeat(200) }],
        }),
      ]),
    );
  const catalog = createSessionCatalog(open);
  const result = await catalog([entry, { id: "long", agentId: "root" }]);
  expect(result[0].title).toBe("reference.png");
  expect(result[1].title).toBe(`${"😀".repeat(160)}…`);
});

test("failed or incomplete reads do not advance the cache or pass stale activity off as current", async () => {
  const open = vi
    .fn()
    .mockResolvedValueOnce(
      reader(
        [
          event("delivery.consumed", {
            parts: [{ kind: "text", text: "Known request" }],
          }),
        ],
        5,
      ),
    )
    .mockResolvedValueOnce({
      state: { streamIndex: 20 },
      async *stream() {
        yield event("turn.settled", {}, "2026-11-30T20:00:00Z");
      },
    })
    .mockRejectedValueOnce(new Error("Not available"))
    .mockResolvedValueOnce(reader([], 5));
  const catalog = createSessionCatalog(open);
  await catalog([entry]);
  expect(await catalog([entry])).toEqual([
    { ...entry, title: "Known request" },
  ]);
  expect(await catalog([entry])).toEqual([
    { ...entry, title: "Known request" },
  ]);
  await catalog([entry]);
  expect(open.mock.calls[3][0].streamIndex).toBe(5);
});

test("cancellation propagates and the next attempt replays the abandoned read", async () => {
  const controller = new AbortController();
  const open = vi
    .fn()
    .mockResolvedValueOnce({
      state: { streamIndex: 5 },
      async *stream() {
        yield event("delivery.consumed", {
          parts: [{ kind: "text", text: "Abandoned" }],
        });
        controller.abort();
      },
    })
    .mockResolvedValueOnce(reader([]));
  const catalog = createSessionCatalog(open);
  await expect(
    catalog([entry], { signal: controller.signal }),
  ).rejects.toMatchObject({ name: "AbortError" });
  await catalog([entry]);
  expect(open.mock.calls[1][0].streamIndex).toBe(0);
});

test("catalog reads are bounded to four concurrent finite streams and scoped by agent", async () => {
  let active = 0,
    maximum = 0;
  const open = vi.fn(async () => ({
    state: { streamIndex: 1 },
    async *stream(options) {
      yield* [];
      active++;
      maximum = Math.max(maximum, active);
      await Promise.resolve();
      active--;
      options.onCaughtUp();
    },
  }));
  const catalog = createSessionCatalog(open);
  await catalog(
    Array.from({ length: 10 }, (_, index) => ({
      id: String(index),
      agentId: "root",
    })),
  );
  expect(maximum).toBe(4);
  await catalog([{ id: "0", agentId: "research" }]);
  expect(open.mock.calls.at(-1)[0].streamIndex).toBe(0);
});
