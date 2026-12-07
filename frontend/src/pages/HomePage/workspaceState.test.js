import { test, expect } from "vitest";
import { createWorkspace, workspaceReducer } from "./workspaceState";
import { parseTraceQuery } from "../../search/traceSearch";

test("opening session traces activates a separate tab with an exact session filter", () => {
  const state = workspaceReducer(createWorkspace("agent:support"), {
    type: "open",
    kind: "traces",
    id: "session-results",
    sessionId: "wrun_support",
  });
  expect(state.activeTabId).toBe("session-results");
  expect(state.tabs[0].initialQuery).toBe("agent:support");
  expect(parseTraceQuery(state.tabs[1].initialQuery).tokens).toMatchObject([
    { field: "session", value: "wrun_support" },
  ]);
});

test("home selection retains tab identity, allocates labels on selection and rejects repeated conversion", () => {
  let state = createWorkspace();
  state = workspaceReducer(state, { type: "open", kind: "home", id: "home-1" });
  state = workspaceReducer(state, { type: "open", kind: "home", id: "home-2" });
  expect(state.tabs.map((tab) => tab.label)).toEqual([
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
  expect(state.tabs.map((tab) => [tab.id, tab.label])).toEqual([
    ["traces", "Traces"],
    ["home-1", "Traces 2"],
    ["home-2", "Playground 1"],
  ]);
  expect(state.tabs[2]).toMatchObject({
    chatAgentId: "research",
    sessionId: "saved-research",
  });
  const before = state;
  state = workspaceReducer(state, {
    type: "choose-view",
    id: "home-1",
    kind: "playground",
  });
  expect(state).toBe(before);
});

test("pinned traces cannot be converted or closed", () => {
  const workspace = createWorkspace();
  const chosen = workspaceReducer(workspace, {
    type: "choose-view",
    id: "traces",
    kind: "playground",
  });
  expect(workspaceReducer(chosen, { type: "close", id: "traces" })).toBe(
    workspace,
  );
});

test("trace retention follows tab recency across agents and releases inactive records", () => {
  const record = { spans: [{ spanId: "fixture-span" }] };
  const openTrace = (state, id, agentId, traceId = id) =>
    workspaceReducer(state, {
      type: "open-trace",
      id,
      trace: { ...record, traceId, agentId },
      record,
    });

  let state = openTrace(createWorkspace(), "older", "research", "shared");
  state = openTrace(state, "newer", "support", "shared");
  state = openTrace(state, "chat-turn", "research");
  state = workspaceReducer(state, { type: "activate", id: "newer" });
  state = openTrace(state, "lookup", "support");

  expect(state.retainedTraceTabs).toEqual(["lookup", "newer", "chat-turn"]);
  expect(state.tabs.find((tab) => tab.id === "newer").record).toBe(record);
  const evicted = state.tabs.find((tab) => tab.id === "older");
  expect(evicted.record).toBeUndefined();
  expect(evicted.trace).not.toHaveProperty("spans");

  state = workspaceReducer(state, { type: "close", id: "lookup" });
  expect(state.retainedTraceTabs).toEqual(["chat-turn", "newer"]);
});
