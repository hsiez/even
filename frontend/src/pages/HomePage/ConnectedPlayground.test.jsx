import React from "react";
import { expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { emptySessionView, foldEvents } from "eve/events";
import { useEveAgent } from "eve/react";
import ConnectedPlayground from "./ConnectedPlayground";

vi.mock("eve/react", () => ({ useEveAgent: vi.fn() }));

test("existing sessions replay through Eve's own resume option rather than creating a conversation", () => {
  useEveAgent.mockReturnValue(snapshot());
  const initialSession = { sessionId: "existing", streamIndex: 0 };
  render(
    <ConnectedPlayground
      baseUrl="/fixture/research"
      initialSession={initialSession}
      onStart={vi.fn()}
    />,
  );
  expect(useEveAgent).toHaveBeenCalledWith({
    baseUrl: "/fixture/research",
    initialSession,
    resume: true,
  });
  expect(screen.getByText("Project access is missing.")).toBeVisible();
});

const trace = {
  traceId: "a".repeat(32),
  spanId: "b".repeat(16),
  traceFlags: 1,
};
function snapshot({ context = trace, settled = true } = {}) {
  const events = [
    {
      type: "turn.started",
      data: {
        turnId: "turn-a",
        follows: null,
        cause: { deliveryId: "delivery" },
        trace: context,
      },
      meta: {
        position: { line: 0, index: 0 },
        at: "2026-11-30T18:00:00Z",
        endOfLine: true,
      },
    },
    ...(settled
      ? [
          {
            type: "turn.settled",
            data: { turnId: "turn-a", outcome: "completed" },
            meta: {
              position: { line: 1, index: 0 },
              at: "2026-11-30T18:00:12Z",
              endOfLine: true,
            },
          },
        ]
      : []),
  ];
  return {
    events,
    view: foldEvents(emptySessionView(), events),
    messages: [
      {
        id: "before-steer",
        role: "assistant",
        metadata: { turnId: "turn-a" },
        parts: [
          {
            id: "reason",
            type: "reasoning",
            state: "done",
            text: "Checking permissions.",
          },
        ],
      },
      {
        id: "steer",
        role: "user",
        parts: [{ type: "text", text: "Check the project too." }],
      },
      {
        id: "reply",
        role: "assistant",
        metadata: { turnId: "turn-a" },
        parts: [{ type: "text", text: "Project access is missing." }],
      },
    ],
    status: "idle",
    send: vi.fn().mockResolvedValue({}),
  };
}

test("uses Eve observations for elapsed time and opens only the recorded turn trace after its last message", async () => {
  const user = userEvent.setup();
  useEveAgent.mockReturnValue(snapshot());
  const open = vi.fn();
  render(
    <ConnectedPlayground
      baseUrl="/fixture"
      onStart={vi.fn()}
      onOpenTrace={open}
    />,
  );
  expect(useEveAgent).toHaveBeenCalledWith({ baseUrl: "/fixture" });
  expect(screen.getByRole("button", { name: "Worked for 12s" })).toBeVisible();
  const articles = screen.getAllByRole("article", {
    name: "assistant message",
  });
  expect(
    within(articles[0]).queryByRole("button", { name: "View trace" }),
  ).toBeNull();
  await user.click(
    within(articles[1]).getByRole("button", { name: "View trace" }),
  );
  expect(open).toHaveBeenCalledWith(
    { traceId: trace.traceId, label: "Chat execution" },
    { spanId: trace.spanId },
  );
});

test.each([
  { context: undefined, settled: false },
  { context: { ...trace, traceFlags: 0 } },
  { context: { ...trace, traceId: "invalid" } },
  { context: null },
])(
  "does not invent a trace destination from missing, running or unsampled data %j",
  (options) => {
    useEveAgent.mockReturnValue(snapshot(options));
    render(
      <ConnectedPlayground
        baseUrl="/fixture"
        onStart={vi.fn()}
        onOpenTrace={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: "View trace" })).toBeNull();
  },
);
