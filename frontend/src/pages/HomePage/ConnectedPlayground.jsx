import React, { useState } from "react";
import { useEveAgent } from "eve/react";
import { activity, activeTurn, turns } from "eve/events";
import { cacheSentAttachments } from "../../components/Playground/attachmentData";
import { Playground } from "../../components/Playground/Playground";
import { IconButton } from "../../components/IconButton/IconButton";
import { TraceIcon } from "../../components/icons";

export default function ConnectedPlayground({
  baseUrl,
  onStart,
  onOpenTrace,
  onOpenSessionTraces,
  onValidateAttachments,
  initialSession,
  onSessionChange,
  agentSelector,
  agentPath,
}) {
  const [sentAttachments, setSentAttachments] = useState(() => new Map());
  const agent = useEveAgent({
    baseUrl,
    ...(onSessionChange ? { onSessionChange } : {}),
    ...(initialSession ? { initialSession, resume: true } : {}),
  });
  const observedTurns = turns(agent.view);
  const settledTurns = new Set(
    observedTurns
      .filter((turn) => turn.status === "settled")
      .map((turn) => turn.turnId),
  );
  const traceByTurn = new Map(
    agent.events
      .filter(
        (event) =>
          event.type === "turn.started" &&
          /^[a-f0-9]{32}$/.test(event.data.trace?.traceId) &&
          (event.data.trace.traceFlags & 1) === 1,
      )
      .map((event) => [event.data.turnId, event.data.trace]),
  );
  const lastMessageByTurn = new Map(
    agent.messages
      .filter((message) => message.role === "assistant")
      .map((message) => [message.metadata?.turnId, message.id]),
  );
  return (
    <Playground
      welcomeContext={agentSelector}
      conversationHeader={agentPath}
      sessionId={agent.session?.sessionId ?? initialSession?.sessionId}
      onOpenSessionTraces={onOpenSessionTraces}
      sessionStarted={!!initialSession}
      turns={observedTurns}
      messages={agent.messages.map((message) => {
        const attachmentPreviews = sentAttachments.get(message.id);
        if (message.role === "user" && attachmentPreviews)
          return { ...message, attachmentPreviews };
        const turnId = message.metadata?.turnId;
        const trace = traceByTurn.get(turnId);
        return trace &&
          settledTurns.has(turnId) &&
          onOpenTrace &&
          message.role === "assistant" &&
          lastMessageByTurn.get(turnId) === message.id
          ? {
              ...message,
              executionAction: (
                <IconButton
                  label="View trace"
                  tooltip="View trace"
                  variant="ghost"
                  size="small"
                  onClick={() =>
                    onOpenTrace(
                      { traceId: trace.traceId, label: "Chat execution" },
                      { spanId: trace.spanId },
                    )
                  }
                >
                  <TraceIcon aria-hidden="true" />
                </IconButton>
              ),
            }
          : message;
      })}
      activity={activity(agent.view)}
      status={agent.status}
      error={agent.error}
      canCancel={!!activeTurn(agent.view)}
      onSend={async (message) => {
        onStart();
        const delivery = await agent.send(message);
        if (delivery?.deliveryId && Array.isArray(message))
          setSentAttachments((previous) =>
            cacheSentAttachments(previous, delivery.deliveryId, message),
          );
        return delivery;
      }}
      onValidateAttachments={
        onValidateAttachments
          ? (metadata, options) => {
              onStart();
              return onValidateAttachments(metadata, options);
            }
          : undefined
      }
      onRespond={agent.respond}
      onCancel={agent.cancel}
      onResume={agent.resume}
    />
  );
}
