import React, { lazy, Suspense, useState } from "react";
import { AgentSelector, MessageComposer, Notice } from "../../components";

const ConnectedPlayground = lazy(() => import("./ConnectedPlayground"));

export function PlaygroundTab({
  agents,
  initialAgentId,
  baseUrlForAgent,
  onOpenTrace,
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
      <AgentSelector
        agents={agents}
        value={agentId}
        onValueChange={setAgentId}
        disabled={started}
      />
      {agentId ? (
        <Suspense fallback={<Notice>Loading conversation…</Notice>}>
          <ConnectedPlayground
            key={agentId}
            baseUrl={baseUrlForAgent(agentId)}
            initialSession={
              sessionId ? { sessionId, streamIndex: 0 } : undefined
            }
            onStart={() => setStarted(true)}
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
        <Notice>Select an agent to start a conversation.</Notice>
      )}
    </div>
  );
}
