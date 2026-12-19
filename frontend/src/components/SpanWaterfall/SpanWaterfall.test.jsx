import React from "react";
import { test, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SpanWaterfall } from "./SpanWaterfall";
import { spans } from "../../test/fixtures";

test("separates expansion, keyboard focus and shared selection", async () => {
  const user = userEvent.setup(),
    select = vi.fn();
  render(
    <SpanWaterfall spans={spans} onSelectSpan={select}>
      <SpanWaterfall.Tree />
      <SpanWaterfall.Timeline />
    </SpanWaterfall>,
  );
  await user.tab();
  const root = screen.getByRole("treeitem", { name: "Agent activation" });
  expect(root).toHaveFocus();
  await user.keyboard("{ArrowRight}");
  expect(root).toHaveAttribute("aria-expanded", "true");
  expect(select).not.toHaveBeenCalled();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("treeitem", { name: "Model call" })).toHaveFocus();
  expect(select).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(select).toHaveBeenCalledWith("model");
  expect(
    screen.getByRole("button", { name: /^Model call [0-9]/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await user.keyboard("{ArrowLeft}");
  expect(root).toHaveFocus();
});
test("shows orphaned and cyclic spans and calculates nanosecond timing accurately", () => {
  const odd = [
    { ...spans[0], parentSpanId: "model" },
    spans[1],
    { ...spans[2], parentSpanId: "missing" },
  ];
  render(
    <SpanWaterfall spans={odd}>
      <SpanWaterfall.Tree />
      <SpanWaterfall.Timeline />
    </SpanWaterfall>,
  );
  expect(screen.getAllByRole("treeitem")).toHaveLength(3);
  expect(
    screen.getByRole("button", { name: "Agent activation 4.20 s" }),
  ).toHaveAccessibleDescription("Error. Starts at 0 ms.");
  const tool = screen.getByRole("button", {
    name: /^Read deployment logs [0-9]/,
  });
  const duration = tool.querySelector(".eve-lens-span-timeline-duration");
  expect(duration).toBeVisible();
  expect(duration).toHaveTextContent("3.20 s");
});

test("associates child groups with their parent and keeps selection local to the clicked node", async () => {
  const user = userEvent.setup(),
    select = vi.fn();
  render(
    <SpanWaterfall
      spans={spans}
      defaultExpandedSpanIds={["root"]}
      onSelectSpan={select}
    >
      <SpanWaterfall.Tree />
    </SpanWaterfall>,
  );
  const root = screen.getByRole("treeitem", { name: "Agent activation" });
  const child = screen.getByRole("treeitem", { name: "Model call" });
  expect(root).toHaveAttribute("aria-owns", child.closest('[role="group"]').id);
  await user.click(child);
  expect(select).toHaveBeenCalledTimes(1);
  expect(select).toHaveBeenCalledWith("model");
  await user.click(
    screen.getByRole("button", { name: "Collapse Agent activation" }),
  );
  expect(root).toHaveFocus();
  expect(select).toHaveBeenCalledTimes(1);
});

test("keeps one tree tab stop when arrow focus and timeline selection differ", async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <SpanWaterfall spans={spans} defaultExpandedSpanIds={["root"]}>
      <SpanWaterfall.Tree />
      <SpanWaterfall.Timeline />
    </SpanWaterfall>,
  );
  await user.tab();
  await user.keyboard("{ArrowDown}{ArrowDown}");
  const focused = screen.getByRole("treeitem", {
    name: "Read deployment logs",
  });
  expect(focused).toHaveFocus();
  await user.click(
    screen.getByRole("button", { name: /^Model call [0-9]/, exact: true }),
  );
  const tabStops = () =>
    screen.getAllByRole("treeitem").filter((item) => item.tabIndex === 0);
  expect(tabStops()).toEqual([focused]);
  expect(screen.getByRole("treeitem", { name: "Model call" })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  rerender(
    <SpanWaterfall spans={[...spans]} defaultExpandedSpanIds={["root"]}>
      <SpanWaterfall.Tree />
      <SpanWaterfall.Timeline />
    </SpanWaterfall>,
  );
  expect(tabStops()).toEqual([focused]);
  await user.click(
    screen.getByRole("button", { name: "Collapse Agent activation" }),
  );
  expect(tabStops()).toEqual([
    screen.getByRole("treeitem", { name: "Agent activation" }),
  ]);
});
test("activation can repeat on a selected row without reporting a selection change", async () => {
  const activate = vi.fn(),
    select = vi.fn(),
    user = userEvent.setup();
  render(
    <SpanWaterfall
      spans={spans}
      defaultSelectedSpanId="root"
      onSelectSpan={select}
    >
      <SpanWaterfall.Tree onActivateSpan={activate} />
    </SpanWaterfall>,
  );
  await user.click(screen.getByRole("treeitem", { name: "Agent activation" }));
  await user.keyboard("{Enter}");
  expect(activate.mock.calls).toEqual([["root"], ["root"]]);
  expect(select).not.toHaveBeenCalled();
});

test("plots overlap on a shared scale and keeps untimed spans selectable", async () => {
  const origin = 1795200000000000000n;
  const span = (spanId, start, end) => ({
    spanId,
    name: spanId,
    startTimeNs: (origin + BigInt(start) * 1000000n).toString(),
    endTimeNs: (origin + BigInt(end) * 1000000n).toString(),
  });
  const user = userEvent.setup();
  render(
    <SpanWaterfall
      spans={[
        span("Second", 250, 750),
        span("First", 0, 500),
        { spanId: "partial", name: "Partial" },
      ]}
    >
      <SpanWaterfall.Timeline traceSpans={[span("Trace", 0, 1000)]} />
    </SpanWaterfall>,
  );

  const timeline = screen.getByRole("region", { name: "Span timing" });
  expect(timeline.style.getPropertyValue("--timeline-tick-spacing")).toBe(
    "50%",
  );
  expect(
    [...timeline.querySelectorAll(".eve-lens-span-timeline-tick")].map((tick) => [
      tick.textContent,
      tick.style.getPropertyValue("--timeline-tick-position"),
    ]),
  ).toEqual([
    ["500", "50%"],
    ["1000", "100%"],
  ]);

  expect(timeline.querySelector(".eve-lens-span-timeline-unit")).toHaveTextContent(
    "ms",
  );
  const [first, second, partial] = screen.getAllByRole("button");
  expect(first).toHaveAccessibleName("First 500 ms");
  expect(second).toHaveAccessibleDescription("Starts at 250 ms.");
  expect(
    second.querySelector(".eve-lens-span-timeline-duration"),
  ).toHaveTextContent("500 ms");
  const bar = second.querySelector(".eve-lens-span-timeline-bar");
  expect(bar.style.getPropertyValue("--span-start")).toBe("25%");
  expect(bar.style.getPropertyValue("--span-duration")).toBe("50%");
  expect(partial).toHaveAccessibleDescription("Timing unavailable.");
  expect(partial.querySelector(".eve-lens-span-timeline-bar")).toBeNull();
  await user.click(partial);
  expect(partial).toHaveAttribute("aria-pressed", "true");
});

test("zooms around the pointer, pans the time window, and changes tick units", async () => {
  const user = userEvent.setup();
  render(
    <SpanWaterfall
      spans={[
        {
          spanId: "trace",
          name: "Trace",
          startTimeNs: "0",
          endTimeNs: "5000000000",
        },
        {
          spanId: "middle",
          name: "Middle",
          startTimeNs: "2490000000",
          endTimeNs: "2510000000",
        },
      ]}
    >
      <SpanWaterfall.Timeline />
    </SpanWaterfall>,
  );
  const timeline = screen.getByRole("region", { name: "Span timing" });
  const ruler = timeline.querySelector(".eve-lens-span-timeline-ruler");
  const ticks = () =>
    [...ruler.querySelectorAll(".eve-lens-span-timeline-tick")].map(
      (tick) => tick.textContent,
    );
  const middle = screen.getByRole("button", { name: /^Middle [0-9]/ });
  const barStart = () =>
    Number.parseFloat(
      middle
        .querySelector(".eve-lens-span-timeline-bar")
        .style.getPropertyValue("--span-start"),
    );
  ruler.getBoundingClientRect = () => ({ left: 0, width: 1000 });

  const unit = timeline.querySelector(".eve-lens-span-timeline-unit");
  expect(unit).toHaveTextContent(/^s$/);
  expect(ticks()).toEqual(["2", "4"]);
  expect(fireEvent.wheel(middle, { deltaY: -500, clientX: 500 })).toBe(true);
  expect(
    fireEvent.wheel(middle, { deltaY: -500, ctrlKey: true, clientX: 500 }),
  ).toBe(false);
  await waitFor(() => expect(ticks()).toContain("2400"));
  expect(unit).toHaveTextContent(/^ms$/);
  expect(barStart()).toBeGreaterThan(48);
  expect(barStart()).toBeLessThan(50);
  expect(timeline).toHaveAttribute("data-zoomed");

  timeline.focus();
  const previous = barStart();
  await user.keyboard("{ArrowRight}");
  expect(barStart()).toBeLessThan(previous);
  await user.keyboard("0");
  expect(unit).toHaveTextContent(/^s$/);
  expect(ticks()).toEqual(["2", "4"]);
  expect(timeline).not.toHaveAttribute("data-zoomed");
});

function timed(name, start, end) {
  return {
    spanId: name,
    name,
    startTimeNs: String(start * 1e6),
    endTimeNs: String(end * 1e6),
  };
}

test("marks bar ends that continue past the visible timeline", async () => {
  const user = userEvent.setup();
  render(
    <SpanWaterfall
      spans={[
        timed("Trace", 0, 1000),
        timed("Early operation", 0, 500),
        timed("Fits the zoomed window", 100, 900),
        timed("Late operation", 500, 1000),
      ]}
    >
      <SpanWaterfall.Timeline />
    </SpanWaterfall>,
  );
  const timeline = screen.getByRole("region", { name: "Span timing" });
  const trace = screen.getByRole("button", {
    name: /^Trace [0-9]/,
    exact: true,
  });
  const early = screen.getByRole("button", { name: /^Early operation [0-9]/ });
  const late = screen.getByRole("button", { name: /^Late operation [0-9]/ });
  const fits = screen.getByRole("button", {
    name: /^Fits the zoomed window [0-9]/,
  });
  const bar = (row) => row.querySelector(".eve-lens-span-timeline-bar");

  timeline.focus();
  await user.keyboard("=");
  expect(bar(trace)).toHaveAttribute("data-clipped-start");
  expect(bar(trace)).toHaveAttribute("data-clipped-end");
  expect(bar(early)).toHaveAttribute("data-clipped-start");
  expect(bar(early)).not.toHaveAttribute("data-clipped-end");
  expect(bar(late)).not.toHaveAttribute("data-clipped-start");
  expect(bar(late)).toHaveAttribute("data-clipped-end");
  expect(bar(fits)).not.toHaveAttribute("data-clipped-start");
  expect(bar(fits)).not.toHaveAttribute("data-clipped-end");
  expect(early).toHaveAccessibleDescription(
    /Starts before the visible timeline/,
  );

  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(bar(trace)).not.toHaveAttribute("data-clipped-start");
  expect(bar(trace)).toHaveAttribute("data-clipped-end");

  await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
  expect(bar(trace)).toHaveAttribute("data-clipped-start");
  expect(bar(trace)).not.toHaveAttribute("data-clipped-end");

  await user.keyboard("0");
  expect(bar(trace)).not.toHaveAttribute("data-clipped-start");
  expect(bar(trace)).not.toHaveAttribute("data-clipped-end");
});

test("brings offscreen operations back into view at the current zoom", async () => {
  const user = userEvent.setup();
  render(
    <SpanWaterfall
      spans={[
        timed("Trace", 0, 5000),
        timed("Early operation", 200, 300),
        timed("Late operation", 4700, 4800),
        { spanId: "unknown", name: "Untimed operation" },
      ]}
    >
      <SpanWaterfall.Timeline />
    </SpanWaterfall>,
  );
  const timeline = screen.getByRole("region", { name: "Span timing" });
  const early = screen.getByRole("button", { name: /^Early operation [0-9]/ });
  const late = screen.getByRole("button", { name: /^Late operation [0-9]/ });
  const bar = (row) => row.querySelector(".eve-lens-span-timeline-bar");
  const phase = () => timeline.style.getPropertyValue("--timeline-first-tick");
  const tickSpacing = () =>
    timeline.style.getPropertyValue("--timeline-tick-spacing");

  timeline.focus();
  await user.keyboard("========");
  const spacing = tickSpacing();
  expect(timeline).toHaveAttribute("data-zoomed");
  expect(bar(early)).toBeNull();
  expect(bar(late)).toBeNull();

  await user.click(early);
  expect(bar(early)).toBeVisible();
  expect(early).toHaveAttribute("aria-pressed", "true");
  expect(tickSpacing()).toBe(spacing);
  const earlyPhase = phase();
  await user.click(early);
  await user.click(screen.getByRole("button", { name: "Untimed operation" }));
  expect(phase()).toBe(earlyPhase);

  await user.tab({ shift: true });
  expect(late).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(bar(late)).toBeVisible();
  expect(bar(early)).toBeNull();
  expect(tickSpacing()).toBe(spacing);
});

test("row hints describe the next action without repeating the span name", async () => {
  const user = userEvent.setup();
  render(
    <SpanWaterfall spans={spans}>
      <SpanWaterfall.Tree />
    </SpanWaterfall>,
  );
  const toggle = screen.getByRole("button", {
    name: "Expand Agent activation",
  });
  await user.hover(toggle);
  expect(await screen.findByText("Open row")).toBeVisible();
  await user.click(toggle);
  await user.unhover(toggle);
  await user.hover(
    screen.getByRole("button", { name: "Collapse Agent activation" }),
  );
  expect(await screen.findByText("Close row")).toBeVisible();
});
