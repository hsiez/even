import assert from "node:assert/strict";

export async function checkPaneResizing(page, base, theme, axe) {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(
    `${base}/iframe.html?id=pages-homepage--trace-drawer&viewMode=story&globals=theme:${theme}`,
  );
  const drawer = page.getByRole("complementary", { name: "Trace inspector" });
  const outer = page.getByRole("separator", { name: "Resize trace drawer" });
  const inner = page.getByRole("separator", { name: "Resize trace outline" });
  const path = page.locator(
    ".eve-lens-home-trace-drawer-viewer .eve-lens-trace-viewer-path",
  );
  const raw = drawer.getByRole("region", { name: "raw span JSON content" });
  const table = page.getByRole("region", { name: "Recorded trace results" });
  await outer.waitFor();
  await drawer.evaluate(async (node) =>
    Promise.all(node.getAnimations().map((motion) => motion.finished)),
  );
  const columnPositions = () =>
    page
      .locator(".eve-lens-trace-table th")
      .evaluateAll((nodes) =>
        nodes.map((node) => node.getBoundingClientRect().x),
      );
  const columns = await columnPositions();
  const left = await table.evaluate((node) => node.scrollLeft);
  async function drag(handle, delta, cancel = false) {
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + delta, y, { steps: 8 });
    assert.equal(
      await handle.evaluate((node) => getComputedStyle(node).outlineStyle),
      "none",
      "Pane resizing does not outline the full hit target",
    );
    if (cancel) await page.keyboard.press("Escape");
    await page.mouse.up();
  }
  const initialDrawer = await drawer.boundingBox();
  await drag(outer, -120);
  const wideDrawer = await drawer.boundingBox();
  assert.ok(Math.abs(wideDrawer.width - initialDrawer.width - 120) < 1);
  assert.deepEqual(await columnPositions(), columns);
  assert.equal(await table.evaluate((node) => node.scrollLeft), left);
  const initialPath = await path.boundingBox();
  await drag(inner, 60);
  assert.ok(
    Math.abs((await path.boundingBox()).width - initialPath.width - 60) < 1,
  );
  assert.equal(JSON.parse(await raw.textContent()).spanId, "logs");
  await inner.focus();
  await page.keyboard.press("Home");
  const minimum = Number(await inner.getAttribute("aria-valuemin"));
  assert.ok(Math.abs((await path.boundingBox()).width - minimum) < 1);
  await page.keyboard.press("Shift+ArrowRight");
  const savedPath = (await path.boundingBox()).width;
  assert.ok(Math.abs(savedPath - minimum - 32) < 1);
  await drag(inner, 80, true);
  assert.ok(Math.abs((await path.boundingBox()).width - savedPath) < 1);
  await drag(outer, 100, true);
  assert.ok(
    Math.abs((await drawer.boundingBox()).width - wideDrawer.width) < 1,
  );
  await page.getByRole("button", { name: "Close trace inspector" }).click();
  await page
    .getByRole("button", {
      name: "Investigate deployment failure",
      exact: true,
    })
    .click();
  assert.ok(
    Math.abs((await drawer.boundingBox()).width - wideDrawer.width) < 1,
  );
  assert.ok(Math.abs((await path.boundingBox()).width - savedPath) < 1);
  await page.getByRole("treeitem", { name: /^Subagent Research\b/ }).click();
  const handleBox = await inner.boundingBox();
  await page.mouse.move(
    handleBox.x + handleBox.width / 2,
    handleBox.y + handleBox.height / 2,
  );
  await page.mouse.down();
  assert.equal(
    await page
      .locator(".eve-lens-trace-scope-snapshot")
      .evaluate((node) => node.childElementCount),
    0,
  );
  await page.mouse.up();
  assert.ok(Math.abs((await path.boundingBox()).width - savedPath) < 1);
  await page.getByRole("button", { name: "Open in tab", exact: true }).click();
  await page.getByRole("tab", { name: "Traces", exact: true }).click();
  assert.ok(
    Math.abs((await drawer.boundingBox()).width - wideDrawer.width) < 1,
  );
  assert.ok(Math.abs((await path.boundingBox()).width - savedPath) < 1);
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 1000, height: 800 },
    { width: 390, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    const frame = await drawer.boundingBox();
    assert.ok(frame.x >= 0 && frame.x + frame.width <= viewport.width + 1);
    const json = await raw.boundingBox();
    assert.ok(json.width > 0 && json.height > 0);
    if (viewport.width === 390) {
      await inner.waitFor({ state: "hidden" });
      assert.equal(await outer.isVisible(), false);
      assert.equal(await inner.isVisible(), false);
    }
    await page.addScriptTag({ content: axe });
    assert.deepEqual(
      await page.evaluate(async () =>
        (
          await window.axe.run(document.body, {
            rules: { region: { enabled: false } },
          })
        ).violations.map((violation) => violation.id),
      ),
      [],
    );
  }
  await page.setViewportSize({ width: 1600, height: 1000 });
  assert.ok(
    Math.abs((await drawer.boundingBox()).width - wideDrawer.width) < 1,
  );
  await outer.focus();
  await page.keyboard.press("End");
  assert.ok(
    Math.abs(
      (await drawer.boundingBox()).width -
        Number(await outer.getAttribute("aria-valuemax")),
    ) < 1,
  );
  await outer.focus();
  await page.keyboard.press("Home");
  await inner.waitFor({ state: "hidden" });
  assert.equal(await inner.isVisible(), false);
  await outer.focus();
  await page.keyboard.press("End");
  await inner.waitFor();
  assert.ok(Math.abs((await path.boundingBox()).width - savedPath) < 1);
  console.log(
    `Verified ${theme} outer/inner pane dragging, stable table geometry, keyboard limits, Escape rollback, retained widths, navigation interruption and responsive accessible layouts.`,
  );
}
