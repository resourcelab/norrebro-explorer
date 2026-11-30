/**
 * Collision: may the walker stand at (x, z)? The map's rules (core/map/walk.js: buildings, water, site walls and
 * hedges, the edge of the play area and of what is loaded), plus every solid thing, looked up in a grid:
 *   - round things (trees, graves, benches...): a circle of radius thing.solid round (x, z)
 *   - runs (fences, hedges and walls from the map): thing.run = { a, b, half }, a band half wide along a -> b
 * Things come and go with their tiles, so the grid takes adds and removes.
 */
import { segmentDistance } from './map/math.js';

const CELL = 4; // units

/** @param mapBlocks (x, z) -> true where the map stops the walker; @param radius the walker's own radius (units) */
export function createColliders(mapBlocks, radius) {
  const grid = new Map();
  const key = (i, j) => i + ',' + j;
  const isSolid = (t) => Boolean(t.solid || t.run);
  /** The box (x0, z0, x1, z1) round a thing that the walker's centre can't enter. */
  const reachOf = (t) => {
    if (t.run) {
      const { a, b, half } = t.run;
      const r = half + radius;
      return [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r];
    }
    const r = t.solid + radius;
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

  /** The solid thing the walker would touch at (x, z), or null. */
  function solidAt(x, z) {
    for (const t of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) if (touches(t, x, z)) return t;
    return null;
  }

  return {
    solidAt,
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
  };
}
