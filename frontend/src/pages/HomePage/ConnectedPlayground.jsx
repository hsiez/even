import React from "react";
import { useEveAgent } from "eve/react";
import { activity, activeTurn, turns } from "eve/events";
import { Playground } from "../../components/Playground/Playground";
import { Button } from "../../components/Button/Button";
import { OpenExecutionIcon } from "../../components/icons";

export default function ConnectedPlayground({
  baseUrl,
  onStart,
  onOpenTrace,
  onValidateAttachments,
  initialSession,
}) {
  const agent = useEveAgent({
    baseUrl,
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
      turns={observedTurns}
      messages={agent.messages.map((message) => {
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
                <Button
                  variant="ghost"
                  size="compact"
                  className="even-playground-trace"
                  onClick={() =>
                    onOpenTrace(
                      { traceId: trace.traceId, label: "Chat execution" },
                      { spanId: trace.spanId },
                    )
                  }
                >
                  View trace
                  <OpenExecutionIcon aria-hidden="true" />
                </Button>
              ),
            }
          : message;
      })}
      activity={activity(agent.view)}
      status={agent.status}
      error={agent.error}
      canCancel={!!activeTurn(agent.view)}
      onSend={(message) => {
        onStart();
        return agent.send(message);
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
