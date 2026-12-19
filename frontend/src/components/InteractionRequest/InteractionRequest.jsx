import { actionError } from "../actionError";
import { Notice } from "../Notice/Notice";
import React, { useId, useRef, useState } from "react";
import { signInEnding } from "eve/react";
import { Button } from "../Button/Button";
import { TextField } from "../TextField/TextField";
import { RequestCard } from "../RequestCard/RequestCard";
import { ApprovalIcon, SignInIcon, UnknownOperationIcon } from "../icons";
import { classes } from "../presentation";

function safeLink(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function InteractionRequest({
  interaction,
  onRespond,
  onResponseError,
  className,
  ...props
}) {
  const optionId = useId();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const errorId = useId();
  const sending = useRef(false);
  const { request, status, answer } = interaction;
  const canAnswer =
    status === "open" && !answer && !!onRespond && request.kind !== "sign-in";
  const link = safeLink(request.signIn?.url ?? request.link?.url);
  const title = request.title ?? request.prompt;
  const signIn = request.kind === "sign-in";
  const closedSignIn = signIn && status === "settled";
  const Icon = signIn
    ? SignInIcon
    : request.kind === "question"
      ? UnknownOperationIcon
      : ApprovalIcon;
  const selected = request.options?.find(
    (option) => option.id === answer?.optionId,
  );
  async function respond(value) {
    if (!canAnswer || sending.current) return;
    sending.current = true;
    setPending(true);
    setError(null);
    onResponseError?.(null);
    try {
      await onRespond([{ interactionId: interaction.interactionId, ...value }]);
    } catch (failure) {
      const message = actionError(failure, "Response not sent. Try again.");
      if (onResponseError) onResponseError(message);
      else setError({ optionId: value.optionId, message });
    } finally {
      sending.current = false;
      setPending(false);
    }
  }
  const feedback = error && (
    <Notice variant="inline" id={errorId} urgent>
      {error.message}
    </Notice>
  );
  const textError = error && error.optionId === undefined;
  return (
    <RequestCard
      {...props}
      className={classes("eve-lens-interaction-request", className)}
      data-status={status}
      icon={Icon}
      title={title}
      status={
        closedSignIn
          ? `Sign-in ${signInEnding(interaction.outcome ?? "withdrawn")}`
          : status === "settled"
            ? "Request closed"
            : answer
              ? "Response submitted"
              : signIn
                ? "Connection needed"
                : canAnswer
                  ? "Your response needed"
                  : "Response paused"
      }
      tone={
        closedSignIn && interaction.outcome === "failed"
          ? "error"
          : closedSignIn && interaction.outcome === "expired"
            ? "warning"
            : "neutral"
      }
    >
      {!closedSignIn && request.title && request.prompt !== request.title && (
        <p>{request.prompt}</p>
      )}
      {status === "open" && request.signIn?.instructions && (
        <p>{request.signIn.instructions}</p>
      )}
      {status === "open" && request.signIn?.userCode && (
        <p>
          Code: <code>{request.signIn.userCode}</code>
        </p>
      )}
      {status === "open" && link && (
        <a href={link} target="_blank" rel="noreferrer">
          {request.link?.label ??
            `Connect ${request.signIn?.name ?? "account"}`}
        </a>
      )}
      {canAnswer && request.options?.length > 0 && (
        <div className="eve-lens-interaction-request-choices">
          {request.options.map((option, index) => (
            <div key={option.id} className="eve-lens-interaction-request-option">
              <Button
                size="compact"
                variant={option.style === "primary" ? "primary" : "secondary"}
                aria-describedby={
                  [
                    option.description && `${optionId}-option-${index}`,
                    error?.optionId === option.id && errorId,
                  ]
                    .filter(Boolean)
                    .join(" ") || undefined
                }
                disabled={pending}
                onClick={() => respond({ optionId: option.id })}
              >
                {option.label}
              </Button>
              {option.description && (
                <p
                  id={`${optionId}-option-${index}`}
                  className="eve-lens-interaction-request-note"
                >
                  {option.description}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
      {!onResponseError && canAnswer && request.options?.length > 0 && (
        <div className="eve-lens-feedback-slot">{!textError && feedback}</div>
      )}
      {canAnswer && (request.allowFreeform || request.display === "text") && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (text.trim()) respond({ text });
          }}
        >
          <TextField
            label="Your response"
            value={text}
            disabled={pending}
            onChange={(event) => setText(event.target.value)}
          />
          <Button
            type="submit"
            aria-describedby={textError ? errorId : undefined}
            size="compact"
            pending={pending}
            disabled={!text.trim()}
          >
            Submit response
          </Button>
          {!onResponseError && (
            <div className="eve-lens-feedback-slot">{textError && feedback}</div>
          )}
        </form>
      )}
      {answer && (
        <p className="eve-lens-interaction-request-note">
          {selected?.label ?? answer.text ?? answer.optionId}
        </p>
      )}
      {status === "settled" && !signIn && interaction.outcome && (
        <p className="eve-lens-interaction-request-note">{interaction.outcome}</p>
      )}
      {status === "open" && answer && (
        <p className="eve-lens-interaction-request-note">Waiting for the agent.</p>
      )}
      {pending && <p role="status">Submitting response…</p>}
    </RequestCard>
  );
}
