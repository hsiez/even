import React from "react";
import { test, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CellOverflow } from "./CellOverflow";
import { measureTextRanges, segmentGraphemes } from "../textMeasurement";

test("masking preserves semantic children and exposes the full label once", () => {
  const { rerender } = render(
    <button>
      <CellOverflow>
        <time dateTime="2026-11-14">Inspect 👩🏽‍💻 deployment</time>
      </CellOverflow>
    </button>,
  );
  expect(screen.getByRole("button")).toHaveAccessibleName(
    "Inspect 👩🏽‍💻 deployment",
  );
  expect(screen.getByText("Inspect 👩🏽‍💻 deployment")).toHaveAttribute(
    "datetime",
    "2026-11-14",
  );
  expect(screen.getByText("…")).toHaveAttribute("aria-hidden", "true");
  rerender(
    <button>
      <CellOverflow>Updated é label</CellOverflow>
    </button>,
  );
  expect(screen.getByRole("button")).toHaveAccessibleName("Updated é label");
  expect(screen.queryByText("Inspect 👩🏽‍💻 deployment")).toBeNull();
});

test("measures a complete grapheme across styled text nodes", () => {
  const { container } = render(
    <span>
      Read <strong>e</strong>
      {"\u0301"} notes
    </span>,
  );
  const label = container.firstElementChild;
  const createRange = document.createRange.bind(document);
  const selectedText = vi.fn();
  const ranges = vi.spyOn(document, "createRange").mockImplementation(() => {
    const range = createRange();
    range.getBoundingClientRect = () => {
      selectedText(range.toString());
      return { width: range.toString().length };
    };
    return range;
  });
  try {
    const measure = measureTextRanges(label);
    const { index, segment } = Array.from(
      segmentGraphemes(label.textContent),
    ).find(({ index }) => index === "Read ".length);
    expect(segment).toBe("e\u0301");
    expect(measure(index, index + segment.length)).toEqual({ width: 2 });
    expect(selectedText).toHaveBeenCalledWith("e\u0301");
  } finally {
    ranges.mockRestore();
  }
});
