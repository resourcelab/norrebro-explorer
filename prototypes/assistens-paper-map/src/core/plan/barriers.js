/**
 * The map's fences, hedges and walls (OpenStreetMap barriers), every one of them: cut into straight runs that stand
 * up as pieces and stop the walker, so nothing on the map is a line he can walk through unseen. A run is left open
 * where a way passes (a street, its sidewalk or cycle track, a footway: gates are rarely mapped, but a path through a
 * fence means there is one), where it would stand in a building, and outside the play area. A run belongs to the
 * tile its middle is in.
 *
 * Returns [{ a, b, x, z, style, half }] (units): half is the run's half thickness, for collision.
 */
import { splitRuns } from '../map/math.js';
import { onStreetSpace } from './street.js';

const RUN = 3; // units: the longest straight piece a run is cut into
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
    for (const [a, c] of splitRuns(b.pts, { maxLen: RUN, gap: open })) {
      const [x, z] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (owns(x, z)) out.push({ a, b: c, x, z, style, half: HALF[style] });
    }
  }
  return out;
}
