import React, {
  createContext,
  useContext,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup } from "@base-ui/react/toggle-group";
import { TraceBreadcrumbs } from "../TraceBreadcrumbs/TraceBreadcrumbs";
import { TracePath } from "../TracePath/TracePath";
import { TraceRawPanel } from "../TraceRawPanel/TraceRawPanel";
import { TraceEmptyState } from "../TraceEmptyState/TraceEmptyState";
import { Notice } from "../Notice/Notice";
import { LoadingState } from "../LoadingState/LoadingState";
import { Button } from "../Button/Button";
import { SpanWaterfall } from "../SpanWaterfall/SpanWaterfall";
import { IconButton } from "../IconButton/IconButton";
import { OpenExecutionIcon, TimelineIcon, TraceIcon } from "../icons";
import { getOperationIcon } from "../TraceObject/operationIcons";
import { classes } from "../presentation";
import {
  describeSpan,
  isActivation,
  pathSpans,
  traceScopes,
  traceTokenUsage,
} from "../../traces/traceModel";
import { ScopeMotion } from "./ScopeMotion";
import { ResizeHandle } from "../ResizeHandle/ResizeHandle";
import { paneMeasurements, previewPaneSize } from "../ResizeHandle/paneSizing";

const Context = createContext(null);
const emptySpans = [];
const viewModes = [
  { value: "tree", label: "Tree", Icon: TraceIcon },
  { value: "timeline", label: "Timeline", Icon: TimelineIcon },
];
function measureOutline(handle) {
  const root = handle.closest(".eve-lens-trace-viewer");
  const path = root.querySelector(".eve-lens-trace-viewer-path");
  const bounds = paneMeasurements(
    root,
    path.closest(".eve-lens-trace-viewer > *"),
    root.querySelector(".eve-lens-trace-viewer-raw"),
  );
  root.dataset.paneLayout = bounds.max <= bounds.min ? "stacked" : "columns";
  return bounds;
}
function measureTimeline(handle) {
  const root = handle.closest(".eve-lens-trace-viewer");
  const path = root.querySelector(".eve-lens-trace-viewer-path");
  const bounds = paneMeasurements(
    root,
    path.closest(".eve-lens-trace-viewer > *"),
    root.querySelector(".eve-lens-trace-viewer-raw"),
    "horizontal",
  );
  previewPaneSize(root, "--trace-timeline-max-height", bounds.max);
  return bounds;
}
function focusPathSpan(path, id) {
  const targets = path?.querySelectorAll("[data-span-id]") ?? [];
  const target =
    [...targets].find((item) => item.dataset.spanId === id) ?? targets[0];
  target?.focus({ preventScroll: true });
  return Boolean(target);
}
function useViewer() {
  const context = useContext(Context);
  if (!context) throw new Error("TraceViewer parts require <TraceViewer>.");
  return context;
}
export function useTraceViewState(initialActivationId, defaultOutlineWidth) {
  const [requestedScope, setScope] = useState(initialActivationId);
  const [views, setViews] = useState({});
  const [storedWidth, setStoredWidth] = useState(defaultOutlineWidth);
  const [storedHeight, setStoredHeight] = useState();
  const [operationsWidth, setOperationsWidth] = useState();
  const [viewMode, setMode] = useState("tree");
  const [inspectorClosed, setInspectorClosed] = useState(false);
  const scrollPositions = useRef(new Map());
  return {
    requestedScope,
    setScope,
    views,
    setViews,
    storedWidth,
    setStoredWidth,
    storedHeight,
    setStoredHeight,
    operationsWidth,
    setOperationsWidth,
    viewMode,
    setMode,
    inspectorClosed,
    setInspectorClosed,
    scrollPositions,
  };
}

function LocalController({
  initialActivationId,
  defaultOutlineWidth,
  ...props
}) {
  const viewState = useTraceViewState(initialActivationId, defaultOutlineWidth);
  return <Controller {...props} viewState={viewState} />;
}

function Controller({
  trace,
  viewState,
  defaultSelectedSpanId,
  onLocationChange,
  resizable = false,
  withTimeline = false,
  outlineWidth,
  onOutlineWidthChange,
  loading = false,
  error,
  onRetry,
  errorAction,
  emptyAction,
  header,
  unavailable = false,
  children,
  className,
  style,
  ref,
  ...props
}) {
  const spans = trace?.spans ?? emptySpans;
  const model = useMemo(() => traceScopes(spans), [spans]);
  const usage = useMemo(() => traceTokenUsage(spans), [spans]);
  const {
    requestedScope,
    setScope,
    views,
    setViews,
    storedWidth,
    setStoredWidth,
    storedHeight,
    setStoredHeight,
    operationsWidth,
    setOperationsWidth,
    viewMode,
    setMode,
    inspectorClosed,
    setInspectorClosed,
    scrollPositions,
  } = viewState;
  const scopeId = model.scopes.has(requestedScope)
    ? requestedScope
    : (model.owner(defaultSelectedSpanId) ?? model.initial ?? "trace");
  const scopedSpans = useMemo(
    () => model.scopeSpans(scopeId),
    [model, scopeId],
  );
  const mode = withTimeline ? viewMode : "tree";
  const pathId = useId();
  const requestedWidth = outlineWidth ?? storedWidth;
  const previewWidth = useCallback(
    (value, { element, reason }) => {
      previewPaneSize(
        element.closest(".eve-lens-trace-viewer"),
        "--trace-outline-width",
        reason === "cancel" ? requestedWidth : value,
      );
    },
    [requestedWidth],
  );
  function commitWidth(value) {
    if (outlineWidth === undefined) setStoredWidth(value);
    onOutlineWidthChange?.(value);
  }
  const focusRequested = useRef(false);
  function viewFor(id) {
    const entries = model.scopeSpans(id);
    return (
      views[id] ?? {
        selected: entries.some((span) => span.spanId === defaultSelectedSpanId)
          ? defaultSelectedSpanId
          : (pathSpans(entries, id)[0]?.spanId ?? entries[0]?.spanId),
        expanded: entries
          .filter(
            (span) => !describeSpan(span).activation || span.spanId === id,
          )
          .map((span) => span.spanId),
      }
    );
  }
  const view = viewFor(scopeId);
  function updateView(update) {
    if (Object.hasOwn(update, "selected")) {
      setInspectorClosed(false);
      onLocationChange?.({ activationId: scopeId, spanId: update.selected });
    }
    setViews((previous) => ({
      ...previous,
      [scopeId]: { ...view, ...update },
    }));
  }
  function navigate(id) {
    if (id === scopeId || !model.scopes.has(id)) return;

    const entering =
      model.scopes.get(id).path.length >
      (model.scopes.get(scopeId)?.path.length ?? 0);
    setViews((previous) => ({
      ...previous,
      [scopeId]: entering ? { ...view, selected: id } : view,
    }));
    onLocationChange?.({ activationId: id, spanId: viewFor(id).selected });
    focusRequested.current = true;
    setInspectorClosed(false);
    setScope(id);
  }
  function closeInspector(event) {
    const root = event.currentTarget.closest(".eve-lens-trace-viewer");
    if (
      !focusPathSpan(
        root.querySelector(".eve-lens-trace-viewer-path"),
        view.selected,
      )
    )
      root
        .querySelector(
          '.eve-lens-trace-breadcrumbs button[aria-current="location"]',
        )
        ?.focus({ preventScroll: true });
    setInspectorClosed(true);
  }
  const selected = scopedSpans.find((span) => span.spanId === view.selected);
  const ancestry = model.scopes.get(scopeId)?.path ?? [];
  const items = ancestry.length
    ? ancestry.map((span) => ({
        id: span.spanId,
        label: describeSpan(span).label,
      }))
    : [{ id: "trace", label: trace?.label ?? "Trace" }];
  const value = {
    traceSpans: spans,
    scopedSpans,
    scopeId,
    selected,
    tokenUsage: usage.get(selected?.spanId),
    view,
    updateView,
    navigate,
    items,
    loading,
    scrollPositions,
    focusRequested,
    pathId,
    resizable,
    inspectorClosed,
    closeInspector,
    withTimeline,
    mode,
    setMode,
    storedHeight,
    setStoredHeight,
    operationsWidth,
    setOperationsWidth,
    previewWidth,
    commitWidth,
  };
  return (
    <Context.Provider value={value}>
      <ScopeMotion
        {...props}
        elementRef={ref}
        scopeId={scopeId}
        depth={items.length}
        aria-label={props["aria-label"] ?? "Trace viewer"}
        data-view-mode={mode}
        data-inspector-closed={inspectorClosed || undefined}
        className={classes(
          `eve-lens-trace-viewer${resizable ? " eve-lens-trace-viewer-resizable" : ""}`,
          className,
        )}
        style={{
          ...(resizable && requestedWidth !== undefined
            ? { "--trace-outline-width": `${requestedWidth}px` }
            : {}),
          ...(resizable && storedHeight !== undefined
            ? { "--trace-outline-height": `${storedHeight}px` }
            : {}),
          ...style,
        }}
      >
        {!error && header}
        {error ? (
          <Failure
            unavailable={unavailable}
            action={
              errorAction ??
              (!unavailable && onRetry && (
                <Button onClick={onRetry}>Retry</Button>
              ))
            }
          >
            {error}
          </Failure>
        ) : !loading && trace?.spans?.length === 0 ? (
          <TraceEmptyState action={emptyAction}>
            No spans recorded
          </TraceEmptyState>
        ) : !loading &&
          scopedSpans.length === 1 &&
          scopedSpans[0].spanId === scopeId &&
          isActivation(scopedSpans[0]) ? (
          <section className="eve-lens-single-execution">
            {!header && (
              <div className="eve-lens-trace-execution-header">
                <Breadcrumbs />
              </div>
            )}
            <TraceRawPanel
              span={scopedSpans[0]}
              tokenUsage={usage.get(scopeId)}
            />
          </section>
        ) : (
          <>
            {children ?? (
              <>
                {withTimeline ? <ViewSwitch /> : <Breadcrumbs />}
                <Path breadcrumbs={withTimeline && <Breadcrumbs />} />
                <PaneResize />
                <Raw />
              </>
            )}
            <span className="eve-lens-visually-hidden" role="status">
              {loading
                ? "Loading trace details…"
                : `Viewing ${items.at(-1)?.label} execution`}
            </span>
          </>
        )}
      </ScopeMotion>
    </Context.Provider>
  );
}
function Root(props) {
  const Viewer = props.viewState ? Controller : LocalController;
  return <Viewer key={props.trace?.traceId ?? "empty"} {...props} />;
}
function Breadcrumbs(props) {
  const { items, navigate, scopedSpans, scopeId, updateView } = useViewer();
  return (
    <TraceBreadcrumbs
      {...props}
      items={items}
      onNavigate={navigate}
      onSelectCurrent={
        scopedSpans.some((span) => span.spanId === scopeId)
          ? (id) => updateView({ selected: id })
          : undefined
      }
    />
  );
}
function ViewSwitch() {
  const { mode, setMode, pathId, withTimeline } = useViewer();
  if (!withTimeline) return null;
  return (
    <div className="eve-lens-trace-outline-header">
      <ToggleGroup
        aria-label="Trace view"
        aria-controls={pathId}
        className="eve-lens-trace-viewer-switch"
        value={[mode]}
        onValueChange={([nextMode], details) => {
          if (nextMode) setMode(nextMode);
          else details.cancel();
        }}
      >
        {viewModes.map(({ value, label, Icon }) => (
          <Toggle
            key={value}
            value={value}
            render={
              <IconButton label={label} size="small">
                <Icon focusable="false" />
              </IconButton>
            }
          />
        ))}
      </ToggleGroup>
    </div>
  );
}
function PaneResize(props) {
  const {
    pathId,
    resizable,
    inspectorClosed,
    mode,
    storedHeight,
    setStoredHeight,
    previewWidth,
    commitWidth,
  } = useViewer();
  const timeline = mode === "timeline";
  const previewHeight = useCallback(
    (value, { element, reason }) => {
      previewPaneSize(
        element.closest(".eve-lens-trace-viewer"),
        "--trace-outline-height",
        reason === "cancel" ? storedHeight : value,
      );
    },
    [storedHeight],
  );
  if (!resizable || inspectorClosed) return null;
  return (
    <ResizeHandle
      {...props}
      key={mode}
      className={classes("eve-lens-trace-pane-resizer", props.className)}
      aria-label={
        props["aria-label"] ??
        (timeline ? "Resize timeline" : "Resize trace outline")
      }
      aria-controls={pathId}
      orientation={timeline ? "horizontal" : "vertical"}
      measure={timeline ? measureTimeline : measureOutline}
      onValueChange={timeline ? previewHeight : previewWidth}
      onValueCommit={timeline ? setStoredHeight : commitWidth}
    />
  );
}
function Path({ breadcrumbs, ...props }) {
  const {
    traceSpans,
    scopedSpans,
    scopeId,
    items,
    view,
    updateView,
    navigate,
    loading,
    scrollPositions,
    focusRequested,
    pathId,
    mode,
    operationsWidth,
    setOperationsWidth,
  } = useViewer();
  const timeline = mode === "timeline";
  const scrollKey = timeline ? JSON.stringify(["timeline", scopeId]) : scopeId;
  const restored = useRef(null);
  const hasSpans = scopedSpans.length > 0;
  const attach = useCallback(
    (node) => {
      if (!node) return;
      if (loading || !hasSpans) {
        restored.current = null;
        return;
      }
      if (
        restored.current?.node === node &&
        restored.current.key === scrollKey &&
        !focusRequested.current
      )
        return;
      const position = scrollPositions.current.get(scrollKey);
      node.scrollTop = position?.top ?? 0;
      node.scrollLeft = position?.left ?? 0;
      if (focusRequested.current && focusPathSpan(node, view.selected))
        focusRequested.current = false;
      restored.current = { node, key: scrollKey };
    },
    [
      scrollKey,
      scrollPositions,
      focusRequested,
      view.selected,
      loading,
      hasSpans,
    ],
  );

  function activateSpan(id) {
    const span = scopedSpans.find((span) => span.spanId === id);
    if (span && isActivation(span) && id !== scopeId) navigate(id);
    else updateView({ selected: id });
  }

  const content = loading ? (
    <LoadingState appearance="rows" />
  ) : timeline ? (
    <SpanWaterfall
      spans={pathSpans(scopedSpans, scopeId)}
      selectedSpanId={view.selected}
    >
      <SpanWaterfall.Timeline
        key={scopeId}
        traceSpans={traceSpans}
        scopeSpans={items.length > 1 ? scopedSpans : undefined}
        operationsHeader={breadcrumbs}
        operationsWidth={operationsWidth}
        onOperationsWidthChange={setOperationsWidth}
        onActivateSpan={activateSpan}
        getLabel={(span) => describeSpan(span).label}
        getIcon={getOperationIcon}
        getEndIcon={(span) =>
          isActivation(span) ? OpenExecutionIcon : undefined
        }
        getDescription={(span) => {
          const { kind, activation } = describeSpan(span);
          return activation ? "Subagent. Opens agent execution." : `${kind}.`;
        }}
      />
    </SpanWaterfall>
  ) : (
    <TracePath
      {...props}
      spans={scopedSpans}
      selectedSpanId={view.selected}
      expandedSpanIds={view.expanded}
      currentActivationId={scopeId}
      onExpandedChange={(expanded) => updateView({ expanded })}
      onSelectSpan={activateSpan}
    />
  );
  const surface = {
    id: pathId,
    "data-trace-surface": "path",
    className: "eve-lens-trace-viewer-path",
    ref: attach,
    onScroll(event) {
      if (!loading && hasSpans && event.target === event.currentTarget)
        scrollPositions.current.set(scrollKey, {
          top: event.currentTarget.scrollTop,
          left: event.currentTarget.scrollLeft,
        });
    },
  };
  return (
    <div {...surface}>
      {breadcrumbs && (!timeline || loading) && (
        <div className="eve-lens-trace-execution-header">{breadcrumbs}</div>
      )}
      {content}
    </div>
  );
}

function Raw(props) {
  const {
    selected,
    tokenUsage,
    loading,
    scopeId,
    scrollPositions,
    inspectorClosed,
    closeInspector,
  } = useViewer();
  const key = JSON.stringify(["raw", scopeId, selected?.spanId]);
  const attachContent = useCallback(
    (node) => {
      if (!node) return;
      const position = scrollPositions.current.get(key);
      node.scrollTop = position?.top ?? 0;
      node.scrollLeft = position?.left ?? 0;
    },
    [key, scrollPositions],
  );
  if (inspectorClosed) return null;

  return (
    <div
      className="eve-lens-trace-viewer-raw"
      data-trace-surface="raw"
      onScrollCapture={(event) => {
        if (event.target.tagName === "PRE")
          scrollPositions.current.set(key, {
            top: event.target.scrollTop,
            left: event.target.scrollLeft,
          });
      }}
    >
      <TraceRawPanel
        contentRef={attachContent}
        {...props}
        span={selected}
        tokenUsage={tokenUsage}
        loading={loading}
        announceLoading={false}
        onClose={closeInspector}
      />
    </div>
  );
}
function Failure({ unavailable, action, children }) {
  return unavailable ? (
    <TraceEmptyState urgent action={action}>
      {children}
    </TraceEmptyState>
  ) : (
    <Notice variant="blocked" urgent action={action}>
      {children}
    </Notice>
  );
}
export const TraceViewer = Object.assign(Root, {
  Failure,
  Breadcrumbs,
  ViewSwitch,
  Path,
  ResizeHandle: PaneResize,
  Raw,
});
