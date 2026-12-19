import React from "react";
import { test, expect, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TraceViewer } from "./TraceViewer";
import {
  viewerTrace,
  partialViewerTrace,
} from "../../test/traceViewerFixtures";
const raw = (scope = screen) =>
  JSON.parse(
    scope.getByRole("region", { name: "raw span JSON content" }).textContent,
  );

test("breadcrumbs provide parent navigation without a separate back button", async () => {
  const user = userEvent.setup();
  render(
    <TraceViewer trace={viewerTrace} initialActivationId="research">
      <TraceViewer.Breadcrumbs />
      <TraceViewer.Path />
      <TraceViewer.Raw />
    </TraceViewer>,
  );
  expect(screen.queryByRole("button", { name: /^Back to/ })).toBeNull();
  expect(screen.getByRole("navigation")).toHaveTextContent("Support/Research");
  await user.click(
    screen.getByRole("button", { name: "Support", exact: true }),
  );
  expect(raw().spanId).toBe("step-0");
  expect(screen.getByRole("navigation")).not.toHaveTextContent("Research");
});

test("reports user navigation location so a host can open the same scope and span elsewhere", async () => {
  const user = userEvent.setup();
  const location = vi.fn();
  render(<TraceViewer trace={viewerTrace} onLocationChange={location} />);
  expect(location).not.toHaveBeenCalled();
  await user.click(screen.getByRole("treeitem", { name: "Tool read_logs" }));
  expect(location).toHaveBeenLastCalledWith({
    activationId: "support",
    spanId: "logs",
  });
  await user.click(
    screen.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  );
  expect(location).toHaveBeenLastCalledWith({
    activationId: "research",
    spanId: "research-step",
  });
  await user.click(
    screen.getByRole("button", { name: "Support", exact: true }),
  );
  expect(location).toHaveBeenLastCalledWith({
    activationId: "support",
    spanId: "research",
  });
});

test("restores both scroll axes per scope and span without resetting ordinary selection", async () => {
  const user = userEvent.setup();
  const { container, rerender } = render(<TraceViewer trace={viewerTrace} />);
  const path = () => container.querySelector('[data-trace-surface="path"]');
  const content = () =>
    screen.getByRole("region", { name: "raw span JSON content" });
  fireEvent.scroll(path(), { target: { scrollTop: 140, scrollLeft: 12 } });
  fireEvent.scroll(content(), { target: { scrollTop: 90, scrollLeft: 24 } });
  await user.click(screen.getByRole("treeitem", { name: "Tool read_logs" }));
  expect(path().scrollTop).toBe(140);
  expect(path().scrollLeft).toBe(12);
  expect(content().scrollTop).toBe(0);
  await user.click(screen.getByRole("treeitem", { name: "Step 0" }));
  expect(content().scrollTop).toBe(90);
  expect(content().scrollLeft).toBe(24);
  await user.click(
    screen.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  );
  expect(path().scrollTop).toBe(0);
  fireEvent.scroll(path(), { target: { scrollTop: 60, scrollLeft: 8 } });
  await user.click(
    screen.getByRole("button", { name: "Support", exact: true }),
  );
  expect(path().scrollTop).toBe(140);
  expect(path().scrollLeft).toBe(12);
  expect(
    screen.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  ).toHaveFocus();
  await user.click(screen.getByRole("treeitem", { name: "Step 0" }));
  rerender(<TraceViewer trace={viewerTrace} loading />);
  expect(screen.queryByRole("treeitem")).toBeNull();
  fireEvent.scroll(path(), { target: { scrollTop: 0, scrollLeft: 0 } });
  rerender(<TraceViewer trace={viewerTrace} />);
  expect(path().scrollTop).toBe(140);
  expect(content().scrollTop).toBe(90);
  expect(content().scrollLeft).toBe(24);
});
test("selection shows the full original span, entering children changes scope and breadcrumbs restore state", async () => {
  const user = userEvent.setup();
  render(<TraceViewer trace={viewerTrace} defaultSelectedSpanId="logs" />);
  const logs = viewerTrace.spans.find((span) => span.spanId === "logs");
  expect(raw()).toEqual({
    ...logs,
    attributes: {
      ...logs.attributes,
      "gen_ai.tool.call.arguments": { service: "api", limit: 20 },
      "gen_ai.tool.call.result": { error: "ECONNREFUSED", retryable: true },
    },
  });

  expect(screen.queryByRole("treeitem", { name: /^Tool search\b/ })).toBeNull();
  await user.click(
    screen.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  );
  expect(
    screen.getByText("Research", { selector: '[aria-current="location"]' }),
  ).toBeVisible();
  expect(raw().spanId).toBe("research-step");
  expect(screen.getByRole("treeitem", { name: /^Step 0\b/ })).toHaveFocus();
  await user.click(
    screen.getByRole("treeitem", { name: /^Subagent Source checking\b/ }),
  );
  expect(
    screen.getByRole("treeitem", { name: /^Tool search\b/ }),
  ).toBeVisible();
  expect(screen.getByRole("navigation")).toHaveTextContent(
    "Support/Research/Source checking",
  );
  await user.click(
    screen.getByRole("button", { name: "Support", exact: true }),
  );
  expect(raw().spanId).toBe("research");
  expect(
    screen.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  ).toHaveFocus();
});
test("instances are independent and a different trace resets the navigation history", async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <>
      <TraceViewer trace={viewerTrace} />
      <TraceViewer trace={viewerTrace} />
    </>,
  );
  const [first, second] = screen
    .getAllByRole("region", { name: "Trace viewer" })
    .map((node) => within(node));
  await user.click(
    first.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  );
  expect(raw(first).spanId).toBe("research-step");
  expect(raw(second).spanId).toBe("step-0");
  rerender(<TraceViewer trace={partialViewerTrace} />);
  expect(screen.getAllByRole("treeitem")).toHaveLength(3);
  expect(raw().spanId).toBe("orphan");
});
test("keyboard can drill into a child and generic spans retain raw fields", async () => {
  const user = userEvent.setup();
  render(<TraceViewer trace={viewerTrace} />);
  const child = screen.getByRole("treeitem", { name: /^Subagent Research\b/ });
  child.focus();
  await user.keyboard("{Enter}");
  expect(raw().spanId).toBe("research-step");
  await user.click(
    screen.getByRole("button", { name: "Support", exact: true }),
  );
  await user.click(
    screen.getByRole("treeitem", { name: /^Span custom\.cache\.inspect\b/ }),
  );
  expect(raw().attributes["cache.hit"]).toBe(false);
});

test("the activation lives in the breadcrumb and remains inspectable as original JSON", async () => {
  const user = userEvent.setup();
  render(<TraceViewer trace={viewerTrace} />);
  expect(screen.queryByRole("treeitem", { name: /^Support\b/ })).toBeNull();
  expect(screen.getAllByRole("treeitem")[0]).toHaveTextContent("Step 0");
  expect(raw().spanId).toBe("step-0");
  await user.click(
    screen.getByRole("button", { name: "Support", exact: true }),
  );
  expect(raw()).toEqual(
    viewerTrace.spans.find((span) => span.spanId === "support"),
  );
});
test("returning to the parent restores the entered subagent as the selected parent row and announces the scope", async () => {
  const user = userEvent.setup();
  render(<TraceViewer trace={viewerTrace} />);
  await user.click(
    screen.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  );
  expect(screen.getByText("Viewing Research execution")).toHaveAttribute(
    "role",
    "status",
  );
  await user.click(
    screen.getByRole("button", { name: "Support", exact: true }),
  );
  const row = screen.getByRole("treeitem", { name: /^Subagent Research\b/ });
  expect(row).toHaveFocus();
  expect(row).toHaveAttribute("aria-selected", "true");
  expect(raw().spanId).toBe("research");
  await user.keyboard("{Enter}");
  expect(
    screen.getByText("Research", { selector: '[aria-current="location"]' }),
  ).toBeVisible();
  expect(raw().spanId).toBe("research-step");
});
test("keeps the explorer to type/name while the data header follows selection with aggregated step usage", async () => {
  const user = userEvent.setup();
  render(<TraceViewer trace={viewerTrace} />);
  expect(screen.getByRole("treeitem", { name: "Step 0" })).toHaveTextContent(
    /^Step 0$/,
  );
  expect(
    screen.getByRole("group", { name: "Selected span metrics" }),
  ).toHaveTextContent("1.50 s 170 tokens");
  await user.click(screen.getByRole("treeitem", { name: "Tool read_logs" }));
  expect(
    screen.getByRole("group", { name: "Selected span metrics" }),
  ).toHaveTextContent(/^420 ms$/);
});

test("shares selection and navigation between the tree and timeline", async () => {
  const user = userEvent.setup();
  render(
    <TraceViewer
      trace={viewerTrace}
      defaultSelectedSpanId="logs"
      resizable
      withTimeline
    >
      <TraceViewer.ViewSwitch />
      <TraceViewer.Path breadcrumbs={<TraceViewer.Breadcrumbs />} />
      <TraceViewer.ResizeHandle />
      <TraceViewer.Raw />
    </TraceViewer>,
  );

  const tree = screen.getByRole("button", { name: "Tree", exact: true });
  const timeline = screen.getByRole("button", {
    name: "Timeline",
    exact: true,
  });
  expect(tree).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("separator", { name: "Resize trace outline" }),
  ).toHaveAttribute("aria-orientation", "vertical");
  await user.tab();
  await user.click(tree);
  await user.keyboard("{ArrowRight}");
  expect(timeline).toHaveFocus();
  expect(tree).toHaveAttribute("aria-pressed", "true");
  await user.keyboard(" ");
  expect(timeline).toHaveAttribute("aria-pressed", "true");
  expect(tree).toHaveAttribute("aria-pressed", "false");
  await user.click(timeline);
  expect(timeline).toHaveAttribute("aria-pressed", "true");
  expect(
    screen.getByRole("separator", { name: "Resize timeline" }),
  ).toHaveAttribute("aria-orientation", "horizontal");
  const operation = screen.getByRole("button", { name: "read_logs 420 ms" });
  const step = screen.getByRole("button", { name: /^Step 0 [0-9]/ });
  const depth = (row) =>
    row
      .querySelector(".eve-lens-span-timeline-label")
      .style.getPropertyValue("--timeline-step-depth");
  expect(operation).toHaveAttribute("aria-pressed", "true");
  expect(operation).toHaveAccessibleDescription(/Tool\. In Step 0\./);
  expect(depth(operation)).toBe("1");
  expect(depth(step)).toBe("0");
  const skill = screen.getByRole("button", {
    name: "deployment_debugging 50 ms",
  });
  await user.click(skill);
  expect(skill).toHaveAttribute("aria-pressed", "true");
  await user.click(tree);
  expect(
    screen.getByRole("treeitem", { name: /deployment_debugging/ }),
  ).toHaveAttribute("aria-selected", "true");

  await user.click(timeline);
  const timelineRegion = () =>
    screen.getByRole("region", { name: "Span timing" });
  const firstTick = () =>
    timelineRegion().querySelector(".eve-lens-span-timeline-tick").textContent;
  const rootTick = firstTick();
  const subagent = screen.getByRole("button", {
    name: "Research 480 ms",
    exact: true,
  });
  expect(subagent).toHaveAccessibleDescription(/Opens agent execution/);
  expect(subagent.querySelector(".eve-lens-trace-open-icon")).toBeInTheDocument();
  expect(
    screen
      .getByRole("button", { name: "Delegate to Research 500 ms", exact: true })
      .querySelector(".eve-lens-trace-open-icon"),
  ).toBeNull();
  await user.click(subagent);
  expect(firstTick()).toBe("960");
  expect(
    screen.getByRole("button", { name: /^Step 0 [0-9]/ }),
  ).toHaveAccessibleDescription(/Starts at 960 ms/);
  const breadcrumbs = screen.getByRole("navigation", {
    name: "Agent execution ancestry",
  });
  expect(breadcrumbs).toHaveTextContent(/Support.*Research/);
  expect(screen.getByRole("button", { name: /^Step 0 [0-9]/ })).toHaveFocus();

  timelineRegion().focus();
  await user.keyboard("+");
  expect(timelineRegion()).toHaveAttribute("data-zoomed");
  await user.keyboard("0");
  expect(firstTick()).toBe("960");

  await user.click(
    screen.getByRole("button", { name: /^Source checking [0-9]/ }),
  );
  expect(firstTick()).toBe("1080");
  expect(
    screen.getByRole("button", { name: /^Step 0 [0-9]/ }),
  ).toHaveAccessibleDescription(/Starts at 1\.08 s/);

  await user.click(
    within(timelineRegion()).getByRole("button", { name: "Support" }),
  );
  expect(firstTick()).toBe(rootTick);
  expect(
    screen.getByRole("button", { name: /^Step 0 [0-9]/ }),
  ).toHaveAccessibleDescription(/Starts at 0 ms/);
});

test("closes span details, restores focus, and reopens from the same operation", async () => {
  const user = userEvent.setup();
  const onLocationChange = vi.fn();
  render(
    <TraceViewer
      trace={viewerTrace}
      defaultSelectedSpanId="logs"
      onLocationChange={onLocationChange}
      resizable
      withTimeline
    >
      <TraceViewer.ViewSwitch />
      <TraceViewer.Path breadcrumbs={<TraceViewer.Breadcrumbs />} />
      <TraceViewer.ResizeHandle />
      <TraceViewer.Raw />
    </TraceViewer>,
  );
  const close = () =>
    screen.getByRole("button", { name: "Close span inspector" });
  const inspector = () =>
    screen.queryByRole("region", { name: "Raw span inspector" });

  await user.click(
    screen.getByRole("button", { name: "Timeline", exact: true }),
  );
  const logs = screen.getByRole("button", { name: "read_logs 420 ms" });
  close().focus();
  await user.keyboard("{Enter}");
  expect(inspector()).toBeNull();
  expect(
    screen.queryByRole("separator", { name: "Resize timeline", exact: true }),
  ).toBeNull();
  expect(logs).toHaveFocus();
  expect(logs).toHaveAttribute("aria-pressed", "true");
  expect(onLocationChange).not.toHaveBeenCalled();

  await user.keyboard("{Enter}");
  expect(raw().spanId).toBe("logs");
  expect(
    screen.getByRole("separator", { name: "Resize timeline", exact: true }),
  ).toBeInTheDocument();

  await user.click(close());
  await user.click(screen.getByRole("button", { name: "Tree", exact: true }));
  expect(inspector()).toBeNull();
  await user.click(screen.getByRole("treeitem", { name: "Tool read_logs" }));
  expect(raw().spanId).toBe("logs");
});

test("a failed trace replaces both panes with a single retry and restores the viewer on recovery", async () => {
  const retry = vi.fn();
  const user = userEvent.setup();
  const { rerender } = render(
    <TraceViewer
      trace={viewerTrace}
      error="Could not load trace."
      onRetry={retry}
      withTimeline
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Could not load trace.");
  expect(screen.getByRole("alert")).toHaveAttribute("data-severity", "error");
  expect(screen.queryByRole("tree")).toBeNull();
  expect(screen.queryByRole("status")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalledOnce();
  rerender(<TraceViewer trace={viewerTrace} withTimeline />);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("tree")).toBeVisible();
  expect(raw().spanId).toBe("step-0");
});

test("empty and activation-only traces keep the toolbar without an empty split pane", () => {
  const header = <button>Open in tab</button>;
  const { rerender } = render(
    <TraceViewer header={header} trace={{ traceId: "empty", spans: [] }} />,
  );
  expect(screen.getByText("No spans recorded")).toBeVisible();
  expect(screen.getByRole("button", { name: "Open in tab" })).toBeVisible();
  expect(screen.queryByRole("tree")).toBeNull();
  const root = viewerTrace.spans.find((span) => span.spanId === "support");
  rerender(
    <TraceViewer header={header} trace={{ ...viewerTrace, spans: [root] }} />,
  );
  expect(raw().spanId).toBe("support");
  expect(screen.queryByRole("tree")).toBeNull();
  expect(screen.queryByRole("separator")).toBeNull();
  expect(screen.getByRole("button", { name: "Open in tab" })).toBeVisible();
});
