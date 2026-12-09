import React, { useCallback, useRef, useState } from "react";

function paintShelf(viewport, layout) {
  const { items, width, cardWidth, gap, spineWidth, trackWidth, direction } =
    layout;
  const maxScroll = trackWidth - width;
  const offset = Math.max(
    0,
    Math.min(maxScroll, direction * viewport.scrollLeft),
  );
  const stride = cardWidth + gap;
  const spineStride = spineWidth + gap / 2;
  const compression = spineStride / stride;
  const scale = compression / (1 - compression);
  const maxRail = Math.min(3 * spineStride, width / 4);
  const startRail = Math.min(maxRail, offset * scale);
  const endRail = width - Math.min(maxRail, (maxScroll - offset) * scale);
  const readableWidth = Math.min(cardWidth, 6 * spineWidth);
  const fadeWidth = Math.min(readableWidth, 3 * spineWidth);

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

  items.forEach((item, index) => {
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
    const visibleWidth = size - insetStart - insetEnd;
    const opacity = Math.max(
      0,
      Math.min(1, 1 + (visibleWidth - readableWidth) / fadeWidth),
    );
    item.style.setProperty(
      "--attachment-position",
      `${direction * (left + insetStart)}px`,
    );
    item.style.setProperty("--attachment-width", `${visibleWidth}px`);
    item.style.setProperty("--attachment-content-opacity", opacity);
    item.toggleAttribute("data-spine", visibleWidth < readableWidth);
    item.toggleAttribute("data-hidden", visibleWidth < 1);
  });
}

export function AttachmentShelf({ count, children }) {
  const layout = useRef(null);
  const scrolling = useRef(false);
  const pointer = useRef(null);
  const [tooltipsPaused, setTooltipsPaused] = useState(false);

  function trackPointer({ clientX, clientY }) {
    const previous = pointer.current;
    if (previous?.x === clientX && previous?.y === clientY) return;
    pointer.current = { x: clientX, y: clientY };
    if (tooltipsPaused && !scrolling.current) {
      setTooltipsPaused(false);
    }
  }

  const attachViewport = useCallback(
    (viewport) => {
      if (!viewport || !count) return;
      const track = viewport.firstElementChild;
      const row = track.firstElementChild;

      function measure() {
        const items = Array.from(row.children);
        if (!items.length) return;
        const width = viewport.clientWidth;
        const gap = Number.parseFloat(getComputedStyle(row).columnGap);
        const spineWidth = Number.parseFloat(
          getComputedStyle(viewport).scrollPaddingInlineStart,
        );
        const cardWidth = Math.min(
          width,
          Number.parseFloat(getComputedStyle(items[0]).flexBasis),
        );
        const trackWidth = Math.ceil(items.length * (cardWidth + gap) - gap);
        const collapses = cardWidth > spineWidth && trackWidth > width;

        row.toggleAttribute("data-collapsible", collapses);
        if (!collapses) {
          layout.current = null;
          track.style.removeProperty("--attachment-track-width");
          row.style.removeProperty("--attachment-viewport-width");
          return;
        }

        layout.current = {
          items,
          width,
          cardWidth,
          gap,
          spineWidth,
          trackWidth,
          direction: getComputedStyle(viewport).direction === "rtl" ? -1 : 1,
        };
        track.style.setProperty("--attachment-track-width", `${trackWidth}px`);
        row.style.setProperty("--attachment-viewport-width", `${width}px`);
        paintShelf(viewport, layout.current);
      }

      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(viewport);
      return () => observer.disconnect();
    },
    [count],
  );

  return (
    <div
      className="even-composer-attachment-shelf"
      ref={attachViewport}
      onScroll={(event) => {
        scrolling.current = "onscrollend" in event.currentTarget;
        if (!tooltipsPaused) setTooltipsPaused(true);
        if (layout.current) paintShelf(event.currentTarget, layout.current);
      }}
      onScrollEnd={() => {
        scrolling.current = false;
      }}
      onPointerMove={trackPointer}
      onFocus={(event) => {
        const current = layout.current;
        const card = event.target.closest("li");
        if (!current || !card?.hasAttribute("data-spine")) return;
        const viewport = event.currentTarget;
        const index = current.items.indexOf(card);
        const center =
          index * (current.cardWidth + current.gap) + current.cardWidth / 2;
        viewport.scrollLeft =
          current.direction * Math.max(0, center - current.width / 2);
        paintShelf(viewport, current);
      }}
    >
      <div className="even-composer-attachment-track">
        <ul className="even-composer-attachments" aria-label="Attachments">
          {children(tooltipsPaused)}
        </ul>
      </div>
    </div>
  );
}
