import React, { lazy, Suspense, useState } from "react";
import {
  AgentSelector,
  LoadingState,
  MessageComposer,
  Notice,
} from "../../components";

const ConnectedPlayground = lazy(() => import("./ConnectedPlayground"));

export function PlaygroundTab({
  agents,
  initialAgentId,
  baseUrlForAgent,
  onOpenTrace,
  onOpenSessionTraces,
  onValidateAttachments,
  sessionId,
}) {
  const [agentId, setAgentId] = useState(
    initialAgentId || (agents.length === 1 ? agents[0].id : ""),
  );
  const [started, setStarted] = useState(!!sessionId);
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
  return (
    <div className="even-home-live-playground">
      {agentId ? (
        <Suspense
          fallback={
            <LoadingState appearance="composer" label="Loading conversation…" />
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
                  onValueChange={setAgentId}
                  disabled={started}
                />
              ) : undefined
            }
            agentPath={
              <AgentSelector
                appearance="path"
                agents={agents}
                value={agentId}
                readOnly
              />
            }
            initialSession={
              sessionId ? { sessionId, streamIndex: 0 } : undefined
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
            onValueChange={setAgentId}
          />
          <Notice>Select an agent to start a conversation.</Notice>
        </>
      )}
    </div>
  );
}
