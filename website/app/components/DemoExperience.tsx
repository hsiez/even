"use client";

import { useReducer, useRef, useState } from "react";
import type { ComponentType, PropsWithChildren } from "react";
import { AgentSelector } from "eve-lens-ui/components/AgentSelector";
import { IconButton } from "eve-lens-ui/components/IconButton";
import { Menu } from "eve-lens-ui/components/Menu";
import { Playground } from "eve-lens-ui/components/Playground";
import { TabHome } from "eve-lens-ui/components/TabHome";
import { workspaceReducer } from "eve-lens-ui/workspace-state";
import { TraceHeader } from "eve-lens-ui/components/TraceHeader";
import {
  TraceViewer,
  useTraceViewState,
} from "eve-lens-ui/components/TraceViewer";
import { WorkbenchLayout } from "eve-lens-ui/components/WorkbenchLayout";
import { WorkbenchTabs } from "eve-lens-ui/components/WorkbenchTabs";
import {
  DarkThemeIcon,
  LightThemeIcon,
  MoreOptionsIcon,
  SelectedIcon,
  TraceIcon,
} from "eve-lens-ui/icons";
import { viewerTrace } from "eve-lens-ui/trace-fixtures";
import { TraceExplorer } from "eve-lens-ui/trace-explorer";
import { parseTraceQuery, searchTraces } from "eve-lens-ui/trace-search";

type SharedProps = PropsWithChildren<Record<string, unknown>>;
type TabsComponent = ComponentType<SharedProps> & {
  Bar: ComponentType<SharedProps>;
  List: ComponentType<SharedProps>;
  Tab: ComponentType<SharedProps>;
  New: ComponentType<SharedProps>;
  Panel: ComponentType<SharedProps>;
};
type IconButtonComponent = ComponentType<SharedProps>;
type TraceViewerComponent = ComponentType<SharedProps> & {
  Breadcrumbs: ComponentType<SharedProps>;
  Path: ComponentType<SharedProps>;
  ViewSwitch: ComponentType<SharedProps>;
  ResizeHandle: ComponentType<SharedProps>;
  Raw: ComponentType<SharedProps>;
};
type MenuComponent = ComponentType<SharedProps> & {
  Trigger: ComponentType<SharedProps>;
  Content: ComponentType<SharedProps>;
  Group: ComponentType<SharedProps>;
  GroupLabel: ComponentType<SharedProps>;
  RadioGroup: ComponentType<SharedProps>;
  RadioItem: ComponentType<SharedProps>;
  RadioItemIndicator: ComponentType<SharedProps>;
};

const UiPlayground = Playground as unknown as ComponentType<SharedProps>;
const UiTraceViewer = TraceViewer as unknown as TraceViewerComponent;
const UiTabHome = TabHome as unknown as ComponentType<SharedProps>;
const UiTraceHeader = TraceHeader as unknown as ComponentType<SharedProps>;
const UiAgentSelector = AgentSelector as unknown as ComponentType<SharedProps>;
const UiWorkbenchLayout =
  WorkbenchLayout as unknown as ComponentType<SharedProps>;
const UiWorkbenchTabs = WorkbenchTabs as unknown as TabsComponent;
const UiIconButton = IconButton as unknown as IconButtonComponent;
const UiMenu = Menu as unknown as MenuComponent;
const UiTraceExplorer = TraceExplorer as unknown as ComponentType<SharedProps>;

const supportSessionId = "wrun_fixture_support_session_001";
const researchSessionId = "wrun_fixture_research_session_002";

const deploymentPrompt = "Can you verify the deployment?";
const deploymentSummary =
  "The deployment is live. The API health check passed, and the startup logs show the service is ready.";
const deploymentLogs = "API ready. Health check returned 200 OK.";
const deploymentSpanUpdates: Record<
  string,
  { name?: string; attributes: Record<string, string> }
> = {
  support: { attributes: { "agent.run.id": supportSessionId } },
  research: { attributes: { "agent.run.id": researchSessionId } },
  "model-0": {
    attributes: {
      "gen_ai.input.messages": JSON.stringify([
        { role: "user", content: deploymentPrompt },
      ]),
    },
  },
  logs: {
    attributes: { "gen_ai.tool.call.result": deploymentLogs },
  },
  "source-tool": {
    attributes: {
      "gen_ai.tool.call.result": "Check service health after the deployment.",
    },
  },
  skill: {
    name: "execute_tool deployment_verification",
    attributes: {
      "agent.action.name": "deployment_verification",
      "gen_ai.tool.call.result": "Check the rollout, startup logs, and service health.",
    },
  },
  "model-1": {
    attributes: {
      "gen_ai.output.messages": JSON.stringify([
        { role: "assistant", content: deploymentSummary },
      ]),
    },
  },
};

const additionalRuns = [
  { label: "Summarize the release notes", tool: "read_release", durationMs: 3420 },
  { label: "Check the API health endpoints", tool: "check_health", durationMs: 820 },
  { label: "Review the latest build", tool: "read_build", durationMs: 2140 },
  { label: "Compare the staging configuration", tool: "read_config", durationMs: 1750 },
  { label: "Find the deployment runbook", tool: "search_docs", durationMs: 2630 },
  { label: "List the active services", tool: "list_services", durationMs: 650 },
  { label: "Review startup metrics", tool: "read_metrics", durationMs: 3860 },
  { label: "Look up the release owner", tool: "search_docs", durationMs: 1040 },
  { label: "Confirm the rollout schedule", tool: "read_release", durationMs: 1620 },
  { label: "Inspect the worker configuration", tool: "read_config", durationMs: 1290 },
  { label: "Read the release checklist", tool: "search_docs", durationMs: 4820 },
  { label: "List the preview environments", tool: "list_services", durationMs: 780 },
];

const sampleTraces = [
  {
    traceId: "run-deploy-01",
    label: "Verify the deployment",
    startedAt: "2026-11-20T18:40:00Z",
    durationMs: 4800,
    primaryAgentName: "Support",
    primarySessionId: supportSessionId,
    tool: undefined,
  },
  {
    traceId: "run-config-02",
    label: "Inspect agent configuration",
    startedAt: "2026-11-20T18:38:29Z",
    durationMs: 1240,
    primaryAgentName: "Support",
    primarySessionId: supportSessionId,
    inputTokens: 1280,
    outputTokens: 214,
    costUsd: 0.00036,
    tool: {
      name: "read_config",
      output: "The deployment configuration is valid.",
    },
  },
  {
    traceId: "run-logs-03",
    label: "Fetch deployment logs",
    startedAt: "2026-11-20T18:31:11Z",
    durationMs: 27340,
    primaryAgentName: "Research",
    primarySessionId: researchSessionId,
    inputTokens: 4089,
    outputTokens: 848,
    costUsd: 0.00235,
    tool: {
      name: "read_logs",
      output: deploymentLogs,
    },
  },
  {
    traceId: "run-target-04",
    label: "Verify the deployment target",
    startedAt: "2026-11-20T18:28:10Z",
    durationMs: 890,
    primaryAgentName: "Support",
    primarySessionId: supportSessionId,
    inputTokens: 882,
    outputTokens: 121,
    costUsd: 0.00029,
    tool: {
      name: "read_config",
      output: "The deployment points to the preview environment.",
    },
  },
  {
    traceId: "run-status-05",
    label: "Check the service status",
    startedAt: "2026-11-20T18:22:14Z",
    durationMs: 1570,
    primaryAgentName: "Research",
    primarySessionId: researchSessionId,
    inputTokens: 1474,
    outputTokens: 328,
    costUsd: 0.00061,
    tool: {
      name: "check_status",
      output: "The service was healthy before the deployment.",
    },
  },
  ...additionalRuns.map(({ label, tool, durationMs }, index) => {
    const isSupport = index % 2 === 0;
    const startedAt = Date.UTC(2026, 10, 20, 18, 20 - 2 * index);
    return {
      traceId: `run-recent-${index + 1}`,
      label,
      startedAt: new Date(startedAt).toISOString(),
      durationMs,
      primaryAgentName: isSupport ? "Support" : "Research",
      primarySessionId: isSupport ? supportSessionId : researchSessionId,
      inputTokens: 510 + index * 114,
      outputTokens: 110 + index * 31,
      costUsd: (14 + index * 3) / 100_000,
      tool: { name: tool, output: `${label}: complete.` },
    };
  }),
].map((sample) => {
  const {
    traceId,
    label,
    startedAt,
    durationMs,
    primaryAgentName,
    primarySessionId,
  } = sample;
  const nanosPerMillis = BigInt(1_000_000);
  const start = BigInt(Date.parse(startedAt)) * nanosPerMillis;
  const timing = {
    traceId,
    startTimeNs: start.toString(),
    endTimeNs: (start + BigInt(durationMs) * nanosPerMillis).toString(),
    statusCode: 1,
    events: [],
  };
  const spans = sample.tool
    ? [
        {
          ...timing,
          spanId: "agent",
          name: `invoke_agent ${primaryAgentName}`,
          attributes: {
            "gen_ai.operation.name": "invoke_agent",
            "gen_ai.agent.name": primaryAgentName,
            "agent.name": primaryAgentName,
            "agent.run.id": primarySessionId,
          },
        },
        {
          ...timing,
          spanId: "step",
          parentSpanId: "agent",
          name: "agent.step",
          attributes: {
            "gen_ai.operation.name": "workflow",
            "agent.step.index": 0,
            "agent.usage.input_tokens": sample.inputTokens,
            "agent.usage.output_tokens": sample.outputTokens,
            "gen_ai.usage.gateway_cost": sample.costUsd,
          },
        },
        {
          ...timing,
          spanId: "tool",
          parentSpanId: "step",
          name: `execute_tool ${sample.tool.name}`,
          attributes: {
            "gen_ai.operation.name": "execute_tool",
            "gen_ai.tool.name": sample.tool.name,
            "gen_ai.tool.call.result": sample.tool.output,
          },
        },
      ]
    : viewerTrace.spans.map((span) => {
        const update = deploymentSpanUpdates[span.spanId];
        return {
          ...span,
          ...update,
          traceId,
          statusCode: 1,
          statusMessage: undefined,
          events: [],
          attributes: { ...span.attributes, ...update?.attributes },
        };
      });
  const attributeValues = (key: string) =>
    [
      ...new Set(
        spans.flatMap(({ attributes }) => {
          const value = (attributes as Record<string, unknown>)[key];
          return typeof value === "string" ? [value] : [];
        }),
      ),
    ];
  const steps = spans.filter((span) => span.name === "agent.step");
  const stepTotal = (key: string) =>
    steps.reduce((total, { attributes }) => {
      const value = (attributes as Record<string, unknown>)[key];
      return typeof value === "number" ? total + value : total;
    }, 0);
  return {
    traceId,
    label,
    startedAt,
    durationMs,
    primaryAgentName,
    primarySessionId,
    complete: true,
    errorSpanCount: 0,
    agentId: primaryAgentName.toLowerCase(),
    agentNames: attributeValues("gen_ai.agent.name"),
    sessionIds: attributeValues("agent.run.id"),
    toolNames: attributeValues("gen_ai.tool.name"),
    stepCount: steps.length,
    inputTokens: stepTotal("agent.usage.input_tokens"),
    outputTokens: stepTotal("agent.usage.output_tokens"),
    costUsd: stepTotal("gen_ai.usage.gateway_cost"),
    spans,
  };
});

type DemoTrace = (typeof sampleTraces)[number];
type TraceLocation = { activationId?: string; spanId?: string };

const sampleAgent = { id: "support", name: "Support" };
const sampleAgents = [sampleAgent, { id: "research", name: "Research" }];
const sampleReload = {
  id: "sample-support-reload",
  type: "agent.reloaded",
  observedAt: "2026-11-20T18:35:00Z",
};
const samplePageSize = 14;

const sampleTraceSource = {
  async search({
    query,
    agentId,
    cursor,
    signal,
  }: {
    query: string;
    agentId?: string;
    cursor?: string;
    signal: AbortSignal;
  }) {
    signal.throwIfAborted();
    const traces = agentId
      ? sampleTraces.filter((trace) => trace.agentId === agentId)
      : sampleTraces;
    const matches: { trace: DemoTrace; matches: { text: string }[] }[] =
      searchTraces(traces, parseTraceQuery(query));
    const results = matches.map(({ trace, matches }) => ({
      trace,
      matches: matches.map(({ text, ...match }) => ({
        ...match,
        excerpt: text,
      })),
    }));
    const start = Number(cursor ?? 0);
    const end = start + samplePageSize;
    return {
      results: results.slice(start, end),
      total: results.length,
      nextCursor: end < results.length ? String(end) : null,
    };
  },
  async reloads({ agentId, signal }: { agentId: string; signal: AbortSignal }) {
    signal.throwIfAborted();
    return { reloads: agentId === sampleAgent.id ? [sampleReload] : [] };
  },
  async trace({ traceId, signal }: { traceId: string; signal: AbortSignal }) {
    signal.throwIfAborted();
    const trace = sampleTraces.find((item) => item.traceId === traceId);
    if (!trace) throw new Error("This sample trace is unavailable.");
    return trace;
  },
};

const initialMessages = [
  {
    id: "user-1",
    role: "user",
    parts: [{ type: "text", text: deploymentPrompt }],
  },
  {
    id: "sample-response",
    role: "assistant",
    parts: [
      {
        type: "text",
        text: deploymentSummary,
      },
    ],
  },
];
const initialTraceView = {
  trace: sampleTraces[0],
  spanId: "logs",
};

type DemoTab = {
  id: string;
  kind: "home" | "traces" | "trace" | "playground";
  label: string;
  pinned?: boolean;
  initialQuery?: string;
  sessionId?: string;
};

const demoWorkspace = {
  activeTabId: "traces",
  nextTrace: 2,
  nextPlayground: 2,
  retainedTraceTabs: [],
  tabs: [
    { id: "traces", kind: "traces", label: "Trace table", pinned: true },
    { id: "trace", kind: "trace", label: "Trace view", pinned: true },
    {
      id: "chat",
      kind: "playground",
      label: "Chat",
      pinned: true,
      sessionId: supportSessionId,
    },
  ],
};
const sampleSessions = [
  {
    id: supportSessionId,
    agentId: sampleAgent.id,
    title: deploymentPrompt,
    lastActivityAt: sampleTraces[0].startedAt,
  },
];

function DemoChat({
  sessionId,
  onOpenTrace,
  onOpenSessionTraces,
}: {
  sessionId?: string;
  onOpenTrace: () => void;
  onOpenSessionTraces: (id: string) => void;
}) {
  const [agentId, setAgentId] = useState(sessionId ? sampleAgent.id : "");
  const [messages, setMessages] = useState(() =>
    sessionId ? initialMessages : [],
  );

  async function sendMessage(message: unknown) {
    const parts =
      typeof message === "string"
        ? [{ type: "text", text: message }]
        : Array.isArray(message)
          ? message
          : [];
    setMessages((current) => [
      ...current,
      { id: `user-${current.length}`, role: "user", parts },
      {
        id: `assistant-${current.length}`,
        role: "assistant",
        parts: [
          {
            type: "text",
            text: "This demo uses a canned reply. Connect Eve Lens to your Eve project to chat with your agent and browse its real traces.",
          },
        ],
      },
    ]);
  }

  return (
    <div className="eve-lens-home-live-playground">
      <UiPlayground
        messages={messages.map((message) =>
          message.id === "sample-response"
            ? {
                ...message,
                executionAction: (
                  <UiIconButton
                    label="View trace"
                    variant="ghost"
                    size="small"
                    onClick={onOpenTrace}
                  >
                    <TraceIcon aria-hidden="true" />
                  </UiIconButton>
                ),
              }
            : message,
        )}
        welcomeContext={
          <UiAgentSelector
            appearance="path"
            agents={sampleAgents}
            value={agentId}
            onValueChange={setAgentId}
          />
        }
        conversationHeader={
          <UiAgentSelector
            appearance="path"
            agents={sampleAgents}
            value={agentId}
            readOnly
          />
        }
        disabled={!agentId}
        sessionId={sessionId}
        onOpenSessionTraces={onOpenSessionTraces}
        onSend={sendMessage}
      />
    </div>
  );
}

export function DemoExperience({
  theme,
  onThemeChange,
}: {
  theme: string;
  onThemeChange: (theme: string) => void;
}) {
  const [{ activeTabId, tabs }, dispatch] = useReducer(
    workspaceReducer,
    demoWorkspace,
  );
  const focusRequested = useRef(false);
  function openTab(kind: "home" | "traces" | "playground", sessionId?: string) {
    focusRequested.current = true;
    dispatch({ type: "open", kind, sessionId, id: crypto.randomUUID() });
  }
  const [traceView, setTraceView] = useState<{
    trace: DemoTrace;
    spanId?: string;
  }>(initialTraceView);
  const demoTrace = traceView.trace;
  const viewerState = useTraceViewState(undefined, undefined);

  function openTrace(trace: DemoTrace, location: TraceLocation) {
    viewerState.scrollPositions.current.clear();
    viewerState.setScope(location.activationId);
    viewerState.setViews({});
    viewerState.setInspectorClosed(false);
    setTraceView({ trace, spanId: location.spanId });
    focusRequested.current = true;
    dispatch({ type: "activate", id: "trace" });
  }

  function openChatTrace() {
    openTrace(initialTraceView.trace, { spanId: initialTraceView.spanId });
  }

  return (
    <UiWorkbenchLayout className="eve-lens-home eve-lens-demo">
      <UiWorkbenchTabs
        value={activeTabId}
        onValueChange={(id: string) => dispatch({ type: "activate", id })}
      >
        <UiWorkbenchTabs.Bar>
          <UiWorkbenchTabs.List label="Eve Lens demo tabs">
            {tabs.map((tab: DemoTab) => (
              <UiWorkbenchTabs.Tab
                key={tab.id}
                value={tab.id}
                kind={tab.kind}
                ref={(node: HTMLElement | null) => {
                  if (
                    node &&
                    tab.id === activeTabId &&
                    focusRequested.current
                  ) {
                    focusRequested.current = false;
                    node.focus({ preventScroll: true });
                  }
                }}
                onClose={
                  tab.pinned
                    ? undefined
                    : () => {
                        focusRequested.current = true;
                        dispatch({ type: "close", id: tab.id });
                      }
                }
              >
                {tab.label}
              </UiWorkbenchTabs.Tab>
            ))}
          </UiWorkbenchTabs.List>
          <UiWorkbenchTabs.New onClick={() => openTab("home")} />
          <UiMenu>
            <UiMenu.Trigger
              render={
                <UiIconButton
                  className="eve-lens-workbench-tab-action eve-lens-home-project-menu"
                  label="Project menu"
                  variant="ghost"
                  size="medium"
                />
              }
            >
              <MoreOptionsIcon aria-hidden="true" focusable="false" />
            </UiMenu.Trigger>
            <UiMenu.Content align="end" aria-label="Project menu">
              <UiMenu.Group>
                <UiMenu.GroupLabel>Theme</UiMenu.GroupLabel>
                <UiMenu.RadioGroup
                  value={theme}
                  onValueChange={onThemeChange}
                  aria-label="Color theme"
                >
                  <UiMenu.RadioItem value="light">
                    <span className="eve-lens-menu-item-label">
                      <LightThemeIcon
                        className="eve-lens-menu-icon"
                        aria-hidden="true"
                      />
                      Light
                    </span>
                    <UiMenu.RadioItemIndicator keepMounted aria-hidden="true">
                      <SelectedIcon className="eve-lens-menu-icon" />
                    </UiMenu.RadioItemIndicator>
                  </UiMenu.RadioItem>
                  <UiMenu.RadioItem value="dark">
                    <span className="eve-lens-menu-item-label">
                      <DarkThemeIcon
                        className="eve-lens-menu-icon"
                        aria-hidden="true"
                      />
                      Dark
                    </span>
                    <UiMenu.RadioItemIndicator keepMounted aria-hidden="true">
                      <SelectedIcon className="eve-lens-menu-icon" />
                    </UiMenu.RadioItemIndicator>
                  </UiMenu.RadioItem>
                </UiMenu.RadioGroup>
              </UiMenu.Group>
            </UiMenu.Content>
          </UiMenu>
        </UiWorkbenchTabs.Bar>

        {tabs.map((tab: DemoTab) => {
          if (tab.kind === "trace") return null;
          if (tab.kind === "traces")
            return (
              <UiTraceExplorer
                key={tab.id}
                tabId={tab.id}
                agents={sampleAgents}
                active={activeTabId === tab.id}
                initialQuery={tab.initialQuery}
                dataSource={sampleTraceSource}
                onOpenTrace={openTrace}
                onOpenChat={() => openTab("playground")}
              />
            );
          return (
            <UiWorkbenchTabs.Panel key={tab.id} value={tab.id}>
              {tab.kind === "home" ? (
                <UiTabHome
                  agents={sampleAgents}
                  sessions={sampleSessions}
                  onChoose={(
                    kind: "traces" | "playground",
                    destination?: { sessionId?: string },
                  ) => {
                    focusRequested.current = true;
                    dispatch({
                      type: "choose-view",
                      id: tab.id,
                      kind,
                      sessionId: destination?.sessionId,
                    });
                  }}
                />
              ) : (
                <DemoChat
                  sessionId={tab.sessionId}
                  onOpenTrace={openChatTrace}
                  onOpenSessionTraces={(id) => openTab("traces", id)}
                />
              )}
            </UiWorkbenchTabs.Panel>
          );
        })}

        <UiWorkbenchTabs.Panel value="trace">
          <section className="eve-lens-home-trace-page" aria-label="Trace details">
            <UiTraceHeader trace={demoTrace} />
            <UiTraceViewer
              className="eve-lens-home-trace-page-viewer"
              trace={demoTrace}
              resizable
              withTimeline
              viewState={viewerState}
              defaultSelectedSpanId={traceView.spanId}
            >
              <section
                className="eve-lens-home-trace-page-outline"
                aria-label="Trace outline"
              >
                <UiTraceViewer.ViewSwitch />
                <UiTraceViewer.Path
                  breadcrumbs={<UiTraceViewer.Breadcrumbs />}
                />
              </section>
              <UiTraceViewer.ResizeHandle />
              <UiTraceViewer.Raw />
            </UiTraceViewer>
          </section>
        </UiWorkbenchTabs.Panel>
      </UiWorkbenchTabs>
    </UiWorkbenchLayout>
  );
}
