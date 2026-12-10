import React from "react";
import { expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WorkbenchFixture } from "./WorkbenchFixture";

test("creates an isolated playground session and sends text through the composer", async () => {
  const user = userEvent.setup();
  render(<WorkbenchFixture />);
  await user.click(screen.getByRole("tab", { name: "Playground" }));
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "New session" }));
  await user.type(
    screen.getByRole("textbox", { name: "Message" }),
    "Inspect deployment",
  );
  await user.click(screen.getByRole("button", { name: "Send message" }));
  expect(screen.getByRole("log")).toHaveTextContent("Inspect deployment");
  await user.click(screen.getByRole("button", { name: "New session" }));
  expect(screen.getByRole("log")).not.toHaveTextContent("Inspect deployment");
});

test("the simulated reload adds the newest occurrence to the fixture timeline", async () => {
  const user = userEvent.setup();
  render(<WorkbenchFixture />);
  expect(screen.getAllByText("Agent reloaded")).toHaveLength(1);
  await user.click(
    screen.getByRole("button", { name: "Simulate reload (fixture)" }),
  );
  expect(screen.getAllByText("Agent reloaded")).toHaveLength(2);
  const rows = screen.getAllByRole("row");
  expect(rows[1]).toHaveTextContent("Agent reloaded");
});
