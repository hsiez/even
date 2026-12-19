import React, { memo, useId, useRef, useState } from "react";
import {
  AttachmentCard,
  AttachmentInspector,
  UserText,
} from "./MessagePreview";
import { Activity } from "../Activity/Activity";
import { Button } from "../Button/Button";
import { Conversation } from "../Conversation/Conversation";
import { CopyButton } from "../CopyButton/CopyButton";
import { InteractionRequest } from "../InteractionRequest/InteractionRequest";
import { LoadingState } from "../LoadingState/LoadingState";
import { MessageComposer } from "../MessageComposer/MessageComposer";
import { Markdown } from "../Markdown/Markdown";
import { PayloadViewer } from "../PayloadViewer/PayloadViewer";
import { Reasoning } from "../Reasoning/Reasoning";
import {
  AgentIcon,
  OpenExecutionIcon,
  SkillIcon,
  ToolIcon,
  UnknownOperationIcon,
} from "../icons";
import { classes } from "../presentation";
import "../components.css";

export function activityLabel(activity, status = "idle") {
  if (status === "resuming") return "Reconnecting…";
  switch (activity?.kind) {
    case "thinking":
      return "Thinking…";
    case "calling":
      return `Calling ${activity.names.join(", ")}…`;
    case "waiting-on-interaction":
      return "Waiting for your response";
    case "waiting-on-tasks":
      return "Waiting for background work";
    case "compacting":
      return "Compacting context…";
    default:
      return status === "busy" ? "Sending or working…" : "Ready";
  }
}

export function Playground({
  messages = [],
  turns = [],
  activity,
  status = "idle",
  sessionStarted = false,
  composerActions,
  welcomeContext,
  conversationHeader,
  sessionId,
  onOpenSessionTraces,
  error,
  canCancel = false,
  disabled = false,
  onSend,
  onValidateAttachments,
  onLoadAttachment,
  onRespond,
  onCancel,
  onResume,
  className,
  ...props
}) {
  const failedDelivery = (message) =>
    message.role === "user" && message.metadata?.status === "failed";
  const failedMessage = messages.findLast(failedDelivery);
  const [responseError, setResponseError] = useState(null);
  const openResponse =
    responseError &&
    status !== "resuming" &&
    !error &&
    messages.some((message) =>
      message.parts?.some((part) => {
        const request = part.type === "tool" ? part.interaction : part;
        return (
          request?.interactionId === responseError.id &&
          request.status === "open" &&
          !request.answer
        );
      }),
    );
  if (responseError && !openResponse) setResponseError(null);
  const [command, setCommand] = useState(null);
  const [commandError, setCommandError] = useState(null);
  if (commandError && !(commandError.name === "cancel" ? canCancel : error))
    setCommandError(null);
  const pendingCommand = useRef(false);
  const [attachment, setAttachment] = useState(null);
  const connectionErrorId = useId();
  const attachmentPanelId = useId();
  const attachmentTrigger = useRef(null);
  const attachmentMessage = attachment
    ? messages.findLast((message) => message.id === attachment.messageId)
    : undefined;
  const attachmentPart = attachmentMessage?.parts?.[attachment.index];

  function inspectAttachment(messageId, index, trigger) {
    if (attachment?.messageId === messageId && attachment.index === index) {
      setAttachment(null);
      return;
    }
    attachmentTrigger.current = trigger;
    setAttachment({ messageId, index });
  }
  const showActivity =
    status === "resuming" || activity?.kind === "waiting-on-interaction";
  const loadingHistory =
    sessionStarted && status === "resuming" && !messages.length && !error;
  const turnsById = new Map(turns.map((turn) => [turn.turnId, turn]));
  const showTraces = sessionId && onOpenSessionTraces;
  const hasConversation =
    sessionStarted || messages.length > 0 || turns.length > 0;
  const welcome = !hasConversation && status === "idle" && !canCancel;
  async function run(name, action) {
    if (pendingCommand.current) return;
    pendingCommand.current = true;
    setCommand(name);
    setCommandError(null);
    try {
      await action();
    } catch {
      setCommandError({
        name,
        message:
          name === "cancel"
            ? "Run may still be active. Try Stop again."
            : "Reconnect failed. Check your connection.",
      });
    } finally {
      pendingCommand.current = false;
      setCommand(null);
    }
  }
  return (
    <section
      {...props}
      className={classes("eve-lens-playground", className)}
      data-layout={welcome ? "welcome" : "conversation"}
      aria-label={props["aria-label"] ?? "Chat playground"}
    >
      {hasConversation &&
        (conversationHeader || showTraces || loadingHistory) && (
          <header className="eve-lens-playground-header">
            <div className="eve-lens-playground-header-row">
              <div className="eve-lens-playground-header-context">
                {conversationHeader ??
                  (loadingHistory && (
                    <span
                      className="eve-lens-playground-path-placeholder"
                      aria-hidden="true"
                    />
                  ))}
              </div>
              {showTraces && (
                <Button
                  className="eve-lens-playground-header-traces"
                  variant="ghost"
                  size="compact"
                  onClick={() => onOpenSessionTraces(sessionId)}
                >
                  Traces
                  <OpenExecutionIcon
                    className="eve-lens-playground-header-trace-icon"
                    aria-hidden="true"
                  />
                </Button>
              )}
            </div>
          </header>
        )}
      <div className="eve-lens-playground-layout">
        <div className="eve-lens-playground-chat">
          <Conversation
            appearance="chat"
            headingLevel={2}
            messages={
              failedMessage
                ? messages.filter((message) => !failedDelivery(message))
                : messages
            }
            emptyContent={
              loadingHistory ? <LoadingState appearance="chat" /> : undefined
            }
            renderMessageActions={(message) => (
              <MessageActions message={message} />
            )}
            renderMessage={(message) => (
              <MessageParts
                message={message}
                attachmentIndex={
                  attachment?.messageId === message.id
                    ? attachment.index
                    : undefined
                }
                attachmentPanelId={attachmentPanelId}
                onInspectAttachment={inspectAttachment}
                turn={turnsById.get(message.metadata?.turnId)}
                onRespond={
                  disabled || status === "resuming" ? undefined : onRespond
                }
                onResponseError={setResponseError}
              />
            )}
          />
          <footer className="eve-lens-playground-footer">
            {welcome && welcomeContext && (
              <div className="eve-lens-playground-welcome-context">
                {welcomeContext}
              </div>
            )}
            <div
              className={`eve-lens-playground-activity${showActivity ? "" : " eve-lens-visually-hidden"}`}
            >
              <span role="status" aria-live="polite">
                {activityLabel(activity, status)}
              </span>
            </div>
            <MessageComposer
              failedMessage={failedMessage}
              deliveryIds={messages
                .filter(
                  (message) =>
                    message.role === "user" &&
                    (message.metadata?.optimistic || failedDelivery(message)),
                )
                .map((message) => message.id)}
              responseError={responseError?.message}
              connectionError={
                error && (
                  <span id={connectionErrorId}>
                    {commandError?.name === "resume"
                      ? commandError.message
                      : (error?.message ?? error)}
                  </span>
                )
              }
              connectionAction={
                error &&
                onResume && (
                  <Button
                    aria-label="Reconnect conversation"
                    disabled={disabled || !!command}
                    pending={command === "resume"}
                    aria-describedby={connectionErrorId}
                    onClick={() => run("resume", onResume)}
                  >
                    Reconnect
                  </Button>
                )
              }
              actions={composerActions}
              allowAttachments
              onSend={onSend}
              onValidateAttachments={onValidateAttachments}
              turnActive={canCancel}
              onCancel={onCancel ? () => run("cancel", onCancel) : undefined}
              cancelError={
                commandError?.name === "cancel"
                  ? commandError.message
                  : undefined
              }
              cancelPending={command === "cancel"}
              disabled={disabled || !!command || status === "resuming"}
            />
          </footer>
        </div>
        {attachmentPart?.type === "file" && (
          <AttachmentInspector
            key={`${attachment.messageId}:${attachment.index}`}
            id={attachmentPanelId}
            part={attachmentPart}
            attachment={attachment}
            onLoadAttachment={onLoadAttachment}
            localBytes={
              attachmentMessage.attachmentPreviews?.[attachment.index]
            }
            returnFocusRef={attachmentTrigger}
            onClose={() => setAttachment(null)}
          />
        )}
      </div>
    </section>
  );
}

function MessageActions({ message }) {
  if (message.role !== "assistant") return null;
  const reply = (message.parts ?? [])
    .filter(
      (part) =>
        part.type === "text" &&
        typeof part.text === "string" &&
        part.text.trim(),
    )
    .map((part) => part.text)
    .join("\n\n");
  if (!message.executionAction && !reply) return null;
  return (
    <div
      className="eve-lens-message-actions"
      role="group"
      aria-label="Reply actions"
    >
      {message.executionAction}
      {reply && (
        <CopyButton value={reply} label="Copy reply" size="small" iconOnly />
      )}
    </div>
  );
}

function MessageParts({
  message,
  turn,
  onRespond,
  onResponseError,
  attachmentIndex,
  attachmentPanelId,
  onInspectAttachment,
}) {
  const parts = message.parts ?? [];
  const hasAttachments =
    message.role === "user" && parts.some((part) => part.type === "file");
  const orderedParts = [...parts.entries()];
  if (hasAttachments)
    orderedParts.sort(
      ([, a], [, b]) => Number(b.type === "file") - Number(a.type === "file"),
    );
  const background =
    message.role === "assistant"
      ? parts.filter(
          (part) =>
            part.type === "reasoning" ||
            (part.type === "tool" && part.kind !== "control"),
        )
      : [];
  return (
    <div
      className="eve-lens-message-parts"
      data-has-attachments={hasAttachments || undefined}
    >
      {background.length > 0 && (
        <WorkSummary
          turn={turn}
          streaming={message.metadata?.status === "streaming"}
        >
          {background.map((part, index) =>
            part.type === "reasoning" ? (
              <Reasoning key={part.id ?? `reasoning-${index}`} part={part} />
            ) : (
              <CallActivity key={part.callId} {...part} />
            ),
          )}
        </WorkSummary>
      )}
      {orderedParts.map(([index, part]) => {
        const key =
          part.id ??
          part.callId ??
          part.interactionId ??
          `${part.type}-${index}`;
        switch (part.type) {
          case "text":
            return message.role === "assistant" ? (
              <Markdown key={key}>{part.text}</Markdown>
            ) : hasAttachments ? (
              <div className="eve-lens-message-text-bubble" key={key}>
                <UserText text={part.text} />
              </div>
            ) : (
              <UserText key={key} text={part.text} />
            );
          case "reasoning":
            return null;
          case "tool":
          case "interaction": {
            const interaction = part.type === "tool" ? part.interaction : part;
            return interaction ? (
              <InteractionRequest
                key={key}
                interaction={interaction}
                onRespond={onRespond}
                onResponseError={(message) =>
                  onResponseError((previous) =>
                    message
                      ? { id: interaction.interactionId, message }
                      : previous?.id === interaction.interactionId
                        ? null
                        : previous,
                  )
                }
              />
            ) : null;
          }
          case "file":
            return message.role === "user" ? (
              <AttachmentCard
                key={key}
                part={part}
                localBytes={message.attachmentPreviews?.[index]}
                open={attachmentIndex === index}
                panelId={attachmentPanelId}
                onOpen={(event) =>
                  onInspectAttachment(message.id, index, event.currentTarget)
                }
              />
            ) : (
              <p key={key}>Attachment: {part.filename ?? part.mediaType}</p>
            );
          default:
            return (
              <PayloadViewer
                key={key}
                label={`Unsupported message part: ${part.type}`}
                value={part}
              />
            );
        }
      })}
      {message.metadata?.status === "submitted" && (
        <p className="eve-lens-message-note">Sending…</p>
      )}
      {message.metadata?.result !== undefined && (
        <PayloadViewer
          label="Structured result"
          value={message.metadata.result}
        />
      )}
    </div>
  );
}

function WorkSummary({ turn, streaming, children }) {
  const [readerOpen, setReaderOpen] = useState();
  const running = turn ? turn.status === "running" : streaming;
  const duration = Date.parse(turn?.endedAt) - Date.parse(turn?.startedAt);
  const seconds =
    Number.isFinite(duration) && duration >= 0
      ? new Intl.NumberFormat(undefined, {
          maximumFractionDigits: duration < 10000 ? 1 : 0,
        }).format(duration / 1000)
      : undefined;
  return (
    <Activity.Item
      className="eve-lens-work-summary"
      open={readerOpen ?? !!running}
      onOpenChange={(next, details) => {
        if (!details.isCanceled) setReaderOpen(next);
      }}
    >
      <Activity.Trigger>
        <Activity.Line
          status={turn?.outcome === "failed" ? "error" : undefined}
        >
          <Activity.Title>
            {running
              ? "Working…"
              : seconds !== undefined
                ? `Worked for ${seconds}s`
                : "Work details"}
          </Activity.Title>
          {turn?.outcome === "failed" && (
            <Activity.Description>Failed</Activity.Description>
          )}
          {turn?.outcome === "cancelled" && (
            <Activity.Description>Cancelled</Activity.Description>
          )}
        </Activity.Line>
      </Activity.Trigger>
      <Activity.Panel>{children}</Activity.Panel>
    </Activity.Item>
  );
}

const callPresentation = {
  streaming: { label: "Preparing", status: "running" },
  requested: { label: "Requested", status: "pending" },
  approval: { label: "Needs approval", status: "pending" },
  running: { label: "Running", status: "running" },
  blocked: { label: "Waiting", status: "pending" },
  completed: {},
  failed: { label: "Failed", status: "error" },
  rejected: { label: "Rejected" },
  cancelled: { label: "Cancelled" },
};
const callIcons = { tool: ToolIcon, agent: AgentIcon, skill: SkillIcon };

const CallActivity = memo(function CallActivity(part) {
  const presentation = callPresentation[part.state] ?? { label: part.state };
  const Icon = callIcons[part.kind] ?? UnknownOperationIcon;
  const input =
    part.inputText === "" ? part.input : (part.inputText ?? part.input);
  const hasDetails =
    input !== undefined || part.output !== undefined || !!part.error;
  const line = (
    <Activity.Line status={presentation.status}>
      <Activity.Icon>
        <Icon />
      </Activity.Icon>
      <Activity.Title>{part.label || part.name}</Activity.Title>
      {(presentation.label || !hasDetails) && (
        <Activity.Description
          className={
            part.state === "cancelled"
              ? "eve-lens-call-cancelled"
              : presentation.status === "running"
                ? "eve-lens-visually-hidden"
                : undefined
          }
        >
          {presentation.label ?? "Completed"}
        </Activity.Description>
      )}
    </Activity.Line>
  );
  if (!hasDetails) return <div className="eve-lens-call-summary">{line}</div>;
  return (
    <Activity.Item>
      <Activity.Trigger>{line}</Activity.Trigger>
      <Activity.Panel>
        {input !== undefined && (
          <PayloadViewer
            copyKind="input"
            label={`${part.name} input`}
            value={input}
          />
        )}
        {part.output !== undefined &&
          (part.kind === "agent" &&
          typeof part.output === "string" &&
          part.output !== "" ? (
            <section
              className="eve-lens-payload"
              aria-label={`${part.name} output`}
            >
              <Markdown>{part.output}</Markdown>
              <div className="eve-lens-trace-raw-copy">
                <CopyButton
                  iconOnly
                  variant="secondary"
                  size="small"
                  tooltip="Copy output"
                  value={part.output}
                  label={`Copy ${part.name} output`}
                />
              </div>
            </section>
          ) : (
            <PayloadViewer
              copyKind="output"
              label={`${part.name} output`}
              value={part.output}
            />
          ))}
        {part.error && (
          <PayloadViewer
            copyKind="error"
            label={`${part.name} error`}
            value={part.error}
          />
        )}
      </Activity.Panel>
    </Activity.Item>
  );
});
