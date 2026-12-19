import { classes } from "../presentation";
import React from "react";
export function WorkbenchLayout({ inspector, children, ...props }) {
  return (
    <div {...props} className={classes("eve-lens-workbench", props.className)}>
      <main aria-label="Trace workbench">{children}</main>
      {inspector}
    </div>
  );
}
