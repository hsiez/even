import React from "react";
import { test, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TabHome } from "./TabHome";

test("sessions lead with the recorded prompt and show agent plus relative activity without another focus target", async () => {
  const user = userEvent.setup(),
    choose = vi.fn();
  render(
    <TabHome
      now="2026-11-30T18:08:00Z"
      agents={[{ id: "root", name: "Root agent" }]}
      sessions={[
        {
          id: "opaque-id",
          agentId: "root",
          title: "What do you need for Linear integration?",
          lastActivityAt: "2026-11-30T18:00:00Z",
        },
      ]}
      onChoose={choose}
    />,
  );
  const row = screen.getByRole("button", {
    name: "What do you need for Linear integration? Root agent · 8 minutes ago",
  });
  expect(screen.queryByText("opaque-id")).toBeNull();
  expect(within(row).getByText("8 minutes ago")).toHaveAttribute(
    "datetime",
    "2026-11-30T18:00:00.000Z",
  );
  expect(row.querySelector("time")).not.toHaveAttribute("tabindex");
  await user.click(row);
  expect(choose).toHaveBeenCalledWith("playground", {
    agentId: "root",
    sessionId: "opaque-id",
  });
});

test("shows the first five recent sessions for available agents", () => {
  render(
    <TabHome
      agents={[{ id: "root" }]}
      sessions={[
        { id: "foreign", agentId: "missing", title: "Other workspace" },
        ...Array.from({ length: 6 }, (_, index) => ({
          id: `session-${index}`,
          agentId: "root",
          title: `Chat ${index + 1}`,
        })),
      ]}
    />,
  );
  const recents = screen.getByRole("region", { name: "Recent sessions" });
  expect(within(recents).getAllByRole("listitem")).toHaveLength(5);
  expect(within(recents).getByText("Chat 5")).toBeVisible();
  expect(within(recents).queryByText("Chat 6")).toBeNull();
  expect(within(recents).queryByText("Other workspace")).toBeNull();
});

test("chooses a trace view or chat using pointer and keyboard with named descriptions", async () => {
  const user = userEvent.setup(),
    choose = vi.fn();
  render(
    <TabHome
      sessionIconSize="compact"
      agents={[{ id: "root", name: "Root agent" }]}
      onChoose={choose}
    />,
  );
  const traces = screen.getByRole("button", {
    name: /^Open traces dashboard/,
  });
  const chat = screen.getByRole("button", { name: /^New Chat/ });
  expect(traces).toHaveAccessibleName("Open traces dashboard");
  expect(chat).toHaveAccessibleName("New Chat");
  await user.click(traces);
  expect(choose).toHaveBeenLastCalledWith("traces");
  await user.tab();
  expect(chat).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(choose).toHaveBeenLastCalledWith("playground", { agentId: "root" });
  expect(choose).toHaveBeenCalledTimes(2);
});

test("unavailable choices stay disabled and instances preserve caller styling and refs", async () => {
  const user = userEvent.setup(),
    first = vi.fn(),
    second = vi.fn(),
    ref = React.createRef();
  render(
    <>
      <TabHome
        onChoose={first}
        className="caller-home"
        ref={ref}
        style={{ width: "100%" }}
      />
      <TabHome agents={[{ id: "root" }]} onChoose={second} />
      <TabHome agents={[{ id: "root" }]} />
    </>,
  );
  expect(ref.current).toHaveClass("eve-lens-tab-home", "caller-home");
  expect(ref.current).toHaveStyle({ width: "100%" });
  const regions = screen.getAllByRole("region", {
    name: "New tab",
  });
  expect(
    within(regions[0]).getByRole("button", {
      name: /^New Chat/,
    }),
  ).toBeDisabled();
  expect(within(regions[0]).getByText("No agents in workspace.")).toBeVisible();
  expect(first).not.toHaveBeenCalled();
  await user.click(
    within(regions[1]).getByRole("button", { name: /^New Chat/ }),
  );
  expect(second).toHaveBeenCalledWith("playground", { agentId: "root" });
  expect(
    within(regions[2])
      .getAllByRole("button")
      .every((button) => button.disabled),
  ).toBe(true);
});

test("multi-agent chat opens without a selection while sessions resume with their own agent", async () => {
  const user = userEvent.setup(),
    choose = vi.fn();
  render(
    <TabHome
      agents={[
        { id: "root", name: "Root", agents: [{ id: "delegated" }] },
        { id: "research", name: "Research" },
      ]}
      sessions={[
        { id: "session-r", agentId: "research", title: "Find references" },
        { id: "foreign", agentId: "missing" },
      ]}
      onChoose={choose}
    />,
  );
  expect(screen.getAllByRole("button", { name: /^New Chat/ })).toHaveLength(1);
  expect(
    screen.queryByRole("button", { name: /delegated|foreign/ }),
  ).toBeNull();
  const trigger = screen.getByRole("button", { name: "New Chat", exact: true });
  await user.click(trigger);
  expect(choose).toHaveBeenCalledExactlyOnceWith("playground");
  expect(screen.queryByRole("dialog")).toBeNull();
  const resume = screen.getByRole("button", {
    name: "Find references Research · Activity unavailable",
  });
  resume.focus();
  await user.keyboard("{Enter}");
  expect(choose).toHaveBeenLastCalledWith("playground", {
    agentId: "research",
    sessionId: "session-r",
  });
});

test("session loading and failure stay explicit without extra section controls", () => {
  const { rerender } = render(
    <TabHome agents={[{ id: "root" }]} sessionsLoading />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Loading sessions…");
  expect(
    screen.getByRole("region", { name: "Recent sessions" }),
  ).toHaveAttribute("aria-busy", "true");
  expect(screen.queryByRole("button", { name: "Refresh sessions" })).toBeNull();
  expect(screen.queryByText("Sessions from this server run.")).toBeNull();
  rerender(
    <TabHome
      agents={[{ id: "root" }]}
      sessionsError="Could not load sessions"
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Could not load sessions",
  );
  expect(screen.queryByText("No sessions yet")).toBeNull();
});

test("refreshing recent sessions keeps loaded rows in place without a visible loader", () => {
  const props = {
    agents: [{ id: "root" }],
    sessions: [{ id: "session-1", agentId: "root", title: "Recent chat" }],
  };
  const { rerender } = render(<TabHome {...props} />);
  const row = screen.getByRole("button", { name: /Recent chat/ });
  rerender(<TabHome {...props} sessionsLoading />);
  expect(row).toBeVisible();
  expect(screen.getByRole("button", { name: /Recent chat/ })).toBe(row);
  expect(screen.queryByRole("status")).toBeNull();
  expect(
    screen.getByRole("region", { name: "Recent sessions" }),
  ).toHaveAttribute("aria-busy", "true");
});

test("Open chat follows New Chat routing only for an empty history with agents", async () => {
  const user = userEvent.setup();
  const choose = vi.fn();
  const root = { id: "root" };
  const { rerender } = render(<TabHome agents={[root]} onChoose={choose} />);
  const action = () => screen.queryByRole("button", { name: "Open chat" });
  expect(screen.getByText("No sessions yet")).toBeVisible();
  action().focus();
  await user.keyboard("{Enter}");
  expect(choose).toHaveBeenCalledExactlyOnceWith("playground", {
    agentId: "root",
  });
  rerender(<TabHome agents={[root, { id: "second" }]} onChoose={choose} />);
  await user.click(action());
  expect(choose).toHaveBeenLastCalledWith("playground");
  rerender(
    <TabHome
      agents={[root]}
      sessions={[{ agentId: "root", id: "saved" }]}
      onChoose={choose}
    />,
  );
  expect(action()).toBeNull();
  rerender(<TabHome agents={[]} onChoose={choose} />);
  expect(action()).toBeNull();
  expect(
    screen.getByRole("button", { name: "New Chat" }),
  ).toHaveAccessibleDescription("No agents in workspace.");
  expect(screen.getByRole("link", { name: "Set up an agent" })).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Open traces dashboard" }),
  ).toBeEnabled();
});
