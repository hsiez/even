import assert from "node:assert/strict";

export async function checkChatActivity(page, base, theme, axe) {
  const open = async (id) => {
    await page.goto(
      `${base}/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}`,
    );
    await page.evaluate(() => document.fonts.ready);
  };
  const audit = async () => {
    await page.addScriptTag({ content: axe });
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document.body, {
          rules: { region: { enabled: false } },
        })
      ).violations.map(({ id }) => id),
    );
    assert.deepEqual(violations, [], `Chat activity in ${theme}`);
  };
  await page.setViewportSize({ width: 1100, height: 900 });
  await open("workbench-messagecomposer--chat-running");
  const stop = page.getByRole("button", { name: "Stop", exact: true });
  await stop.waitFor();
  const geometry = await stop.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return {
      width: box.width,
      height: box.height,
      radius: Number.parseFloat(getComputedStyle(node).borderRadius),
    };
  });
  assert.equal(geometry.width, 24);
  assert.equal(geometry.height, geometry.width);
  assert.ok(geometry.radius >= geometry.width / 2);
  const glyph = await stop.locator("svg").boundingBox();
  assert.equal(glyph.width, 12);
  assert.equal(glyph.height, 12);
  const input = page.getByRole("textbox", { name: "Message", exact: true });
  await input.fill("Keep this draft");
  await stop.click();
  await page
    .getByRole("button", { name: "Send message", exact: true })
    .waitFor();
  assert.equal(await input.inputValue(), "Keep this draft");
  await audit();
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await page.getByRole("button", { name: "Stop", exact: true }).waitFor();
  assert.equal(await input.inputValue(), "");
  await audit();
  await open("workbench-messagecomposer--controls-preview");
  const previewInput = page.getByRole("textbox", {
    name: "Message",
    exact: true,
  });
  await previewInput.waitFor();
  const controls = page.getByRole("group", {
    name: "Message controls",
    exact: true,
  });
  const fieldBox = await previewInput.boundingBox();
  const controlsBox = await controls.boundingBox();
  assert.ok(fieldBox.y + fieldBox.height <= controlsBox.y);
  assert.equal(
    await page
      .getByRole("button", { name: "Attach files", exact: true })
      .isEnabled(),
    true,
  );
  assert.equal(
    await page
      .getByRole("button", {
        name: "Agent model (preview only)",
        exact: true,
      })
      .isDisabled(),
    true,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Dictation (preview only)", exact: true })
      .isDisabled(),
    true,
  );
  await previewInput.fill("Fixture draft");
  const choosingFile = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Attach files", exact: true }).click();
  await (
    await choosingFile
  ).setFiles({
    name: "local-report.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Fixture attachment"),
  });
  await page
    .getByRole("button", { name: "Remove local-report.txt", exact: true })
    .waitFor();
  await audit();
  await page
    .getByRole("button", { name: "Remove local-report.txt", exact: true })
    .click();
  assert.equal(await previewInput.inputValue(), "Fixture draft");
  await audit();
  await open("workbench-messagecomposer--attachment-rejection");
  await page.getByLabel("Choose attachments", { exact: true }).setInputFiles({
    name: "report.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Fixture attachment"),
  });
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await page.getByRole("alert").waitFor();
  const uploadAlert = await page.getByRole("alert").boundingBox();
  const composerBox = await page
    .getByRole("form", { name: "Message composer" })
    .boundingBox();
  assert.ok(
    uploadAlert.y + uploadAlert.height <= composerBox.y,
    "Upload rejection sits above the chat composer",
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Remove report.txt", exact: true })
      .isEnabled(),
    true,
  );
  await audit();
  await open("workbench-playground--activity-flow");
  await page.getByRole("button", { name: "Working…", exact: true }).waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Working…", exact: true })
      .getAttribute("aria-expanded"),
    "true",
  );
  const logs = page.getByRole("button", {
    name: "Read deployment logs",
    exact: true,
  });
  await logs.waitFor();
  assert.equal(await page.getByRole("log").count(), 1);
  assert.equal(await page.getByText("Task wait", { exact: true }).count(), 0);
  await logs.focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("region", { name: "read_logs output", exact: true })
    .waitFor();
  assert.equal(await logs.getAttribute("aria-expanded"), "true");
  assert.equal(
    await page
      .getByRole("button", {
        name: "Read account settings Needs approval",
        exact: true,
      })
      .getAttribute("aria-expanded"),
    "false",
  );
  await audit();
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await page.getByText("Request closed", { exact: true }).waitFor();
  await audit();
  await open("workbench-playground--work-lifecycle");
  const working = page.getByRole("button", { name: "Working…", exact: true });
  await working.waitFor();
  assert.equal(await working.getAttribute("aria-expanded"), "true");
  await page
    .getByRole("button", { name: "Read deployment logs Running", exact: true })
    .waitFor();
  await audit();
  await page
    .getByRole("button", { name: "Finish fixture turn", exact: true })
    .click();
  const finished = page.getByRole("button", {
    name: "Worked for 12s",
    exact: true,
  });
  assert.equal(await finished.getAttribute("aria-expanded"), "false");
  assert.equal(
    await page
      .getByRole("button", {
        name: "Read deployment logs",
        exact: true,
      })
      .isVisible(),
    false,
  );
  await audit();
  await finished.focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("button", {
      name: "Read deployment logs",
      exact: true,
    })
    .waitFor();
  await audit();
  await open("workbench-playground--worked-summary");
  const summary = page.getByRole("button", {
    name: "Worked for 12s",
    exact: true,
  });
  await summary.waitFor();
  assert.equal(await summary.getAttribute("aria-expanded"), "false");
  assert.equal(
    await page
      .getByRole("button", { name: "Reasoning", exact: true })
      .isVisible(),
    false,
  );
  await page.getByRole("button", { name: "View trace", exact: true }).waitFor();
  await audit();
  await summary.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Reasoning", exact: true }).click();
  await page
    .getByText(
      "I’ll check the logs and ask Research to verify project permissions.",
      { exact: true },
    )
    .waitFor();
  await audit();
  await open("workbench-playground--child-agent-markdown");
  await page.getByRole("button", { name: "Work details", exact: true }).click();
  await page
    .getByRole("button", { name: "Check deployment logs", exact: true })
    .click();
  const agentOutput = page.getByRole("region", {
    name: "Research output",
    exact: true,
  });
  assert.equal(
    await agentOutput
      .getByText("Finding:", { exact: true })
      .evaluate((node) => node.tagName),
    "STRONG",
  );
  assert.equal(
    await agentOutput
      .getByText("npm run deploy", { exact: true })
      .evaluate((node) => node.tagName),
    "CODE",
  );
  assert.equal(await agentOutput.getByRole("listitem").count(), 5);
  await page.context().grantPermissions(["clipboard-write"], { origin: base });
  await agentOutput
    .getByRole("button", { name: "Copy Research output", exact: true })
    .click();
  await agentOutput.getByText("Copied.", { exact: true }).waitFor();
  await audit();
  await open("workbench-playground--failed-work");
  const failedSummary = page.getByRole("button", {
    name: "Worked for 12s Failed",
    exact: true,
  });
  const visibleFailure = async (button) => {
    const label = button.getByText("Failed", { exact: true });
    await label.waitFor();
    assert.ok(
      (await label.boundingBox()).width > 1,
      "Failed is readable without the red cue",
    );
  };
  await visibleFailure(failedSummary);
  await failedSummary.click();
  const failedCall = page.getByRole("button", {
    name: "Read deployment logs Failed",
    exact: true,
  });
  await visibleFailure(failedCall);
  const failedLine = failedCall.locator(".eve-lens-activity-line");
  const errorColor = await failedCall.evaluate((node) => {
    const probe = document.createElement("span");
    probe.style.color = "var(--eve-lens-status-error-text)";
    node.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
  assert.equal(
    await failedLine.evaluate((node) => getComputedStyle(node).color),
    errorColor,
  );
  await failedCall.hover();
  assert.equal(
    await failedLine.evaluate((node) => getComputedStyle(node).color),
    errorColor,
  );
  await failedCall.focus();
  assert.equal(
    await failedLine.evaluate((node) => getComputedStyle(node).color),
    errorColor,
  );
  await failedCall.click();
  await page
    .getByRole("region", { name: "read_logs error", exact: true })
    .waitFor();
  await audit();
  await open("workbench-interactionrequest--approval");
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await page.getByText("Waiting for the agent.", { exact: true }).waitFor();
  assert.equal(
    await page.getByText("Request closed", { exact: true }).count(),
    0,
  );
  await audit();
  await page
    .getByRole("button", { name: "Receive fixture settlement", exact: true })
    .click();
  await page.getByText("Request closed", { exact: true }).waitFor();
  await audit();
  await open("workbench-reasoning--stream-lifecycle");
  const reasoning = page.getByRole("button", {
    name: "Reasoning",
    exact: true,
  });
  await reasoning.waitFor();
  assert.equal(await reasoning.getAttribute("aria-expanded"), "true");
  await reasoning.click();
  await page
    .getByRole("button", { name: "Show completed snapshot", exact: true })
    .click();
  assert.equal(
    await page
      .getByRole("button", { name: "Reasoning", exact: true })
      .getAttribute("aria-expanded"),
    "false",
  );
  await page.getByRole("button", { name: "Reasoning", exact: true }).click();
  await audit();
  await checkDisclosureReading(page, open, audit);
  await open("workbench-playground--flow-simulator");
  const simulator = page.locator(".eve-lens-chat-simulator");
  assert.equal((await simulator.boundingBox()).height, 900);
  const choose = async (label, option) => {
    await page.getByRole("combobox", { name: label, exact: true }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  };
  const activeLines = simulator.locator(
    '.eve-lens-activity-line[aria-busy="true"]:visible',
  );
  await page
    .getByRole("button", { name: "Start scenario", exact: true })
    .click();
  assert.equal(await activeLines.count(), 1);
  assert.equal(
    await activeLines.locator(".eve-lens-activity-title").innerText(),
    "Reasoning",
  );
  const glow = activeLines.locator(".eve-lens-activity-glow").first();
  const motion = await glow.evaluate((node) => {
    const animation = node.getAnimations()[0];
    animation.pause();
    const bounds = node.parentElement.getBoundingClientRect();
    animation.currentTime = 0;
    const start = getComputedStyle(node).opacity;
    animation.currentTime = 1000;
    return {
      duration: animation.effect.getTiming().duration,
      start,
      peak: getComputedStyle(node).opacity,
      textOpacity: getComputedStyle(node.parentElement).opacity,
      stableWidth:
        node.parentElement.getBoundingClientRect().width === bounds.width,
      hidden: node.getAttribute("aria-hidden"),
    };
  });
  assert.equal(motion.duration, 2000);
  assert.ok(Number(motion.peak) > Number(motion.start));
  assert.equal(motion.textOpacity, "1");
  assert.equal(motion.stableWidth, true);
  assert.equal(motion.hidden, "true");
  assert.ok(
    await simulator
      .locator(".eve-lens-playground-activity")
      .evaluate((node) => node.classList.contains("eve-lens-visually-hidden")),
  );
  await page
    .getByRole("button", { name: "Reduced motion", exact: true })
    .click();
  assert.equal(
    await glow.evaluate((node) => getComputedStyle(node).animationName),
    "none",
  );
  await page
    .getByRole("button", { name: "Reduced motion", exact: true })
    .click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await glow.evaluate((node) => getComputedStyle(node).animationName),
    "none",
  );
  assert.equal(
    await glow.evaluate((node) => getComputedStyle(node).display),
    "block",
  );
  await page.emulateMedia({
    reducedMotion: "no-preference",
    forcedColors: "active",
  });
  assert.equal(
    await glow.evaluate((node) => getComputedStyle(node).display),
    "none",
  );
  assert.equal(
    await activeLines
      .locator(".eve-lens-activity-title")
      .evaluate((node) => getComputedStyle(node).textDecorationLine),
    "underline",
  );
  await page.emulateMedia({ forcedColors: "none" });
  await choose("Checkpoint", "Tool arguments stream");
  assert.equal(await activeLines.count(), 1);
  await choose("Checkpoint", "Tool requested");
  assert.equal(await activeLines.count(), 0);
  await choose("Checkpoint", "Two tools run together");
  assert.equal(await activeLines.count(), 2);
  assert.ok(
    await activeLines
      .locator(".eve-lens-activity-description")
      .evaluateAll((nodes) =>
        nodes.every((node) => node.classList.contains("eve-lens-visually-hidden")),
      ),
  );
  await audit();
  await page
    .getByRole("button", { name: "Next checkpoint", exact: true })
    .click();
  assert.equal(await activeLines.count(), 1);
  assert.equal(
    await activeLines.locator(".eve-lens-activity-title").innerText(),
    "Search deployment guidance",
  );
  await choose("Checkpoint", "A subagent works");
  assert.equal(await activeLines.count(), 1);
  assert.equal(
    await activeLines.locator(".eve-lens-activity-title").innerText(),
    "Check project permissions",
  );
  await choose("Checkpoint", "Approval needed");
  assert.equal(await activeLines.count(), 0);
  assert.equal(
    await page
      .getByRole("button", { name: "Next checkpoint", exact: true })
      .isDisabled(),
    true,
  );
  await audit();
  await page.getByRole("button", { name: "Allow", exact: true }).click();
  await page.getByText("Waiting for the agent.", { exact: true }).waitFor();
  await page
    .getByRole("button", { name: "Next checkpoint", exact: true })
    .click();
  assert.equal(await activeLines.count(), 1);
  await choose("Checkpoint", "Turn completes");
  assert.equal(await activeLines.count(), 0);
  assert.equal(
    await page
      .getByRole("button", { name: "Worked for 24s", exact: true })
      .getAttribute("aria-expanded"),
    "false",
  );
  await audit();
  await choose("Checkpoint", "Approval needed");
  await page.getByRole("button", { name: "Decline", exact: true }).click();
  await page
    .getByRole("button", { name: "Next checkpoint", exact: true })
    .click();
  await page
    .getByText("I won’t retry the deployment. No changes were made.", {
      exact: true,
    })
    .waitFor();
  await choose("Scenario", "Tool failure");
  await choose("Checkpoint", "Tool reports an error");
  assert.equal(await activeLines.count(), 0);
  await page
    .getByRole("button", { name: "Run deployment checks Failed", exact: true })
    .click();
  await page.getByRole("region", { name: "bash error", exact: true }).waitFor();
  await audit();
  await choose("Scenario", "Parallel tools");
  await choose("Checkpoint", "Two tools run together");
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  assert.equal(await activeLines.count(), 0);
  await page
    .getByText("Stopped. You can send another message when you’re ready.", {
      exact: true,
    })
    .waitFor();
  for (let turn = 0; turn < 8; turn++) {
    await simulator
      .getByRole("textbox", { name: "Message", exact: true })
      .fill(`Follow-up question ${turn + 1}`);
    await simulator
      .getByRole("button", { name: "Send message", exact: true })
      .click();
    assert.equal(await simulator.getByRole("article").count(), (turn + 2) * 2);
    await choose("Checkpoint", "Turn completes");
  }
  assert.equal(
    await simulator
      .getByText("Stopped. You can send another message when you’re ready.", {
        exact: true,
      })
      .count(),
    1,
  );
  assert.ok(
    await simulator
      .getByRole("log")
      .evaluate((node) => node.scrollHeight > node.clientHeight),
    "Multiple turns scroll within the conversation",
  );
  const composerBounds = await simulator
    .locator(".eve-lens-composer")
    .boundingBox();
  assert.ok(composerBounds.y + composerBounds.height <= 900);
  await audit();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  assert.equal(await simulator.getByRole("article").count(), 0);
  await audit();
  await page.setViewportSize({ width: 320, height: 780 });
  for (const id of [
    "workbench-messagecomposer--controls-preview",
    "primitives-activity--long-title",
    "workbench-interactionrequest--question",
    "workbench-playground--activity-flow",
    "workbench-playground--child-agent-markdown",
    "workbench-playground--flow-simulator",
  ]) {
    await open(id);
    await page
      .locator(".eve-lens-activity-item, .eve-lens-interaction-request, .eve-lens-composer")
      .first()
      .waitFor();
    if (id === "workbench-playground--child-agent-markdown") {
      await page
        .getByRole("button", { name: "Work details", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Check deployment logs", exact: true })
        .click();
    }
    if (id === "workbench-playground--flow-simulator") {
      await choose("Checkpoint", "Two tools run together");
      assert.equal(await activeLines.count(), 2);
    }
    if (id === "workbench-messagecomposer--controls-preview") {
      await page
        .getByLabel("Choose attachments", { exact: true })
        .setInputFiles({
          name: "long-local-filename-".repeat(10) + ".txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Fixture attachment"),
        });
      await audit();
      await page
        .getByLabel("Choose attachments", { exact: true })
        .setInputFiles(
          Array.from({ length: 32 }, (_, index) => ({
            name: `fixture-report-${index}.txt`,
            mimeType: "text/plain",
            buffer: Buffer.from("Fixture attachment"),
          })),
        );
      const row = page.getByRole("list", { name: "Attachments" });
      const cards = row.getByRole("listitem");
      const start = await cards.first().boundingBox();
      assert.ok(
        await row.evaluate((node) => {
          const viewport = node.closest(".eve-lens-composer-attachment-shelf");
          const composer = viewport.closest("form");
          const box = composer.getBoundingClientRect();
          const shelf = viewport.getBoundingClientRect();
          const edgeInset = composer.clientLeft + 4;
          const first = node.firstElementChild.getBoundingClientRect();
          const field = composer
            .querySelector("textarea")
            .getBoundingClientRect();
          return (
            viewport.scrollWidth > viewport.clientWidth &&
            getComputedStyle(viewport).scrollbarWidth === "none" &&
            Math.abs(first.left - field.left) < 1 &&
            shelf.top > box.top &&
            Math.abs(field.top - shelf.bottom - 16) < 1 &&
            Math.abs(shelf.left - (box.left + edgeInset)) < 1 &&
            Math.abs(shelf.right - (box.right - edgeInset)) < 1 &&
            Array.from(node.children).every(
              (item) => item.getBoundingClientRect().top === first.top,
            )
          );
        }),
        "The shelf clears the border and sits 16px above the input",
      );
      assert.ok((await cards.last().boundingBox()).width < start.width);
      for (const progress of [0.35, 0.8, 0.2, 1]) {
        assert.ok(
          await row.evaluate(async (node, position) => {
            const viewport = node.closest(".eve-lens-composer-attachment-shelf");
            viewport.scrollLeft =
              (viewport.scrollWidth - viewport.clientWidth) * position;
            await new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            );
            return (
              Math.abs(
                node.getBoundingClientRect().left -
                  viewport.getBoundingClientRect().left,
              ) < 1
            );
          }, progress),
          "The card layer stays aligned during scrolling and direction changes",
        );
      }
      const compressed = await cards.first().boundingBox();
      assert.ok(compressed.width < start.width);
      assert.ok((await cards.last().boundingBox()).width > compressed.width);
    }
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      `${id} fits a narrow viewport`,
    );
    await audit();
  }
  await checkAttachmentConversation(page, open);
}

async function checkAttachmentConversation(page, open) {
  await page.setViewportSize({ width: 769, height: 568 });
  await open("workbench-playground--attachments-in-conversation");
  const log = page.getByRole("log", { name: "Messages" });
  const draft = page.getByRole("textbox", { name: "Message", exact: true });
  const shelf = page.locator(".eve-lens-composer-attachment-shelf");
  const send = page.getByRole("button", { name: "Send message", exact: true });
  const bottomGap = () =>
    log.evaluate(
      (node) => node.scrollHeight - node.clientHeight - node.scrollTop,
    );
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  await draft.waitFor();
  await page.waitForFunction(() =>
    document.querySelector("textarea")?.value.includes("final handoff"),
  );

  await draft.fill("");
  await settle();
  const compact = await draft.boundingBox();
  const longDraft = "Check the release notes against the runbook.\n".repeat(20);
  await draft.fill(longDraft);
  await settle();
  assert.ok((await draft.boundingBox()).height > compact.height);
  assert.ok(
    (await bottomGap()) < 2,
    "The latest message follows composer growth",
  );

  const readingOffset = await log.evaluate((node) => {
    node.scrollTop = Math.floor(node.scrollTop / 2);
    return node.scrollTop;
  });
  await shelf.evaluate((node) => {
    node.scrollLeft = 400;
  });
  await settle();
  const shelfOffset = await shelf.evaluate((node) => node.scrollLeft);
  assert.ok(shelfOffset > 0);
  assert.equal(await log.evaluate((node) => node.scrollTop), readingOffset);
  await draft.fill("");
  await settle();
  assert.equal(await log.evaluate((node) => node.scrollTop), readingOffset);
  assert.equal(await shelf.evaluate((node) => node.scrollLeft), shelfOffset);

  await page.setViewportSize({ width: 390, height: 320 });
  await draft.fill(longDraft);
  await settle();
  const transcript = await log.boundingBox();
  const composer = await page
    .getByRole("form", { name: "Message composer" })
    .boundingBox();
  const controls = await send.boundingBox();
  const chat = await page.locator(".eve-lens-playground").boundingBox();
  assert.ok(transcript.height >= 64, "The transcript retains a reading area");
  assert.ok(
    Math.abs(composer.y - (transcript.y + transcript.height)) < 1,
    "The transcript reaches the composer even when the draft grows",
  );
  assert.ok(controls.y + controls.height <= chat.y + chat.height);
  assert.equal(
    await page
      .locator(".eve-lens-playground-chat")
      .evaluate((node) => node.scrollTop),
    0,
    "Focusing the draft leaves the outer chat in place",
  );
  assert.ok(
    await draft.evaluate((node) => node.scrollHeight > node.clientHeight),
    "Long drafts scroll inside the textarea on a short viewport",
  );

  await log.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  await settle();
  await send.click();
  await shelf.waitFor({ state: "detached" });
  await settle();
  assert.equal(await draft.inputValue(), "");
  assert.equal(await log.getByRole("article").count(), 11);
  assert.ok((await bottomGap()) < 2, "The transcript follows the sent draft");
}

async function checkDisclosureReading(page, open, audit) {
  const settle = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  const fixed = async (trigger, origin) => {
    await settle();
    const next = await trigger.boundingBox();
    assert.ok(
      Math.abs(next.x - origin.x) <= 1 && Math.abs(next.y - origin.y) <= 1,
      `Disclosure trigger stayed at its origin: ${JSON.stringify({ origin, next })}`,
    );
    assert.ok(
      await trigger.evaluate(
        (node, point) =>
          node.contains(document.elementFromPoint(point.x, point.y)),
        { x: origin.x + origin.width / 2, y: origin.y + origin.height / 2 },
      ),
      "Stationary cursor remains over the trigger",
    );
  };
  for (const [story, initiallyOpen] of [
    ["workbench-conversation--disclosure-reading", false],
    ["workbench-conversation--expanded-disclosure-reading", true],
  ]) {
    await open(story);
    const trigger = page.getByRole("button", {
      name: /^Read activity details/,
    });
    const log = page.getByRole("log");
    await trigger.scrollIntoViewIfNeeded();
    await settle();
    const origin = await trigger.boundingBox();
    for (let press = 0; press < 4; press++) {
      await page.mouse.click(
        origin.x + origin.width / 2,
        origin.y + origin.height / 2,
      );
      await fixed(trigger, origin);
      assert.equal(
        await trigger.getAttribute("aria-expanded"),
        String(press % 2 === 0 ? !initiallyOpen : initiallyOpen),
      );
    }
    if ((await trigger.getAttribute("aria-expanded")) === "false") {
      await page.mouse.click(
        origin.x + origin.width / 2,
        origin.y + origin.height / 2,
      );
      await fixed(trigger, origin);
    }
    const nested = page.getByRole("button", {
      name: "Nested tool details",
      exact: true,
    });
    await nested.scrollIntoViewIfNeeded();
    await settle();
    const nestedOrigin = await nested.boundingBox();
    for (let press = 0; press < 2; press++) {
      await page.mouse.click(
        nestedOrigin.x + nestedOrigin.width / 2,
        nestedOrigin.y + nestedOrigin.height / 2,
      );
      await fixed(nested, nestedOrigin);
    }
    await page
      .getByRole("button", {
        name: "Add incoming fixture message",
        exact: true,
      })
      .dispatchEvent("click");
    await fixed(nested, nestedOrigin);
    await nested.focus();
    await page.keyboard.press("Enter");
    await fixed(nested, nestedOrigin);
    await audit();
    await page.keyboard.press("Space");
    await fixed(nested, nestedOrigin);
    await log.hover();
    await page.mouse.wheel(0, 20000);
    await page.waitForFunction(() => {
      const node = document.querySelector('[role="log"]');
      return node.scrollHeight - node.clientHeight - node.scrollTop < 2;
    });
    assert.equal(
      await log.locator("ol").evaluate((node) => node.style.paddingBlockEnd),
      "",
    );
    await page
      .getByRole("button", {
        name: "Add incoming fixture message",
        exact: true,
      })
      .dispatchEvent("click");
    await settle();
    assert.ok(
      await log.evaluate(
        (node) => node.scrollHeight - node.clientHeight - node.scrollTop < 2,
      ),
      "Following resumes after deliberate scrolling to the bottom",
    );
  }
}
