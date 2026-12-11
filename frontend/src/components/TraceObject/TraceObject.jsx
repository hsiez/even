import React from "react";
import { describeSpan } from "../../traces/traceModel";
import { classes } from "../presentation";
import { getOperationIcon } from "./operationIcons";
import "../components.css";

export function TraceObject({
  span,
  category,
  categoryAppearance = "plain",
  className,
  ...props
}) {
  const description = describeSpan(span);
  const step = span.name === "agent.step";
  const showBadge = categoryAppearance === "label";
  const Icon = showBadge ? undefined : getOperationIcon(span, description);
  return (
    <span
      {...props}
      className={classes("even-trace-object", className)}
      data-category={step ? "Step" : (category ?? description.kind)}
      data-category-appearance={categoryAppearance}
    >
      {!step && (
        <span
          className={classes(
            "even-trace-object-category",
            !showBadge && "even-visually-hidden",
          )}
        >
          {category ?? description.kind}
        </span>
      )}{" "}
      <span className="even-trace-path-name">
        {Icon && <Icon aria-hidden="true" focusable="false" />}
        <span className="even-trace-path-name-text">{description.label}</span>
      </span>
    </span>
  );
}
