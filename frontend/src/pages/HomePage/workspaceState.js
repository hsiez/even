const launcher = (id) => ({ id, kind: "home", label: "+ New Tab" });
const traceLabel = (number) => (number === 1 ? "Traces" : `Traces ${number}`);

const createSpace = (agentId, initialQuery = "", initialHome = false) => ({
  agentId,
  activeTabId: initialHome ? "launcher" : "traces",
  nextTrace: initialHome ? 1 : 2,
  nextPlayground: 1,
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
});

export function createWorkspace(agentId, initialQuery, initialHome = false) {
  return {
    agentId,
    initialHome,
    spaces: [createSpace(agentId, initialQuery, initialHome)],
  };
}

export function workspaceReducer(state, action) {
  if (action.type === "visit")
    return {
      ...state,
      agentId: action.agentId,
      spaces: state.spaces.some((space) => space.agentId === action.agentId)
        ? state.spaces
        : [
            ...state.spaces,
            createSpace(action.agentId, undefined, state.initialHome),
          ],
    };
  return {
    ...state,
    spaces: state.spaces.map((space) => {
      if (space.agentId !== (action.agentId ?? state.agentId)) return space;
      if (action.type === "activate")
        return space.tabs.some((tab) => tab.id === action.id)
          ? { ...space, activeTabId: action.id }
          : space;
      if (action.type === "update-tab") {
        const tab = space.tabs.find((item) => item.id === action.id);
        if (
          !tab ||
          tab.kind !== action.kind ||
          Object.keys(action.patch).every(
            (key) => tab[key] === action.patch[key],
          )
        )
          return space;
        return {
          ...space,
          tabs: space.tabs.map((item) =>
            item === tab ? { ...tab, ...action.patch } : item,
          ),
        };
      }
      if (action.type === "open-trace") {
        const existing = space.tabs.find(
          (tab) =>
            tab.kind === "trace" &&
            tab.trace.traceId === action.trace.traceId &&
            tab.trace.agentId === action.trace.agentId,
        );
        return {
          ...space,
          activeTabId: existing?.id ?? action.id,
          tabs: existing
            ? space.tabs
            : [
                ...space.tabs,
                {
                  id: action.id,
                  kind: "trace",
                  label: action.trace.label ?? action.trace.traceId,
                  trace: action.trace,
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
          !space.tabs.some((tab) => tab.id === action.id && tab.kind === "home")
        )
          return space;
        const isTrace = action.kind === "traces";
        return {
          ...space,
          activeTabId: action.id,
          nextTrace: space.nextTrace + Number(isTrace),
          nextPlayground: space.nextPlayground + Number(!isTrace),
          tabs: space.tabs.map((tab) =>
            tab.id === action.id
              ? {
                  ...tab,
                  kind: action.kind,
                  label: isTrace
                    ? traceLabel(space.nextTrace)
                    : `Playground ${space.nextPlayground}`,
                  chatAgentId: isTrace ? undefined : action.chatAgentId,
                  initialQuery: action.initialQuery ?? tab.initialQuery,
                  sessionId: action.sessionId,
                }
              : tab,
          ),
        };
      }
      if (action.type === "open") {
        if (!["home", "traces", "playground"].includes(action.kind))
          return space;
        const isTrace = action.kind === "traces";
        const isChat = action.kind === "playground";
        const isHome = action.kind === "home";
        return {
          ...space,
          activeTabId: action.id,
          nextTrace: space.nextTrace + Number(isTrace),
          nextPlayground: space.nextPlayground + Number(isChat),
          tabs: [
            ...space.tabs,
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
                  ? traceLabel(space.nextTrace)
                  : `Playground ${space.nextPlayground}`,
            },
          ],
        };
      }
      if (action.type === "close") {
        const index = space.tabs.findIndex((tab) => tab.id === action.id);
        if (index < 0 || space.tabs[index].pinned) return space;
        if (space.tabs.length === 1)
          return { ...space, tabs: [launcher(action.id)] };
        return {
          ...space,
          tabs: space.tabs.filter((tab) => tab.id !== action.id),
          activeTabId:
            space.activeTabId === action.id
              ? (space.tabs[index + 1] ?? space.tabs[index - 1]).id
              : space.activeTabId,
        };
      }
      return space;
    }),
  };
}
