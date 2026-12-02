import React from "react";
import { test, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Playground, activityLabel } from "./Playground";
import { fixtureMessages, fixtureInteraction } from "./fixtures";
import { AgentSelector } from "../AgentSelector/AgentSelector";

const workedMessage = {
  id: "worked-message",
  role: "assistant",
  metadata: { turnId: "worked-turn", status: "complete" },
  parts: [
    {
      id: "reason",
      type: "reasoning",
      text: "Checking the recorded evidence.",
      state: "done",
    },
    { type: "text", text: "The account needs access." },
    {
      type: "tool",
      callId: "logs",
      kind: "tool",
      name: "read_logs",
      label: "Read logs",
      state: "completed",
      output: "Access denied",
    },
  ],
  executionAction: <a href="#recorded-trace">View trace</a>,
};
const workedTurn = {
  turnId: "worked-turn",
  status: "settled",
  outcome: "completed",
  startedAt: "2026-11-30T18:00:00.000Z",
  endedAt: "2026-11-30T18:00:12.000Z",
};

test("the composer agent selector sits before Send without submitting or changing the draft", async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  const choose = vi.fn();
  render(
    <Playground
      onSend={send}
      composerActions={
        <AgentSelector
          appearance="compact"
          agents={[{ id: "support" }, { id: "research" }]}
          value="support"
          onValueChange={choose}
        />
      }
    />,
  );
  const controls = screen.getByRole("group", { name: "Message controls" });
  const select = within(controls).getByRole("combobox", { name: "Agent" });
  const submit = within(controls).getByRole("button", { name: "Send message" });
  expect(
    select.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  const input = screen.getByRole("textbox", { name: "Message" });
  await user.type(input, "Keep this draft");
  await user.click(select);
  await user.click(
    await screen.findByRole("option", { name: "research", exact: true }),
  );
  expect(choose).toHaveBeenCalledWith("research");
  expect(send).not.toHaveBeenCalled();
  expect(input).toHaveValue("Keep this draft");
});

test("the first native message opens the conversation without replacing the draft or selected attachments", async () => {
  const user = userEvent.setup();
  const send = vi.fn();
  const { rerender } = render(
    <Playground
      onSend={send}
      welcomeContext={<p>Agent location</p>}
      conversationHeader={<p>Conversation location</p>}
    />,
  );
  expect(screen.queryByText("Conversation location")).toBeNull();
  const input = screen.getByRole("textbox", { name: "Message" });
  expect(
    screen.queryByRole("heading", { name: "See your agent in action" }),
  ).toBeNull();
  expect(input).toHaveAttribute(
    "placeholder",
    "Ask a question or give your agent a task…",
  );
  await user.type(input, "Next question");
  expect(screen.getByText("Agent location")).toBeVisible();
  await user.upload(
    screen.getByLabelText("Choose attachments"),
    new File(["Notes"], "notes.txt", { type: "text/plain" }),
  );
  rerender(
    <Playground
      onSend={send}
      welcomeContext={<p>Agent location</p>}
      conversationHeader={<p>Conversation location</p>}
      messages={[
        {
          id: "first",
          role: "user",
          parts: [{ type: "text", text: "First prompt" }],
        },
      ]}
    />,
  );
  expect(
    screen.queryByRole("heading", { name: "See your agent in action" }),
  ).toBeNull();
  expect(screen.getByRole("log", { name: "Messages" })).toBeVisible();
  expect(screen.getByText("First prompt")).toBeVisible();
  expect(screen.getByText("Conversation location")).toBeVisible();
  expect(screen.queryByText("Agent location")).toBeNull();
  expect(screen.getByRole("textbox", { name: "Message" })).toBe(input);
  expect(input).toHaveValue("Next question");
  expect(
    screen.getByRole("button", { name: "Remove notes.txt" }),
  ).toBeVisible();
});

test.each([
  { sessionStarted: true },
  { status: "resuming" },
  { status: "busy" },
  { canCancel: true },
  { turns: [workedTurn] },
])(
  "existing or active session evidence keeps the normal conversation layout: %j",
  (props) => {
    render(<Playground {...props} />);
    expect(
      screen.queryByRole("heading", { name: "See your agent in action" }),
    ).toBeNull();
    expect(screen.getByRole("log", { name: "Messages" })).toBeVisible();
  },
);

test("places the resume skeleton in the message log and keeps the conversation controls mounted", () => {
  const { rerender } = render(<Playground sessionStarted status="resuming" />);
  const log = screen.getByRole("log", { name: "Messages" });
  const composer = screen.getByRole("textbox", { name: "Message" });
  expect(log).toHaveAttribute("aria-busy", "true");
  expect(composer).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Reconnecting…");
  rerender(
    <Playground
      sessionStarted
      onSend={vi.fn()}
      messages={[
        {
          id: "restored",
          role: "user",
          parts: [{ type: "text", text: "Restored message" }],
        },
      ]}
    />,
  );
  expect(screen.getByText("Restored message")).toBeVisible();
  expect(log).not.toHaveAttribute("aria-busy");
  expect(screen.getByRole("textbox", { name: "Message" })).toBe(composer);
  expect(composer).toBeEnabled();
});

test("formats textual subagent output inside its existing box and copies the original Markdown", async () => {
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const markdown =
    "- **Finding:** Project access is missing.\n- Run `npm test`.\n  - Keep the existing setup.";
  render(
    <Playground
      messages={[
        {
          id: "delegated",
          role: "assistant",
          parts: [
            {
              type: "tool",
              callId: "research",
              kind: "agent",
              name: "Research",
              label: "Check permissions",
              state: "completed",
              input: { message: "Check project permissions" },
              output: markdown,
            },
          ],
        },
      ]}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Work details" }));
  await user.click(screen.getByRole("button", { name: "Check permissions" }));
  const input = screen.getByRole("region", { name: "Research input" });
  expect(input.querySelector("pre")).toHaveTextContent(
    '"message": "Check project permissions"',
  );
  const output = screen.getByRole("region", { name: "Research output" });
  expect(within(output).getByText("Finding:").tagName).toBe("STRONG");
  expect(within(output).getByText("npm test").tagName).toBe("CODE");
  expect(within(output).getAllByRole("listitem")).toHaveLength(3);
  await user.click(
    within(output).getByRole("button", { name: "Copy Research output" }),
  );
  expect(write).toHaveBeenCalledWith(markdown);
});

test("limits output Markdown formatting to agent strings and keeps empty and structured payloads intact", async () => {
  const user = userEvent.setup();
  const message = (kind, output) => [
    {
      id: "same",
      role: "assistant",
      parts: [
        {
          type: "tool",
          callId: "same",
          kind,
          name: "Research",
          label: "Check permissions",
          state: "completed",
          output,
        },
      ],
    },
  ];
  const { rerender } = render(
    <Playground messages={message("tool", "**literal**")} />,
  );
  await user.click(screen.getByRole("button", { name: "Work details" }));
  await user.click(screen.getByRole("button", { name: "Check permissions" }));
  const output = screen.getByRole("region", { name: "Research output" });
  expect(output.querySelector("pre")).toHaveTextContent("**literal**");
  rerender(
    <Playground messages={message("agent", { summary: "**literal**" })} />,
  );
  expect(
    screen
      .getByRole("region", { name: "Research output" })
      .querySelector("pre"),
  ).toHaveTextContent('"summary": "**literal**"');
  rerender(<Playground messages={message("agent", "")} />);
  expect(
    screen.getByRole("region", { name: "Research output" }),
  ).toHaveTextContent("Empty content.");
});

test("updates subagent Markdown in place and uses the existing safe rendering rules", async () => {
  const user = userEvent.setup();
  const message = (output) => [
    {
      id: "same",
      role: "assistant",
      parts: [
        {
          type: "tool",
          callId: "same",
          kind: "agent",
          name: "Research",
          label: "Check permissions",
          state: "completed",
          output,
        },
      ],
    },
  ];
  const { rerender } = render(
    <Playground messages={message("Checking **project")} />,
  );
  await user.click(screen.getByRole("button", { name: "Work details" }));
  await user.click(screen.getByRole("button", { name: "Check permissions" }));
  const output = screen.getByRole("region", { name: "Research output" });
  rerender(
    <Playground
      messages={message(
        "Checked **project access**.\n\n[Unsafe](javascript:alert(1))\n\n![Remote](https://example.com/image.png)\n\n<script>unsafe()</script>",
      )}
    />,
  );
  expect(screen.getByRole("region", { name: "Research output" })).toBe(output);
  expect(within(output).getByText("project access").tagName).toBe("STRONG");
  expect(output.querySelector("a, img, script")).toBeNull();
  expect(within(output).getByText("Image: Remote")).toBeVisible();
});

test("groups background details above the response and its trace and copy actions", async () => {
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  render(<Playground messages={[workedMessage]} turns={[workedTurn]} />);
  const summary = screen.getByRole("button", { name: "Worked for 12s" });
  const response = screen.getByText("The account needs access.");
  const actions = within(screen.getByRole("group", { name: "Reply actions" }));
  const trace = actions.getByRole("link", { name: "View trace" });
  await user.click(actions.getByRole("button", { name: "Copy reply" }));
  expect(write).toHaveBeenCalledWith("The account needs access.");
  expect(summary).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByText("Completed", { exact: true })).toBeNull();
  expect(screen.queryByText("Finished", { exact: true })).toBeNull();
  expect(screen.queryByRole("button", { name: "Reasoning" })).toBeNull();
  expect(response).toBeVisible();
  expect(trace).toBeVisible();
  expect(
    summary.compareDocumentPosition(response) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    response.compareDocumentPosition(trace) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  summary.focus();
  await user.keyboard("{Enter}");
  await user.click(screen.getByRole("button", { name: "Read logs" }));
  expect(
    screen.getByRole("region", { name: "read_logs output" }),
  ).toHaveTextContent("Access denied");
  summary.focus();
  await user.keyboard(" ");
  expect(response).toBeVisible();
  expect(screen.queryByRole("region", { name: "read_logs output" })).toBeNull();
  await user.click(summary);
  expect(
    screen.getByRole("region", { name: "read_logs output" }),
  ).toBeVisible();
});

test("updates the work label from Eve settlement while preserving reader expansion", async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <Playground
      messages={[workedMessage]}
      turns={[{ ...workedTurn, status: "running", endedAt: undefined }]}
    />,
  );
  const summary = screen.getByRole("button", { name: "Working…" });
  expect(summary).toHaveAttribute("aria-expanded", "true");
  await user.click(summary);
  await user.click(summary);
  rerender(<Playground messages={[workedMessage]} turns={[workedTurn]} />);
  expect(screen.getByRole("button", { name: "Worked for 12s" })).toBe(summary);
  expect(summary).toHaveAttribute("aria-expanded", "true");
  rerender(
    <Playground
      messages={[
        workedMessage,
        { ...workedMessage, id: "second", metadata: { turnId: "second-turn" } },
      ]}
      turns={[workedTurn, { ...workedTurn, turnId: "second-turn" }]}
    />,
  );
  expect(
    screen
      .getAllByRole("button", { name: "Worked for 12s" })
      .map((node) => node.getAttribute("aria-expanded")),
  ).toEqual(["true", "false"]);
});

test.each([undefined, "not-a-date", "2026-11-30T17:59:00.000Z"])(
  "does not invent elapsed time when its recorded end is %s",
  (endedAt) => {
    render(
      <Playground
        messages={[workedMessage]}
        turns={[{ ...workedTurn, endedAt }]}
      />,
    );
    expect(screen.getByRole("button", { name: "Work details" })).toBeVisible();
  },
);

test.each(["completed", "failed", "cancelled"])(
  "automatically opens during native work and collapses on %s settlement",
  (outcome) => {
    const { rerender } = render(
      <Playground
        messages={[workedMessage]}
        turns={[{ ...workedTurn, status: "running", endedAt: undefined }]}
      />,
    );
    expect(screen.getByRole("button", { name: "Working…" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("button", { name: "Read logs" })).toBeVisible();
    rerender(
      <Playground
        messages={[workedMessage]}
        turns={[{ ...workedTurn, outcome }]}
      />,
    );
    expect(
      screen.getByRole("button", { name: /^Worked for 12s/ }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Read logs" })).toBeNull();
    expect(screen.getByText("The account needs access.")).toBeVisible();
  },
);

test("keeps a reader-closed work group closed through updates and completion", async () => {
  const user = userEvent.setup();
  const running = { ...workedTurn, status: "running", endedAt: undefined };
  const { rerender } = render(
    <Playground messages={[workedMessage]} turns={[running]} />,
  );
  await user.click(screen.getByRole("button", { name: "Working…" }));
  rerender(
    <Playground
      messages={[
        {
          ...workedMessage,
          parts: [
            ...workedMessage.parts,
            { type: "text", text: "Still checking." },
          ],
        },
      ]}
      turns={[running]}
    />,
  );
  expect(screen.getByRole("button", { name: "Working…" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  rerender(<Playground messages={[workedMessage]} turns={[workedTurn]} />);
  expect(
    screen.getByRole("button", { name: "Worked for 12s" }),
  ).toHaveAttribute("aria-expanded", "false");
  await user.click(screen.getByRole("button", { name: "Worked for 12s" }));
  expect(screen.getByRole("button", { name: "Read logs" })).toBeVisible();
});

test("uses native message streaming as the open-state fallback when turn timing is unavailable", () => {
  const { rerender } = render(
    <Playground
      messages={[{ ...workedMessage, metadata: { status: "streaming" } }]}
    />,
  );
  expect(screen.getByRole("button", { name: "Working…" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  rerender(
    <Playground
      messages={[{ ...workedMessage, metadata: { status: "complete" } }]}
    />,
  );
  expect(screen.getByRole("button", { name: "Work details" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test.each(["failed", "cancelled"])(
  "keeps the %s outcome visible on the collapsed summary",
  (outcome) => {
    render(
      <Playground
        messages={[workedMessage]}
        turns={[{ ...workedTurn, outcome }]}
      />,
    );
    expect(
      screen.getByRole("button", {
        name: `Worked for 12s ${outcome === "failed" ? "Failed" : "Cancelled"}`,
      }),
    ).toHaveAttribute("aria-expanded", "false");
  },
);

test("keeps delegated agent activity and the parent reply in one conversation", async () => {
  const user = userEvent.setup();
  render(
    <Playground
      messages={[
        {
          id: "parent",
          role: "assistant",
          parts: [
            {
              type: "tool",
              callId: "delegation",
              stepIndex: 0,
              kind: "agent",
              name: "Research",
              label: "Inspect deployment logs",
              state: "completed",
              output: { summary: "Project access is missing" },
            },
            {
              type: "text",
              text: "The deployment account needs project access.",
            },
          ],
        },
      ]}
    />,
  );
  expect(screen.getAllByRole("log")).toHaveLength(1);
  const reply = screen.getByRole("article", { name: "assistant message" });
  expect(
    within(reply).getByText("The deployment account needs project access."),
  ).toBeVisible();
  await user.click(within(reply).getByRole("button", { name: "Work details" }));
  await user.click(
    within(reply).getByRole("button", {
      name: "Inspect deployment logs",
    }),
  );
  expect(
    within(reply).getByRole("region", { name: "Research output" }),
  ).toHaveTextContent("Project access is missing");
  expect(screen.getAllByRole("log")).toHaveLength(1);
  expect(screen.queryByText(/caught-up/)).toBeNull();
});

test("typesets agent Markdown while preserving literal user input and native message identity", () => {
  const messages = [
    {
      id: "user-md",
      role: "user",
      parts: [{ type: "text", text: "Keep **this** literal." }],
    },
    {
      id: "agent-md",
      role: "assistant",
      parts: [
        {
          id: "reply",
          type: "text",
          text: "I can:\n\n- **Read files**\n- Run `npm test`",
        },
      ],
    },
  ];
  const { rerender } = render(<Playground messages={messages} />);
  expect(
    within(screen.getByRole("article", { name: "user message" })).getByText(
      "Keep **this** literal.",
    ),
  ).toBeVisible();
  const reply = screen.getByRole("article", { name: "assistant message" });
  expect(within(reply).getAllByRole("listitem")).toHaveLength(2);
  expect(within(reply).getByText("Read files").tagName).toBe("STRONG");
  rerender(
    <Playground
      messages={[
        messages[0],
        {
          ...messages[1],
          parts: [
            {
              id: "reply",
              type: "text",
              text: "I can:\n\n- **Read files**\n- Run `npm test`\n- Explain the results",
            },
          ],
        },
      ]}
    />,
  );
  expect(screen.getByRole("article", { name: "assistant message" })).toBe(
    reply,
  );
  expect(within(reply).getAllByRole("listitem")).toHaveLength(3);
});

test("renders Eve parts and reveals tool data without executing message markup", async () => {
  const user = userEvent.setup();
  render(<Playground messages={fixtureMessages} />);
  expect(screen.getByText("Why did the deployment fail?")).toBeVisible();
  expect(screen.getByRole("button", { name: "Working…" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await user.click(
    screen.getByRole("button", {
      name: "Read deployment logs Needs approval",
    }),
  );
  expect(
    screen.getByRole("region", { name: "read_logs input" }),
  ).toHaveTextContent("fixture-deploy");
  screen.getByRole("button", { name: "Reasoning" }).focus();
  await user.keyboard("{Enter}");
  expect(
    screen.getByText("I’ll inspect the recorded deployment output."),
  ).toBeVisible();
});

test("submits supplied interaction option IDs and waits for Eve to settle them", async () => {
  const user = userEvent.setup();
  const respond = vi.fn().mockResolvedValue({});
  const { rerender } = render(
    <Playground messages={fixtureMessages} onRespond={respond} />,
  );
  await user.click(screen.getByRole("button", { name: "Allow" }));
  expect(respond).toHaveBeenCalledWith([
    { interactionId: "fixture-approval", optionId: "approve" },
  ]);
  const messages = [
    {
      id: "answer",
      role: "assistant",
      parts: [
        {
          ...fixtureInteraction,
          type: "interaction",
          answer: { optionId: "approve" },
        },
      ],
    },
  ];
  rerender(<Playground messages={messages} onRespond={respond} />);
  expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
  expect(
    screen.getByText("Response submitted; waiting for the agent."),
  ).toBeVisible();
});

test("retains response text after failure and uses the supplied freeform contract", async () => {
  const user = userEvent.setup();
  const respond = vi
    .fn()
    .mockRejectedValue(new Error("Connection interrupted"));
  render(
    <Playground
      messages={[
        {
          id: "question",
          role: "assistant",
          parts: [
            {
              ...fixtureInteraction,
              type: "interaction",
              request: {
                kind: "question",
                prompt: "Which region?",
                display: "text",
              },
            },
          ],
        },
      ]}
      onRespond={respond}
    />,
  );
  await user.type(
    screen.getByRole("textbox", { name: "Your response" }),
    "West",
  );
  await user.click(screen.getByRole("button", { name: "Submit response" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Connection interrupted",
  );
  expect(screen.getByRole("textbox", { name: "Your response" })).toHaveValue(
    "West",
  );
  expect(respond).toHaveBeenCalledWith([
    { interactionId: "fixture-approval", text: "West" },
  ]);
});

test("updates streamed text in place and uses Eve turn state to swap send and stop without losing the draft", async () => {
  const user = userEvent.setup();
  const send = vi.fn().mockResolvedValue({});
  const cancel = vi.fn().mockResolvedValue({});
  const { rerender } = render(
    <Playground
      messages={[
        {
          id: "a",
          role: "assistant",
          parts: [{ id: "text", type: "text", text: "Checking" }],
        },
      ]}
      status="busy"
      activity={{ kind: "thinking" }}
      canCancel
      onSend={send}
      onCancel={cancel}
    />,
  );
  rerender(
    <Playground
      messages={[
        {
          id: "a",
          role: "assistant",
          parts: [{ id: "text", type: "text", text: "Checking logs" }],
        },
      ]}
      status="busy"
      activity={{ kind: "thinking" }}
      canCancel
      onSend={send}
      onCancel={cancel}
    />,
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(
    screen.getByText("Thinking…", { selector: '[role="status"]' }),
  ).toBeInTheDocument();
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "Focus on permissions",
  );
  expect(screen.queryByRole("button", { name: "Send message" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Stop" }));
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Stop" })).toBeEnabled();
  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue(
    "Focus on permissions",
  );
  rerender(
    <Playground
      messages={[
        {
          id: "a",
          role: "assistant",
          parts: [{ id: "text", type: "text", text: "Checking logs" }],
        },
      ]}
      onSend={send}
      onCancel={cancel}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(send).toHaveBeenCalledWith("Focus on permissions");
});

test("keeps instances independent and offers reconnect without sending the prompt again", async () => {
  const user = userEvent.setup();
  const resume = vi.fn().mockResolvedValue();
  render(
    <>
      <Playground
        aria-label="First chat"
        error="Disconnected"
        onResume={resume}
      />
      <Playground aria-label="Second chat" status="resuming" onSend={vi.fn()} />
    </>,
  );
  await user.click(
    screen.getByRole("button", { name: "Reconnect conversation" }),
  );
  expect(resume).toHaveBeenCalledTimes(1);
  expect(
    within(screen.getByRole("region", { name: "Second chat" })).getByRole(
      "textbox",
      { name: "Message" },
    ),
  ).toBeDisabled();
});

test("a failed Eve cancellation keeps the stop action and draft available for retry", async () => {
  const user = userEvent.setup();
  const cancel = vi
    .fn()
    .mockRejectedValueOnce(new Error("Could not interrupt"))
    .mockResolvedValue({});
  render(<Playground canCancel onCancel={cancel} onSend={vi.fn()} />);
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "Next question",
  );
  await user.click(screen.getByRole("button", { name: "Stop" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not interrupt",
  );
  expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue(
    "Next question",
  );
  await user.click(screen.getByRole("button", { name: "Stop" }));
  expect(cancel).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.queryByRole("button", { name: "Send message" })).toBeNull();
});

test("shows unknown parts and prevents executable sign-in URLs", () => {
  render(
    <Playground
      messages={[
        {
          id: "future",
          role: "assistant",
          parts: [
            { type: "new-kind", data: "<script>bad()</script>" },
            {
              ...fixtureInteraction,
              type: "interaction",
              request: {
                kind: "sign-in",
                prompt: "Sign in",
                signIn: { name: "test", url: "javascript:bad()" },
              },
            },
          ],
        },
      ]}
    />,
  );
  expect(screen.getByText(/<script>bad\(\)<\/script>/)).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
});

test("keeps approvals visible outside collapsed activity and hides internal control bookkeeping", async () => {
  const user = userEvent.setup();
  const respond = vi.fn().mockResolvedValue({});
  render(
    <Playground
      messages={[
        {
          id: "working",
          role: "assistant",
          parts: [
            {
              type: "tool",
              callId: "wait",
              kind: "control",
              name: "task_wait",
              label: "Task wait",
              state: "completed",
            },
            {
              type: "tool",
              callId: "logs",
              kind: "tool",
              name: "read_logs",
              label: "Read logs",
              state: "approval",
              interaction: fixtureInteraction,
            },
            {
              type: "tool",
              callId: "control-question",
              kind: "control",
              name: "task_wait",
              label: "Internal control",
              state: "blocked",
              interaction: {
                ...fixtureInteraction,
                interactionId: "control-approval",
                request: {
                  kind: "question",
                  prompt: "Continue waiting?",
                  options: [{ id: "continue", label: "Continue waiting" }],
                },
              },
            },
          ],
        },
      ]}
      onRespond={respond}
    />,
  );
  expect(screen.queryByText("Task wait")).toBeNull();
  expect(screen.queryByText("Internal control")).toBeNull();
  expect(screen.getByRole("button", { name: "Allow" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Work details" }));
  expect(
    screen.getByRole("button", { name: "Read logs Needs approval" }),
  ).toHaveAttribute("aria-expanded", "false");
  await user.click(screen.getByRole("button", { name: "Allow" }));
  expect(respond).toHaveBeenCalledWith([
    { interactionId: "fixture-approval", optionId: "approve" },
  ]);
  await user.click(screen.getByRole("button", { name: "Continue waiting" }));
  expect(respond).toHaveBeenLastCalledWith([
    { interactionId: "control-approval", optionId: "continue" },
  ]);
});

test.each([
  "requested",
  "approval",
  "blocked",
  "completed",
  "failed",
  "rejected",
  "cancelled",
  "future-state",
])("preserves the distinct Eve call state %s", async (state) => {
  const user = userEvent.setup();
  const labels = {
    requested: "Requested",
    approval: "Needs approval",
    blocked: "Waiting",
    completed: "",
    failed: "Failed",
    rejected: "Rejected",
    cancelled: "Cancelled",
    "future-state": "future-state",
  };
  render(
    <Playground
      messages={[
        {
          id: "states",
          role: "assistant",
          parts: [
            {
              type: "tool",
              callId: "call",
              kind: "tool",
              name: "read_logs",
              label: "Read logs",
              state,
            },
          ],
        },
      ]}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Work details" }));
  expect(
    screen.getByRole("button", {
      name: ["Read logs", labels[state]].filter(Boolean).join(" "),
    }),
  ).toBeVisible();
});

test.each([
  [{ kind: "calling", names: ["read_logs"] }, "Calling read_logs…"],
  [{ kind: "waiting-on-tasks" }, "Waiting for background work"],
  [{ kind: "waiting-on-interaction" }, "Waiting for your response"],
  [{ kind: "compacting" }, "Compacting context…"],
])("labels actual Eve activity %j", (activity, label) =>
  expect(activityLabel(activity)).toBe(label),
);

test("streamed text leaves collapsed historical payloads cached but real payload changes appear", async () => {
  let reads = 0;
  const output = {
    get content() {
      reads++;
      return "Historical content";
    },
  };
  const history = {
    id: "history",
    role: "assistant",
    metadata: { turnId: "old", status: "complete" },
    parts: Array.from({ length: 10 }, (_, index) => ({
      type: "tool",
      callId: `old-${index}`,
      kind: "tool",
      name: "read_file",
      label: `Read file ${index}`,
      state: "completed",
      stepIndex: 0,
      input: { path: `file-${index}` },
      output,
    })),
  };
  const turns = [
    {
      turnId: "old",
      status: "settled",
      startedAt: "2026-11-30T18:00:00Z",
      endedAt: "2026-11-30T18:00:01Z",
      outcome: "completed",
    },
    { turnId: "new", status: "running" },
  ];
  const view = (text, previous = history) => (
    <Playground
      turns={turns}
      messages={[
        { ...previous, parts: previous.parts.map((part) => ({ ...part })) },
        {
          id: "active",
          role: "assistant",
          metadata: { turnId: "new", status: "streaming" },
          parts: [{ type: "text", id: "reply", state: "streaming", text }],
        },
      ]}
    />
  );
  const { rerender } = render(view("Hello"));
  expect(reads).toBe(10);
  expect(
    screen.getAllByRole("region", {
      name: "read_file output",
      hidden: true,
    })[0],
  ).not.toBeVisible();
  rerender(view("Hello again"));
  expect(reads).toBe(10);
  const changed = {
    ...history,
    parts: history.parts.map((part, index) =>
      index ? part : { ...part, output: { content: "Updated content" } },
    ),
  };
  rerender(view("Hello again", changed));
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Worked for 1s" }));
  await user.click(screen.getByRole("button", { name: "Read file 0" }));
  expect(screen.getByText(/Updated content/)).toBeVisible();
});
