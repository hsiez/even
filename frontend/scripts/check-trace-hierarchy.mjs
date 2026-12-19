import assert from "node:assert/strict";
import Color from "colorjs.io";
import { resolveColor } from "../src/tokens/colors.js";

export async function checkTraceHierarchy(page, base, theme, axe) {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto(
    `${base}/iframe.html?id=workbench-tracetable--hierarchy-mockup&viewMode=story&globals=theme:${theme}`,
  );
  const table = page.getByRole("table", { name: "Recorded traces" });
  const rows = table.locator('tbody tr[data-row-kind="trace"]');
  await rows.last().waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.ok(
    await rows.evaluateAll((rows) =>
      rows.every((row) =>
        [...row.querySelectorAll("td, td *")].every(
          (node) => getComputedStyle(node).fontWeight === "300",
        ),
      ),
    ),
    "All quiet-row data, including operation actions, uses the 300-weight trial",
  );
  assert.ok(
    await table
      .locator("thead th")
      .evaluateAll((headers) =>
        headers.every((node) => getComputedStyle(node).fontWeight === "500"),
      ),
    "Column headers retain medium weight",
  );
  const values = async () =>
    rows.evaluateAll((rows) =>
      rows.map((row) =>
        [...row.cells].map((cell) =>
          cell.dataset.columnId === "startedAt"
            ? cell.querySelector("time")?.dateTime
            : cell.textContent.replace(/\s+/gu, " "),
        ),
      ),
    );
  const widths = () =>
    table
      .locator("thead th")
      .evaluateAll((cells) =>
        cells.map((cell) => cell.getBoundingClientRect().width),
      );
  const originalValues = await values();
  const originalWidths = await widths();
  const originalHeight = (await rows.first().boundingBox()).height;
  assert.ok(
    Math.abs(originalHeight - 32) <= 1,
    "Compact rows follow the 32px decision within collapsed-border rounding",
  );
  await page.getByRole("button", { name: "Compact rows", exact: true }).click();
  assert.ok((await rows.first().boundingBox()).height > originalHeight);
  await page.getByRole("button", { name: "Compact rows", exact: true }).click();
  const fonts = () =>
    rows.first().evaluate((row) => ({
      agent: getComputedStyle(row.querySelector('[data-column-id="agent"]'))
        .fontFamily,
      metric: getComputedStyle(
        row.querySelector('[data-column-id="inputTokens"]'),
      ).fontFamily,
    }));
  const mono = await fonts();
  assert.equal(mono.agent, mono.metric);
  await page
    .getByRole("button", { name: "Monospace data", exact: true })
    .click();
  const mixed = await fonts();
  assert.notEqual(mixed.agent, mixed.metric);
  await page
    .getByRole("button", { name: "Monospace data", exact: true })
    .click();
  const errorRow = rows.filter({
    has: page.getByRole("button", {
      name: "Fetch deployment logs",
      exact: true,
    }),
  });
  const background = () =>
    errorRow.evaluate((row) => getComputedStyle(row).backgroundColor);
  const colorMatches = (actual, decision) =>
    assert.ok(
      new Color(actual).deltaE(new Color(resolveColor(theme, decision)), "OK") <
        0.01,
      `The full error row uses ${decision}`,
    );
  const checkErrorText = async () => {
    const colors = await errorRow
      .locator("td, td *")
      .evaluateAll((nodes) =>
        nodes.map((node) => getComputedStyle(node).color),
      );
    for (const color of colors) colorMatches(color, "status.error.text");
  };
  colorMatches(await background(), "status.error.surface");
  await checkErrorText();
  assert.equal(
    await errorRow
      .locator(".eve-lens-trace-status")
      .evaluate((node) => getComputedStyle(node).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  await errorRow.hover();
  colorMatches(await background(), "status.error.hover-surface");
  await checkErrorText();
  const normalStatus = rows.first().locator(".eve-lens-trace-status");
  assert.equal(
    await normalStatus.evaluate(
      (node) => getComputedStyle(node).backgroundColor,
    ),
    "rgba(0, 0, 0, 0)",
    "Routine status has no filled container in the quiet appearance",
  );
  await page.getByRole("button", { name: "Current", exact: true }).click();
  assert.deepEqual(await values(), originalValues);
  assert.deepEqual(await widths(), originalWidths);
  assert.equal((await rows.first().boundingBox()).height, originalHeight);
  assert.notEqual(
    await normalStatus.evaluate(
      (node) => getComputedStyle(node).backgroundColor,
    ),
    "rgba(0, 0, 0, 0)",
  );
  await page
    .getByRole("button", {
      name: "Investigate deployment failure",
      exact: true,
    })
    .focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Quieter", exact: true }).click();
  assert.equal(await rows.first().getAttribute("data-selected"), "true");
  assert.deepEqual(await values(), originalValues);
  const selectedColors = await rows.first().evaluate((row) => {
    const foreground = getComputedStyle(row).color;
    return [
      row.querySelector('[data-column-id="session"]'),
      row.querySelector(".eve-lens-timestamp-context"),
      row.querySelector(".eve-lens-trace-status"),
    ].every((node) => getComputedStyle(node).color === foreground);
  });
  assert.ok(selectedColors, "Supporting text follows the selected foreground");
  await page.addScriptTag({ content: axe });
  const violations = await page.evaluate(async () =>
    (
      await window.axe.run(document.body, {
        rules: { region: { enabled: false } },
      })
    ).violations.map(({ id, nodes }) => ({
      id,
      elements: nodes.map(({ html }) => html),
    })),
  );
  assert.deepEqual(violations, []);
  await page.getByRole("button", { name: "Clear selection" }).click();
  assert.equal(await table.locator("tr[data-selected]").count(), 0);
  await errorRow
    .getByRole("button", { name: "Fetch deployment logs", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  colorMatches(await background(), "selection.background");
  await checkErrorText();
  const errorViolations = await page.evaluate(async () =>
    (
      await window.axe.run(document.body, {
        rules: { region: { enabled: false } },
      })
    ).violations.map(({ id }) => id),
  );
  assert.deepEqual(
    errorViolations,
    [],
    "Selected error rows retain readable status text",
  );
  await page.getByRole("button", { name: "Clear selection" }).click();
  await page.mouse.move(0, 0);
  await page.screenshot({
    path: `/tmp/eve-lens-trace-hierarchy-${theme}.png`,
    clip: await page.locator("#storybook-root").boundingBox(),
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page
      .getByRole("region", { name: "Recorded trace results" })
      .evaluate((node) => node.scrollWidth > node.clientWidth),
    "Narrow layouts preserve data in a horizontally scrollable table",
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    "The table does not widen the page",
  );
  console.log(
    `Verified ${theme} quiet hierarchy comparison, independent compact/monospace switches, full-row error/hover/selection states, preserved records, compact local timestamps, narrow overflow and accessibility.`,
  );
}
