import React from "react";
import { Collapsible } from "@base-ui/react/collapsible";
import { ActivityDisclosureIcon } from "../icons";
import { classes, styledPart } from "../presentation";

function Line({ status, className, ...props }) {
  return (
    <span
      {...props}
      className={classes("eve-lens-activity-line", className)}
      data-status={status}
      aria-busy={props["aria-busy"] ?? (status === "running" || undefined)}
    />
  );
}

const StyledTitle = styledPart("span", "eve-lens-activity-title");

function Title({ children, ...props }) {
  return (
    <StyledTitle {...props}>
      {children}
      {(typeof children === "string" || typeof children === "number") && (
        <span
          className="eve-lens-activity-glow"
          data-text={String(children)}
          aria-hidden="true"
        />
      )}
    </StyledTitle>
  );
}

function Icon(props) {
  return (
    <span
      {...props}
      className={classes("eve-lens-activity-icon", props.className)}
      aria-hidden="true"
    />
  );
}

function Description({ children, className, ...props }) {
  return (
    <>
      {" "}
      <span
        {...props}
        className={classes("eve-lens-activity-description", className)}
      >
        {children}
      </span>
    </>
  );
}

function Trigger({ children, className, ...props }) {
  return (
    <Collapsible.Trigger
      data-disclosure-trigger=""
      {...props}
      className={classes("eve-lens-activity-trigger", className)}
    >
      {children}
      <ActivityDisclosureIcon
        className="eve-lens-activity-chevron"
        aria-hidden="true"
      />
    </Collapsible.Trigger>
  );
}

function Panel(props) {
  return (
    <Collapsible.Panel
      keepMounted
      {...props}
      className={classes("eve-lens-activity-panel", props.className)}
    />
  );
}

export const Activity = Object.assign(styledPart("div", "eve-lens-activity"), {
  Item: styledPart(Collapsible.Root, "eve-lens-activity-item"),
  Trigger,
  Panel,
  Line,
  Icon,
  Title,
  Description,
});
