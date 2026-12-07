import React from "react";
import { expect, test, vi } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectedApp } from "./ConnectedApp";
import { tracePageTrace } from "../../test/traceViewerFixtures";

test("the connected workbench searches all agents and opens details through the trace's own agent", async () => {
  const user = userEvent.setup();
  const trace = {
    traceId: "research-trace",
    agentId: "research",
    label: "Research execution",
    startedAt: "2026-11-28T12:00:00Z",
  };
  const client = {
    inventory: async () => ({
      agents: [{ id: "support" }, { id: "research" }],
    }),
    search: vi.fn(async () => ({
      results: [{ trace, matches: [] }],
      total: 1,
      coverage: { complete: true },
    })),
    trace: vi.fn(async () => ({ traceId: trace.traceId, spans: [] })),
    reloads: vi.fn(),
  };
  render(<ConnectedApp clientFactory={() => client} />);
  const dashboard = () =>
    screen.getByRole("button", { name: "Open traces dashboard" });
  await waitFor(() => expect(dashboard()).toBeEnabled());
  await user.click(dashboard());
  await user.click(
    await screen.findByRole("button", {
      name: "Research execution",
      exact: true,
    }),
  );
  await waitFor(() => expect(client.trace).toHaveBeenCalled());
  expect(client.search.mock.calls[0][0].agentId).toBe("");
  expect(client.trace.mock.calls[0][0]).toMatchObject({
    agentId: "research",
    traceId: "research-trace",
  });
  expect(client.reloads).not.toHaveBeenCalled();
  expect(
    screen.queryByRole("navigation", { name: "Workspace navigation" }),
  ).toBeNull();
  expect(screen.getByRole("button", { name: "Open in tab" })).toBeVisible();
});

test("the tab bar theme menu updates the document without resetting tabs", async () => {
  const user = userEvent.setup();
  const previous = document.documentElement.dataset.evenTheme;
  const client = {
    inventory: async () => ({ agents: [{ id: "support" }] }),
    search: async () => ({
      results: [],
      total: 0,
      nextCursor: null,
      coverage: { complete: true },
    }),
  };
  try {
    render(<ConnectedApp clientFactory={() => client} />);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "New tab", exact: true }),
      ).toBeEnabled(),
    );
    await user.click(
      screen.getByRole("button", { name: "New tab", exact: true }),
    );
    await user.click(await screen.findByRole("button", { name: /^New Chat/ }));
    await screen.findByRole("textbox", { name: "Message" });
    await user.click(screen.getByRole("button", { name: "Project menu" }));
    await user.click(
      await screen.findByRole("menuitemradio", { name: "Light", exact: true }),
    );
    await waitFor(() =>
      expect(document.documentElement.dataset.evenTheme).toBe("light"),
    );
    expect(
      screen.getByRole("tab", { name: "Playground 1", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("button", { name: /Use .* theme/ })).toBeNull();
    await user.click(
      screen.getByRole("menuitemradio", { name: "Dark", exact: true }),
    );
    await waitFor(() =>
      expect(document.documentElement.dataset.evenTheme).toBe("dark"),
    );
  } finally {
    if (previous === undefined)
      delete document.documentElement.dataset.evenTheme;
    else document.documentElement.dataset.evenTheme = previous;
  }
});

test("loads inventory automatically without a token-entry screen", async () => {
  const client = {
    inventory: vi.fn(async () => ({ agents: [{ id: "real-agent" }] })),
    search: vi.fn(async () => ({
      results: [],
      total: 0,
      nextCursor: null,
      coverage: { complete: true },
    })),
  };
  const factory = vi.fn(() => client);
  render(<ConnectedApp clientFactory={factory} />);
  await waitFor(() => expect(client.search).toHaveBeenCalled());
  expect(factory).toHaveBeenCalledWith();
  expect(screen.queryByLabelText("Launch token")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Generate sample trace" }),
  ).toBeNull();
  expect(client.search.mock.calls[0][0].agentId).toBe("");
  expect(
    screen.getByRole("tab", { name: "+ New Tab", selected: true }),
  ).toBeVisible();
});

test("shows the launcher before authentication and warms traces and recent sessions after connecting", async () => {
  const user = userEvent.setup();
  let connect;
  const connection = new Promise((resolve) => {
    connect = resolve;
  });
  const initialize = () => connection;
  const client = {
    inventory: vi.fn(async () => ({ agents: [{ id: "root" }] })),
    search: vi.fn(async () => ({ results: [], total: 0 })),
    sessions: vi.fn(async () => ({
      sessions: [{ id: "recent", agentId: "root", title: "Recent chat" }],
    })),
  };
  render(<ConnectedApp initialize={initialize} clientFactory={() => client} />);
  const dashboard = () =>
    screen.getByRole("button", { name: "Open traces dashboard" });
  expect(
    screen.getByRole("tab", { name: "+ New Tab", selected: true }),
  ).toBeVisible();
  expect(dashboard()).toBeDisabled();
  expect(screen.getByText("Loading workspace…")).toBeInTheDocument();
  expect(client.inventory).not.toHaveBeenCalled();
  expect(client.search).not.toHaveBeenCalled();
  expect(client.sessions).not.toHaveBeenCalled();
  await act(async () => connect());
  expect(
    await screen.findByRole("button", { name: /Recent chat/ }),
  ).toBeVisible();
  expect(screen.getAllByRole("tab")).toHaveLength(1);
  expect(client.search).toHaveBeenCalledTimes(1);
  await user.click(dashboard());
  expect(
    screen.getByRole("tab", { name: "Traces", selected: true }),
  ).toHaveFocus();
  expect(client.search).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole("button", { name: "Close Traces" }));
  expect(screen.getAllByRole("tab")).toHaveLength(1);
  expect(
    screen.getByRole("tab", { name: "+ New Tab", selected: true }),
  ).toHaveFocus();
  expect(dashboard()).toBeEnabled();
});

test("retains a connection error and lets the user retry inventory", async () => {
  const user = userEvent.setup();
  const client = {
    inventory: vi
      .fn()
      .mockRejectedValueOnce(new Error("Project temporarily unavailable"))
      .mockResolvedValueOnce({ agents: [] }),
  };
  const factory = () => client;
  render(<ConnectedApp clientFactory={factory} />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Project temporarily unavailable",
  );
  await user.click(screen.getByRole("button", { name: "Retry connection" }));
  expect(
    await screen.findByText("No agents were found in this project."),
  ).toBeVisible();
});

test("finishes automatic bootstrap before loading inventory and can retry a failed bootstrap", async () => {
  const user = userEvent.setup();
  const initialize = vi
    .fn()
    .mockRejectedValueOnce(new Error("Temporarily unavailable"))
    .mockResolvedValueOnce(undefined);
  const inventory = vi.fn(async () => ({ agents: [] }));
  const factory = () => ({ inventory });
  render(<ConnectedApp initialize={initialize} clientFactory={factory} />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Temporarily unavailable",
  );
  expect(inventory).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Retry connection" }));
  expect(
    await screen.findByText("No agents were found in this project."),
  ).toBeVisible();
  expect(initialize).toHaveBeenCalledTimes(2);
});

test("inspects a linked trace and preserves the chosen span while inventory is pending", async () => {
  const user = userEvent.setup();
  const fixture = tracePageTrace;
  const traceId = fixture.traceId;
  const url = new URL(window.location.href);
  url.search = new URLSearchParams({
    view: "trace",
    agent: "root",
    trace: traceId,
    span: "logs",
  });
  window.history.replaceState(null, "", url);
  const auth = Promise.withResolvers();
  const inventory = Promise.withResolvers();
  const client = {
    inventory: vi.fn(() => inventory.promise),
    trace: vi.fn(async () => fixture),
  };
  try {
    render(
      <ConnectedApp
        initialize={() => auth.promise}
        clientFactory={() => client}
        browser={window}
      />,
    );
    expect(client.trace).not.toHaveBeenCalled();
    await act(async () => auth.resolve());
    const tree = await screen.findByRole("tree");
    expect(
      within(tree).getByRole("treeitem", { selected: true }),
    ).toHaveTextContent("read_logs");
    const nodes = within(tree).getAllByRole("treeitem");
    const nextSpan = nodes.find(
      (node) => node.getAttribute("aria-selected") !== "true",
    );
    expect(nextSpan).toBeDefined();
    await user.click(nextSpan);
    const selected = within(tree).getByRole("treeitem", {
      selected: true,
    }).textContent;
    expect(client.inventory).toHaveBeenCalledTimes(1);
    expect(client.trace).toHaveBeenCalledTimes(1);
    expect(client.trace).toHaveBeenCalledWith(
      expect.objectContaining({ agentId: "root", traceId }),
    );
    await act(async () => inventory.resolve({ agents: [{ id: "root" }] }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "New tab" })).toBeEnabled(),
    );
    expect(
      within(screen.getByRole("tree")).getByRole("treeitem", {
        selected: true,
      }),
    ).toHaveTextContent(selected.trim());
    expect(client.trace).toHaveBeenCalledTimes(1);
  } finally {
    window.history.replaceState(null, "", "/");
  }
});

test("reports an unavailable deep-linked trace before inventory finishes", async () => {
  window.history.replaceState(
    null,
    "",
    "/?view=trace&agent=root&trace=" + "a".repeat(32),
  );
  const client = {
    inventory: vi.fn(() => new Promise(() => {})),
    trace: vi.fn(async () => {
      throw Object.assign(new Error("Missing"), { status: 404 });
    }),
  };
  try {
    render(<ConnectedApp clientFactory={() => client} browser={window} />);
    expect(
      (await screen.findAllByText("This trace is no longer available."))[0],
    ).toBeVisible();
    expect(client.trace).toHaveBeenCalledTimes(1);
  } finally {
    window.history.replaceState(null, "", "/");
  }
});
