import { workspaceReducer } from "./workspaceState";

export const workspaceStorageKey = "eve-lens.workspace.v1";
export const restoreTabLimit = 24;
export const restoreByteLimit = 32 * 1024;
const encoder = new TextEncoder();
const bytes = (value) => encoder.encode(value).byteLength;
const bounded = (value, limit) =>
  typeof value === "string" && value.length <= limit ? value : undefined;
const identifier = (value) => bounded(value, 160) || undefined;
const queryValue = (value) => bounded(value, 1024) ?? "";
const routeKeys = ["view", "agent", "session", "trace", "span", "scope", "q"];

export function hasSavedChatAddress(browser) {
  if (!browser) return false;
  const { searchParams } = new URL(browser.location.href);
  return (
    searchParams.get("view") === "chat" &&
    !!identifier(searchParams.get("session"))
  );
}

export function readWorkspaceRoute(url, agentIds) {
  const { searchParams: params } = new URL(url);
  const agent = identifier(params.get("agent"));
  if (params.has("agent") && agentIds && !agentIds.has(agent)) return;
  const view = params.get("view");
  const session = identifier(params.get("session"));
  const trace = identifier(params.get("trace"));
  if (view === "chat") {
    const owner =
      agent ??
      (agentIds?.size === 1 ? agentIds.values().next().value : undefined);
    if (session && !owner) return;
    return { view, agent: owner, session };
  }
  if (view === "traces")
    return {
      view,
      agent: session ? undefined : agent,
      session,
      q: params.has("q")
        ? queryValue(params.get("q"))
        : session
          ? `session:${JSON.stringify(session)}`
          : "",
    };
  if (view === "trace" && agent && trace)
    return {
      view,
      agent,
      trace,
      span: identifier(params.get("span")),
      scope: identifier(params.get("scope")),
    };
}

export function readLinkedTrace(browser) {
  if (!browser) return;
  const route = readWorkspaceRoute(browser.location.href);
  if (route?.view === "trace" && /^[a-f0-9]{32}$/.test(route.trace))
    return route;
}

function tabRoute(tab) {
  switch (tab?.kind) {
    case "traces":
      return {
        view: "traces",
        agent: tab.sessionId ? undefined : identifier(tab.traceAgentId),
        session: identifier(tab.sessionId),
        q: queryValue(tab.initialQuery),
      };
    case "playground":
      return {
        view: "chat",
        agent: identifier(tab.chatAgentId),
        session: identifier(tab.sessionId),
      };
    case "trace":
      return {
        view: "trace",
        agent: tab.trace.agentId,
        trace: tab.trace.traceId,
        span: identifier(tab.selectedSpanId),
        scope: identifier(tab.initialActivationId),
      };
    default:
      return undefined;
  }
}

function restoreRoute(state, route, defaultAgent) {
  if (!route) return state;
  const matches = (tab) => {
    const saved = tabRoute(tab);
    return saved && routeKeys.every((key) => saved[key] === route[key]);
  };
  const active = state.tabs.find((tab) => tab.id === state.activeTabId);
  if (matches(active)) return state;
  const match = state.tabs.find(matches);
  if (match) return workspaceReducer(state, { type: "activate", id: match.id });

  const home =
    state.tabs.length === 1 && active?.kind === "home" ? active : undefined;
  const id = home?.id ?? `tab-${globalThis.crypto.randomUUID()}`;
  if (route.view === "trace") {
    const existing = state.tabs.find(
      (tab) =>
        tab.kind === "trace" &&
        tab.trace.agentId === route.agent &&
        tab.trace.traceId === route.trace,
    );
    if (existing) {
      const updated = workspaceReducer(state, {
        type: "update-tab",
        id: existing.id,
        kind: "trace",
        patch: { selectedSpanId: route.span, initialActivationId: route.scope },
      });
      return workspaceReducer(updated, { type: "activate", id: existing.id });
    }
    return workspaceReducer(home ? { ...state, tabs: [] } : state, {
      type: "open-trace",
      id,
      trace: {
        agentId: route.agent,
        traceId: route.trace,
        label: "Recorded execution",
      },
      selectedSpanId: route.span,
      initialActivationId: route.scope,
    });
  }
  const withHome = home
    ? state
    : workspaceReducer(state, { type: "open", kind: "home", id });
  return workspaceReducer(withHome, {
    type: "choose-view",
    id,
    kind: route.view === "chat" ? "playground" : "traces",
    chatAgentId: route.agent ?? defaultAgent,
    traceAgentId: route.view === "traces" ? route.agent : undefined,
    sessionId: route.session,
    initialQuery: route.q,
  });
}

function tabMetadata(tab, agentIds) {
  const id = identifier(tab?.id);
  const label =
    typeof tab?.label === "string" ? tab.label.slice(0, 200) : undefined;
  if (!id || label === undefined) return;
  const base = { id, label, kind: tab.kind };
  if (tab.kind === "home") return base;
  if (tab.kind === "traces")
    return {
      ...base,
      initialQuery: queryValue(tab.initialQuery),
      traceAgentId: agentIds.has(tab.traceAgentId)
        ? tab.traceAgentId
        : undefined,
      sessionId: identifier(tab.sessionId),
    };
  if (
    tab.kind === "playground" &&
    (!tab.chatAgentId || agentIds.has(tab.chatAgentId))
  )
    return {
      ...base,
      chatAgentId: identifier(tab.chatAgentId),
      sessionId: identifier(tab.sessionId),
    };
  if (
    tab.kind === "trace" &&
    agentIds.has(tab.trace?.agentId) &&
    identifier(tab.trace.traceId)
  )
    return {
      ...base,
      trace: { traceId: tab.trace.traceId, agentId: tab.trace.agentId, label },
      selectedSpanId: identifier(tab.selectedSpanId),
      initialActivationId: identifier(tab.initialActivationId),
    };
}

function readSnapshot(browser, scope, agentIds) {
  try {
    const raw = browser.sessionStorage.getItem(workspaceStorageKey);
    if (!raw || raw.length > restoreByteLimit || bytes(raw) > restoreByteLimit)
      return;
    const saved = JSON.parse(raw);
    if (saved.scope !== scope) return;
    const workspace = Array.isArray(saved.spaces)
      ? saved.spaces.find((space) => space?.agentId === "")
      : saved;
    if (!Array.isArray(workspace?.tabs)) return;
    const ids = new Set();
    const tabs = [];
    for (const item of workspace.tabs) {
      const tab = tabMetadata(item, agentIds);
      if (!tab || ids.has(tab.id)) continue;
      ids.add(tab.id);
      tabs.push({ ...tab, deferred: true });
      if (tabs.length === restoreTabLimit) break;
    }
    if (!tabs.length) return;
    return {
      tabs,
      activeTabId: ids.has(workspace.activeTabId)
        ? workspace.activeTabId
        : tabs[0].id,
      nextTrace: restoreCounter(workspace.nextTrace),
      nextPlayground: restoreCounter(workspace.nextPlayground),
      retainedTraceTabs: [],
    };
  } catch {
    return undefined;
  }
}

function restoreCounter(value) {
  return Number.isSafeInteger(value) &&
    value > 0 &&
    value < Number.MAX_SAFE_INTEGER - 1
    ? value
    : 1;
}

export function initialWorkspaceNavigation({
  browser,
  scope,
  agents,
  fallback,
  linkedTrace,
}) {
  const agentIds = new Set(agents.map((agent) => agent.id));
  const saved = scope ? readSnapshot(browser, scope, agentIds) : undefined;
  const route =
    linkedTrace && (!browser || agentIds.has(linkedTrace.agent))
      ? linkedTrace
      : browser && readWorkspaceRoute(browser.location.href, agentIds);
  return restoreRoute(saved ?? fallback, route, agents[0]?.id);
}

export function syncWorkspaceNavigation({ browser, scope, workspace, agents }) {
  const { activeTabId, nextTrace, nextPlayground, tabs } = workspace;
  const activeIndex = tabs.findIndex((tab) => tab.id === activeTabId);
  const route = tabRoute(tabs[activeIndex]);
  const url = new URL(browser.location.href);
  for (const key of routeKeys) url.searchParams.delete(key);
  for (const [key, value] of Object.entries(route ?? {})) {
    if (value || (key === "q" && route.session))
      url.searchParams.set(key, value);
  }
  if (url.href !== browser.location.href)
    browser.history.replaceState(browser.history.state, "", url);

  if (!scope) return;
  const agentIds = new Set(agents.map((agent) => agent.id));
  const start = Math.max(
    0,
    Math.min(activeIndex, tabs.length - restoreTabLimit),
  );
  const savedTabs = tabs
    .slice(start, start + restoreTabLimit)
    .map((tab) => tabMetadata(tab, agentIds))
    .filter(Boolean);
  const snapshot = {
    scope,
    activeTabId,
    nextTrace,
    nextPlayground,
    tabs: savedTabs,
  };
  let encoded = JSON.stringify(snapshot);
  while (bytes(encoded) > restoreByteLimit) {
    const index = savedTabs.findLastIndex((tab) => tab.id !== activeTabId);
    if (index < 0) return;
    savedTabs.splice(index, 1);
    encoded = JSON.stringify(snapshot);
  }
  try {
    browser.sessionStorage.setItem(workspaceStorageKey, encoded);
  } catch {
    return;
  }
}
