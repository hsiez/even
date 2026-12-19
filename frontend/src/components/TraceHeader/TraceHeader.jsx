import React, { useId } from "react";
import { CopyButton } from "../CopyButton/CopyButton";
import { Duration } from "../Duration/Duration";
import { MetricValue } from "../TraceTable/MetricValue";
import { Timestamp } from "../Timestamp/Timestamp";
import { TraceStatus } from "../TraceStatus/TraceStatus";
import { metricValue } from "../TraceTable/metrics";
import "./TraceHeader.css";

function MetricGroup({ label, children }) {
  const id = useId();
  return (
    <div className="eve-lens-home-trace-page-metric-group">
      <span id={id}>{label}</span>
      <dl aria-labelledby={id}>{children}</dl>
    </div>
  );
}

function TraceIdentifierMetric({ label, value }) {
  const shortId =
    value.length > 8 ? `${value.slice(0, 4)}…${value.slice(-4)}` : value;
  return (
    <div className="eve-lens-home-trace-page-identifier">
      <dt className="eve-lens-home-trace-page-metric-label">{label}</dt>{" "}
      <dd>
        <CopyButton
          className="eve-lens-home-trace-page-id"
          label={shortId}
          value={value}
          feedback="tooltip"
          aria-label={`Copy ${label} ID ${shortId}`}
        />
      </dd>
    </div>
  );
}

function TraceMetric({ trace, label, field, unit, suffix }) {
  const metric = metricValue(trace, field);
  if (field === "costUsd" && metric.text === "—") return null;
  return (
    <div>
      <dt className="eve-lens-visually-hidden">{label}</dt>
      <MetricValue as="dd" metric={metric}>
        {unit && ` ${unit}`}
        {suffix && (
          <>
            {" "}
            <span className="eve-lens-home-trace-page-metric-label">{suffix}</span>
          </>
        )}
      </MetricValue>
    </div>
  );
}

export function TraceHeader({ trace }) {
  return (
    <header className="eve-lens-home-trace-page-header">
      <h1 className="eve-lens-trace-title">
        {trace.label ?? "Recorded execution"}
      </h1>
      <TraceStatus errorCount={trace.errorSpanCount} mode="errors" />
      <div
        className="eve-lens-home-trace-page-metadata"
        role="group"
        aria-label="Trace stats"
      >
        <MetricGroup label="Timing">
          <div>
            <dt className="eve-lens-visually-hidden">Time</dt>
            <dd>
              <Timestamp
                value={trace.startedAt}
                format="compact"
                emphasis="time"
              />
            </dd>
          </div>
          <div>
            <dt className="eve-lens-visually-hidden">Duration</dt>
            <dd>
              <Duration
                milliseconds={trace.durationMs}
                unitClassName="eve-lens-home-trace-page-metric-label"
              />
            </dd>
          </div>
        </MetricGroup>
        <MetricGroup label="Steps">
          <TraceMetric
            trace={trace}
            label="Steps"
            field="stepCount"
            suffix={trace.stepCount === 1 ? "step" : "steps"}
          />
        </MetricGroup>
        <MetricGroup label="Usage">
          <TraceMetric
            trace={trace}
            label="Input tokens"
            field="inputTokens"
            unit="tok"
            suffix="in"
          />
          <TraceMetric
            trace={trace}
            label="Output tokens"
            field="outputTokens"
            unit="tok"
            suffix="out"
          />
          <TraceMetric trace={trace} label="Cost" field="costUsd" />
        </MetricGroup>
        <MetricGroup label="IDs">
          {trace.primarySessionId && (
            <TraceIdentifierMetric
              label="session"
              value={trace.primarySessionId}
            />
          )}
          <TraceIdentifierMetric label="trace" value={trace.traceId} />
        </MetricGroup>
      </div>
    </header>
  );
}
