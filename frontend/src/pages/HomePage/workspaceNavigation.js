import { workspaceReducer } from "./workspaceState";

export const workspaceStorageKey = "even.workspace.v1";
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

function tabRoute(tab, agentId) {
  switch (tab?.kind) {
    case "traces":
      return {
        view: "traces",
        agent: tab.sessionId ? undefined : agentId || undefined,
        session: identifier(tab.sessionId),
        q: queryValue(tab.initialQuery),
      };
    case "playground":
      return {
        view: "chat",
        agent: (tab.chatAgentId ?? agentId) || undefined,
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

function restoreRoute(state, route, defaultAgent, allowAllAgents) {
  if (!route) return state;
  const matches = (tab, agentId) => {
    const saved = tabRoute(tab, agentId);
    return saved && routeKeys.every((key) => saved[key] === route[key]);
  };
  const activeSpace = state.spaces.find(
    (space) => space.agentId === state.agentId,
  );
  const active = activeSpace?.tabs.find(
    (tab) => tab.id === activeSpace.activeTabId,
  );
  if (matches(active, state.agentId)) return state;
  for (const space of state.spaces) {
    const tab = space.tabs.find((item) => matches(item, space.agentId));
    if (tab)
      return {
        ...workspaceReducer(state, {
          type: "activate",
          agentId: space.agentId,
          id: tab.id,
        }),
        agentId: space.agentId,
      };
  }

  const agentId =
    route.view === "traces" && !allowAllAgents
      ? (route.agent ?? defaultAgent)
      : state.agentId;
  const next = workspaceReducer(state, { type: "visit", agentId });
  const space = next.spaces.find((item) => item.agentId === agentId);
  if (route.view === "trace") {
    const existing = space.tabs.find(
      (tab) =>
        tab.kind === "trace" &&
        tab.trace.agentId === route.agent &&
        tab.trace.traceId === route.trace,
    );
    if (existing)
      return {
        ...next,
        spaces: next.spaces.map((item) =>
          item === space
            ? {
                ...space,
                activeTabId: existing.id,
                tabs: space.tabs.map((tab) =>
                  tab === existing
                    ? {
                        ...tab,
                        selectedSpanId: route.span,
                        initialActivationId: route.scope,
                      }
                    : tab,
                ),
              }
            : item,
        ),
      };
  }
  const home =
    space.tabs.length === 1 && space.tabs[0].kind === "home"
      ? space.tabs[0]
      : undefined;
  const id = home?.id ?? `tab-${globalThis.crypto.randomUUID()}`;
  if (route.view === "trace") {
    const opened = workspaceReducer(next, {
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
    return home
      ? {
          ...opened,
          spaces: opened.spaces.map((item) =>
            item.agentId === agentId
              ? { ...item, tabs: item.tabs.slice(1) }
              : item,
          ),
        }
      : opened;
  }
  const withHome = home
    ? next
    : workspaceReducer(next, { type: "open", kind: "home", id });
  return workspaceReducer(withHome, {
    type: "choose-view",
    id,
    kind: route.view === "chat" ? "playground" : "traces",
    chatAgentId: route.agent ?? defaultAgent,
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

function readSnapshot(browser, scope, agentIds, allowAllAgents) {
  try {
    const raw = browser.sessionStorage.getItem(workspaceStorageKey);
    if (!raw || raw.length > restoreByteLimit || bytes(raw) > restoreByteLimit)
      return;
    const saved = JSON.parse(raw);
    if (saved.scope !== scope || !Array.isArray(saved.spaces)) return;
    let remaining = restoreTabLimit;
    const seen = new Set();
    const spaces = [];
    for (const space of saved.spaces) {
      if (
        !space ||
        seen.has(space.agentId) ||
        !(
          agentIds.has(space.agentId) ||
          (allowAllAgents && space.agentId === "")
        ) ||
        !Array.isArray(space.tabs)
      )
        continue;
      const ids = new Set();
      const tabs = [];
      for (const item of space.tabs) {
        const tab = tabMetadata(item, agentIds);
        if (!tab || ids.has(tab.id)) continue;
        ids.add(tab.id);
        tabs.push({ ...tab, deferred: true });
        if (--remaining === 0) break;
      }
      if (tabs.length) {
        seen.add(space.agentId);
        spaces.push({
          agentId: space.agentId,
          tabs,
          activeTabId: ids.has(space.activeTabId)
            ? space.activeTabId
            : tabs[0].id,
          nextTrace: restoreCounter(space.nextTrace),
          nextPlayground: restoreCounter(space.nextPlayground),
        });
      }
      if (!remaining) break;
    }
    const active =
      spaces.find((space) => space.agentId === saved.agentId) ?? spaces[0];
    if (active) return { agentId: active.agentId, spaces, initialHome: true };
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
  allowAllAgents,
  fallback,
  linkedTrace,
}) {
  const agentIds = new Set(agents.map((agent) => agent.id));
  const saved = scope
    ? readSnapshot(browser, scope, agentIds, allowAllAgents)
    : undefined;
  let route =
    linkedTrace && (!browser || agentIds.has(linkedTrace.agent))
      ? linkedTrace
      : browser && readWorkspaceRoute(browser.location.href, agentIds);
  if (allowAllAgents && route?.view === "traces" && route.agent)
    route = {
      view: "traces",
      q: `agent:${JSON.stringify(route.agent)} ${route.q}`.trim(),
    };
  return restoreRoute(saved ?? fallback, route, agents[0]?.id, allowAllAgents);
}

export function syncWorkspaceNavigation({ browser, scope, workspace, agents }) {
  const activeSpace = workspace.spaces.find(
    (space) => space.agentId === workspace.agentId,
  );
  const activeTab = activeSpace.tabs.find(
    (tab) => tab.id === activeSpace.activeTabId,
  );
  const route = tabRoute(activeTab, activeSpace.agentId);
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
  const spaces = [];
  let count = 0;
  for (const space of [
    activeSpace,
    ...workspace.spaces.filter((item) => item !== activeSpace),
  ]) {
    const active = space.tabs.find((tab) => tab.id === space.activeTabId);
    const start = Math.max(
      0,
      Math.min(
        space.tabs.indexOf(active),
        space.tabs.length - (restoreTabLimit - count),
      ),
    );
    const tabs = space.tabs
      .slice(start, start + restoreTabLimit - count)
      .map((tab) => tabMetadata(tab, agentIds))
      .filter(Boolean);
    if (tabs.length)
      spaces.push({
        agentId: space.agentId,
        activeTabId: space.activeTabId,
        nextTrace: space.nextTrace,
        nextPlayground: space.nextPlayground,
        tabs,
      });
    count += tabs.length;
    if (count >= restoreTabLimit) break;
  }
  const snapshot = { scope, agentId: activeSpace.agentId, spaces };
  let encoded = JSON.stringify(snapshot);
  while (bytes(encoded) > restoreByteLimit) {
    const last = spaces.at(-1);
    const index = last.tabs.findLastIndex(
      (tab) => last !== spaces[0] || tab.id !== activeTab.id,
    );
    if (index < 0) return;
    last.tabs.splice(index, 1);
    if (!last.tabs.length) spaces.pop();
    encoded = JSON.stringify(snapshot);
  }
  try {
    browser.sessionStorage.setItem(workspaceStorageKey, encoded);
  } catch {
    return;
  }
}
