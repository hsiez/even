import React from "react";
import { expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlaygroundTab } from "./PlaygroundTab";

vi.mock("./ConnectedPlayground", () => ({
  default: function FixtureConnection({
    baseUrl,
    onStart,
    agentSelector,
    agentPath,
    initialSession,
  }) {
    const [hasMessage, setHasMessage] = React.useState(!!initialSession);
    return (
      <>
        {hasMessage ? agentPath : agentSelector}
        <div>
          <p>{baseUrl}</p>
          <button
            onClick={() => {
              onStart();
              setHasMessage(true);
            }}
          >
            Start fixture
          </button>
          <button onClick={onStart}>Prepare attachments</button>
        </div>
      </>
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
  await screen.findByRole("option", { name: "research", exact: true });
  await user.keyboard("{End}{Enter}");
  expect(await screen.findByText("/fixture/research")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Start fixture" }));
  expect(screen.queryByRole("combobox", { name: "Agent" })).toBeNull();
  expect(screen.getByText("eve-workspace / agents /")).toBeVisible();
  expect(screen.getByText("research", { exact: true })).toBeVisible();
});

test("attachment preparation locks the initial path selector before a message", async () => {
  const user = userEvent.setup();
  render(
    <PlaygroundTab
      agents={agents}
      initialAgentId="support"
      baseUrlForAgent={baseUrlForAgent}
    />,
  );
  await user.click(
    await screen.findByRole("button", { name: "Prepare attachments" }),
  );
  expect(screen.getByRole("combobox", { name: "Agent" })).toBeDisabled();
  expect(screen.getByText("eve-workspace / agents /")).toBeVisible();
});

test("single-agent chats show a selector while resumed chats keep their fixed path", async () => {
  const { unmount } = render(
    <PlaygroundTab
      agents={[{ id: "root" }]}
      initialAgentId="root"
      baseUrlForAgent={baseUrlForAgent}
    />,
  );
  await screen.findByText("/fixture/root");
  expect(screen.getByText("eve-workspace /")).toBeVisible();
  expect(screen.getByRole("combobox", { name: "Agent" })).toHaveTextContent(
    "agent",
  );
  unmount();
  render(
    <PlaygroundTab
      agents={[{ id: "root" }]}
      initialAgentId="root"
      sessionId="existing"
      baseUrlForAgent={baseUrlForAgent}
    />,
  );
  expect(await screen.findByText("eve-workspace /")).toBeVisible();
  expect(screen.getByText("agent", { exact: true })).toBeVisible();
  expect(screen.queryByRole("combobox")).toBeNull();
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
