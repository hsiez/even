import React, { useCallback, useId, useReducer, useRef } from "react";
import { RegisteredTab } from "../../components/WorkbenchTabs/RegisteredTab";
import {
  Button,
  MessageComposer,
  Notice,
  Sidebar,
  ThemeToggle,
  Timestamp,
  TraceStatus,
  TraceViewer,
  WorkbenchLayout,
  WorkbenchTabs,
} from "../../components";
import { TraceExplorer } from "./TraceExplorer";
import { createWorkspace, workspaceReducer } from "./workspaceState";
import { useTraceDetail } from "./useTraceData";
import "./HomePage.css";

export function HomePage({
  workspaceName = "Workspace",
  agents = [],
  traces = [],
  actions,
  theme,
  onThemeChange,
  dataLabel,
  initialQuery = "",
  initialAgentId = "",
  allowAllAgents = true,
  tracePresentation = "inspector",
  ...explorerProps
}) {
  const agentsLabel = useId();
  const [workspace, dispatch] = useReducer(workspaceReducer, null, () =>
    createWorkspace(
      initialAgentId || (allowAllAgents ? "" : (agents[0]?.id ?? "")),
      initialQuery,
    ),
  );
  const { agentId, spaces } = workspace;
  const space = spaces.find((item) => item.agentId === agentId);
  const tabRefs = useRef(new Map());
  const nextId = useRef(0);
  const focusRequested = useRef(false);
  const refKey = (source, tab) => JSON.stringify([source, tab]);
  const registerTab = useCallback(
    (key, node) => {
      if (!node) {
        tabRefs.current.delete(key);
        return;
      }
      tabRefs.current.set(key, node);
      const currentSpace = workspace.spaces.find(
        (item) => item.agentId === workspace.agentId,
      );
      const activeKey = JSON.stringify([
        workspace.agentId,
        currentSpace.activeTabId,
      ]);
      if (key === activeKey && focusRequested.current) {
        node.focus({ preventScroll: true });
        focusRequested.current = false;
      }
    },
    [workspace],
  );
  function openTab(kind) {
    focusRequested.current = true;
    dispatch({ type: "open", kind, id: `tab-${++nextId.current}` });
  }
  function closeTab(id) {
    focusRequested.current = true;
    dispatch({ type: "close", id });
  }
  function openTrace(trace, location, record) {
    focusRequested.current = true;
    dispatch({
      type: "open-trace",
      trace,
      selectedSpanId: location?.spanId,
      initialActivationId: location?.activationId,
      record,
      id: `tab-${++nextId.current}`,
    });
  }
  return (
    <WorkbenchLayout
      className="even-home"
      navigation={
        <Sidebar className="even-home-sidebar" label="Workspace navigation">
          <div className="even-home-brand">
            <span className="even-home-mark" aria-hidden="true">
              e
            </span>
            <span>even</span>
          </div>
          <div className="even-home-workspace">
            <span>Workspace</span>
            <strong>{workspaceName}</strong>
          </div>
          <div className="even-home-agent-heading">
            <h2 id={agentsLabel}>Agents</h2>
            <span>{agents.length}</span>
          </div>
          <ul className="even-home-agents" aria-labelledby={agentsLabel}>
            {allowAllAgents && (
              <li>
                <Button
                  variant="ghost"
                  aria-pressed={!agentId}
                  onClick={() => dispatch({ type: "visit", agentId: "" })}
                >
                  <span>All agents</span>
                  <span className="even-home-count" aria-hidden="true">
                    {traces.length}
                  </span>
                </Button>
              </li>
            )}
            {agents.map((agent) => (
              <li key={agent.id}>
                <Button
                  variant="ghost"
                  aria-pressed={agentId === agent.id}
                  onClick={() => dispatch({ type: "visit", agentId: agent.id })}
                >
                  <span>{agent.name ?? agent.id}</span>
                  {!explorerProps.dataSource && (
                    <span className="even-home-count" aria-hidden="true">
                      {
                        traces.filter((trace) => trace.agentId === agent.id)
                          .length
                      }
                    </span>
                  )}
                </Button>
              </li>
            ))}
          </ul>
          <div className="even-home-sidebar-footer">
            <p className="even-home-sidebar-note">
              Inspect the execution behind every response.
            </p>
            {onThemeChange && (
              <ThemeToggle value={theme} onValueChange={onThemeChange} />
            )}
          </div>
        </Sidebar>
      }
    >
      <div className="even-home-context">
        <p className="even-home-breadcrumb">
          {workspaceName}
          <span aria-hidden="true"> / </span>
          {agents.find((agent) => agent.id === agentId)?.name ??
            (agentId || "Observability")}
        </p>
        <div className="even-home-actions">{actions}</div>
      </div>
      {spaces.map((item) => (
        <WorkbenchTabs
          key={item.agentId}
          value={item.activeTabId}
          hidden={item.agentId !== agentId}
          onValueChange={(id) =>
            dispatch({ type: "activate", agentId: item.agentId, id })
          }
        >
          <WorkbenchTabs.Bar>
            <WorkbenchTabs.List
              label={`${agents.find((agent) => agent.id === item.agentId)?.name ?? (item.agentId || "All agents")} workbench tabs`}
            >
              {item.tabs.map((tab) => (
                <RegisteredTab
                  key={tab.id}
                  kind={tab.kind}
                  value={tab.id}
                  nodeKey={refKey(item.agentId, tab.id)}
                  register={registerTab}
                  onClose={tab.pinned ? undefined : () => closeTab(tab.id)}
                >
                  {tab.label}
                </RegisteredTab>
              ))}
            </WorkbenchTabs.List>
            <WorkbenchTabs.New
              onCreate={openTab}
              finalFocus={() =>
                tabRefs.current.get(refKey(agentId, space.activeTabId))
              }
            />
          </WorkbenchTabs.Bar>
          {item.tabs.map((tab) =>
            tab.kind === "traces" ? (
              <TraceExplorer
                key={tab.id}
                {...explorerProps}
                agents={agents}
                traces={traces}
                agentId={item.agentId}
                tabId={tab.id}
                onOpenTrace={
                  tracePresentation === "tab" ? openTrace : undefined
                }
                initialQuery={tab.initialQuery}
                header={<ViewHeader title={tab.label} dataLabel={dataLabel} />}
                active={item.agentId === agentId && item.activeTabId === tab.id}
              />
            ) : tab.kind === "trace" ? (
              <TraceTab
                key={tab.id}
                tab={tab}
                dataLabel={dataLabel}
                dataSource={explorerProps.dataSource}
              />
            ) : (
              <WorkbenchTabs.Panel
                key={tab.id}
                value={tab.id}
                keepMounted={false}
              >
                {item.agentId === agentId && item.activeTabId === tab.id && (
                  <>
                    <ViewHeader title={tab.label} dataLabel={dataLabel} />
                    <section
                      className="even-home-playground"
                      aria-label="Playground preview"
                    >
                      <h2>Chat playground</h2>
                      <Notice>
                        Layout preview · Live conversations are not connected
                        yet. Opening this tab does not start an agent.
                      </Notice>
                      <MessageComposer disabled />
                    </section>
                  </>
                )}
              </WorkbenchTabs.Panel>
            ),
          )}
        </WorkbenchTabs>
      ))}
    </WorkbenchLayout>
  );
}

function TraceTab({ tab, dataLabel, dataSource }) {
  const detail = useTraceDetail(
    tab.record ? undefined : dataSource,
    tab.trace.agentId,
    tab.trace.traceId,
  );
  const trace = tab.record
    ? { ...tab.trace, ...tab.record }
    : dataSource
      ? { ...tab.trace, spans: detail.trace?.spans ?? [] }
      : tab.trace;
  return (
    <WorkbenchTabs.Panel value={tab.id}>
      <section className="even-home-trace-page" aria-label="Trace details">
        <header className="even-home-trace-page-header">
          <div className="even-home-trace-page-title">
            <h1>{trace.label ?? "Recorded execution"}</h1>
            <TraceStatus
              errorCount={trace.errorSpanCount}
              complete={trace.complete}
            />
            {dataLabel && (
              <span className="even-home-data-label">{dataLabel}</span>
            )}
          </div>
          <div className="even-home-trace-page-metadata">
            <Timestamp value={trace.startedAt} />
            <span className="even-home-trace-page-id">
              Trace {trace.traceId}
            </span>
          </div>
        </header>
        <TraceViewer
          className="even-home-trace-page-viewer"
          trace={trace}
          initialActivationId={tab.initialActivationId}
          defaultSelectedSpanId={tab.selectedSpanId}
          loading={detail.loading}
          error={detail.error}
          onRetry={detail.refresh}
        >
          <TraceViewer.Breadcrumbs />
          <TraceViewer.Path categoryAppearance="label" />
          <TraceViewer.Raw />
        </TraceViewer>
      </section>
    </WorkbenchTabs.Panel>
  );
}

function ViewHeader({ title, dataLabel }) {
  return (
    <header className="even-home-header even-home-control-area">
      <div className="even-home-title">
        <h1>{title}</h1>
        {dataLabel && <span className="even-home-data-label">{dataLabel}</span>}
      </div>
    </header>
  );
}
