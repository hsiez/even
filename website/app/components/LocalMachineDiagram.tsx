import type { ReactNode } from "react";
import { layoutIsometricGrid } from "./isometricGrid";

type Point = [x: number, y: number];
type Box = {
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
};

const diagonal = Math.sqrt(3) / 2;
const unit = 8;
const cellSize = 4 * unit;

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

const platform = boxInCells([0, 0], [15, 14], 5);
const browser = boxInCells([2, 11.5], [4, 0.5], 10);
const runtime = boxInCells([9, 10], [4, 3], 6);
const server = boxInCells([5, 5], [3, 2], 5);
const files = boxInCells([9, 1], [5, 2], 5);
const searchIndex = boxInCells([1, 5], [2, 2], 4);
const serverRight = server.x + server.width;
const serverLane = server.y + cellSize;
const runtimePort = runtime.x + runtime.width / 2;
const filesPort = files.x + 2 * cellSize;
const layout = layoutIsometricGrid(platform, cellSize, [
  { from: browser, to: server, axis: "y", lane: server.x },
  {
    points: [
      [serverRight, serverLane],
      [runtimePort, serverLane],
      [runtimePort, runtime.y],
    ],
  },
  {
    points: [
      [serverRight, server.y],
      [filesPort, server.y],
      [filesPort, files.y + files.depth],
    ],
  },
  { from: server, to: searchIndex, axis: "x" },
]);

function project(x: number, y: number, elevation = 0): Point {
  return [398 + (x - y) * diagonal, 74 + (x + y) / 2 - elevation];
}

function points(...vertices: Point[]) {
  return vertices.map(([x, y]) => `${x},${y}`).join(" ");
}

function topPlane(x: number, y: number, elevation: number) {
  const [left, top] = project(x, y, elevation);
  return `matrix(${diagonal} 0.5 ${-diagonal} 0.5 ${left} ${top})`;
}

function frontPlane(x: number, y: number, elevation: number) {
  const [left, top] = project(x, y, elevation);
  return `matrix(${diagonal} 0.5 0 1 ${left} ${top})`;
}

function Cuboid({
  box,
  title,
  detail,
  children,
  base = false,
}: {
  box: Box;
  title: string;
  detail?: string;
  children?: ReactNode;
  base?: boolean;
}) {
  const { x, y, width, depth, height } = box;
  const bottom = base ? -height : 0;
  const top = base ? 0 : height;
  const far = project(x, y, top);
  const right = project(x + width, y, top);
  const near = project(x + width, y + depth, top);
  const left = project(x, y + depth, top);
  const lowerLeft = project(x, y + depth, bottom);
  const lowerNear = project(x + width, y + depth, bottom);
  const lowerRight = project(x + width, y, bottom);

  return (
    <g className={base ? "reader-diagram-base" : "reader-diagram-box"}>
      <polygon
        className="reader-diagram-front"
        points={points(left, near, lowerNear, lowerLeft)}
      />
      <polygon
        className="reader-diagram-side"
        points={points(near, right, lowerRight, lowerNear)}
      />
      <polygon
        className="reader-diagram-top"
        points={points(far, right, near, left)}
      />
      <g transform={topPlane(x, y, top)}>{children}</g>
      <g transform={frontPlane(x, y + depth, top)}>
        <text
          className="reader-diagram-title"
          x={base ? 24 : 12}
          y={detail ? 19 : 25}
        >
          {title}
        </text>
        {detail && (
          <text className="reader-diagram-detail" x="12" y="34">
            {detail}
          </text>
        )}
      </g>
    </g>
  );
}

function DatabaseCylinder({ box, title }: { box: Box; title: string }) {
  const { x, y, width, depth, height } = box;
  const radius = width / 2;
  const [centerX, bottomY] = project(x + radius, y + depth / 2);
  const topY = bottomY - height;
  const radiusX = radius * diagonal * Math.SQRT2;
  const radiusY = radius * Math.SQRT1_2;
  const leftX = centerX - radiusX;
  const rightX = centerX + radiusX;
  const labelY = (topY + bottomY) / 2;

  return (
    <g className="reader-diagram-box">
      <defs>
        <path
          id="reader-diagram-sqlite-label-arc"
          d={`M ${leftX} ${labelY} A ${radiusX} ${radiusY} 0 0 0 ${rightX} ${labelY}`}
        />
      </defs>
      <path
        className="reader-diagram-side"
        d={`M ${leftX} ${topY} V ${bottomY}
          A ${radiusX} ${radiusY} 0 0 0 ${rightX} ${bottomY} V ${topY} Z`}
      />
      <ellipse
        className="reader-diagram-top"
        cx={centerX}
        cy={topY}
        rx={radiusX}
        ry={radiusY}
      />
      <text
        className="reader-diagram-cylinder-label"
        dominantBaseline="central"
        textAnchor="middle"
      >
        <textPath href="#reader-diagram-sqlite-label-arc" startOffset="50%">
          {title}
        </textPath>
      </text>
    </g>
  );
}

function BrowserWindow({ box }: { box: Box }) {
  const { x, y, width, depth, height } = box;
  const radius = 4;
  const toolbarHeight = 16;
  const backRight = width + depth;
  const tangentInset = radius * (1 - Math.SQRT1_2);
  const nearTopLeft = `${tangentInset} ${tangentInset}`;
  const farTopLeft = `${tangentInset + depth} ${tangentInset - depth}`;
  const nearBottomRight = `${width - tangentInset} ${height - tangentInset}`;
  const farBottomRight = `${backRight - tangentInset} ${height - tangentInset - depth}`;
  const corner = `A ${radius} ${radius} 0 0`;

  return (
    <g
      className="reader-diagram-box reader-diagram-browser"
      transform={frontPlane(x, y + depth, height)}
    >
      <path
        className="reader-diagram-top"
        d={`M ${nearTopLeft} L ${farTopLeft} ${corner} 1 ${depth + radius} ${-depth}
          H ${backRight - radius} L ${width - radius} 0 H ${radius}
          ${corner} 0 ${nearTopLeft} Z`}
      />
      <path
        className="reader-diagram-browser-corner"
        d={`M ${width - radius} 0 L ${backRight - radius} ${-depth}
          ${corner} 1 ${backRight} ${radius - depth} L ${width} ${radius}
          ${corner} 0 ${width - radius} 0 Z`}
      />
      <path
        className="reader-diagram-side"
        d={`M ${width} ${radius} L ${backRight} ${radius - depth}
          V ${height - depth - radius} ${corner} 1 ${farBottomRight}
          L ${nearBottomRight} ${corner} 0 ${width} ${height - radius} Z`}
      />
      <path
        className="reader-diagram-browser-outline"
        d={`M ${nearTopLeft} L ${farTopLeft} ${corner} 1 ${depth + radius} ${-depth}
          H ${backRight - radius} ${corner} 1 ${backRight} ${radius - depth}
          V ${height - depth - radius} ${corner} 1 ${farBottomRight} L ${nearBottomRight}`}
      />
      <path
        className="reader-diagram-browser-seams"
        d={`M ${width - radius} 0 L ${backRight - radius} ${-depth}
          M ${width} ${radius} L ${backRight} ${radius - depth}`}
      />
      <rect
        className="reader-diagram-front"
        width={width}
        height={height}
        rx={radius}
      />
      <path
        className="reader-diagram-browser-toolbar"
        d={`M 0 ${toolbarHeight} V ${radius} ${corner} 1 ${radius} 0 H ${width - radius}
          ${corner} 1 ${width} ${radius} V ${toolbarHeight} Z`}
      />
      <rect
        className="reader-diagram-browser-outline"
        width={width}
        height={height}
        rx={radius}
      />
      <circle className="reader-diagram-browser-close" cx="9" cy="8" r="3" />
      <circle
        className="reader-diagram-browser-minimize"
        cx="18"
        cy="8"
        r="3"
      />
      <circle className="reader-diagram-browser-expand" cx="27" cy="8" r="3" />
      <text
        className="reader-diagram-window-label"
        x={width / 2}
        y={(toolbarHeight + height) / 2}
        dominantBaseline="central"
        textAnchor="middle"
      >
        Even UI
      </text>
    </g>
  );
}

export function LocalMachineDiagram() {
  return (
    <figure className="reader-machine">
      <svg
        className="reader-diagram"
        viewBox="0 60 828 530"
        role="img"
        aria-label="Isometric diagram of the local machine"
        aria-describedby="reader-diagram-caption"
      >
        <Cuboid box={platform} title="Local machine" base>
          <path className="reader-diagram-grid" d={layout.grid} />
        </Cuboid>
        <g className="reader-diagram-links" transform={topPlane(0, 0, 0)}>
          <path d={layout.connectors} />
        </g>
        <DatabaseCylinder box={searchIndex} title="SQLite" />
        <Cuboid box={files} title="Filesystem" detail="Eve trace files" />
        <Cuboid box={server} title="Polka" detail="Local API" />
        <BrowserWindow box={browser} />
        <Cuboid box={runtime} title="Eve" detail="Agent runtime" />
      </svg>
      <figcaption id="reader-diagram-caption">
        The browser runs the Even UI and connects to the Polka server over
        localhost. The server relays chat to Eve, reads Eve’s trace files, and
        keeps a SQLite search index.
      </figcaption>
    </figure>
  );
}
