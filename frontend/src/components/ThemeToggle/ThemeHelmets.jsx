import React from "react";

const shell =
  "M12 2.4c-4.3 0-7.3 2.9-7.8 7.2l-.4 3.3-1.5 3.3c-.4.9-.3 1.8.4 2.5l2.5 2.5c1 1 2.2 1.2 3.6.6l1.8-.7a3.8 3.8 0 0 1 2.8 0l1.8.7c1.4.6 2.6.4 3.6-.6l2.5-2.5c.7-.7.8-1.6.4-2.5l-1.5-3.3-.4-3.3c-.5-4.3-3.5-7.2-7.8-7.2z";
const visor =
  "M5.4 10.4c4.4.7 8.8.7 13.2 0l.3 1.9-1.5 2.5c-.5.8-1.4 1-2.2.5l-2.5-1.5a1.4 1.4 0 0 0-1.4 0l-2.5 1.5c-.8.5-1.7.3-2.2-.5l-1.5-2.5z";
const jaw = "M6.4 16.9l1.6 2 3.3-1.5a1.7 1.7 0 0 1 1.4 0l3.3 1.5 1.6-2";
const jawCutout =
  "M6.1 16.6l.9-.7 1.5 1.9 2.7-1.3a1.8 1.8 0 0 1 1.6 0l2.7 1.3 1.5-1.9.9.7-1.7 2.3a.9.9 0 0 1-1.1.2l-2.7-1.3a.9.9 0 0 0-.8 0l-2.7 1.3a.9.9 0 0 1-1.1-.2z";

export function LightThemeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" {...props}>
      <path d={shell} stroke="currentColor" strokeWidth="1.6" />
      <path d={visor} fill="currentColor" />
      <path
        d={jaw}
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DarkThemeIcon(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d={`${shell} ${visor} ${jawCutout}`} fillRule="evenodd" />
    </svg>
  );
}
