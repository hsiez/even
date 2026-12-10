import { expect, test } from "vitest";
import { projectAttachmentShelf } from "./attachmentShelfLayout";

const layout = {
  items: Array(5),
  width: 750,
  cardWidth: 192,
  gap: 8,
  spineWidth: 8,
  trackWidth: 992,
};

test.each([
  { offset: 112, edge: 0, direction: 1, expected: 188.48 },
  { offset: 130, edge: 4, direction: -1, expected: 53.52 },
])(
  "settles an edge card at the collapse threshold ($offset)",
  ({ offset, edge, direction, expected }) => {
    const shelf = projectAttachmentShelf(layout, offset);
    expect(shelf.card(edge).width).toBeCloseTo(80);
    expect(shelf.collapseWidth).toBe(64);
    const target = shelf.snapOffset(direction);
    expect(target).toBeCloseTo(expected);
    expect(Math.sign(target - offset)).toBe(direction);
    expect(Math.abs(target - offset)).toBeLessThanOrEqual(80);
    const settled = projectAttachmentShelf(layout, target);
    expect(settled.card(edge).width).toBeLessThanOrEqual(12);
    expect(settled.snapOffset(direction)).toBeUndefined();
  },
);

test.each([0, 111, 185, 242])(
  "leaves scroll position %i when no edge card needs to finish collapsing",
  (offset) => {
    expect(
      projectAttachmentShelf(layout, offset).snapOffset(1),
    ).toBeUndefined();
  },
);

test("follows the scroll direction when both edges qualify", () => {
  const shelf = projectAttachmentShelf(layout, 120);
  expect(shelf.card(0).width).toBeLessThan(80);
  expect(shelf.card(4).width).toBeLessThan(80);
  expect(shelf.snapOffset(1)).toBeCloseTo(188.48);
  expect(shelf.snapOffset(-1)).toBeCloseTo(53.52);
  expect(shelf.snapOffset(0)).toBeUndefined();
});

test("ignores an eligible card at the opposite edge", () => {
  const shelf = projectAttachmentShelf(layout, 111);
  expect(shelf.snapOffset(-1)).toBeCloseTo(53.52);
  expect(shelf.snapOffset(1)).toBeUndefined();
});

test("only the compressed edge extends into the composer inset", () => {
  const padded = { ...layout, inset: 8 };
  const start = projectAttachmentShelf(padded, 0);
  expect(start.displayPosition(0)).toBe(8);
  expect(start.displayPosition(192)).toBe(200);
  expect(start.displayPosition(layout.width)).toBe(766);

  const end = projectAttachmentShelf(padded, 242);
  expect(end.displayPosition(0)).toBe(0);
  expect(end.displayPosition(layout.width)).toBe(758);

  const middle = projectAttachmentShelf(padded, 120);
  expect(middle.snapOffset(1)).toBeCloseTo(188.48);
  expect(middle.snapOffset(-1)).toBeCloseTo(53.52);
});
