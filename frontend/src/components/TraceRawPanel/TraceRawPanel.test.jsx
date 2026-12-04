import React from "react";
import { test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TraceRawPanel } from "./TraceRawPanel";
import { serializeValue } from "../AttributeList/AttributeList";

test("registers delayed JSON and replaces the content node when the selected span changes", () => {
  const contentRef = React.createRef();
  const first = { spanId: "first", attributes: {} };
  const { rerender, unmount } = render(
    <TraceRawPanel span={first} loading contentRef={contentRef} />,
  );
  expect(contentRef.current).toBeNull();
  rerender(<TraceRawPanel span={first} contentRef={contentRef} />);
  const original = contentRef.current;
  expect(original.tagName).toBe("PRE");
  rerender(
    <TraceRawPanel span={{ spanId: "second" }} contentRef={contentRef} />,
  );
  expect(contentRef.current).not.toBe(original);
  expect(JSON.parse(contentRef.current.textContent).spanId).toBe("second");
  unmount();
  expect(contentRef.current).toBeNull();
});
test("preserves the complete supplied record and copies JSON without interpreting payload strings", async () => {
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const span = {
    spanId: "x",
    startTimeNs: 1795200000000000001n,
    unknown: { nested: [true, null, 3] },
    attributes: { result: '{"code":"<script>text</script>"}' },
  };
  render(<TraceRawPanel span={span} />);
  const pre = screen.getByRole("region", { name: "raw span JSON content" });
  expect(screen.queryByRole("heading")).toBeNull();
  expect(screen.getByText("JSON", { exact: true })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Raw" })).toBeNull();
  expect(
    screen.getByRole("button", { name: "Copy raw span JSON" }).textContent,
  ).toBe("");
  expect(pre.textContent).toBe(serializeValue(span));
  expect(JSON.parse(pre.textContent).attributes.result).toBe(
    span.attributes.result,
  );
  expect(document.querySelector("script")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Copy raw span JSON" }));
  expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
    serializeValue(span),
  );
});
test("folds nested objects and arrays by pointer and keyboard while copying the raw span", async () => {
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  const messages = [
    { role: "user", parts: [{ type: "text", content: "hi".repeat(2048) }] },
  ];
  const instructions = [{ type: "text", content: "Answer briefly." }];
  const tools = [{ name: "lookup", parameters: { type: "object" } }];
  const span = {
    spanId: "messages",
    attributes: {
      "gen_ai.input.messages": JSON.stringify(messages),
      "gen_ai.output.messages": "{incomplete",
      "gen_ai.system_instructions": JSON.stringify(instructions),
      "gen_ai.tool.definitions": JSON.stringify(tools),
      "fixture.literal": '{"message":"leave as text"}',
    },
  };
  render(<TraceRawPanel span={span} />);
  const pre = screen.getByRole("region", { name: "raw span JSON content" });
  expect(JSON.parse(pre.textContent).attributes).toEqual({
    ...span.attributes,
    "gen_ai.input.messages": messages,
    "gen_ai.system_instructions": instructions,
    "gen_ai.tool.definitions": tools,
  });
  const systemInstructions = screen.getByRole("button", {
    name: "Toggle attributes.gen_ai.system_instructions",
    exact: true,
  });
  const toolParameters = screen.getByRole("button", {
    name: "Toggle attributes.gen_ai.tool.definitions[0].parameters",
    exact: true,
  });
  await user.click(systemInstructions);
  expect(systemInstructions).toHaveAttribute("aria-expanded", "false");
  await user.click(toolParameters);
  expect(toolParameters).toHaveAttribute("aria-expanded", "false");
  const array = screen.getByRole("button", {
    name: "Toggle attributes.gen_ai.input.messages",
    exact: true,
  });
  const item = screen.getByRole("button", {
    name: "Toggle attributes.gen_ai.input.messages[0]",
    exact: true,
  });
  const content = screen.getByText(
    JSON.stringify(messages[0].parts[0].content),
  );
  expect(content).toBeVisible();
  item.focus();
  await user.keyboard("{Enter}");
  expect(item).toHaveFocus();
  expect(item).toHaveAttribute("aria-expanded", "false");
  expect(content).not.toBeVisible();
  await user.click(array);
  expect(array).toHaveAttribute("aria-expanded", "false");
  expect(item).not.toBeVisible();
  await user.click(screen.getByRole("button", { name: "Copy raw span JSON" }));
  expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
    serializeValue(span),
  );
  await user.click(array);
  expect(item).toBeVisible();
  expect(item).toHaveAttribute("aria-expanded", "false");
  await user.click(item);
  expect(content).toBeVisible();
  expect(screen.queryByRole("button", { name: "Raw" })).toBeNull();
});
test("shows loading/error/empty states and delegates retry", async () => {
  const user = userEvent.setup(),
    retry = vi.fn();
  const { rerender } = render(<TraceRawPanel />);
  expect(screen.getByText(/Select a span in/)).toBeVisible();
  rerender(<TraceRawPanel loading />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading span");
  rerender(<TraceRawPanel error="Trace is gone" onRetry={retry} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Trace is gone");
  await user.click(screen.getByRole("button", { name: "Retry" }));
  expect(retry).toHaveBeenCalledOnce();
});
test("shows selected-span duration and usage in the JSON header, preserving missing, partial and zero counts", () => {
  const span = {
    spanId: "model",
    startTimeNs: "0",
    endTimeNs: "500000000",
    attributes: {
      "gen_ai.usage.input_tokens": 128,
      "gen_ai.usage.output_tokens": 42,
    },
  };
  const { rerender } = render(<TraceRawPanel span={span} />);
  const metrics = screen.getByRole("group", { name: "Selected span metrics" });
  expect(metrics).toHaveTextContent("500 ms 170 tokens");
  rerender(<TraceRawPanel span={{ ...span, attributes: {} }} />);
  expect(metrics).toHaveTextContent("500 ms");
  expect(metrics).not.toHaveTextContent("tokens");
  rerender(
    <TraceRawPanel span={span} tokenUsage={{ count: 128, partial: true }} />,
  );
  expect(metrics).toHaveTextContent("≥128 tokens");
  rerender(
    <TraceRawPanel span={span} tokenUsage={{ count: 0, partial: false }} />,
  );
  expect(metrics).toHaveTextContent("0 tokens");
  rerender(<TraceRawPanel span={{ spanId: "unknown" }} />);
  expect(
    screen.getByRole("group", { name: "Selected span metrics" }),
  ).toHaveTextContent("Unknown duration");
});
