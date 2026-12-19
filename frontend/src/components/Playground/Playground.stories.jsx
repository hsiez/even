import React, { useReducer, useState } from "react";
import { fn, userEvent, within } from "storybook/test";
import { Playground } from "./Playground";
import { attachmentBytes } from "./attachmentData";
import {
  fixtureAttachments,
  fixtureMessages,
  fixtureInteraction,
} from "./fixtures";
import { markdownExample } from "../Markdown/fixtures";
import { Button } from "../Button/Button";
import { Notice } from "../Notice/Notice";
import { IconButton } from "../IconButton/IconButton";
import { TraceIcon } from "../icons";
import { Select } from "../Select/Select";
import { AgentSelector } from "../AgentSelector/AgentSelector";
import {
  createSimulation,
  simulationReducer,
  simulationScenarios,
  simulationSnapshot,
} from "./simulation";

export default {
  title: "Workbench/Playground",
  component: Playground,
  parameters: {
    docs: {
      description: {
        component:
          "Synthetic Eve-shaped messages and activity. These stories never contact Eve or run an agent.",
      },
    },
  },
};

function Interactive({
  initialMessages = fixtureMessages,
  initiallyWaiting = initialMessages.length > 0,
  ...props
}) {
  const [messages, setMessages] = useState(() =>
    initialMessages.map((message) =>
      initiallyWaiting && message.role === "assistant"
        ? { ...message, metadata: { ...message.metadata, status: "streaming" } }
        : message,
    ),
  );
  const [waiting, setWaiting] = useState(initiallyWaiting);
  return (
    <Playground
      {...props}
      messages={messages}
      activity={{ kind: waiting ? "waiting-on-interaction" : "idle" }}
      canCancel={waiting}
      onCancel={async () => {
        setMessages((current) =>
          current.map((message) => ({
            ...message,
            metadata: { ...message.metadata, status: "complete" },
          })),
        );
        setWaiting(false);
      }}
      onRespond={async (answers) => {
        setMessages((current) =>
          current.map((message) => ({
            ...message,
            metadata: { ...message.metadata, status: "complete" },
            parts: message.parts.map((part) =>
              part.interaction
                ? {
                    ...part,
                    state: "completed",
                    output: { message: "Fixture logs read" },
                    interaction: {
                      ...part.interaction,
                      status: "settled",
                      outcome:
                        answers[0].optionId === "approve"
                          ? "accepted"
                          : "declined",
                    },
                  }
                : part,
            ),
          })),
        );
        setWaiting(false);
      }}
      onSend={async (text) =>
        setMessages((current) => [
          ...current,
          {
            id: `fixture-${current.length}`,
            role: "user",
            parts: typeof text === "string" ? [{ type: "text", text }] : text,
          },
        ])
      }
    />
  );
}
export const SentAttachmentPreviews = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <Interactive
      initiallyWaiting={false}
      style={{ height: "100dvh" }}
      initialMessages={[
        {
          id: "preview-user",
          role: "user",
          parts: [
            {
              type: "text",
              text: "Please check these files before the release.",
            },
            fixtureAttachments.image,
            fixtureAttachments.pdf,
            fixtureAttachments.document,
            fixtureAttachments.code,
          ],
        },
        {
          id: "attachment-only",
          role: "user",
          parts: [
            fixtureAttachments.dockerfile,
            fixtureAttachments.imageFallback,
            fixtureAttachments.audio,
            fixtureAttachments.video,
            fixtureAttachments.archive,
            fixtureAttachments.unknown,
          ],
        },
      ]}
    />
  ),
};
const pendingAttachmentFixtures = [
  fixtureAttachments.pdf,
  fixtureAttachments.image,
  fixtureAttachments.unknown,
  fixtureAttachments.document,
  fixtureAttachments.code,
];

function stagePendingAttachments(canvasElement, attachments) {
  return userEvent.upload(
    within(canvasElement).getByLabelText("Choose attachments"),
    attachments.map(
      ({ filename, mediaType, url }) =>
        new File([attachmentBytes(url, mediaType) ?? ""], filename, {
          type: mediaType,
        }),
    ),
  );
}

export const PendingAttachments = {
  ...SentAttachmentPreviews,
  play: ({ canvasElement }) =>
    stagePendingAttachments(canvasElement, pendingAttachmentFixtures),
};

export const ManyPendingAttachments = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <Interactive initialMessages={[]} style={{ height: "100dvh" }} />
  ),
  play: ({ canvasElement }) => stageManyPendingAttachments(canvasElement),
};

function stageManyPendingAttachments(canvasElement) {
  return stagePendingAttachments(
    canvasElement,
    Array.from({ length: 32 }, (_, index) => {
      const attachment =
        pendingAttachmentFixtures[index % pendingAttachmentFixtures.length];
      const number = String(index + 1).padStart(2, "0");
      return { ...attachment, filename: `${number}-${attachment.filename}` };
    }),
  );
}

const releaseConversation = [
  "Can you review the release package before we hand it off?",
  "I’ll start with the release notes, then compare the runbook and validation reports against the current build.",
  "The notes were updated after the staging deploy. Please use that version as the source for the summary.",
  "The notes cover the migration and rollback. The runbook still points to the old staging job for the smoke test.",
  "Good catch. Check the onboarding changes too. I want to make sure the new setup steps are reflected everywhere.",
  "The setup steps match the notes. The validation report covers the new account flow and the existing account migration.",
  "Can we verify the rollback path from a clean environment? The last run used an existing database.",
  "Yes. I’ll compare the clean-environment results with the staging run and call out any differences.",
  "I have the logs, screenshots, and updated runbook ready to send.",
  "Send them together and I’ll cross-check each claim in the handoff against its source.",
].map((text, index) => ({
  id: `release-review-${index}`,
  role: index % 2 ? "assistant" : "user",
  parts: [{ type: "text", text }],
}));

export const AttachmentsInConversation = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <Interactive
      conversationHeader="workbench / release review"
      initialMessages={releaseConversation}
      initiallyWaiting={false}
      style={{ height: "100dvh" }}
    />
  ),
  play: async ({ canvasElement }) => {
    await stageManyPendingAttachments(canvasElement);
    const draft = within(canvasElement).getByRole("textbox", {
      name: "Message",
    });
    await userEvent.click(draft);
    await userEvent.paste(
      "Please use the attached files for the final handoff.\nCheck rollback against the clean-environment run.\nFlag anything that still needs a reviewer.",
    );
    await userEvent.tab();
  },
};

export const Default = { render: () => <Interactive /> };
function ChatSimulator() {
  const [state, dispatch] = useReducer(
    simulationReducer,
    undefined,
    createSimulation,
  );
  const [reducedMotion, setReducedMotion] = useState(false);
  const snapshot = simulationSnapshot(state);
  return (
    <div
      className="eve-lens-chat-simulator"
      data-motion={reducedMotion ? "reduced" : undefined}
    >
      <section
        className="eve-lens-chat-simulator-controls"
        aria-label="Chat simulation controls"
      >
        <h2>Chat flow simulator</h2>
        <p>
          Synthetic Eve-shaped snapshots. Advance or jump between checkpoints to
          inspect the chat. No agent runs or network calls.
        </p>
        <div className="eve-lens-chat-simulator-actions">
          <Select
            label="Scenario"
            options={simulationScenarios}
            value={state.scenario}
            onValueChange={(value) => dispatch({ type: "scenario", value })}
          />
          <Select
            label="Checkpoint"
            options={snapshot.checkpoints}
            value={snapshot.checkpoint}
            onValueChange={(value) => dispatch({ type: "seek", value })}
          />
          <Button
            size="compact"
            disabled={!snapshot.canGoBack}
            onClick={() => dispatch({ type: "previous" })}
          >
            Previous
          </Button>
          <Button
            size="compact"
            disabled={!snapshot.canAdvance}
            onClick={() => dispatch({ type: "next" })}
          >
            {state.cursor === 0 ? "Start scenario" : "Next checkpoint"}
          </Button>
          <Button size="compact" onClick={() => dispatch({ type: "reset" })}>
            Reset
          </Button>
          <Button
            size="compact"
            aria-pressed={reducedMotion}
            onClick={() => setReducedMotion(!reducedMotion)}
          >
            Reduced motion
          </Button>
        </div>
        <output aria-live="polite">
          {snapshot.label} · Checkpoint {state.cursor + 1} of{" "}
          {snapshot.checkpoints.length}
        </output>
      </section>
      <Playground
        key={state.generation}
        messages={snapshot.messages}
        turns={snapshot.turns}
        activity={snapshot.activity}
        status={snapshot.status}
        canCancel={snapshot.canCancel}
        onSend={async (content) => dispatch({ type: "send", content })}
        onRespond={async (answers) => dispatch({ type: "answer", answers })}
        onCancel={async () => dispatch({ type: "cancel" })}
      />
    </div>
  );
}
export const FlowSimulator = {
  render: () => <ChatSimulator />,
  parameters: { layout: "fullscreen" },
};
export const WorkLifecycle = {
  render: function Example() {
    const [finished, setFinished] = useState(false);
    return (
      <>
        <Button onClick={() => setFinished(!finished)}>
          {finished ? "Show running fixture" : "Finish fixture turn"}
        </Button>
        <Playground
          messages={[
            {
              id: "fixture-lifecycle-message",
              role: "assistant",
              metadata: {
                turnId: "fixture-lifecycle-turn",
                status: finished ? "complete" : "streaming",
              },
              parts: [
                {
                  id: "reason",
                  type: "reasoning",
                  state: finished ? "done" : "streaming",
                  text: "I’m checking the recorded deployment logs.",
                },
                {
                  type: "tool",
                  callId: "logs",
                  kind: "tool",
                  name: "read_logs",
                  label: "Read deployment logs",
                  state: finished ? "completed" : "running",
                  input: { deployment: "fixture-deploy" },
                  ...(finished ? { output: "Project access denied" } : {}),
                },
                ...(finished
                  ? [
                      {
                        type: "text",
                        text: "The deployment account needs project access.",
                      },
                    ]
                  : []),
              ],
            },
          ]}
          turns={[
            {
              turnId: "fixture-lifecycle-turn",
              status: finished ? "settled" : "running",
              ...(finished
                ? { outcome: "completed", endedAt: "2026-11-30T18:00:12Z" }
                : {}),
              startedAt: "2026-11-30T18:00:00Z",
            },
          ]}
          canCancel={!finished}
          activity={{ kind: finished ? "idle" : "thinking" }}
          onCancel={async () => setFinished(true)}
          onSend={async () => {}}
        />
      </>
    );
  },
};
export const WorkedSummary = {
  render: function Example() {
    const [traceVisible, setTraceVisible] = useState(false);
    const messages = [
      {
        id: "fixture-summary-user",
        role: "user",
        parts: [{ type: "text", text: "Why did the deployment fail?" }],
      },
      {
        id: "fixture-summary-agent",
        role: "assistant",
        metadata: { turnId: "fixture-work", status: "complete" },
        parts: [
          {
            id: "reason",
            type: "reasoning",
            state: "done",
            text: "I’ll check the logs and ask Research to verify project permissions.",
          },
          {
            type: "tool",
            callId: "logs",
            kind: "tool",
            name: "read_logs",
            label: "Read deployment logs",
            state: "completed",
            input: { deployment: "fixture-deploy" },
            output: { message: "Project access denied" },
          },
          {
            type: "tool",
            callId: "research",
            kind: "agent",
            name: "Research",
            label: "Check project permissions",
            state: "completed",
            input: { task: "Check project access" },
            output: {
              summary: "The deployment account has no access to this project.",
            },
          },
          {
            type: "text",
            text: "The deployment account is missing **project access**. Grant it access to the target project, then retry the deployment.",
          },
        ],
        executionAction: (
          <IconButton
            label="View trace"
            variant="ghost"
            size="small"
            onClick={() => setTraceVisible(!traceVisible)}
          >
            <TraceIcon aria-hidden="true" />
          </IconButton>
        ),
      },
    ];
    return (
      <>
        <Playground
          messages={messages}
          turns={[
            {
              turnId: "fixture-work",
              status: "settled",
              outcome: "completed",
              startedAt: "2026-11-30T18:00:00Z",
              endedAt: "2026-11-30T18:00:12Z",
            },
          ]}
          onSend={async () => {}}
        />
        {traceVisible && (
          <Notice>
            Fixture trace selected. The live app opens the recorded execution in
            a trace tab.
          </Notice>
        )}
      </>
    );
  },
};
export const ActivityFlow = {
  render: (args) => <Interactive initialMessages={args.messages} />,
  args: {
    messages: [
      {
        id: "fixture-activity-user",
        role: "user",
        parts: [
          {
            type: "text",
            text: "Check the deployment and tell me what needs to change.",
          },
        ],
      },
      {
        id: "fixture-activity-agent",
        role: "assistant",
        parts: [
          {
            id: "plan",
            type: "reasoning",
            state: "done",
            text: "I’ll read the deployment logs and ask Research to check the project permissions.",
          },
          {
            type: "tool",
            callId: "skill",
            kind: "skill",
            name: "deployment",
            label: "Load deployment skill",
            state: "completed",
            input: {},
            output: "Check project access before changing deployment settings.",
          },
          {
            type: "tool",
            callId: "logs",
            kind: "tool",
            name: "read_logs",
            label: "Read deployment logs",
            state: "completed",
            input: { deployment: "fixture-deploy" },
            output: { message: "Project access denied" },
          },
          {
            type: "tool",
            callId: "delegate",
            kind: "agent",
            name: "Research",
            label: "Ask Research to check project permissions",
            state: "completed",
            input: { task: "Check project access" },
            output: {
              summary: "The deployment account does not have project access.",
            },
          },
          {
            type: "tool",
            callId: "wait",
            kind: "control",
            name: "task_wait",
            label: "Task wait",
            state: "completed",
          },
          {
            id: "explain",
            type: "text",
            text: "The deployment account is missing **project access**. I can read the account settings next, if you approve.",
          },
          {
            type: "tool",
            callId: "settings",
            kind: "tool",
            name: "read_settings",
            label: "Read account settings",
            state: "approval",
            input: { account: "fixture-deploy" },
            interaction: {
              interactionId: "fixture-account-approval",
              status: "open",
              request: {
                kind: "approval",
                title: "Read account settings?",
                prompt:
                  "The agent needs your permission to inspect this account.",
                options: [
                  { id: "approve", label: "Allow" },
                  { id: "deny", label: "Decline" },
                ],
              },
            },
          },
        ],
      },
    ],
    activity: { kind: "waiting-on-interaction" },
    onRespond: async () => {},
    onSend: async () => {},
  },
};
export const MarkdownReply = {
  args: {
    messages: [
      {
        id: "fixture-user-markdown",
        role: "user",
        parts: [
          {
            type: "text",
            text: "What can you do? Keep **this** exactly as I typed it.",
          },
        ],
      },
      {
        id: "fixture-markdown-reply",
        role: "assistant",
        parts: [{ type: "text", text: markdownExample }],
      },
    ],
    onSend: async () => {},
  },
};
export const NaturalChat = {
  render: function Example() {
    const [messages, setMessages] = useState([
      {
        id: "fixture-user",
        role: "user",
        parts: [{ type: "text", text: "What happened in the last run?" }],
      },
      {
        id: "fixture-agent",
        role: "assistant",
        parts: [
          {
            type: "text",
            text: "The agent read the deployment logs and found a permissions error. The deployment account could not access the project.",
          },
        ],
      },
      {
        id: "fixture-follow-up",
        role: "user",
        parts: [
          {
            type: "text",
            text: "Can you explain what needs to change?\nI’d like to understand the next step.",
          },
        ],
      },
      {
        id: "fixture-explanation",
        role: "assistant",
        parts: [
          {
            type: "text",
            text: "Check that the deployment account has access to the target project, then try the deployment again.",
          },
        ],
      },
    ]);
    return (
      <Playground
        messages={messages}
        onSend={async (text) =>
          setMessages((current) => [
            ...current,
            {
              id: `fixture-${current.length}`,
              role: "user",
              parts: typeof text === "string" ? [{ type: "text", text }] : text,
            },
          ])
        }
      />
    );
  },
};
export const Empty = { args: { onSend: async () => {} } };
export const CenteredStart = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <Interactive initialMessages={[]} style={{ height: "100dvh" }} />
  ),
};

export const RootAgentStart = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <Interactive
      initialMessages={[]}
      style={{ height: "100dvh" }}
      welcomeContext={
        <AgentSelector
          appearance="path"
          agents={[{ id: "root" }]}
          value="root"
        />
      }
    />
  ),
};

export const AgentSelection = {
  parameters: { layout: "fullscreen" },
  args: { onOpenSessionTraces: fn() },
  render: function Example({ onOpenSessionTraces }) {
    const [agentId, setAgentId] = useState("support");
    const [messages, setMessages] = useState([]);
    const agents = [
      { id: "support" },
      { id: "research" },
      { id: "customer-support-and-deployment-investigation" },
      {
        id: "international-customer-support-and-production-deployment-investigation-coordinator",
      },
    ];
    return (
      <Playground
        style={{ height: "100dvh" }}
        messages={messages}
        sessionId={messages.length ? "wrun_fixture_support_session" : undefined}
        onOpenSessionTraces={onOpenSessionTraces}
        welcomeContext={
          <AgentSelector
            appearance="path"
            agents={agents}
            value={agentId}
            onValueChange={setAgentId}
          />
        }
        conversationHeader={
          <AgentSelector
            appearance="path"
            agents={agents}
            value={agentId}
            readOnly
          />
        }
        onSend={async (content) =>
          setMessages((current) => [
            ...current,
            {
              id: `fixture-${current.length}`,
              role: "user",
              parts:
                typeof content === "string"
                  ? [{ type: "text", text: content }]
                  : content,
            },
          ])
        }
      />
    );
  },
};
export const FailedWork = {
  args: {
    messages: [
      {
        id: "fixture-failed-message",
        role: "assistant",
        metadata: { turnId: "fixture-failed-turn", status: "complete" },
        parts: [
          {
            type: "tool",
            callId: "logs",
            kind: "tool",
            name: "read_logs",
            label: "Read deployment logs",
            state: "failed",
            input: { deployment: "fixture-deploy" },
            error: { name: "Error", message: "Project access denied" },
          },
          {
            type: "text",
            text: "I couldn’t read the deployment logs because this account lacks project access.",
          },
        ],
      },
    ],
    turns: [
      {
        turnId: "fixture-failed-turn",
        status: "settled",
        outcome: "failed",
        startedAt: "2026-11-30T18:00:00Z",
        endedAt: "2026-11-30T18:00:12Z",
      },
    ],
    onSend: async () => {},
  },
};
export const Thinking = {
  args: {
    messages: fixtureMessages.slice(0, 1),
    status: "busy",
    activity: { kind: "thinking" },
    canCancel: true,
    onCancel: async () => {},
  },
};
export const Streaming = {
  args: {
    messages: fixtureMessages.map((message) => ({
      ...message,
      parts: message.parts.filter((part) => part.type !== "tool"),
    })),
    status: "busy",
    activity: { kind: "thinking" },
  },
};
export const Reconnecting = {
  args: { messages: fixtureMessages, status: "resuming" },
};

export const RestoringConversation = {
  args: { sessionStarted: true, status: "resuming" },
};
export const Error = {
  args: {
    messages: fixtureMessages.slice(0, 1),
    error: "The connection was interrupted.",
    onResume: async () => {},
  },
};
export const UnknownPart = {
  args: {
    messages: [
      {
        id: "future",
        role: "assistant",
        parts: [{ type: "future-part", value: "Preserved for inspection" }],
      },
    ],
  },
};
export const ChildAgent = {
  args: {
    messages: [
      {
        id: "fixture-user",
        role: "user",
        parts: [{ type: "text", text: "Check the deployment logs." }],
      },
      {
        id: "fixture-parent",
        role: "assistant",
        parts: [
          {
            type: "tool",
            callId: "fixture-delegation",
            stepIndex: 0,
            kind: "agent",
            name: "Research",
            label: "Check deployment logs",
            state: "completed",
            input: { task: "Inspect the failed deployment" },
            output: { summary: "The deployment account needs project access." },
          },
          {
            type: "text",
            text: "The deployment account needs access to the target project. Check its permissions, then try again.",
          },
        ],
      },
    ],
  },
};
export const ChildAgentMarkdown = {
  args: {
    ...ChildAgent.args,
    messages: ChildAgent.args.messages.map((message) => ({
      ...message,
      parts: message.parts.map((part) =>
        part.kind === "agent"
          ? {
              ...part,
              output:
                "- **Finding:** The deployment account is missing project access.\n- **Next steps:**\n  - Open the project’s settings.\n  - Add the deployment account.\n  - Retry the deployment with `npm run deploy`.\n\nNo files were changed.",
            }
          : part,
      ),
    })),
  },
};

const pendingApproval = {
  id: "approval",
  role: "assistant",
  parts: [{ ...fixtureInteraction, type: "interaction" }],
};
export const ResponseFailure = {
  args: {
    messages: [pendingApproval],
    onSend: async () => {},
    onRespond: async () => {
      throw new globalThis.Error("Connection lost. Try again.");
    },
  },
};
export const ReconnectingApproval = {
  args: {
    messages: [pendingApproval],
    status: "resuming",
    activity: { kind: "waiting-on-interaction" },
  },
};
export const FailedDelivery = {
  args: {
    messages: [
      {
        id: "unsent",
        role: "user",
        metadata: { status: "failed" },
        parts: [{ type: "text", text: "Check the deployment logs." }],
      },
    ],
    onSend: async () => {},
  },
};
