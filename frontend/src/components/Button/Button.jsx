import React from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { classes } from "../presentation";
import { Tooltip } from "../Tooltip/Tooltip";

export function Button({
  pending = false,
  disabled = false,
  variant = "secondary",
  size = "default",
  tooltip = undefined,
  tooltipDisabled = false,
  className = "",
  ...props
}) {
  const button = (
    <BaseButton
      type="button"
      {...props}
      className={classes("eve-lens-button", className)}
      data-variant={variant}
      data-size={size}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
    />
  );
  return tooltip ? (
    <Tooltip disabled={tooltipDisabled || disabled || pending}>
      <Tooltip.Trigger render={button} />
      <Tooltip.Content>{tooltip}</Tooltip.Content>
    </Tooltip>
  ) : (
    button
  );
}
