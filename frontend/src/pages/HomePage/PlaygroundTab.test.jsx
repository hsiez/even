import React from "react";
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlaygroundTab } from "./PlaygroundTab";

vi.mock("./ConnectedPlayground", () => ({
  default: function FixtureConnection({ baseUrl, onStart }) {
    return (
      <div>
        <p>{baseUrl}</p>
        <button onClick={onStart}>Start fixture</button>
      </div>
    );
  },
}));

const agents = [
  { id: "support", name: "Support" },
  { id: "research", name: "Research" },
];
const baseUrlForAgent = (id) => `/fixture/${id}`;

test("project-wide playground requires an agent and locks its destination after starting", async () => {
  const user = userEvent.setup();
  render(
    <PlaygroundTab
      agents={agents}
      initialAgentId=""
      baseUrlForAgent={baseUrlForAgent}
    />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Select an agent");
  expect(screen.queryByRole("button", { name: "Start fixture" })).toBeNull();
  screen.getByRole("combobox", { name: "Agent" }).focus();
  await user.keyboard("{ArrowDown}");
  await screen.findByRole("option", { name: "Research", exact: true });
  await user.keyboard("{End}{Enter}");
  expect(await screen.findByText("/fixture/research")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Start fixture" }));
  expect(screen.getByRole("combobox", { name: "Agent" })).toBeDisabled();
});

test("an agent-scoped tab starts with its supplied agent and fixture-only tabs stay disconnected", async () => {
  const { unmount } = render(
    <PlaygroundTab
      agents={agents}
      initialAgentId="support"
      baseUrlForAgent={baseUrlForAgent}
    />,
  );
  expect(await screen.findByText("/fixture/support")).toBeVisible();
  unmount();
  render(<PlaygroundTab agents={agents} initialAgentId="support" />);
  expect(
    screen.getByRole("region", { name: "Playground preview" }),
  ).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: "Start fixture" })).toBeNull();
});
