type Axis = "x" | "y";

type Footprint = { x: number; y: number; width: number; depth: number };

type Connection = { from: Footprint; to: Footprint; axis: Axis; lane?: number };

type GridPoint = [x: number, y: number];

type Route = { points: [GridPoint, GridPoint, ...GridPoint[]] };

type ConnectorPath = { forward: string; reverse: string };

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

function connectorPoints(connection: Connection, run: Run): GridPoint[] {
  const { axis, lane, start, end } = run;
  const coordinates =
    connection.from[axis] < connection.to[axis] ? [start, end] : [end, start];
  return coordinates.map((position) =>
    axis === "x" ? [position, lane] : [lane, position],
  );
}

function routePath(points: GridPoint[]) {
  return points
    .map(([x, y], index) => `${index ? "L" : "M"} ${x} ${y}`)
    .join(" ");
}

function routeRuns({ points }: Route, cellSize: number): Run[] {
  return points.slice(1).map(([x, y], index) => {
    const [previousX, previousY] = points[index];
    if ((x === previousX) === (y === previousY)) {
      throw new Error("Each connector segment must follow one grid axis.");
    }

    const lane = y === previousY ? y : x;
    if (lane % cellSize !== 0) {
      throw new Error("Each connector segment must follow a grid lane.");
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

export function layoutIsometricGrid<Key extends string>(
  { width, depth }: Pick<Footprint, "width" | "depth">,
  cellSize: number,
  connections: Record<Key, Connection | Route>,
) {
  const xLanes = gridLanes(width, cellSize);
  const yLanes = gridLanes(depth, cellSize);
  const runs: Run[] = [];
  const connectors = new Map<Key, ConnectorPath>();
  for (const key in connections) {
    const connection = connections[key];
    let points;
    if ("points" in connection) {
      points = connection.points;
      runs.push(...routeRuns(connection, cellSize));
    } else {
      const run = connector(connection, cellSize);
      points = connectorPoints(connection, run);
      runs.push(run);
    }
    connectors.set(key, {
      forward: routePath(points),
      reverse: routePath([...points].reverse()),
    });
  }

  return {
    grid: [
      dashedAxis("x", yLanes, width, cellSize, runs),
      dashedAxis("y", xLanes, depth, cellSize, runs),
    ].join(" "),
    connectors,
  };
}
