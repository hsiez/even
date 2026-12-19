import React from "react";
import { Popover as BasePopover } from "@base-ui/react/popover";

import { OverlayPortal } from "../overlayTheme";
import { styledPart } from "../presentation";
import { useMotionInput } from "../motionInput";

const Popup = styledPart(BasePopover.Popup, "eve-lens-popup eve-lens-popover-popup");

function Content({ children, side = "bottom", align = "start", ...props }) {
  useMotionInput();
  return (
    <OverlayPortal portal={BasePopover.Portal}>
      <BasePopover.Positioner
        className="eve-lens-positioner"
        side={side}
        align={align}
      >
        <Popup {...props}>{children}</Popup>
      </BasePopover.Positioner>
    </OverlayPortal>
  );
}
export const Popover = Object.assign(
  function PopoverRoot(props) {
    return <BasePopover.Root {...props} />;
  },
  {
    Trigger: styledPart(BasePopover.Trigger, "eve-lens-button"),
    Content,
    Title: styledPart(BasePopover.Title, "eve-lens-popup-title"),
    Description: styledPart(BasePopover.Description, "eve-lens-help"),
    Close: styledPart(BasePopover.Close, "eve-lens-button"),
  },
);
