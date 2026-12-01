import React, { useRef, useState } from "react";
import { useGlobals } from "storybook/preview-api";
import { userEvent, within } from "storybook/test";
import { HomePage } from "./HomePage";
import { Button } from "../../components";
import { createSampleTrace, previewAgents, previewTraces } from "./previewData";
import { tracePageTrace } from "../../test/traceViewerFixtures";

export default {
  title: "Pages/HomePage",
  component: HomePage,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story, context) => {
      const [globals, updateGlobals] = useGlobals();
      return (
        <Story
          args={{
            ...context.args,
            theme: globals.theme,
            onThemeChange: (theme) => updateGlobals({ theme }),
          }}
        />
      );
    },
  ],
};
const data = {
  workspaceName: "Staging workspace",
  agents: previewAgents,
  traces: previewTraces,
};

export const Staging = {
  render: function Example(args) {
    const [traces, setTraces] = useState(previewTraces);
    const sequence = useRef(previewTraces.length);
    return (
      <HomePage
        {...data}
        {...args}
        traces={traces}
        actions={
          <Button
            size="compact"
            onClick={() => {
              const trace = createSampleTrace(++sequence.current);
              setTraces((previous) => [trace, ...previous]);
            }}
          >
            Generate sample trace
          </Button>
        }
      />
    );
  },
};
export const Empty = {
  render: (args) => <HomePage {...data} {...args} traces={[]} />,
};
export const Loading = {
  render: (args) => <HomePage {...data} {...args} traces={[]} loading />,
};
export const Error = {
  render: function Example(args) {
    const [failed, setFailed] = useState(true);
    return (
      <HomePage
        {...data}
        {...args}
        traces={failed ? [] : previewTraces}
        error={failed ? "Could not read recorded traces." : undefined}
        onRefresh={() => setFailed(false)}
      />
    );
  },
};

export const SearchPrototype = {
  render: (args) => (
    <HomePage
      {...data}
      {...args}
      initialQuery="tool:read_logs tool.status:error"
    />
  ),
};
export const OutputMatch = {
  render: (args) => (
    <HomePage {...data} {...args} initialQuery={'output:"ECONNRESET"'} />
  ),
};

export const AgentSpaces = {
  render: (args) => (
    <HomePage
      {...data}
      {...args}
      initialAgentId="support"
      allowAllAgents={false}
    />
  ),
};

export const CompactProjectBar = {
  parameters: {
    docs: {
      description: {
        story:
          "Project-wide layout mockup with a compact project bar instead of agent navigation. All fixture agents share the home Traces tab; try agent:support or agent:research in search. The theme selector, workbench tabs and trace drawer remain interactive. The connected app keeps its existing sidebar.",
      },
    },
  },
  render: (args) => (
    <HomePage
      {...data}
      {...args}
      workspaceName="customer-support"
      navigation="project-bar"
      traces={[tracePageTrace, ...previewTraces.slice(1)]}
      tracePresentation="tab"
    />
  ),
};

export const ManyAgents = {
  render: (args) => (
    <HomePage
      {...data}
      {...args}
      agents={Array.from({ length: 30 }, (_, index) => ({
        id: `fixture-agent-${index + 1}`,
        name: `Fixture agent ${index + 1}`,
      }))}
      traces={[]}
      initialAgentId="fixture-agent-1"
      allowAllAgents={false}
    />
  ),
};

export const FullTraceWalkthrough = {
  parameters: {
    docs: {
      description: {
        story:
          "Trace-tab layout mockup using simulated traces. Open Investigate deployment failure in a right-side drawer alongside the table, then choose Open in tab for a closable workbench view. Drill into Research, then select Traces to return to the preserved table. Reopening the same execution reuses its tab. The connected app still uses its existing inspector.",
      },
    },
  },
  render: (args) => (
    <HomePage
      {...data}
      {...args}
      traces={[tracePageTrace, ...previewTraces.slice(1)]}
      tracePresentation="tab"
      initialAgentId="support"
      allowAllAgents={false}
    />
  ),
};

export const FullTraceView = {
  ...FullTraceWalkthrough,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", {
        name: "Investigate deployment failure",
        exact: true,
      }),
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Open in tab", exact: true }),
    );
    await userEvent.click(
      canvas.getByRole("treeitem", { name: "Tool read_logs" }),
    );
  },
};

export const TraceDrawer = {
  ...FullTraceWalkthrough,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", {
        name: "Investigate deployment failure",
        exact: true,
      }),
    );
    await userEvent.click(
      canvas.getByRole("treeitem", { name: "Tool read_logs" }),
    );
  },
};

export const NewTabFlow = {
  render: (args) => (
    <HomePage
      {...data}
      {...args}
      navigation="project-bar"
      tracePresentation="tab"
      sessions={[
        {
          id: "session-support-001",
          agentId: "support",
          title: "What do you need for Linear integration?",
          lastActivityAt: "2026-11-30T18:00:00Z",
        },
        {
          id: "session-research-002",
          agentId: "research",
          title: "Find references for the retry policy",
          lastActivityAt: "2026-11-30T17:40:00Z",
        },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: "New tab",
        exact: true,
      }),
    );
  },
};
