/**
 * The map's fences, hedges and walls (OpenStreetMap barriers), every one of them: cut into straight runs that stand
 * up as pieces and stop the walker, so nothing on the map is a line he can walk through unseen. A run is left open
 * where a way passes (a street, its sidewalk or cycle track, a footway: gates are rarely mapped, but a path through a
 * fence means there is one), where it would stand in a building, and outside the play area; a square that has the
 * city register's hedges and walls (core/sites/squares/) stands those in place of OpenStreetMap's. A run belongs to the
 * tile its middle is in. A fence that closes in a ring with no way through it (a ball cage, a fenced pitch: their
 * openings are rarely mapped) is left open in the middle of its longest side, so what is inside can be got to and out of.
 *
 * Returns [{ a, b, x, z, style, half }] (units): half is the run's half thickness, for collision.
 */
import { splitRuns } from '../map/math.js';
import { onStreetSpace } from './street.js';
import { siteAt } from '../sites/index.js';

const RUN = 3; // units: the longest straight piece a run is cut into
const OPENING = 0.26; // units, half the opening left in a closed ring: runs are cut on a 0.25 grid, so this leaves at least 0.5 (2.5 m) clear
/** Half thickness by style (units): a railing, a hedge, a garden wall. */
const HALF = { fence: 0.05, hedge: 0.15, wall: 0.1 };
const STYLES = new Set(Object.keys(HALF));

export function planBarriers(t) {
  const { rect, index } = t.tile;
  const owns = (x, z) => x >= rect.x0 && x < rect.x1 && z >= rect.z0 && z < rect.z1;
  const open = (x, z) => !t.inRegion(x, z) || index.buildingAt(x, z, 0.1) !== null || onStreetSpace(t, x, z);
  const out = [];
  for (const b of t.tile.barriers) {
    const style = STYLES.has(b.kind) ? b.kind : 'fence';
    const door = style === 'fence' ? openingOf(b.pts, open) : null;
    const gap = door ? (x, z) => open(x, z) || Math.hypot(x - door[0], z - door[1]) < OPENING : open;
    for (const [a, c] of splitRuns(b.pts, { maxLen: RUN, gap })) {
      const [x, z] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (owns(x, z) && !siteAt(x, z)?.ownsBarriers) out.push({ a, b: c, x, z, style, half: HALF[style] }); // a square with the register's own hedges and walls draws its own
    }
  }
  return out;
}

/** Where to open a fence that closes in a ring with no opening of its own: the middle of its longest side; else null. */
function openingOf(pts, open) {
  const [f, l] = [pts[0], pts[pts.length - 1]];
  if (pts.length < 4 || Math.hypot(f[0] - l[0], f[1] - l[1]) > 0.05) return null; // not a ring
  let longest = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0; s <= L; s += 0.1) { const u = L ? s / L : 0; if (open(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)) return null; } // a way through already
    if (!longest || L > longest.L) longest = { L, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  }
  return longest.at;
}
