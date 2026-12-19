import React, { useState } from "react";
import { test, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Menu } from "./Menu";
import { OverlayTheme } from "../overlayTheme";
test("supports keyboard selection, disabled items, dismissal and trigger focus", async () => {
  const user = userEvent.setup(),
    action = vi.fn();
  render(
    <Menu>
      <Menu.Trigger>Actions</Menu.Trigger>
      <Menu.Content aria-label="Trace actions">
        <Menu.Item onClick={action}>Copy ID</Menu.Item>
        <Menu.Item disabled onClick={action}>
          Delete
        </Menu.Item>
        <Menu.Item>Export</Menu.Item>
      </Menu.Content>
    </Menu>,
  );
  const trigger = screen.getByRole("button", { name: "Actions" });
  await user.tab();
  await user.keyboard("{ArrowDown}");
  const copy = await screen.findByRole("menuitem", { name: "Copy ID" });
  await waitFor(() => expect(copy).toHaveFocus());
  await user.keyboard("{Enter}");
  expect(action).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  await user.click(trigger);
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(action).toHaveBeenCalledTimes(1);
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  await waitFor(() => expect(trigger).toHaveFocus());
});

test("radio groups preserve checked state, keyboard selection, cancellation and independence", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  function Example() {
    const [value, setValue] = useState("light");
    return (
      <>
        <Menu>
          <Menu.Trigger>First appearance</Menu.Trigger>
          <Menu.Content aria-label="First appearance">
            <Menu.RadioGroup
              value={value}
              onValueChange={(next, details) => {
                change(next, details);
                setValue(next);
              }}
              aria-label="First theme"
            >
              <Menu.RadioItem value="light" closeOnClick>
                Light
              </Menu.RadioItem>
              <Menu.RadioItem value="system" disabled>
                System
              </Menu.RadioItem>
              <Menu.RadioItem value="dark" closeOnClick>
                Dark
              </Menu.RadioItem>
            </Menu.RadioGroup>
          </Menu.Content>
        </Menu>
        <Menu>
          <Menu.Trigger>Second appearance</Menu.Trigger>
          <Menu.Content aria-label="Second appearance">
            <Menu.RadioGroup
              defaultValue="dark"
              onValueChange={(_, details) => details.cancel()}
            >
              <Menu.RadioItem value="light">Light</Menu.RadioItem>
              <Menu.RadioItem value="dark">Dark</Menu.RadioItem>
            </Menu.RadioGroup>
          </Menu.Content>
        </Menu>
      </>
    );
  }
  render(<Example />);
  const first = screen.getByRole("button", { name: "First appearance" });
  first.focus();
  await user.keyboard("{ArrowDown}");
  const light = await screen.findByRole("menuitemradio", { name: "Light" });
  expect(light).toHaveAttribute("aria-checked", "true");
  await waitFor(() => expect(light).toHaveFocus());
  await user.keyboard("{End}");
  await waitFor(() =>
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveFocus(),
  );
  await user.keyboard("{Enter}");
  expect(change).toHaveBeenCalledWith("dark", expect.anything());
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(first).toHaveFocus();
  await user.click(first);
  expect(
    await screen.findByRole("menuitemradio", { name: "Dark" }),
  ).toHaveAttribute("aria-checked", "true");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  await user.click(screen.getByRole("button", { name: "Second appearance" }));
  await user.click(await screen.findByRole("menuitemradio", { name: "Light" }));
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("a portaled menu tracks the theme of its own host", async () => {
  function Example({ theme }) {
    return (
      <section aria-label="Embedded app" data-eve-lens-theme={theme}>
        <OverlayTheme value={theme}>
          <Menu defaultOpen>
            <Menu.Content aria-label="Embedded menu">
              <Menu.Item>Example action</Menu.Item>
            </Menu.Content>
          </Menu>
        </OverlayTheme>
      </section>
    );
  }
  const { rerender } = render(<Example theme="light" />);
  const host = screen.getByRole("region", { name: "Embedded app" });
  const menu = await screen.findByRole("menu", { name: "Embedded menu" });
  expect(host).not.toContainElement(menu);
  expect(menu.closest("[data-eve-lens-theme]")).toHaveAttribute(
    "data-eve-lens-theme",
    "light",
  );
  rerender(<Example theme="dark" />);
  expect(menu.closest("[data-eve-lens-theme]")).toHaveAttribute(
    "data-eve-lens-theme",
    "dark",
  );
});
