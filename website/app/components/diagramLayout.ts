import type { DiagramConnector, DiagramNode } from "./diagramScenarios";
import { layoutIsometricGrid } from "./isometricGrid";

export type Point = [x: number, y: number];
export type Box = {
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
};

export type DiagramPlacement = Record<DiagramNode | "eveLensArea", Point>;
export type DiagramScene = {
  boxes: Record<DiagramNode, Box>;
  floorTiles: string;
  grid: string;
  links: string[];
  order?: DiagramNode[];
};

export const unit = 8;
export const cellSize = 4 * unit;
export const platformSize: Point = [15, 14];
export const eveLensAreaSize: Point = [10, 8];
export const nodeSizes: Record<DiagramNode, [Point, number]> = {
  index: [[2, 2], 4],
  files: [[5, 2], 6],
  server: [[3, 2], 4],
  browser: [[4, 0.5], 10],
  runtime: [[3, 3], 2.5],
};

export const defaultPlacement: DiagramPlacement = {
  browser: [6, 13.5],
  runtime: [2, 0],
  server: [9, 9],
  files: [8, 1],
  index: [5, 8],
  eveLensArea: [3, 6],
};

function boxInCells(
  [column, row]: Point,
  [columns, rows]: Point,
  height: number,
): Box {
  return {
    x: column * cellSize,
    y: row * cellSize,
    width: columns * cellSize,
    depth: rows * cellSize,
    height: height * unit,
  };
}

export const platform = boxInCells([0, 0], platformSize, 5);

export function diagramBoxes(placement: DiagramPlacement) {
  const nodes = Object.keys(nodeSizes) as DiagramNode[];
  return Object.fromEntries(
    nodes.map((node) => [
      node,
      boxInCells(placement[node], ...nodeSizes[node]),
    ]),
  ) as Record<DiagramNode, Box>;
}

export function diagramFloorTiles([tileColumn, tileRow]: Point) {
  const [columns, rows] = eveLensAreaSize;
  const inset = cellSize / 24;
  const size = cellSize - 2 * inset;
  return Array.from({ length: columns * rows }, (_, index) => {
    const column = tileColumn + (index % columns);
    const row = tileRow + Math.floor(index / columns);
    const x = column * cellSize + inset;
    const y = row * cellSize + inset;
    return `M ${x} ${y} h ${size} v ${size} h ${-size} Z`;
  }).join(" ");
}

const boxes = diagramBoxes(defaultPlacement);
const { browser, runtime, server, files, index } = boxes;
const serverColumn = server.x + cellSize;
const serverBack: Point = [serverColumn, server.y];
const serverBrowserPort: Point = [server.x, server.y + server.depth - unit / 2];
const runtimePort: Point = [
  runtime.x + 2 * cellSize,
  runtime.y + runtime.depth,
];
const filesPort: Point = [serverColumn, files.y + files.depth];
const junction: Point = [serverColumn, filesPort[1] + cellSize];
const runtimeBend: Point = [runtimePort[0], junction[1]];
const browserPort: Point = [serverBrowserPort[0], browser.y];
const indexLane = index.y + cellSize;
const indexBendColumn = server.x - cellSize;

export const defaultRoutes = layoutIsometricGrid<DiagramConnector>(
  platform,
  cellSize,
  {
    browser: { points: [browserPort, serverBrowserPort] },
    runtime: { points: [serverBack, junction, runtimeBend, runtimePort] },
    files: { points: [serverBack, filesPort] },
    index: {
      points: [
        [server.x, server.y + cellSize],
        [indexBendColumn, server.y + cellSize],
        [indexBendColumn, indexLane],
        [index.x + index.width, indexLane],
      ],
    },
    recording: { points: [runtimePort, runtimeBend, junction, filesPort] },
  },
);

export const defaultScene: DiagramScene = {
  boxes,
  floorTiles: diagramFloorTiles(defaultPlacement.eveLensArea),
  grid: defaultRoutes.grid,
  links: [
    ...(["browser", "files", "index"] as const).flatMap((id) => {
      const route = defaultRoutes.connectors.get(id);
      return route ? [route.forward] : [];
    }),
    `M ${junction[0]} ${junction[1]} H ${runtimeBend[0]} V ${runtimePort[1]}`,
  ],
};
