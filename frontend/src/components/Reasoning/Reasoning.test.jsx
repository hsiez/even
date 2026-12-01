import React from "react";
import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Reasoning } from "./Reasoning";

test("follows Eve streaming snapshots without timers, while an explicit reader choice wins", async () => {
  const user = userEvent.setup();
  const part = {
    type: "reasoning",
    state: "streaming",
    text: "Checking **permissions**",
  };
  const { rerender } = render(<Reasoning part={part} />);
  expect(screen.getByRole("button", { name: "Reasoning" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(screen.getByText("permissions").tagName).toBe("STRONG");
  await user.click(screen.getByRole("button"));
  rerender(
    <Reasoning part={{ ...part, text: "Still checking permissions" }} />,
  );
  expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "false");
  await user.click(screen.getByRole("button"));
  rerender(
    <Reasoning
      part={{ ...part, state: "done", text: "Project access is missing" }}
    />,
  );
  expect(screen.getByRole("button", { name: "Reasoning" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  expect(screen.getByText("Project access is missing")).toBeVisible();
});

test("an untouched row closes when Eve finishes and remains keyboard accessible", async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <Reasoning
      part={{ type: "reasoning", state: "streaming", text: "Checking logs" }}
    />,
  );
  rerender(
    <Reasoning
      part={{ type: "reasoning", state: "done", text: "Checked logs" }}
    />,
  );
  const trigger = screen.getByRole("button", { name: "Reasoning" });
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  trigger.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByText("Checked logs")).toBeVisible();
});

test("preserves controlled open state and Base UI cancellation details", async () => {
  const user = userEvent.setup();
  const part = { type: "reasoning", state: "done", text: "Recorded reasoning" };
  const { rerender } = render(
    <Reasoning
      part={part}
      defaultOpen
      onOpenChange={(next, details) => details.cancel()}
    />,
  );
  await user.click(screen.getByRole("button"));
  expect(screen.getByText("Recorded reasoning")).toBeVisible();
  rerender(<Reasoning part={part} open={false} />);
  await user.click(screen.getByRole("button"));
  expect(screen.getByText("Recorded reasoning")).not.toBeVisible();
});
