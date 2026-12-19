import React, { useCallback, useRef, useState } from "react";

import { projectAttachmentShelf } from "./attachmentShelfLayout";

function paintShelf(viewport, layout) {
  const projection = projectAttachmentShelf(
    layout,
    layout.direction * viewport.scrollLeft,
  );
  const { card, collapseWidth, displayPosition } = projection;
  const fadeWidth = Math.min(collapseWidth, 3 * layout.spineWidth);
  layout.items.forEach((item, index) => {
    const { left, width } = card(index);
    const start = displayPosition(left);
    const end = displayPosition(left + width);
    const opacity = Math.max(
      0,
      Math.min(1, 1 + (width - collapseWidth) / fadeWidth),
    );
    item.style.setProperty(
      "--attachment-position",
      `${layout.direction * start}px`,
    );
    item.style.setProperty("--attachment-width", `${end - start}px`);
    item.style.setProperty("--attachment-content-opacity", opacity);
    item.toggleAttribute("data-spine", width < collapseWidth);
    item.toggleAttribute("data-hidden", width < 1);
  });
  return projection;
}

export function AttachmentShelf({ count, children }) {
  const layout = useRef(null);
  const scrolling = useRef(false);
  const scrollMotion = useRef({ offset: 0, snapped: false, settling: false });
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

  function interruptSettle({ currentTarget: viewport }) {
    const motion = scrollMotion.current;
    if (!motion.settling) return;
    motion.settling = false;
    viewport.scrollTo({ left: viewport.scrollLeft, behavior: "instant" });
  }

  const attachViewport = useCallback(
    (viewport) => {
      if (!viewport || !count) return;
      const track = viewport.firstElementChild;
      const row = track.firstElementChild;

      function measure() {
        const items = Array.from(row.children);
        if (!items.length) return;
        const viewportWidth = viewport.clientWidth;
        const rowStyle = getComputedStyle(row);
        const inset = Number.parseFloat(rowStyle.paddingInlineStart) || 0;
        const width = Math.max(0, viewportWidth - 2 * inset);
        const gap = Number.parseFloat(rowStyle.columnGap);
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
          scrollMotion.current = { offset: 0, snapped: false, settling: false };
          track.style.removeProperty("--attachment-track-width");
          row.style.removeProperty("--attachment-viewport-width");
          return;
        }

        layout.current = {
          items,
          width,
          inset,
          cardWidth,
          gap,
          spineWidth,
          trackWidth,
          direction: getComputedStyle(viewport).direction === "rtl" ? -1 : 1,
        };
        track.style.setProperty(
          "--attachment-track-width",
          `${trackWidth + 2 * inset}px`,
        );
        row.style.setProperty(
          "--attachment-viewport-width",
          `${viewportWidth}px`,
        );
        scrollMotion.current.offset = paintShelf(
          viewport,
          layout.current,
        ).offset;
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
      className="eve-lens-composer-attachment-shelf"
      data-scroll-hover-paused={tooltipsPaused || undefined}
      ref={attachViewport}
      onScroll={(event) => {
        const viewport = event.currentTarget;
        scrolling.current = "onscrollend" in viewport;
        if (!tooltipsPaused) setTooltipsPaused(true);
        const current = layout.current;
        if (!current) return;
        const { offset, snapOffset } = paintShelf(viewport, current);
        const motion = scrollMotion.current;
        const previousOffset = motion.offset;
        motion.offset = offset;
        if (
          !scrolling.current ||
          motion.snapped ||
          viewport.contains(document.activeElement)
        )
          return;
        const direction = Math.sign(offset - previousOffset);
        const target = snapOffset(direction);
        if (
          target === undefined ||
          projectAttachmentShelf(current, previousOffset).snapOffset(
            direction,
          ) === target
        )
          return;
        motion.snapped = true;
        motion.settling = true;
        const reduceMotion = matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        viewport.scrollTo({
          left: current.direction * target,
          behavior: reduceMotion ? "auto" : "smooth",
        });
      }}
      onScrollEnd={() => {
        scrolling.current = false;
        scrollMotion.current.snapped = false;
        scrollMotion.current.settling = false;
      }}
      onWheel={interruptSettle}
      onPointerDown={interruptSettle}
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
      <div className="eve-lens-composer-attachment-track">
        <ul className="eve-lens-composer-attachments" aria-label="Attachments">
          {children(tooltipsPaused)}
        </ul>
      </div>
    </div>
  );
}
