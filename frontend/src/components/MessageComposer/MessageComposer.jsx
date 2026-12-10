import "../components.css";
import React from "react";
import { useState, useId, useRef, useCallback } from "react";
import { Button } from "../Button/Button";
import { IconButton } from "../IconButton/IconButton";
import { Tooltip } from "../Tooltip/Tooltip";
import { AttachmentShelf } from "./AttachmentShelf";
import {
  SendMessageIcon,
  InterruptTurnIcon,
  AttachFileIcon,
  CloseIcon,
} from "../icons";
export function MessageComposer({
  onSend,
  onValidateAttachments,
  onCancel,
  turnActive = false,
  cancelPending = false,
  disabled = false,
  pending = false,
  appearance = "default",
  tools,
  actions,
  allowAttachments = false,
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [files, setFiles] = useState([]);
  const busy = useRef(false);
  const nextFile = useRef(0);
  const fileInput = useRef(null);
  const attachButton = useRef(null);
  const lifetime = useRef(null);
  const attachForm = useCallback(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const id = useId();
  const attachments = allowAttachments && appearance === "chat" ? files : [];
  function interrupt(event) {
    event.preventDefault();
    onCancel?.();
  }
  const actionProps = {
    variant: "primary",
    type: turnActive ? "button" : "submit",
    pending: turnActive ? cancelPending : pending || sending,
    disabled:
      disabled ||
      (turnActive
        ? !onCancel
        : !onSend || (!draft.trim() && !attachments.length)),
    onClick: turnActive ? interrupt : undefined,
  };
  async function submit(event) {
    event.preventDefault();
    if (
      busy.current ||
      pending ||
      disabled ||
      turnActive ||
      !onSend ||
      (!draft.trim() && !attachments.length)
    )
      return;
    busy.current = true;
    setSending(true);
    setError("");
    const submitted = draft;
    const submittedFiles = attachments;
    const signal = lifetime.current.signal;
    try {
      const parts = submitted.trim() ? [{ type: "text", text: submitted }] : [];
      if (submittedFiles.length) {
        await onValidateAttachments?.(
          {
            files: submittedFiles.map(({ file }) => ({
              filename: file.name,
              mediaType: file.type || "application/octet-stream",
              size: file.size,
            })),
            textParts: parts.length,
          },
          { signal },
        );
        signal.throwIfAborted();
        for (const { file } of submittedFiles) {
          const data = await file.arrayBuffer();
          signal.throwIfAborted();
          parts.push({
            type: "file",
            filename: file.name,
            mediaType: file.type || "application/octet-stream",
            data,
          });
        }
      }
      const message = submittedFiles.length ? parts : submitted;
      await onSend(message);
      setDraft((current) => (current === submitted ? "" : current));
      setFiles((current) =>
        current.filter(
          (entry) => !submittedFiles.some((sent) => sent.id === entry.id),
        ),
      );
    } catch (error) {
      if (!signal.aborted)
        setError(
          error instanceof Error ? error.message : "Could not send message.",
        );
    } finally {
      busy.current = false;
      if (!signal.aborted) setSending(false);
    }
  }
  return (
    <form
      ref={attachForm}
      className="even-composer"
      data-appearance={appearance}
      aria-label="Message composer"
      onSubmit={submit}
    >
      <label
        className={appearance === "chat" ? "even-visually-hidden" : undefined}
        htmlFor={id}
      >
        Message
      </label>
      {allowAttachments && appearance === "chat" && (
        <>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            aria-label="Choose attachments"
            disabled={disabled || pending || sending || !onSend}
            onChange={(event) => {
              const selected = Array.from(
                event.currentTarget.files ?? [],
                (file) => ({ id: nextFile.current++, file }),
              );
              setFiles((current) => [...current, ...selected]);
              event.currentTarget.value = "";
            }}
          />
          {files.length > 0 && (
            <AttachmentShelf count={files.length}>
              {(tooltipsPaused) =>
                files.map(({ id: fileId, file }) => (
                  <li key={fileId}>
                    <div className="even-composer-attachment-content">
                      <Tooltip disabled={tooltipsPaused}>
                        <Tooltip.Trigger
                          render={<span className="even-composer-filename" />}
                        >
                          {file.name}
                        </Tooltip.Trigger>
                        <Tooltip.Content>{file.name}</Tooltip.Content>
                      </Tooltip>
                      <IconButton
                        label={`Remove ${file.name}`}
                        variant="ghost"
                        disabled={disabled || pending || sending}
                        onClick={() => {
                          setFiles((current) =>
                            current.filter((entry) => entry.id !== fileId),
                          );
                          attachButton.current?.focus();
                        }}
                      >
                        <CloseIcon />
                      </IconButton>
                    </div>
                  </li>
                ))
              }
            </AttachmentShelf>
          )}
        </>
      )}
      <textarea
        className="even-input"
        id={id}
        rows={appearance === "chat" ? 1 : undefined}
        placeholder={
          appearance === "chat"
            ? "Ask a question or give your agent a task…"
            : undefined
        }
        value={draft}
        disabled={disabled || !onSend}
        aria-describedby={`${id}-help`}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (
            appearance === "chat" &&
            !turnActive &&
            event.key === "Enter" &&
            !event.shiftKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            !event.nativeEvent.isComposing &&
            event.nativeEvent.keyCode !== 229
          ) {
            event.preventDefault();
            event.currentTarget.form.requestSubmit();
          }
        }}
      />
      <p
        id={`${id}-help`}
        className={appearance === "chat" ? "even-visually-hidden" : undefined}
      >
        {turnActive
          ? "Agent turn active. Use Stop to interrupt. Your draft is kept."
          : appearance === "chat"
            ? "Enter to send. Shift+Enter for a new line."
            : "Enter adds a line. Use Send message to submit."}
      </p>
      {appearance === "chat" ? (
        <div
          className="even-composer-controls"
          role="group"
          aria-label="Message controls"
        >
          <div className="even-composer-tools">
            {allowAttachments && (
              <IconButton
                ref={attachButton}
                label="Attach files"
                variant="ghost"
                disabled={disabled || pending || sending || !onSend}
                onClick={() => fileInput.current?.click()}
              >
                <AttachFileIcon />
              </IconButton>
            )}
            {tools}
          </div>
          <div className="even-composer-actions">
            {actions}
            <IconButton
              {...actionProps}
              className="even-composer-action"
              label={turnActive ? "Stop" : "Send message"}
            >
              {turnActive ? (
                <InterruptTurnIcon fill="currentColor" />
              ) : (
                <SendMessageIcon />
              )}
            </IconButton>
          </div>
        </div>
      ) : (
        <Button {...actionProps}>{turnActive ? "Stop" : "Send message"}</Button>
      )}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
