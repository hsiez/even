import React from "react";
import { expect, test } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { TraceHeader } from "./TraceHeader";
import { tracePageTrace } from "../../test/traceViewerFixtures";

test("keeps the status beside the title and abbreviated IDs with the metrics", () => {
  render(<TraceHeader trace={tracePageTrace} />);
  expect(
    screen.getByRole("heading", { name: tracePageTrace.label }),
  ).toBeVisible();
  expect(screen.getByText("Errors recorded")).toBeVisible();
  const stats = within(screen.getByLabelText("Trace stats"));
  expect(stats.queryByText("Errors recorded")).toBeNull();
  expect(stats.getByText("4.80 s")).toBeVisible();
  expect(stats.getByLabelText(/^Recorded steps:/)).toHaveTextContent(
    /[0-9] steps?$/,
  );
  expect(stats.getByLabelText(/^Input tokens:/)).toHaveTextContent(
    /^[\d,]+ tok in$/,
  );
  expect(stats.getByLabelText(/^Output tokens:/)).toHaveTextContent(
    /^[\d,]+ tok out$/,
  );
  expect(stats.getByLabelText(/^Cost:/)).toHaveTextContent(/^\$/);
  expect(stats.getByText("session").parentElement).toHaveTextContent(
    /^session fixt…port/,
  );
  expect(stats.getByText("trace").parentElement).toHaveTextContent(
    /^trace 1111…1111/,
  );
  expect(
    stats.getByRole("button", { name: "Copy session ID fixt…port" }),
  ).not.toHaveAttribute("title");
  expect(
    stats.getByRole("button", { name: "Copy trace ID 1111…1111" }),
  ).not.toHaveAttribute("title");
});
