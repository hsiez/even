import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
} from "react";
import { RegisteredTab } from "../../components/WorkbenchTabs/RegisteredTab";
import { Button } from "../../components/Button/Button";
import { CopyButton } from "../../components/CopyButton/CopyButton";
import { Duration } from "../../components/Duration/Duration";
import { IconButton } from "../../components/IconButton/IconButton";
import { LoadingState } from "../../components/LoadingState/LoadingState";
import { Menu } from "../../components/Menu/Menu";
import { Sidebar } from "../../components/Sidebar/Sidebar";
import { TabHome } from "../../components/TabHome/TabHome";
import { ThemeToggle } from "../../components/ThemeToggle/ThemeToggle";
import { Timestamp } from "../../components/Timestamp/Timestamp";
import { Tooltip } from "../../components/Tooltip/Tooltip";
import { TraceStatus } from "../../components/TraceStatus/TraceStatus";
import {
  TraceViewer,
  useTraceViewState,
} from "../../components/TraceViewer/TraceViewer";
import { WorkbenchLayout } from "../../components/WorkbenchLayout/WorkbenchLayout";
import { WorkbenchTabs } from "../../components/WorkbenchTabs/WorkbenchTabs";
import {
  MoreOptionsIcon,
  LightThemeIcon,
  DarkThemeIcon,
  SelectedIcon,
} from "../../components/icons";
import { metricValue } from "../../components/TraceTable/metrics";
import { TraceExplorer } from "./TraceExplorer";
import {
  createWorkspace,
  retainActiveTraceTab,
  workspaceReducer,
  workspaceTabKey,
} from "./workspaceState";
import {
  initialWorkspaceNavigation,
  syncWorkspaceNavigation,
} from "./workspaceNavigation";
import { useTraceDetail } from "./useTraceData";
import "./HomePage.css";

const PlaygroundTab = lazy(() =>
  import("./PlaygroundTab").then(({ PlaygroundTab }) => ({
    default: PlaygroundTab,
  })),
);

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
  initialHome = false,
  workspaceLoading = false,
  restoringChat = false,
  startupTrace,
  allowAllAgents = true,
  navigation = "sidebar",
  tracePresentation = "inspector",
  browser,
  persistenceScope,
  ...explorerProps
}) {
  const agentsLabel = useId();
  const [workspace, dispatch] = useReducer(workspaceReducer, null, () => {
    const fallback = createWorkspace(
      initialAgentId || (allowAllAgents ? "" : (agents[0]?.id ?? "")),
      initialQuery,
      initialHome,
    );
    if (restoringChat)
      return workspaceReducer(fallback, {
        type: "choose-view",
        id: "launcher",
        kind: "playground",
      });
    return browser || startupTrace
      ? retainActiveTraceTab(
          initialWorkspaceNavigation({
            browser,
            scope: persistenceScope,
            agents,
            allowAllAgents,
            fallback,
            linkedTrace: startupTrace?.route,
          }),
        )
      : fallback;
  });
  const { agentId, spaces, retainedTraceTabs } = workspace;
  const matchesStartup = (tab) =>
    tab.kind === "trace" &&
    tab.trace.agentId === startupTrace?.route.agent &&
    tab.trace.traceId === startupTrace?.route.trace;
  const releaseStartupTrace = startupTrace?.onRelease;
  const retainsStartupTrace =
    startupTrace &&
    spaces.some((space) =>
      space.tabs.some(
        (tab) =>
          matchesStartup(tab) &&
          retainedTraceTabs.includes(workspaceTabKey(space.agentId, tab.id)),
      ),
    );
  useEffect(() => {
    if (!retainsStartupTrace) releaseStartupTrace?.();
  }, [releaseStartupTrace, retainsStartupTrace]);
  useEffect(() => {
    if (browser)
      syncWorkspaceNavigation({
        browser,
        scope: persistenceScope,
        workspace,
        agents,
      });
  }, [agents, browser, persistenceScope, workspace]);
  const tabRefs = useRef(new Map());
  const focusRequested = useRef(false);
  const sessionRequest = useRef();
  const [sessionCatalog, setSessionCatalog] = useState();
  const source = explorerProps.dataSource;
  const refreshSessions = useCallback(async () => {
    if (!source?.sessions) return;
    sessionRequest.current?.abort();
    const controller = new AbortController();
    sessionRequest.current = controller;
    setSessionCatalog((previous) => ({
      items: previous?.items ?? [],
      loading: true,
    }));
    try {
      const result = await source.sessions({
        signal: controller.signal,
      });
      if (!controller.signal.aborted)
        setSessionCatalog({ items: result.sessions });
    } catch (error) {
      if (!controller.signal.aborted)
        setSessionCatalog({ items: [], error: error.message });
    }
  }, [source]);
  const catalogLifetime = useCallback(
    (node) => {
      if (!node) return;
      if (initialHome) void refreshSessions();
      return () => sessionRequest.current?.abort();
    },
    [initialHome, refreshSessions],
  );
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
      const activeKey = workspaceTabKey(
        workspace.agentId,
        currentSpace.activeTabId,
      );
      if (key === activeKey && focusRequested.current) {
        node.focus({ preventScroll: true });
        focusRequested.current = false;
      }
    },
    [workspace],
  );
  function openTab(kind, sessionId) {
    focusRequested.current = true;
    dispatch({
      type: "open",
      kind,
      sessionId,
      id: `tab-${crypto.randomUUID()}`,
    });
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
      id: `tab-${crypto.randomUUID()}`,
    });
  }
  function updateTab(space, tab, patch) {
    dispatch({
      type: "update-tab",
      agentId: space.agentId,
      id: tab.id,
      kind: tab.kind,
      patch,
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
                  nodeKey={workspaceTabKey(item.agentId, tab.id)}
                  register={registerTab}
                  onClose={
                    tab.pinned ||
                    workspaceLoading ||
                    (tab.kind === "home" && item.tabs.length === 1)
                      ? undefined
                      : () => closeTab(tab.id)
                  }
                >
                  {tab.label}
                </RegisteredTab>
              ))}
            </WorkbenchTabs.List>
            <WorkbenchTabs.New
              disabled={workspaceLoading}
              onClick={() => openTab("home")}
            />
            {navigation === "project-bar" && onThemeChange && (
              <ProjectMenu theme={theme} onThemeChange={onThemeChange} />
            )}
          </WorkbenchTabs.Bar>
          {item.tabs
            .flatMap((tab) =>
              tab.kind === "home" && tab.preloadTrace
                ? [tab, { ...tab, kind: "traces", preloadOnly: true }]
                : [tab],
            )
            .map((tab) => (
              <RestoredPanel
                key={tab.kind === "home" ? `home-${tab.id}` : tab.id}
                deferred={tab.kind !== "trace" && tab.deferred}
                active={item.agentId === agentId && item.activeTabId === tab.id}
                tabId={tab.id}
              >
                {tab.kind === "traces" ? (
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
                    controlledQuery={
                      browser ? (tab.initialQuery ?? "") : undefined
                    }
                    onQueryChange={(query) =>
                      updateTab(item, tab, { initialQuery: query })
                    }
                    title={tab.label}
                    preloadOnly={tab.preloadOnly}
                    active={
                      !tab.preloadOnly &&
                      item.agentId === agentId &&
                      item.activeTabId === tab.id
                    }
                  />
                ) : tab.kind === "trace" ? (
                  <TraceTabPanel
                    tab={tab}
                    retained={retainedTraceTabs.includes(
                      workspaceTabKey(item.agentId, tab.id),
                    )}
                    dataSource={source}
                    traces={traces}
                    startupDetail={
                      matchesStartup(tab) ? startupTrace.detail : undefined
                    }
                    onLocationChange={({ activationId, spanId }) => {
                      if (matchesStartup(tab))
                        startupTrace.onLocationChange?.({
                          activationId,
                          spanId,
                        });
                      if (browser)
                        updateTab(item, tab, {
                          initialActivationId: activationId,
                          selectedSpanId: spanId,
                        });
                    }}
                  />
                ) : tab.kind === "home" ? (
                  <WorkbenchTabs.Panel key={`home-${tab.id}`} value={tab.id}>
                    <TabHome
                      agents={agents}
                      sessions={sessionCatalog?.items ?? sessions}
                      workspaceLoading={workspaceLoading}
                      sessionsLoading={
                        sessionCatalog?.loading ??
                        (initialHome && !!source?.sessions && !sessionCatalog)
                      }
                      sessionsError={sessionCatalog?.error}
                      onChoose={(kind, destination) =>
                        chooseView(item.agentId, tab.id, kind, destination)
                      }
                    />
                  </WorkbenchTabs.Panel>
                ) : (
                  <WorkbenchTabs.Panel key={tab.id} value={tab.id}>
                    <Suspense
                      fallback={
                        <LoadingState
                          appearance="composer"
                          label={
                            tab.sessionId || restoringChat
                              ? "Resuming conversation…"
                              : "Loading conversation…"
                          }
                        />
                      }
                    >
                      <PlaygroundTab
                        agents={agents}
                        restoring={restoringChat}
                        onOpenTrace={openTrace}
                        onOpenSessionTraces={(sessionId) =>
                          openTab("traces", sessionId)
                        }
                        onValidateAttachments={
                          explorerProps.dataSource?.preflightAttachments
                        }
                        initialAgentId={tab.chatAgentId ?? item.agentId}
                        sessionId={tab.sessionId}
                        onAgentChange={
                          browser
                            ? (chatAgentId) =>
                                updateTab(item, tab, { chatAgentId })
                            : undefined
                        }
                        onSessionChange={
                          browser
                            ? (chatAgentId, sessionId) =>
                                updateTab(item, tab, { chatAgentId, sessionId })
                            : undefined
                        }
                        baseUrlForAgent={
                          explorerProps.dataSource?.playgroundBaseUrl
                        }
                      />
                    </Suspense>
                  </WorkbenchTabs.Panel>
                )}
              </RestoredPanel>
            ))}
        </WorkbenchTabs>
      ))}
    </WorkbenchLayout>
  );
}

function RestoredPanel({ deferred, active, tabId, children }) {
  const [opened, setOpened] = useState(!deferred || active);
  if (active && !opened) setOpened(true);
  return opened || active ? children : <WorkbenchTabs.Panel value={tabId} />;
}

function ProjectMenu({ theme, onThemeChange }) {
  return (
    <Menu>
      <Menu.Trigger
        render={
          <IconButton
            className="even-workbench-tab-action even-home-project-menu"
            label="Project menu"
            variant="ghost"
            size="medium"
          />
        }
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
            <Menu.RadioItem value="light">
              <span className="even-menu-item-label">
                <LightThemeIcon
                  className="even-menu-icon"
                  aria-hidden="true"
                  focusable="false"
                />
                Light
              </span>
              <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                <SelectedIcon className="even-menu-icon" focusable="false" />
              </Menu.RadioItemIndicator>
            </Menu.RadioItem>
            <Menu.RadioItem value="dark">
              <span className="even-menu-item-label">
                <DarkThemeIcon
                  className="even-menu-icon"
                  aria-hidden="true"
                  focusable="false"
                />
                Dark
              </span>
              <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                <SelectedIcon className="even-menu-icon" focusable="false" />
              </Menu.RadioItemIndicator>
            </Menu.RadioItem>
          </Menu.RadioGroup>
        </Menu.Group>
      </Menu.Content>
    </Menu>
  );
}

function TraceIdentifierCopy({ kind, value }) {
  return (
    <Tooltip>
      <Tooltip.Trigger
        render={
          <CopyButton
            value={value}
            label={`${kind} ID`}
            aria-label={`Copy ${kind.toLowerCase()} ID`}
            className="even-home-trace-page-id-action"
            variant="secondary"
            withIcon
          />
        }
      />
      <Tooltip.Content>
        <code className="even-home-trace-page-id">{value}</code>
      </Tooltip.Content>
    </Tooltip>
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
            <span className="even-home-trace-page-metric-suffix">{suffix}</span>
          </>
        )}
      </dd>
    </div>
  );
}

function TraceHeader({ trace }) {
  return (
    <header className="even-home-trace-page-header">
      <div className="even-home-trace-page-title-row">
        <h1>{trace.label ?? "Recorded execution"}</h1>
        <div className="even-home-trace-page-id-actions">
          {trace.primarySessionId && (
            <TraceIdentifierCopy
              kind="Session"
              value={trace.primarySessionId}
            />
          )}
          <TraceIdentifierCopy kind="Trace" value={trace.traceId} />
        </div>
      </div>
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
        <div>
          <dt className="even-visually-hidden">Status</dt>
          <dd>
            <TraceStatus errorCount={trace.errorSpanCount} mode="errors" />
          </dd>
        </div>
      </dl>
    </header>
  );
}

function TraceTabPanel({ tab, retained, ...props }) {
  const viewState = useTraceViewState(tab.initialActivationId);
  return (
    <WorkbenchTabs.Panel value={tab.id}>
      {retained && <TraceTab tab={tab} viewState={viewState} {...props} />}
    </WorkbenchTabs.Panel>
  );
}

function TraceTab({
  tab,
  dataSource,
  traces,
  startupDetail,
  onLocationChange,
  viewState,
}) {
  const fetched = useTraceDetail(
    tab.record || startupDetail ? undefined : dataSource,
    tab.trace.agentId,
    tab.trace.traceId,
  );
  const detail = startupDetail ?? fetched;
  const trace = tab.record
    ? { ...tab.trace, ...tab.record }
    : dataSource || startupDetail
      ? { ...tab.trace, ...detail.trace, spans: detail.trace?.spans ?? [] }
      : (traces.find(
          (trace) =>
            trace.traceId === tab.trace.traceId &&
            trace.agentId === tab.trace.agentId,
        ) ?? tab.trace);
  return (
    <section className="even-home-trace-page" aria-label="Trace details">
      <TraceHeader trace={trace} />
      <TraceViewer
        className="even-home-trace-page-viewer"
        trace={trace}
        resizable
        viewState={viewState}
        defaultSelectedSpanId={tab.selectedSpanId}
        onLocationChange={onLocationChange}
        loading={detail.loading}
        error={detail.error}
        onRetry={detail.refresh}
      >
        <section
          className="even-home-trace-page-outline"
          aria-label="Trace outline"
        >
          <TraceViewer.Breadcrumbs />
          <TraceViewer.Path categoryAppearance="label" />
        </section>
        <TraceViewer.ResizeHandle />
        <TraceViewer.Raw />
      </TraceViewer>
    </section>
  );
}
