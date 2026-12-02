import React, { useState } from "react";
import { test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AgentSelector } from "./AgentSelector";
import { agents } from "../../test/fixtures";

test("supports empty, unknown and selected agent scope", async () => {
  const user = userEvent.setup(),
    change = vi.fn();
  const { rerender } = render(
    <AgentSelector agents={[]} onValueChange={change} />,
  );
  expect(screen.getByRole("combobox")).toBeDisabled();
  rerender(
    <AgentSelector agents={agents} value="missing" onValueChange={change} />,
  );
  expect(screen.getByRole("combobox")).toHaveTextContent("Select an agent");
  await user.click(screen.getByRole("combobox"));
  await user.click(await screen.findByRole("option", { name: "Research" }));
  expect(change).toHaveBeenCalledWith("research");
});

test("workspace path shows the member name, supports keyboard selection and restores focus on dismissal", async () => {
  const user = userEvent.setup();
  function Example() {
    const [value, setValue] = useState("support");
    return (
      <AgentSelector
        appearance="path"
        agents={agents}
        value={value}
        onValueChange={setValue}
      />
    );
  }
  render(<Example />);
  expect(screen.getByText("eve-workspace / agents /")).toBeVisible();
  const trigger = screen.getByRole("combobox", { name: "Agent" });
  expect(trigger).toHaveTextContent("support");
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(await screen.findByRole("option", { name: "research" })).toBeVisible();
  await user.keyboard("{End}{Enter}");
  expect(trigger).toHaveTextContent("research");
  expect(trigger).toHaveFocus();
  await user.click(trigger);
  await screen.findByRole("option", { name: "research" });
  await user.keyboard("{Escape}");
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
});

test("path handles empty, missing and locked selections without changing destination", async () => {
  const change = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(
    <AgentSelector appearance="path" agents={[]} onValueChange={change} />,
  );
  expect(screen.getByRole("combobox", { name: "Agent" })).toBeDisabled();
  expect(screen.getByRole("combobox")).toHaveTextContent("No agents available");
  rerender(<AgentSelector appearance="path" agents={agents} value="missing" />);
  expect(screen.getByRole("combobox")).toHaveTextContent("Select an agent");
  rerender(
    <AgentSelector
      appearance="path"
      agents={agents}
      value="support"
      disabled
      onValueChange={change}
    />,
  );
  await user.click(screen.getByRole("combobox"));
  expect(screen.getByRole("combobox")).toHaveTextContent("support");
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(change).not.toHaveBeenCalled();
});

test("a read-only selected agent is a static path with no dropdown or tab stop", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <>
      <AgentSelector
        appearance="path"
        agents={[{ id: "root" }]}
        value="root"
        readOnly
        onValueChange={change}
      />
      <button>Next control</button>
    </>,
  );
  expect(screen.getByText("eve-workspace /")).toBeVisible();
  expect(screen.getByText("agent", { exact: true })).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByText("eve-workspace / agents /")).toBeNull();
  await user.tab();
  expect(screen.getByRole("button", { name: "Next control" })).toHaveFocus();
  expect(change).not.toHaveBeenCalled();
});

test("a single root keeps the path selector available and names its folder agent", async () => {
  const user = userEvent.setup();
  render(
    <AgentSelector appearance="path" agents={[{ id: "root" }]} value="root" />,
  );
  const trigger = screen.getByRole("combobox", { name: "Agent" });
  expect(screen.getByText("eve-workspace /")).toBeVisible();
  expect(trigger).toHaveTextContent("agent");
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(
    await screen.findByRole("option", { name: "agent", exact: true }),
  ).toBeVisible();
  await user.keyboard("{Escape}");
  expect(trigger).toHaveFocus();
});

test("workspace selection reports the member routing ID", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  render(
    <AgentSelector
      appearance="path"
      agents={[{ id: "root" }, { id: "support" }]}
      value="root"
      onValueChange={change}
    />,
  );
  await user.click(screen.getByRole("combobox", { name: "Agent" }));
  await user.click(
    await screen.findByRole("option", { name: "support", exact: true }),
  );
  expect(change).toHaveBeenCalledWith("support");
});

test("read-only workspace context is static text without a selectable control", () => {
  render(
    <AgentSelector
      appearance="path"
      agents={agents}
      value="support"
      readOnly
    />,
  );
  expect(screen.getByText("eve-workspace / agents /")).toBeVisible();
  expect(screen.getByText("support", { exact: true })).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
});

test("compact selection leaves the workspace context line out of the initial chat", () => {
  render(
    <AgentSelector appearance="compact" agents={agents} value="support" />,
  );
  expect(screen.getByRole("combobox", { name: "Agent" })).toHaveTextContent(
    "support",
  );
  expect(screen.queryByText(/eve-workspace/)).toBeNull();
});

test("a single compact agent is visible as text without a dropdown or tab stop", async () => {
  const user = userEvent.setup();
  render(
    <>
      <AgentSelector
        appearance="compact"
        agents={[{ id: "root", name: "Root agent" }]}
        value="root"
      />
      <button>Send message</button>
    </>,
  );
  expect(screen.getByText("Root agent")).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
  await user.tab();
  expect(screen.getByRole("button", { name: "Send message" })).toHaveFocus();
});

test("missing read-only agent context stays non-interactive", () => {
  render(
    <AgentSelector
      appearance="path"
      agents={agents}
      value="removed"
      readOnly
    />,
  );
  expect(screen.getByText("Agent unavailable")).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
});
