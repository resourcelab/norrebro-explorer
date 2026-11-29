/**
 * The way stays clear. After a tile's things are placed, nothing solid may stand on a cycle track (the outer strip of
 * a road), and no sidewalk is closed off: every half unit along every sidewalk, wherever the map leaves a walker's
 * width of it between the kerb and the house fronts, the things standing on it must leave him somewhere across it to
 * walk. Where they don't, the smallest give way first: a bike rack or a bus stop moves to the carriageway's edge (its
 * parking lane, its island: where Copenhagen puts many), a tree or a sign moves to the kerb, and a bin, a bench or a
 * lamp that still closes it is left out. Signs, lights and bus stops are moved but never left out: they are how a
 * child finds the way.
 *
 *   keepWayClear(t, things, fixed?) -> things   (t: the tile's planning context, as in core/world.js; fixed: things
 *                                               already standing nearby, a neighbour tile's or a site's, which count
 *                                               but are never moved)
 */
import { WALK } from '../../config.js';
import { roadAt, trackBeside, toPavement } from './street.js';
import { offsetLine } from '../map/sides.js';
import { BUILDING_CLEARANCE } from '../map/walk.js';
import { siteBlocks } from '../sites/index.js';

const GAP = WALK.radius * 2 + 0.06; // units: the narrowest gap he walks through
const MOVABLE = new Set(['corner-sign', 'traffic-light', 'bus-stop', 'bench', 'picnic-table', 'bin', 'bike-rack', 'lamp', 'tap']);
// signs, lights and bus stops are how a child finds the way: they are moved, never left out
const DROPPABLE = new Set(['bench', 'picnic-table', 'bin', 'bike-rack', 'lamp', 'tap']);
// small things give way first; what is how a child finds the way, last
const ORDER = ['bin', 'bike-rack', 'tap', 'lamp', 'picnic-table', 'bench', 'bus-stop', 'corner-sign', 'traffic-light', 'tree'];
const order = (o) => { const i = ORDER.indexOf(o.kind); return i < 0 ? ORDER.length : i; };

export function keepWayClear(t, things, fixed = []) {
  const idx = t.tile.index;
  const own = things.filter((s) => s.solid && s.kind !== 'car');
  // parked cars count (a tree moved to the kerb mustn't stand in a car's way), but are never moved
  const solids = [...own, ...things.filter((s) => s.solid && s.kind === 'car'), ...fixed.filter((s) => s.solid)];
  const dropped = new Set();
  /** Whether s would stand on another solid thing at `at`. */
  const crowds = (s, [x, z]) => solids.some((o) => o !== s && !dropped.has(o) && Math.hypot(o.x - x, o.z - z) < (o.solid + s.solid) * 0.85);

  // nothing solid on a cycle track (the outer strip of a road): out to the sidewalk, or out
  for (const s of own) {
    if (!MOVABLE.has(s.kind) || s.inLane) continue;
    const road = roadAt(t, s.x, s.z, 2);
    if (!road || road.d >= 0 || road.d < -trackBeside(road, s.x, s.z)) continue;
    const spot = toPavement(t, s.x, s.z, 0.2);
    if (spot && !crowds(s, spot)) [s.x, s.z] = spot;
    else if (DROPPABLE.has(s.kind)) dropped.add(s);
  }

  // every sidewalk in the tile, cross-section by cross-section (every half unit along it): where the map leaves a
  // walker's width of it, the things on it must leave him a spot to stand somewhere across it
  const blockedBy = (x, z) => solids.filter((o) => !dropped.has(o) && Math.abs(o.x - x) < 1 && Math.abs(o.z - z) < 1 && Math.hypot(o.x - x, o.z - z) < o.solid + WALK.radius);
  const { rect } = t.tile;
  const mapStops = (x, z) => idx.buildingAt(x, z, BUILDING_CLEARANCE) !== null || idx.inWater(x, z) || siteBlocks(x, z) || !t.inRegion(x, z); // as the walk rules
  for (const st of idx.streetsIn(rect.x0 - 1.2, rect.z0 - 1.2, rect.x1 + 1.2, rect.z1 + 1.2)) {
    if (!st.sides) continue;
    st.sides.forEach((side, i) => {
      if (!side.sidewalk) return;
      const sign = i === 0 ? 1 : -1;
      const lines = [];
      for (let d = 0.02; d <= side.sidewalk; d += 0.05) lines.push(offsetLine(st.pts, sign * (st.half + d)));
      // the carriageway's edge, far enough in that what stands there leaves the sidewalk his whole width
      const laneFor = (o) => offsetLine(st.pts, sign * (st.half - side.track - 0.06 - Math.max(o.solid, o.solid + WALK.radius - 0.1)));
      const mid = lines[Math.floor(lines.length / 2)];
      for (let k = 0; k < st.pts.length - 1; k++) {
        const L = Math.hypot(mid[k + 1][0] - mid[k][0], mid[k + 1][1] - mid[k][1]); // measured along the sidewalk itself
        for (let u = 0.25; u < L; u += 0.25) {
          const f = u / L;
          const at = (ln) => [ln[k][0] + (ln[k + 1][0] - ln[k][0]) * f, ln[k][1] + (ln[k + 1][1] - ln[k][1]) * f];
          const spots = lines.map(at);
          const [cx, cz] = spots[0];
          if (cx < rect.x0 - 1.2 || cx >= rect.x1 + 1.2 || cz < rect.z0 - 1.2 || cz >= rect.z1 + 1.2 || !t.inRegion(cx, cz)) continue; // (a little past its edge: its things may close a neighbour's sidewalk)
          let run = 0;
          let wide = 0;
          for (const [x, z] of spots) { run = mapStops(x, z) ? 0 : run + 1; wide = Math.max(wide, run); }
          if (wide * 0.05 < GAP - 0.06) continue; // the map leaves no walker's width here: the road is the way
          // open: two neighbouring spots across it where he can stand (one alone is too fine a thread to count on)
          const open = () => spots.some(([x, z], n) => n > 0 && !mapStops(x, z) && !blockedBy(x, z).length && !mapStops(...spots[n - 1]) && !blockedBy(...spots[n - 1]).length);
          if (open()) continue;
          // who closes it, small things first; a rack goes to the parking lane, a sign or a tree moves to the kerb,
          // anything else that can go, goes
          const culprits = [...new Set(spots.flatMap(([x, z]) => blockedBy(x, z)))].filter((o) => own.includes(o)).sort((a, b) => order(a) - order(b));
          for (const o of culprits) {
            const toLane = () => {
              const spot = at(laneFor(o));
              if (crowds(o, spot)) return false;
              [o.x, o.z] = spot; o.inLane = true; return true;
            };
            if (o.kind === 'bike-rack' || o.kind === 'bus-stop') {
              if (!toLane() && DROPPABLE.has(o.kind)) dropped.add(o);
            } else if (o.kind === 'tree' || o.kind === 'corner-sign' || o.kind === 'traffic-light') {
              const [kx, kz] = at(offsetLine(st.pts, sign * (st.half + 0.02 + o.solid * 0.5)));
              const was = [o.x, o.z];
              if (Math.hypot(kx - o.x, kz - o.z) < 0.5 && !crowds(o, [kx, kz])) [o.x, o.z] = [kx, kz];
              // a sign or a light the kerb can't take stands at the carriageway's edge, as on a narrow street
              if (o.kind === 'corner-sign' && !open() && !toLane()) [o.x, o.z] = was;
            } else if (DROPPABLE.has(o.kind)) dropped.add(o);
            if (open()) break;
          }
        }
      }
    });
  }
  return things.filter((s) => !dropped.has(s));
}
