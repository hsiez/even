import React from "react";
import { test, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/user-event";
import { TraceStatus } from "./TraceStatus";

test("never infers success from absent error data", () => {
  const { rerender } = render(<TraceStatus />);
  expect(screen.getByText("Completion unknown")).toBeVisible();
  rerender(<TraceStatus errorCount={0} />);
  expect(screen.getByText("Completion unknown")).toBeVisible();
  rerender(<TraceStatus complete errorCount={2} />);
  expect(screen.getByText("Errors recorded")).toBeVisible();
});
test("error-evidence mode distinguishes zero recorded errors from unavailable status without claiming completion", () => {
  const { rerender } = render(
    <TraceStatus mode="errors" errorCount={0} complete />,
  );
  expect(screen.getByText("No recorded errors")).toHaveAttribute(
    "data-state",
    "unknown",
  );
  rerender(<TraceStatus mode="errors" errorCount={3} />);
  expect(screen.getByText("Errors recorded")).toHaveAttribute(
    "data-state",
    "error",
  );
  rerender(<TraceStatus mode="errors" />);
  expect(screen.getByText("Status unavailable")).toBeVisible();
});
