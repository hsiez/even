import React, { useId, useState } from "react";
import { Button } from "../Button/Button";
import { Popover } from "../Popover/Popover";
import { TextField } from "../TextField/TextField";
import { LoadingState } from "../LoadingState/LoadingState";
import { ChatIcon, NewChatIcon, TraceIcon } from "../icons";
import { classes } from "../presentation";
import { Timestamp } from "../Timestamp/Timestamp";
import "../components.css";

export function TabHome({
  onChoose,
  agents = [],
  sessions = [],
  sessionsLoading = false,
  workspaceLoading = false,
  sessionsError,
  sessionIconSize = "compact",
  label,
  now,
  className,
  ...props
}) {
  const id = useId();
  const labelledBy = (part) => `${label ? `${id}-context ` : ""}${id}-${part}`;
  const visibleSessions = sessions
    .filter((session) => agents.some((agent) => agent.id === session.agentId))
    .slice(0, 5);
  return (
    <section
      aria-labelledby={labelledBy("heading")}
      {...props}
      data-session-icon-size={sessionIconSize}
      className={classes("even-tab-home", className)}
    >
      {label && (
        <span id={`${id}-context`} className="even-visually-hidden">
          {label}
        </span>
      )}
      <div className="even-tab-home-content">
        <span id={`${id}-heading`} className="even-visually-hidden">
          New tab
        </span>
        <div className="even-tab-home-start">
          <div className="even-tab-home-choices">
            <Button
              className="even-tab-home-choice"
              disabled={!onChoose || workspaceLoading}
              onClick={() => onChoose("traces")}
            >
              <TraceIcon aria-hidden="true" />
              <strong>Open traces dashboard</strong>
            </Button>
            <NewChatAction
              key={JSON.stringify(agents.map((agent) => agent.id))}
              agents={agents}
              onChoose={onChoose}
            />
          </div>
          {!agents.length && !workspaceLoading && (
            <p>No agents are available for chat.</p>
          )}
        </div>
        <section
          aria-labelledby={labelledBy("sessions")}
          aria-busy={workspaceLoading || sessionsLoading || undefined}
        >
          <h3 id={`${id}-sessions`}>Recent sessions</h3>
          {workspaceLoading ? (
            <LoadingState appearance="rows" label="Loading workspace…" />
          ) : sessionsLoading && !visibleSessions.length ? (
            <LoadingState appearance="rows" label="Loading sessions…" />
          ) : null}
          {sessionsError && <p role="alert">{sessionsError}</p>}
          {!workspaceLoading &&
            !sessionsLoading &&
            !sessionsError &&
            !visibleSessions.length && <p>No sessions yet.</p>}
          <ul className="even-tab-home-sessions">
            {visibleSessions.map((session) => (
              <li key={`${session.agentId}:${session.id}`}>
                <Button
                  variant="ghost"
                  className="even-tab-home-session"
                  data-session-id={session.id}
                  disabled={!onChoose}
                  onClick={() =>
                    onChoose("playground", {
                      agentId: session.agentId,
                      sessionId: session.id,
                    })
                  }
                >
                  <ChatIcon aria-hidden="true" />
                  <strong>{session.title ?? "Untitled chat"}</strong>{" "}
                  <span>
                    {agents.find((agent) => agent.id === session.agentId)
                      ?.name ?? session.agentId}
                    {" · "}
                    {session.lastActivityAt ? (
                      <Timestamp
                        value={session.lastActivityAt}
                        format="relative"
                        interactive={false}
                        now={now}
                      />
                    ) : (
                      "Activity unavailable"
                    )}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}

function NewChatAction({ agents, onChoose }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const content = (
    <>
      <NewChatIcon aria-hidden="true" focusable="false" />
      <strong>New Chat</strong>
    </>
  );
  if (agents.length < 2)
    return (
      <Button
        className="even-tab-home-choice"
        disabled={!onChoose || !agents.length}
        onClick={() => onChoose("playground", { agentId: agents[0].id })}
      >
        {content}
      </Button>
    );
  const matches = agents.filter((agent) =>
    (agent.name ?? agent.id).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <Popover.Trigger
        render={
          <Button className="even-tab-home-choice" disabled={!onChoose} />
        }
      >
        {content}
      </Popover.Trigger>
      <Popover.Content className="even-agent-picker">
        <Popover.Title>Choose an agent</Popover.Title>
        <Popover.Description>
          Select an agent for this conversation.
        </Popover.Description>
        <TextField
          label="Search agents"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
        />
        <ul className="even-agent-picker-list" aria-label="Matching agents">
          {matches.map((agent) => (
            <li key={agent.id}>
              <Button
                variant="ghost"
                disabled={!onChoose}
                onClick={() => {
                  setOpen(false);
                  setQuery("");
                  onChoose("playground", { agentId: agent.id });
                }}
              >
                {agent.name ?? agent.id}
              </Button>
            </li>
          ))}
        </ul>
        {!matches.length && <p role="status">No matching agents.</p>}
      </Popover.Content>
    </Popover>
  );
}
