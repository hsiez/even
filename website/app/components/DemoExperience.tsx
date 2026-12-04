"use client";

import { useState } from "react";
import type { ComponentType, PropsWithChildren } from "react";
import { AgentSelector } from "even-ui/components/AgentSelector";
import { IconButton } from "even-ui/components/IconButton";
import { Menu } from "even-ui/components/Menu";
import { Playground } from "even-ui/components/Playground";
import { TraceStatus } from "even-ui/components/TraceStatus";
import { TraceViewer } from "even-ui/components/TraceViewer";
import { Timestamp } from "even-ui/components/Timestamp";
import { WorkbenchLayout } from "even-ui/components/WorkbenchLayout";
import { WorkbenchTabs } from "even-ui/components/WorkbenchTabs";
import {
  DarkThemeIcon,
  LightThemeIcon,
  MoreOptionsIcon,
  SelectedIcon,
  TraceIcon,
} from "even-ui/icons";
import { viewerTrace } from "even-ui/trace-fixtures";
import { TraceExplorer } from "even-ui/trace-explorer";
import { parseTraceQuery, searchTraces } from "even-ui/trace-search";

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
const UiTraceStatus = TraceStatus as unknown as ComponentType<SharedProps>;
const UiTimestamp = Timestamp as unknown as ComponentType<SharedProps>;
const UiAgentSelector = AgentSelector as unknown as ComponentType<SharedProps>;
const UiWorkbenchLayout =
  WorkbenchLayout as unknown as ComponentType<SharedProps>;
const UiWorkbenchTabs = WorkbenchTabs as unknown as TabsComponent;
const UiIconButton = IconButton as unknown as IconButtonComponent;
const UiMenu = Menu as unknown as MenuComponent;
const UiTraceExplorer = TraceExplorer as unknown as ComponentType<SharedProps>;

const sampleTraces = [
  {
    traceId: "run-deploy-01",
    label: "Investigate deployment failure",
    startedAt: "2026-11-20T18:40:00Z",
    durationMs: 4820,
    primaryAgentName: "Support",
    primarySessionId: "wrun_fixture_support_session_001",
    inputTokens: 3180,
    outputTokens: 684,
    costUsd: 0.00124,
    stepCount: 13,
    errorSpanCount: 1,
  },
  {
    traceId: "run-config-02",
    label: "Inspect agent configuration",
    startedAt: "2026-11-20T18:38:29Z",
    durationMs: 1240,
    primaryAgentName: "Support",
    primarySessionId: "wrun_fixture_support_session_001",
    inputTokens: 1280,
    outputTokens: 214,
    costUsd: 0.00036,
    stepCount: 3,
    errorSpanCount: 0,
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
    primarySessionId: "wrun_fixture_research_session_002",
    inputTokens: 4089,
    outputTokens: 848,
    costUsd: 0.00235,
    stepCount: 7,
    errorSpanCount: 0,
    tool: {
      name: "read_logs",
      output: "Previous deployment logs reported ECONNRESET.",
    },
  },
].map(({ tool, ...trace }) => {
  const { traceId, primaryAgentName, primarySessionId } = trace;
  const nanosPerMillis = BigInt(1_000_000);
  const start = BigInt(Date.parse(trace.startedAt)) * nanosPerMillis;
  const timing = {
    traceId,
    startTimeNs: start.toString(),
    endTimeNs: (start + BigInt(trace.durationMs) * nanosPerMillis).toString(),
    statusCode: 1,
    events: [],
  };
  const spans = tool
    ? [
        {
          ...timing,
          spanId: "agent",
          name: `invoke_agent ${primaryAgentName}`,
          attributes: {
            "gen_ai.operation.name": "invoke_agent",
            "gen_ai.agent.name": primaryAgentName,
            "agent.run.id": primarySessionId,
          },
        },
        {
          ...timing,
          spanId: "tool",
          parentSpanId: "agent",
          name: `execute_tool ${tool.name}`,
          attributes: {
            "gen_ai.operation.name": "execute_tool",
            "gen_ai.tool.name": tool.name,
            "gen_ai.tool.call.result": tool.output,
          },
        },
      ]
    : viewerTrace.spans.map((span) => ({ ...span, traceId }));
  return {
    ...trace,
    complete: true,
    agentId: primaryAgentName.toLowerCase(),
    agentNames: [primaryAgentName],
    sessionIds: [primarySessionId],
    toolNames: spans.flatMap((span) => {
      const attributes: Record<string, unknown> = span.attributes;
      const name = attributes["gen_ai.tool.name"];
      return typeof name === "string" ? [name] : [];
    }),
    spans,
  };
});

type DemoTrace = (typeof sampleTraces)[number];
type TraceLocation = { activationId?: string; spanId?: string };

const sampleTraceSource = {
  async search({
    query,
    agentId,
    signal,
  }: {
    query: string;
    agentId?: string;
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
    return { results, total: results.length, nextCursor: null };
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
    parts: [{ type: "text", text: "Why did the deployment fail?" }],
  },
  {
    id: "assistant-1",
    role: "assistant",
    parts: [
      {
        type: "text",
        text: "The deployment tool returned a connection error while reading the service logs. Open the trace to inspect the failed step and its output.",
      },
    ],
  },
];
const sampleAgent = { id: "support", name: "Support" };
const initialTraceView = {
  trace: sampleTraces[0],
  location: { spanId: "logs" },
};

export function DemoExperience({
  theme,
  onThemeChange,
}: {
  theme: string;
  onThemeChange: (theme: string) => void;
}) {
  const [activeTab, setActiveTab] = useState("traces");
  const [traceView, setTraceView] = useState<{
    trace: DemoTrace;
    location: TraceLocation;
  }>(initialTraceView);
  const demoTrace = traceView.trace;

  function openTrace(trace: DemoTrace, location: TraceLocation) {
    setTraceView({ trace, location });
    setActiveTab("trace");
  }

  function openChatTrace() {
    openTrace(initialTraceView.trace, initialTraceView.location);
  }
  const [messages, setMessages] = useState(() =>
    initialMessages.map((message) =>
      message.role === "assistant"
        ? {
            ...message,
            executionAction: (
              <UiIconButton
                label="View trace"
                title="View trace"
                variant="ghost"
                size="small"
                onClick={openChatTrace}
              >
                <TraceIcon aria-hidden="true" />
              </UiIconButton>
            ),
          }
        : message,
    ),
  );

  async function sendMessage(message: unknown) {
    const parts =
      typeof message === "string"
        ? [{ type: "text", text: message }]
        : Array.isArray(message)
          ? message
          : [{ type: "text", text: "Here is a sample attachment." }];
    setMessages((current) => [
      ...current,
      { id: `user-${current.length}`, role: "user", parts },
      {
        id: `assistant-${current.length}`,
        role: "assistant",
        parts: [
          {
            type: "text",
            text: "This demo uses a canned reply. Connect Eve Reader to your Eve project to chat with your agent and browse its real traces.",
          },
        ],
        executionAction: (
          <UiIconButton
            label="View trace"
            title="View trace"
            variant="ghost"
            size="small"
            onClick={openChatTrace}
          >
            <TraceIcon aria-hidden="true" />
          </UiIconButton>
        ),
      },
    ]);
  }

  return (
    <UiWorkbenchLayout className="even-home even-reader-demo">
      <UiWorkbenchTabs value={activeTab} onValueChange={setActiveTab}>
        <UiWorkbenchTabs.Bar>
          <UiWorkbenchTabs.List label="Eve Reader demo tabs">
            <UiWorkbenchTabs.Tab value="traces" kind="traces">
              Trace table
            </UiWorkbenchTabs.Tab>
            <UiWorkbenchTabs.Tab value="trace" kind="trace">
              Trace view
            </UiWorkbenchTabs.Tab>
            <UiWorkbenchTabs.Tab value="chat" kind="playground">
              Chat
            </UiWorkbenchTabs.Tab>
          </UiWorkbenchTabs.List>
          <UiWorkbenchTabs.New
            onCreate={(kind: unknown) =>
              setActiveTab(kind === "playground" ? "chat" : "traces")
            }
          />
          <UiMenu>
            <UiMenu.Trigger
              render={
                <UiIconButton
                  className="even-workbench-tab-action even-home-project-menu"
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
                    <span className="even-menu-item-label">
                      <LightThemeIcon
                        className="even-menu-icon"
                        aria-hidden="true"
                      />
                      Light
                    </span>
                    <UiMenu.RadioItemIndicator keepMounted aria-hidden="true">
                      <SelectedIcon className="even-menu-icon" />
                    </UiMenu.RadioItemIndicator>
                  </UiMenu.RadioItem>
                  <UiMenu.RadioItem value="dark">
                    <span className="even-menu-item-label">
                      <DarkThemeIcon
                        className="even-menu-icon"
                        aria-hidden="true"
                      />
                      Dark
                    </span>
                    <UiMenu.RadioItemIndicator keepMounted aria-hidden="true">
                      <SelectedIcon className="even-menu-icon" />
                    </UiMenu.RadioItemIndicator>
                  </UiMenu.RadioItem>
                </UiMenu.RadioGroup>
              </UiMenu.Group>
            </UiMenu.Content>
          </UiMenu>
        </UiWorkbenchTabs.Bar>

        <UiTraceExplorer
          tabId="traces"
          title="Workspace traces"
          active={activeTab === "traces"}
          dataSource={sampleTraceSource}
          onOpenTrace={openTrace}
        />

        <UiWorkbenchTabs.Panel value="trace">
          <section className="even-home-trace-page" aria-label="Trace details">
            <header className="even-home-trace-page-header">
              <div className="even-home-trace-page-title">
                <h1>{demoTrace.label ?? "Recorded execution"}</h1>
                <UiTraceStatus
                  errorCount={demoTrace.errorSpanCount}
                  complete={demoTrace.complete}
                />
              </div>
              <div className="even-home-trace-page-metadata">
                <UiTimestamp value={demoTrace.startedAt} />
                <span className="even-home-trace-page-id">
                  Trace {demoTrace.traceId}
                </span>
              </div>
            </header>
            <UiTraceViewer
              key={demoTrace.traceId}
              className="even-home-trace-page-viewer"
              trace={demoTrace}
              initialActivationId={traceView.location.activationId}
              defaultSelectedSpanId={traceView.location.spanId}
            >
              <UiTraceViewer.Breadcrumbs />
              <UiTraceViewer.Path categoryAppearance="label" />
              <UiTraceViewer.Raw />
            </UiTraceViewer>
          </section>
        </UiWorkbenchTabs.Panel>

        <UiWorkbenchTabs.Panel value="chat" className="even-reader-demo-chat">
          <div className="even-home-live-playground">
            <UiPlayground
              messages={messages}
              conversationHeader={
                <UiAgentSelector
                  appearance="path"
                  agents={[sampleAgent]}
                  value={sampleAgent.id}
                  readOnly
                />
              }
              sessionId="fixture-session-support"
              onOpenSessionTraces={() => setActiveTab("traces")}
              onSend={sendMessage}
            />
          </div>
        </UiWorkbenchTabs.Panel>
      </UiWorkbenchTabs>
    </UiWorkbenchLayout>
  );
}
