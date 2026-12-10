import assert from "node:assert/strict";
import {
  mkdtemp,
  cp,
  symlink,
  rm,
  readFile,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadEve } from "../../src/eve-adapter.js";
import { startServer } from "../../src/server.js";

if (!process.env.EVEN_TEST_NODE_MODULES)
  throw new Error(
    "Set EVEN_TEST_NODE_MODULES to an Eve 1.0.0-rc.6 installation.",
  );
const project = await mkdtemp(join(tmpdir(), "even-playground-browser-"));
let browser, server;
try {
  await cp(new URL("../../test/fixtures/project/", import.meta.url), project, {
    recursive: true,
  });
  await symlink(
    resolve(process.env.EVEN_TEST_NODE_MODULES),
    join(project, "node_modules"),
  );
  const agentPath = join(project, "agent/agent.js");
  await writeFile(
    agentPath,
    (await readFile(agentPath, "utf8"))
      .replaceAll(
        "'Even fixture reply'",
        JSON.stringify(
          "Even fixture reply\n\n- **Read files** in the workspace.\n- Run `npm test`.",
        ),
      )
      .replace(
        "{ type: 'text-start', id: 'text' },",
        "{ type: 'reasoning-start', id: 'reasoning' }, { type: 'reasoning-delta', id: 'reasoning', delta: 'Checking fixture project access.' }, { type: 'reasoning-end', id: 'reasoning' }, { type: 'text-start', id: 'text' },",
      ),
  );
  const channelPath = join(project, "agent/channels/eve.js");
  await writeFile(
    channelPath,
    (await readFile(channelPath, "utf8")).replace(
      "auth: localDev()",
      "auth: localDev(), uploadPolicy: { maxBytes: 256 * 1024, allowedMediaTypes: ['text/*'] }",
    ),
  );
  await writeFile(
    join(project, "agent/sandbox.js"),
    `import { defineSandbox } from 'eve/sandbox';
import { JustBashSandbox } from 'eve/sandbox/just-bash';
export const environment = JustBashSandbox.environment({ autoInstall: false });
export default defineSandbox(() => environment.open());
`,
  );
  server = await startServer(await loadEve(project));
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  const requests = [],
    errors = [];
  await page.addInitScript(() => {
    window.attachmentReads = [];
    const read = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = function (...args) {
      if (this instanceof File) window.attachmentReads.push(this.name);
      return Reflect.apply(read, this, args);
    };
  });
  page.on("request", (request) =>
    requests.push({ url: request.url(), method: request.method() }),
  );
  page.on("pageerror", (error) => errors.push(error.message));
  const entry = new URL(server.browserUrl);
  entry.searchParams.set("layout", "project");
  await page.goto(entry.href);
  await page
    .getByRole("button", { name: "Open traces dashboard", exact: true })
    .click();
  const chatAssetRequests = () =>
    requests.filter(({ url }) =>
      /\/assets\/(?:PlaygroundTab|session-store)-/.test(new URL(url).pathname),
    );
  assert.equal(
    chatAssetRequests().length,
    0,
    "The launcher and dashboard defer chat",
  );
  let chatNumber = 0;
  async function newChat() {
    const before = requests.filter(
      (request) =>
        request.method === "POST" && request.url.endsWith("/eve/v1/session"),
    ).length;
    await page.getByRole("button", { name: "New tab", exact: true }).click();
    await page
      .getByRole("button", {
        name: "Open traces dashboard",
        exact: true,
      })
      .waitFor();
    assert.equal(await page.getByRole("menu").count(), 0);
    assert.equal(
      requests.filter(
        (request) =>
          request.method === "POST" && request.url.endsWith("/eve/v1/session"),
      ).length,
      before,
      "Opening Home creates no Eve session",
    );
    await page.getByRole("button", { name: "New Chat", exact: false }).click();
    const panel = page.getByRole("tabpanel", {
      name: `Playground ${++chatNumber}`,
      exact: true,
    });
    await panel
      .getByRole("textbox", { name: "Message", exact: true })
      .waitFor();
    return panel;
  }
  let chat = await newChat();
  assert.ok(chatAssetRequests().length > 0, "Opening chat loads its assets");
  const creationRequests = () =>
    requests.filter(
      (request) =>
        request.method === "POST" && request.url.endsWith("/eve/v1/session"),
    );
  assert.equal(
    creationRequests().length,
    0,
    "Opening a playground must not start Eve or create a session",
  );
  await chat
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Fixture prompt one");
  await chat.getByRole("button", { name: "Send message", exact: true }).click();
  await page
    .getByText("Even fixture reply", { exact: true })
    .waitFor({ timeout: 60000 });
  assert.equal(creationRequests().length, 1);
  const agentReply = chat.getByRole("article", { name: "assistant message" });
  const summary = agentReply.getByRole("button", { name: /^Worked for / });
  await summary.waitFor();
  assert.equal(await summary.getAttribute("aria-expanded"), "false");
  await summary.click();
  const reasoning = agentReply.getByRole("button", {
    name: "Reasoning",
    exact: true,
  });
  await reasoning.waitFor();
  assert.equal(await reasoning.getAttribute("aria-expanded"), "false");
  await reasoning.click();
  await agentReply
    .getByText("Checking fixture project access.", { exact: true })
    .waitFor();
  assert.equal(await agentReply.getByRole("listitem").count(), 2);
  assert.equal(
    await agentReply
      .getByText("Read files", { exact: true })
      .evaluate((node) => node.tagName),
    "STRONG",
  );
  assert.equal(
    await agentReply
      .getByText("npm test", { exact: true })
      .evaluate((node) => node.tagName),
    "CODE",
  );
  const traceResponse = page.waitForResponse((response) =>
    /\/traces\/[a-f0-9]{32}$/.test(response.url()),
  );
  await agentReply
    .getByRole("button", { name: "View trace", exact: true })
    .click();
  assert.equal(
    (await traceResponse).status(),
    200,
    "The recorded turn context opens its actual local trace",
  );
  await page
    .getByRole("tabpanel", { name: "Chat execution", exact: true })
    .getByRole("heading", { name: "Chat execution", exact: true })
    .waitFor();
  await page
    .getByRole("button", { name: "Close Chat execution", exact: true })
    .click();
  await page.getByRole("tab", { name: "Playground 1", exact: true }).click();
  assert.equal(
    await chat.getByText("Fixture prompt one", { exact: true }).count(),
    1,
  );
  await chat
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Unsent draft");
  await page.getByRole("tab", { name: "Traces", exact: true }).click();
  await page.getByRole("tab", { name: "Playground 1", exact: true }).click();
  assert.equal(
    await chat
      .getByRole("textbox", { name: "Message", exact: true })
      .inputValue(),
    "Unsent draft",
  );
  assert.equal(
    await page.getByText("Even fixture reply", { exact: true }).count(),
    1,
  );
  assert.equal(
    creationRequests().length,
    1,
    "Switching tabs retains the existing hook session",
  );
  chat = await newChat();
  assert.equal(
    await chat
      .getByRole("textbox", { name: "Message", exact: true })
      .inputValue(),
    "",
  );
  await chat
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Fixture prompt two");
  await chat.getByRole("button", { name: "Send message", exact: true }).click();
  await chat
    .getByRole("article", { name: "user message" })
    .getByText("Fixture prompt two", { exact: true })
    .waitFor();
  await page
    .getByRole("tabpanel", { name: "Playground 2", exact: true })
    .getByText("Even fixture reply", { exact: true })
    .waitFor();
  assert.equal(
    creationRequests().length,
    2,
    "Each playground owns an independent session",
  );
  await page
    .getByRole("button", { name: "Close Playground 2", exact: true })
    .click();
  chat = page.getByRole("tabpanel", { name: "Playground 1", exact: true });
  assert.equal(
    await chat
      .getByRole("textbox", { name: "Message", exact: true })
      .inputValue(),
    "Unsent draft",
  );
  assert.equal(
    requests.filter((request) => request.url.endsWith("/cancel")).length,
    0,
    "Closing a tab must not cancel execution",
  );
  const axe = await readFile(
    new URL("../node_modules/axe-core/axe.min.js", import.meta.url),
    "utf8",
  );
  await page.evaluate(axe);
  for (const theme of ["light", "dark"]) {
    await page.evaluate((theme) => {
      document.documentElement.dataset.evenTheme = theme;
    }, theme);
    const violations = await page.evaluate(
      async () =>
        (
          await window.axe.run(
            document.querySelector(".even-home-live-playground"),
          )
        ).violations,
    );
    assert.deepEqual(violations, [], theme + " playground accessibility");
    await page.screenshot({ path: `/tmp/even-playground-${theme}.png` });
  }
  await chat
    .getByRole("textbox", { name: "Message", exact: true })
    .fill(
      "Long fixture message with several lines and an unbroken identifier: " +
        "longvalue".repeat(160),
    );
  await chat.getByRole("button", { name: "Send message", exact: true }).click();
  await chat
    .getByRole("article", { name: "assistant message" })
    .nth(1)
    .waitFor();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((theme) => {
        document.documentElement.dataset.evenTheme = theme;
      }, theme);
      const geometry = await chat.evaluate((panel) => {
        const conversation = panel.querySelector(
          '.even-conversation[data-appearance="chat"]',
        );
        const log = conversation.querySelector('[role="log"]');
        const users = conversation.querySelectorAll(
          '[data-role="user"] article',
        );
        const user = users[users.length - 1].getBoundingClientRect();
        const agent = conversation
          .querySelector('[data-role="assistant"] article')
          .getBoundingClientRect();
        const column = conversation.querySelector("ol").getBoundingClientRect();
        const composer = panel
          .querySelector(".even-composer")
          .getBoundingClientRect();
        const before = composer.bottom;
        log.scrollTop = 0;
        return {
          userRight: user.right,
          userLeft: user.left,
          agentLeft: agent.left,
          columnRight: column.right,
          composerBottom: before,
          afterScroll: panel
            .querySelector(".even-composer")
            .getBoundingClientRect().bottom,
          viewportHeight: innerHeight,
          documentWidth: document.documentElement.scrollWidth,
          viewportWidth: innerWidth,
          scrolls: log.scrollHeight > log.clientHeight,
        };
      });
      assert.ok(
        geometry.userLeft > geometry.agentLeft,
        "User bubbles align right of the agent reply",
      );
      assert.ok(
        Math.abs(geometry.userRight - geometry.columnRight) < 2,
        "User bubble reaches the right edge of the reading column",
      );
      assert.ok(
        geometry.composerBottom <= geometry.viewportHeight,
        "Composer stays at the bottom inside the viewport",
      );
      assert.equal(
        geometry.composerBottom,
        geometry.afterScroll,
        "Transcript scrolling does not move the composer",
      );
      assert.ok(
        geometry.documentWidth <= geometry.viewportWidth,
        "Long messages do not cause page overflow",
      );
      if (width === 390)
        assert.ok(
          geometry.scrolls,
          "Long mobile conversations scroll inside the transcript",
        );
      const violations = await page.evaluate(
        async () =>
          (
            await window.axe.run(
              document.querySelector(".even-home-live-playground"),
            )
          ).violations,
      );
      assert.deepEqual(
        violations,
        [],
        `${theme} ${width}px chat accessibility`,
      );
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  const chooser = chat.getByLabel("Choose attachments", { exact: true });
  const localReport = {
    name: "local-report.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(128 * 1024, 97),
  };
  await chooser.setInputFiles(localReport);
  await chat
    .getByRole("button", { name: "Remove local-report.txt", exact: true })
    .click();
  assert.equal(
    await chat.getByRole("list", { name: "Attachments" }).count(),
    0,
  );
  await chooser.setInputFiles(localReport);
  const repliesBeforeFile = await chat
    .getByRole("article", { name: "assistant message" })
    .count();
  await chat.getByRole("button", { name: "Send message", exact: true }).click();
  const reportCard = chat.getByRole("button", {
    name: "local-report.txt",
    exact: true,
  });
  await reportCard.waitFor({ timeout: 60000 });
  await reportCard.click();
  const reportInspector = chat.getByRole("complementary", {
    name: "local-report.txt",
  });
  await reportInspector.getByText(/^a{100}/).waitFor();
  await reportInspector
    .getByRole("button", { name: "Close attachment" })
    .click();
  assert.equal(
    await reportCard.evaluate((element) => element === document.activeElement),
    true,
  );
  await chat
    .getByRole("article", { name: "assistant message" })
    .nth(repliesBeforeFile)
    .waitFor();
  await chat
    .getByRole("button", { name: "Send message", exact: true })
    .waitFor();
  assert.equal(
    await chat.getByRole("list", { name: "Attachments" }).count(),
    0,
  );
  await chooser.setInputFiles({
    name: "rejected-report.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(512 * 1024, 98),
  });
  await chat
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Keep this attachment draft");
  await chat.getByRole("button", { name: "Send message", exact: true }).click();
  const rejection = chat
    .getByRole("alert")
    .filter({ hasText: /exceeds.*upload limit/ })
    .first();
  await rejection.waitFor();
  assert.equal(
    await page.evaluate(() =>
      window.attachmentReads.includes("rejected-report.txt"),
    ),
    false,
    "Eve's resolved limit is checked before file bytes are read",
  );
  const preflight = requests.find((request) =>
    request.url.endsWith("/attachments/preflight"),
  );
  assert.ok(preflight, "The live host supplies attachment preflight");
  const policyChecks = await page.evaluate(async (url) => {
    const check = async (metadata) =>
      (
        await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(metadata),
        })
      ).status;
    return {
      type: await check({
        files: [{ filename: "blocked.png", mediaType: "image/png", size: 16 }],
        textParts: 0,
      }),
      parts: await check({
        files: Array.from({ length: 64 }, () => ({
          filename: "small.txt",
          mediaType: "text/plain",
          size: 1,
        })),
        textParts: 1,
      }),
    };
  }, preflight.url);
  assert.equal(
    policyChecks.type,
    415,
    "Eve's authored media-type policy is respected",
  );
  assert.equal(
    policyChecks.parts,
    400,
    "Eve's native message-part limit is checked before reading files",
  );
  assert.equal(
    await chat
      .getByRole("textbox", { name: "Message", exact: true })
      .inputValue(),
    "Keep this attachment draft",
  );
  await chat
    .getByRole("button", { name: "Remove rejected-report.txt", exact: true })
    .click();
  const repliesBeforeRetry = await chat
    .getByRole("article", { name: "assistant message" })
    .count();
  await chat.getByRole("button", { name: "Send message", exact: true }).click();
  await chat
    .getByRole("article", { name: "assistant message" })
    .nth(repliesBeforeRetry)
    .waitFor();
  await rejection.waitFor({ state: "hidden" });
  const saved = await page.evaluate(async () => {
    const response = await fetch("/api/v1/sessions");
    if (!response.ok) throw new Error("Session listing failed.");
    return response.json();
  });
  assert.equal(saved.sessions.length, 2);
  assert.equal(new URL(page.url()).searchParams.get("view"), "chat");
  assert.ok(new URL(page.url()).searchParams.get("session"));
  const inventoryGate = Promise.withResolvers();
  const chunkGate = Promise.withResolvers();
  const chunkRequested = Promise.withResolvers();
  await page.route(
    "**/api/v1/agents",
    async (route) => {
      await inventoryGate.promise;
      await route.continue();
    },
    { times: 1 },
  );
  await page.route(
    "**/assets/ConnectedPlayground-*.js",
    async (route) => {
      chunkRequested.resolve();
      await chunkGate.promise;
      await route.continue();
    },
    { times: 1 },
  );
  const chatGeometry = () =>
    page
      .locator(".even-playground[data-layout='conversation']:visible")
      .evaluate((root) => {
        const header = root
          .querySelector(".even-playground-header")
          .getBoundingClientRect();
        const composer = root
          .querySelector(".even-composer")
          .getBoundingClientRect();
        return [header.top, header.height, composer.top, composer.height];
      });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page
    .locator('.even-loading-skeleton[data-appearance="chat"]:visible')
    .waitFor();
  const connectingGeometry = await chatGeometry();
  inventoryGate.resolve();
  await chunkRequested.promise;
  await page
    .locator(".even-playground-header .even-agent-path:visible")
    .waitFor();
  const loadingGeometry = await chatGeometry();
  chunkGate.resolve();
  await page
    .getByRole("tabpanel", { name: "Playground 1", exact: true })
    .getByRole("article", { name: "assistant message" })
    .first()
    .waitFor();
  const readyGeometry = await chatGeometry();
  for (const geometry of [connectingGeometry, loadingGeometry]) {
    for (const [index, value] of geometry.entries()) {
      assert.ok(
        Math.abs(value - readyGeometry[index]) < 1,
        "Chat header and composer stay in place during reload",
      );
    }
  }
  assert.equal(creationRequests().length, 2);
  await page.getByRole("button", { name: "New tab", exact: true }).click();
  await page
    .getByRole("region", { name: "Recent sessions" })
    .and(page.locator('[aria-busy="true"]'))
    .waitFor({ state: "hidden" });
  const resume = page
    .getByRole("region", { name: "Recent sessions" })
    .getByRole("button")
    .and(page.locator(`[data-session-id="${saved.sessions[1].id}"]`));
  await resume.waitFor();
  assert.ok(
    (await resume.innerText()).includes("Fixture prompt two"),
    "The selected session is recognized by its recorded first message",
  );
  assert.equal(
    await resume.locator("time[datetime]").count(),
    1,
    "Session activity comes from a recorded timestamp",
  );
  const beforeRefresh = requests.length;
  await page.getByRole("button", { name: "New tab", exact: true }).click();
  const launcherId = await page
    .getByRole("tab", { name: "+ New Tab", selected: true, exact: true })
    .getAttribute("aria-controls");
  const currentLauncher = page.locator(`[id="${launcherId}"]`);
  await currentLauncher
    .getByRole("region", { name: "Recent sessions" })
    .and(currentLauncher.locator('[aria-busy="true"]'))
    .waitFor({ state: "hidden" });
  const metadataReads = requests
    .slice(beforeRefresh)
    .filter(
      (request) =>
        request.method === "GET" &&
        new URL(request.url).pathname.endsWith("/stream") &&
        new URL(request.url).searchParams.get("follow") === "false",
    );
  assert.equal(
    metadataReads.length,
    2,
    metadataReads.map(({ url }) => new URL(url).search).join(", "),
  );
  assert.ok(
    metadataReads.every(
      (request) =>
        Number(new URL(request.url).searchParams.get("startIndex")) > 0,
    ),
    "Session-list refresh continues from Eve's cached durable position",
  );
  await currentLauncher
    .getByRole("button")
    .and(page.locator(`[data-session-id="${saved.sessions[1].id}"]`))
    .click();
  const restored = page.getByRole("tabpanel", { name: /^Playground/ });
  await restored.getByText("Fixture prompt two", { exact: true }).waitFor();
  await restored.getByText("Even fixture reply", { exact: true }).waitFor();
  await restored.getByText("eve-workspace /", { exact: true }).waitFor();
  assert.equal(
    await restored.getByRole("combobox", { name: "Agent" }).count(),
    0,
  );
  assert.equal(
    await restored.getByText("Fixture prompt one", { exact: true }).count(),
    0,
  );
  assert.equal(
    creationRequests().length,
    2,
    "Resume replays the selected session after a browser reload without a new session",
  );
  await restored
    .getByRole("textbox", { name: "Message", exact: true })
    .fill("Continue the restored session");
  await restored
    .getByRole("button", { name: "Send message", exact: true })
    .click();
  await restored
    .getByRole("article", { name: "assistant message" })
    .nth(1)
    .waitFor();
  assert.equal(
    creationRequests().length,
    2,
    "Continuing a restored session uses its existing Eve handle",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Real Eve hook, native streaming proxy, local attachments above 64 KiB, preflight of authored size/type and native part limits before reading files, rejection/retry, streamed messages, independent tabs, retained drafts and accessibility passed.",
  );
} finally {
  await browser?.close();
  await server?.close();
  await rm(project, { recursive: true, force: true });
}
