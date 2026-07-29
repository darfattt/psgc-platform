/**
 * D+1 tracking sample — port of df-cv-modelling.html's generator.
 * A 60-second, 10 fps two-team tracking sequence (what the CV pipeline outputs
 * per match). Deterministic per seed; source = "cv" by definition.
 */
import { makeRng } from "./sim";

export const FPS = 10;
export const FRAMES = 600; // 60 s sequence

const HOME_ANCH: [number, number][] = [[34, 99], [58, 81], [44, 85], [24, 85], [10, 81], [34, 66], [48, 56], [20, 56], [56, 30], [34, 22], [12, 30]];
const AWAY_ANCH: [number, number][] = [[34, 6], [10, 24], [24, 20], [44, 20], [58, 24], [34, 39], [20, 49], [48, 49], [12, 75], [34, 83], [56, 75]];

export type Path = [number, number][]; // FRAMES × [x, y] metres

export interface TrackingSet {
  home: Path[];
  away: Path[];
}

function genTeam(anchors: [number, number][], pull: number, rng: () => number): Path[] {
  return anchors.map(([ax, ay]) => {
    const path: Path = [];
    let x = ax + (rng() - 0.5) * 4;
    let y = ay + (rng() - 0.5) * 4;
    let vx = 0, vy = 0;
    for (let f = 0; f < FRAMES; f++) {
      vx += (rng() - 0.5) * 0.5 + (ax - x) * pull;
      vy += (rng() - 0.5) * 0.5 + (ay - y) * pull;
      vx *= 0.85; vy *= 0.85;
      x = Math.max(0.5, Math.min(67.5, x + vx));
      y = Math.max(0.5, Math.min(104.5, y + vy));
      path.push([x, y]);
    }
    return path;
  });
}

export function makeTracking(seed = 7): TrackingSet {
  const rng = makeRng(seed);
  return { home: genTeam(HOME_ANCH, 0.02, rng), away: genTeam(AWAY_ANCH, 0.016, rng) };
}

/** Instantaneous speed in km/h at frame f (10 fps → dt = 0.1 s). */
export function speedKmh(path: Path, f: number): number {
  if (f === 0) return 0;
  const [x1, y1] = path[f - 1];
  const [x2, y2] = path[f];
  return Math.hypot(x2 - x1, y2 - y1) * FPS * 3.6;
}

/** Convex hull (gift wrapping — small n) for team-shape rendering. */
export function hull(points: [number, number][]): [number, number][] {
  if (points.length < 3) return points;
  const pts = [...points];
  let start = 0;
  for (let i = 1; i < pts.length; i++) if (pts[i][0] < pts[start][0]) start = i;
  const out: [number, number][] = [];
  let cur = start;
  do {
    out.push(pts[cur]);
    let next = (cur + 1) % pts.length;
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[cur], [bx, by] = pts[next], [cx, cy] = pts[i];
      if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0) next = i;
    }
    cur = next;
  } while (cur !== start && out.length < pts.length + 1);
  return out;
}

/** Team shape metrics at a frame: width / depth / compactness area proxy (outfield only). */
export function shapeMetrics(paths: Path[], f: number) {
  const pts = paths.slice(1).map((p) => p[f]); // skip GK
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const width = Math.max(...xs) - Math.min(...xs);
  const depth = Math.max(...ys) - Math.min(...ys);
  return { width: Math.round(width * 10) / 10, depth: Math.round(depth * 10) / 10 };
}

/** Occupancy heat grid from full paths (12 × 8 grid like the prototype's heat tab). */
export function occupancy(paths: Path[], cx = 12, cy = 8): number[] {
  const grid = new Array(cx * cy).fill(0);
  for (const path of paths)
    for (const [x, y] of path) {
      const gx = Math.min(cx - 1, Math.floor((x / 68) * cx));
      const gy = Math.min(cy - 1, Math.floor((y / 105) * cy));
      grid[gy * cx + gx]++;
    }
  return grid;
}

/** Pitch control v1 — nearest player wins each cell; returns share for home + cell owners. */
export function pitchControl(t: TrackingSet, f: number, cx = 17, cy = 24) {
  const cells: ("home" | "away")[] = [];
  let homeCells = 0;
  for (let gy = 0; gy < cy; gy++)
    for (let gx = 0; gx < cx; gx++) {
      const px = ((gx + 0.5) / cx) * 68;
      const py = ((gy + 0.5) / cy) * 105;
      let best = Infinity, owner: "home" | "away" = "home";
      for (const p of t.home) {
        const d = Math.hypot(p[f][0] - px, p[f][1] - py);
        if (d < best) { best = d; owner = "home"; }
      }
      for (const p of t.away) {
        const d = Math.hypot(p[f][0] - px, p[f][1] - py);
        if (d < best) { best = d; owner = "away"; }
      }
      cells.push(owner);
      if (owner === "home") homeCells++;
    }
  return { cells, cx, cy, homeShare: Math.round((homeCells / (cx * cy)) * 100) };
}
