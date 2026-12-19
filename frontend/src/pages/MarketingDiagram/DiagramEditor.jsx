import React, { useMemo, useRef, useState } from "react";
import { Button } from "../../components/Button/Button";
import { CopyButton } from "../../components/CopyButton/CopyButton";
import { Select } from "../../components/Select/Select";
import { MachineDiagramSvg } from "../../../../website/app/components/MachineDiagramSvg";
import {
  cellSize,
  defaultPlacement,
} from "../../../../website/app/components/diagramLayout";
import { editorScene, moveDiagramPart } from "./diagramEditorLayout";
import "../../../../website/app/demo.css";
import "./diagramEditor.css";

const parts = [
  { value: "browser", label: "Browser" },
  { value: "server", label: "Polka" },
  { value: "index", label: "SQLite" },
  { value: "runtime", label: "Eve runtime" },
  { value: "files", label: "Filesystem" },
  { value: "eveLensArea", label: "Eve Lens area and components" },
];

const nudges = [
  { symbol: "↖", label: "Move one column back", offset: [-1, 0] },
  { symbol: "↘", label: "Move one column forward", offset: [1, 0] },
  { symbol: "↗", label: "Move one row back", offset: [0, -1] },
  { symbol: "↙", label: "Move one row forward", offset: [0, 1] },
];

function floorPoint(event, transform) {
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(transform);
}

export function DiagramEditor() {
  const [placement, setPlacement] = useState(defaultPlacement);
  const [selection, setSelection] = useState("browser");
  const drag = useRef(null);
  const scene = useMemo(() => editorScene(placement), [placement]);
  const [column, row] = placement[selection];

  function startDrag(event) {
    if (event.button !== 0 || drag.current) return;
    const part = event.target.closest("[data-diagram-part]")?.dataset
      .diagramPart;
    const svg = event.currentTarget;
    const matrix = svg.querySelector("[data-diagram-plane]")?.getScreenCTM();
    if (!part || !matrix) return;

    const transform = matrix.inverse();
    const origin = floorPoint(event, transform);
    svg.setPointerCapture(event.pointerId);
    drag.current = {
      part,
      pointerId: event.pointerId,
      placement,
      transform,
      origin,
      columnOffset: 0,
      rowOffset: 0,
    };
    setSelection(part);
  }

  function moveDrag(event) {
    const current = drag.current;
    if (current?.pointerId !== event.pointerId) return;
    const point = floorPoint(event, current.transform);
    const columns = Math.round((point.x - current.origin.x) / cellSize);
    const rows = Math.round((point.y - current.origin.y) / cellSize);
    if (columns === current.columnOffset && rows === current.rowOffset) return;

    current.columnOffset = columns;
    current.rowOffset = rows;
    const next = moveDiagramPart(current.placement, current.part, [
      columns,
      rows,
    ]);
    if (next) setPlacement(next);
  }

  function finishDrag(event) {
    if (drag.current?.pointerId !== event.pointerId) return;
    moveDrag(event);
    drag.current = null;
  }

  function cancelDrag(event) {
    if (drag.current?.pointerId !== event.pointerId) return;
    setPlacement(drag.current.placement);
    drag.current = null;
  }

  return (
    <section className="diagram-editor" aria-label="Diagram layout editor">
      <p>
        Drag components to reposition them on the grid. Drag the gray tiles to
        move the Eve Lens group.
      </p>
      <div className="diagram-editor-controls">
        <Select
          label="Move"
          className="diagram-editor-select"
          options={parts}
          value={selection}
          onValueChange={setSelection}
        />
        <div
          className="diagram-editor-nudges"
          role="group"
          aria-label="Move by one cell"
        >
          {nudges.map(({ symbol, label, offset }) => {
            const next = moveDiagramPart(placement, selection, offset);
            return (
              <Button
                key={label}
                aria-label={label}
                size="compact"
                disabled={!next || next === placement}
                onClick={() => setPlacement(next)}
              >
                {symbol}
              </Button>
            );
          })}
        </div>
        <output aria-label="Position in cells">
          Column {column}, row {row}
        </output>
        <div className="diagram-editor-actions">
          <Button size="compact" onClick={() => setPlacement(defaultPlacement)}>
            Reset layout
          </Button>
          <CopyButton
            variant="secondary"
            value={JSON.stringify(placement, null, 2)}
            label="Copy layout"
          />
        </div>
      </div>
      <MachineDiagramSvg
        scene={scene}
        selection={selection}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
      />
    </section>
  );
}
