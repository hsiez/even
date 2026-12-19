import React, { createContext, useContext } from "react";

export const OverlayTheme = createContext("");

export function OverlayPortal({ portal: Portal, children }) {
  const theme = useContext(OverlayTheme);
  return (
    <Portal
      className="eve-lens-overlay-portal"
      data-eve-lens-theme={theme || undefined}
    >
      {children}
    </Portal>
  );
}
