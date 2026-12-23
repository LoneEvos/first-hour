// Draws Fernhollow Bank's contour map: a hollow is a small valley, and each of the three points
// on the trail sits in one. The trail itself is in sites/fernhollow-bank/js/art.js.
// The points are given in the trail's own box, 1000 by 500. The map runs far past that box on
// every side, and look.css places the two on top of each other.
// Run: node brand/make-map.mjs. It writes sites/fernhollow-bank/map.svg.
import { writeFile } from "node:fs/promises";
import { POINTS } from "../sites/fernhollow-bank/js/art.js";

const BOX = { x: -1000, y: -750, width: 3500, height: 1750 };
const CELL = 14;
const LEVELS = 21;

/** The height of the ground: slow hills, with a valley at each point. */
function height(x, y) {
  const hills = Math.sin(x / 262 + 1.3) * Math.cos(y / 231 - 0.4) + 0.62 * Math.sin((x + 1.7 * y) / 318 + 2.1) + 0.34 * Math.cos((1.4 * x - y) / 171 + 0.7);
  const valleys = POINTS.reduce((sum, [px, py], i) => sum + [2.5, 1.7, 2.9][i] * Math.exp(-(((x - px) / 1.25) ** 2 + (y - py) ** 2) / (2 * [104, 78, 112][i] ** 2)), 0);
  return hills - valleys;
}

const columns = Math.ceil(BOX.width / CELL);
const rows = Math.ceil(BOX.height / CELL);
const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: columns + 1 }, (_, c) => height(BOX.x + c * CELL, BOX.y + r * CELL)));

/** Marching squares: where one height crosses each cell, joined into long lines. */
function contour(level) {
  const ends = new Map();
  const key = (c, r, side) => (side === "h" ? `${c},${r}h` : `${c},${r}v`);
  const point = (id) => {
    const [, c, r, side] = id.match(/(\d+),(\d+)(h|v)/);
    const [col, row] = [Number(c), Number(r)];
    const a = grid[row][col];
    const b = side === "h" ? grid[row][col + 1] : grid[row + 1][col];
    const t = (level - a) / (b - a);
    return side === "h" ? [BOX.x + (col + t) * CELL, BOX.y + row * CELL] : [BOX.x + col * CELL, BOX.y + (row + t) * CELL];
  };
  const join = (a, b) => { for (const [from, to] of [[a, b], [b, a]]) ends.set(from, [...(ends.get(from) ?? []), to]); };
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < columns; c += 1) {
      const high = [grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]].map((value) => value > level);
      const [top, right, bottom, left] = [key(c, r, "h"), key(c + 1, r, "v"), key(c, r + 1, "h"), key(c, r, "v")];
      const crossed = [[top, 0, 1], [right, 1, 2], [bottom, 2, 3], [left, 3, 0]].filter(([, a, b]) => high[a] !== high[b]).map(([id]) => id);
      if (crossed.length === 2) join(...crossed);
      if (crossed.length === 4) { join(top, high[0] ? right : left); join(bottom, high[0] ? left : right); }
    }
  }
  const lines = [];
  const walk = (start) => {
    const ids = [start];
    for (let at = start, next; (next = ends.get(at)?.pop()); at = next) {
      ends.set(next, ends.get(next).filter((id) => id !== at));
      ids.push(next);
    }
    return ids;
  };
  // Lines that leave the map start at its edge. What is left after them are closed rings.
  for (const id of [...ends.keys()]) if (ends.get(id).length === 1) lines.push(walk(id));
  for (const id of ends.keys()) if (ends.get(id).length) lines.push(walk(id));
  return lines.filter((ids) => ids.length > 6).map((ids) => ids.map(point));
}

/** Drop points that a straight line would pass within `slack` of. */
function simplify(points, slack) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points.at(-1)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const [x, y] = points[i];
    const off = length ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length : Math.hypot(x - a[0], y - a[1]);
    if (off > far) [far, index] = [off, i];
  }
  if (far <= slack) return [a, b];
  return [...simplify(points.slice(0, index + 1), slack).slice(0, -1), ...simplify(points.slice(index), slack)];
}

const n = Math.round;
/** A smooth line through the middle of each stretch. */
function path(points) {
  const closed = Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < CELL * 1.5;
  const kept = simplify(points, 1.6);
  if (closed) kept.pop();
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = closed ? middle(kept.at(-1), kept[0]) : kept[0];
  let at = start.map(n);
  const to = (p) => { const next = p.map(n); const text = `${next[0] - at[0]} ${next[1] - at[1]}`; return [text, next]; };
  let d = `M${at.join(" ")}q`;
  const curves = [];
  for (let i = closed ? 0 : 1; i < (closed ? kept.length : kept.length - 1); i += 1) {
    const end = middle(kept[i], kept[(i + 1) % kept.length]);
    const [control] = to(kept[i]);
    const [target, next] = to(end);
    curves.push(`${control} ${target}`);
    at = next;
  }
  d += curves.join(" ");
  return d.replace(/ -/g, "-") + (closed ? "z" : "");
}

const heights = grid.flat();
const [low, high] = [Math.min(...heights), Math.max(...heights)];
const drawn = { thin: "", thick: "" };
for (let i = 0; i < LEVELS; i += 1) {
  const level = low + ((i + 0.5) / LEVELS) * (high - low);
  // Every fourth line is heavier, as on a printed map.
  drawn[i % 4 === 1 ? "thick" : "thin"] += contour(level).map(path).join("");
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${BOX.x} ${BOX.y} ${BOX.width} ${BOX.height}" preserveAspectRatio="none" fill="none" stroke="#3f7f5c"><path vector-effect="non-scaling-stroke" d="${drawn.thin}"/><path vector-effect="non-scaling-stroke" stroke-width="2" d="${drawn.thick}"/></svg>\n`;
await writeFile("sites/fernhollow-bank/map.svg", svg);
console.log(`map.svg: ${(svg.length / 1024).toFixed(1)} KB`);
