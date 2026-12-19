import React, { useState } from "react";
import { test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "./Activity";
import { ToolIcon } from "../icons";

test("exposes active work without duplicating title text or replacing caller styling and refs", () => {
  const ref = React.createRef();
  const { rerender } = render(
    <Activity.Line status="running">
      <Activity.Title ref={ref} className="custom-title">
        Read deployment logs
      </Activity.Title>
    </Activity.Line>,
  );
  expect(screen.getAllByText("Read deployment logs")).toHaveLength(1);
  expect(ref.current).toHaveClass("eve-lens-activity-title", "custom-title");
  expect(ref.current.closest('[aria-busy="true"]')).not.toBeNull();
  expect(ref.current.querySelector('[aria-hidden="true"]')).toHaveAttribute(
    "data-text",
    "Read deployment logs",
  );
  rerender(
    <Activity.Line>
      <Activity.Title>Read deployment logs</Activity.Title>
    </Activity.Line>,
  );
  expect(
    screen.getByText("Read deployment logs").closest("[aria-busy]"),
  ).toBeNull();
});

function Item({ title = "Read logs", ...props }) {
  return (
    <Activity.Item {...props}>
      <Activity.Trigger>
        <Activity.Line>
          <Activity.Icon>
            <ToolIcon />
          </Activity.Icon>
          <Activity.Title>{title}</Activity.Title>
          <Activity.Description>Completed</Activity.Description>
        </Activity.Line>
      </Activity.Trigger>
      <Activity.Panel>
        <input aria-label={`${title} note`} />
      </Activity.Panel>
    </Activity.Item>
  );
}

test("Base UI owns keyboard disclosure, panel relationships, retained content and independent items", async () => {
  const user = userEvent.setup();
  render(
    <Activity>
      <Item />
      <Item title="Check permissions" />
    </Activity>,
  );
  const trigger = screen.getByRole("button", { name: "Read logs Completed" });
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(
    document.getElementById(trigger.getAttribute("aria-controls")),
  ).toContainElement(screen.getByRole("textbox", { name: "Read logs note" }));
  await user.type(
    screen.getByRole("textbox", { name: "Read logs note" }),
    "Keep this draft",
  );
  trigger.focus();
  await user.keyboard(" ");
  expect(screen.getByLabelText("Read logs note")).not.toBeVisible();
  expect(
    screen.getByRole("button", { name: "Check permissions Completed" }),
  ).toHaveAttribute("aria-expanded", "false");
  await user.click(trigger);
  expect(screen.getByRole("textbox", { name: "Read logs note" })).toHaveValue(
    "Keep this draft",
  );
});

test("preserves controlled state, Base UI cancellation, refs and state styling callbacks", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const ref = React.createRef();
  function Controlled() {
    const [open, setOpen] = useState(false);
    return (
      <Activity.Item
        open={open}
        onOpenChange={(value, details) => {
          change(value, details);
          details.cancel();
          setOpen(false);
        }}
      >
        <Activity.Trigger
          ref={ref}
          className={(state) => (state.open ? "expanded" : "collapsed")}
        >
          <Activity.Line>
            <Activity.Title>Controlled</Activity.Title>
          </Activity.Line>
        </Activity.Trigger>
        <Activity.Panel>Details</Activity.Panel>
      </Activity.Item>
    );
  }
  render(<Controlled />);
  await user.click(screen.getByRole("button", { name: "Controlled" }));
  expect(change).toHaveBeenCalledWith(
    true,
    expect.objectContaining({ cancel: expect.any(Function) }),
  );
  expect(ref.current).toBe(screen.getByRole("button"));
  expect(ref.current).toHaveClass("eve-lens-activity-trigger", "collapsed");
  expect(screen.getByText("Details")).not.toBeVisible();
});

test("static lines do not become controls and disabled items cannot expand", async () => {
  const user = userEvent.setup();
  render(
    <Activity>
      <Activity.Line>
        <Activity.Title>Plain activity</Activity.Title>
      </Activity.Line>
      <Item disabled />
    </Activity>,
  );
  expect(screen.getAllByRole("button")).toHaveLength(1);
  await user.click(screen.getByRole("button"));
  expect(screen.getByRole("button")).toHaveAttribute("aria-expanded", "false");
});
