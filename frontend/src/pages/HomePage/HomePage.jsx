import React, { useCallback, useId, useReducer, useRef, useState } from "react";
import { RegisteredTab } from "../../components/WorkbenchTabs/RegisteredTab";
import {
  Button,
  IconButton,
  Menu,
  Sidebar,
  TabHome,
  ThemeToggle,
  Timestamp,
  TraceStatus,
  TraceViewer,
  WorkbenchLayout,
  WorkbenchTabs,
} from "../../components";
import {
  MoreOptionsIcon,
  LightThemeIcon,
  DarkThemeIcon,
  SelectedIcon,
} from "../../components/icons";
import { TraceExplorer } from "./TraceExplorer";
import { createWorkspace, workspaceReducer } from "./workspaceState";
import { useTraceDetail } from "./useTraceData";
import { PlaygroundTab } from "./PlaygroundTab";
import "./HomePage.css";

export function HomePage({
  workspaceName = "Workspace",
  agents = [],
  traces = [],
  sessions = [],
  actions,
  theme,
  onThemeChange,
  initialQuery = "",
  initialAgentId = "",
  allowAllAgents = true,
  navigation = "sidebar",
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
  const tabRefs = useRef(new Map());
  const nextId = useRef(0);
  const focusRequested = useRef(false);
  const sessionRequest = useRef();
  const [sessionCatalog, setSessionCatalog] = useState();
  const catalogLifetime = useCallback((node) => {
    if (node) return () => sessionRequest.current?.abort();
  }, []);
  async function refreshSessions() {
    if (!explorerProps.dataSource?.sessions) return;
    sessionRequest.current?.abort();
    const controller = new AbortController();
    sessionRequest.current = controller;
    setSessionCatalog((previous) => ({
      items: previous?.items ?? [],
      loading: true,
    }));
    try {
      const result = await explorerProps.dataSource.sessions({
        signal: controller.signal,
      });
      if (!controller.signal.aborted)
        setSessionCatalog({ items: result.sessions });
    } catch (error) {
      if (!controller.signal.aborted)
        setSessionCatalog({ items: [], error: error.message });
    }
  }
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
  function openTab(kind, sessionId) {
    focusRequested.current = true;
    dispatch({ type: "open", kind, sessionId, id: `tab-${++nextId.current}` });
    if (kind === "home") void refreshSessions();
  }
  function closeTab(id) {
    focusRequested.current = true;
    dispatch({ type: "close", id });
  }
  function chooseView(agentId, id, kind, destination) {
    focusRequested.current = true;
    dispatch({
      type: "choose-view",
      agentId,
      id,
      kind,
      chatAgentId: destination?.agentId,
      sessionId: destination?.sessionId,
    });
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
      ref={catalogLifetime}
      className="even-home"
      navigation={
        navigation === "sidebar" && (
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
                    onClick={() =>
                      dispatch({ type: "visit", agentId: agent.id })
                    }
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
        )
      }
    >
      {navigation === "project-bar" && (
        <header className="even-home-project-bar">
          <div className="even-home-project-identity">
            <div className="even-home-brand">
              <span className="even-home-mark" aria-hidden="true">
                e
              </span>
              <span>even</span>
            </div>
            <span className="even-home-project-separator" aria-hidden="true">
              /
            </span>
            <span className="even-home-project-name" title={workspaceName}>
              {workspaceName}
            </span>
            {onThemeChange && (
              <Menu>
                <Menu.Trigger
                  render={<IconButton label="Project menu" variant="ghost" />}
                >
                  <MoreOptionsIcon aria-hidden="true" focusable="false" />
                </Menu.Trigger>
                <Menu.Content align="end" aria-label="Project menu">
                  <Menu.Group>
                    <Menu.GroupLabel>Theme</Menu.GroupLabel>
                    <Menu.RadioGroup
                      value={theme}
                      onValueChange={onThemeChange}
                      aria-label="Color theme"
                    >
                      <Menu.RadioItem value="light" closeOnClick>
                        <span className="even-menu-item-label">
                          <LightThemeIcon
                            className="even-menu-icon"
                            aria-hidden="true"
                            focusable="false"
                          />
                          Light
                        </span>
                        <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                          <SelectedIcon
                            className="even-menu-icon"
                            focusable="false"
                          />
                        </Menu.RadioItemIndicator>
                      </Menu.RadioItem>
                      <Menu.RadioItem value="dark" closeOnClick>
                        <span className="even-menu-item-label">
                          <DarkThemeIcon
                            className="even-menu-icon"
                            aria-hidden="true"
                            focusable="false"
                          />
                          Dark
                        </span>
                        <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                          <SelectedIcon
                            className="even-menu-icon"
                            focusable="false"
                          />
                        </Menu.RadioItemIndicator>
                      </Menu.RadioItem>
                    </Menu.RadioGroup>
                  </Menu.Group>
                </Menu.Content>
              </Menu>
            )}
          </div>
        </header>
      )}
      {actions && (
        <div className="even-home-actions-area">
          <div className="even-home-actions">{actions}</div>
        </div>
      )}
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
            <WorkbenchTabs.New onClick={() => openTab("home")} />
          </WorkbenchTabs.Bar>
          {item.tabs.map((tab) =>
            tab.kind === "traces" ? (
              <TraceExplorer
                key={tab.id}
                {...explorerProps}
                agents={agents}
                traces={traces}
                agentId={tab.sessionId ? "" : item.agentId}
                tabId={tab.id}
                onOpenTrace={
                  tracePresentation === "tab" ? openTrace : undefined
                }
                initialQuery={tab.initialQuery}
                header={<ViewHeader title={tab.label} />}
                active={item.agentId === agentId && item.activeTabId === tab.id}
              />
            ) : tab.kind === "trace" ? (
              <TraceTab
                key={tab.id}
                tab={tab}
                dataSource={explorerProps.dataSource}
              />
            ) : tab.kind === "home" ? (
              <WorkbenchTabs.Panel key={tab.id} value={tab.id}>
                <TabHome
                  agents={agents}
                  sessions={sessionCatalog?.items ?? sessions}
                  sessionsLoading={sessionCatalog?.loading}
                  sessionsError={sessionCatalog?.error}
                  onChoose={(kind, destination) =>
                    chooseView(item.agentId, tab.id, kind, destination)
                  }
                />
              </WorkbenchTabs.Panel>
            ) : (
              <WorkbenchTabs.Panel key={tab.id} value={tab.id}>
                <>
                  <PlaygroundTab
                    agents={agents}
                    onOpenTrace={openTrace}
                    onOpenSessionTraces={(sessionId) =>
                      openTab("traces", sessionId)
                    }
                    onValidateAttachments={
                      explorerProps.dataSource?.preflightAttachments
                    }
                    initialAgentId={tab.chatAgentId ?? item.agentId}
                    sessionId={tab.sessionId}
                    baseUrlForAgent={
                      explorerProps.dataSource?.playgroundBaseUrl
                    }
                  />
                </>
              </WorkbenchTabs.Panel>
            ),
          )}
        </WorkbenchTabs>
      ))}
    </WorkbenchLayout>
  );
}

function TraceTab({ tab, dataSource }) {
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

function ViewHeader({ title }) {
  return (
    <header className="even-home-header even-home-control-area">
      <h1>{title}</h1>
    </header>
  );
}
