import React, { lazy, Suspense, useState } from "react";
import {
  AgentSelector,
  LoadingState,
  MessageComposer,
  Notice,
  Playground,
} from "../../components";

const ConnectedPlayground = lazy(() => import("./ConnectedPlayground"));

export function PlaygroundTab({
  agents,
  initialAgentId,
  baseUrlForAgent,
  onOpenTrace,
  onOpenSessionTraces,
  onValidateAttachments,
  onAgentChange,
  onSessionChange,
  sessionId,
  restoring = false,
}) {
  const [agentId, setAgentId] = useState(
    initialAgentId || (agents.length === 1 ? agents[0].id : ""),
  );
  const [started, setStarted] = useState(!!sessionId);
  const [resumeId] = useState(sessionId);
  function chooseAgent(id) {
    setAgentId(id);
    onAgentChange?.(id);
  }
  if (restoring)
    return (
      <div className="even-home-live-playground">
        <Playground sessionStarted status="resuming" />
      </div>
    );
  if (!baseUrlForAgent)
    return (
      <section className="even-home-playground" aria-label="Playground preview">
        <h2>Chat playground</h2>
        <Notice>
          Layout preview · Live conversations are not connected in this fixture.
        </Notice>
        <MessageComposer disabled />
      </section>
    );
  const agentPath = (
    <AgentSelector appearance="path" agents={agents} value={agentId} readOnly />
  );
  return (
    <div className="even-home-live-playground">
      {agentId ? (
        <Suspense
          fallback={
            resumeId ? (
              <Playground
                sessionStarted
                status="resuming"
                conversationHeader={agentPath}
              />
            ) : (
              <LoadingState
                appearance="composer"
                label="Loading conversation…"
              />
            )
          }
        >
          <ConnectedPlayground
            key={agentId}
            baseUrl={baseUrlForAgent(agentId)}
            agentSelector={
              agents.length ? (
                <AgentSelector
                  appearance="path"
                  agents={agents}
                  value={agentId}
                  onValueChange={chooseAgent}
                  disabled={started}
                />
              ) : undefined
            }
            agentPath={agentPath}
            initialSession={
              resumeId ? { sessionId: resumeId, streamIndex: 0 } : undefined
            }
            onSessionChange={
              onSessionChange
                ? (session) => {
                    if (session?.sessionId)
                      onSessionChange(agentId, session.sessionId);
                  }
                : undefined
            }
            onStart={() => setStarted(true)}
            onOpenSessionTraces={onOpenSessionTraces}
            onValidateAttachments={
              onValidateAttachments
                ? (metadata, options) =>
                    onValidateAttachments(agentId, metadata, options)
                : undefined
            }
            onOpenTrace={
              onOpenTrace
                ? (trace, location) =>
                    onOpenTrace({ ...trace, agentId }, location)
                : undefined
            }
          />
        </Suspense>
      ) : (
        <>
          <AgentSelector
            appearance="compact"
            agents={agents}
            value={agentId}
            onValueChange={chooseAgent}
          />
          <Notice>Select an agent to start a conversation.</Notice>
        </>
      )}
    </div>
  );
}
