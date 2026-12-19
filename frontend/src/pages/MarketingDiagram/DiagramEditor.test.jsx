import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { Tooltip } from "../../components/Tooltip/Tooltip";
import {
  defaultPlacement,
  defaultScene,
} from "../../../../website/app/components/diagramLayout";
import { DiagramEditor } from "./DiagramEditor";
import { editorScene, moveDiagramPart } from "./diagramEditorLayout";

test("nudging the browser updates its grid coordinates and reset restores them", async () => {
  const user = userEvent.setup();
  render(
    <Tooltip.Provider>
      <DiagramEditor />
    </Tooltip.Provider>,
  );
  const position = screen.getByLabelText("Position in cells");
  expect(position).toHaveTextContent("Column 6, row 13.5");
  await user.click(screen.getByRole("button", { name: "Move one row back" }));
  expect(position).toHaveTextContent("Column 6, row 12.5");
  await user.click(screen.getByRole("button", { name: "Reset layout" }));
  expect(position).toHaveTextContent("Column 6, row 13.5");
});

test("moving the tiled area carries Eve Lens's components and reroutes the connectors", () => {
  const placement = moveDiagramPart(defaultPlacement, "eveLensArea", [1, -1]);
  expect(placement).toMatchObject({
    eveLensArea: [4, 5],
    browser: [7, 12.5],
    server: [10, 8],
    index: [6, 7],
    runtime: defaultPlacement.runtime,
    files: defaultPlacement.files,
  });
  const scene = editorScene(placement);
  expect(scene.links).toHaveLength(4);
  expect(scene.links).not.toEqual(defaultScene.links);
  expect(scene.floorTiles).not.toBe(defaultScene.floorTiles);
});

test("placement clamps to the platform and rejects overlapping components", () => {
  expect(moveDiagramPart(defaultPlacement, "browser", [0, 10]).browser).toEqual(
    [6, 13.5],
  );
  expect(moveDiagramPart(defaultPlacement, "browser", [3, -3])).toBeUndefined();
});
