import React from "react";
import { test, expect, vi } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CopyButton } from "./CopyButton";

test("copies exact content and reports clipboard rejection without crashing", async () => {
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const { rerender } = render(<CopyButton value={"exact\ncontent"} />);
  await user.click(screen.getByRole("button"));
  expect(write).toHaveBeenCalledWith("exact\ncontent");
  expect(screen.getByRole("status")).toHaveTextContent("Copied.");
  rerender(<CopyButton value="next" />);
  write.mockRejectedValueOnce(new Error("denied"));
  await user.click(screen.getByRole("button"));
  expect(screen.getByRole("status")).toHaveTextContent("Copy failed");
  expect(screen.getByRole("button")).toHaveAccessibleDescription(/Copy failed/);
});

test("does not report a stale clipboard result after the value changes", async () => {
  const user = userEvent.setup();
  let resolve;
  vi.spyOn(navigator.clipboard, "writeText").mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const { rerender } = render(<CopyButton value="old" />);
  await user.click(screen.getByRole("button"));
  expect(screen.getByRole("button")).toBeDisabled();
  rerender(<CopyButton value="new" />);
  await act(async () => resolve());
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("returning to an earlier value does not revive its old clipboard request or replace the focused button", async () => {
  let resolve;
  const write = vi
    .spyOn(navigator.clipboard, "writeText")
    .mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    )
    .mockResolvedValue(undefined);
  const { rerender } = render(<CopyButton value="first" />);
  const button = screen.getByRole("button");
  button.focus();
  fireEvent.click(button);
  rerender(<CopyButton value="second" />);
  rerender(<CopyButton value="first" />);
  expect(screen.getByRole("button")).toBe(button);
  expect(button).toHaveFocus();
  await act(async () => resolve());
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  fireEvent.click(button);
  await act(async () => {});
  expect(write).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("status")).toHaveTextContent("Copied.");
});
test("icon-only copy keeps its action name, announces success and exposes a retryable failure", async () => {
  const user = userEvent.setup();
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const { rerender } = render(
    <CopyButton iconOnly value="original" label="Copy raw span JSON" />,
  );
  const control = screen.getByRole("button", { name: "Copy raw span JSON" });
  expect(control.textContent).toBe("");
  expect(control.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  await user.click(control);
  expect(write).toHaveBeenCalledWith("original");
  expect(screen.getByRole("status")).toHaveTextContent("Copied.");
  rerender(<CopyButton iconOnly value="new" label="Copy raw span JSON" />);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  write.mockRejectedValueOnce(new Error("denied"));
  await user.click(control);
  expect(screen.getByRole("status")).toHaveTextContent(
    "Copy failed. Try again.",
  );
  expect(control).toBeEnabled();
});

test("the Copy hint becomes a one-second confirmation after copying", async () => {
  userEvent.setup();
  vi.useFakeTimers();
  const hint = () => screen.queryByText("Copy", { exact: true });
  const confirmation = () => screen.queryByText("Copied", { exact: true });
  try {
    const write = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();
    render(<CopyButton value="full ID" label="Copy ID" feedback="tooltip" />);
    const control = screen.getByRole("button", { name: "Copy ID" });
    act(() => control.focus());
    expect(hint()).toHaveAttribute("data-side", "top");
    expect(confirmation()).toBeNull();

    await act(async () => {
      fireEvent.click(control);
    });
    expect(hint()).toBeNull();
    expect(confirmation()).toHaveAttribute("data-side", "top");
    expect(screen.getByRole("status")).toHaveClass("eve-lens-visually-hidden");
    await act(() => vi.advanceTimersByTimeAsync(500));
    await act(async () => {
      fireEvent.click(control);
    });
    expect(write).toHaveBeenCalledTimes(2);
    expect(write).toHaveBeenLastCalledWith("full ID");
    await act(() => vi.advanceTimersByTimeAsync(999));
    const popup = confirmation();
    expect(popup).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(popup).not.toBeInTheDocument();
    expect(hint()).toBeNull();
    expect(control).toHaveFocus();
    await act(async () => {
      control.blur();
      control.focus();
    });
    expect(hint()).toBeVisible();
    write.mockRestore();
  } finally {
    vi.useRealTimers();
  }
});

test.each(["iconOnly", "withIcon"])(
  "%s restores the original copy icon one second after the latest success",
  async (mode) => {
    userEvent.setup();
    vi.useFakeTimers();
    try {
      vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
      render(<CopyButton value="reply" {...{ [mode]: true }} />);
      const button = screen.getByRole("button", { name: "Copy" });
      const icon = () => button.querySelector("svg").innerHTML;
      const original = icon();
      const click = async () => {
        await act(async () => {
          fireEvent.click(button);
        });
      };
      await click();
      expect(icon()).not.toBe(original);
      await act(() => vi.advanceTimersByTimeAsync(500));
      await click();
      await act(() => vi.advanceTimersByTimeAsync(999));
      expect(screen.getByRole("status")).toHaveTextContent("Copied.");
      expect(icon()).not.toBe(original);
      await act(() => vi.advanceTimersByTimeAsync(1));
      expect(screen.getByRole("status")).toBeEmptyDOMElement();
      expect(icon()).toBe(original);
    } finally {
      vi.useRealTimers();
    }
  },
);
