/**
 * Collision: may the walker stand at (x, z)? The map's rules (core/map/walk.js: buildings, water, site walls and
 * hedges, the edge of the play area and of what is loaded), plus every solid thing, looked up in a grid:
 *   - round things (trees, graves, benches...): a circle of radius thing.solid round (x, z)
 *   - runs (fences, hedges and walls from the map, a parked car's length): thing.run = { a, b, half }, a band half
 *     wide along a -> b, with round ends
 * Things come and go with their tiles, so the grid takes adds and removes.
 *
 * Besides yes or no, it answers which way is out: contact(x, z) gives the thing he would touch and the direction
 * from it to him, and pushOut(x, z) moves a spot the shortest way out of every solid thing. The mover uses these to
 * slide round a trunk or along a car instead of stopping dead (core/movement.js).
 */
import { segmentDistance } from './map/math.js';

const CELL = 4; // units
const EPS = 1e-3; // units: pushed out this far past touching, so the spot is free

/**
 * @param mapBlocks (x, z) -> true where the map stops the walker
 * @param radius the walker's own radius (units)
 * @param maxRadius the biggest radius he will ever have (on a bike: setRadius), so the grid finds every thing
 */
export function createColliders(mapBlocks, radius, maxRadius = radius) {
  const grid = new Map();
  const key = (i, j) => i + ',' + j;
  const isSolid = (t) => Boolean(t.solid || t.run);
  /** The box (x0, z0, x1, z1) round a thing that the walker's centre can't enter, at his biggest. */
  const reachOf = (t) => {
    if (t.run) {
      const { a, b, half } = t.run;
      const r = half + maxRadius;
      return [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r];
    }
    const r = t.solid + maxRadius;
    return [t.x - r, t.z - r, t.x + r, t.z + r];
  };
  const cellsOf = (t) => {
    const [x0, z0, x1, z1] = reachOf(t);
    const out = [];
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) out.push(key(i, j));
    }
    return out;
  };
  const touches = (t, x, z) => (t.run
    ? segmentDistance(x, z, t.run.a, t.run.b) < t.run.half + radius
    : Math.hypot(t.x - x, t.z - z) < t.solid + radius);

  /** The nearest point of a thing's middle (its centre, or the nearest point on its run) to (x, z), and its reach. */
  function coreOf(t, x, z) {
    if (!t.run) return { cx: t.x, cz: t.z, r: t.solid + radius };
    const { a, b, half } = t.run;
    const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
    const L2 = ux * ux + uz * uz || 1;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / L2));
    return { cx: a[0] + ux * k, cz: a[1] + uz * k, r: half + radius };
  }

  const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? [];

  /** The solid thing the walker would touch at (x, z), or null. */
  function solidAt(x, z) {
    for (const t of near(x, z)) if (touches(t, x, z)) return t;
    return null;
  }

  /**
   * The thing he would touch at (x, z) and which way is out of it, measured from `from` (where he stands now, so a
   * step that would land past a thin thing's middle still pushes him back the way he came): { thing, nx, nz, round }
   * (n: a unit vector from the thing to him; round: a small round thing, worth steering round), or null.
   */
  function contact(x, z, from = [x, z]) {
    const t = solidAt(x, z);
    if (!t) return null;
    const { cx, cz } = coreOf(t, from[0], from[1]);
    let nx = from[0] - cx;
    let nz = from[1] - cz;
    let L = Math.hypot(nx, nz);
    if (L < 1e-6) { nx = x - cx; nz = z - cz; L = Math.hypot(nx, nz); }
    if (L < 1e-6) { nx = 1; nz = 0; L = 1; }
    const small = t.run ? t.run.half < 0.4 && Math.hypot(t.run.b[0] - t.run.a[0], t.run.b[1] - t.run.a[1]) < 1.2 : t.solid < 0.9;
    return { thing: t, nx: nx / L, nz: nz / L, round: small };
  }

  /** (x, z) moved the shortest way out of every solid thing it is in (a few rounds, for things that crowd). */
  function pushOut(x, z) {
    for (let round = 0; round < 4; round++) {
      let moved = false;
      for (const t of near(x, z)) {
        if (!touches(t, x, z)) continue;
        const { cx, cz, r } = coreOf(t, x, z);
        let dx = x - cx;
        let dz = z - cz;
        const L = Math.hypot(dx, dz);
        if (L < 1e-6) { dx = 1; dz = 0; } else { dx /= L; dz /= L; }
        x = cx + dx * (r + EPS);
        z = cz + dz * (r + EPS);
        moved = true;
      }
      if (!moved) break;
    }
    return [x, z];
  }

  return {
    solidAt, contact, pushOut,
    add(things) {
      for (const t of things) {
        if (!isSolid(t)) continue;
        for (const k of cellsOf(t)) {
          if (!grid.has(k)) grid.set(k, new Set());
          grid.get(k).add(t);
        }
      }
    },
    remove(things) {
      for (const t of things) if (isSolid(t)) for (const k of cellsOf(t)) grid.get(k)?.delete(t);
    },
    /** True where the walker cannot stand. */
    blocked: (x, z) => mapBlocks(x, z) || solidAt(x, z) !== null,
    /** True where the map alone stops him (buildings, water, walls), whatever stands there. */
    mapBlocks,
    /** His radius now (bigger on a bike), up to the maxRadius the grid was made for. */
    get radius() { return radius; },
    setRadius(r) { radius = Math.min(r, maxRadius); },
  };
}
