import React, { useEffect, useRef } from "react";
import { Notice } from "../Notice/Notice";
import { mountGrid } from "./traceGrid";

export function TraceEmptyState({ children, action, urgent = false }) {
  const canvas = useRef(null);
  const message = useRef(null);
  useEffect(() => mountGrid(canvas.current, message.current), []);
  return (
    <div className="eve-lens-trace-empty-state">
      <canvas ref={canvas} aria-hidden="true" />
      <Notice
        ref={message}
        variant="blocked"
        severity="neutral"
        urgent={urgent}
        action={action}
      >
        {children}
      </Notice>
    </div>
  );
}
