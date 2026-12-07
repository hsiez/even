import React from "react";

export function formatDuration(milliseconds) {
  if (
    milliseconds == null ||
    !Number.isFinite(milliseconds) ||
    milliseconds < 0
  )
    return "Unknown duration";
  return milliseconds < 1000
    ? `${Math.round(milliseconds)} ms`
    : `${(milliseconds / 1000).toFixed(2)} s`;
}

export function Duration({ milliseconds }) {
  return <span>{formatDuration(milliseconds)}</span>;
}
