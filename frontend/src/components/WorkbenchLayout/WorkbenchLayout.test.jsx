import React from "react";
import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/user-event";
import { WorkbenchLayout } from "./WorkbenchLayout";

test("exposes one main landmark beside an inspector", () => {
  render(
    <WorkbenchLayout inspector={<aside aria-label="Details">Span</aside>}>
      Results
    </WorkbenchLayout>,
  );
  expect(
    screen.getByRole("main", { name: "Trace workbench" }),
  ).toHaveTextContent("Results");
  expect(screen.getByRole("complementary", { name: "Details" })).toBeVisible();
});
