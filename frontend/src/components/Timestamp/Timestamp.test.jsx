import React from "react";
import { test, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Timestamp } from "./Timestamp";
import { Tooltip } from "../Tooltip/Tooltip";

test.each([
  ["2026-11-30T18:00:00Z", "now"],
  ["2026-11-30T18:08:00Z", "8 minutes ago"],
  ["2026-11-30T20:00:00Z", "2 hours ago"],
  ["2026-12-01T18:00:00Z", "yesterday"],
  ["2026-11-30T17:00:00Z", "in 1 hour"],
])(
  "relative display uses the supplied clock %s and retains its source instant",
  (now, expected) => {
    render(
      <Timestamp
        value="2026-11-30T18:00:00Z"
        format="relative"
        interactive={false}
        now={now}
        locale="en-US"
      />,
    );
    expect(screen.getByText(expected)).toHaveAttribute(
      "datetime",
      "2026-11-30T18:00:00.000Z",
    );
    expect(screen.getByText(expected)).not.toHaveAttribute("tabindex");
  },
);

test("interactive relative time retains exact local/UTC information and keyboard tooltip behavior", async () => {
  const user = userEvent.setup();
  render(
    <Tooltip.Provider delay={0}>
      <Timestamp
        value="2026-11-30T18:00:00Z"
        now="2026-11-30T18:08:00Z"
        format="relative"
        locale="en-US"
      />
    </Tooltip.Provider>,
  );
  const time = screen.getByText("8 minutes ago");
  await user.tab();
  expect(time).toHaveFocus();
  expect(await screen.findByText("UTC")).toBeVisible();
  expect(time).toHaveAttribute(
    "aria-label",
    expect.stringContaining("8 minutes ago;"),
  );
});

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

test.each(["en-US", "ja-JP"])(
  "time emphasis preserves localized date parts, the instant and keyboard-accessible details in %s",
  async (locale) => {
    const user = userEvent.setup();
    const value = "2026-11-12T18:42:08Z";
    const date = new Date(value);
    const parts = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "medium",
      timeZone: "Asia/Tokyo",
    }).formatToParts(date);
    const { container } = render(
      <Tooltip.Provider delay={0}>
        <Timestamp
          value={value}
          locale={locale}
          timeZone="Asia/Tokyo"
          emphasis="time"
        />
      </Tooltip.Provider>,
    );
    const time = container.querySelector("time");
    expect(time.textContent).toBe(parts.map(({ value }) => value).join(""));
    expect(time).toHaveAttribute("datetime", date.toISOString());
    expect(time).toHaveAttribute("aria-label", expect.stringContaining("UTC:"));
    await user.tab();
    expect(time).toHaveFocus();
    expect(await screen.findByText("UTC")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(time).toHaveFocus();
  },
);

test.each([
  ["2026-11-12T18:42:08Z", "America/Los_Angeles", "Nov 12 10:42:08"],
  ["2026-11-12T21:42:08Z", "America/Los_Angeles", "Nov 12 13:42:08"],
  ["2026-01-01T08:00:00Z", "America/Los_Angeles", "Jan 1 00:00:00"],
  ["2026-12-31T18:42:08Z", "Asia/Tokyo", "Jan 1 03:42:08"],
])(
  "compact local time omits the year, commas and day period for %s in %s",
  (value, timeZone, expected) => {
    const { container } = render(
      <Timestamp
        value={value}
        timeZone={timeZone}
        locale="en-US"
        format="compact"
        emphasis="time"
      />,
    );
    const time = container.querySelector("time");
    expect(time.textContent).toBe(expected);
    expect(time).toHaveAttribute("datetime", new Date(value).toISOString());
    expect(time.getAttribute("aria-label")).toContain("2026");
    expect(time.getAttribute("aria-label")).toContain("UTC:");
  },
);
