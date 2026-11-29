import React, { useRef, useState } from "react";
import { TraceTable } from "./TraceTable";
import { trace } from "../../test/fixtures";
import { traceHistory, observedReloads } from "../../test/fixtures";
import { Button } from "../Button/Button";
import "./InlineEllipsisExperiment.css";

export default { title: "Workbench/TraceTable", component: TraceTable };

const hierarchyTraces = [
  {
    ...trace,
    traceId: "hierarchy-1",
    label: "Investigate deployment failure",
    primaryAgentName: "Support",
    primarySessionId: "wrun_fixture_support_session_001",
    startedAt: "2026-11-20T18:40:00Z",
    errorSpanCount: 0,
    inputTokens: 177802,
    outputTokens: 2566,
    costUsd: 0.0112346,
    stepCount: 13,
  },
  {
    ...trace,
    traceId: "hierarchy-2",
    label: "Inspect agent configuration",
    primaryAgentName: "Support",
    primarySessionId: "wrun_fixture_support_session_001",
    startedAt: "2026-11-20T18:38:29Z",
    durationMs: 1240,
    errorSpanCount: 0,
    inputTokens: 3128,
    outputTokens: 80,
    costUsd: 0.0003,
    stepCount: 3,
    usageCoverage: { inputTokens: 2, outputTokens: 2, costUsd: 1 },
  },
  {
    ...trace,
    traceId: "hierarchy-3",
    label: "Read customer configuration",
    primaryAgentName: "Research",
    primarySessionId: "wrun_fixture_research_session_002",
    startedAt: "2026-11-20T18:34:50Z",
    durationMs: 540,
    errorSpanCount: 0,
    inputTokens: 2480,
    outputTokens: 0,
    costUsd: 0,
    stepCount: 1,
  },
  {
    ...trace,
    traceId: "hierarchy-4",
    label: "Fetch deployment logs",
    primaryAgentName: "Support",
    primarySessionId: "wrun_fixture_support_session_001",
    startedAt: "2026-11-20T18:31:11Z",
    durationMs: 27340,
    inputTokens: 40899,
    outputTokens: 848,
    costUsd: 0.002359,
    stepCount: 7,
  },
  {
    ...trace,
    traceId: "hierarchy-5",
    label: "Summarize findings and prepare the incident report",
    primaryAgentName: "Research",
    primarySessionId: "wrun_fixture_research_session_002",
    startedAt: "2026-11-19T23:58:09Z",
    durationMs: 11330,
    errorSpanCount: 0,
    inputTokens: 3129,
    outputTokens: 1350,
    costUsd: 0.000795,
    stepCount: 2,
  },
  {
    traceId: "hierarchy-6",
    label: "Trace with incomplete telemetry",
    startedAt: "2026-11-19T23:57:00Z",
    primaryAgentName: "Support",
  },
];

export const HierarchyMockup = {
  parameters: {
    docs: {
      description: {
        story:
          "Synthetic traces comparing the current table with a quieter hierarchy inspired by Vercel logs. Quiet rows use softer stripes, 300-weight data text, compact local 24-hour timestamps, subdued date/session context, and unfilled status labels. Headers retain medium weight. Recorded errors tint the entire row and retain their tint on hover; blue selection takes precedence. Compact rows and monospace data are independent switches. Column widths and recorded values remain shared. Use the theme toolbar to compare both themes; select rows and resize columns in either treatment.",
      },
    },
  },
  render: function Example() {
    const [appearance, setAppearance] = useState("quiet");
    const [compact, setCompact] = useState(true);
    const [monospace, setMonospace] = useState(true);
    const [selected, setSelected] = useState();
    return (
      <div style={{ display: "grid", gap: "var(--even-space-gap-group)" }}>
        <div
          role="group"
          aria-label="Table appearance comparison"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--even-space-gap-related)",
          }}
        >
          {[
            ["default", "Current"],
            ["quiet", "Quieter"],
          ].map(([value, label]) => (
            <Button
              key={value}
              size="compact"
              variant={appearance === value ? "primary" : "secondary"}
              aria-pressed={appearance === value}
              onClick={() => setAppearance(value)}
            >
              {label}
            </Button>
          ))}
          <Button
            size="compact"
            variant={compact ? "primary" : "secondary"}
            aria-pressed={compact}
            onClick={() => setCompact(!compact)}
          >
            Compact rows
          </Button>
          <Button
            size="compact"
            variant={monospace ? "primary" : "secondary"}
            aria-pressed={monospace}
            onClick={() => setMonospace(!monospace)}
          >
            Monospace data
          </Button>
          <Button
            variant="ghost"
            size="compact"
            disabled={!selected}
            onClick={() => setSelected(undefined)}
          >
            Clear selection
          </Button>
        </div>
        <p style={{ margin: 0, color: "var(--even-text-secondary)" }}>
          Simulated traces · Compare appearance, density, and typography
          independently.
        </p>
        <TraceTable
          traces={hierarchyTraces}
          appearance={appearance}
          density={compact ? "compact" : "comfortable"}
          typography={monospace ? "mono" : "mixed"}
          selectedTraceId={selected}
          onSelectTrace={setSelected}
        />
      </div>
    );
  },
};

export const Default = {
  parameters: {
    docs: {
      description: {
        story:
          "Hover the header row to reveal subtle column-resize dividers. Hover or drag a handle to emphasize it; keyboard focus reveals it without a pointer.",
      },
    },
  },
  render: function Example() {
    const [value, setValue] = useState("");
    return (
      <TraceTable
        traces={[trace, { traceId: "b", label: "Unknown execution" }]}
        selectedTraceId={value}
        onSelectTrace={setValue}
        onSortChange={() => {}}
      />
    );
  },
};

export const Empty = {
  render: function Example() {
    return <TraceTable traces={[]} />;
  },
};

export const RecordedMetrics = {
  render: function Example() {
    const [selected, setSelected] = useState();
    return (
      <TraceTable
        traces={[
          {
            ...trace,
            primaryAgentName: "Support",
            primarySessionId: "wrun_fixture_support_session_001",
            inputTokens: 177802,
            outputTokens: 2566,
            costUsd: 0.0112346,
            stepCount: 13,
            usageCoverage: { inputTokens: 13, outputTokens: 13, costUsd: 13 },
          },
          {
            ...trace,
            traceId: "zero",
            label: "Recorded zero output",
            inputTokens: 3128,
            outputTokens: 0,
            costUsd: 0,
            stepCount: 1,
          },
          {
            ...trace,
            traceId: "partial",
            label: "Partial recorded usage",
            inputTokens: 1200,
            outputTokens: 80,
            costUsd: 0.0003,
            stepCount: 3,
            usageCoverage: { inputTokens: 2, outputTokens: 2, costUsd: 1 },
          },
          { traceId: "missing", label: "Usage not recorded" },
        ]}
        selectedTraceId={selected}
        onSelectTrace={setSelected}
      />
    );
  },
};

export const SelectedOperationTarget = {
  render: function Example() {
    const [selectedTraceId, setSelectedTraceId] = useState(trace.traceId);
    const selectedOperationRef = useRef(null);
    return (
      <>
        <TraceTable
          traces={[trace, { traceId: "second", label: "Another execution" }]}
          selectedTraceId={selectedTraceId}
          onSelectTrace={setSelectedTraceId}
          selectedOperationRef={selectedOperationRef}
        />
        <Button onClick={() => selectedOperationRef.current?.focus()}>
          Focus selected operation
        </Button>
      </>
    );
  },
};

export const SelectedRow = {
  parameters: {
    docs: {
      description: {
        story:
          "Selected text and the Operation action share the selection foreground. Outcome labels retain their own status colors; hover and keyboard focus preserve the row’s selection surface.",
      },
    },
  },
  render: function Example() {
    const [selected, setSelected] = useState(trace.traceId);
    return (
      <TraceTable
        traces={traceHistory}
        selectedTraceId={selected}
        onSelectTrace={setSelected}
      />
    );
  },
};

export const ReloadTimeline = {
  render: function Example() {
    const [selected, setSelected] = useState();
    const [sort, setSort] = useState({
      key: "startedAt",
      direction: "descending",
    });
    const ordered = [...traceHistory].sort(
      (a, b) =>
        (sort.direction === "ascending" ? 1 : -1) *
        (sort.key === "startedAt"
          ? Date.parse(a.startedAt) - Date.parse(b.startedAt)
          : a.durationMs - b.durationMs),
    );
    return (
      <TraceTable
        traces={ordered}
        reloads={observedReloads}
        selectedTraceId={selected}
        onSelectTrace={setSelected}
        sort={sort}
        onSortChange={setSort}
      />
    );
  },
};

export const ReloadBeforeAnyTraces = {
  render: () => <TraceTable traces={[]} reloads={observedReloads} />,
};

export const ControlledColumnWidths = {
  render: function Example() {
    const [widths, setWidths] = useState({ durationMs: 160 });
    const [selected, setSelected] = useState();
    return (
      <>
        <Button onClick={() => setWidths({})}>Reset column widths</Button>
        <TraceTable
          traces={traceHistory}
          reloads={observedReloads}
          columnWidths={widths}
          onColumnWidthsChange={setWidths}
          selectedTraceId={selected}
          onSelectTrace={setSelected}
        />
        <pre aria-label="Controlled column widths">
          {JSON.stringify(widths, null, 2)}
        </pre>
      </>
    );
  },
};

export const NarrowWithLongContent = {
  render: function Example() {
    const [selected, setSelected] = useState();
    const longTraces = traceHistory.map((trace) => ({
      ...trace,
      label: `${trace.label}: ${"Long recorded operation details ".repeat(12)}`,
      agentNames: [
        "support-agent-with-a-long-name-that-must-not-widen-the-column",
      ],
    }));
    return (
      <div style={{ width: "min(100%, var(--even-size-panel-preferred))" }}>
        <TraceTable
          traces={longTraces}
          reloads={observedReloads}
          defaultColumnWidths={{
            startedAt: 160,
            durationMs: 112,
            agent: 96,
            session: 128,
            inputTokens: 112,
          }}
          selectedTraceId={selected}
          onSelectTrace={setSelected}
        />
      </div>
    );
  },
};

export const CharacterEllipsis = {
  parameters: {
    docs: {
      description: {
        story:
          "Resize Operation to sweep a fixed, right-aligned ellipsis over the label. Complete graphemes disappear as space runs out; full labels remain accessible.",
      },
    },
  },
  render: function Example() {
    const [widths, setWidths] = useState({ operation: 200 });
    const [selected, setSelected] = useState();
    const labels = [
      "Investigate deployment failure across production",
      "Inspect configuration for the support agent",
      "Read deployment logs 👩🏽‍💻 and retry",
      "Verify permissions and await approval",
    ];
    const traces = traceHistory.map((trace, index) => ({
      ...trace,
      label: labels[index],
    }));
    return (
      <>
        <p>
          Drag the right edge of Operation. Hidden values use a fixed right-edge
          ellipsis; complete characters return as space becomes available.
        </p>
        <div
          style={{
            display: "flex",
            gap: "var(--even-space-gap-related)",
            marginBlockEnd: "var(--even-space-gap-group)",
          }}
        >
          <Button onClick={() => setWidths({ operation: 200 })}>
            Reset column width
          </Button>
        </div>
        <TraceTable
          traces={traces}
          reloads={observedReloads}
          columnWidths={widths}
          onColumnWidthsChange={setWidths}
          selectedTraceId={selected}
          onSelectTrace={setSelected}
        />
      </>
    );
  },
};

export const InlineEllipsisExperiment = {
  parameters: {
    docs: {
      description: {
        story:
          "Storybook-only native ellipsis experiment. The marker follows the last visible character, leaving spare space between the text plus ellipsis and the column boundary. Toggle it to compare with the current fixed-marker table. No font or default component behavior changes.",
      },
    },
  },
  render: function Example() {
    const [inline, setInline] = useState(true);
    const [widths, setWidths] = useState({ operation: 200 });
    const [selected, setSelected] = useState();
    const labels = [
      "Investigate deployment failure across production",
      "Inspect configuration for the support agent",
      "Read deployment logs 👩🏽‍💻 and retry",
      "Verify permissions and await approval",
    ];
    return (
      <>
        <p>
          Experiment: drag Operation’s right divider slowly. The text and
          ellipsis retreat together; spare space opens after the ellipsis.
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--even-space-gap-related)",
            marginBlockEnd: "var(--even-space-gap-group)",
          }}
        >
          <Button
            aria-pressed={inline}
            onClick={() => setInline((value) => !value)}
          >
            Inline ellipsis
          </Button>
          <Button onClick={() => setWidths({ operation: 200 })}>
            Reset column width
          </Button>
        </div>
        <div className={inline ? "even-inline-ellipsis-experiment" : undefined}>
          <TraceTable
            traces={traceHistory.map((trace, index) => ({
              ...trace,
              label: labels[index],
            }))}
            reloads={observedReloads}
            columnWidths={widths}
            onColumnWidthsChange={setWidths}
            selectedTraceId={selected}
            onSelectTrace={setSelected}
          />
        </div>
      </>
    );
  },
};
