const phases = {
  workflow: [
    ["ready", "Ready to send"],
    ["reasoning", "Reasoning starts"],
    ["reasoning-more", "Reasoning text grows"],
    ["preparing", "Tool arguments stream"],
    ["requested", "Tool requested"],
    ["parallel", "Two tools run together"],
    ["partial", "One tool finishes"],
    ["skill", "A skill loads"],
    ["delegation", "A subagent works"],
    ["approval", "Approval needed"],
    ["answer", "Response received"],
    ["applying", "Approved tool runs"],
    ["reply", "Response streams"],
    ["complete", "Turn completes"],
  ],
  parallel: [
    ["ready", "Ready to send"],
    ["reasoning", "Reasoning starts"],
    ["parallel", "Two tools run together"],
    ["partial", "One tool finishes"],
    ["reply", "Response streams"],
    ["complete", "Turn completes"],
  ],
  failure: [
    ["ready", "Ready to send"],
    ["reasoning", "Reasoning starts"],
    ["shell", "Shell command runs"],
    ["tool-error", "Tool reports an error"],
    ["failed", "Turn fails"],
  ],
};

export const simulationScenarios = [
  { value: "workflow", label: "Tools, subagent and approval" },
  { value: "parallel", label: "Parallel tools" },
  { value: "failure", label: "Tool failure" },
];

export function createSimulation(scenario = "workflow", run = 0) {
  return {
    scenario: phases[scenario] ? scenario : "workflow",
    run,
    generation: run,
    history: { messages: [], turns: [] },
    cursor: 0,
    answer: null,
    cancelled: false,
    declined: false,
    input: [
      {
        type: "text",
        text: "Inspect the deployment and explain whether it is safe to retry.",
      },
    ],
  };
}

export function simulationReducer(state, action) {
  const checkpoints = phases[state.scenario];
  const phase = checkpoints[state.cursor][0];
  if (action.type === "scenario")
    return phases[action.value]
      ? createSimulation(action.value, state.run + 1)
      : state;
  if (action.type === "reset")
    return createSimulation(state.scenario, state.run + 1);
  if (action.type === "send") {
    if (
      state.cursor > 0 &&
      !["complete", "failed"].includes(phase) &&
      !state.cancelled &&
      !state.declined
    )
      return state;
    const previous = simulationSnapshot(state);
    return {
      ...createSimulation(state.scenario, state.run + 1),
      generation: state.generation,
      history: {
        messages: previous.messages,
        turns: previous.turns,
      },
      cursor: 1,
      input:
        typeof action.content === "string"
          ? [{ type: "text", text: action.content }]
          : action.content.map((part) =>
              part.type === "file"
                ? {
                    type: "file",
                    filename: part.filename,
                    mediaType: part.mediaType,
                  }
                : part,
            ),
    };
  }
  if (action.type === "cancel")
    return state.cursor > 0 &&
      !["complete", "failed"].includes(phase) &&
      !state.cancelled &&
      !state.declined
      ? { ...state, cancelled: true }
      : state;
  if (action.type === "answer") {
    const answer = action.answers?.[0];
    if (
      phase !== "approval" ||
      state.cancelled ||
      answer?.interactionId !== `simulation-${state.run}-approval` ||
      !["approve", "deny"].includes(answer.optionId)
    )
      return state;
    return { ...state, answer: answer.optionId, cursor: state.cursor + 1 };
  }
  if (action.type === "previous") {
    if (state.cancelled || state.declined)
      return { ...state, cancelled: false, declined: false };
    const cursor = Math.max(0, state.cursor - 1);
    return {
      ...state,
      cursor,
      answer: checkpoints[cursor][0] === "approval" ? null : state.answer,
    };
  }
  if (action.type === "seek") {
    const cursor = checkpoints.findIndex(([id]) => id === action.value);
    if (cursor < 0) return state;
    const approval = checkpoints.findIndex(([id]) => id === "approval");
    return {
      ...state,
      cursor,
      cancelled: false,
      declined: false,
      answer: approval >= 0 && cursor > approval ? "approve" : null,
    };
  }
  if (
    action.type === "next" &&
    !state.cancelled &&
    !state.declined &&
    !["approval", "complete", "failed"].includes(phase)
  ) {
    if (phase === "answer" && state.answer === "deny")
      return { ...state, declined: true };
    return {
      ...state,
      cursor: Math.min(checkpoints.length - 1, state.cursor + 1),
    };
  }
  return state;
}

export function simulationSnapshot(state) {
  const checkpoints = phases[state.scenario];
  const [phase, phaseLabel] = checkpoints[state.cursor];
  const prefix = `simulation-${state.run}`;
  const turnId = `${prefix}-turn`;
  const terminal =
    state.cancelled || state.declined || ["complete", "failed"].includes(phase);
  const interaction = {
    type: "interaction",
    interactionId: `${prefix}-approval`,
    turnId,
    stepIndex: 2,
    status:
      ["applying", "reply", "complete"].includes(phase) ||
      state.declined ||
      state.cancelled
        ? "settled"
        : "open",
    ...(state.answer ? { answer: { optionId: state.answer } } : {}),
    ...(["applying", "reply", "complete"].includes(phase)
      ? { outcome: "accepted" }
      : state.declined
        ? { outcome: "declined" }
        : state.cancelled
          ? { outcome: "cancelled" }
          : {}),
    request: {
      kind: "approval",
      title: "Retry the deployment?",
      prompt:
        "The checks passed. Allow the agent to retry this fixture deployment?",
      display: "confirmation",
      options: [
        { id: "approve", label: "Allow" },
        { id: "deny", label: "Decline" },
      ],
    },
  };
  const reasoning = (id, text, streaming = false, stepIndex = 0) => ({
    id: `${prefix}-${id}`,
    type: "reasoning",
    state: streaming ? "streaming" : "done",
    stepIndex,
    text,
  });
  const call = (
    id,
    kind,
    name,
    label,
    callState,
    input,
    output,
    stepIndex = 1,
  ) => ({
    type: "tool",
    callId: `${prefix}-${id}`,
    kind,
    name,
    label,
    state: callState,
    stepIndex,
    input,
    ...(output !== undefined ? { output } : {}),
  });
  const read = (callState) =>
    call(
      "read",
      "tool",
      "read_file",
      "Read deployment logs",
      callState,
      { filePath: "/workspace/deployment.log" },
      callState === "completed"
        ? {
            content: "Project access is missing.",
            path: "/workspace/deployment.log",
            truncated: false,
          }
        : undefined,
    );
  const search = (callState) =>
    call(
      "search",
      "tool",
      "web_search",
      "Search deployment guidance",
      callState,
      { query: "deployment project permissions" },
      callState === "completed"
        ? {
            matches: [
              "Check project membership",
              "Verify deployment credentials",
            ],
          }
        : undefined,
    );
  const skill = (callState) =>
    call(
      "skill",
      "skill",
      "deployment",
      "Load deployment skill",
      callState,
      {},
      callState === "completed"
        ? "Check project access before retrying."
        : undefined,
    );
  const delegate = (callState) =>
    call(
      "agent",
      "agent",
      "Research",
      "Check project permissions",
      callState,
      {
        message:
          "Inspect project access. Report the missing permission without changing files.",
      },
      callState === "completed"
        ? "The account needs **project access**.\n\n- Add it to the project.\n- Retry after approval."
        : undefined,
    );
  const retry = (callState) => ({
    ...call(
      "retry",
      "tool",
      "retry_deployment",
      "Retry deployment",
      callState,
      { deployment: "fixture-deploy" },
      callState === "completed" ? { status: "queued" } : undefined,
      2,
    ),
    interaction,
  });
  let parts = [];
  if (state.cursor > 0) {
    const planning = ["reasoning", "reasoning-more"].includes(phase);
    parts = [
      reasoning(
        "plan",
        phase === "reasoning"
          ? "I’ll inspect the deployment logs."
          : "I’ll inspect the deployment logs, compare the guidance, and verify project permissions before retrying.",
        planning,
      ),
    ];
    if (phase === "preparing")
      parts.push({
        type: "tool",
        callId: `${prefix}-read`,
        kind: "tool",
        name: "read_file",
        label: "Read deployment logs",
        state: "streaming",
        stepIndex: 1,
        inputText: '{"filePath":"/workspace/deploy',
      });
    if (phase === "requested") parts.push(read("requested"));
    if (
      [
        "parallel",
        "partial",
        "skill",
        "delegation",
        "approval",
        "answer",
        "applying",
        "reply",
        "complete",
      ].includes(phase)
    ) {
      parts.push(
        read(phase === "parallel" ? "running" : "completed"),
        search(
          ["parallel", "partial"].includes(phase) ? "running" : "completed",
        ),
      );
    }
    if (
      state.scenario === "workflow" &&
      [
        "skill",
        "delegation",
        "approval",
        "answer",
        "applying",
        "reply",
        "complete",
      ].includes(phase)
    )
      parts.push(skill(phase === "skill" ? "running" : "completed"));
    if (
      state.scenario === "workflow" &&
      [
        "delegation",
        "approval",
        "answer",
        "applying",
        "reply",
        "complete",
      ].includes(phase)
    ) {
      parts.push(delegate(phase === "delegation" ? "running" : "completed"));
      if (phase === "delegation")
        parts.push(
          call("wait", "control", "task_wait", "Task wait", "running", {}),
        );
    }
    if (
      state.scenario === "workflow" &&
      ["approval", "answer", "applying", "reply", "complete"].includes(phase)
    )
      parts.push(
        retry(
          phase === "applying"
            ? "running"
            : ["reply", "complete"].includes(phase)
              ? "completed"
              : "approval",
        ),
      );
    if (["shell", "tool-error", "failed"].includes(phase))
      parts.push({
        ...call(
          "shell",
          "tool",
          "bash",
          "Run deployment checks",
          phase === "shell" ? "running" : "failed",
          { command: "npm run check:deployment" },
        ),
        ...(phase !== "shell"
          ? {
              error: {
                code: "COMMAND_FAILED",
                name: "Error",
                message: "Deployment credentials are missing.",
                hint: "Configure the credentials before retrying.",
              },
            }
          : {}),
      });
    if (["reply", "complete"].includes(phase))
      parts.push({
        type: "text",
        id: `${prefix}-reply`,
        stepIndex: 3,
        state: phase === "reply" ? "streaming" : "done",
        text:
          phase === "reply"
            ? "The deployment account needs **project access**.\n\n"
            : "The deployment account needs **project access**. Add it to the project, then retry the deployment.\n\n- Logs inspected\n- Guidance checked\n- Permissions verified",
      });
    if (phase === "failed")
      parts.push({
        type: "text",
        id: `${prefix}-reply`,
        state: "done",
        text: "I couldn’t finish the checks because the deployment credentials are missing.",
      });
  }
  if (state.cancelled || state.declined) {
    parts = parts.map((part) =>
      ["reasoning", "text"].includes(part.type)
        ? { ...part, state: "done" }
        : part.type === "tool" &&
            [
              "streaming",
              "requested",
              "running",
              "approval",
              "blocked",
            ].includes(part.state)
          ? {
              ...Object.fromEntries(
                Object.entries(part).filter(([key]) => key !== "inputText"),
              ),
              state: state.declined ? "rejected" : "cancelled",
              ...(part.interaction ? { interaction } : {}),
            }
          : part,
    );
    parts.push({
      type: "text",
      id: `${prefix}-ending`,
      state: "done",
      text: state.declined
        ? "I won’t retry the deployment. No changes were made."
        : "Stopped. You can send another message when you’re ready.",
    });
  }
  const active = parts.filter(
    (part) =>
      part.type === "tool" &&
      part.kind !== "control" &&
      ["running", "streaming"].includes(part.state),
  );
  const waiting = phase === "approval" && !terminal;
  const started = state.cursor > 0;
  return {
    phase: state.cancelled ? "cancelled" : state.declined ? "declined" : phase,
    label: state.cancelled
      ? "Turn cancelled"
      : state.declined
        ? "Approval declined"
        : phaseLabel,
    checkpoints: checkpoints.map(([value, label]) => ({ value, label })),
    checkpoint: phase,
    canAdvance: !terminal && !waiting,
    canGoBack: state.cursor > 0,
    activeTitles: [
      ...parts
        .filter(
          (part) => part.type === "reasoning" && part.state === "streaming",
        )
        .map(() => "Reasoning"),
      ...active.map((part) => part.label),
    ],
    messages: [
      ...state.history.messages,
      ...(started
        ? [
            { id: `${prefix}-user`, role: "user", parts: state.input },
            {
              id: `${prefix}-assistant`,
              role: "assistant",
              metadata: { turnId, status: terminal ? "complete" : "streaming" },
              parts,
            },
          ]
        : []),
    ],
    turns: [
      ...state.history.turns,
      ...(started
        ? [
            {
              turnId,
              status: terminal ? "settled" : "running",
              startedAt: "2026-11-30T18:00:00Z",
              ...(terminal
                ? {
                    endedAt: "2026-11-30T18:00:24Z",
                    outcome: state.cancelled
                      ? "cancelled"
                      : phase === "failed"
                        ? "failed"
                        : "completed",
                  }
                : {}),
            },
          ]
        : []),
    ],
    activity:
      !started || terminal
        ? { kind: "idle" }
        : waiting
          ? { kind: "waiting-on-interaction", interactions: [interaction] }
          : phase === "delegation"
            ? {
                kind: "waiting-on-tasks",
                tasks: [
                  {
                    taskId: `${prefix}-research-task`,
                    callId: `${prefix}-agent`,
                    name: "Research",
                    kind: "agent",
                    status: "running",
                  },
                ],
              }
            : phase === "answer"
              ? { kind: "waiting-on-tasks", tasks: [] }
              : active.length
                ? { kind: "calling", names: active.map((part) => part.name) }
                : { kind: "thinking" },
    canCancel: started && !terminal,
    status: started && !terminal && !waiting ? "busy" : "idle",
  };
}
