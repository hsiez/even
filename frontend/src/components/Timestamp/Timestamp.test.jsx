import React from "react";
import { test, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Timestamp } from "./Timestamp";
import { Tooltip } from "../Tooltip/Tooltip";

test("defaults to browser-local time and locale while retaining the original ISO instant", () => {
  render(<Timestamp value="2026-11-12T18:42:08Z" />);
  expect(screen.getByText(/2026/)).toHaveAttribute(
    "datetime",
    "2026-11-12T18:42:08.000Z",
  );
  const expected = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(new Date("2026-11-12T18:42:08Z"));
  expect(screen.getByText(expected)).toHaveAttribute(
    "aria-label",
    expect.stringContaining(
      `Local (${Intl.DateTimeFormat().resolvedOptions().timeZone})`,
    ),
  );
});

test("shows explicit local and UTC details on hover and keyboard focus with Escape dismissal", async () => {
  const user = userEvent.setup();
  render(
    <Tooltip.Provider delay={0}>
      <Timestamp
        value="2026-11-12T18:42:08Z"
        timeZone="America/Los_Angeles"
        locale="en-US"
      />
    </Tooltip.Provider>,
  );
  const time = screen.getByText("Nov 12, 2026, 10:42:08 AM");
  expect(time).not.toHaveAttribute("title");
  await user.hover(time);
  expect(
    await screen.findByText("Nov 12, 2026, 10:42:08 AM PST"),
  ).toBeVisible();
  expect(screen.getByText("Nov 12, 2026, 6:42:08 PM UTC")).toBeVisible();
  await user.unhover(time);
  await waitFor(() =>
    expect(screen.queryByText("Nov 12, 2026, 6:42:08 PM UTC")).toBeNull(),
  );
  await user.tab();
  expect(time).toHaveFocus();
  expect(await screen.findByText("Nov 12, 2026, 6:42:08 PM UTC")).toBeVisible();
  await user.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByText("Nov 12, 2026, 6:42:08 PM UTC")).toBeNull(),
  );
  expect(time).toHaveFocus();
});

test("handles date rollover and missing or invalid dates without an interactive trigger", () => {
  const { rerender } = render(
    <Timestamp
      value="2026-11-12T18:42:08Z"
      timeZone="Asia/Tokyo"
      locale="en-US"
    />,
  );
  expect(screen.getByText("Nov 13, 2026, 3:42:08 AM")).toBeVisible();
  rerender(<Timestamp value="bad" />);
  expect(screen.getByText("Unknown time")).toBeVisible();
  rerender(<Timestamp />);
  expect(screen.getByText("Unknown time")).toBeVisible();
});
