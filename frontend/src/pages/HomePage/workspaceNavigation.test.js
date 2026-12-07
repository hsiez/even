import { expect, test } from "vitest";
import { createWorkspace, workspaceReducer } from "./workspaceState";
import {
  initialWorkspaceNavigation,
  restoreByteLimit,
  restoreTabLimit,
  syncWorkspaceNavigation,
  workspaceStorageKey,
} from "./workspaceNavigation";

const agents = [{ id: "support" }, { id: "research" }];
function browserAt(href = "http://localhost:1234/?layout=project") {
  const values = new Map();
  const location = { href };
  return {
    location,
    history: {
      replaceState: (_state, _unused, url) => {
        location.href = url.href;
      },
    },
    sessionStorage: {
      getItem: (key) => values.get(key),
      setItem: (key, value) => values.set(key, value),
    },
  };
}

function restore(browser, scope = "test-launch") {
  return initialWorkspaceNavigation({
    browser,
    scope,
    agents,
    fallback: createWorkspace("", true),
  });
}

test("deep links open trace searches, trace details, or a named Eve session", () => {
  const open = (query) =>
    restore(browserAt(`http://localhost:1234/?layout=project&${query}`))
      .tabs[0];
  expect(open("view=traces&q=has%3Aerror")).toMatchObject({
    kind: "traces",
    initialQuery: "has:error",
  });
  expect(open("view=traces&agent=research&q=has%3Aerror")).toMatchObject({
    kind: "traces",
    traceAgentId: "research",
    initialQuery: "has:error",
  });
  expect(open("view=trace&agent=research&trace=run&span=leaf")).toMatchObject({
    kind: "trace",
    trace: { agentId: "research", traceId: "run" },
    selectedSpanId: "leaf",
  });
  expect(open("view=chat&agent=support&session=wrun_test")).toMatchObject({
    kind: "playground",
    chatAgentId: "support",
    sessionId: "wrun_test",
  });
  expect(open("view=chat&agent=missing&session=wrun_test").kind).toBe("home");
});

test("restores ordered tabs with an active URL and discards snapshots from another launch", () => {
  const browser = browserAt();
  const source = restore(browser);
  const state = workspaceReducer(source, {
    type: "open-trace",
    id: "opened",
    trace: { traceId: "run", agentId: "support", label: "Test trace" },
    selectedSpanId: "leaf",
    record: { spans: [{ data: "raw-private-value" }] },
  });
  syncWorkspaceNavigation({
    browser,
    scope: "test-launch",
    workspace: state,
    agents,
  });
  const url = new URL(browser.location.href);
  expect(url.searchParams.get("layout")).toBe("project");
  expect(url.searchParams.get("span")).toBe("leaf");
  const saved = browser.sessionStorage.getItem(workspaceStorageKey);
  expect(saved).not.toContain("raw-private-value");
  const workspace = restore(browser);
  expect(workspace.activeTabId).toBe("opened");
  expect(workspace.tabs.map((tab) => tab.id)).toEqual(["launcher", "opened"]);
  expect(workspace.tabs.every((tab) => tab.deferred)).toBe(true);
  expect(restore(browser, "different-launch").tabs).toHaveLength(1);
  browser.location.href = "http://localhost:1234/";
  expect(restore(browser, "different-launch").tabs[0].kind).toBe("home");
});

test("restores the previous project layout snapshot into the tab strip", () => {
  const browser = browserAt();
  browser.sessionStorage.setItem(
    workspaceStorageKey,
    JSON.stringify({
      scope: "test-launch",
      spaces: [
        {
          agentId: "",
          activeTabId: "saved",
          nextTrace: 2,
          nextPlayground: 1,
          tabs: [
            {
              id: "saved",
              kind: "traces",
              label: "Traces",
              initialQuery: "agent:support",
            },
          ],
        },
      ],
    }),
  );
  expect(restore(browser)).toMatchObject({
    activeTabId: "saved",
    tabs: [{ id: "saved", initialQuery: "agent:support" }],
  });
});

test("caps saved tabs and UTF-8 bytes while retaining the active view", () => {
  const browser = browserAt();
  let workspace = restore(browser);
  for (let index = 0; index < 40; ++index) {
    const id = `tab-${index}`;
    workspace = workspaceReducer(workspace, {
      type: "open",
      kind: "traces",
      id,
    });
    workspace = workspaceReducer(workspace, {
      type: "update-tab",
      kind: "traces",
      id,
      patch: { initialQuery: "界".repeat(1024) },
    });
  }
  syncWorkspaceNavigation({ browser, scope: "test-launch", workspace, agents });
  const snapshot = browser.sessionStorage.getItem(workspaceStorageKey);
  expect(new TextEncoder().encode(snapshot).byteLength).toBeLessThanOrEqual(
    restoreByteLimit,
  );
  workspace = restore(browser);
  expect(workspace.tabs.length).toBeLessThan(restoreTabLimit);
  expect(workspace.activeTabId).toBe("tab-39");
  expect(workspace.tabs.at(-1).initialQuery).toBe("界".repeat(1024));
  browser.sessionStorage.setItem(workspaceStorageKey, "{broken");
  browser.location.href = "http://localhost:1234/";
  expect(restore(browser).tabs[0].kind).toBe("home");
});

test("an explicitly cleared session-trace query round-trips on refresh", () => {
  const browser = browserAt(
    "http://localhost:1234/?view=traces&session=wrun_test&q=",
  );
  const workspace = restore(browser);
  syncWorkspaceNavigation({ browser, scope: "test-launch", workspace, agents });
  expect(new URL(browser.location.href).searchParams.get("q")).toBe("");
  expect(restore(browser).tabs[0]).toMatchObject({
    kind: "traces",
    initialQuery: "",
    sessionId: "wrun_test",
  });
});
