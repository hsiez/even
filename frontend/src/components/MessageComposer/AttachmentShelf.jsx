import React, { useCallback, useRef, useState } from "react";

const maxSpines = 3;

function readSpineCounts(row) {
  if (
    row.children.length < 2 ||
    row.scrollWidth <= row.parentElement.clientWidth
  ) {
    return [0, 0];
  }

  const stride = Math.max(
    1,
    Math.abs(row.children[1].offsetLeft - row.children[0].offsetLeft),
  );
  const maxScroll = row.scrollWidth - row.clientWidth;
  const offset = Math.min(maxScroll, Math.abs(Math.round(row.scrollLeft)));
  return [offset, maxScroll - offset].map((distance) =>
    Math.min(maxSpines, Math.ceil(distance / stride)),
  );
}

export function AttachmentShelf({ count, children }) {
  const [spines, setSpines] = useState([0, 0]);
  const previous = useRef(spines);

  const measure = useCallback((row) => {
    const next = readSpineCounts(row);
    if (next[0] !== previous.current[0] || next[1] !== previous.current[1]) {
      previous.current = next;
      setSpines(next);
    }
  }, []);

  const attachRow = useCallback(
    (row) => {
      if (!row || !count) return;
      measure(row);
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(() => measure(row));
      observer.observe(row);
      return () => observer.disconnect();
    },
    [count, measure],
  );

  return (
    <div
      className="even-composer-attachment-shelf"
      data-overflow={spines.some(Boolean) || undefined}
    >
      <div className="even-composer-attachment-spines" aria-hidden="true">
        {Array.from({ length: spines[0] }, (_, index) => (
          <span key={index} />
        ))}
      </div>
      <ul
        ref={attachRow}
        className="even-composer-attachments"
        aria-label="Attachments"
        onScroll={(event) => measure(event.currentTarget)}
      >
        {children}
      </ul>
      <div className="even-composer-attachment-spines" aria-hidden="true">
        {Array.from({ length: spines[1] }, (_, index) => (
          <span key={index} />
        ))}
      </div>
    </div>
  );
}
