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
import { Notice } from "../Notice/Notice";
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
      return status === "resuming"
        ? "Reconnecting…"
        : status === "busy"
          ? "Sending or working…"
          : "Ready";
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
  onRespond,
  onCancel,
  onResume,
  className,
  ...props
}) {
  const [command, setCommand] = useState(null);
  const [commandError, setCommandError] = useState("");
  const pendingCommand = useRef(false);
  const [attachment, setAttachment] = useState(null);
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
    status !== "resuming" && activity?.kind === "waiting-on-interaction";
  const loadingHistory =
    sessionStarted && status === "resuming" && !messages.length && !error;
  const turnsById = new Map(turns.map((turn) => [turn.turnId, turn]));
  const hasConversation =
    sessionStarted || messages.length > 0 || turns.length > 0;
  const welcome = !hasConversation && status === "idle" && !canCancel;
  async function run(name, action) {
    if (pendingCommand.current) return;
    pendingCommand.current = true;
    setCommand(name);
    setCommandError("");
    try {
      await action();
    } catch (failure) {
      setCommandError(
        failure instanceof Error ? failure.message : "The command failed.",
      );
    } finally {
      pendingCommand.current = false;
      setCommand(null);
    }
  }
  return (
    <section
      {...props}
      className={classes("even-playground", className)}
      data-layout={welcome ? "welcome" : "conversation"}
      aria-label={props["aria-label"] ?? "Chat playground"}
    >
      <div className="even-playground-layout">
        <div className="even-playground-chat">
          {hasConversation &&
            (conversationHeader || sessionId || loadingHistory) && (
              <header className="even-playground-header">
                <div className="even-playground-header-row">
                  <div className="even-playground-header-context">
                    {conversationHeader ??
                      (loadingHistory && (
                        <span
                          className="even-playground-path-placeholder"
                          aria-hidden="true"
                        />
                      ))}
                  </div>
                  {sessionId && (
                    <CopyButton
                      value={sessionId}
                      label="Copy session ID"
                      tooltip="Copy session ID"
                      iconOnly
                    />
                  )}
                  {sessionId && onOpenSessionTraces && (
                    <Button
                      variant="secondary"
                      size="compact"
                      onClick={() => onOpenSessionTraces(sessionId)}
                    >
                      Traces
                      <OpenExecutionIcon
                        className="even-playground-header-trace-icon"
                        aria-hidden="true"
                      />
                    </Button>
                  )}
                </div>
              </header>
            )}
          <Conversation
            appearance="chat"
            headingLevel={2}
            messages={messages}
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
              />
            )}
          />
          <footer className="even-playground-footer">
            {welcome && welcomeContext && (
              <div className="even-playground-welcome-context">
                {welcomeContext}
              </div>
            )}
            <div
              className={`even-playground-activity${showActivity ? "" : " even-visually-hidden"}`}
            >
              <span role="status" aria-live="polite">
                {activityLabel(activity, status)}
              </span>
            </div>
            {(error || commandError) && (
              <Notice urgent>{error?.message ?? error ?? commandError}</Notice>
            )}
            {error && onResume && (
              <Button
                disabled={disabled || !!command}
                pending={command === "resume"}
                onClick={() => run("resume", onResume)}
              >
                Reconnect conversation
              </Button>
            )}
            <MessageComposer
              appearance="chat"
              actions={composerActions}
              allowAttachments
              onSend={onSend}
              onValidateAttachments={onValidateAttachments}
              turnActive={canCancel}
              onCancel={onCancel ? () => run("cancel", onCancel) : undefined}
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
      className="even-message-actions"
      role="group"
      aria-label="Reply actions"
    >
      {message.executionAction}
      {reply && (
        <CopyButton
          value={reply}
          label="Copy reply"
          tooltip="Copy reply"
          size="small"
          iconOnly
        />
      )}
    </div>
  );
}

function MessageParts({
  message,
  turn,
  onRespond,
  attachmentIndex,
  attachmentPanelId,
  onInspectAttachment,
}) {
  const parts = message.parts ?? [];
  const hasAttachments =
    message.role === "user" && parts.some((part) => part.type === "file");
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
      className="even-message-parts"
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
      {parts.map((part, index) => {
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
              <div className="even-message-text-bubble" key={key}>
                <UserText text={part.text} />
              </div>
            ) : (
              <UserText key={key} text={part.text} />
            );
          case "reasoning":
            return null;
          case "tool":
            return part.interaction ? (
              <InteractionRequest
                key={key}
                interaction={part.interaction}
                onRespond={onRespond}
              />
            ) : null;
          case "interaction":
            return (
              <InteractionRequest
                key={key}
                interaction={part}
                onRespond={onRespond}
              />
            );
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
        <p className="even-message-note">Sending…</p>
      )}
      {message.metadata?.status === "failed" && (
        <p className="even-message-note">
          This message failed. Check the connection before sending again.
        </p>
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
      className="even-work-summary"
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
            <Activity.Description className="even-visually-hidden">
              Failed
            </Activity.Description>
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
  return (
    <Activity.Item>
      <Activity.Trigger>
        <Activity.Line status={presentation.status}>
          <Activity.Icon>
            <Icon />
          </Activity.Icon>
          <Activity.Title>{part.label || part.name}</Activity.Title>
          {presentation.label && (
            <Activity.Description
              className={
                presentation.status === "error" ||
                presentation.status === "running"
                  ? "even-visually-hidden"
                  : undefined
              }
            >
              {presentation.label}
            </Activity.Description>
          )}
        </Activity.Line>
      </Activity.Trigger>
      <Activity.Panel>
        <PayloadViewer
          label={`${part.name} input`}
          value={part.inputText ?? part.input}
        />
        {part.output !== undefined &&
          (part.kind === "agent" &&
          typeof part.output === "string" &&
          part.output !== "" ? (
            <section
              className="even-payload"
              aria-label={`${part.name} output`}
            >
              <Markdown>{part.output}</Markdown>
              <CopyButton
                value={part.output}
                label={`Copy ${part.name} output`}
              />
            </section>
          ) : (
            <PayloadViewer label={`${part.name} output`} value={part.output} />
          ))}
        {part.error && (
          <PayloadViewer label={`${part.name} error`} value={part.error} />
        )}
      </Activity.Panel>
    </Activity.Item>
  );
});
