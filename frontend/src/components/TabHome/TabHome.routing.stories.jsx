import React, { useId, useState } from "react";
import { AgentSelector } from "../AgentSelector/AgentSelector";
import { Button } from "../Button/Button";
import { Menu } from "../Menu/Menu";
import { Popover } from "../Popover/Popover";
import { Select } from "../Select/Select";
import { TextField } from "../TextField/TextField";
import { ChatIcon, NewChatIcon, SelectedIcon, TraceIcon } from "../icons";
import { classes } from "../presentation";

export default {
  title: "Workbench/TabHome/Agent Routing",
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        story:
          "Three interactive design paths using synthetic workspace roots. Buttons report their intended destination without creating sessions or executing agents. Switch between one, three, twenty and zero agents. The remembered-agent path assumes Root agent was previously used; selections stay in this preview.",
      },
    },
  },
};

const root = { id: "root", name: "Root agent" };
const few = [
  root,
  { id: "support", name: "Support" },
  { id: "research", name: "Research" },
];
const examples = {
  one: [root],
  few,
  many: [
    ...few,
    ...Array.from({ length: 17 }, (_, index) => ({
      id: `automation-${index + 1}`,
      name: `Automation agent ${index + 1}`,
    })),
  ],
  empty: [],
};
const frame = {
  display: "grid",
  minWidth: 0,
  border: "var(--even-size-border-control) solid var(--even-border-control)",
  borderRadius: "var(--even-size-radius-control)",
  background: "var(--even-surface-control)",
};
const inset = { padding: "var(--even-space-inset-default)" };

function ChatCard({ agentName, className, ...props }) {
  return (
    <Button {...props} className={classes("even-tab-home-choice", className)}>
      <NewChatIcon aria-hidden="true" focusable="false" />
      <span>
        <strong>New Chat</strong>
        {agentName && (
          <>
            {" "}
            <span>{agentName}</span>
          </>
        )}
      </span>
    </Button>
  );
}

function ChooseAfterClick({ agents, onStart }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  if (agents.length < 2)
    return (
      <ChatCard disabled={!agents.length} onClick={() => onStart(agents[0])} />
    );
  const matches = agents.filter((agent) =>
    agent.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <Popover.Trigger render={<ChatCard />} />
      <Popover.Content
        style={{ maxWidth: "calc(100vw - var(--even-space-inset-spacious))" }}
      >
        <Popover.Title>Choose an agent</Popover.Title>
        <Popover.Description>
          This agent will receive the new conversation.
        </Popover.Description>
        <TextField
          label="Search agents"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ul
          aria-label="Matching agents"
          style={{
            display: "grid",
            gap: "var(--even-space-gap-tight)",
            padding: 0,
            margin: 0,
            listStyle: "none",
            maxHeight: "var(--even-size-panel-minimum)",
            overflowY: "auto",
          }}
        >
          {matches.map((agent) => (
            <li key={agent.id}>
              <Button
                variant="ghost"
                style={{ width: "100%", justifyContent: "start" }}
                onClick={() => {
                  onStart(agent);
                  setOpen(false);
                  setQuery("");
                }}
              >
                {agent.name}
              </Button>
            </li>
          ))}
        </ul>
        {!matches.length && <p role="status">No matching agents.</p>}
      </Popover.Content>
    </Popover>
  );
}

function InlineChoice({ agents, onStart }) {
  const [agentId, setAgentId] = useState(
    agents.length === 1 ? agents[0].id : "",
  );
  if (agents.length === 1)
    return <ChatCard onClick={() => onStart(agents[0])} />;
  return (
    <div style={frame}>
      <ChatCard
        variant="ghost"
        disabled={!agentId}
        onClick={() => onStart(agents.find((agent) => agent.id === agentId))}
      />
      <div style={{ ...inset, paddingTop: 0 }}>
        <AgentSelector
          agents={agents}
          value={agentId}
          onValueChange={setAgentId}
        />
      </div>
    </div>
  );
}

function RememberedChoice({ agents, onStart }) {
  const [agentId, setAgentId] = useState(agents[0]?.id ?? "");
  const selected = agents.find((agent) => agent.id === agentId);
  if (agents.length < 2)
    return <ChatCard disabled={!selected} onClick={() => onStart(selected)} />;
  return (
    <div style={frame}>
      <ChatCard
        variant="ghost"
        agentName={selected?.name}
        onClick={() => onStart(selected)}
      />
      <div
        style={{ padding: "var(--even-space-inset-compact)", paddingTop: 0 }}
      >
        <Menu>
          <Menu.Trigger render={<Button variant="ghost" size="compact" />}>
            Change agent
          </Menu.Trigger>
          <Menu.Content
            aria-label="Change agent"
            style={{
              maxHeight: "var(--even-size-panel-preferred)",
              overflowY: "auto",
            }}
          >
            <Menu.RadioGroup
              value={agentId}
              onValueChange={setAgentId}
              aria-label="Agent for new chats"
            >
              {agents.map((agent) => (
                <Menu.RadioItem key={agent.id} value={agent.id} closeOnClick>
                  {agent.name}
                  <Menu.RadioItemIndicator keepMounted aria-hidden="true">
                    <SelectedIcon
                      className="even-menu-icon"
                      focusable="false"
                    />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Content>
        </Menu>
      </div>
    </div>
  );
}

const paths = [
  {
    id: "after",
    title: "1. Choose after clicking",
    summary: "New Chat opens a searchable agent picker.",
    tradeoff:
      "Quietest landing screen. Two choices to start; works well with many agents.",
    View: ChooseAfterClick,
  },
  {
    id: "inline",
    title: "2. Choose on the card",
    summary: "Choose an agent first, then start the chat.",
    tradeoff:
      "The destination is always visible. Adds a permanent control to the card.",
    View: InlineChoice,
  },
  {
    id: "remember",
    title: "3. Use the last agent",
    summary: "New Chat uses the named agent; Change agent switches it.",
    tradeoff:
      "One click for repeat chats. Requires noticing the current destination. Root is the assumed previous choice here.",
    View: RememberedChoice,
  },
];

function Preview({ path, agents }) {
  const id = useId();
  const [destination, setDestination] = useState();
  const View = path.View;
  const recentAgent =
    agents.find((agent) => agent.id === "support") ?? agents[0];
  function start(agent) {
    if (agent) setDestination(`New chat → ${agent.name} (fixture)`);
  }
  return (
    <section
      aria-labelledby={id}
      style={{
        ...frame,
        alignContent: "start",
        borderColor: "var(--even-border-default)",
        overflow: "hidden",
      }}
    >
      <header
        style={{
          ...inset,
          display: "grid",
          gap: "var(--even-space-gap-related)",
        }}
      >
        <h2 id={id} style={{ fontSize: "1rem", margin: 0 }}>
          {path.title}
        </h2>
        <p
          style={{
            fontSize: "0.875rem",
            color: "var(--even-text-secondary)",
            margin: 0,
          }}
        >
          {path.summary}
        </p>
      </header>
      <div className="even-tab-home">
        <div className="even-tab-home-content">
          <div className="even-tab-home-choices">
            <Button
              className="even-tab-home-choice"
              onClick={() => setDestination("Traces dashboard (fixture)")}
            >
              <TraceIcon aria-hidden="true" />
              <strong>Open traces dashboard</strong>
            </Button>
            <View agents={agents} onStart={start} />
          </div>
          <div>
            <h3>Recent sessions</h3>
            {recentAgent ? (
              <Button
                variant="ghost"
                className="even-tab-home-session"
                onClick={() =>
                  setDestination(
                    `Resume existing ${recentAgent.name} session (fixture)`,
                  )
                }
              >
                <ChatIcon
                  aria-hidden="true"
                  style={{
                    width: "var(--even-size-icon-compact)",
                    height: "var(--even-size-icon-compact)",
                  }}
                />
                <strong>Read deployment logs</strong>{" "}
                <span>{recentAgent.name} · 8 minutes ago</span>
              </Button>
            ) : (
              <p>No recent sessions.</p>
            )}
          </div>
          <p
            role="status"
            style={{ minHeight: "var(--even-size-control-default)" }}
          >
            {destination ??
              (agents.length
                ? "Choose an action to preview its destination."
                : "No agents are available for new chats.")}
          </p>
        </div>
      </div>
      <p
        style={{
          ...inset,
          margin: 0,
          color: "var(--even-text-secondary)",
          fontSize: "0.8125rem",
        }}
      >
        {path.tradeoff}
      </p>
    </section>
  );
}

export const Comparison = {
  render: function Example() {
    const [example, setExample] = useState("few");
    return (
      <section
        aria-label="New chat agent routing comparison"
        style={{
          ...inset,
          display: "grid",
          gap: "var(--even-space-gap-group)",
          fontFamily: "var(--even-font-ui)",
          color: "var(--even-text-primary)",
        }}
      >
        <header>
          <h1>Keep two actions. Choose where chat goes.</h1>
          <p>
            Interactive fixture previews. One agent opens directly in every
            path; recent sessions keep their recorded agent.
          </p>
        </header>
        <div style={{ maxWidth: "var(--even-size-panel-preferred)" }}>
          <Select
            label="Workspace example"
            value={example}
            onValueChange={setExample}
            options={[
              { value: "one", label: "One agent" },
              { value: "few", label: "Three agents" },
              { value: "many", label: "Twenty agents" },
              { value: "empty", label: "No agents" },
            ]}
          />
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(min(100%, var(--even-size-panel-preferred)), 1fr))",
            gap: "var(--even-space-gap-group)",
          }}
        >
          {paths.map((path) => (
            <Preview
              key={`${example}-${path.id}`}
              path={path}
              agents={examples[example]}
            />
          ))}
        </div>
      </section>
    );
  },
};
