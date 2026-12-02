import React from "react";

const shell = "M8 3h8l4 4v6l2 4v3h-6l-2 2h-4l-2-2H2v-3l2-4V7z";

export function LightThemeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path
        d={shell}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        fill="currentColor"
        d="M5 9h14v2l-4 3-3-2-3 2-4-3zm4 8 3-2 3 2v2H9z"
      />
    </svg>
  );
}

export function DarkThemeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path
        fillRule="evenodd"
        d={`${shell} M5 9v2l4 3 3-2 3 2 4-3V9zM9 17v2h6v-2l-3-2z`}
      />
    </svg>
  );
}
