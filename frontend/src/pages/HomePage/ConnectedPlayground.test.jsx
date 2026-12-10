import React from "react";
import { expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { emptySessionView, foldEvents } from "eve/events";
import { useEveAgent } from "eve/react";
import ConnectedPlayground from "./ConnectedPlayground";

vi.mock("eve/react", () => ({ useEveAgent: vi.fn() }));

test("Eve's first message shows the session header and its trace action", async () => {
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const openSessionTraces = vi.fn();
  const native = {
    events: [],
    view: emptySessionView(),
    messages: [],
    status: "idle",
    send: vi.fn(),
  };
  useEveAgent.mockReturnValue(native);
  const content = (
    <ConnectedPlayground
      baseUrl="/fixture"
      onStart={vi.fn()}
      agentSelector={<p>Choose agent</p>}
      agentPath={<p>Selected agent path</p>}
      onOpenSessionTraces={openSessionTraces}
    />
  );
  const { rerender } = render(content);
  const input = screen.getByRole("textbox", { name: "Message" });
  expect(screen.getByText("Choose agent")).toBeVisible();
  expect(
    within(screen.getByRole("group", { name: "Message controls" })).queryByText(
      "Choose agent",
    ),
  ).toBeNull();
  expect(
    screen.getByText("Choose agent").compareDocumentPosition(input) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.queryByText("Selected agent path")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Traces", exact: true }),
  ).toBeNull();
  useEveAgent.mockReturnValue({
    ...native,
    session: { sessionId: "wrun_first", streamIndex: 1 },
    messages: [
      {
        id: "first",
        role: "user",
        parts: [{ type: "text", text: "First prompt" }],
      },
    ],
  });
  rerender(React.cloneElement(content));
  expect(screen.getByText("Selected agent path")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Copy session ID" }));
  expect(write).toHaveBeenCalledWith("wrun_first");
  await user.click(screen.getByRole("button", { name: "Traces", exact: true }));
  expect(openSessionTraces).toHaveBeenCalledWith("wrun_first");
  expect(screen.queryByText("Choose agent")).toBeNull();
  expect(screen.getByRole("textbox", { name: "Message" })).toBe(input);
});

test("an existing session does not show the new-chat welcome state during an empty replay", () => {
  useEveAgent.mockReturnValue({
    events: [],
    view: emptySessionView(),
    messages: [],
    status: "idle",
    send: vi.fn(),
  });
  render(
    <ConnectedPlayground
      baseUrl="/fixture/research"
      initialSession={{ sessionId: "existing", streamIndex: 0 }}
      onStart={vi.fn()}
      agentSelector={<p>Choose agent</p>}
      agentPath={<p>Selected agent path</p>}
    />,
  );
  expect(
    screen.queryByRole("heading", { name: "See your agent in action" }),
  ).toBeNull();
  expect(screen.getByText("Selected agent path")).toBeVisible();
  expect(screen.getByRole("button", { name: "Copy session ID" })).toBeVisible();
  expect(screen.queryByText("Choose agent")).toBeNull();
  expect(screen.getByRole("textbox", { name: "Message" })).toBeVisible();
});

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

test("matches sent attachment bytes to the Eve delivery and falls back after a fresh replay", async () => {
  const user = userEvent.setup();
  const native = {
    ...snapshot(),
    messages: [],
    send: vi.fn().mockResolvedValue({ deliveryId: "sent" }),
  };
  const initialSession = { sessionId: "existing", streamIndex: 0 };
  const chat = (
    <ConnectedPlayground
      baseUrl="/fixture"
      initialSession={initialSession}
      onStart={vi.fn()}
    />
  );
  useEveAgent.mockReturnValue(native);
  const { rerender, unmount } = render(chat);
  const file = new File([], "summary.txt", { type: "text/plain" });
  file.arrayBuffer = vi
    .fn()
    .mockResolvedValue(new TextEncoder().encode("Deployment summary").buffer);
  await user.upload(screen.getByLabelText("Choose attachments"), file);
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(native.send).toHaveBeenCalledTimes(1);
  const part = {
    type: "file",
    filename: "summary.txt",
    mediaType: "text/plain",
  };
  useEveAgent.mockReturnValue({
    ...native,
    messages: [
      { id: "unrelated:user", role: "user", parts: [part] },
      { id: "sent:user", role: "user", parts: [part] },
    ],
  });
  rerender(React.cloneElement(chat));
  const [unrelated, sent] = screen.getAllByRole("article", {
    name: "user message",
  });
  const unrelatedCard = within(unrelated).getByRole("button", {
    name: "summary.txt",
  });
  const sentCard = within(sent).getByRole("button", { name: "summary.txt" });
  expect(screen.queryByText("Deployment summary")).toBeNull();
  await user.click(unrelatedCard);
  const unavailable = screen.getByRole("complementary", {
    name: "summary.txt",
  });
  expect(
    within(unavailable).getByText("Preview unavailable for this attachment."),
  ).toBeVisible();
  sentCard.focus();
  await user.keyboard("{Enter}");
  const inspector = screen.getByRole("complementary", { name: "summary.txt" });
  expect(inspector).toHaveFocus();
  expect(sentCard).toHaveAttribute("aria-expanded", "true");
  expect(sentCard).toHaveAttribute("aria-controls", inspector.id);
  expect(within(inspector).getByText("Deployment summary")).toBeVisible();
  expect(within(sent).queryByText("Deployment summary")).toBeNull();
  await user.keyboard("{Escape}");
  expect(
    screen.queryByRole("complementary", { name: "summary.txt" }),
  ).toBeNull();
  expect(sentCard).toHaveFocus();
  unmount();
  render(chat);
  const replayedCards = screen.getAllByRole("button", { name: "summary.txt" });
  expect(replayedCards).toHaveLength(2);
  await user.click(replayedCards[1]);
  expect(
    screen.getByText("Preview unavailable for this attachment."),
  ).toBeVisible();
});
