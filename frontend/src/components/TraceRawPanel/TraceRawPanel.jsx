import React, { useMemo } from "react";
import { PayloadViewer } from "../PayloadViewer/PayloadViewer";
import { Notice } from "../Notice/Notice";
import { LoadingState } from "../LoadingState/LoadingState";
import { Button } from "../Button/Button";
import { CopyButton } from "../CopyButton/CopyButton";
import { IconButton } from "../IconButton/IconButton";
import { CloseIcon } from "../icons";
import { serializeValue } from "../AttributeList/AttributeList";
import { classes } from "../presentation";
import { Duration } from "../Duration/Duration";
import { spanTiming } from "../SpanWaterfall/SpanWaterfall";
import { traceTokenUsage } from "../../traces/traceModel";

function formatSpan(span) {
  const decoded = [];
  for (const [field, value] of Object.entries(span.attributes ?? {})) {
    if (typeof value !== "string") continue;
    const first = value.trimStart()[0];
    if (first !== "{" && first !== "[") continue;
    try {
      decoded.push([field, JSON.parse(value)]);
    } catch {
      continue;
    }
  }
  if (!decoded.length) return span;
  return {
    ...span,
    attributes: { ...span.attributes, ...Object.fromEntries(decoded) },
  };
}

function SpanPayload({ span, usage, contentRef, onClose }) {
  const formatted = useMemo(() => formatSpan(span), [span]);
  return (
    <PayloadViewer
      contentRef={contentRef}
      value={formatted}
      label="raw span JSON"
      highlightJson
      collapsibleJson
      showCopyButton={false}
      toolbar={
        <>
          <div className="eve-lens-trace-raw-heading">
            <span>JSON</span>
            <span aria-hidden="true">·</span>
            <div
              className="eve-lens-trace-raw-metrics"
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
          </div>
          <div className="eve-lens-trace-raw-copy">
            <CopyButton
              iconOnly
              variant="secondary"
              size="small"
              value={serializeValue(span)}
              label="Copy raw span JSON"
              tooltip="Copy span"
            />
          </div>
          {onClose && (
            <IconButton
              label="Close span inspector"
              tooltip="Close panel"
              variant="secondary"
              size="small"
              onClick={onClose}
            >
              <CloseIcon focusable="false" />
            </IconButton>
          )}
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
  onClose,
  ...props
}) {
  const usage =
    tokenUsage ?? (span ? traceTokenUsage([span]).get(span.spanId) : undefined);
  return (
    <section
      {...props}
      className={classes("eve-lens-trace-raw-panel", className)}
      aria-label="Raw span inspector"
      aria-busy={loading || undefined}
    >
      {error ? (
        <Notice
          variant="blocked"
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
          onClose={onClose}
        />
      ) : (
        <p className="eve-lens-trace-empty">
          Select a span in the execution path to inspect its JSON.
        </p>
      )}
    </section>
  );
}
