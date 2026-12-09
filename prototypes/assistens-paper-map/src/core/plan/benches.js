/**
 * Which way a bench faces, and the ground it takes. Copenhagen's register gives a bench's spot but not its direction,
 * and a 3D bench (the Copenhagen bench, papercraft pieces/bench3d.js) shows plainly when it faces a wall. So the
 * facing comes from what is round it, the way benches are set out in this city:
 *   1. its back to a wall, a hedge or a fence right behind it (a facade, a playground fence), facing away from it;
 *   2. else facing the water within a few metres (the lakes);
 *   3. else facing the nearest way (a path in a park, the pavement, the street), square to it;
 *   4. else facing south, toward the camera.
 * Facing is a heading like the walker's (0 faces south, +z; π/2 east): the side you sit facing.
 *
 *   benchFacing(t, x, z)   t: the tile planning context (core/plan/neighbourhood.js)
 *   benchPlace(t, x, z)    { x, z, facing }: a bench with its back to a wall is set back against it, so it leaves
 *                          the pavement in front of it free, as benches at a facade do
 *   benchRun(x, z, facing) the bench's solid part: a band along its length (core/colliders.js runs)
 */
import { SCALE, TOY } from '../../config.js';
import { segmentDistance } from '../map/math.js';
import { ROADS } from './street.js';

const P = TOY.person * SCALE; // a metre of something people use, in units
export const BENCH = { length: 1.8 * P, depth: 0.62 * P };
const BACK_REACH = [0.3, 0.55, 0.85]; // units behind a bench where a wall counts as its back
const WATER_REACH = 6; // units
const WAY_REACH = 5; // units
const ROAD_REACH = 2.6; // units: a bench this near a road's middle line stands on its pavement
const DIRS = 16;

/** A unit vector's heading (0 = +z). */
const headingOf = (x, z) => Math.atan2(x, z);

export function benchFacing(t, x, z) {
  const { index, barriers = [] } = t.tile;
  // 1. a wall, hedge or fence close round it: its back goes there
  const fenceAt = (px, pz) => barriers.some((b) => b.pts.some((p, i) => i > 0 && segmentDistance(px, pz, b.pts[i - 1], p) < 0.12));
  let bx = 0;
  let bz = 0;
  for (let k = 0; k < DIRS; k++) {
    const a = (k / DIRS) * 2 * Math.PI;
    const [ux, uz] = [Math.sin(a), Math.cos(a)];
    for (const r of BACK_REACH) {
      const [px, pz] = [x + ux * r, z + uz * r];
      if (index.buildingAt(px, pz, 0) || fenceAt(px, pz)) { bx += ux / r; bz += uz / r; break; }
    }
  }
  if (Math.hypot(bx, bz) > 1.2) return snapToWay(t, x, z, headingOf(-bx, -bz));
  // 2. the water, if it is near
  let wx = 0;
  let wz = 0;
  for (let k = 0; k < DIRS; k++) {
    const a = (k / DIRS) * 2 * Math.PI;
    for (let r = 1; r <= WATER_REACH; r += 1) if (index.inWater(x + Math.sin(a) * r, z + Math.cos(a) * r)) { wx += Math.sin(a) / r; wz += Math.cos(a) / r; break; }
  }
  if (Math.hypot(wx, wz) > 0.3) return headingOf(wx, wz);
  // 3. the nearest way, square to it: the street, if it stands on that street's pavement (its length then runs along the
  // pavement, never across it), else the nearest path
  const way = nearestWay(t, x, z, ROAD_REACH, true) ?? nearestWay(t, x, z);
  if (way) return headingOf(way.nx, way.nz);
  return 0;
}

export function benchPlace(t, x, z) {
  const facing = benchFacing(t, x, z);
  const [bx, bz] = [-Math.sin(facing), -Math.cos(facing)]; // behind it
  const wallAt = (px, pz) => t.tile.index.buildingAt(px, pz, 0) !== null;
  if (!BACK_REACH.some((r) => wallAt(x + bx * r, z + bz * r))) return { x, z, facing };
  for (let s = 0; s <= 0.6; s += 0.03) {
    const [px, pz] = [x + bx * s, z + bz * s];
    if (wallAt(px + bx * (BENCH.depth / 2 + 0.05), pz + bz * (BENCH.depth / 2 + 0.05))) return { x: px, z: pz, facing };
  }
  return { x, z, facing };
}

/**
 * The nearest way (any street, path or footway) within WAY_REACH: { nx, nz } a unit vector from (x, z) square onto
 * it, or null.
 */
function nearestWay(t, x, z, reach = WAY_REACH, roadsOnly = false) {
  let best = null;
  for (const s of t.tile.streets) {
    if (roadsOnly && !ROADS.has(s.kind)) continue;
    for (let i = 0; i < s.pts.length - 1; i++) {
      const [a, b] = [s.pts[i], s.pts[i + 1]];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const L2 = dx * dx + dz * dz || 1;
      const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
      const [px, pz] = [a[0] + dx * k, a[1] + dz * k];
      const d = Math.hypot(px - x, pz - z);
      if (d < reach && d > 1e-6 && (!best || d < best.d)) best = { d, nx: (px - x) / d, nz: (pz - z) / d };
    }
  }
  return best;
}

/** A facing set by a wall, turned square to the way in front of it when there is one more or less that way. */
function snapToWay(t, x, z, facing) {
  const way = nearestWay(t, x, z, ROAD_REACH, true) ?? nearestWay(t, x, z);
  if (!way) return facing;
  const toWay = headingOf(way.nx, way.nz);
  const diff = Math.atan2(Math.sin(toWay - facing), Math.cos(toWay - facing));
  return Math.abs(diff) < 0.8 ? toWay : facing;
}

/** The bench's solid part: a band along its length, a little in from the ends (core/colliders.js runs). */
export function benchRun(x, z, facing) {
  const [ax, az] = [Math.cos(facing), -Math.sin(facing)]; // along the bench: square to its facing
  const half = BENCH.depth / 2;
  const e = Math.max(0, BENCH.length / 2 - half) * 0.6; // its ends a little inside the planks: he squeezes past them
  return { a: [x - ax * e, z - az * e], b: [x + ax * e, z + az * e], half };
}
