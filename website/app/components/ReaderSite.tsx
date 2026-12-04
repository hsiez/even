"use client";

import { Suspense, useState, type ReactNode } from "react";
import { DemoExperience } from "./DemoExperience";

export function ReaderSite({ intro }: { intro: ReactNode }) {
  const [theme, setTheme] = useState("light");

  return (
    <div className="reader-site" data-even-theme={theme}>
      {intro}
      <section className="reader-demo-section" aria-label="Interactive demo with sample data">
        <Suspense fallback={null}>
          <DemoExperience theme={theme} onThemeChange={setTheme} />
        </Suspense>
      </section>
    </div>
  );
}
