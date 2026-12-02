import React from "react";
import { expect, test, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectedApp } from "./ConnectedApp";

test("project layout searches all agents and opens details through the trace's own agent", async () => {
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
  render(
    <ConnectedApp navigation="project-bar" clientFactory={() => client} />,
  );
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

test("sidebar theme selection replaces the header action and updates the document without resetting tabs", async () => {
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
    await screen.findByRole("button", { name: "support", exact: true });
    await user.click(
      screen.getByRole("button", { name: "New tab", exact: true }),
    );
    await user.click(await screen.findByRole("button", { name: /^New Chat/ }));
    await user.click(
      screen.getByRole("radio", { name: "Light theme", exact: true }),
    );
    await waitFor(() =>
      expect(document.documentElement.dataset.evenTheme).toBe("light"),
    );
    expect(
      screen.getByRole("tab", { name: "Playground 1", exact: true }),
    ).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByRole("button", { name: /Use .* theme/ })).toBeNull();
    await user.click(
      screen.getByRole("radio", { name: "Dark theme", exact: true }),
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
  expect(
    await screen.findByRole("button", { name: "real-agent" }),
  ).toBeVisible();
  await waitFor(() => expect(client.search).toHaveBeenCalled());
  expect(factory).toHaveBeenCalledWith();
  expect(screen.queryByLabelText("Launch token")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Generate sample trace" }),
  ).toBeNull();
  expect(client.search.mock.calls[0][0].agentId).toBe("real-agent");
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
