import React from "react";
import { classes } from "./presentation";

const shell =
  "M12 2.4c-4.3 0-7.3 2.9-7.8 7.2l-.4 3.3-1.5 3.3c-.4.9-.3 1.8.4 2.5l2.5 2.5c1 1 2.2 1.2 3.6.6l1.8-.7a3.8 3.8 0 0 1 2.8 0l1.8.7c1.4.6 2.6.4 3.6-.6l2.5-2.5c.7-.7.8-1.6.4-2.5l-1.5-3.3-.4-3.3c-.5-4.3-3.5-7.2-7.8-7.2z";
const faceplate =
  "M4.4 9.8q7.6.55 15.2 0c-.2 1-1.3 1.85-1.35 2.65-.05.65 1.05 1.05.8 2.14-.23 1-.87 2.23-2.2 3.63-.28.31-.67.37-1.05.11l-2.7-1.79a1.8 1.8 0 0 0-2.2 0l-2.7 1.79c-.38.26-.77.2-1.05-.11-1.33-1.4-1.97-2.63-2.2-3.63-.25-1.09.85-1.49.8-2.14-.05-.8-1.15-1.65-1.35-2.65z M6.85 13.8c1.34-.18 2.75-1.6 4.13-2.13a2.6 2.6 0 0 1 2.04 0c1.38.53 2.79 1.95 4.13 2.13.47.12.62.59.41 1.15-.26.68-.79 1.41-1.36 1.98l-2.87-1.96a2.3 2.3 0 0 0-2.66 0L7.8 16.93c-.57-.57-1.1-1.3-1.36-1.98-.21-.56-.06-1.03.41-1.15z";
const grille =
  "M3.7 15.5l.85-.5M4.15 16.55l.85-.53M4.8 17.55l.8-.58M20.3 15.5l-.85-.5m.4 1.55-.85-.53m.15 1.53-.8-.58";

function ThemeHelmet({ tone, className, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      {...props}
      className={classes("eve-lens-theme-helmet", className)}
      data-tone={tone}
    >
      <path className="eve-lens-theme-helmet-shell" d={shell} strokeWidth="1.4" />
      <path
        className="eve-lens-theme-helmet-detail"
        d={faceplate}
        fillRule="evenodd"
      />
      <path
        className="eve-lens-theme-helmet-grille"
        d={grille}
        strokeWidth="0.82"
        strokeLinecap="round"
      />
      <circle
        className="eve-lens-theme-helmet-detail"
        cx="16.85"
        cy="20.1"
        r="0.9"
      />
    </svg>
  );
}

export function LightThemeIcon(props) {
  return <ThemeHelmet {...props} tone="light" />;
}

export function DarkThemeIcon(props) {
  return <ThemeHelmet {...props} tone="dark" />;
}
