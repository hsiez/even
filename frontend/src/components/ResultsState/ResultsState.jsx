import React from "react";
import { Button } from "../Button/Button";
import { Notice } from "../Notice/Notice";
import { LoadingState } from "../LoadingState/LoadingState";
export function ResultsState({
  state = "ready",
  error,
  onRetry,
  retainingResults,
  children,
}) {
  if (state === "loading")
    return (
      <div aria-busy="true">
        {retainingResults || children ? (
          <span className="even-visually-hidden" role="status">
            Loading results…
          </span>
        ) : (
          <LoadingState label="Loading results…" appearance="table" />
        )}
        {children}
      </div>
    );
  if (state === "error")
    return (
      <Notice
        urgent
        action={onRetry && <Button onClick={onRetry}>Retry</Button>}
      >
        {error || "Could not load results."}
      </Notice>
    );
  if (state === "empty") return <Notice>No recorded traces yet.</Notice>;
  if (state === "no-matches")
    return <Notice>No traces match these filters.</Notice>;
  return children;
}
