import "../components.css";
import React, {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useControllable } from "../state";
import { formatDuration } from "../Duration/Duration";
import { Button } from "../Button/Button";
import { ResizeHandle } from "../ResizeHandle/ResizeHandle";
import { previewPaneSize } from "../ResizeHandle/paneSizing";
import { classes } from "../presentation";
import { measureTextRanges, segmentGraphemes } from "../textMeasurement";
const nanosecondsPerMillisecond = 1e6;
const Context = createContext(null);
function useWaterfall() {
  const value = useContext(Context);
  if (!value) throw new Error("SpanWaterfall parts require <SpanWaterfall>.");
  return value;
}
export function spanTiming(span, origin) {
  try {
    if (span.startTimeNs == null || span.endTimeNs == null) return undefined;
    const start = BigInt(span.startTimeNs);
    const end = BigInt(span.endTimeNs);
    if (end < start) return undefined;
    const durationMs = Number(end - start) / nanosecondsPerMillisecond;
    const offsetMs =
      origin == null
        ? 0
        : Number(start - BigInt(origin)) / nanosecondsPerMillisecond;
    if (Number.isFinite(durationMs) && Number.isFinite(offsetMs))
      return { durationMs, offsetMs };
  } catch {
    return undefined;
  }
}
function Root({
  spans = [],
  selectedSpanId,
  defaultSelectedSpanId,
  onSelectSpan,
  expandedSpanIds,
  defaultExpandedSpanIds = [],
  onExpandedChange,
  children,
}) {
  const [selected, select] = useControllable(
    selectedSpanId,
    defaultSelectedSpanId,
    onSelectSpan,
  );
  const [expanded, expand] = useControllable(
    expandedSpanIds,
    defaultExpandedSpanIds,
    onExpandedChange,
  );
  const id = useId();
  return (
    <Context.Provider value={{ spans, selected, select, expanded, expand, id }}>
      {children}
    </Context.Provider>
  );
}

export function spanForest(spans) {
  const nodes = new Map(
    spans.map((span) => [span.spanId, { span, children: [] }]),
  );
  const roots = [];
  for (const node of nodes.values()) {
    let parent = nodes.get(node.span.parentSpanId);
    const visited = new Set([node.span.spanId]);
    let ancestor = parent;
    while (ancestor) {
      if (visited.has(ancestor.span.spanId)) {
        parent = undefined;
        break;
      }
      visited.add(ancestor.span.spanId);
      ancestor = nodes.get(ancestor.span.parentSpanId);
    }
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}
function Tree({
  label = "Execution spans",
  className,
  getLabel = (span) => span.name,
  getDescription,
  renderLabel,
  renderToggle,
  onActivateSpan,
  ...props
}) {
  const { spans, selected, select, expanded, expand, id } = useWaterfall();
  function activate(spanId) {
    select(spanId);
    onActivateSpan?.(spanId);
  }
  const [focusedSpanId, setFocusedSpanId] = useState();
  const roots = spanForest(spans);
  const visible = [];
  function collect(nodes) {
    for (const node of nodes) {
      visible.push(node);
      if (expanded.includes(node.span.spanId)) collect(node.children);
    }
  }
  collect(roots);
  const isVisible = (spanId) =>
    visible.some((node) => node.span.spanId === spanId);
  const active = isVisible(focusedSpanId)
    ? focusedSpanId
    : isVisible(selected)
      ? selected
      : visible[0]?.span.spanId;
  function toggle(spanId, open) {
    expand((previous) =>
      open
        ? [...new Set([...previous, spanId])]
        : previous.filter((id) => id !== spanId),
    );
  }

  function renderNodes(nodes) {
    return nodes.map(({ span, children }) => {
      const isExpanded = expanded.includes(span.spanId);
      const key = encodeURIComponent(span.spanId);
      return (
        <li key={span.spanId} role="none">
          <div
            role="treeitem"
            id={`${id}-${key}`}
            data-span-id={span.spanId}
            tabIndex={active === span.spanId ? 0 : -1}
            onFocus={(event) => {
              if (event.target === event.currentTarget)
                setFocusedSpanId(span.spanId);
            }}
            aria-labelledby={`${id}-${key}-label`}
            aria-description={getDescription?.(span)}
            aria-selected={selected === span.spanId}
            aria-expanded={children.length ? isExpanded : undefined}
            aria-owns={
              children.length && isExpanded ? `${id}-${key}-group` : undefined
            }
            onClick={(event) => {
              if (
                event.target.closest('[role="treeitem"]') !==
                event.currentTarget
              )
                return;
              event.currentTarget.focus();
              activate(span.spanId);
            }}
          >
            {children.length > 0 && (
              <Button
                variant="ghost"
                size="compact"
                type="button"
                tabIndex={-1}
                aria-label={`${isExpanded ? "Collapse" : "Expand"} ${getLabel(span)}`}
                onClick={(event) => {
                  event.stopPropagation();
                  event.currentTarget.closest('[role="treeitem"]').focus();
                  toggle(span.spanId, !isExpanded);
                }}
              >
                {renderToggle
                  ? renderToggle(span, { expanded: isExpanded })
                  : isExpanded
                    ? "−"
                    : "+"}
              </Button>
            )}
            <span id={`${id}-${key}-label`}>
              {renderLabel
                ? renderLabel(span, {
                    hasChildren: children.length > 0,
                    expanded: isExpanded,
                  })
                : getLabel(span)}
            </span>
          </div>
          {children.length > 0 && isExpanded && (
            <ul role="group" id={`${id}-${key}-group`}>
              {renderNodes(children)}
            </ul>
          )}
        </li>
      );
    });
  }
  return (
    <ul
      {...props}
      className={classes("even-span-tree", className)}
      role="tree"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.target.getAttribute("role") !== "treeitem") return;
        const items = [
          ...event.currentTarget.querySelectorAll('[role="treeitem"]'),
        ];
        const index = items.indexOf(event.target);
        const node = visible[index];
        if (!node) return;
        const spanId = node.span.spanId;
        let target;
        if (event.key === "ArrowDown")
          target = items[Math.min(index + 1, items.length - 1)];
        if (event.key === "ArrowUp") target = items[Math.max(index - 1, 0)];
        if (event.key === "Home") target = items[0];
        if (event.key === "End") target = items.at(-1);
        if (event.key === "ArrowRight" && node.children.length) {
          if (!expanded.includes(spanId)) toggle(spanId, true);
          else target = items[index + 1];
        }
        if (event.key === "ArrowLeft") {
          if (node.children.length && expanded.includes(spanId))
            toggle(spanId, false);
          else
            target = items.find(
              (item) => item.dataset.spanId === node.span.parentSpanId,
            );
        }
        if (event.key === "Enter" || event.key === " ") activate(spanId);
        if (target) {
          target.focus();
        }
        if (
          target ||
          ["ArrowRight", "ArrowLeft", "Enter", " "].includes(event.key)
        )
          event.preventDefault();
      }}
    >
      {renderNodes(roots)}
    </ul>
  );
}
function timelineBounds(spans) {
  let start, end;
  for (const span of spans) {
    if (!spanTiming(span)) continue;
    const spanStart = BigInt(span.startTimeNs);
    const spanEnd = BigInt(span.endTimeNs);
    if (start === undefined || spanStart < start) start = spanStart;
    if (end === undefined || spanEnd > end) end = spanEnd;
  }
  return { startTimeNs: start, endTimeNs: end };
}

function tickInterval(duration, divisions) {
  const ideal = Math.max(duration / divisions, 1e-6);
  const magnitude = 10 ** Math.floor(Math.log10(ideal));
  const intervals = [1, 2, 5, 10].map((multiple) => magnitude * multiple);
  const interval = intervals.find((value) => value >= ideal);
  return interval <= duration
    ? interval
    : (intervals.findLast((value) => value <= duration) ?? intervals[0]);
}

function tickUnit(interval) {
  if (interval >= 1000) return ["s", 1000];
  if (interval >= 1) return ["ms", 1];
  if (interval >= 0.001) return ["µs", 0.001];
  return ["ns", 0.000001];
}

function timelineViewport(viewport, duration, offset) {
  const width = Math.min(duration, viewport?.width ?? duration);
  return {
    start: Math.max(
      offset,
      Math.min(viewport?.start ?? offset, offset + (duration - width)),
    ),
    width,
  };
}

function changeTimelineViewport(
  viewport,
  duration,
  offset,
  { factor = 1, anchor = 0.5, pan = 0 },
) {
  const current = timelineViewport(viewport, duration, offset);
  const width = Math.min(
    duration,
    Math.max(Math.min(duration, 1), current.width * factor),
  );
  const start =
    current.start + (current.width - width) * anchor + current.width * pan;
  return timelineViewport({ start, width }, duration, offset);
}

function useTimelineViewport(duration, offset) {
  const [requested, setRequested] = useState();
  const cancelWheel = useRef(null);
  const viewport = timelineViewport(requested, duration ?? 0, offset);
  const canZoom = duration > 1;
  const attachZoom = useCallback(
    (node) => {
      if (!node || !canZoom) return;
      const ruler = node.querySelector(".even-span-timeline-ruler");
      let frame;
      let pending = [];

      function wheel(event) {
        const overRuler = ruler.contains(event.target);
        const overTrack = event.target.closest(".even-span-timeline-track");
        const pinch = event.ctrlKey;
        const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
        const zoom = pinch || (overRuler && !event.shiftKey && !horizontal);
        const pan =
          !zoom && (overRuler || overTrack) && (horizontal || event.shiftKey);
        if (!event.cancelable || (!zoom && !pan)) return;
        if (pan && !node.hasAttribute("data-zoomed")) return;
        const bounds = ruler.getBoundingClientRect();
        if (!bounds.width) return;
        const multiplier =
          event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bounds.width : 1;
        const delta =
          (horizontal && pan ? event.deltaX : event.deltaY) * multiplier;
        if (!delta) return;

        event.preventDefault();
        const anchor = Math.max(
          0,
          Math.min(1, (event.clientX - bounds.left) / bounds.width),
        );
        pending.push(
          zoom
            ? {
                anchor,
                factor: Math.exp(Math.max(-2, Math.min(2, delta * 0.004))),
              }
            : { pan: delta / bounds.width },
        );
        if (frame !== undefined) return;
        frame = requestAnimationFrame(() => {
          frame = undefined;
          const updates = pending;
          pending = [];
          setRequested((previous) =>
            updates.reduce(
              (current, update) =>
                changeTimelineViewport(current, duration, offset, update),
              previous,
            ),
          );
        });
      }

      function cancel() {
        if (frame !== undefined) cancelAnimationFrame(frame);
        pending = [];
        frame = undefined;
      }

      cancelWheel.current = cancel;
      node.addEventListener("wheel", wheel, { passive: false });
      return () => {
        node.removeEventListener("wheel", wheel);
        cancel();
        cancelWheel.current = null;
      };
    },
    [canZoom, duration, offset],
  );

  function onKeyDown(event) {
    if (
      !canZoom ||
      event.target !== event.currentTarget ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const update = {
      "+": { factor: 0.8 },
      "=": { factor: 0.8 },
      "-": { factor: 1.25 },
      ArrowLeft: { pan: -0.1 },
      ArrowRight: { pan: 0.1 },
    }[event.key];
    if (!update && event.key !== "0") return;
    event.preventDefault();
    cancelWheel.current?.();
    if (update) {
      setRequested((previous) =>
        changeTimelineViewport(previous, duration, offset, update),
      );
    } else setRequested(undefined);
  }

  function revealTiming(timing) {
    if (!timing || !canZoom) return;
    cancelWheel.current?.();
    setRequested((previous) => {
      const { start, width } = timelineViewport(previous, duration, offset);
      const spanStart = timing.offsetMs;
      const spanEnd = spanStart + timing.durationMs;
      const windowEnd = start + width;
      const fits = timing.durationMs <= width;
      const visible = fits
        ? spanStart >= start && spanEnd <= windowEnd
        : spanStart < windowEnd && spanEnd > start;
      if (visible) return previous;

      const centeredStart = spanStart + (timing.durationMs - width) / 2;
      return timelineViewport(
        { start: fits ? centeredStart : spanStart, width },
        duration,
        offset,
      );
    });
  }

  return { viewport, canZoom, attachZoom, onKeyDown, revealTiming };
}

function timelineEntries(spans, start, duration) {
  const stepAncestry = new Map();
  function visit(nodes, parentStep, stepDepth) {
    for (const { span, children } of nodes) {
      stepAncestry.set(span.spanId, { parentStep, stepDepth });
      if (span.name === "agent.step") visit(children, span, stepDepth + 1);
      else visit(children, parentStep, stepDepth);
    }
  }
  visit(spanForest(spans), undefined, 0);
  return spans
    .map((span) => ({
      span,
      ...stepAncestry.get(span.spanId),
      timing: duration === undefined ? undefined : spanTiming(span, start),
    }))
    .sort(
      (a, b) =>
        (a.timing?.offsetMs ?? Infinity) - (b.timing?.offsetMs ?? Infinity),
    );
}

function measureTimelineSplit(handle) {
  const split = handle.parentElement;
  const limits = split.firstElementChild;
  const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(limits);
  const [operations] = getComputedStyle(split).gridTemplateColumns.split(" ");
  const min = parseFloat(paddingInlineStart) || 0;
  return {
    min,
    max: Math.max(
      min,
      limits.getBoundingClientRect().width -
        (parseFloat(paddingInlineEnd) || 0),
    ),
    value: parseFloat(operations) || min,
    elements: [
      split,
      limits,
      split.parentElement.querySelector(".even-span-timeline-ruler"),
    ],
  };
}

function TimelineLabel({ label, stepDepth, Icon, EndIcon }) {
  const [layout, setLayout] = useState();
  const attach = useCallback(
    (node) => {
      if (!node) return;
      const source = node.lastElementChild;
      const textBounds = measureTextRanges(source);
      if (!textBounds) return;
      let offsets;

      const widthOf = (start, end) => textBounds(start, end)?.width ?? 0;

      function measure() {
        const width = node.getBoundingClientRect().width;
        if (!width) return;
        if (widthOf(0, label.length) <= width) {
          setLayout(undefined);
          return;
        }

        if (!offsets) {
          const graphemes = segmentGraphemes?.(label);
          const segments = graphemes
            ? Array.from(graphemes, ({ segment }) => segment)
            : Array.from(label);
          offsets = [0];
          for (const segment of segments)
            offsets.push(offsets.at(-1) + segment.length);
        }
        const count = offsets.length - 1;
        const available = width - widthOf(label.length, label.length + 1);
        let kept = 0;
        let upper = Math.max(0, count - 1);
        while (kept < upper) {
          const middle = Math.ceil((kept + upper) / 2);
          const left = offsets[Math.ceil(middle / 2)];
          const right = offsets[count - Math.floor(middle / 2)];
          if (widthOf(0, left) + widthOf(right, label.length) <= available)
            kept = middle;
          else upper = middle - 1;
        }
        const prefix = label.slice(0, offsets[Math.ceil(kept / 2)]);
        const suffix = label.slice(offsets[count - Math.floor(kept / 2)]);
        const shortened = `${prefix}…${suffix}`;
        setLayout((previous) =>
          previous?.label === label && previous.shortened === shortened
            ? previous
            : { label, shortened },
        );
      }

      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      observer.observe(source);
      return () => observer.disconnect();
    },
    [label],
  );

  return (
    <span
      className="even-span-timeline-label"
      style={{ "--timeline-step-depth": stepDepth }}
      aria-hidden="true"
    >
      {Icon && <Icon focusable="false" />}
      <span className="even-span-timeline-label-text" ref={attach} dir="auto">
        <span className="even-span-timeline-label-visible">
          {layout?.label === label ? layout.shortened : label}
        </span>
        <span className="even-span-timeline-label-source">
          {label}
          <span>…</span>
        </span>
      </span>
      {EndIcon && (
        <EndIcon className="even-trace-open-icon" focusable="false" />
      )}
    </span>
  );
}

function Timeline({
  getLabel = (span) => span.name,
  getIcon,
  getEndIcon,
  getDescription,
  onActivateSpan,
  traceSpans,
  scopeSpans,
  operationsHeader,
  operationsWidth,
  onOperationsWidthChange,
}) {
  const [storedWidth, setStoredWidth] = useState();
  const listId = useId();
  const requestedWidth = operationsWidth ?? storedWidth;
  const previewWidth = useCallback(
    (width, { element, reason }) => {
      previewPaneSize(
        element.closest(".even-span-timeline"),
        "--timeline-operations-width",
        reason === "cancel" ? requestedWidth : width,
      );
    },
    [requestedWidth],
  );
  const { spans, selected, select } = useWaterfall();
  const domainSpans = traceSpans ?? spans;
  const traceBounds = useMemo(() => timelineBounds(domainSpans), [domainSpans]);
  const start = traceBounds.startTimeNs;
  const { durationMs: duration, offsetMs: scopeOffset = 0 } = useMemo(
    () =>
      (scopeSpans && spanTiming(timelineBounds(scopeSpans), start)) ||
      spanTiming(traceBounds) ||
      {},
    [scopeSpans, start, traceBounds],
  );
  const { viewport, canZoom, attachZoom, onKeyDown, revealTiming } =
    useTimelineViewport(duration, scopeOffset);
  const entries = useMemo(
    () => timelineEntries(spans, start, duration),
    [spans, start, duration],
  );
  const durationLabels = useMemo(
    () =>
      entries.map(({ timing }) =>
        timing ? formatDuration(timing.durationMs) : "—",
      ),
    [entries],
  );
  const durationLength = durationLabels.reduce(
    (longest, label) => Math.max(longest, label.length),
    0,
  );
  const [rulerLayout, setRulerLayout] = useState();
  const attachRuler = useCallback((node) => {
    if (!node) return;
    const unitLabel = node.querySelector(".even-span-timeline-unit");
    const measure = () => {
      const width = node.clientWidth;
      if (width === 0) return;
      const fontSize = parseFloat(getComputedStyle(node).fontSize);
      if (!(fontSize > 0)) return;
      const unitWidth = unitLabel.clientWidth;
      setRulerLayout((current) =>
        current?.width === width &&
        current.fontSize === fontSize &&
        current.unitWidth === unitWidth
          ? current
          : { width, fontSize, unitWidth },
      );
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(unitLabel);
    return () => observer.disconnect();
  }, []);
  if (!spans.length)
    return (
      <>
        {operationsHeader && (
          <div className="even-trace-execution-header">{operationsHeader}</div>
        )}
        <p className="even-trace-empty">No spans recorded.</p>
      </>
    );

  const percent = (milliseconds) =>
    viewport.width ? `${(milliseconds / viewport.width) * 100}%` : "0%";
  const divisions = rulerLayout
    ? Math.max(1, Math.floor(rulerLayout.width / (rulerLayout.fontSize * 7)))
    : 4;
  const interval =
    viewport.width > 0 ? tickInterval(viewport.width, divisions) : undefined;
  const firstTick = interval ? Math.ceil(viewport.start / interval) : 0;
  const end = viewport.start + viewport.width;
  const lastTick = interval ? Math.floor(end / interval) : 0;
  const showScopeStart = scopeOffset > 0 && viewport.start === scopeOffset;
  const firstLabelTick = Math.max(1, firstTick + Number(showScopeStart));
  const labelCount = Math.max(0, lastTick - firstLabelTick + 1);
  const [unit, divisor] = tickUnit(interval ?? 1);
  const tickLabel = (time) => Number((time / divisor).toFixed(6));

  return (
    <section
      className="even-span-timeline"
      dir="ltr"
      aria-label="Span timing"
      aria-description={
        canZoom
          ? "Use plus and minus to zoom, left and right arrows to pan, and zero to fit the current execution."
          : undefined
      }
      tabIndex={canZoom ? 0 : undefined}
      ref={attachZoom}
      onKeyDown={onKeyDown}
      data-operation-icons={getIcon ? "" : undefined}
      data-zoomed={viewport.width < duration ? "" : undefined}
      style={{
        "--timeline-duration-length": durationLength,
        "--timeline-operations-width":
          requestedWidth === undefined ? undefined : `${requestedWidth}px`,
        ...(interval && {
          "--timeline-first-tick": percent(
            firstTick * interval - viewport.start,
          ),
          "--timeline-tick-spacing": percent(interval),
        }),
      }}
    >
      <div className="even-span-timeline-split">
        <span className="even-span-timeline-split-limits" aria-hidden="true" />
        <ResizeHandle
          className="even-span-timeline-resizer"
          aria-label="Resize timeline operations"
          aria-controls={listId}
          measure={measureTimelineSplit}
          onValueChange={previewWidth}
          onValueCommit={(value) => {
            setStoredWidth(value);
            onOperationsWidthChange?.(value);
          }}
        />
      </div>
      <div
        className={classes(
          "even-span-timeline-header",
          operationsHeader && "even-trace-execution-header",
        )}
      >
        {operationsHeader && (
          <div className="even-span-timeline-operations-header">
            {operationsHeader}
          </div>
        )}
        <span
          className="even-span-timeline-ruler"
          aria-hidden="true"
          ref={attachRuler}
          title={
            canZoom
              ? "Scroll here to zoom. Pinch or hold Ctrl while scrolling in the timeline."
              : undefined
          }
        >
          {showScopeStart && (
            <span className="even-span-timeline-tick" data-scope-start="">
              {tickLabel(scopeOffset)}
            </span>
          )}
          {duration === undefined
            ? "Timing unavailable"
            : Array.from({ length: labelCount }, (_, index) => {
                const time = (firstLabelTick + index) * interval;
                const offset = time - viewport.start;
                const label = tickLabel(time);
                if (rulerLayout) {
                  const { width, fontSize, unitWidth } = rulerLayout;
                  const center = (offset / viewport.width) * width;
                  if (
                    center + (String(label).length * fontSize) / 2 >
                    width - unitWidth
                  )
                    return null;
                }
                return (
                  <span
                    key={time}
                    className="even-span-timeline-tick"
                    style={{ "--timeline-tick-position": percent(offset) }}
                  >
                    {label}
                  </span>
                );
              })}
          <span
            className="even-span-timeline-unit"
            hidden={duration === undefined}
          >
            {duration !== undefined && unit}
          </span>
        </span>
      </div>
      <div className="even-span-timeline-body">
        {interval && (
          <div className="even-span-timeline-grid" aria-hidden="true" />
        )}
        <ul id={listId} className="even-span-timeline-list" role="list">
          {entries.map(({ span, timing, parentStep, stepDepth }, index) => {
            const spanStart = timing?.offsetMs;
            const spanEnd = timing && spanStart + timing.durationMs;
            const barStart = timing && Math.max(viewport.start, spanStart);
            const barEnd = timing && Math.min(end, spanEnd);
            const instant = timing?.durationMs === 0;
            const visible = instant ? barEnd === barStart : barEnd > barStart;
            const clippedStart = visible && !instant && spanStart < barStart;
            const clippedEnd =
              visible &&
              !instant &&
              Math.round((spanEnd - barEnd) * nanosecondsPerMillisecond) > 0;
            const label = String(getLabel(span) ?? "");
            const [durationValue, durationUnit] =
              durationLabels[index].split(" ");
            const failed = span.statusCode === 2;
            const timingText = timing
              ? `Starts at ${formatDuration(timing.offsetMs)}. Duration ${formatDuration(timing.durationMs)}.`
              : "Timing unavailable.";
            const description = [
              failed && "Error.",
              getDescription?.(span),
              parentStep && `In ${getLabel(parentStep)}.`,
              timingText,
              clippedStart && "Starts before the visible timeline.",
              clippedEnd && "Ends after the visible timeline.",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <li
                key={span.spanId}
                data-step={span.name === "agent.step" || undefined}
              >
                <Button
                  variant="ghost"
                  size="compact"
                  className="even-span-timeline-row"
                  data-span-id={span.spanId}
                  data-error={failed || undefined}
                  aria-label={label}
                  aria-description={description}
                  aria-pressed={selected === span.spanId}
                  title={`${label}. ${description}`}
                  onClick={() => {
                    revealTiming(timing);
                    select(span.spanId);
                    onActivateSpan?.(span.spanId);
                  }}
                >
                  <span className="even-span-timeline-entry">
                    <TimelineLabel
                      label={label}
                      stepDepth={stepDepth}
                      Icon={getIcon?.(span)}
                      EndIcon={getEndIcon?.(span)}
                    />
                    <span
                      className="even-span-timeline-duration"
                      aria-hidden="true"
                    >
                      {durationValue}
                      {durationUnit && (
                        <>
                          {" "}
                          <span className="even-span-timeline-duration-unit">
                            {durationUnit}
                          </span>
                        </>
                      )}
                    </span>
                  </span>
                  <span className="even-span-timeline-track" aria-hidden="true">
                    {visible && (
                      <span
                        className="even-span-timeline-bar"
                        data-instant={instant || undefined}
                        data-clipped-start={clippedStart || undefined}
                        data-clipped-end={clippedEnd || undefined}
                        style={{
                          "--span-start": percent(barStart - viewport.start),
                          "--span-duration": percent(barEnd - barStart),
                        }}
                      />
                    )}
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
export const SpanWaterfall = Object.assign(Root, { Tree, Timeline });
