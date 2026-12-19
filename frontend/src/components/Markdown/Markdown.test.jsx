import React from "react";
import { expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Markdown } from "./Markdown";
import { markdownExample } from "./fixtures";

test("typesets headings, emphasis, nested lists, code, tables and read-only task lists", () => {
  render(<Markdown>{markdownExample}</Markdown>);
  expect(
    screen.getByRole("heading", { level: 1, name: "What I can help with" }),
  ).toBeVisible();
  expect(screen.getByText("Work with files").tagName).toBe("STRONG");
  expect(screen.getByText("Run shell commands").closest("li")).not.toBeNull();
  expect(
    screen.getByText("Keep the useful references.").closest("ul").parentElement
      .tagName,
  ).toBe("LI");
  expect(screen.getByText("npm test").tagName).toBe("CODE");
  expect(screen.getByRole("region", { name: "Code block" })).toHaveTextContent(
    'const result = await agent.send("Inspect the latest run");',
  );
  expect(
    within(screen.getByRole("region", { name: "Markdown table" })).getByRole(
      "columnheader",
      { name: "Operation" },
    ),
  ).toBeVisible();
  expect(screen.getAllByRole("checkbox")).toHaveLength(2);
  for (const checkbox of screen.getAllByRole("checkbox"))
    expect(checkbox).toBeDisabled();
});

test("keeps safe links keyboard accessible while blocking executable markup, URLs and remote images", () => {
  const { container } = render(
    <Markdown>
      {
        '[Docs](https://eve.dev/docs)\n\n[Unsafe](javascript:alert)\n\n[Data](data:text/html,unsafe)\n\n![Diagram](https://example.com/remote.png)\n\n<script>alert("unsafe")</script>\n\n<iframe src="https://example.com"></iframe>'
      }
    </Markdown>,
  );
  expect(screen.getByRole("link", { name: "Docs" })).toHaveAttribute(
    "href",
    "https://eve.dev/docs",
  );
  expect(screen.getByRole("link", { name: "Docs" })).toHaveAttribute(
    "rel",
    "noopener noreferrer",
  );
  expect(screen.queryByRole("link", { name: "Unsafe" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Data" })).toBeNull();
  expect(container.querySelector("script, iframe, img")).toBeNull();
  expect(screen.getByText("Image: Diagram")).toBeVisible();
});

test("updates incomplete streamed Markdown in place and preserves literal code", () => {
  const { rerender, container } = render(
    <Markdown>{"**Starting\n\n```js\nconst"}</Markdown>,
  );
  expect(screen.getByText("**Starting")).toBeVisible();
  const codeRegion = screen.getByRole("region", { name: "Code block" });
  rerender(
    <Markdown>
      {'**Starting**\n\n```js\nconst text = "<b>literal</b>";\n```'}
    </Markdown>,
  );
  expect(screen.getByRole("region", { name: "Code block" })).toBe(codeRegion);
  expect(screen.getByText("Starting").tagName).toBe("STRONG");
  expect(codeRegion).toHaveTextContent("<b>literal</b>");
  expect(container.querySelector("b")).toBeNull();
});

test("footnotes stay within their own message when several replies reuse the same reference", () => {
  const value = "A reference[^1].\n\n[^1]: Supporting detail.";
  const { container } = render(
    <>
      <Markdown>{value}</Markdown>
      <Markdown>{value}</Markdown>
    </>,
  );
  const messages = container.querySelectorAll(".eve-lens-markdown");
  const ids = [...messages].map((message) => {
    const reference = message.querySelector("a[data-footnote-ref]");
    const id = decodeURIComponent(reference.getAttribute("href").slice(1));
    expect(
      [...message.querySelectorAll("[id]")].some((node) => node.id === id),
    ).toBe(true);
    return id;
  });
  expect(ids[0]).not.toBe(ids[1]);
});

test("a Markdown link title appears as a keyboard hint without a native tooltip", async () => {
  const user = userEvent.setup();
  render(
    <Markdown>{'[Docs](https://eve.dev/docs "Read the guide")'}</Markdown>,
  );
  const link = screen.getByRole("link", { name: "Docs" });
  expect(link).not.toHaveAttribute("title");
  expect(link).toHaveAccessibleDescription("Read the guide");
  await user.tab();
  expect(await screen.findByText("Read the guide")).toBeVisible();
});
