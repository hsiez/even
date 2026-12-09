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
  { offset: 144, edge: 0, direction: 1 },
  { offset: 98, edge: 4, direction: -1 },
])(
  "settles an edge card at the collapse threshold ($offset)",
  ({ offset, edge, direction }) => {
    const shelf = projectAttachmentShelf(layout, offset);
    expect(shelf.card(edge).width).toBeCloseTo(48);
    const target = shelf.snapOffset();
    expect(Math.sign(target - offset)).toBe(direction);
    expect(Math.abs(target - offset)).toBeLessThanOrEqual(48);
    const settled = projectAttachmentShelf(layout, target);
    expect(settled.card(edge).width).toBeLessThanOrEqual(12);
    expect(settled.snapOffset()).toBeUndefined();
  },
);

test.each([0, 100, 143, 185, 242])(
  "leaves scroll position %i when no edge card needs to finish collapsing",
  (offset) => {
    expect(projectAttachmentShelf(layout, offset).snapOffset()).toBeUndefined();
  },
);
