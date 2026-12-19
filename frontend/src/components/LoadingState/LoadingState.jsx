import React from "react";
import { classes } from "../presentation";
import "../components.css";

export function LoadingState({ label, appearance = "inline", className }) {
  if (appearance === "inline")
    return (
      <span className={classes("eve-lens-loading-inline", className)} role="status">
        <span className="eve-lens-loading-wheel" aria-hidden="true" />
        {label}
      </span>
    );

  return (
    <div
      className={classes("eve-lens-loading-skeleton", className)}
      data-appearance={appearance}
    >
      {label && (
        <span className="eve-lens-visually-hidden" role="status">
          {label}
        </span>
      )}
      <div className="eve-lens-loading-shapes" aria-hidden="true">
        {Array.from(
          { length: appearance === "composer" ? 1 : 4 },
          (_, index) => (
            <div className="eve-lens-loading-row" key={index}>
              {Array.from(
                { length: appearance === "table" ? 4 : 1 },
                (_, column) => (
                  <span key={column} />
                ),
              )}
            </div>
          ),
        )}
      </div>
    </div>
  );
}
