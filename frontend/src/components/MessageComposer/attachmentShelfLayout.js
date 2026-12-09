export function projectAttachmentShelf(layout, scrollOffset) {
  const { items, width, cardWidth, gap, spineWidth, trackWidth } = layout;
  const maxScroll = trackWidth - width;
  const offset = Math.max(0, Math.min(maxScroll, scrollOffset));
  const stride = cardWidth + gap;
  const spineStride = spineWidth + gap / 2;
  const compression = spineStride / stride;
  const scale = compression / (1 - compression);
  const maxRail = Math.min(3 * spineStride, width / 4);
  const startRail = Math.min(maxRail, offset * scale);
  const endRail = width - Math.min(maxRail, (maxScroll - offset) * scale);
  const collapseWidth = Math.min(cardWidth, 8 * spineWidth);

  function project(position) {
    const point = position - offset;
    if (point < startRail) {
      return Math.max(0, startRail + (point - startRail) * compression);
    }
    if (point > endRail) {
      return Math.min(width, endRail + (point - endRail) * compression);
    }
    return point;
  }

  function card(index) {
    const start = index * stride;
    const end = start + cardWidth;
    const left = project(start);
    const right = project(end);
    const size = right - left;
    const insetStart = index
      ? Math.min(
          size / 4,
          Math.max(0, gap / 4 - (left - project(start - gap)) / 2),
        )
      : 0;
    const insetEnd =
      index < items.length - 1
        ? Math.min(
            size / 4,
            Math.max(0, gap / 4 - (project(end + gap) - right) / 2),
          )
        : 0;
    return { left: left + insetStart, width: size - insetStart - insetEnd };
  }

  function snapOffset() {
    if (collapseWidth === cardWidth) return;
    const dock = (distance) =>
      Math.max(distance - maxRail, distance / (1 + scale));
    const first = Math.floor((offset + startRail) / stride);
    const last = Math.floor((offset + endRail) / stride);
    const candidates = [
      {
        index: first,
        hinge: dock(first * stride + cardWidth),
        direction: 1,
      },
      {
        index: last,
        hinge: maxScroll - dock(trackWidth - last * stride),
        direction: -1,
      },
    ];

    let closest;
    for (const { index, hinge, direction } of candidates) {
      const target = Math.max(
        0,
        Math.min(maxScroll, hinge + direction * spineWidth),
      );
      const distance = direction * (target - offset);
      if (
        index < items.length &&
        direction * (hinge - offset) > 1 &&
        distance > 1 &&
        distance <= collapseWidth &&
        card(index).width <= collapseWidth &&
        (!closest || distance < closest.distance)
      ) {
        closest = { target, distance };
      }
    }
    return closest?.target;
  }

  return { card, collapseWidth, snapOffset };
}
