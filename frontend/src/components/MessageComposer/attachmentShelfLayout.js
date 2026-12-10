export function projectAttachmentShelf(layout, scrollOffset) {
  const {
    items,
    width,
    inset = 0,
    cardWidth,
    gap,
    spineWidth,
    trackWidth,
  } = layout;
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
  const activationWidth = Math.min(cardWidth, 10 * spineWidth);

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

  function displayPosition(position) {
    if (position < startRail) {
      return (
        inset +
        position -
        Math.min(inset, startRail) * (1 - position / startRail)
      );
    }
    if (position > endRail) {
      const extent = width - endRail;
      return (
        inset +
        position +
        (Math.min(inset, extent) * (position - endRail)) / extent
      );
    }
    return inset + position;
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

  function snapOffset(direction) {
    if (!direction || activationWidth === cardWidth) return;
    const dock = (distance) =>
      Math.max(distance - maxRail, distance / (1 + scale));
    const forward = direction > 0;
    const rail = forward ? startRail : endRail;
    const index = Math.floor((offset + rail) / stride);
    const hinge = forward
      ? dock(index * stride + cardWidth)
      : maxScroll - dock(trackWidth - index * stride);
    const target = Math.max(
      0,
      Math.min(maxScroll, hinge + direction * spineWidth),
    );
    const distance = direction * (target - offset);
    if (
      index < items.length &&
      direction * (hinge - offset) > 1 &&
      distance > 1 &&
      distance <= activationWidth &&
      card(index).width <= activationWidth
    ) {
      return target;
    }
  }

  return { offset, card, collapseWidth, displayPosition, snapOffset };
}
