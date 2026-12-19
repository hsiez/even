import React from "react";
import { Dialog as BaseDialog } from "@base-ui/react/dialog";

import { OverlayPortal } from "../overlayTheme";
import { styledPart } from "../presentation";
import { useMotionInput } from "../motionInput";

const Popup = styledPart(BaseDialog.Popup, "eve-lens-popup eve-lens-dialog-popup");

function Content({ children, ...props }) {
  useMotionInput();
  return (
    <OverlayPortal portal={BaseDialog.Portal}>
      <BaseDialog.Backdrop className="eve-lens-dialog-backdrop" />
      <BaseDialog.Viewport className="eve-lens-dialog-viewport">
        <Popup {...props}>{children}</Popup>
      </BaseDialog.Viewport>
    </OverlayPortal>
  );
}
export const Dialog = Object.assign(
  function DialogRoot(props) {
    return <BaseDialog.Root {...props} />;
  },
  {
    Trigger: styledPart(BaseDialog.Trigger, "eve-lens-button"),
    Content,
    Title: styledPart(BaseDialog.Title, "eve-lens-popup-title"),
    Description: styledPart(BaseDialog.Description, "eve-lens-help"),
    Close: styledPart(BaseDialog.Close, "eve-lens-button"),
  },
);
