import React from "react";
import { Button } from "../Button/Button";
import { TraceEmptyState } from "../TraceEmptyState/TraceEmptyState";
import { Notice } from "../Notice/Notice";
import { LoadingState } from "../LoadingState/LoadingState";
export function ResultsState({
  state = "ready",
  error,
  onRetry,
  onOpenChat,
  retainingResults,
  children,
}) {
  if (state === "loading")
    return (
      <div aria-busy="true">
        {retainingResults || children ? (
          <span className="eve-lens-visually-hidden" role="status">
            Loading results…
          </span>
        ) : (
          <LoadingState label="Loading results…" appearance="table" />
        )}
        {children}
      </div>
    );
  if (state === "error") {
    const Feedback = retainingResults ? Notice.Banner : Notice;
    return (
      <Feedback
        key={error}
        urgent={!retainingResults}
        variant={retainingResults ? "warning" : "blocked"}
        action={onRetry && <Button onClick={onRetry}>Retry</Button>}
      >
        {error || "Could not load results."}
        {retainingResults && " Showing previously loaded traces."}
      </Feedback>
    );
  }
  if (state === "empty")
    return (
      <TraceEmptyState
        action={onOpenChat && <Button onClick={onOpenChat}>Open chat</Button>}
      >
        No traces yet.
      </TraceEmptyState>
    );
  if (state === "no-matches")
    return <p role="status">No traces match these filters.</p>;
  return children;
}
