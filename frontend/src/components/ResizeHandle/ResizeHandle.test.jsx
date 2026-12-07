import React, { useState } from "react";
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResizeHandle } from "./ResizeHandle";

function Example({ change, ...props }) {
  const [value, setValue] = useState(200);
  return (
    <ResizeHandle
      {...props}
      aria-label={props["aria-label"] ?? "Resize pane"}
      value={value}
      min={100}
      max={400}
      onValueChange={(next, details) => {
        setValue(next);
        change?.(next, details);
      }}
    />
  );
}

test("keyboard resizing respects boundaries, larger steps, reversed edges and independent instances", async () => {
  const user = userEvent.setup();
  render(
    <>
      <Example />
      <Example edge="start" aria-label="Resize other pane" />
    </>,
  );
  const first = screen.getByRole("separator", { name: "Resize pane" });
  const second = screen.getByRole("separator", { name: "Resize other pane" });
  first.focus();
  await user.keyboard("{ArrowRight}{Shift>}{ArrowRight}{/Shift}");
  expect(first).toHaveAttribute("aria-valuenow", "240");
  expect(second).toHaveAttribute("aria-valuenow", "200");
  await user.keyboard("{Home}{ArrowLeft}");
  expect(first).toHaveAttribute("aria-valuenow", "100");
  await user.keyboard("{End}{ArrowRight}");
  expect(first).toHaveAttribute("aria-valuenow", "400");
  second.focus();
  await user.keyboard("{ArrowLeft}");
  expect(second).toHaveAttribute("aria-valuenow", "208");
});

test("controlled widths wait for the owner and caller keyboard cancellation is respected", async () => {
  const user = userEvent.setup(),
    change = vi.fn();
  render(
    <ResizeHandle
      aria-label="Controlled pane"
      value={200}
      min={100}
      max={400}
      onValueChange={change}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") event.preventDefault();
      }}
    />,
  );
  const handle = screen.getByRole("separator");
  handle.focus();
  await user.keyboard("{ArrowRight}");
  expect(change).toHaveBeenCalledWith(
    208,
    expect.objectContaining({ reason: "keyboard" }),
  );
  expect(handle).toHaveAttribute("aria-valuenow", "200");
  await user.keyboard("{ArrowLeft}");
  expect(change).toHaveBeenCalledTimes(1);
});

test("a captured drag clamps values and Escape restores its starting width", () => {
  const change = vi.fn();
  render(<Example change={change} />);
  const handle = screen.getByRole("separator");
  handle.setPointerCapture = vi.fn();
  handle.hasPointerCapture = () => true;
  handle.releasePointerCapture = vi.fn();
  const dispatch = (type, values) => {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, values);
    fireEvent(handle, event);
  };
  dispatch("pointerdown", { button: 0, pointerId: 1, clientX: 100 });
  dispatch("pointermove", { pointerId: 1, clientX: 500 });
  expect(handle).toHaveAttribute("aria-valuenow", "400");
  fireEvent.keyDown(handle, { key: "Escape" });
  expect(handle).toHaveAttribute("aria-valuenow", "200");
  expect(handle.releasePointerCapture).toHaveBeenCalledWith(1);
  expect(change).toHaveBeenLastCalledWith(
    200,
    expect.objectContaining({ reason: "cancel" }),
  );
});

test("measured handles detach layout observers and forwarded refs", () => {
  const disconnect = vi.fn();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect = disconnect;
    },
  );
  const ref = React.createRef();
  const measure = (node) => ({
    value: 300,
    min: 100,
    max: 500,
    elements: [node.parentElement],
  });
  try {
    const { unmount } = render(
      <ResizeHandle ref={ref} aria-label="Measured pane" measure={measure} />,
    );
    expect(ref.current).toBe(screen.getByRole("separator"));
    expect(ref.current).toHaveAttribute("aria-valuenow", "300");
    unmount();
    expect(ref.current).toBeNull();
    expect(disconnect).toHaveBeenCalledOnce();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("a horizontal divider resizes with up, down, and vertical pointer movement", async () => {
  const user = userEvent.setup();
  render(<Example orientation="horizontal" />);
  const handle = screen.getByRole("separator");
  handle.focus();
  await user.keyboard("{ArrowRight}{ArrowUp}");
  expect(handle).toHaveAttribute("aria-valuenow", "192");
  await user.keyboard("{ArrowDown}");
  expect(handle).toHaveAttribute("aria-valuenow", "200");
  handle.setPointerCapture = vi.fn();
  handle.hasPointerCapture = () => true;
  handle.releasePointerCapture = vi.fn();
  const pointer = (type, clientY) => {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, { button: 0, pointerId: 1, clientX: 100, clientY });
    fireEvent(handle, event);
  };
  pointer("pointerdown", 100);
  pointer("pointermove", 150);
  pointer("pointerup", 150);
  expect(handle).toHaveAttribute("aria-valuenow", "250");
});
