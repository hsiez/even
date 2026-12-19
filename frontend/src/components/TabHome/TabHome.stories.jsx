import React, { useState } from "react";
import { TabHome } from "./TabHome";

export default {
  title: "Workbench/TabHome",
  component: TabHome,
  parameters: { layout: "fullscreen" },
};

export const Default = {
  render: function Example(args) {
    const [choice, setChoice] = useState();
    return (
      <>
        <TabHome
          agents={[{ id: "root", name: "Root agent" }]}
          {...args}
          onChoose={(kind, destination) => setChoice({ kind, destination })}
        />
        {choice && (
          <p role="status">
            {choice.kind === "traces"
              ? "Trace view selected"
              : !choice.destination
                ? "New Chat"
                : `Chat selected · ${choice.destination.agentId}${choice.destination.sessionId ? ` · ${choice.destination.sessionId}` : ""}`}
          </p>
        )}
      </>
    );
  },
};
export const ChatUnavailable = { ...Default, args: { agents: [] } };
export const Workspace = {
  ...Default,
  args: {
    now: "2026-11-30T18:08:00Z",
    agents: [
      { id: "support", name: "Support" },
      { id: "research", name: "Research" },
      { id: "release", name: "Release" },
    ],
    sessions: [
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
    ],
  },
};
export const LoadingSessions = { ...Default, args: { sessionsLoading: true } };
export const ManyAgents = {
  ...Default,
  args: {
    agents: [
      { id: "root", name: "Root agent" },
      ...Array.from({ length: 19 }, (_, index) => ({
        id: `agent-${index + 1}`,
        name: `Agent ${index + 1}`,
      })),
    ],
  },
};
export const SessionsError = {
  ...Default,
  args: { sessionsError: "Sessions could not be loaded." },
};
export const Disabled = {
  args: { agents: [{ id: "root", name: "Root agent" }] },
};

export const IconRatioComparison = {
  parameters: {
    docs: {
      description: {
        story:
          "Identical launcher fixtures compare recent-session icons only: a 16px icon beside a 14px title, and the selected 14px icon beside the same 14px title. Type weight, content, column positions, spacing and row interactions stay identical. Use the toolbar theme selector to compare both themes.",
      },
    },
  },
  render: function Example() {
    const [selection, setSelection] = useState();
    const sessions = [
      {
        id: "linear",
        agentId: "root",
        title: "What do you need for Linear integration?",
        lastActivityAt: "2026-11-30T18:00:00Z",
      },
      {
        id: "deployment",
        agentId: "root",
        title: "Help me investigate the deployment failure",
        lastActivityAt: "2026-11-30T17:40:00Z",
      },
      {
        id: "files",
        agentId: "root",
        title: "What files can you read in this workspace?",
        lastActivityAt: "2026-11-30T16:08:00Z",
      },
    ];
    return (
      <section
        aria-label="Session icon ratio comparison"
        style={{
          padding: "var(--eve-lens-space-inset-default)",
          display: "grid",
          gap: "var(--eve-lens-space-gap-group)",
          fontFamily: "var(--eve-lens-font-ui)",
        }}
      >
        <header>
          <h1>Session icon proportions</h1>
          <p>
            Only the recent-session icons change. Both titles stay 14px at
            weight 500.
          </p>
        </header>
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, var(--eve-lens-size-panel-preferred)), 1fr))",
            gap: "var(--eve-lens-space-gap-group)",
          }}
        >
          {[
            {
              size: "default",
              title: "16px icon / 14px text",
              ratio: "Larger icon · 1.14:1",
            },
            {
              size: "compact",
              title: "14px icon / 14px text",
              ratio: "Selected · 1:1",
            },
          ].map((option) => (
            <section
              key={option.size}
              aria-label={option.title}
              style={{
                minWidth: 0,
                border:
                  "var(--eve-lens-size-border-control) solid var(--eve-lens-border-default)",
                borderRadius: "var(--eve-lens-size-radius-panel)",
                overflow: "hidden",
              }}
            >
              <header
                style={{
                  padding: "var(--eve-lens-space-inset-default)",
                  borderBottom:
                    "var(--eve-lens-size-border-control) solid var(--eve-lens-border-default)",
                }}
              >
                <h2>{option.title}</h2>
                <p>{option.ratio}</p>
              </header>
              <TabHome
                label={option.title}
                agents={[{ id: "root", name: "Root agent" }]}
                sessions={sessions}
                now="2026-11-30T18:08:00Z"
                sessionIconSize={option.size}
                onChoose={(kind, destination) =>
                  setSelection(
                    `${option.title}: ${kind === "traces" ? "Open traces dashboard" : destination?.sessionId ? `Session ${destination.sessionId}` : "New Chat"}`,
                  )
                }
              />
            </section>
          ))}
        </div>
        {selection && <p role="status">{selection}</p>}
      </section>
    );
  },
};
