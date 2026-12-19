import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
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
  assert.ok(rules.includes("eve-lens/decision-values"));
  assert.ok(rules.includes("eve-lens/reviewed-effects"));
});

test("standalone website lint finds the same reviewed effect sites", async () => {
  const cwd = fileURLToPath(new URL("../website/", import.meta.url));
  const [result] = await new ESLint({ cwd }).lintFiles([
    "app/components/LocalMachineDiagram.tsx",
  ]);
  assert.equal(result.errorCount, 0, JSON.stringify(result.messages));
});
