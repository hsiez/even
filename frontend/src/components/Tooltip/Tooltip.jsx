import React from "react";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";

import { classes, styledPart } from "../presentation";

const Popup = styledPart(BaseTooltip.Popup, "even-popup even-tooltip-popup");

function Trigger({ className, render, ...props }) {
  return (
    <BaseTooltip.Trigger
      {...props}
      className={render ? className : classes("even-button", className)}
      render={render}
    />
  );
}

function Content({ children, side = "top", align = "center", ...props }) {
  return (
    <BaseTooltip.Portal className="even-overlay-portal">
      <BaseTooltip.Positioner
        className="even-positioner even-tooltip-positioner"
        side={side}
        align={align}
      >
        <Popup {...props}>{children}</Popup>
        <BaseTooltip.Arrow className="even-tooltip-arrow" />
      </BaseTooltip.Positioner>
    </BaseTooltip.Portal>
  );
}
export const Tooltip = Object.assign(
  function TooltipRoot(props) {
    return <BaseTooltip.Root {...props} />;
  },
  {
    Provider: BaseTooltip.Provider,
    Trigger,
    Content,
  },
);
