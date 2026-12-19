import React, { useCallback, useRef, useState } from "react";
import { classes } from "../presentation";

export function ResizeHandle({
  value = 0,
  min = 0,
  max = 100,
  edge = "end",
  orientation = "vertical",
  measure,
  getValue,
  onValueChange,
  onValueCommit,
  className,
  onKeyDown,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  onBlur,
  onClick,
  ref,
  ...props
}) {
  const horizontal = orientation === "horizontal";
  const drag = useRef(null);
  const [resizing, setResizing] = useState(false);
  const [measured, setMeasured] = useState();
  const attach = useCallback(
    (node) => {
      if (!node) return;
      const release = typeof ref === "function" ? ref(node) : undefined;
      if (ref && typeof ref !== "function") ref.current = node;
      const detach = () => {
        if (typeof release === "function") release();
        else if (typeof ref === "function") ref(null);
        else if (ref) ref.current = null;
      };
      if (!measure) return detach;
      const update = () => {
        const next = measure(node);
        const snapshot = { value: next.value, min: next.min, max: next.max };
        setMeasured((previous) =>
          previous?.value === next.value &&
          previous?.min === next.min &&
          previous?.max === next.max
            ? previous
            : snapshot,
        );
        return next;
      };
      const initial = update();
      const observer =
        typeof ResizeObserver === "undefined"
          ? null
          : new ResizeObserver(update);
      initial.elements?.forEach((element) => observer?.observe(element));
      return () => {
        observer?.disconnect();
        const current = drag.current;
        drag.current = null;
        if (current)
          onValueChange?.(current.value, { element: node, reason: "cancel" });
        detach();
      };
    },
    [measure, onValueChange, ref],
  );
  const bounds = measured ?? { value, min, max };
  function read(element) {
    return (
      measure?.(element) ?? { value: getValue?.(element) ?? value, min, max }
    );
  }
  function change(element, next, reason) {
    const current = read(element);
    const requested = Math.min(current.max, Math.max(current.min, next));
    onValueChange?.(requested, { element, reason });
    return requested;
  }
  function stop(element) {
    const current = drag.current;
    drag.current = null;
    setResizing(false);
    if (current && element.hasPointerCapture?.(current.pointerId))
      element.releasePointerCapture(current.pointerId);
    return current;
  }
  function cancel(element) {
    const current = stop(element);
    if (current) change(element, current.value, "cancel");
  }
  function direction(element) {
    return (
      (!horizontal && getComputedStyle(element).direction === "rtl" ? -1 : 1) *
      (edge === "start" ? -1 : 1)
    );
  }
  return (
    <div
      {...props}
      className={classes("eve-lens-resize-handle", className)}
      ref={attach}
      role="separator"
      tabIndex={0}
      aria-orientation={orientation}
      aria-valuemin={Math.round(bounds.min)}
      aria-valuemax={Math.round(bounds.max)}
      aria-valuenow={Math.round(bounds.value)}
      aria-valuetext={`${Math.round(bounds.value)} pixels`}
      data-resizing={resizing || undefined}
      onClick={(event) => {
        onClick?.(event);
        event.stopPropagation();
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.isPrimary === false ||
          drag.current
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.focus({ preventScroll: true });
        drag.current = {
          pointerId: event.pointerId,
          position: horizontal ? event.clientY : event.clientX,
          value: read(event.currentTarget).value,
          direction: direction(event.currentTarget),
        };
        event.currentTarget.setPointerCapture(event.pointerId);
        setResizing(true);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        const current = drag.current;
        if (
          event.defaultPrevented ||
          !current ||
          current.pointerId !== event.pointerId
        )
          return;
        const position = horizontal ? event.clientY : event.clientX;
        change(
          event.currentTarget,
          current.value + (position - current.position) * current.direction,
          "drag",
        );
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        if (!drag.current || drag.current.pointerId !== event.pointerId) return;
        const next = read(event.currentTarget).value;
        const current = stop(event.currentTarget);
        if (next !== current.value) onValueCommit?.(next);
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        if (drag.current?.pointerId === event.pointerId)
          cancel(event.currentTarget);
      }}
      onLostPointerCapture={(event) => {
        onLostPointerCapture?.(event);
        if (drag.current?.pointerId === event.pointerId)
          cancel(event.currentTarget);
      }}
      onBlur={(event) => {
        onBlur?.(event);
        cancel(event.currentTarget);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented) return;
        const current = read(event.currentTarget);
        const step = event.shiftKey ? 32 : 8;
        let next;
        if (event.key === (horizontal ? "ArrowUp" : "ArrowLeft"))
          next = current.value - step * direction(event.currentTarget);
        if (event.key === (horizontal ? "ArrowDown" : "ArrowRight"))
          next = current.value + step * direction(event.currentTarget);
        if (event.key === "Home") next = current.min;
        if (event.key === "End") next = current.max;
        if (event.key === "Escape" && drag.current) {
          event.preventDefault();
          event.stopPropagation();
          cancel(event.currentTarget);
          return;
        }
        if (next === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        const result = change(event.currentTarget, next, "keyboard");
        onValueCommit?.(result);
      }}
    />
  );
}
