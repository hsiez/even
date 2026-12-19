import "../components.css";
import React from "react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../Button/Button";
import { IconButton } from "../IconButton/IconButton";
import { Tooltip } from "../Tooltip/Tooltip";
import {
  ClipboardIcon,
  ClipboardSuccessIcon,
  ClipboardErrorIcon,
} from "../icons";

const COPY_CONFIRMATION_MS = 1000;

export function CopyButton({
  value,
  label = "Copy",
  iconOnly = false,
  withIcon = false,
  feedback = "inline",
  ...props
}) {
  const fresh = () => ({
    value,
    status: "",
    pending: false,
    hintOpen: false,
    token: {},
  });
  const [request, setRequest] = useState(fresh);
  const statusId = React.useId();
  const busy = useRef(null);
  if (request.value !== value) setRequest(fresh());
  const { status, pending, hintOpen, token } = request;
  const tooltipFeedback = feedback === "tooltip";
  const confirmed = status === "Copied." && !pending;
  const confirmationOpen = tooltipFeedback && confirmed;
  const tooltipOpen = hintOpen || confirmationOpen;
  useEffect(() => {
    if (!confirmed) return;
    const timeout = setTimeout(() => {
      setRequest((current) =>
        current === request ? { ...current, status: "" } : current,
      );
    }, COPY_CONFIRMATION_MS);
    return () => clearTimeout(timeout);
  }, [confirmed, request]);

  function update(next) {
    setRequest((current) =>
      current.token === token ? { ...current, ...next } : current,
    );
  }
  async function copy() {
    if (busy.current === token) return;
    busy.current = token;
    update({ pending: true });
    try {
      await navigator.clipboard.writeText(value);
      update({ status: "Copied.", hintOpen: false });
    } catch {
      update({ status: "Copy failed. Try again.", hintOpen: false });
    } finally {
      if (busy.current === token) busy.current = null;
      update({ pending: false });
    }
  }
  const Control = iconOnly ? IconButton : Button;
  const showIcon = iconOnly || withIcon;
  const failed = status.startsWith("Copy failed");
  const Icon = failed
    ? ClipboardErrorIcon
    : status
      ? ClipboardSuccessIcon
      : ClipboardIcon;
  const control = (
    <Control
      variant="ghost"
      size="compact"
      {...props}
      aria-describedby={
        [props["aria-describedby"], failed && statusId]
          .filter(Boolean)
          .join(" ") || undefined
      }
      {...(iconOnly ? { label } : {})}
      tooltip={tooltipFeedback ? false : props.tooltip}
      pending={pending}
      onClick={copy}
    >
      {showIcon && (
        <Icon className="eve-lens-copy-icon" aria-hidden="true" focusable="false" />
      )}
      {!iconOnly && label}
    </Control>
  );
  return (
    <>
      {tooltipFeedback ? (
        <Tooltip
          open={tooltipOpen}
          onOpenChange={(open, { reason }) => {
            if (!confirmationOpen) update({ hintOpen: open });
            else if (reason === "escape-key") update({ status: "" });
          }}
        >
          <Tooltip.Trigger render={control} closeOnClick={false} />
          <Tooltip.Content side="top">
            {confirmationOpen ? "Copied" : hintOpen ? "Copy" : null}
          </Tooltip.Content>
        </Tooltip>
      ) : (
        control
      )}
      <span
        id={statusId}
        role="status"
        className={
          failed
            ? "eve-lens-copy-error"
            : showIcon || tooltipFeedback
              ? "eve-lens-visually-hidden"
              : undefined
        }
      >
        {status}
      </span>
    </>
  );
}
