"use client";

import { Suspense, useState, type ReactNode } from "react";
import { OverlayTheme } from "../../../frontend/src/components/overlayTheme";
import { DemoExperience } from "./DemoExperience";

export function EveLensSite({
  intro,
  children,
}: {
  intro: ReactNode;
  children: ReactNode;
}) {
  const [theme, setTheme] = useState("dark");

  return (
    <div className="eve-lens-site">
      {intro}
      <section
        className="eve-lens-demo-section"
        aria-labelledby="eve-lens-demo-heading"
        data-eve-lens-theme={theme}
      >
        <h2 id="eve-lens-demo-heading" className="eve-lens-visually-hidden">
          Interactive demo with sample data
        </h2>
        <OverlayTheme value={theme}>
          <Suspense fallback={null}>
            <DemoExperience theme={theme} onThemeChange={setTheme} />
          </Suspense>
        </OverlayTheme>
      </section>
      {children}
    </div>
  );
}
