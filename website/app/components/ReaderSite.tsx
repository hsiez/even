"use client";

import { Suspense, useState, type ReactNode } from "react";
import { DemoExperience } from "./DemoExperience";

export function ReaderSite({ intro }: { intro: ReactNode }) {
  const [theme, setTheme] = useState("light");

  function chooseTheme(nextTheme: string) {
    document.documentElement.dataset.evenTheme = nextTheme;
    setTheme(nextTheme);
  }

  return (
    <div className="reader-site">
      {intro}
      <section className="reader-demo-section" aria-label="Interactive demo with sample data">
        <Suspense fallback={null}>
          <DemoExperience theme={theme} onThemeChange={chooseTheme} />
        </Suspense>
      </section>
    </div>
  );
}
