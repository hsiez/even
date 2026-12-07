import React, {
  createContext,
  useContext,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { TraceBreadcrumbs } from "../TraceBreadcrumbs/TraceBreadcrumbs";
import { TracePath } from "../TracePath/TracePath";
import { TraceRawPanel } from "../TraceRawPanel/TraceRawPanel";
import { Notice } from "../Notice/Notice";
import { LoadingState } from "../LoadingState/LoadingState";
import { Button } from "../Button/Button";
import { classes } from "../presentation";
import {
  describeSpan,
  pathSpans,
  traceScopes,
  traceTokenUsage,
} from "../../traces/traceModel";
import { ScopeMotion } from "./ScopeMotion";
import { ResizeHandle } from "../ResizeHandle/ResizeHandle";
import { paneMeasurements, previewPaneWidth } from "../ResizeHandle/paneSizing";

const Context = createContext(null);
const emptySpans = [];
function measureOutline(handle) {
  const root = handle.closest(".even-trace-viewer");
  const path = root.querySelector(".even-trace-viewer-path");
  const bounds = paneMeasurements(
    root,
    path.closest(".even-trace-viewer > *"),
    root.querySelector(".even-trace-viewer-raw"),
  );
  root.dataset.paneLayout = bounds.max <= bounds.min ? "stacked" : "columns";
  return bounds;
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
  const scrollPositions = useRef(new Map());
  return {
    requestedScope,
    setScope,
    views,
    setViews,
    storedWidth,
    setStoredWidth,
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
  outlineWidth,
  onOutlineWidthChange,
  loading = false,
  error,
  onRetry,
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
    scrollPositions,
  } = viewState;
  const scopeId = model.scopes.has(requestedScope)
    ? requestedScope
    : (model.owner(defaultSelectedSpanId) ?? model.initial ?? "trace");
  const scopedSpans = model.scopeSpans(scopeId);
  const pathId = useId();
  const requestedWidth = outlineWidth ?? storedWidth;
  const previewWidth = useCallback(
    (value, { element, reason }) => {
      previewPaneWidth(
        element.closest(".even-trace-viewer"),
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
    if (Object.hasOwn(update, "selected"))
      onLocationChange?.({ activationId: scopeId, spanId: update.selected });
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
    setScope(id);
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
    scopedSpans,
    scopeId,
    selected,
    tokenUsage: usage.get(selected?.spanId),
    view,
    updateView,
    navigate,
    items,
    loading,
    error,
    onRetry,
    scrollPositions,
    focusRequested,
    pathId,
    resizable,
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
        className={classes(
          `even-trace-viewer${resizable ? " even-trace-viewer-resizable" : ""}`,
          className,
        )}
        style={{
          ...(resizable && requestedWidth !== undefined
            ? { "--trace-outline-width": `${requestedWidth}px` }
            : {}),
          ...style,
        }}
      >
        {children ?? (
          <>
            <Breadcrumbs />
            <Path />
            <PaneResize />
            <Raw />
          </>
        )}
        <span className="even-visually-hidden" role="status">
          {loading
            ? "Loading trace details…"
            : `Viewing ${items.at(-1)?.label} execution`}
        </span>
      </ScopeMotion>
    </Context.Provider>
  );
}
function Root(props) {
  const Viewer = props.viewState ? Controller : LocalController;
  return <Viewer key={props.trace?.traceId ?? "empty"} {...props} />;
}
function Breadcrumbs({ showBack = true, ...props }) {
  const { items, navigate, scopedSpans, scopeId, updateView } = useViewer();
  return (
    <TraceBreadcrumbs
      {...props}
      showBack={showBack}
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
function PaneResize(props) {
  const { pathId, resizable, previewWidth, commitWidth } = useViewer();
  if (!resizable) return null;
  return (
    <ResizeHandle
      {...props}
      className={classes("even-trace-pane-resizer", props.className)}
      aria-label={props["aria-label"] ?? "Resize trace outline"}
      aria-controls={pathId}
      measure={measureOutline}
      onValueChange={previewWidth}
      onValueCommit={commitWidth}
    />
  );
}
function Path(props) {
  const {
    scopedSpans,
    scopeId,
    view,
    updateView,
    navigate,
    loading,
    error,
    onRetry,
    scrollPositions,
    focusRequested,
    pathId,
  } = useViewer();
  const restored = useRef(null);
  const hasSpans = scopedSpans.length > 0;
  const attach = useCallback(
    (node) => {
      if (!node) return;
      if (loading || error || !hasSpans) {
        restored.current = null;
        return;
      }
      if (
        restored.current?.node === node &&
        restored.current.scopeId === scopeId &&
        !focusRequested.current
      )
        return;
      const position = scrollPositions.current.get(scopeId);
      node.scrollTop = position?.top ?? 0;
      node.scrollLeft = position?.left ?? 0;
      if (focusRequested.current) {
        const target =
          [...node.querySelectorAll('[role="treeitem"]')].find(
            (item) => item.dataset.spanId === view.selected,
          ) ?? node.querySelector('[role="treeitem"]');
        if (target) {
          target.focus({ preventScroll: true });
          focusRequested.current = false;
        }
      }
      restored.current = { node, scopeId };
    },
    [
      scopeId,
      scrollPositions,
      focusRequested,
      view.selected,
      loading,
      error,
      hasSpans,
    ],
  );
  return (
    <div
      className="even-trace-viewer-path"
      id={pathId}
      data-trace-surface="path"
      ref={attach}
      onScroll={(event) => {
        if (
          !loading &&
          !error &&
          hasSpans &&
          event.target === event.currentTarget
        )
          scrollPositions.current.set(scopeId, {
            top: event.currentTarget.scrollTop,
            left: event.currentTarget.scrollLeft,
          });
      }}
    >
      {error ? (
        <Notice
          urgent
          action={onRetry && <Button onClick={onRetry}>Retry</Button>}
        >
          {error}
        </Notice>
      ) : loading ? (
        <LoadingState appearance="rows" />
      ) : (
        <TracePath
          {...props}
          spans={scopedSpans}
          selectedSpanId={view.selected}
          expandedSpanIds={view.expanded}
          currentActivationId={scopeId}
          onExpandedChange={(expanded) => updateView({ expanded })}
          onSelectSpan={(id) => {
            const span = scopedSpans.find((span) => span.spanId === id);
            if (span && describeSpan(span).activation && id !== scopeId)
              navigate(id);
            else updateView({ selected: id });
          }}
        />
      )}
    </div>
  );
}
function Raw(props) {
  const {
    selected,
    tokenUsage,
    loading,
    error,
    onRetry,
    scopeId,
    scrollPositions,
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
  return (
    <div
      className="even-trace-viewer-raw"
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
        error={error}
        onRetry={onRetry}
      />
    </div>
  );
}
export const TraceViewer = Object.assign(Root, {
  Breadcrumbs,
  Path,
  ResizeHandle: PaneResize,
  Raw,
});
