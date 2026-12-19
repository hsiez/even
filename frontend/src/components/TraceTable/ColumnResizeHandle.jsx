import React from "react";
import { ResizeHandle } from "../ResizeHandle/ResizeHandle";

export function ColumnResizeHandle({ column, tableId, onResize }) {
  return (
    <ResizeHandle
      className="eve-lens-column-resizer"
      aria-label={`Resize ${column.label} column`}
      aria-controls={tableId}
      value={column.width}
      min={column.min}
      max={column.max}
      getValue={(element) =>
        element.closest("th").getBoundingClientRect().width || column.width
      }
      onValueChange={(value) => onResize(value)}
    />
  );
}
