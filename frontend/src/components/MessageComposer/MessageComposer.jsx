import "../components.css";
import { actionError } from "../actionError";
import { Notice } from "../Notice/Notice";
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
  cancelError,
  disabled = false,
  pending = false,
  failedMessage,
  deliveryIds,
  responseError,
  connectionError,
  connectionAction,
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
  const attachments = allowAttachments ? files : [];
  const [handledFailure, setHandledFailure] = useState();
  const [pendingUpload, setPendingUpload] = useState(null);
  const [uploads, setUploads] = useState(() => new Map());
  if (deliveryIds) {
    const added = pendingUpload
      ? deliveryIds.filter((id) => !pendingUpload.before.includes(id))
      : [];
    if (
      added.length ||
      [...uploads.keys()].some((id) => !deliveryIds.includes(id))
    ) {
      const remaining = new Map(
        [...uploads].filter(([id]) => deliveryIds.includes(id)),
      );
      if (added.length) {
        if (added.length === 1) remaining.set(added[0], pendingUpload.draft);
        setPendingUpload(null);
      }
      setUploads(remaining);
    }
  }
  const [unsent, setUnsent] = useState(null);
  if (failedMessage && failedMessage.id !== handledFailure && !sending) {
    setHandledFailure(failedMessage.id);
    const text =
      (failedMessage.parts ?? [])
        .filter((part) => part.type === "text")
        .map((part) => part.text)
        .join("\n") ||
      failedMessage.content ||
      "";
    const upload = uploads.get(failedMessage.id);
    if (upload) {
      setUploads((current) => {
        const remaining = new Map(current);
        remaining.delete(failedMessage.id);
        return remaining;
      });
    }
    const missingFile = !upload && /(?:^|\n)\[file(?:: .*?)?\]$/.test(text);
    const original = upload ?? {
      text: missingFile
        ? text.replace(/(?:^|\n)\[file(?:: .*?)?\](?=\n|$)/g, "")
        : text,
      files: [],
    };
    if (!draft && !files.length) {
      setDraft(original.text);
      setFiles(original.files);
    } else if (!error && (draft !== original.text || original.files.length)) {
      setUnsent(original);
    }
    if (!error)
      setError(
        missingFile
          ? "Message not sent. Reattach the files and retry."
          : "Message not sent. Check your connection and retry.",
      );
  }
  function interrupt(event) {
    event.preventDefault();
    onCancel?.();
  }
  const feedback = connectionError || cancelError || responseError || error;
  const actionProps = {
    "aria-describedby": feedback ? `${id}-error` : undefined,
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
    let readingFile = false;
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
          readingFile = true;
          const data = await file.arrayBuffer();
          readingFile = false;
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
      const upload = submittedFiles.length
        ? { text: submitted, files: submittedFiles }
        : null;
      if (upload && deliveryIds)
        setPendingUpload({ before: deliveryIds, draft: upload });
      const delivery = await onSend(message);
      if (signal.aborted) return;
      if (upload && !deliveryIds && delivery?.deliveryId) {
        setUploads((current) =>
          new Map(current).set(delivery.deliveryId, upload),
        );
      }
      setDraft((current) => (current === submitted ? "" : current));
      setFiles((current) =>
        current.filter(
          (entry) => !submittedFiles.some((sent) => sent.id === entry.id),
        ),
      );
    } catch (error) {
      if (signal.aborted) return;
      if (readingFile) setError("The file could not be read. Attach it again.");
      else if (submittedFiles.length && error?.status === 413)
        setError("Upload too large. Choose a smaller file.");
      else if (submittedFiles.length && error?.status === 415)
        setError("File type unsupported. Remove or replace the file.");
      else setError(actionError(error, "Message not sent. Try again."));
    } finally {
      busy.current = false;
      if (!signal.aborted) {
        setPendingUpload(null);
        setSending(false);
      }
    }
  }
  return (
    <div className="eve-lens-compose-area">
      <div className="eve-lens-feedback-slot">
        {feedback && (
          <Notice
            id={`${id}-error`}
            variant="inline"
            urgent
            action={connectionError && connectionAction}
          >
            {feedback}
          </Notice>
        )}
        {unsent && (
          <Button
            size="compact"
            disabled={disabled || pending || sending}
            onClick={() => {
              setDraft((current) =>
                [unsent.text, current].filter(Boolean).join("\n"),
              );
              setFiles((current) => [...unsent.files, ...current]);
              setUnsent(null);
            }}
          >
            Insert unsent message
          </Button>
        )}
      </div>
      <form
        ref={attachForm}
        className="eve-lens-composer"
        aria-label="Message composer"
        onSubmit={submit}
      >
        <label className="eve-lens-visually-hidden" htmlFor={id}>
          Message
        </label>
        {allowAttachments && (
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
                      <div className="eve-lens-composer-attachment-content">
                        <Tooltip disabled={tooltipsPaused}>
                          <Tooltip.Trigger
                            render={<span className="eve-lens-composer-filename" />}
                          >
                            {file.name}
                          </Tooltip.Trigger>
                          <Tooltip.Content>{file.name}</Tooltip.Content>
                        </Tooltip>
                        <IconButton
                          label={`Remove ${file.name}`}
                          tooltip="Remove attachment"
                          tooltipDisabled={tooltipsPaused}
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
          className="eve-lens-input"
          id={id}
          rows={1}
          placeholder="Ask a question or give your agent a task…"
          value={draft}
          disabled={disabled || !onSend}
          aria-describedby={
            feedback && !turnActive ? `${id}-help ${id}-error` : `${id}-help`
          }
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (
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
        <p id={`${id}-help`} className="eve-lens-visually-hidden">
          {turnActive
            ? "Agent turn active. Use Stop to interrupt. Your draft is kept."
            : "Enter to send. Shift+Enter for a new line."}
        </p>

        <div
          className="eve-lens-composer-controls"
          role="group"
          aria-label="Message controls"
        >
          <div className="eve-lens-composer-tools">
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
          <div className="eve-lens-composer-actions">
            {actions}
            <IconButton
              {...actionProps}
              className="eve-lens-composer-action"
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
      </form>
    </div>
  );
}
