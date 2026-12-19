import {
  memo,
  useId,
  type CSSProperties,
  type ReactNode,
  type SVGProps,
} from "react";
import { SearchIcon } from "../../../frontend/src/components/icons";
import type { DiagramBeat, DiagramNode } from "./diagramScenarios";
import {
  cellSize,
  defaultScene,
  platform,
  unit,
  type Box,
  type DiagramPlacement,
  type DiagramScene,
  type Point,
} from "./diagramLayout";

const diagonal = Math.sqrt(3) / 2;
export const viewBox = { x: 0, y: 60, width: 828, height: 530 };

export function project(x: number, y: number, elevation = 0): Point {
  return [398 + (x - y) * diagonal, 74 + (x + y) / 2 - elevation];
}

function points(...vertices: Point[]) {
  return vertices.map(([x, y]) => `${x},${y}`).join(" ");
}

export function topPlane(x: number, y: number, elevation: number) {
  const [left, top] = project(x, y, elevation);
  return `matrix(${diagonal} 0.5 ${-diagonal} 0.5 ${left} ${top})`;
}

function frontPlane(x: number, y: number, elevation: number) {
  const [left, top] = project(x, y, elevation);
  return `matrix(${diagonal} 0.5 0 1 ${left} ${top})`;
}

function Cuboid({
  box,
  children,
  base = false,
  active,
}: {
  box: Box;
  children?: ReactNode;
  base?: boolean;
  active?: boolean;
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
    <g
      className={base ? "eve-lens-diagram-base" : "eve-lens-diagram-box"}
      data-active={active || undefined}
    >
      <polygon
        className="eve-lens-diagram-front"
        points={points(left, near, lowerNear, lowerLeft)}
      />
      <polygon
        className="eve-lens-diagram-side"
        points={points(near, right, lowerRight, lowerNear)}
      />
      <polygon
        className="eve-lens-diagram-top"
        points={points(far, right, near, left)}
      />
      <g transform={topPlane(x, y, top)}>{children}</g>
    </g>
  );
}

export function DiagramSurfaceShade({ id, end }: { id: string; end?: string }) {
  return (
    <linearGradient id={id} className="eve-lens-diagram-surface-shade" x2={end}>
      <stop offset="45%" stopOpacity={0} />
      <stop offset="100%" />
    </linearGradient>
  );
}

export function DatabaseCylinder({
  box,
  active,
  shadeEnd,
}: {
  box: Box;
  active?: boolean;
  shadeEnd?: string;
}) {
  const bodyShade = useId();
  const { x, y, width, depth, height } = box;
  const radius = width / 2;
  const [centerX, bottomY] = project(x + radius, y + depth / 2);
  const topY = bottomY - height;
  const radiusX = radius * diagonal * Math.SQRT2;
  const radiusY = radius * Math.SQRT1_2;
  const leftX = centerX - radiusX;
  const rightX = centerX + radiusX;
  const rimScale = 0.8;
  const lowerOutline = `V ${bottomY} A ${radiusX} ${radiusY} 0 0 1 ${leftX} ${bottomY} Z`;
  return (
    <g
      className="eve-lens-diagram-box eve-lens-diagram-workbench-box"
      data-active={active || undefined}
    >
      <DiagramSurfaceShade id={bodyShade} end={shadeEnd} />
      <path
        className="eve-lens-diagram-enclosure"
        d={`M ${leftX} ${topY}
          A ${radiusX} ${radiusY} 0 0 1 ${rightX} ${topY} ${lowerOutline}`}
      />
      <path
        fill={`url(#${bodyShade})`}
        d={`M ${leftX} ${topY}
          A ${radiusX} ${radiusY} 0 0 0 ${rightX} ${topY} ${lowerOutline}`}
      />
      <ellipse
        className="eve-lens-diagram-cylinder-ring eve-lens-diagram-cylinder-rim"
        cx={centerX}
        cy={topY}
        rx={radiusX * rimScale}
        ry={radiusY * rimScale}
      />
    </g>
  );
}

function enclosurePath(
  { x, y, width, depth, height }: Box,
  radius: number,
  contours?: {
    front: { edge: Point; corners: string };
    backTop: ReturnType<typeof offsetCorner>;
    backBottom: ReturnType<typeof offsetCorner>;
  },
) {
  const upper = [
    [radius / 4, depth - radius / 4],
    [0, depth - radius / 2],
    [0, depth - radius],
    [0, radius],
    [0, 0],
    [radius, 0],
    [width - radius, 0],
    [width - radius / 2, 0],
    [width - radius / 4, radius / 4],
  ].map(([u, v]) => points(project(x + u, y + v, height)));
  const lower = [
    [width - radius / 4, radius / 4],
    [width, radius / 2],
    [width, radius],
    [width, depth - radius],
    [width, depth],
    [width - radius, depth],
    [radius, depth],
    [radius / 2, depth],
    [radius / 4, depth - radius / 4],
  ].map(([u, v]) => points(project(x + u, y + v)));

  if (contours) {
    const { front, backTop, backBottom } = contours;
    const [topEndX, topEndY] = project(x + width - radius, y, height);
    const [edgeX] = front.edge;
    const topControlY = topEndY + (edgeX - topEndX) / (2 * diagonal);
    const [roofX, roofY] = project(x, y, height);
    const [backTopX, backTopY] = backTop.end;
    const joinX = (roofX + backTopX) / 2 + (backTopY - roofY) * diagonal;
    const joinY = roofY + (joinX - roofX) / (2 * diagonal);
    const joinStart: Point = [joinX - radius * diagonal, joinY + radius / 2];
    const joinEnd: Point = [joinX + radius * diagonal, joinY + radius / 2];
    return `M ${points(backTop.start)} ${backTop.path} L ${points(joinStart)}
      Q ${points([joinX, joinY], joinEnd)} L ${upper[6]}
      Q ${edgeX} ${topControlY} ${edgeX} ${topControlY + radius / 2}
      L ${points(front.edge)} ${front.corners}
      L ${points(backBottom.start)} ${backBottom.path} Z`;
  }

  return `M ${upper[0]} Q ${upper[1]} ${upper[2]} L ${upper[3]}
    Q ${upper[4]} ${upper[5]} L ${upper[6]} Q ${upper[7]} ${upper[8]}
    L ${lower[0]} Q ${lower[1]} ${lower[2]} L ${lower[3]} Q ${lower[4]} ${lower[5]}
    L ${lower[6]} Q ${lower[7]} ${lower[8]} Z`;
}

function offsetCorner(
  [start, control, end]: [Point, Point, Point],
  padding: number,
  from: number,
  to: number,
) {
  const direction = Math.sign(to - from);
  const steps = 8;
  const samples = Array.from({ length: steps + 1 }, (_, index) => {
    const t = from + ((to - from) * index) / steps;
    const remaining = 1 - t;
    const dx = remaining * (control[0] - start[0]) + t * (end[0] - control[0]);
    const dy = remaining * (control[1] - start[1]) + t * (end[1] - control[1]);
    const speed = Math.hypot(dx, dy);
    const tangent: Point = [(direction * dx) / speed, (direction * dy) / speed];
    const point: Point = [
      remaining ** 2 * start[0] +
        2 * remaining * t * control[0] +
        t ** 2 * end[0] +
        padding * tangent[1],
      remaining ** 2 * start[1] +
        2 * remaining * t * control[1] +
        t ** 2 * end[1] -
        padding * tangent[0],
    ];
    return { point, tangent };
  });
  const segments = samples.slice(1).map(({ point, tangent }, index) => {
    const previous = samples[index];
    const handle =
      Math.hypot(point[0] - previous.point[0], point[1] - previous.point[1]) /
      3;
    return `C ${points(
      [
        previous.point[0] + handle * previous.tangent[0],
        previous.point[1] + handle * previous.tangent[1],
      ],
      [point[0] - handle * tangent[0], point[1] - handle * tangent[1]],
      point,
    )}`;
  });
  return {
    start: samples[0].point,
    end: samples[steps].point,
    path: segments.join(" "),
  };
}

function Filesystem({
  box,
  active,
  readKey,
  recording,
}: {
  box: Box;
  active?: boolean;
  readKey?: string;
  recording?: boolean;
}) {
  const { x, y, width, depth, height } = box;
  const radius = 2 * unit;
  const folderCount = 8;
  const folderInset = unit / 2;
  const folderEndInset = radius - folderInset;
  const folderWidth = depth - 2 * folderInset;
  const folderHeight = height - unit - folderInset;
  const folderRadius = unit / 2;
  const folderSpacing = (width - 2 * folderEndInset) / (folderCount - 1);
  const folderBottomTangent = folderHeight - folderRadius;
  const folderPoint = (column: number) => (u: number, v: number) =>
    project(x + column, y + depth - folderInset - u, height - folderInset - v);
  const frontFolderPoint = folderPoint(width - folderEndInset);
  const backFolderPoint = folderPoint(folderEndInset);
  const [railX, railY] = project(x + width, y + depth);
  const [folderTangentX, folderTangentY] = frontFolderPoint(
    folderRadius / 4,
    folderHeight - folderRadius / 4,
  );
  const padding =
    (folderTangentX - railX) / 2 + (railY - folderTangentY) * diagonal;
  const rightCorner = offsetCorner(
    [
      frontFolderPoint(folderWidth, folderBottomTangent),
      frontFolderPoint(folderWidth, folderHeight),
      frontFolderPoint(folderWidth - folderRadius, folderHeight),
    ],
    padding,
    0,
    1,
  );
  const leftCorner = offsetCorner(
    [
      frontFolderPoint(0, folderBottomTangent),
      frontFolderPoint(0, folderHeight),
      frontFolderPoint(folderRadius, folderHeight),
    ],
    padding,
    1,
    0.5,
  );
  const backTop = offsetCorner(
    [
      backFolderPoint(0, folderRadius),
      backFolderPoint(0, 0),
      backFolderPoint(folderRadius, 0),
    ],
    padding,
    0,
    1,
  );
  const backBottom = offsetCorner(
    [
      backFolderPoint(0, folderBottomTangent),
      backFolderPoint(0, folderHeight),
      backFolderPoint(folderRadius, folderHeight),
    ],
    padding,
    0.5,
    0,
  );
  const folderPath = `M 0 ${folderBottomTangent} V 4 Q 0 0 4 0 H 16
    Q 18 0 20 2 L 24 6 Q 26 8 28 8 H ${folderWidth - 4}
    Q ${folderWidth} 8 ${folderWidth} 12 V ${folderBottomTangent}
    Q ${folderWidth} ${folderHeight} ${folderWidth - folderRadius} ${folderHeight}
    H ${folderRadius} Q 0 ${folderHeight} 0 ${folderBottomTangent} Z`;
  const folders = Array.from({ length: folderCount }, (_, slot) => ({
    slot,
    motion: recording ? "shifting" : undefined,
  }));
  if (recording) {
    folders[folderCount - 1].motion = "entering";
    folders.unshift({ slot: 0, motion: "leaving" });
  }

  return (
    <g
      className="eve-lens-diagram-box eve-lens-diagram-filesystem"
      data-active={active || undefined}
    >
      <path
        className="eve-lens-diagram-enclosure"
        d={enclosurePath(box, radius, {
          front: {
            edge: rightCorner.start,
            corners: `${rightCorner.path} L ${points(leftCorner.start)} ${leftCorner.path}`,
          },
          backTop,
          backBottom,
        })}
      />
      <g
        key={readKey}
        data-reading={readKey !== undefined || undefined}
        style={
          recording
            ? ({
                "--site-folder-shift-x": `${folderSpacing * diagonal}px`,
                "--site-folder-shift-y": `${folderSpacing / 2}px`,
              } as CSSProperties)
            : undefined
        }
      >
        {folders.map(({ slot, motion }) => {
          const [left, top] = project(
            x + folderEndInset + slot * folderSpacing,
            y + depth - folderInset,
            height - folderInset,
          );
          return (
            <path
              key={motion === "leaving" ? "outgoing" : slot}
              className="eve-lens-diagram-folder"
              data-recording={motion}
              style={{ "--site-folder-index": slot } as CSSProperties}
              transform={`matrix(${diagonal} -0.5 0 1 ${left} ${top})`}
              d={folderPath}
            />
          );
        })}
      </g>
    </g>
  );
}

function ServerRack({ box, active }: { box: Box; active?: boolean }) {
  const enclosureClip = useId();
  const { x, y, width, depth, height } = box;
  const enclosure = enclosurePath(box, unit / 2);
  const lightRadius = unit / 2;
  const slotRadius = unit / 4;
  const slotWidth = 5.5 * unit;
  const inset = (width - 2 * lightRadius - unit - slotWidth) / 2;
  const slotStart = inset + 2 * lightRadius + unit;

  return (
    <g
      className="eve-lens-diagram-box eve-lens-diagram-workbench-box eve-lens-diagram-server"
      data-active={active || undefined}
    >
      <clipPath id={enclosureClip}>
        <path d={enclosure} />
      </clipPath>
      <path className="eve-lens-diagram-enclosure" d={enclosure} />
      <polygon
        className="eve-lens-diagram-server-shade"
        clipPath={`url(#${enclosureClip})`}
        points={points(
          project(x + width, y + depth, height),
          project(x + width, y, height),
          project(x + width, y),
          project(x + width, y + depth),
        )}
      />
      <g transform={frontPlane(x, y + depth - unit / 2, height / 2)}>
        <circle
          className="eve-lens-diagram-server-light"
          cx={inset + lightRadius}
          r={lightRadius}
        />
        <rect
          className="eve-lens-diagram-server-slot"
          x={slotStart}
          y={-slotRadius}
          width={slotWidth}
          height={2 * slotRadius}
          rx={slotRadius}
        />
      </g>
    </g>
  );
}

const chipSpiral: Point[] = [
  [0, 0], [1, 0], [2, 0], [3, 0],
  [3, 1], [3, 2], [3, 3], [2, 3],
  [1, 3], [0, 3], [0, 2], [0, 1],
  [1, 1], [2, 1], [2, 2], [1, 2],
];

function ProcessorChip({ box, active }: { box: Box; active?: boolean }) {
  const { x, y, width, height } = box;
  const coreSize = 2 * cellSize;
  const inset = (width - coreSize) / 2;
  const gridStep = cellSize / 2;
  const cellInset = unit / 8;
  const grid = [1, 2, 3]
    .map((index) => {
      const offset = index * gridStep;
      return `M ${offset} 0 V ${coreSize} M 0 ${offset} H ${coreSize}`;
    })
    .join(" ");

  return (
    <g
      className="eve-lens-diagram-box eve-lens-diagram-chip"
      data-active={active || undefined}
    >
      <path className="eve-lens-diagram-enclosure" d={enclosurePath(box, unit)} />
      <g transform={topPlane(x + inset, y + inset, height)}>
        <rect
          className="eve-lens-diagram-inset eve-lens-diagram-chip-core"
          width={coreSize}
          height={coreSize}
          rx={unit / 2}
        />
        {active && chipSpiral.map(([column, row], index) => (
          <rect
            key={`${column}-${row}`}
            className="eve-lens-diagram-chip-cell"
            x={column * gridStep + cellInset}
            y={row * gridStep + cellInset}
            width={gridStep - 2 * cellInset}
            height={gridStep - 2 * cellInset}
            rx={unit / 4}
            style={{ "--site-chip-step": index } as CSSProperties}
          />
        ))}
        <path className="eve-lens-diagram-chip-grid" d={grid} />
      </g>
    </g>
  );
}

type BrowserChatState = "composing" | "sent";

function BrowserChat({
  width,
  height,
  toolbarHeight,
  sent,
}: Pick<Box, "width" | "height"> & {
  toolbarHeight: number;
  sent: boolean;
}) {
  const bubbleHeight = 1.5 * unit;
  const incomingY = toolbarHeight + unit;
  const composerY = height - unit - bubbleHeight;
  const composerWidth = width - 2 * unit;
  const outgoingWidth = 7 * unit;
  const outgoingX = width - unit - outgoingWidth;
  const outgoingY = composerY - unit - bubbleHeight;

  return (
    <g aria-hidden="true" className="eve-lens-diagram-browser-chat">
      <rect
        className="eve-lens-diagram-chat-message"
        x={unit}
        y={incomingY}
        width={5 * unit}
        height={bubbleHeight}
        rx={unit / 2}
      />
      <rect
        className="eve-lens-diagram-browser-field"
        x={unit}
        y={composerY}
        width={composerWidth}
        height={bubbleHeight}
        rx={unit / 2}
      />
      {!sent && (
        <path d={`M ${2 * unit} ${composerY + bubbleHeight / 2} h ${5 * unit}`} />
      )}
      {sent && (
        <rect
          className="eve-lens-diagram-chat-message eve-lens-diagram-chat-sent"
          x={outgoingX}
          y={outgoingY}
          width={outgoingWidth}
          height={bubbleHeight}
          rx={unit / 2}
        />
      )}
    </g>
  );
}

type BrowserSearchState = "query" | "result";

function BrowserTraceSearch({
  width,
  height,
  toolbarHeight,
  showResult,
}: Pick<Box, "width" | "height"> & {
  toolbarHeight: number;
  showResult: boolean;
}) {
  const iconSize = 5 * unit;
  const centerX = width / 2;
  const centerY = (toolbarHeight + height) / 2;
  const rootY = centerY - 1.5 * unit;
  const leafY = centerY + 1.5 * unit;
  const branches = [centerX - 2.5 * unit, centerX, centerX + 2.5 * unit];
  const [left, , right] = branches;

  return (
    <g
      aria-hidden="true"
      className="eve-lens-diagram-browser-search"
      data-result={showResult || undefined}
    >
      <SearchIcon
        className="eve-lens-diagram-search-icon"
        x={centerX - iconSize / 2}
        y={centerY - iconSize / 2}
        size={iconSize}
      />
      {showResult && (
        <g className="eve-lens-diagram-trace-result">
          <path
            d={`M ${centerX} ${rootY} V ${leafY}
              M ${left} ${leafY} V ${centerY} H ${right} V ${leafY}`}
          />
          <circle cx={centerX} cy={rootY} r={unit / 2} />
          {branches.map((x) => (
            <circle key={x} cx={x} cy={leafY} r={unit / 2} />
          ))}
        </g>
      )}
    </g>
  );
}

function BrowserWindow({
  box,
  active,
  chat,
  search,
}: {
  box: Box;
  active?: boolean;
  chat?: BrowserChatState;
  search?: BrowserSearchState;
}) {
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
      className="eve-lens-diagram-box eve-lens-diagram-workbench-box eve-lens-diagram-browser"
      data-active={active || undefined}
      transform={frontPlane(x, y + depth, height)}
    >
      <path
        className="eve-lens-diagram-top"
        d={`M ${nearTopLeft} L ${farTopLeft} ${corner} 1 ${depth + radius} ${-depth}
          H ${backRight - radius} L ${width - radius} 0 H ${radius}
          ${corner} 0 ${nearTopLeft} Z`}
      />
      <path
        className="eve-lens-diagram-browser-corner"
        d={`M ${width - radius} 0 L ${backRight - radius} ${-depth}
          ${corner} 1 ${backRight} ${radius - depth} L ${width} ${radius}
          ${corner} 0 ${width - radius} 0 Z`}
      />
      <path
        className="eve-lens-diagram-side"
        d={`M ${width} ${radius} L ${backRight} ${radius - depth}
          V ${height - depth - radius} ${corner} 1 ${farBottomRight}
          L ${nearBottomRight} ${corner} 0 ${width} ${height - radius} Z`}
      />
      <path
        className="eve-lens-diagram-browser-outline"
        d={`M ${nearTopLeft} L ${farTopLeft} ${corner} 1 ${depth + radius} ${-depth}
          H ${backRight - radius} ${corner} 1 ${backRight} ${radius - depth}
          V ${height - depth - radius} ${corner} 1 ${farBottomRight} L ${nearBottomRight}`}
      />
      <rect
        className="eve-lens-diagram-front"
        width={width}
        height={height}
        rx={radius}
      />
      <path
        className="eve-lens-diagram-browser-toolbar"
        d={`M 0 ${toolbarHeight} V ${radius} ${corner} 1 ${radius} 0 H ${width - radius}
          ${corner} 1 ${width} ${radius} V ${toolbarHeight} Z`}
      />
      <rect
        className="eve-lens-diagram-browser-outline"
        width={width}
        height={height}
        rx={radius}
      />
      <circle className="eve-lens-diagram-browser-close" cx="9" cy="8" r="3" />
      <circle
        className="eve-lens-diagram-browser-minimize"
        cx="18"
        cy="8"
        r="3"
      />
      <circle className="eve-lens-diagram-browser-expand" cx="27" cy="8" r="3" />
      {search && (
        <BrowserTraceSearch
          width={width}
          height={height}
          toolbarHeight={toolbarHeight}
          showResult={search === "result"}
        />
      )}
      {chat && (
        <BrowserChat
          width={width}
          height={height}
          toolbarHeight={toolbarHeight}
          sent={chat === "sent"}
        />
      )}
    </g>
  );
}

type DiagramPointerEvents = Pick<
  SVGProps<SVGSVGElement>,
  | "onPointerDown"
  | "onPointerMove"
  | "onPointerUp"
  | "onLostPointerCapture"
  | "onPointerCancel"
>;

export const MachineDiagramSvg = memo(function MachineDiagramSvg({
  scene = defaultScene,
  beat,
  beatKey,
  browserChat,
  browserSearch,
  pulsePath,
  highlight,
  selection,
  ...pointerEvents
}: DiagramPointerEvents & {
  scene?: DiagramScene;
  beat?: DiagramBeat;
  beatKey?: string;
  browserChat?: BrowserChatState;
  browserSearch?: BrowserSearchState;
  pulsePath?: string;
  highlight?: DiagramNode;
  selection?: keyof DiagramPlacement;
}) {
  const descriptionId = useId();
  const { boxes, floorTiles, grid, links, order } = scene;
  const frame = pointerEvents.onPointerDown
    ? { ...viewBox, y: 0, height: viewBox.height + viewBox.y }
    : viewBox;
  const active = (node: DiagramNode) => node === highlight;
  const shapes = {
    index: <DatabaseCylinder box={boxes.index} active={active("index")} />,
    files: (
      <Filesystem
        box={boxes.files}
        active={active("files")}
        readKey={beat?.readTrace ? beatKey : undefined}
        recording={beat?.recordTrace}
      />
    ),
    server: <ServerRack box={boxes.server} active={active("server")} />,
    browser: (
      <BrowserWindow
        box={boxes.browser}
        active={active("browser")}
        chat={browserChat}
        search={browserSearch}
      />
    ),
    runtime: <ProcessorChip box={boxes.runtime} active={active("runtime")} />,
  };

  return (
    <svg
      className="eve-lens-diagram"
      viewBox={Object.values(frame).join(" ")}
      role="img"
      aria-label="Isometric diagram of the local machine"
      aria-describedby={descriptionId}
      {...pointerEvents}
    >
      <desc id={descriptionId}>
        The tiled area groups Eve Lens’s browser client, Polka server, and
        SQLite index. The animation follows a chat request from the browser
        through Polka to the Eve runtime, then shows how Eve Lens searches
        for the trace Eve saved to disk.
      </desc>
      <Cuboid box={platform} base>
        <path
          className="eve-lens-diagram-workbench-tiles"
          d={floorTiles}
          data-diagram-part="eveLensArea"
          data-selected={selection === "eveLensArea" || undefined}
        />
        <path className="eve-lens-diagram-grid" d={grid} />
      </Cuboid>
      <g
        className="eve-lens-diagram-links"
        data-diagram-plane=""
        transform={topPlane(0, 0, 0)}
      >
        {links.map((path) => (
          <path key={path} d={path} />
        ))}
        {pulsePath && (
          <path
            key={beatKey}
            className="eve-lens-diagram-transfer"
            d={pulsePath}
            pathLength={100}
          />
        )}
      </g>
      {(order ?? (Object.keys(shapes) as DiagramNode[])).map((node) => (
        <g
          key={node}
          data-diagram-part={node}
          data-selected={selection === node || undefined}
        >
          {shapes[node]}
        </g>
      ))}
    </svg>
  );
});
