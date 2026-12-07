import { test, expect } from "vitest";
import {
  createWorkspace,
  workspaceReducer,
  workspaceTabKey,
} from "./workspaceState";
import { parseTraceQuery } from "../../search/traceSearch";

test("opening session traces activates a separate tab with an exact session filter", () => {
  const state = workspaceReducer(createWorkspace("support", "agent:support"), {
    type: "open",
    kind: "traces",
    id: "session-results",
    sessionId: "wrun_support",
  });
  const [space] = state.spaces;
  expect(space.activeTabId).toBe("session-results");
  expect(space.tabs[0].initialQuery).toBe("agent:support");
  expect(parseTraceQuery(space.tabs[1].initialQuery).tokens).toMatchObject([
    { field: "session", value: "wrun_support" },
  ]);
});

test("home selection retains tab identity, allocates labels on selection and rejects repeated conversion", () => {
  let state = createWorkspace("support");
  state = workspaceReducer(state, { type: "open", kind: "home", id: "home-1" });
  state = workspaceReducer(state, { type: "open", kind: "home", id: "home-2" });
  expect(state.spaces[0].tabs.map((tab) => tab.label)).toEqual([
    "Traces",
    "+ New Tab",
    "+ New Tab",
  ]);
  state = workspaceReducer(state, {
    type: "choose-view",
    id: "home-2",
    kind: "playground",
    chatAgentId: "research",
    sessionId: "saved-research",
  });
  state = workspaceReducer(state, {
    type: "choose-view",
    id: "home-1",
    kind: "traces",
  });
  expect(state.spaces[0].tabs.map((tab) => [tab.id, tab.label])).toEqual([
    ["traces", "Traces"],
    ["home-1", "Traces 2"],
    ["home-2", "Playground 1"],
  ]);
  expect(state.spaces[0].tabs[2]).toMatchObject({
    chatAgentId: "research",
    sessionId: "saved-research",
  });
  const before = state.spaces[0];
  state = workspaceReducer(state, {
    type: "choose-view",
    id: "home-1",
    kind: "playground",
  });
  expect(state.spaces[0]).toBe(before);
});

test("home tabs stay scoped to their agent space and pinned traces cannot be converted or closed", () => {
  let state = createWorkspace("support");
  state = workspaceReducer(state, {
    type: "open",
    kind: "home",
    id: "support-home",
  });
  state = workspaceReducer(state, { type: "visit", agentId: "research" });
  state = workspaceReducer(state, {
    type: "choose-view",
    agentId: "support",
    id: "support-home",
    kind: "traces",
  });
  expect(state.agentId).toBe("research");
  expect(state.spaces[0].tabs[1].label).toBe("Traces 2");
  expect(state.spaces[1].tabs).toHaveLength(1);
  state = workspaceReducer(state, {
    type: "choose-view",
    id: "traces",
    kind: "playground",
  });
  state = workspaceReducer(state, { type: "close", id: "traces" });
  expect(state.spaces[1].tabs[0]).toMatchObject({
    id: "traces",
    pinned: true,
    kind: "traces",
  });
});

test("trace retention follows workspace visits and releases evicted records even when spaces share tab IDs", () => {
  const record = { spans: [{ spanId: "fixture-span" }] };
  const openTrace = (state, id) =>
    workspaceReducer(state, {
      type: "open-trace",
      id,
      trace: { ...record, traceId: id, agentId: state.agentId },
      record,
    });

  let state = openTrace(createWorkspace("support"), "shared");
  state = workspaceReducer(state, { type: "visit", agentId: "research" });
  state = openTrace(state, "shared");
  state = openTrace(state, "chat-turn");
  state = workspaceReducer(state, { type: "visit", agentId: "support" });
  state = openTrace(state, "lookup");

  expect(state.retainedTraceTabs).toEqual([
    workspaceTabKey("support", "lookup"),
    workspaceTabKey("support", "shared"),
    workspaceTabKey("research", "chat-turn"),
  ]);
  expect(state.spaces[0].tabs.find((tab) => tab.id === "shared").record).toBe(
    record,
  );
  const evicted = state.spaces[1].tabs.find((tab) => tab.id === "shared");
  expect(evicted.record).toBeUndefined();
  expect(evicted.trace).not.toHaveProperty("spans");

  state = workspaceReducer(state, { type: "close", id: "lookup" });
  expect(state.retainedTraceTabs).toEqual([
    workspaceTabKey("support", "shared"),
    workspaceTabKey("research", "chat-turn"),
  ]);
});
