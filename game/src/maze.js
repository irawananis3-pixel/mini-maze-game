// Procedural maze: recursive-backtracker generation on a cell grid,
// a few extra loops knocked through, and breadth-first pathfinding.
//
// Each cell stores a wall bitmask: 1 = north, 2 = east, 4 = south, 8 = west.
// The playable tile grid is (2*cols+1) x (2*rows+1): odd tiles are cell
// centres, even tiles are hedge walls or carved passages.

import { shuffleInPlace } from "./rng.js";

export const DIR = [
  { dx: 0, dy: -1, wall: 1, opposite: 4, name: "north" },
  { dx: 1, dy: 0, wall: 2, opposite: 8, name: "east" },
  { dx: 0, dy: 1, wall: 4, opposite: 1, name: "south" },
  { dx: -1, dy: 0, wall: 8, opposite: 2, name: "west" },
];

export function generateMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[stack[0].y * cols + stack[0].x] = 1;

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of DIR) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[ny * cols + nx]) options.push({ dir, nx, ny });
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    walls[current.y * cols + current.x] &= ~pick.dir.wall;
    walls[pick.ny * cols + pick.nx] &= ~pick.dir.opposite;
    visited[pick.ny * cols + pick.nx] = 1;
    stack.push({ x: pick.nx, y: pick.ny });
  }

  // Knock through a handful of extra walls so the garden has loops:
  // wrong turns cost time, but no corridor is a pure dead trap.
  const extraLoops = Math.floor(cols * rows * 0.045);
  for (let i = 0; i < extraLoops; i++) {
    const x = Math.floor(rng() * cols);
    const y = Math.floor(rng() * rows);
    const dir = DIR[Math.floor(rng() * 4)];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    walls[y * cols + x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
  }

  return { cols, rows, walls };
}

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function openNeighbours(maze, x, y) {
  const result = [];
  const mask = maze.walls[cellIndex(maze, x, y)];
  for (const dir of DIR) {
    if (mask & dir.wall) continue;
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    result.push({ x: nx, y: ny });
  }
  return result;
}

// Breadth-first shortest path between two cells. Returns a list of cells
// from start (exclusive) to goal (inclusive), or null when unreachable.
export function findPath(maze, start, goal) {
  if (start.x === goal.x && start.y === goal.y) return [];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [start];
  cameFrom[cellIndex(maze, start.x, start.y)] = -1;
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (cameFrom[idx] !== -2) continue;
      cameFrom[idx] = cellIndex(maze, current.x, current.y);
      if (next.x === goal.x && next.y === goal.y) {
        const path = [];
        let cursor = idx;
        while (cursor !== -1) {
          path.push({ x: cursor % maze.cols, y: Math.floor(cursor / maze.cols) });
          cursor = cameFrom[cursor];
        }
        path.reverse();
        path.shift(); // drop the start cell
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

// Distance (in cells) from a start cell to every reachable cell.
export function distanceField(maze, start) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [start];
  dist[cellIndex(maze, start.x, start.y)] = 0;
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const d = dist[cellIndex(maze, current.x, current.y)];
    for (const next of openNeighbours(maze, current.x, current.y)) {
      const idx = cellIndex(maze, next.x, next.y);
      if (dist[idx] !== -1) continue;
      dist[idx] = d + 1;
      queue.push(next);
    }
  }
  return dist;
}

// The cell farthest (by walking distance) from start — a good exit spot.
export function farthestCell(maze, start) {
  const dist = distanceField(maze, start);
  let best = start;
  let bestDist = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return { cell: best, distance: bestDist, dist };
}

// Dead-end cells (three walls) — natural hiding spots for treasure.
export function deadEnds(maze, rng) {
  const ends = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const mask = maze.walls[cellIndex(maze, x, y)];
      let wallCount = 0;
      for (const dir of DIR) if (mask & dir.wall) wallCount++;
      if (wallCount === 3) ends.push({ x, y });
    }
  }
  return shuffleInPlace(rng, ends);
}

// Is a tile of the (2*cols+1) x (2*rows+1) tile grid solid hedge?
export function tileSolid(maze, tx, ty) {
  const tileCols = maze.cols * 2 + 1;
  const tileRows = maze.rows * 2 + 1;
  if (tx < 0 || ty < 0 || tx >= tileCols || ty >= tileRows) return true;
  const xOdd = tx % 2 === 1;
  const yOdd = ty % 2 === 1;
  if (xOdd && yOdd) return false; // a cell centre
  if (!xOdd && !yOdd) return true; // a hedge corner post
  if (xOdd && !yOdd) {
    // Horizontal passage between cell row ty/2-1 and ty/2.
    const cx = (tx - 1) / 2;
    const above = ty / 2 - 1;
    if (above < 0) return true;
    return (maze.walls[cellIndex(maze, cx, above)] & 4) !== 0;
  }
  // Vertical passage between cell column tx/2-1 and tx/2.
  const cy = (ty - 1) / 2;
  const left = tx / 2 - 1;
  if (left < 0) return true;
  return (maze.walls[cellIndex(maze, left, cy)] & 2) !== 0;
}

export function cellToTile(cell) {
  return { x: cell.x * 2 + 1.5, y: cell.y * 2 + 1.5 };
}

export function tileToCell(tx, ty) {
  return {
    x: Math.max(0, Math.floor(tx / 2)),
    y: Math.max(0, Math.floor(ty / 2)),
  };
}
