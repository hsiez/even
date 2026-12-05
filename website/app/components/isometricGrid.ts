type Axis = "x" | "y";

type Footprint = { x: number; y: number; width: number; depth: number };

type Connection = { from: Footprint; to: Footprint; axis: Axis; lane?: number };

type GridPoint = [x: number, y: number];

type Route = { points: [GridPoint, GridPoint, ...GridPoint[]] };

type Run = { axis: Axis; lane: number; start: number; end: number };

const dashLength = 4;
const dashGap = 5;
const clearance = 5;
const pitch = dashLength + dashGap;

function gridLanes(extent: number, cellSize: number) {
  return Array.from(
    { length: extent / cellSize - 1 },
    (_, index) => (index + 1) * cellSize,
  );
}

function connector(
  { from, to, axis, lane: requestedLane }: Connection,
  cellSize: number,
): Run {
  const across = axis === "x" ? "y" : "x";
  const crossSize = axis === "x" ? "depth" : "width";
  const size = axis === "x" ? "width" : "depth";
  const lower = Math.max(from[across], to[across]);
  const upper = Math.min(
    from[across] + from[crossSize],
    to[across] + to[crossSize],
  );
  const midpoint = (lower + upper) / 2;
  const lane = requestedLane ?? Math.round(midpoint / cellSize) * cellSize;
  const [first, second] = from[axis] < to[axis] ? [from, to] : [to, from];
  const start = first[axis] + first[size];
  const end = second[axis];

  if (lane < lower || lane > upper || lane % cellSize !== 0 || start >= end) {
    throw new Error(
      "The connected boxes must share a grid lane with a gap between them.",
    );
  }

  return { axis, lane, start, end };
}

function path({ axis, lane, start, end }: Run) {
  return axis === "x"
    ? `M ${start} ${lane} H ${end}`
    : `M ${lane} ${start} V ${end}`;
}

function routeRuns({ points }: Route, cellSize: number): Run[] {
  if (
    points.some((point) =>
      point.some((coordinate) => coordinate % cellSize !== 0),
    )
  ) {
    throw new Error("Every bend in a connector must lie on the grid.");
  }

  return points.slice(1).map(([x, y], index) => {
    const [previousX, previousY] = points[index];
    if ((x === previousX) === (y === previousY)) {
      throw new Error("Each connector segment must follow one grid axis.");
    }

    return y === previousY
      ? {
          axis: "x",
          lane: y,
          start: Math.min(x, previousX),
          end: Math.max(x, previousX),
        }
      : {
          axis: "y",
          lane: x,
          start: Math.min(y, previousY),
          end: Math.max(y, previousY),
        };
  });
}

function dashedAxis(
  axis: Axis,
  lanes: number[],
  extent: number,
  cellSize: number,
  connections: Run[],
) {
  const count = Math.floor((cellSize - 2 * clearance + dashGap) / pitch);
  const patternLength = count * pitch - dashGap;
  const margin = (cellSize - patternLength) / 2;
  const dashes: string[] = [];

  for (const lane of lanes) {
    const occupied = connections.filter(
      (run) => run.axis === axis && run.lane === lane,
    );

    for (let cell = 0; cell < extent; cell += cellSize) {
      for (let dash = 0; dash < count; dash += 1) {
        const start = cell + margin + dash * pitch;
        const end = start + dashLength;
        if (!occupied.some((run) => start < run.end && end > run.start)) {
          dashes.push(path({ axis, lane, start, end }));
        }
      }
    }
  }

  return dashes.join(" ");
}

export function layoutIsometricGrid(
  { width, depth }: Pick<Footprint, "width" | "depth">,
  cellSize: number,
  connections: (Connection | Route)[],
) {
  const xLanes = gridLanes(width, cellSize);
  const yLanes = gridLanes(depth, cellSize);
  const runs = connections.flatMap((connection) =>
    "points" in connection
      ? routeRuns(connection, cellSize)
      : connector(connection, cellSize),
  );

  return {
    grid: [
      dashedAxis("x", yLanes, width, cellSize, runs),
      dashedAxis("y", xLanes, depth, cellSize, runs),
    ].join(" "),
    connectors: runs.map(path).join(" "),
  };
}
