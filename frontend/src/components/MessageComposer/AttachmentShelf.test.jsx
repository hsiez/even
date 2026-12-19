import React from "react";
import { expect, test, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AttachmentShelf } from "./AttachmentShelf";

test("starts settling during scroll and does not recapture the same spine after interruption", () => {
  let measure;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback) {
        measure = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({ matches: false }));

  try {
    render(
      <AttachmentShelf count={5}>
        {() =>
          ["A", "B", "C", "D", "E"].map((name) => <li key={name}>{name}</li>)
        }
      </AttachmentShelf>,
    );
    const row = screen.getByRole("list", { name: "Attachments" });
    const viewport = row.closest(".eve-lens-composer-attachment-shelf");
    Object.defineProperty(viewport, "clientWidth", { value: 758 });
    viewport.onscrollend = null;
    viewport.scrollTo = vi.fn();
    viewport.style.scrollPaddingInlineStart = "8px";
    row.style.columnGap = "8px";
    row.style.paddingInlineStart = "4px";
    row.firstElementChild.style.flexBasis = "192px";
    measure();

    fireEvent.pointerMove(viewport, { clientX: 20, clientY: 10 });
    expect(viewport).not.toHaveAttribute("data-scroll-hover-paused");
    viewport.scrollLeft = 111;
    fireEvent.scroll(viewport);
    expect(viewport.scrollTo).not.toHaveBeenCalled();
    expect(viewport).toHaveAttribute("data-scroll-hover-paused");
    fireEvent.pointerMove(viewport, { clientX: 30, clientY: 10 });
    expect(viewport).toHaveAttribute("data-scroll-hover-paused");

    viewport.scrollLeft = 112;
    fireEvent.scroll(viewport);
    expect(viewport.scrollTo).toHaveBeenCalledWith({
      left: 188.48,
      behavior: "smooth",
    });

    fireEvent.wheel(viewport);
    expect(viewport.scrollTo).toHaveBeenLastCalledWith({
      left: 112,
      behavior: "instant",
    });
    fireEvent(viewport, new Event("scrollend"));
    fireEvent.pointerMove(viewport, { clientX: 30, clientY: 10 });
    expect(viewport).toHaveAttribute("data-scroll-hover-paused");
    fireEvent.pointerMove(viewport, { clientX: 31, clientY: 10 });
    expect(viewport).not.toHaveAttribute("data-scroll-hover-paused");
    viewport.scrollLeft = 120;
    fireEvent.scroll(viewport);
    expect(viewport.scrollTo).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
});
