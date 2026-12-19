import React from "react";
import { Menu as BaseMenu } from "@base-ui/react/menu";

import { OverlayPortal } from "../overlayTheme";
import { styledPart } from "../presentation";
import { useMotionInput } from "../motionInput";

const Popup = styledPart(BaseMenu.Popup, "eve-lens-popup eve-lens-menu-popup");

function Content({ children, side = "bottom", align = "start", ...props }) {
  useMotionInput();
  return (
    <OverlayPortal portal={BaseMenu.Portal}>
      <BaseMenu.Positioner
        className="eve-lens-positioner"
        side={side}
        align={align}
      >
        <Popup {...props}>{children}</Popup>
      </BaseMenu.Positioner>
    </OverlayPortal>
  );
}
export const Menu = Object.assign(
  function MenuRoot(props) {
    return <BaseMenu.Root {...props} />;
  },
  {
    Trigger: styledPart(BaseMenu.Trigger, "eve-lens-button"),
    Content,
    Item: styledPart(BaseMenu.Item, "eve-lens-menu-item"),
    RadioGroup: BaseMenu.RadioGroup,
    RadioItem: styledPart(BaseMenu.RadioItem, "eve-lens-menu-item"),
    RadioItemIndicator: styledPart(
      BaseMenu.RadioItemIndicator,
      "eve-lens-menu-indicator",
    ),
    Group: BaseMenu.Group,
    GroupLabel: styledPart(BaseMenu.GroupLabel, "eve-lens-menu-label"),
    Separator: styledPart(BaseMenu.Separator, "eve-lens-separator"),
  },
);
