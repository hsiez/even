import React, { useState } from "react";
import { PayloadViewer } from "../PayloadViewer/PayloadViewer";
import { Notice } from "../Notice/Notice";
import { LoadingState } from "../LoadingState/LoadingState";
import { Button } from "../Button/Button";
import { CopyButton } from "../CopyButton/CopyButton";
import { serializeValue } from "../AttributeList/AttributeList";
import { classes } from "../presentation";
import { Duration } from "../Duration/Duration";
import { spanTiming } from "../SpanWaterfall/SpanWaterfall";
import { traceTokenUsage } from "../../traces/traceModel";

const encodedMessageFields = [
  "gen_ai.input.messages",
  "gen_ai.output.messages",
];

function formatSpan(span) {
  const decoded = {};
  for (const field of encodedMessageFields) {
    const value = span.attributes?.[field];
    if (typeof value !== "string") continue;
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object") decoded[field] = parsed;
    } catch {
      continue;
    }
  }
  if (!Object.keys(decoded).length) return span;
  return { ...span, attributes: { ...span.attributes, ...decoded } };
}

function SpanPayload({ span, usage, contentRef }) {
  const [showRaw, setShowRaw] = useState(false);
  const formatted = formatSpan(span);
  const canFormat = formatted !== span;
  return (
    <PayloadViewer
      contentRef={contentRef}
      value={showRaw ? span : formatted}
      label="raw span JSON"
      highlightJson
      showCopyButton={false}
      toolbar={
        <>
          <div
            className="even-trace-raw-metrics"
            role="group"
            aria-label="Selected span metrics"
          >
            <Duration milliseconds={spanTiming(span)?.durationMs} />{" "}
            {usage && (
              <span>
                {usage.partial ? "≥" : ""}
                {usage.count.toLocaleString("en-US")} tokens
              </span>
            )}
          </div>
          <span className="even-trace-raw-format">
            {canFormat && !showRaw ? "Formatted JSON" : "JSON"}
          </span>
          {canFormat && (
            <Button
              size="compact"
              variant="ghost"
              aria-pressed={showRaw}
              onClick={() => setShowRaw(!showRaw)}
            >
              Raw
            </Button>
          )}
          <CopyButton
            iconOnly
            value={serializeValue(span)}
            label="Copy raw span JSON"
          />
        </>
      }
    />
  );
}

export function TraceRawPanel({
  span,
  tokenUsage,
  loading = false,
  announceLoading = true,
  error,
  onRetry,
  className,
  contentRef,
  ...props
}) {
  const usage =
    tokenUsage ?? (span ? traceTokenUsage([span]).get(span.spanId) : undefined);
  return (
    <section
      {...props}
      className={classes("even-trace-raw-panel", className)}
      aria-label="Raw span inspector"
      aria-busy={loading || undefined}
    >
      {error ? (
        <Notice
          urgent
          action={onRetry && <Button onClick={onRetry}>Retry</Button>}
        >
          {error}
        </Notice>
      ) : loading ? (
        <LoadingState
          appearance="code"
          label={announceLoading ? "Loading span…" : undefined}
        />
      ) : span ? (
        <SpanPayload
          key={span.spanId}
          span={span}
          usage={usage}
          contentRef={contentRef}
        />
      ) : (
        <p className="even-trace-empty">
          Select a span in the execution path to inspect its JSON.
        </p>
      )}
    </section>
  );
}
