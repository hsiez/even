import assert from "node:assert/strict";

export async function checkNewTabFlow(page, base, theme, axe) {
  for (const width of [1200, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(
      `${base}/iframe.html?id=pages-homepage--new-tab-flow&viewMode=story&globals=theme:${theme}`,
    );
    await page
      .getByRole("button", {
        name: "Open traces dashboard",
        exact: true,
      })
      .waitFor();
    const home = page.getByRole("tab", { name: "+ New Tab", exact: true });
    const homeId = await home.getAttribute("id");
    assert.equal(await home.getAttribute("aria-selected"), "true");
    assert.equal(
      await home.evaluate((node) => node === document.activeElement),
      true,
    );
    assert.equal(await page.getByRole("menu").count(), 0);
    assert.equal(await page.getByRole("tab").count(), 2);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Home fits narrow screens",
    );
    const traces = page.getByRole("button", { name: /^Open traces dashboard/ });
    const chat = page.getByRole("button", { name: "New Chat", exact: true });
    const traceBox = await traces.boundingBox(),
      chatBox = await chat.boundingBox();
    assert.ok(
      width > 1000
        ? Math.abs(chatBox.y - traceBox.y) < 1
        : chatBox.y >= traceBox.y,
      "Trace and chat actions share a row when space allows",
    );
    await page.addScriptTag({ content: axe });
    assert.deepEqual(
      await page.evaluate(async () =>
        (
          await window.axe.run(document.body, {
            rules: { region: { enabled: false } },
          })
        ).violations.map((value) => value.id),
      ),
      [],
      `Home accessibility in ${theme} at ${width}`,
    );
    await traces.click();
    const created = page.getByRole("tab", { name: "Traces 2", exact: true });
    assert.equal(await created.getAttribute("id"), homeId);
    assert.equal(
      await created.evaluate((node) => node === document.activeElement),
      true,
    );
    assert.equal(await page.getByRole("tab").count(), 2);
    const plus = page.getByRole("button", { name: "New tab", exact: true });
    await plus.focus();
    await page.keyboard.press("Enter");
    const second = page.getByRole("tab", { name: "+ New Tab", exact: true });
    const secondId = await second.getAttribute("id");
    await page.getByRole("tab", { name: "Traces", exact: true }).click();
    await second.click();
    await chat.focus();
    await page.keyboard.press("Enter");
    const picker = page.getByRole("dialog", {
      name: "Choose an agent",
      exact: true,
    });
    await picker
      .getByRole("textbox", { name: "Search agents", exact: true })
      .fill("Support");
    await picker.getByRole("button", { name: "Support", exact: true }).click();
    const playground = page.getByRole("tab", {
      name: "Playground 1",
      exact: true,
    });
    assert.equal(await playground.getAttribute("id"), secondId);
    assert.equal(await playground.getAttribute("aria-selected"), "true");
    assert.equal(await page.getByRole("tab").count(), 3);
    await plus.click();
    await page.keyboard.press("Delete");
    assert.equal(await page.getByRole("tab").count(), 3);
    assert.equal(await playground.getAttribute("aria-selected"), "true");
    assert.equal(await page.getByRole("menu").count(), 0);
  }
  console.log(
    `Verified ${theme} immediate Home tabs, same-tab trace/chat choices, focus, keyboard closure, retained Home state, responsive layout and accessibility.`,
  );
}
