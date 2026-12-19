import React, { useCallback, useState } from "react";
import { ResizeHandle } from "./ResizeHandle";
import { paneMeasurements, previewPaneSize } from "./paneSizing";
import { Button } from "../Button/Button";
import "./ResizeHandle.stories.css";

export default { title: "Primitives/ResizeHandle", component: ResizeHandle };

function measure(handle) {
  const root = handle.closest(".eve-lens-resize-story");
  return paneMeasurements(
    root,
    root.querySelector(".eve-lens-resize-story-primary"),
    root.querySelector(".eve-lens-resize-story-secondary"),
  );
}
function Example({ edge = "end" }) {
  const [width, setWidth] = useState();
  const preview = useCallback(
    (value, { element, reason }) => {
      previewPaneSize(
        element.closest(".eve-lens-resize-story"),
        "--example-pane-width",
        reason === "cancel" ? width : value,
      );
    },
    [width],
  );
  return (
    <>
      <p>
        Drag the divider, or focus it and use Left/Right, Shift+Left/Right, Home
        or End. Escape cancels an active drag. Fixture layout only.
      </p>
      <Button onClick={() => setWidth(undefined)}>Reset width</Button>
      <div
        role="region"
        aria-label="Resizable pane example"
        tabIndex={0}
        className="eve-lens-resize-story-scroll"
      >
        <div
          className="eve-lens-resize-story"
          style={
            width === undefined
              ? undefined
              : { "--example-pane-width": `${width}px` }
          }
          data-edge={edge}
        >
          <div className="eve-lens-resize-story-primary">Adjustable pane</div>
          <ResizeHandle
            aria-label="Resize example pane"
            edge={edge}
            measure={measure}
            onValueChange={preview}
            onValueCommit={(value) => setWidth(value)}
          />
          <div className="eve-lens-resize-story-secondary">Remaining pane</div>
        </div>
      </div>
    </>
  );
}

export const Default = { render: () => <Example /> };
export const StartEdge = { render: () => <Example edge="start" /> };
