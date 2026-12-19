import React from "react";
import { expect, test, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HomePage } from "./HomePage";
import { previewAgents, previewTraces } from "./previewData";
import { tracePageTrace } from "../../test/traceViewerFixtures";

const props = {
  agents: previewAgents,
  traces: previewTraces,
};

async function newTab(user, name) {
  await user.click(screen.getByRole("button", { name: "New tab" }));
  await user.click(
    await screen.findByRole("button", {
      name: new RegExp(`^${name}`),
    }),
  );
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
}

test("the workbench shows all agents and keeps search local to each tab", async () => {
  const user = userEvent.setup();
  const onThemeChange = vi.fn();
  function Example() {
    const [theme, setTheme] = React.useState("light");
    return (
      <HomePage
        {...props}
        theme={theme}
        onThemeChange={(value, details) => {
          setTheme(value);
          onThemeChange(value, details);
        }}
      />
    );
  }
  render(<Example />);
  expect(
    screen.queryByRole("navigation", { name: "Workspace navigation" }),
  ).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("12 traces");
  const projectMenu = screen.getByRole("button", { name: "Project menu" });
  expect(screen.queryByRole("radio")).toBeNull();
  await user.click(projectMenu);
  expect(
    await screen.findByRole("menuitemradio", { name: "Light", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await user.click(
    screen.getByRole("menuitemradio", { name: "Dark", exact: true }),
  );
  expect(onThemeChange).toHaveBeenCalledWith("dark", expect.anything());
  const menu = screen.getByRole("menu", { name: "Project menu" });
  expect(menu).toBeVisible();
  expect(
    within(menu).getByRole("menuitemradio", { name: "Dark" }),
  ).toHaveAttribute("aria-checked", "true");
  await user.click(within(menu).getByRole("menuitemradio", { name: "Light" }));
  expect(onThemeChange).toHaveBeenCalledWith("light", expect.anything());
  expect(menu).toBeVisible();
  expect(
    within(menu).getByRole("menuitemradio", { name: "Light" }),
  ).toHaveAttribute("aria-checked", "true");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(projectMenu).toHaveFocus();
  await user.type(
    screen.getByRole("combobox", { name: "Search traces" }),
    "agent:research",
  );
  await user.keyboard("{Escape}");
  expect(screen.getByRole("status")).toHaveTextContent("4 traces");
  await newTab(user, "Open traces dashboard");
  expect(screen.getByRole("combobox", { name: "Search traces" })).toHaveValue(
    "",
  );
  expect(screen.getByRole("status")).toHaveTextContent("12 traces");
  await user.click(screen.getByRole("tab", { name: "Traces", exact: true }));
  expect(screen.getByRole("combobox", { name: "Search traces" })).toHaveValue(
    "agent:research",
  );
});

test("keeps the table beside the trace drawer before promoting its location into a closable tab", async () => {
  const user = userEvent.setup();
  const { container } = render(
    <HomePage
      {...props}
      traces={[tracePageTrace, ...previewTraces.slice(1)]}
      initialTraceAgentId="support"
      tracePresentation="tab"
    />,
  );
  const search = screen.getByRole("combobox", { name: "Search traces" });
  await user.type(search, "deployment");
  await user.keyboard("{Escape}");
  const resize = screen.getByRole("separator", {
    name: "Resize Session column",
  });
  resize.focus();
  await user.keyboard("{Home}");
  const width = resize.getAttribute("aria-valuenow");
  fireEvent.scroll(container.querySelector(".eve-lens-home-explorer"), {
    target: { scrollTop: 120 },
  });
  fireEvent.scroll(
    screen.getByRole("region", { name: "Recorded trace results" }),
    { target: { scrollLeft: 80, scrollTop: 75 } },
  );
  const operation = screen.getByRole("button", {
    name: /^Investigate deployment failure/,
  });
  operation.focus();
  await user.keyboard("{Enter}");
  expect(screen.getAllByRole("tab")).toHaveLength(1);
  expect(screen.getByRole("table")).toBeVisible();
  expect(
    screen.getByRole("complementary", { name: "Trace inspector" }),
  ).toHaveFocus();
  await user.click(
    screen.getByRole("treeitem", { name: /^Subagent Research\b/ }),
  );
  await user.click(
    screen.getByRole("button", { name: "Open in tab", exact: true }),
  );
  const traceTab = screen.getByRole("tab", {
    name: tracePageTrace.label,
    exact: true,
  });
  expect(traceTab).toHaveFocus();
  expect(traceTab).toHaveAttribute("aria-selected", "true");
  expect(traceTab.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  expect(
    screen.getByRole("heading", { name: tracePageTrace.label }),
  ).toBeVisible();
  const outlinePane = screen.getByRole("region", { name: "Trace outline" });
  const outline = within(outlinePane);
  const resizeOutline = screen.getByRole("separator", {
    name: "Resize trace outline",
  });
  expect(outlinePane).toContainElement(
    document.getElementById(resizeOutline.getAttribute("aria-controls")),
  );
  expect(
    outline.getByRole("navigation", { name: "Agent execution ancestry" }),
  ).toHaveTextContent("Support/Research");
  expect(outline.getByRole("tree", { name: "Execution path" })).toBeVisible();
  expect(
    outline.queryByRole("region", { name: "raw span JSON content" }),
  ).toBeNull();
  const stats = screen.getByLabelText("Trace stats");
  const copy = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const sessionCopy = within(stats).getByRole("button", {
    name: "Copy session ID fixt…port",
  });
  const traceCopy = within(stats).getByRole("button", {
    name: "Copy trace ID 1111…1111",
  });
  await user.click(sessionCopy);
  expect(copy).toHaveBeenLastCalledWith(tracePageTrace.primarySessionId);
  await user.click(traceCopy);
  expect(copy).toHaveBeenLastCalledWith(tracePageTrace.traceId);
  copy.mockRestore();
  await user.unhover(traceCopy);
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByRole("button", { name: "Back to traces" })).toBeNull();
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(
    JSON.parse(
      screen.getByRole("region", { name: "raw span JSON content" }).textContent,
    ).spanId,
  ).toBe("research-step");
  expect(
    screen.getByRole("navigation", { name: "Agent execution ancestry" }),
  ).toHaveTextContent("Support/Research");
  const code = screen.getByRole("region", { name: "raw span JSON content" });
  fireEvent.scroll(code, { target: { scrollTop: 70, scrollLeft: 15 } });
  await user.click(screen.getByRole("tab", { name: "Traces", exact: true }));
  expect(screen.getByRole("combobox", { name: "Search traces" })).toHaveValue(
    "deployment",
  );
  expect(
    screen.getByRole("separator", { name: "Resize Session column" }),
  ).toHaveAttribute("aria-valuenow", width);
  expect(container.querySelector(".eve-lens-home-explorer").scrollTop).toBe(120);
  expect(
    screen.getByRole("region", { name: "Recorded trace results" }).scrollLeft,
  ).toBe(80);
  expect(
    screen.getByRole("region", { name: "Recorded trace results" }).scrollTop,
  ).toBe(75);
  expect(
    screen.getByRole("complementary", { name: "Trace inspector" }),
  ).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Open in tab", exact: true }),
  );
  expect(screen.getAllByRole("tab")).toHaveLength(2);
  expect(traceTab).toHaveFocus();
  expect(
    screen.getByRole("navigation", { name: "Agent execution ancestry" }),
  ).toHaveTextContent("Support/Research");
  expect(code).toHaveTextContent('"spanId": "research-step"');
  expect(code.scrollTop).toBe(70);
  expect(code.scrollLeft).toBe(15);
  await user.keyboard("{Delete}");
  expect(screen.queryByRole("tab", { name: tracePageTrace.label })).toBeNull();
  expect(
    screen.getByRole("tab", { name: "Traces", exact: true }),
  ).toHaveFocus();
  expect(screen.getByRole("table")).toBeVisible();
});

test("evicts the oldest trace panel and restores its view state on revisit", async () => {
  const user = userEvent.setup();
  const traces = Array.from({ length: 4 }, (_, index) => ({
    ...tracePageTrace,
    traceId: String(index + 1).repeat(32),
    label: `Trace fixture ${index + 1}`,
  }));
  const source = {
    search: vi.fn(async () => ({
      results: traces.map(({ spans, ...trace }) => ({ trace, matches: [] })),
      total: traces.length,
      nextCursor: null,
    })),
    trace: vi.fn(async ({ traceId }) =>
      traces.find((trace) => trace.traceId === traceId),
    ),
  };
  render(<HomePage {...props} dataSource={source} tracePresentation="tab" />);

  const tab = (trace) => screen.getByRole("tab", { name: trace.label });
  const panel = (trace) =>
    document.getElementById(tab(trace).getAttribute("aria-controls"));
  const open = async (trace) => {
    await user.click(screen.getByRole("tab", { name: "Traces", exact: true }));
    await user.click(await screen.findByRole("button", { name: trace.label }));
    const drawer = screen.getByRole("complementary", {
      name: "Trace inspector",
    });
    await within(drawer).findByRole("tree", { name: "Execution path" });
    await user.click(
      within(drawer).getByRole("button", { name: "Open in tab" }),
    );
  };

  const [first, second, third, fourth] = traces;
  await open(first);
  const firstPanel = panel(first);
  const step = () => screen.getByRole("treeitem", { name: "Step 1" });
  step().focus();
  await user.keyboard("{ArrowLeft}");
  expect(step()).toHaveAttribute("aria-expanded", "false");
  await user.click(
    screen.getByRole("treeitem", { name: /^Subagent Research/ }),
  );
  const outline = () => firstPanel.querySelector('[data-trace-surface="path"]');
  const model = within(outline()).getByRole("treeitem", {
    name: /fixture-model/,
  });
  await user.click(model);
  const raw = () =>
    screen.getByRole("region", { name: "raw span JSON content" });
  const firstRaw = raw();
  fireEvent.scroll(outline(), { target: { scrollTop: 60, scrollLeft: 8 } });
  fireEvent.scroll(firstRaw, { target: { scrollTop: 70, scrollLeft: 15 } });
  await user.click(
    screen.getByRole("button", { name: "Timeline", exact: true }),
  );
  fireEvent.scroll(outline(), { target: { scrollTop: 90, scrollLeft: 0 } });

  await open(second);
  const secondViewer = panel(second).querySelector(
    '[aria-label="Trace details"]',
  );
  await open(third);
  await open(fourth);
  expect(source.trace).toHaveBeenCalledTimes(4);
  expect(panel(first)).toBe(firstPanel);
  expect(firstPanel).toBeEmptyDOMElement();
  expect(secondViewer).toBeInTheDocument();

  await user.click(tab(first));
  const restoredRaw = await screen.findByRole("region", {
    name: "raw span JSON content",
  });
  expect(source.trace).toHaveBeenCalledTimes(5);
  expect(source.trace).toHaveBeenLastCalledWith(
    expect.objectContaining({ traceId: first.traceId }),
  );
  expect(tab(first)).toHaveFocus();
  expect(firstRaw).not.toBeInTheDocument();
  expect(JSON.parse(restoredRaw.textContent).spanId).toBe("research-model");
  expect(
    screen.getByRole("navigation", { name: "Agent execution ancestry" }),
  ).toHaveTextContent("Support/Research");
  expect(
    screen.getByRole("button", { name: "Timeline", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("region", { name: "Span timing" })).toBeVisible();
  expect(outline().scrollTop).toBe(90);
  await user.click(screen.getByRole("button", { name: "Tree", exact: true }));
  expect(outline().scrollTop).toBe(60);
  expect(outline().scrollLeft).toBe(8);
  expect(restoredRaw.scrollTop).toBe(70);
  expect(restoredRaw.scrollLeft).toBe(15);
  const ancestry = screen.getByRole("navigation", {
    name: "Agent execution ancestry",
  });
  await user.click(
    within(ancestry).getByRole("button", { name: "Support", exact: true }),
  );
  expect(step()).toHaveAttribute("aria-expanded", "false");
});

test("closing the drawer returns focus to its table row and selecting another row changes inspection", async () => {
  const user = userEvent.setup();
  render(
    <HomePage
      {...props}
      traces={[tracePageTrace, ...previewTraces.slice(1)]}
      initialTraceAgentId="support"
      tracePresentation="tab"
    />,
  );
  const first = screen.getByRole("button", {
    name: tracePageTrace.label,
    exact: true,
  });
  await user.click(first);
  expect(
    screen.getByRole("complementary", { name: "Trace inspector" }),
  ).toHaveFocus();
  await user.click(
    screen.getByRole("button", {
      name: "Inspect agent configuration",
      exact: true,
    }),
  );
  expect(screen.getByRole("complementary")).toHaveAttribute(
    "aria-description",
    "Inspect agent configuration",
  );
  const toolbar = screen.getByRole("toolbar", { name: "Trace panel actions" });
  within(toolbar).getByRole("button", { name: "Open in tab" }).focus();
  await user.keyboard("{ArrowRight}");
  expect(
    within(toolbar).getByRole("button", { name: "Close trace inspector" }),
  ).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(
    screen.getByRole("button", {
      name: "Inspect agent configuration",
      exact: true,
    }),
  ).toHaveFocus();
});

test("trace tabs share the project strip and do not consume explorer numbering", async () => {
  const user = userEvent.setup();
  render(
    <HomePage
      {...props}
      traces={[tracePageTrace, ...previewTraces.slice(1)]}
      initialTraceAgentId="support"
      tracePresentation="tab"
    />,
  );
  await user.click(
    screen.getByRole("button", { name: tracePageTrace.label, exact: true }),
  );
  await user.click(
    screen.getByRole("button", { name: "Open in tab", exact: true }),
  );
  await user.click(screen.getByRole("tab", { name: "Traces", exact: true }));
  expect(screen.getByRole("table")).toBeVisible();
  await user.click(screen.getByRole("tab", { name: tracePageTrace.label }));
  expect(
    screen.getByRole("tab", { name: tracePageTrace.label }),
  ).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("region", { name: "Trace viewer" })).toBeVisible();
  await newTab(user, "Open traces dashboard");
  expect(
    screen.getByRole("tab", { name: "Traces 2", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
});

test("each tab contains its own title below the tab strip", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} initialTraceAgentId="support" />);
  expect(
    within(
      screen.getByRole("tabpanel", { name: "Traces", exact: true }),
    ).getByRole("heading", { level: 1, name: "Workspace traces" }),
  ).toBeVisible();
  await newTab(user, "Open traces dashboard");
  expect(
    within(
      screen.getByRole("tabpanel", { name: "Traces 2", exact: true }),
    ).getByRole("heading", { level: 1, name: "Workspace traces" }),
  ).toBeVisible();
  expect(
    screen.getAllByRole("heading", { level: 1, name: "Workspace traces" }),
  ).toHaveLength(1);
  await newTab(user, "New Chat");
  expect(
    within(
      screen.getByRole("tabpanel", { name: "Playground 1", exact: true }),
    ).queryByRole("heading", { level: 1, name: "Playground 1" }),
  ).toBeNull();
});

test("tabs retain independent explorers and restore inspector state without stealing tab focus", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} initialTraceAgentId="support" />);
  const list = screen.getByRole("tablist", { name: "Workbench tabs" });
  expect(
    within(list).getByRole("tab", { name: "Traces", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  expect(screen.queryByRole("button", { name: "All agents" })).toBeNull();
  const search = screen.getByRole("combobox", { name: "Search traces" });
  await user.type(search, "deployment");
  await user.keyboard("{Escape}");
  await user.click(
    screen.getByRole("button", { name: /^Investigate deployment failure/ }),
  );
  await user.click(
    screen.getByRole("treeitem", { name: "Read deployment logs" }),
  );
  const resize = screen.getByRole("separator", {
    name: "Resize Session column",
  });
  resize.focus();
  await user.keyboard("{Home}");
  await newTab(user, "Open traces dashboard");
  const second = within(list).getByRole("tab", { name: "Traces 2" });
  await waitFor(() => expect(second).toHaveFocus());
  expect(screen.getByRole("combobox", { name: "Search traces" })).toHaveValue(
    "",
  );
  expect(screen.getByRole("status")).toHaveTextContent("4 traces · Support");
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(search).not.toBeInTheDocument();
  await user.click(
    within(list).getByRole("tab", { name: "Traces", exact: true }),
  );
  expect(
    within(list).getByRole("tab", { name: "Traces", exact: true }),
  ).toHaveFocus();
  expect(screen.getByRole("combobox", { name: "Search traces" })).toHaveValue(
    "deployment",
  );
  expect(
    screen.getByRole("separator", { name: "Resize Session column" }),
  ).toHaveAttribute("aria-valuenow", "128");
  expect(
    screen.getByRole("treeitem", { name: "Read deployment logs" }),
  ).toHaveAttribute("aria-selected", "true");
  await newTab(user, "New Chat");
  expect(
    screen.getByRole("region", { name: "Playground preview" }),
  ).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
  await user.click(
    within(list).getByRole("tab", { name: "Traces", exact: true }),
  );
  expect(screen.getByRole("tab", { name: "Traces 2" })).toBeVisible();
  expect(
    screen.getByRole("treeitem", { name: "Read deployment logs" }),
  ).toHaveAttribute("aria-selected", "true");
});

test("tab closure picks the right then left neighbor, preserves inactive selection and never closes the pinned tab", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} initialTraceAgentId="support" />);
  await newTab(user, "Open traces dashboard");
  await newTab(user, "New Chat");
  await user.click(screen.getByRole("tab", { name: "Traces 2" }));
  await user.keyboard("{Delete}");
  const playground = screen.getByRole("tab", { name: "Playground 1" });
  expect(playground).toHaveAttribute("aria-selected", "true");
  expect(playground).toHaveFocus();
  await newTab(user, "Open traces dashboard");
  await user.click(screen.getByRole("button", { name: "Close Playground 1" }));
  expect(screen.getByRole("tab", { name: "Traces 3" })).toHaveFocus();
  expect(screen.getByRole("tab", { name: "Traces 3" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await user.click(screen.getByRole("button", { name: "Close Traces 3" }));
  expect(
    screen.getByRole("tab", { name: "Traces", exact: true }),
  ).toHaveFocus();
  await user.keyboard("{Delete}");
  expect(
    screen.getByRole("tab", { name: "Traces", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  expect(
    screen.queryByRole("button", { name: "Close Traces", exact: true }),
  ).toBeNull();
});

test("closing a pending explorer aborts its request; playground previews make no session requests", async () => {
  const user = userEvent.setup();
  let resolve;
  const response = {
    results: [{ trace: previewTraces[0], matches: [] }],
    total: 1,
  };
  const source = {
    search: vi
      .fn()
      .mockResolvedValueOnce(response)
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      ),
    createSession: vi.fn(),
  };
  render(
    <HomePage {...props} dataSource={source} initialTraceAgentId="support" />,
  );
  await screen.findByRole("button", { name: previewTraces[0].label });
  await newTab(user, "Open traces dashboard");
  await waitFor(() => expect(source.search).toHaveBeenCalledTimes(2));
  const pending = source.search.mock.calls[1][0];
  expect(pending.agentId).toBe("support");
  await user.click(screen.getByRole("button", { name: "Close Traces 2" }));
  expect(pending.signal.aborted).toBe(true);
  await act(async () => resolve({ ...response, results: [] }));
  expect(
    screen.getByRole("button", { name: previewTraces[0].label }),
  ).toBeVisible();
  expect(source.search).toHaveBeenCalledTimes(2);
  await newTab(user, "New Chat");
  expect(source.search).toHaveBeenCalledTimes(2);
  expect(source.createSession).not.toHaveBeenCalled();
});

test("starts on all agents’ traces and searches across operations, agents and IDs", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} />);
  expect(
    screen.getByRole("heading", { level: 1, name: "Workspace traces" }),
  ).toBeVisible();
  expect(screen.queryByText("Staging · simulated data")).toBeNull();
  expect(
    within(screen.getByRole("main", { name: "Trace workbench" })).queryByText(
      "Staging workspace",
    ),
  ).toBeNull();
  expect(screen.getByRole("status")).toHaveTextContent("12 traces");
  const search = screen.getByRole("combobox", { name: "Search traces" });
  await user.type(search, "rollback");
  await user.keyboard("{Escape}");
  expect(
    screen.getByRole("button", { name: /Verify the rollback configuration/ }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Investigate deployment failure" }),
  ).toBeNull();
  await user.clear(search);
  await user.type(search, "research");
  await user.keyboard("{Escape}");
  expect(screen.getByRole("status")).toHaveTextContent("4 traces");
  await user.clear(search);
  await user.type(search, previewTraces[0].traceId);
  await user.keyboard("{Escape}");
  expect(screen.getByRole("status")).toHaveTextContent("1 trace");
});

test("combines agent scope with search filters and can recover from no results", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} initialTraceAgentId="support" />);
  expect(screen.getByRole("status")).toHaveTextContent("4 traces · Support");
  const search = screen.getByRole("combobox", { name: "Search traces" });
  expect(screen.queryByRole("combobox", { name: "Outcome" })).toBeNull();
  await user.type(search, "has:error{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent("1 trace · Support");
  expect(
    screen.getByRole("button", { name: /^Investigate deployment failure/ }),
  ).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Prepare an incident response" }),
  ).toBeNull();
  await user.click(
    screen.getByRole("button", { name: "Remove has:error filter" }),
  );
  expect(search).toHaveValue("");
  expect(screen.getByRole("status")).toHaveTextContent("4 traces · Support");
  const table = screen.getByRole("table", { name: "Recorded traces" });
  await user.type(search, "not a recorded operation");
  await user.keyboard("{Escape}");
  expect(screen.getByRole("table", { name: "Recorded traces" })).toBe(table);
  expect(
    within(table).getByRole("columnheader", { name: "Time" }),
  ).toBeVisible();
  expect(
    within(table).getByRole("cell", { name: /No matching traces/ }),
  ).toHaveAttribute(
    "colspan",
    String(within(table).getAllByRole("columnheader").length),
  );
  expect(screen.queryByRole("note")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(search).not.toHaveAttribute("aria-invalid", "true");
  const trySearch = within(table).getByRole("button", {
    name: "Try a different search",
  });
  trySearch.focus();
  await user.keyboard("{Enter}");
  expect(search).toHaveFocus();
  expect(search).toHaveValue("not a recorded operation");
  const suggestions = screen.getByRole("listbox", {
    name: "Search suggestions",
  });
  expect(within(suggestions).getAllByRole("option").length).toBeGreaterThan(0);
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).toBeNull();
  await user.click(
    within(table).getByRole("button", { name: "Clear filters" }),
  );
  expect(search).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("4 traces · Support");
  expect(screen.getByRole("combobox", { name: "Search traces" })).toHaveValue(
    "",
  );
});

test("opens captured spans without leaving the results and restores focus on close", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} />);
  const trigger = screen.getByRole("button", {
    name: "Investigate deployment failure",
  });
  await user.click(trigger);
  const inspector = screen.getByRole("complementary", {
    name: "Execution inspector",
  });
  expect(inspector).toHaveFocus();
  expect(screen.getByRole("table", { name: "Recorded traces" })).toBeVisible();
  await user.click(
    within(inspector).getByRole("treeitem", { name: "Read deployment logs" }),
  );
  expect(
    within(inspector).getByRole("region", { name: "Span details" }),
  ).toHaveTextContent("Permission denied (sample).");
  await user.click(within(inspector).getByRole("tab", { name: "Summary" }));
  expect(
    within(inspector).getByRole("region", { name: "Trace summary" }),
  ).toHaveTextContent(previewTraces[0].traceId);
  await user.click(
    within(inspector).getByRole("button", { name: "Close inspector" }),
  );
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(trigger).toHaveFocus();
});

test("filtering to another agent clears the inspected execution", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} />);
  await user.click(
    screen.getByRole("button", { name: "Investigate deployment failure" }),
  );
  await user.type(
    screen.getByRole("combobox", { name: "Search traces" }),
    "agent:research",
  );
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("complementary")).toBeNull();
  expect(
    screen.getByRole("button", {
      name: /^Find references for the retry policy/,
    }),
  ).toBeVisible();
});

test("removing a trace from the data clears selection even if the trace later returns", async () => {
  const user = userEvent.setup();
  const { rerender } = render(<HomePage {...props} />);
  await user.click(
    screen.getByRole("button", { name: "Investigate deployment failure" }),
  );
  rerender(<HomePage {...props} traces={previewTraces.slice(1)} />);
  expect(screen.queryByRole("complementary")).toBeNull();
  rerender(<HomePage {...props} />);
  expect(screen.queryByRole("complementary")).toBeNull();
});

test("always orders newest first and distinguishes empty/loading/error states", async () => {
  const user = userEvent.setup();
  const { rerender } = render(
    <HomePage
      {...props}
      traces={[
        {
          ...previewTraces[0],
          traceId: "unknown-time",
          label: "Missing timing",
          startedAt: undefined,
        },
        ...previewTraces,
      ]}
    />,
  );
  const rows = () =>
    within(screen.getByRole("table", { name: "Recorded traces" }))
      .getAllByRole("row")
      .slice(1);
  expect(
    screen.queryByRole("button", { name: "Duration", exact: true }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Time", exact: true }),
  ).toBeNull();
  expect(screen.getByRole("columnheader", { name: /Time/ })).toHaveAttribute(
    "aria-sort",
    "descending",
  );
  const newest = [...previewTraces].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  )[0];
  expect(rows()[0]).toHaveTextContent(newest.label);
  expect(rows().at(-1)).toHaveTextContent("Missing timing");
  rerender(<HomePage {...props} traces={[]} />);
  expect(screen.getByText("No traces yet.")).toBeVisible();
  rerender(<HomePage {...props} traces={[]} loading />);
  expect(screen.getByText("Loading results…")).toBeVisible();
  expect(screen.queryByText("No traces yet.")).toBeNull();
  const retry = vi.fn();
  rerender(
    <HomePage
      {...props}
      traces={[]}
      error="Trace storage unavailable"
      onRefresh={retry}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalledOnce();
});

test("structured results use the standard operation title and open the matching span", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} initialQuery={'output:"ECONNRESET"'} />);
  expect(screen.getByRole("status")).toHaveTextContent("2 traces");
  const operation = screen.getByRole("button", {
    name: "Check production deployment health",
    exact: true,
  });
  await user.click(operation);
  const inspector = screen.getByRole("complementary");
  expect(
    within(inspector).getByRole("treeitem", { name: "Read deployment status" }),
  ).toHaveAttribute("aria-selected", "true");
  const evidence = within(inspector).getByRole("region", {
    name: "Search match evidence",
  });
  expect(evidence).toHaveTextContent("gen_ai.tool.call.result");
  expect(evidence.querySelector("mark")).toHaveTextContent("ECONNRESET");
  await user.click(
    within(inspector).getByRole("button", { name: "Close inspector" }),
  );
  expect(operation).toHaveFocus();
  await user.click(
    screen.getByRole("button", { name: 'Remove output:"ECONNRESET" filter' }),
  );
  expect(screen.getByRole("combobox", { name: "Search traces" })).toHaveValue(
    "",
  );
  expect(screen.getByRole("status")).toHaveTextContent("12 traces");
});

test("query errors are recoverable and history search explicitly includes copied input", async () => {
  const user = userEvent.setup();
  render(<HomePage {...props} initialQuery="duration:soon" />);
  expect(
    screen.getByRole("combobox", { name: "Search traces" }),
  ).toHaveAccessibleDescription(/Invalid duration. Try duration:>3s/);
  expect(screen.queryByRole("table")).toBeNull();
  const input = screen.getByRole("combobox", { name: "Search traces" });
  await user.clear(input);
  await user.type(input, 'context:"deploy preview"');
  await user.keyboard("{Enter}");
  expect(screen.getByRole("status")).toHaveTextContent("2 traces");
  const results = screen.getByRole("region", { name: "Trace explorer" });
  const warning = within(results).getByRole("note");
  expect(warning).toHaveTextContent(/has no captured content/);
  expect(warning).toHaveAttribute("data-severity", "warning");
  expect(input).not.toHaveAttribute("aria-invalid", "true");
  await user.clear(input);
  expect(screen.queryByRole("note")).toBeNull();
  await user.click(input);
  expect(
    within(screen.getByRole("group", { name: "Recent queries" })).getByRole(
      "option",
      {
        name: 'context:"deploy preview"',
      },
    ),
  ).toBeVisible();
});

test("live refresh preserves the mounted table, column widths, focus and inspector even beyond the first page", async () => {
  const user = userEvent.setup();
  const trace = previewTraces[0];
  const { spans, ...summary } = trace;
  const response = {
    results: [{ trace: summary, matches: [] }],
    total: 1,
    nextCursor: null,
  };
  let completeRefresh;
  const source = {
    search: vi
      .fn()
      .mockResolvedValueOnce(response)
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            completeRefresh = resolve;
          }),
      )
      .mockResolvedValue(response),
    trace: vi.fn().mockResolvedValue({ spans }),
  };
  render(
    <HomePage {...props} dataSource={source} initialTraceAgentId="support" />,
  );
  await user.click(await screen.findByRole("button", { name: trace.label }));
  const inspector = screen.getByRole("complementary", {
    name: "Execution inspector",
  });
  const child = await within(inspector).findByRole("treeitem", {
    name: "Read deployment logs",
  });
  await user.click(child);
  const table = screen.getByRole("table", { name: "Recorded traces" });
  const resize = screen.getByRole("separator", {
    name: "Resize Session column",
  });
  resize.focus();
  await user.keyboard("{Home}");
  const width = resize.getAttribute("aria-valuenow");
  expect(width).toBe("128");
  await user.click(
    screen.getByRole("button", { name: "Refresh", exact: true }),
  );
  resize.focus();
  await waitFor(() => expect(source.search).toHaveBeenCalledTimes(2));
  expect(screen.getByRole("table", { name: "Recorded traces" })).toBe(table);
  expect(child).toHaveAttribute("aria-selected", "true");
  expect(resize).toHaveFocus();

  await act(async () =>
    completeRefresh({
      ...response,
      results: [
        {
          trace: { ...summary, traceId: "newer", label: "Newer execution" },
          matches: [],
        },
      ],
    }),
  );
  expect(screen.getByRole("table", { name: "Recorded traces" })).toBe(table);
  expect(resize).toHaveAttribute("aria-valuenow", width);
  expect(resize).toHaveFocus();
  expect(child).toHaveAttribute("aria-selected", "true");
  expect(inspector).toBeVisible();
  expect(source.trace).toHaveBeenCalledTimes(1);
  const search = screen.getByRole("combobox", { name: "Search traces" });
  await user.type(search, "tool:");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("table")).toBeNull();
  expect(screen.queryByRole("complementary")).toBeNull();
  await user.clear(search);
  await user.keyboard("{Escape}");
  await screen.findByRole("table", { name: "Recorded traces" });
  expect(
    screen.getByRole("separator", { name: "Resize Session column" }),
  ).toHaveAttribute("aria-valuenow", width);
});

test("live autocomplete uses summary tools and inventory agents while the query is incomplete", async () => {
  const user = userEvent.setup();
  const source = {
    search: vi.fn().mockResolvedValue({
      results: [
        {
          trace: {
            ...previewTraces[0],
            spans: undefined,
            toolNames: ["read_logs"],
          },
          matches: [],
        },
      ],
      total: 1,
    }),
  };
  render(
    <HomePage {...props} dataSource={source} initialTraceAgentId="support" />,
  );
  await screen.findByRole("button", { name: previewTraces[0].label });
  const search = screen.getByRole("combobox", { name: "Search traces" });
  await user.type(search, "tool:");
  expect(screen.getByRole("option", { name: /tool:read_logs/ })).toBeVisible();
  await user.clear(search);
  await user.type(search, "agent:");
  expect(screen.getByRole("option", { name: /agent:Support/ })).toBeVisible();
  await user.keyboard("{Escape}");
});

test("plus immediately opens a closable Home and choosing a view replaces it without opening another tab", async () => {
  const user = userEvent.setup(),
    dataSource = {
      search: vi.fn().mockResolvedValue({ results: [], nextCursor: null }),
      reloads: vi.fn().mockResolvedValue({ reloads: [] }),
    };
  render(<HomePage {...props} dataSource={dataSource} />);
  await waitFor(() => expect(dataSource.search).toHaveBeenCalled());
  const requests = dataSource.search.mock.calls.length;
  const plus = screen.getByRole("button", { name: "New tab" });
  plus.focus();
  await user.keyboard("{Enter}");
  const home = screen.getByRole("tab", { name: "+ New Tab", exact: true });
  expect(home).toHaveFocus();
  expect(home).toHaveAttribute("aria-selected", "true");
  expect(
    screen.getByRole("tabpanel", { name: "+ New Tab", exact: true }),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: /^Open traces dashboard/ }),
  ).toBeVisible();
  expect(screen.queryByRole("menu")).toBeNull();
  expect(dataSource.search).toHaveBeenCalledTimes(requests);
  const id = home.id;
  await user.click(
    screen.getByRole("button", { name: /^Open traces dashboard/ }),
  );
  const traces = screen.getByRole("tab", { name: "Traces 2", exact: true });
  expect(traces.id).toBe(id);
  expect(traces).toHaveFocus();
  expect(screen.getAllByRole("tab")).toHaveLength(2);
  expect(
    screen.queryByRole("tab", { name: "+ New Tab", exact: true }),
  ).toBeNull();
  await user.click(plus);
  await user.click(
    screen.getByRole("button", { name: "Close + New Tab", exact: true }),
  );
  expect(
    screen.getByRole("tab", { name: "Traces 2", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
});

test("the Dashboard action returns from a missing trace to the trace search", async () => {
  const user = userEvent.setup();
  render(
    <HomePage
      {...props}
      tracePresentation="tab"
      startupTrace={{
        route: { view: "trace", agent: "support", trace: "a".repeat(32) },
        detail: {
          error: "Trace no longer available",
          unavailable: true,
        },
      }}
    />,
  );
  const notice = await screen.findByRole("alert");
  expect(notice).toHaveAttribute("data-severity", "neutral");
  expect(notice).toHaveTextContent("Trace no longer available");
  expect(notice).not.toHaveTextContent("404");
  await user.click(within(notice).getByRole("button", { name: "Dashboard" }));
  expect(
    await screen.findByRole("combobox", { name: "Search traces" }),
  ).toBeVisible();
});

test("a missing trace drawer can close or refresh the dashboard without retrying the missing trace", async () => {
  const user = userEvent.setup();
  const trace = previewTraces[0];
  const dataSource = {
    search: vi
      .fn()
      .mockResolvedValue({ results: [{ trace, matches: [] }], total: 1 }),
    trace: vi
      .fn()
      .mockRejectedValue(Object.assign(new Error("Missing"), { status: 404 })),
  };
  render(
    <HomePage
      agents={previewAgents}
      dataSource={dataSource}
      tracePresentation="tab"
    />,
  );
  const operation = await screen.findByRole("button", { name: trace.label });
  await user.click(operation);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Trace no longer available",
  );
  expect(screen.getByRole("alert")).toHaveAttribute("data-severity", "neutral");
  expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Close drawer" }));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(operation).toHaveFocus();
  await user.click(operation);
  const notice = await screen.findByRole("alert");
  expect(notice).not.toHaveTextContent("404");
  const queries = dataSource.search.mock.calls.length;
  await user.click(within(notice).getByRole("button", { name: "Refresh" }));
  await waitFor(() =>
    expect(dataSource.search).toHaveBeenCalledTimes(queries + 1),
  );
  expect(screen.queryByRole("alert")).toBeNull();
  expect(dataSource.trace).toHaveBeenCalledTimes(2);
});

test("pagination retries the same cursor once without losing existing traces", async () => {
  const user = userEvent.setup();
  const [first, second] = previewTraces;
  const page = (trace, nextCursor) => ({
    results: [{ trace, matches: [] }],
    total: 2,
    nextCursor,
  });
  const search = vi
    .fn()
    .mockResolvedValueOnce(page(first, "next"))
    .mockRejectedValueOnce(new Error("Could not load more traces."))
    .mockResolvedValueOnce(page(second, null));
  render(<HomePage agents={previewAgents} dataSource={{ search }} />);
  await user.click(await screen.findByRole("button", { name: "Load more" }));
  expect(await screen.findByText("Could not load more traces.")).toBeVisible();
  expect(screen.getByRole("button", { name: first.label })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  const retry = screen.getByRole("button", { name: "Retry" });
  expect(retry.closest('[role="status"]')).toHaveTextContent(
    "Could not load more traces.",
  );
  expect(retry).toHaveAccessibleDescription("Could not load more traces.");
  await user.click(retry);
  expect(
    await screen.findByRole("button", { name: second.label }),
  ).toBeVisible();
  expect(search.mock.calls.map(([request]) => request.cursor)).toEqual([
    undefined,
    "next",
    "next",
  ]);
  expect(screen.queryByText("Could not load more traces.")).toBeNull();
});
