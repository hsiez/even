import assert from "node:assert/strict";

export async function checkTracePage(page, base, theme, axe) {
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto(
    `${base}/iframe.html?id=pages-homepage--full-trace-walkthrough&viewMode=story&globals=theme:${theme}`,
  );
  const columns = page.locator(".eve-lens-trace-table thead th");
  await columns.last().waitFor();
  const closedResults = await page.locator(".eve-lens-home-results").boundingBox();
  const closedRows = await page
    .getByRole("region", { name: "Recorded trace results" })
    .boundingBox();
  assert.ok(Math.abs(closedRows.x - closedResults.x) <= 1);
  assert.ok(Math.abs(closedRows.width - closedResults.width) <= 1);
  const before = await columns.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, width } = node.getBoundingClientRect();
      return { x, width };
    }),
  );
  await page
    .getByRole("button", {
      name: "Investigate deployment failure",
      exact: true,
    })
    .click();
  const after = await columns.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, width } = node.getBoundingClientRect();
      return { x, width };
    }),
  );
  for (const [index, column] of before.entries()) {
    assert.ok(Math.abs(after[index].x - column.x) <= 1);
    assert.ok(Math.abs(after[index].width - column.width) <= 1);
  }
  await page.getByRole("button", { name: "Close trace inspector" }).click();
  await page.setViewportSize({ width: 1280, height: 900 });
  const status = page
    .locator('.eve-lens-trace-status[data-state="unknown"]')
    .first();
  const statusOverflow = await status.evaluate((node) => {
    const badge = node.getBoundingClientRect();
    const cell = node.closest("td");
    const bounds = cell.getBoundingClientRect();
    const style = getComputedStyle(cell);
    return {
      truncated: node.scrollWidth > node.clientWidth,
      ellipsis: getComputedStyle(node).textOverflow,
      contained:
        badge.x >= bounds.x + parseFloat(style.paddingLeft) &&
        badge.right <= bounds.right - parseFloat(style.paddingRight) + 1,
    };
  });
  assert.equal(statusOverflow.truncated, true);
  assert.equal(statusOverflow.ellipsis, "ellipsis");
  assert.equal(statusOverflow.contained, true);
  assert.equal(await status.innerText(), "No recorded errors");
  const search = page.getByRole("combobox", { name: "Search traces" });
  const headerHeight = (await columns.first().boundingBox()).height;
  await search.fill("tool:no_such_tool");
  await search.press("Enter");
  const emptyCell = page.getByRole("cell", { name: /No matching traces/ });
  await emptyCell.waitFor();
  const emptyLayout = await emptyCell.evaluate((cell) => {
    const scrollRegion = cell.closest(".eve-lens-table-scroll");
    const results = scrollRegion.closest(".eve-lens-home-results");
    const viewport = scrollRegion.getBoundingClientRect();
    return {
      cellBottom: cell.getBoundingClientRect().bottom,
      contentBottom: viewport.top + scrollRegion.clientHeight,
      viewportBottom: viewport.bottom,
      resultsBottom: results.getBoundingClientRect().bottom,
    };
  });
  assert.ok(Math.abs(emptyLayout.cellBottom - emptyLayout.contentBottom) <= 1);
  assert.ok(
    Math.abs(emptyLayout.viewportBottom - emptyLayout.resultsBottom) <= 1,
  );
  assert.equal((await columns.first().boundingBox()).height, headerHeight);

  await search.fill("deployment");
  await page.keyboard.press("Escape");
  const resize = page.getByRole("separator", {
    name: "Resize Session column",
  });
  await resize.focus();
  await page.keyboard.press("End");
  const width = await resize.getAttribute("aria-valuenow");
  const table = page.getByRole("region", {
    name: "Recorded trace results",
    includeHidden: true,
  });
  const left = await table.evaluate((node) => {
    node.scrollLeft = 80;
    node.dispatchEvent(new Event("scroll"));
    return node.scrollLeft;
  });
  assert.ok(left > 0, "Resized table exercises horizontal restoration");
  const operation = table.getByRole("button", {
    name: /Investigate deployment failure/,
  });
  await operation.evaluate((node) => node.focus({ preventScroll: true }));
  await page.keyboard.press("Enter");
  const preview = page.getByRole("complementary", {
    name: "Trace inspector",
    exact: true,
  });
  await preview.waitFor();
  assert.equal(
    await page.getByRole("tab").count(),
    1,
    "Inspection keeps the table tab active",
  );
  assert.ok(await page.getByRole("table").isVisible());
  assert.ok(await preview.evaluate((node) => node === document.activeElement));
  let inspectionLeft = await table.evaluate((node) => node.scrollLeft);
  assert.equal(inspectionLeft, left, "Opening does not shift the table scroll");
  await page.getByRole("button", { name: "Close trace inspector" }).click();
  assert.equal(
    await table.evaluate((node) => node.scrollLeft),
    inspectionLeft,
    "Closing returns focus without scrolling the table to the operation",
  );
  assert.ok(
    await operation.evaluate((node) => node === document.activeElement),
  );
  await operation.press("Enter");
  for (const viewport of [
    { width: 1600, height: 1000 },
    { width: 1280, height: 900 },
    { width: 390, height: 900 },
  ]) {
    await page.setViewportSize(viewport);
    await preview.evaluate(async (node) => {
      await Promise.all(node.getAnimations().map((motion) => motion.finished));
    });
    const frame = await preview.boundingBox();
    const bounds = await table.boundingBox();
    const results = await page.locator(".eve-lens-home-results").boundingBox();
    assert.ok(
      Math.abs(bounds.x - results.x) <= 1,
      "Rows reach the table area's left edge",
    );
    const controls = await page
      .locator(".eve-lens-home-explorer .eve-lens-home-control-area")
      .boundingBox();
    assert.ok(Math.abs(frame.y - results.y) <= 1);
    assert.ok(
      Math.abs(frame.y + frame.height - results.y - results.height) <= 1,
    );
    assert.ok(controls.y + controls.height <= frame.y + 1);
    const explorer = await page.locator(".eve-lens-home-explorer").boundingBox();
    assert.ok(
      Math.abs(controls.x + controls.width - explorer.x - explorer.width) <= 1,
      "Controls span the inset explorer through the drawer edge",
    );
    assert.equal(await preview.locator("header").count(), 1);
    const panelHeader = preview.locator("header");
    const heading = await panelHeader.boundingBox();
    const tableHeading = await page
      .locator(".eve-lens-trace-table thead")
      .boundingBox();
    assert.ok(Math.abs(heading.y - tableHeading.y) <= 1);
    assert.ok(
      Math.abs(heading.height - tableHeading.height) <= 1,
      "Drawer and table headers share one height and divider alignment",
    );
    assert.ok(
      await panelHeader
        .getByRole("navigation", { name: "Agent execution ancestry" })
        .isVisible(),
    );
    const actions = panelHeader.getByRole("toolbar", {
      name: "Trace panel actions",
    });
    assert.equal(await actions.getByRole("button").count(), 2);
    assert.equal(
      await actions.getByRole("button", { name: "Open in tab" }).innerText(),
      "",
    );
    assert.equal(
      await actions
        .getByRole("button", { name: "Close trace inspector" })
        .innerText(),
      "",
    );
    if (viewport.width > 768) {
      assert.ok(
        bounds.width > 0 && Math.abs(bounds.x + bounds.width - frame.x) <= 1,
        "Table meets the drawer divider without an inset gap",
      );
      assert.ok(
        frame.x > bounds.x && frame.x + frame.width <= viewport.width + 1,
      );
      assert.ok(
        await table.evaluate((node) => node.scrollWidth > node.clientWidth),
        "Drawer leaves horizontally scrollable table columns",
      );
    } else {
      assert.equal(
        await table.isVisible(),
        false,
        "Narrow drawer hides occluded table controls",
      );
    }
    const json = await page
      .getByRole("region", { name: "raw span JSON content" })
      .boundingBox();
    assert.ok(
      json.width > 0 && json.height > 0,
      "Drawer keeps JSON readable at either pane layout",
    );
    assert.ok(
      await page
        .getByRole("button", { name: "Close trace inspector", exact: true })
        .isVisible(),
    );
    await page.addScriptTag({ content: axe });
    assert.deepEqual(
      await page.evaluate(async () =>
        (
          await window.axe.run(document.body, {
            rules: { region: { enabled: false } },
          })
        ).violations.map(({ id }) => id),
      ),
      [],
      `${theme} drawer accessibility at ${viewport.width}px`,
    );
  }
  await preview.getByRole("treeitem", { name: /^Subagent Research\b/ }).click();
  assert.match(
    await preview.locator("header").getByRole("navigation").innerText(),
    /Support[\s\S]*Research/,
  );
  assert.equal(
    await preview.getByRole("button", { name: /^Back to/ }).count(),
    0,
  );
  await preview
    .locator("header")
    .getByRole("button", { name: "Support", exact: true })
    .click();
  assert.equal(
    await preview
      .locator("header")
      .getByRole("button", { name: /^Back to/ })
      .count(),
    0,
  );
  await page.getByRole("button", { name: "Close trace inspector" }).click();
  assert.ok(await table.isVisible());
  assert.ok(
    await operation.evaluate((node) => node === document.activeElement),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await operation.click();
  inspectionLeft = await table.evaluate((node) => node.scrollLeft);
  await preview.getByRole("treeitem", { name: "Tool read_logs" }).click();
  await page.getByRole("button", { name: "Open in tab", exact: true }).click();
  const title = page.getByRole("heading", {
    name: "Investigate deployment failure",
  });
  await title.waitFor();
  const traceTab = page.getByRole("tab", {
    name: "Investigate deployment failure",
    exact: true,
  });
  assert.ok(await traceTab.evaluate((node) => node === document.activeElement));
  assert.equal(await page.getByRole("table").count(), 0);
  assert.equal(
    await page
      .getByRole("complementary", { name: "Execution inspector" })
      .count(),
    0,
  );
  assert.equal(
    await page
      .getByRole("tab", { name: "Investigate deployment failure", exact: true })
      .getAttribute("aria-selected"),
    "true",
  );
  const raw = page.getByRole("region", { name: "raw span JSON content" });
  assert.equal(JSON.parse(await raw.textContent()).spanId, "logs");
  const viewSwitch = await page
    .getByRole("group", { name: "Trace view" })
    .boundingBox();
  const copySpan = await page
    .getByRole("button", { name: "Copy raw span JSON" })
    .boundingBox();
  assert.ok(
    Math.abs(viewSwitch.y - copySpan.y) <= 1,
    "The side-by-side panel controls share one top inset",
  );
  const geometry = await page
    .locator(".eve-lens-home-trace-page")
    .evaluate((node) => {
      const header = node.querySelector("header");
      const viewer = node.querySelector(".eve-lens-trace-viewer");
      const probe = document.createElement("span");
      probe.style.paddingInline = "var(--eve-lens-space-inset-spacious)";
      probe.style.backgroundColor = "var(--eve-lens-surface-secondary)";
      header.append(probe);
      const expected = getComputedStyle(probe);
      const actual = getComputedStyle(header);
      const result = {
        padding: actual.paddingInlineStart === expected.paddingInlineStart,
        surface: actual.backgroundColor === expected.backgroundColor,
        viewerHeight: viewer.clientHeight,
        viewportHeight: innerHeight,
        bottom: viewer.getBoundingClientRect().bottom,
        border: getComputedStyle(viewer).borderTopWidth,
      };
      probe.remove();
      return result;
    });
  assert.ok(
    geometry.padding && geometry.surface,
    "Page header follows inset and secondary-surface decisions",
  );
  assert.ok(
    geometry.viewerHeight > geometry.viewportHeight / 2,
    "Viewer occupies the main work area",
  );
  assert.ok(geometry.bottom <= geometry.viewportHeight + 1);
  assert.equal(
    geometry.border,
    "0px",
    "Page composition removes the floating card frame",
  );
  await page.getByRole("treeitem", { name: /^Subagent Research\b/ }).click();
  const ancestry = page.getByRole("navigation", {
    name: "Agent execution ancestry",
  });
  assert.match(await ancestry.innerText(), /Support[\s\S]*Research/);
  await ancestry
    .getByRole("button", { name: "Support", exact: true })
    .waitFor();
  assert.equal(
    await ancestry.getByRole("button", { name: "Back to Support" }).count(),
    0,
  );
  await page.getByRole("tab", { name: "Traces", exact: true }).click();
  await search.waitFor();
  assert.equal(
    await page
      .getByRole("complementary", { name: "Execution inspector" })
      .count(),
    0,
  );
  assert.equal(await search.inputValue(), "deployment");
  assert.equal(await resize.getAttribute("aria-valuenow"), width);
  assert.equal(await table.evaluate((node) => node.scrollLeft), inspectionLeft);
  assert.ok(
    await page
      .getByRole("tab", { name: "Traces", exact: true })
      .evaluate((node) => node === document.activeElement),
  );
  await page.getByRole("button", { name: "Open in tab", exact: true }).click();
  await title.waitFor();
  assert.equal(
    await page.getByRole("tab").count(),
    2,
    "Reopening an execution reuses its tab",
  );
  assert.match(await ancestry.innerText(), /Support[\s\S]*Research/);
  assert.ok(await traceTab.evaluate((node) => node === document.activeElement));
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 900 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    await page.waitForFunction(
      () => document.documentElement.scrollWidth <= innerWidth,
    );
    const viewer = await page
      .locator(".eve-lens-home-trace-page-viewer")
      .boundingBox();
    assert.ok(
      viewer.height > 0 && viewer.y + viewer.height <= viewport.height + 1,
    );
    const code = await raw.boundingBox();
    assert.ok(
      code.height > 0 &&
        code.width > 0 &&
        code.y + code.height <= viewer.y + viewer.height + 1,
      "The JSON region stays inside the viewer when the trace stats wrap",
    );
    await page.addScriptTag({ content: axe });
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document.body, {
          rules: { region: { enabled: false } },
        })
      ).violations.map(({ id }) => id),
    );
    assert.deepEqual(
      violations,
      [],
      `${theme} ${viewport.width}px full trace accessibility`,
    );
  }
  await page.keyboard.press("Delete");
  await page.setViewportSize({ width: 1280, height: 900 });
  await search.waitFor();
  assert.equal(await page.getByRole("tab").count(), 1);
  assert.ok(
    await page
      .getByRole("tab", { name: "Traces", exact: true })
      .evaluate((node) => node === document.activeElement),
  );
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(
    `${base}/iframe.html?id=pages-homepage--full-trace-view&viewMode=story&globals=theme:${theme}`,
  );
  await page.waitForFunction(() =>
    document.querySelector(
      '[role="treeitem"][data-span-id="logs"][aria-selected="true"]',
    ),
  );
  assert.equal(
    JSON.parse(
      await page
        .getByRole("region", { name: "raw span JSON content" })
        .textContent(),
    ).spanId,
    "logs",
  );
  await page.setViewportSize({ width: 667, height: 375 });
  await page.getByRole("button", { name: "Timeline", exact: true }).click();
  const timeline = page.locator(
    '.eve-lens-home-trace-page-viewer[data-view-mode="timeline"]',
  );
  await timeline.waitFor();
  assert.ok(
    await timeline.evaluate(
      (node) =>
        node.scrollHeight <= node.clientHeight ||
        ["auto", "scroll"].includes(getComputedStyle(node).overflowY),
    ),
    "Short landscape screens allow scrolling to the lower timeline pane",
  );
  await raw.scrollIntoViewIfNeeded();
  const visibleCode = await raw.boundingBox();
  assert.ok(
    visibleCode.y >= 0 &&
      visibleCode.y + visibleCode.height <= page.viewportSize().height + 1,
  );
  console.log(
    `Verified ${theme} table-height trace drawer, full-width controls, table overflow, responsive pane layout, promotion with retained scope and span, focus return and design decisions.`,
  );
}
