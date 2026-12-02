import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { LoadingState } from "./LoadingState";

test("announces a labeled load and keeps placeholder shapes out of the accessibility tree", () => {
  const { rerender } = render(
    <LoadingState label="Loading results…" appearance="table" />,
  );
  expect(screen.getByRole("status")).toHaveTextContent("Loading results…");
  expect(screen.queryByRole("table")).toBeNull();
  rerender(<LoadingState appearance="code" />);
  expect(screen.queryByRole("status")).toBeNull();
});
