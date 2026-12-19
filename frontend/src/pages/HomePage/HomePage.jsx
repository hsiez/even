import { canStartChat } from "../../components/agentSetup";
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { Button } from "../../components/Button/Button";
import { RegisteredTab } from "../../components/WorkbenchTabs/RegisteredTab";
import { IconButton } from "../../components/IconButton/IconButton";
import { LoadingState } from "../../components/LoadingState/LoadingState";
import { Menu } from "../../components/Menu/Menu";
import { TabHome } from "../../components/TabHome/TabHome";
import {
  TraceViewer,
  useTraceViewState,
} from "../../components/TraceViewer/TraceViewer";
import { WorkbenchLayout } from "../../components/WorkbenchLayout/WorkbenchLayout";
import { WorkbenchTabs } from "../../components/WorkbenchTabs/WorkbenchTabs";
import {
  MoreOptionsIcon,
  OpenExecutionIcon,
  LightThemeIcon,
  DarkThemeIcon,
  SelectedIcon,
} from "../../components/icons";
import { TraceHeader } from "../../components/TraceHeader/TraceHeader";
import { TraceExplorer } from "./TraceExplorer";
import {
  createWorkspace,
  retainActiveTraceTab,
  workspaceReducer,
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

const noAgents = [];

export function HomePage({
  agents = noAgents,
  traces = [],
  sessions = [],
  actions,
  theme,
  onThemeChange,
  initialQuery = "",
  initialTraceAgentId = "",
  initialHome = false,
  workspaceLoading = false,
  restoringChat = false,
  startupTrace,
  tracePresentation = "inspector",
  browser,
  persistenceScope,
  ...explorerProps
}) {
  const [workspace, dispatch] = useReducer(workspaceReducer, null, () => {
    const fallback = createWorkspace(initialQuery, initialHome);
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
            fallback,
            linkedTrace: startupTrace?.route,
          }),
        )
      : fallback;
  });
  const { activeTabId, tabs, retainedTraceTabs } = workspace;
  const matchesStartup = (tab) =>
    tab.kind === "trace" &&
    tab.trace.agentId === startupTrace?.route.agent &&
    tab.trace.traceId === startupTrace?.route.trace;
  const releaseStartupTrace = startupTrace?.onRelease;
  const retainsStartupTrace =
    startupTrace &&
    tabs.some(
      (tab) => matchesStartup(tab) && retainedTraceTabs.includes(tab.id),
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
      if (node && key === workspace.activeTabId && focusRequested.current) {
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
  function chooseView(id, kind, destination) {
    focusRequested.current = true;
    dispatch({
      type: "choose-view",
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
  function updateTab(tab, patch) {
    dispatch({
      type: "update-tab",
      id: tab.id,
      kind: tab.kind,
      patch,
    });
  }
  return (
    <WorkbenchLayout ref={catalogLifetime} className="eve-lens-home">
      {actions && (
        <div className="eve-lens-home-actions-area">
          <div className="eve-lens-home-actions">{actions}</div>
        </div>
      )}
      <WorkbenchTabs
        value={activeTabId}
        onValueChange={(id) => dispatch({ type: "activate", id })}
      >
        <WorkbenchTabs.Bar>
          <WorkbenchTabs.List label="Workbench tabs">
            {tabs.map((tab) => (
              <RegisteredTab
                key={tab.id}
                kind={tab.kind}
                value={tab.id}
                nodeKey={tab.id}
                register={registerTab}
                onClose={
                  tab.pinned ||
                  workspaceLoading ||
                  (tab.kind === "home" && tabs.length === 1)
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
          {onThemeChange && (
            <ProjectMenu theme={theme} onThemeChange={onThemeChange} />
          )}
        </WorkbenchTabs.Bar>
        {tabs
          .flatMap((tab) =>
            tab.kind === "home" && tab.preloadTrace
              ? [tab, { ...tab, kind: "traces", preloadOnly: true }]
              : [tab],
          )
          .map((tab) => (
            <RestoredPanel
              key={tab.kind === "home" ? `home-${tab.id}` : tab.id}
              deferred={tab.kind !== "trace" && tab.deferred}
              active={activeTabId === tab.id}
              tabId={tab.id}
            >
              {tab.kind === "traces" ? (
                <TraceExplorer
                  key={tab.id}
                  {...explorerProps}
                  agents={agents}
                  traces={traces}
                  agentId={
                    tab.sessionId
                      ? ""
                      : (tab.traceAgentId ?? initialTraceAgentId)
                  }
                  tabId={tab.id}
                  onOpenChat={
                    canStartChat(agents, workspaceLoading)
                      ? () => openTab("playground")
                      : undefined
                  }
                  onOpenTrace={
                    tracePresentation === "tab" ? openTrace : undefined
                  }
                  initialQuery={tab.initialQuery}
                  controlledQuery={
                    browser ? (tab.initialQuery ?? "") : undefined
                  }
                  onQueryChange={(query) =>
                    updateTab(tab, { initialQuery: query })
                  }
                  preloadOnly={tab.preloadOnly}
                  active={!tab.preloadOnly && activeTabId === tab.id}
                />
              ) : tab.kind === "trace" ? (
                <TraceTabPanel
                  onBrowseTraces={
                    workspaceLoading
                      ? undefined
                      : () => {
                          const dashboard = tabs.find(
                            (item) => item.kind === "traces",
                          );
                          if (!dashboard) return openTab("traces");
                          focusRequested.current = true;
                          dispatch({ type: "activate", id: dashboard.id });
                        }
                  }
                  tab={tab}
                  retained={retainedTraceTabs.includes(tab.id)}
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
                      updateTab(tab, {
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
                      chooseView(tab.id, kind, destination)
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
                      initialAgentId={tab.chatAgentId}
                      sessionId={tab.sessionId}
                      onAgentChange={
                        browser
                          ? (chatAgentId) => updateTab(tab, { chatAgentId })
                          : undefined
                      }
                      onSessionChange={
                        browser
                          ? (chatAgentId, sessionId) =>
                              updateTab(tab, { chatAgentId, sessionId })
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
            className="eve-lens-workbench-tab-action eve-lens-home-project-menu"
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
            className="eve-lens-home-theme-options"
            value={theme}
            onValueChange={onThemeChange}
            aria-label="Color theme"
          >
            <Menu.RadioItem value="light">
              <span className="eve-lens-menu-item-label">
                <LightThemeIcon
                  className="eve-lens-menu-icon"
                  aria-hidden="true"
                  focusable="false"
                />
                Light
              </span>
              <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                <SelectedIcon className="eve-lens-menu-icon" focusable="false" />
              </Menu.RadioItemIndicator>
            </Menu.RadioItem>
            <Menu.RadioItem value="dark">
              <span className="eve-lens-menu-item-label">
                <DarkThemeIcon
                  className="eve-lens-menu-icon"
                  aria-hidden="true"
                  focusable="false"
                />
                Dark
              </span>
              <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                <SelectedIcon className="eve-lens-menu-icon" focusable="false" />
              </Menu.RadioItemIndicator>
            </Menu.RadioItem>
          </Menu.RadioGroup>
        </Menu.Group>
      </Menu.Content>
    </Menu>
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
  onBrowseTraces,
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
  const dashboardAction = onBrowseTraces ? (
    <Button variant="ghost" size="compact" onClick={onBrowseTraces}>
      Dashboard
      <OpenExecutionIcon
        className="eve-lens-home-dashboard-arrow"
        aria-hidden="true"
      />
    </Button>
  ) : undefined;
  return (
    <section className="eve-lens-home-trace-page" aria-label="Trace details">
      {!detail.error && <TraceHeader trace={trace} />}
      <TraceViewer
        className="eve-lens-home-trace-page-viewer"
        trace={trace}
        resizable
        withTimeline
        viewState={viewState}
        defaultSelectedSpanId={tab.selectedSpanId}
        onLocationChange={onLocationChange}
        loading={detail.loading}
        error={detail.error}
        unavailable={detail.unavailable}
        onRetry={detail.unavailable ? undefined : detail.refresh}
        errorAction={detail.unavailable ? dashboardAction : undefined}
        emptyAction={dashboardAction}
      >
        <section
          className="eve-lens-home-trace-page-outline"
          aria-label="Trace outline"
        >
          <TraceViewer.ViewSwitch />
          <TraceViewer.Path breadcrumbs={<TraceViewer.Breadcrumbs />} />
        </section>
        <TraceViewer.ResizeHandle />
        <TraceViewer.Raw />
      </TraceViewer>
    </section>
  );
}
