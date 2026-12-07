import React from "react";
import { CopyButton } from "../CopyButton/CopyButton";
import { Duration } from "../Duration/Duration";
import { Timestamp } from "../Timestamp/Timestamp";
import { TraceStatus } from "../TraceStatus/TraceStatus";
import { metricValue } from "../TraceTable/metrics";
import "./TraceHeader.css";

function TraceIdentifierMetric({ label, value }) {
  const shortId =
    value.length > 8 ? `${value.slice(0, 4)}…${value.slice(-4)}` : value;
  return (
    <div className="even-home-trace-page-identifier">
      <dt className="even-home-trace-page-metric-label">{label}</dt>{" "}
      <dd>
        <CopyButton
          className="even-home-trace-page-id"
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
      <dt className="even-visually-hidden">{label}</dt>
      <dd title={metric.label} aria-label={metric.label}>
        {metric.text}
        {unit && ` ${unit}`}
        {suffix && (
          <>
            {" "}
            <span className="even-home-trace-page-metric-label">{suffix}</span>
          </>
        )}
      </dd>
    </div>
  );
}

export function TraceHeader({ trace }) {
  return (
    <header className="even-home-trace-page-header">
      <h1>{trace.label ?? "Recorded execution"}</h1>
      <TraceStatus errorCount={trace.errorSpanCount} mode="errors" />
      <dl className="even-home-trace-page-metadata" aria-label="Trace stats">
        <div>
          <dt className="even-visually-hidden">Time</dt>
          <dd>
            <Timestamp
              value={trace.startedAt}
              format="compact"
              emphasis="time"
            />
          </dd>
        </div>
        <div>
          <dt className="even-visually-hidden">Duration</dt>
          <dd>
            <Duration milliseconds={trace.durationMs} />
          </dd>
        </div>
        <TraceMetric
          trace={trace}
          label="Steps"
          field="stepCount"
          suffix={trace.stepCount === 1 ? "step" : "steps"}
        />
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
        {trace.primarySessionId && (
          <TraceIdentifierMetric
            label="session"
            value={trace.primarySessionId}
          />
        )}
        <TraceIdentifierMetric label="trace" value={trace.traceId} />
      </dl>
    </header>
  );
}
