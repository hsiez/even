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
  { offset: 128, edge: 0, direction: 1, expected: 188.48 },
  { offset: 114, edge: 4, direction: -1, expected: 53.52 },
])(
  "settles an edge card at the collapse threshold ($offset)",
  ({ offset, edge, direction, expected }) => {
    const shelf = projectAttachmentShelf(layout, offset);
    expect(shelf.card(edge).width).toBeCloseTo(64);
    const target = shelf.snapOffset();
    expect(target).toBeCloseTo(expected);
    expect(Math.sign(target - offset)).toBe(direction);
    expect(Math.abs(target - offset)).toBeLessThanOrEqual(64);
    const settled = projectAttachmentShelf(layout, target);
    expect(settled.card(edge).width).toBeLessThanOrEqual(12);
    expect(settled.snapOffset()).toBeUndefined();
  },
);

test.each([0, 115, 127, 185, 242])(
  "leaves scroll position %i when no edge card needs to finish collapsing",
  (offset) => {
    expect(projectAttachmentShelf(layout, offset).snapOffset()).toBeUndefined();
  },
);
