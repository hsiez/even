import test from "node:test";
import assert from "node:assert/strict";
import { ESLint } from "eslint";

test("website TypeScript enforces design decisions and reviews effects", async () => {
  const [result] = await new ESLint().lintText(
    `import { useEffect, type CSSProperties } from "react";
     export function View() {
       useEffect(() => {}, []);
       return <div style={{ padding: "12px" } as CSSProperties} />;
     }`,
    { filePath: "website/app/components/LintFixture.tsx" },
  );
  const rules = result.messages.map(({ ruleId }) => ruleId);
  assert.ok(rules.includes("even/decision-values"));
  assert.ok(rules.includes("even/reviewed-effects"));
});
