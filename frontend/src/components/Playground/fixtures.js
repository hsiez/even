export const fixtureInteraction = {
  interactionId: "fixture-approval",
  turnId: "fixture-turn",
  stepIndex: 0,
  status: "open",
  request: {
    kind: "approval",
    title: "Read deployment logs?",
    prompt: "The agent wants to read the deployment logs.",
    display: "confirmation",
    options: [
      { id: "approve", label: "Allow" },
      { id: "deny", label: "Decline" },
    ],
  },
};

export const fixtureMessages = [
  {
    id: "fixture-user",
    role: "user",
    parts: [{ type: "text", text: "Why did the deployment fail?" }],
  },
  {
    id: "fixture-assistant",
    role: "assistant",
    metadata: { status: "streaming" },
    parts: [
      {
        id: "fixture-reasoning",
        type: "reasoning",
        text: "I’ll inspect the recorded deployment output.",
        state: "done",
      },
      {
        type: "tool",
        callId: "fixture-call",
        stepIndex: 0,
        kind: "tool",
        name: "read_logs",
        label: "Read deployment logs",
        state: "approval",
        input: { deployment: "fixture-deploy" },
        interaction: fixtureInteraction,
      },
      {
        id: "fixture-text",
        type: "text",
        text: "I found the deployment. I need your approval to inspect its logs.",
        state: "streaming",
      },
    ],
  },
];
