import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright";
import { loadEve } from "../../src/eve-adapter.js";
import { startServer } from "../../src/server.js";

const dependencies = process.env.EVEN_TEST_NODE_MODULES;
if (!dependencies)
  throw new Error("Set EVEN_TEST_NODE_MODULES to a directory containing Eve.");
const traceCount = 6;
const spansPerTrace = 160;
const chatCount = 3;
const turnsPerChat = 12;
const payloadSize = 4096;
const project = await mkdtemp(join(tmpdir(), "even-tab-profile-"));
let browser, server;

const hex = (number, width) => number.toString(16).padStart(width, "0");
function payload(seed) {
  return createHash("sha256")
    .update(seed)
    .digest("hex")
    .repeat(payloadSize / 64);
}

try {
  await cp(new URL("../../test/fixtures/project/", import.meta.url), project, {
    recursive: true,
  });
  await symlink(resolve(dependencies), join(project, "node_modules"));
  for (let trace = 1; trace <= traceCount; trace++) {
    const traceId = hex(trace, 32);
    const directory = join(project, ".eve/traces/v1", traceId, "segments");
    await mkdir(directory, { recursive: true });
    for (let index = 1; index <= spansPerTrace; index++) {
      const spanId = hex(index, 16);
      const span = {
        traceId,
        spanId,
        ...(index > 1 && { parentSpanId: hex(1, 16) }),
        name: index === 1 ? `Memory lookup ${trace}` : `Work item ${index}`,
        startTimeUnixNano: String(
          1795200000000000000n + BigInt(trace * 1000 + index) * 1000000n,
        ),
        endTimeUnixNano: String(
          1795200010000000000n + BigInt(trace * 1000 + index) * 1000000n,
        ),
        attributes: Object.entries({
          "agent.name": "root",
          "gen_ai.operation.name": index === 1 ? "execute_tool" : "workflow",
          ...(index === 1 && { "gen_ai.tool.name": "lookup" }),
          "gen_ai.tool.call.result": JSON.stringify({
            result: payload(`${trace}:${index}`),
          }),
        }).map(([key, stringValue]) => ({ key, value: { stringValue } })),
      };
      await writeFile(
        join(directory, spanId + ".otlp.json"),
        JSON.stringify({
          resourceSpans: [{ scopeSpans: [{ spans: [span] }] }],
        }),
      );
    }
  }
  server = await startServer(await loadEve(project));
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 1000 },
  });
  const histories = new Map();
  for (let chat = 1; chat <= chatCount; chat++) {
    const facts = [{ type: "session.started", data: {} }];
    for (let turn = 1; turn <= turnsPerChat; turn++) {
      const turnId = `turn-${turn}`,
        partId = `part-${turn}`,
        deliveryId = `delivery-${turn}`;
      const text = `Memory chat ${chat} turn ${turn}`;
      const reply =
        "Memory fixture reply\n\n" +
        "- **Observed** `fixture sample`\n".repeat(48);
      facts.push(
        { type: "delivery.admitted", data: { deliveryId } },
        {
          type: "turn.started",
          scope: { turnId },
          data: {
            turnId,
            cause: { deliveryId },
            follows: turn > 1 ? `turn-${turn - 1}` : null,
          },
        },
        {
          type: "delivery.consumed",
          scope: { turnId },
          data: {
            deliveryId,
            turnId,
            parts: [
              { type: "text", text: text + " " + payload(text).slice(0, 512) },
            ],
          },
        },
        {
          type: "content.completed",
          scope: { turnId },
          data: { partId, kind: "text", value: reply, phase: "reply" },
        },
        {
          type: "turn.settled",
          scope: { turnId },
          data: { turnId, outcome: "completed", reply: [partId] },
        },
        {
          type: "delivery.settled",
          scope: { turnId },
          data: { deliveryId, turnId, outcome: "handled" },
        },
      );
    }
    histories.set(
      `wrun_memory_${chat}`,
      facts.map((fact) => ({
        at: "2026-11-28T12:00:00.000Z",
        facts: [fact],
      })),
    );
  }
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== server.url) return route.abort();
    if (url.pathname === "/api/v1/sessions")
      return route.fulfill({
        json: {
          sessions: Array.from(histories.keys(), (id) => ({
            id,
            agentId: "root",
          })),
        },
      });
    if (!url.pathname.includes("/eve/v1/")) return route.continue();
    const id = url.pathname.match(/\/session\/([^/]+)\/stream$/)?.[1];
    const history = histories.get(id);
    if (!history || route.request().method() !== "GET")
      return route.fulfill({ status: 404 });
    const startIndex = Number(url.searchParams.get("startIndex") ?? 0);
    const lines = [...history.slice(startIndex), { $eve: "stream.ended" }];
    return route.fulfill({
      contentType: "application/x-ndjson",
      headers: {
        "x-eve-stream-version": "27",
        "x-eve-stream-format": "ndjson",
        "x-eve-stream-tail-index": String(history.length - 1),
      },
      body: lines.map((line) => JSON.stringify(line)).join("\n") + "\n",
    });
  });
  const cdp = await page.context().newCDPSession(page);
  const entry = new URL(server.browserUrl);
  entry.searchParams.set("layout", "project");
  await page.goto(entry.href);
  await page.getByRole("button", { name: "Open traces dashboard" }).click();
  await page.getByRole("button", { name: "Memory lookup 1" }).waitFor();
  const dashboard = page.getByRole("tab", { name: "Traces", exact: true });

  async function measure(stage) {
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(done)),
        ),
    );
    await cdp.send("HeapProfiler.collectGarbage");
    globalThis.gc?.();
    const { usedSize, backingStorageSize, embedderHeapUsedSize } =
      await cdp.send("Runtime.getHeapUsage");
    const { nodes } = await cdp.send("Memory.getDOMCounters");
    const mib = (bytes) => Number((bytes / 1048576).toFixed(2));
    console.log(
      JSON.stringify({
        stage,
        browserJsMiB: mib(usedSize),
        browserBackingMiB: mib(backingStorageSize),
        browserEmbedderMiB: mib(embedderHeapUsedSize),
        domNodes: nodes,
        serverJsMiB: mib(process.memoryUsage().heapUsed),
      }),
    );
  }

  await measure("trace dashboard");
  for (let index = 1; index <= traceCount; index++) {
    const name = `Memory lookup ${index}`;
    await dashboard.click();
    const response = page.waitForResponse((item) =>
      new URL(item.url()).pathname.endsWith("/traces/" + hex(index, 32)),
    );
    await page.getByRole("button", { name, exact: true }).click();
    assert.equal((await response).status(), 200);
    await page.getByRole("button", { name: "Open in tab" }).click();
    await page.getByRole("heading", { name, exact: true }).waitFor();
  }
  await measure("six trace tabs, last visible");
  await dashboard.click();
  await measure("six trace tabs, all hidden");
  for (let index = 1; index <= traceCount; index++)
    await page
      .getByRole("button", {
        name: `Close Memory lookup ${index}`,
        exact: true,
      })
      .click();
  await measure("trace tabs closed");

  for (let index = 1; index <= chatCount; index++) {
    await page.getByRole("button", { name: "New tab", exact: true }).click();
    await page
      .locator(`button[data-session-id="wrun_memory_${index}"]`)
      .click();
    const chat = page.getByRole("tabpanel", {
      name: `Playground ${index}`,
      exact: true,
    });
    const replies = chat.getByRole("article", { name: "assistant message" });
    await replies
      .nth(turnsPerChat - 1)
      .getByText("Memory fixture reply")
      .waitFor({ timeout: 8000 });
    assert.equal(await replies.count(), turnsPerChat);
  }
  await measure("three chat tabs, last visible");
  await dashboard.click();
  await measure("three chat tabs, all hidden");
  for (let index = 1; index <= chatCount; index++)
    await page
      .getByRole("button", { name: `Close Playground ${index}`, exact: true })
      .click();
  await measure("chat tabs closed");
} finally {
  await browser?.close();
  await server?.close();
  await rm(project, { recursive: true, force: true });
}
