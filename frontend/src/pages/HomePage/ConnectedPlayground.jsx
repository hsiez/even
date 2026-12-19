import React, { useCallback, useState } from "react";
import { useEveAgent } from "eve/react";
import { activity, activeTurn, deliveries, turns } from "eve/events";
import {
  attachmentPreviewsByTurn,
  cacheSentAttachments,
} from "../../components/Playground/attachmentData";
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
  const [upload, setUpload] = useState(null);
  const [sentAttachments, setSentAttachments] = useState(() => new Map());
  const agent = useEveAgent({
    baseUrl,
    ...(onSessionChange ? { onSessionChange } : {}),
    ...(initialSession ? { initialSession, resume: true } : {}),
  });
  const submitted =
    upload &&
    agent.messages.find(
      (message) =>
        message.role === "user" &&
        message.metadata?.optimistic &&
        message.metadata.status === "submitted" &&
        (upload.id ? message.id === upload.id : !upload.before.has(message.id)),
    );
  if (submitted && !upload.id)
    setUpload({ id: submitted.id, parts: upload.parts });
  if (upload && !submitted && (upload.id || upload.finished)) setUpload(null);
  const sessionId = agent.session?.sessionId ?? initialSession?.sessionId;
  const loadAttachment = useCallback(
    async ({ messageId, index }, signal) => {
      if (
        !sessionId ||
        !messageId.endsWith(":user") ||
        messageId.startsWith("optimistic:")
      )
        return;
      const deliveryId = messageId.slice(0, -":user".length);
      const response = await fetch(
        baseUrl +
          "/attachments/" +
          encodeURIComponent(sessionId) +
          "/" +
          encodeURIComponent(deliveryId) +
          "/" +
          index,
        { signal, mode: "same-origin", redirect: "error" },
      );
      if (response.ok) return response.arrayBuffer();
    },
    [baseUrl, sessionId],
  );
  const previewsByTurn = sentAttachments.size
    ? attachmentPreviewsByTurn(sentAttachments, deliveries(agent.view))
    : null;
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
      sessionId={sessionId}
      onLoadAttachment={loadAttachment}
      onOpenSessionTraces={onOpenSessionTraces}
      sessionStarted={!!initialSession}
      turns={observedTurns}
      messages={agent.messages.map((message) => {
        const turnId = message.metadata?.turnId;
        if (message.role === "user") {
          if (message === submitted) return { ...message, parts: upload.parts };
          const attachmentPreviews =
            sentAttachments.get(message.id) ??
            (message.metadata?.status === "complete" &&
              message.id.startsWith("optimistic:") &&
              previewsByTurn?.get(turnId));
          if (attachmentPreviews) return { ...message, attachmentPreviews };
          return message;
        }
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
        if (!Array.isArray(message)) return agent.send(message);
        setUpload({
          before: new Set(
            agent.messages
              .filter((item) => item.metadata?.optimistic)
              .map((item) => item.id),
          ),
          parts: message,
        });
        let delivery;
        try {
          delivery = await agent.send(message, {
            headers: { "x-eve-lens-preview": "attachment" },
          });
        } finally {
          setUpload((current) =>
            current && !current.id ? { ...current, finished: true } : current,
          );
        }
        if (delivery?.deliveryId)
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
