import React from "react";
import { Button } from "../Button/Button";
import { classes } from "../presentation";
export function IconButton({
  label,
  tooltip = label,
  children,
  className,
  ...props
}) {
  return (
    <Button
      {...props}
      className={classes("eve-lens-icon-button", className)}
      aria-label={label}
      tooltip={tooltip}
    >
      <span aria-hidden="true">{children}</span>
    </Button>
  );
}
