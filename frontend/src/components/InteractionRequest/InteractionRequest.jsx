import React, { useId, useRef, useState } from "react";
import { signInEnding } from "eve/react";
import { Button } from "../Button/Button";
import { TextField } from "../TextField/TextField";
import { ApprovalIcon, UnknownOperationIcon } from "../icons";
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
  className,
  ...props
}) {
  const titleId = useId();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const sending = useRef(false);
  const { request, status, answer } = interaction;
  const canAnswer =
    status === "open" && !answer && !!onRespond && request.kind !== "sign-in";
  const link = safeLink(request.signIn?.url ?? request.link?.url);
  const title = request.title ?? request.prompt;
  const Icon =
    request.kind === "question" ? UnknownOperationIcon : ApprovalIcon;
  const selected = request.options?.find(
    (option) => option.id === answer?.optionId,
  );
  async function respond(value) {
    if (!canAnswer || sending.current) return;
    sending.current = true;
    setPending(true);
    setError("");
    try {
      await onRespond([{ interactionId: interaction.interactionId, ...value }]);
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not submit the answer.",
      );
    } finally {
      sending.current = false;
      setPending(false);
    }
  }
  return (
    <section
      aria-labelledby={titleId}
      {...props}
      className={classes("even-interaction-request", className)}
      data-status={status}
    >
      <div className="even-interaction-request-heading">
        <Icon aria-hidden="true" />
        <div>
          <p className="even-interaction-request-label">
            {status === "settled"
              ? "Request closed"
              : answer
                ? "Response submitted"
                : request.kind === "sign-in"
                  ? "Connection needed"
                  : "Your response needed"}
          </p>
          <h3 id={titleId}>{title}</h3>
        </div>
      </div>
      {request.title && request.prompt !== request.title && (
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
        <div className="even-interaction-request-choices">
          {request.options.map((option, index) => (
            <div key={option.id} className="even-interaction-request-option">
              <Button
                size="compact"
                variant={option.style === "primary" ? "primary" : "secondary"}
                aria-describedby={
                  option.description ? `${titleId}-option-${index}` : undefined
                }
                disabled={pending}
                onClick={() => respond({ optionId: option.id })}
              >
                {option.label}
              </Button>
              {option.description && (
                <p
                  id={`${titleId}-option-${index}`}
                  className="even-interaction-request-note"
                >
                  {option.description}
                </p>
              )}
            </div>
          ))}
        </div>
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
            size="compact"
            pending={pending}
            disabled={!text.trim()}
          >
            Submit response
          </Button>
        </form>
      )}
      {answer && (
        <p className="even-interaction-request-note">
          {selected?.label ?? answer.text ?? answer.optionId}
        </p>
      )}
      {status === "settled" && (
        <p className="even-interaction-request-note">
          {request.kind === "sign-in"
            ? signInEnding(interaction.outcome ?? "withdrawn")
            : (interaction.outcome ?? "Settled")}
        </p>
      )}
      {status === "open" && answer && (
        <p className="even-interaction-request-note">
          Response submitted; waiting for the agent.
        </p>
      )}
      {pending && <p role="status">Submitting response…</p>}
      {error && canAnswer && (
        <p className="even-interaction-request-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
