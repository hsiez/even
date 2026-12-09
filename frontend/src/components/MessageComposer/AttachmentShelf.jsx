import React, { useCallback, useRef, useState } from "react";

import { projectAttachmentShelf } from "./attachmentShelfLayout";

function paintShelf(viewport, layout) {
  const { offset, card, collapseWidth } = projectAttachmentShelf(
    layout,
    layout.direction * viewport.scrollLeft,
  );
  const fadeWidth = Math.min(collapseWidth, 3 * layout.spineWidth);
  layout.items.forEach((item, index) => {
    const { left, width } = card(index);
    const opacity = Math.max(
      0,
      Math.min(1, 1 + (width - collapseWidth) / fadeWidth),
    );
    item.style.setProperty(
      "--attachment-position",
      `${layout.direction * left}px`,
    );
    item.style.setProperty("--attachment-width", `${width}px`);
    item.style.setProperty("--attachment-content-opacity", opacity);
    item.toggleAttribute("data-spine", width < collapseWidth);
    item.toggleAttribute("data-hidden", width < 1);
  });
  return offset;
}

export function AttachmentShelf({ count, children }) {
  const layout = useRef(null);
  const scrolling = useRef(false);
  const scrollMotion = useRef({ offset: 0, direction: 0 });
  const settling = useRef(false);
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
    if (!settling.current) return;
    settling.current = false;
    scrollMotion.current.direction = 0;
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
          scrollMotion.current = { offset: 0, direction: 0 };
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
        scrollMotion.current.offset = paintShelf(viewport, layout.current);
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
        const viewport = event.currentTarget;
        scrolling.current = "onscrollend" in viewport;
        if (!tooltipsPaused) setTooltipsPaused(true);
        const current = layout.current;
        if (!current) return;
        const offset = paintShelf(viewport, current);
        const direction = Math.sign(offset - scrollMotion.current.offset);
        if (direction) scrollMotion.current = { offset, direction };
      }}
      onScrollEnd={(event) => {
        scrolling.current = false;
        const direction = scrollMotion.current.direction;
        scrollMotion.current.direction = 0;
        const wasSettling = settling.current;
        settling.current = false;
        const current = layout.current;
        const viewport = event.currentTarget;
        if (
          wasSettling ||
          !current ||
          viewport.contains(document.activeElement)
        )
          return;
        const { snapOffset } = projectAttachmentShelf(
          current,
          current.direction * viewport.scrollLeft,
        );
        const target = snapOffset(direction);
        if (target === undefined) return;
        settling.current = true;
        const reduceMotion = matchMedia(
          "(prefers-reduced-motion: reduce)",
        ).matches;
        viewport.scrollTo({
          left: current.direction * target,
          behavior: reduceMotion ? "auto" : "smooth",
        });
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
      <div className="even-composer-attachment-track">
        <ul className="even-composer-attachments" aria-label="Attachments">
          {children(tooltipsPaused)}
        </ul>
      </div>
    </div>
  );
}
