const retainedTraceLimit = 3;

const launcher = (id) => ({ id, kind: "home", label: "+ New Tab" });
const traceLabel = (number) => (number === 1 ? "Traces" : `Traces ${number}`);

export function createWorkspace(initialQuery = "", initialHome = false) {
  return {
    activeTabId: initialHome ? "launcher" : "traces",
    nextTrace: initialHome ? 1 : 2,
    nextPlayground: 1,
    retainedTraceTabs: [],
    tabs: initialHome
      ? [{ ...launcher("launcher"), initialQuery, preloadTrace: true }]
      : [
          {
            id: "traces",
            kind: "traces",
            label: "Traces",
            pinned: true,
            initialQuery,
          },
        ],
  };
}

export function retainActiveTraceTab(state) {
  const active = state.tabs.find((tab) => tab.id === state.activeTabId);
  const open = (state.retainedTraceTabs ?? []).filter((id) =>
    state.tabs.some((tab) => tab.id === id && tab.kind === "trace"),
  );
  const ordered =
    active?.kind === "trace"
      ? [active.id, ...open.filter((id) => id !== active.id)]
      : open;
  const retainedTraceTabs = ordered.slice(0, retainedTraceLimit);
  const evicted = ordered.slice(retainedTraceLimit);
  return {
    ...state,
    retainedTraceTabs,
    tabs: evicted.length
      ? state.tabs.map((tab) =>
          tab.record && evicted.includes(tab.id)
            ? { ...tab, record: undefined }
            : tab,
        )
      : state.tabs,
  };
}

export function workspaceReducer(state, action) {
  const next = reduceWorkspace(state, action);
  return next === state || action.type === "update-tab"
    ? next
    : retainActiveTraceTab(next);
}

function reduceWorkspace(state, action) {
  if (action.type === "activate")
    return state.tabs.some((tab) => tab.id === action.id)
      ? { ...state, activeTabId: action.id }
      : state;
  if (action.type === "update-tab") {
    const tab = state.tabs.find((item) => item.id === action.id);
    if (
      !tab ||
      tab.kind !== action.kind ||
      Object.keys(action.patch).every((key) => tab[key] === action.patch[key])
    )
      return state;
    return {
      ...state,
      tabs: state.tabs.map((item) =>
        item === tab ? { ...tab, ...action.patch } : item,
      ),
    };
  }
  if (action.type === "open-trace") {
    const existing = state.tabs.find(
      (tab) =>
        tab.kind === "trace" &&
        tab.trace.traceId === action.trace.traceId &&
        tab.trace.agentId === action.trace.agentId,
    );
    const { spans, ...summary } = action.trace;
    return {
      ...state,
      activeTabId: existing?.id ?? action.id,
      tabs: existing
        ? state.tabs.map((tab) =>
            tab === existing && action.record && !tab.record
              ? { ...tab, record: action.record }
              : tab,
          )
        : [
            ...state.tabs,
            {
              id: action.id,
              kind: "trace",
              label: action.trace.label ?? action.trace.traceId,
              trace: summary,
              selectedSpanId: action.selectedSpanId,
              initialActivationId: action.initialActivationId,
              record: action.record,
            },
          ],
    };
  }
  if (action.type === "choose-view") {
    if (
      !["traces", "playground"].includes(action.kind) ||
      !state.tabs.some((tab) => tab.id === action.id && tab.kind === "home")
    )
      return state;
    const isTrace = action.kind === "traces";
    return {
      ...state,
      activeTabId: action.id,
      nextTrace: state.nextTrace + Number(isTrace),
      nextPlayground: state.nextPlayground + Number(!isTrace),
      tabs: state.tabs.map((tab) =>
        tab.id === action.id
          ? {
              ...tab,
              kind: action.kind,
              label: isTrace
                ? traceLabel(state.nextTrace)
                : `Playground ${state.nextPlayground}`,
              chatAgentId: isTrace ? undefined : action.chatAgentId,
              traceAgentId: isTrace ? action.traceAgentId : undefined,
              initialQuery: action.initialQuery ?? tab.initialQuery,
              sessionId: action.sessionId,
            }
          : tab,
      ),
    };
  }
  if (action.type === "open") {
    if (!["home", "traces", "playground"].includes(action.kind)) return state;
    const isTrace = action.kind === "traces";
    const isChat = action.kind === "playground";
    const isHome = action.kind === "home";
    return {
      ...state,
      activeTabId: action.id,
      nextTrace: state.nextTrace + Number(isTrace),
      nextPlayground: state.nextPlayground + Number(isChat),
      tabs: [
        ...state.tabs,
        {
          id: action.id,
          kind: action.kind,
          ...(isTrace && action.sessionId
            ? {
                sessionId: action.sessionId,
                initialQuery: `session:${JSON.stringify(action.sessionId)}`,
              }
            : {}),
          label: isHome
            ? "+ New Tab"
            : isTrace
              ? traceLabel(state.nextTrace)
              : `Playground ${state.nextPlayground}`,
        },
      ],
    };
  }
  if (action.type === "close") {
    const index = state.tabs.findIndex((tab) => tab.id === action.id);
    if (index < 0 || state.tabs[index].pinned) return state;
    if (state.tabs.length === 1)
      return { ...state, tabs: [launcher(action.id)] };
    return {
      ...state,
      tabs: state.tabs.filter((tab) => tab.id !== action.id),
      activeTabId:
        state.activeTabId === action.id
          ? (state.tabs[index + 1] ?? state.tabs[index - 1]).id
          : state.activeTabId,
    };
  }
  return state;
}
