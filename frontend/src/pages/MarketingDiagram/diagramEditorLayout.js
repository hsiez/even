import {
  cellSize,
  defaultPlacement,
  defaultScene,
  diagramBoxes,
  diagramFloorTiles,
  eveLensAreaSize,
  nodeSizes,
  platform,
  platformSize,
} from "../../../../website/app/components/diagramLayout";
import { layoutIsometricGrid } from "../../../../website/app/components/isometricGrid";

const nodes = Object.keys(nodeSizes);
const parts = [...nodes, "eveLensArea"];
const eveLensGroup = ["eveLensArea", "browser", "index", "server"];

function bounds(part, [left, top]) {
  const [width, depth] =
    part === "eveLensArea" ? eveLensAreaSize : nodeSizes[part][0];
  return { left, top, right: left + width, bottom: top + depth };
}

export function moveDiagramPart(placement, part, [columns, rows]) {
  if (!columns && !rows) return placement;

  const moving = part === "eveLensArea" ? eveLensGroup : [part];
  const footprints = moving.map((item) => bounds(item, placement[item]));
  const minColumn = Math.min(...footprints.map((box) => box.left));
  const maxColumn = Math.max(...footprints.map((box) => box.right));
  const minRow = Math.min(...footprints.map((box) => box.top));
  const maxRow = Math.max(...footprints.map((box) => box.bottom));
  const dx = Math.max(
    Math.ceil(-minColumn),
    Math.min(Math.floor(platformSize[0] - maxColumn), columns),
  );
  const dy = Math.max(
    Math.ceil(-minRow),
    Math.min(Math.floor(platformSize[1] - maxRow), rows),
  );
  if (!dx && !dy) return placement;

  const next = { ...placement };
  for (const item of moving) {
    const [column, row] = placement[item];
    next[item] = [column + dx, row + dy];
  }

  const stationary = nodes.filter((item) => !moving.includes(item));
  const overlaps = moving.some((item) => {
    if (item === "eveLensArea") return false;
    const box = bounds(item, next[item]);
    return stationary.some((other) => {
      const obstacle = bounds(other, next[other]);
      return (
        box.left < obstacle.right &&
        box.right > obstacle.left &&
        box.top < obstacle.bottom &&
        box.bottom > obstacle.top
      );
    });
  });
  return overlaps ? undefined : next;
}

function key(point) {
  return point.join(",");
}

function blocksSegment(box, [x, y], [nx, ny]) {
  if (x === nx) {
    return (
      x > box.left &&
      x < box.right &&
      Math.min(y, ny) < box.bottom &&
      Math.max(y, ny) > box.top
    );
  }
  return (
    y > box.top &&
    y < box.bottom &&
    Math.min(x, nx) < box.right &&
    Math.max(x, nx) > box.left
  );
}

function onPlatform([x, y]) {
  return x >= 0 && x <= platformSize[0] && y >= 0 && y <= platformSize[1];
}

function ports(box, obstacles) {
  const { left, top, right, bottom } = box;
  const middleX = Math.round((left + right) / 2);
  const middleY = Math.round((top + bottom) / 2);
  const candidates = [
    [
      [middleX, top],
      [middleX, Math.floor(top)],
    ],
    [
      [middleX, bottom],
      [middleX, Math.ceil(bottom)],
    ],
  ];
  if (top < middleY && middleY < bottom) {
    candidates.push(
      [
        [left, middleY],
        [Math.floor(left), middleY],
      ],
      [
        [right, middleY],
        [Math.ceil(right), middleY],
      ],
    );
  }
  return candidates.filter(
    ([point, entry]) =>
      onPlatform(entry) &&
      !obstacles.some((obstacle) => blocksSegment(obstacle, point, entry)),
  );
}

function neighbors([x, y]) {
  return [
    [x + 1, y],
    [x - 1, y],
    [x, y + 1],
    [x, y - 1],
  ];
}

function route(starts, ends, obstacles) {
  const targets = new Map(ends.map(([point, entry]) => [key(entry), point]));
  const queue = starts.map(([point, entry]) =>
    key(point) === key(entry) ? [entry] : [point, entry],
  );
  const visited = new Set(starts.map(([, entry]) => key(entry)));
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const path = queue[cursor];
    const current = path.at(-1);
    const target = targets.get(key(current));
    if (target) return key(target) === key(current) ? path : [...path, target];

    for (const next of neighbors(current)) {
      const nextKey = key(next);
      if (
        !onPlatform(next) ||
        visited.has(nextKey) ||
        obstacles.some((box) => blocksSegment(box, current, next))
      )
        continue;
      visited.add(nextKey);
      queue.push([...path, next]);
    }
  }
  return [];
}

function routePoints(path) {
  return path
    .filter(([x, y], index) => {
      if (!index || index === path.length - 1) return true;
      const [previousX, previousY] = path[index - 1];
      const [nextX, nextY] = path[index + 1];
      return (
        !(previousX === x && x === nextX) && !(previousY === y && y === nextY)
      );
    })
    .map(([x, y]) => [x * cellSize, y * cellSize]);
}

export function editorScene(placement) {
  if (
    parts.every((part) => key(placement[part]) === key(defaultPlacement[part]))
  ) {
    return defaultScene;
  }

  const footprints = Object.fromEntries(
    nodes.map((node) => [node, bounds(node, placement[node])]),
  );
  const obstacles = Object.values(footprints);
  const sockets = Object.fromEntries(
    nodes.map((node) => [node, ports(footprints[node], obstacles)]),
  );
  const runtime = route(sockets.server, sockets.runtime, obstacles);
  const junctions = runtime.slice(1, -1).map((point) => [point, point]);
  const filesBranch = route(sockets.files, junctions, obstacles);
  const paths = {
    runtime,
    browser: route(sockets.server, sockets.browser, obstacles),
    index: route(sockets.server, sockets.index, obstacles),
    files:
      filesBranch.length > 1
        ? filesBranch
        : route(sockets.server, sockets.files, obstacles),
  };
  const connections = Object.fromEntries(
    Object.entries(paths)
      .filter(([, path]) => path.length > 1)
      .map(([id, path]) => [id, { points: routePoints(path) }]),
  );
  const { grid, connectors } = layoutIsometricGrid(
    platform,
    cellSize,
    connections,
  );
  const order = [...nodes].sort(
    (a, b) =>
      footprints[a].right +
      footprints[a].bottom -
      footprints[b].right -
      footprints[b].bottom,
  );

  return {
    boxes: diagramBoxes(placement),
    floorTiles: diagramFloorTiles(placement.eveLensArea),
    grid,
    links: [...new Set([...connectors.values()].map(({ forward }) => forward))],
    order,
  };
}
