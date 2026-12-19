import { spanFailed } from "../../traces/spanStatus";
import React, { useRef } from "react";
import { SpanWaterfall } from "../SpanWaterfall/SpanWaterfall";
import { TraceObject } from "../TraceObject/TraceObject";
import { classes } from "../presentation";
import { FailureIcon, OpenExecutionIcon } from "../icons";
import { describeSpan, pathSpans } from "../../traces/traceModel";
import { TraceRail } from "./TraceRail";

export function TracePath({
  spans = [],
  selectedSpanId,
  defaultSelectedSpanId,
  onSelectSpan,
  currentActivationId = spans.find(
    (span) =>
      describeSpan(span).activation &&
      !spans.some((parent) => parent.spanId === span.parentSpanId),
  )?.spanId,
  expandedSpanIds,
  defaultExpandedSpanIds = [],
  onExpandedChange,
  className,
  label = "Execution path",
  categoryAppearance = "plain",
  ...props
}) {
  const contentRef = useRef(null);
  const visibleSpans = pathSpans(spans, currentActivationId);
  return (
    <section
      {...props}
      className={classes("eve-lens-trace-path", className)}
      aria-label={label}
    >
      {!visibleSpans.length ? (
        <p className="eve-lens-trace-empty">
          {spans.length
            ? "No operations recorded in this execution."
            : "No spans recorded."}
        </p>
      ) : (
        <div className="eve-lens-trace-path-content" ref={contentRef}>
          <SpanWaterfall
            spans={visibleSpans}
            selectedSpanId={selectedSpanId}
            defaultSelectedSpanId={defaultSelectedSpanId}
            expandedSpanIds={expandedSpanIds}
            defaultExpandedSpanIds={defaultExpandedSpanIds}
            onExpandedChange={onExpandedChange}
          >
            <TraceRail contentRef={contentRef} />
            <SpanWaterfall.Tree
              onActivateSpan={onSelectSpan}
              label={label}
              className="eve-lens-trace-path-tree"
              getLabel={(span) => describeSpan(span).label}
              showFailureIcon={false}
              renderToggle={marker}
              getDescription={(span) => {
                const description = describeSpan(span);
                const type = description.activation
                  ? "Subagent"
                  : description.kind;
                return `${type}.${description.activation && span.spanId !== currentActivationId ? " Press Enter to open this agent execution." : ""}`;
              }}
              renderLabel={(span, { hasChildren }) => {
                return (
                  <>
                    {!hasChildren && marker(span)}
                    <TraceObject
                      span={span}
                      categoryAppearance={categoryAppearance}
                      category={
                        describeSpan(span).activation ? "Subagent" : undefined
                      }
                    />
                    {describeSpan(span).activation &&
                      span.spanId !== currentActivationId && (
                        <OpenExecutionIcon
                          className="eve-lens-trace-open-icon"
                          aria-hidden="true"
                          focusable="false"
                        />
                      )}
                  </>
                );
              }}
            />
          </SpanWaterfall>
        </div>
      )}
    </section>
  );
}

function marker(span) {
  return (
    <span className="eve-lens-trace-path-node" aria-hidden="true">
      {spanFailed(span) ? (
        <FailureIcon />
      ) : (
        <span className="eve-lens-trace-path-marker" />
      )}
    </span>
  );
}
