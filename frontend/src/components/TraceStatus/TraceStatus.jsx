import "../components.css";
import React from "react";
export function TraceStatus({
  errorCount,
  complete = false,
  mode = "outcome",
}) {
  const known =
    typeof errorCount === "number" &&
    Number.isFinite(errorCount) &&
    errorCount >= 0;
  const hasErrors = known && errorCount > 0;
  const status = hasErrors
    ? "Errors recorded"
    : mode === "errors"
      ? known
        ? "No recorded errors"
        : "Status unavailable"
      : complete
        ? "Completed without recorded errors"
        : "Completion unknown";
  return (
    <span
      className="eve-lens-trace-status"
      data-state={
        hasErrors
          ? "error"
          : mode !== "errors" && complete
            ? "complete"
            : "unknown"
      }
    >
      {status}
    </span>
  );
}
