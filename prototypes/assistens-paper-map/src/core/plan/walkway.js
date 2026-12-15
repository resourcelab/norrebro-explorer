/**
 * The way stays clear. After a tile's things are placed, nothing solid may stand on a cycle track (the outer strip of
 * a road), and no sidewalk is closed off: every half unit along every sidewalk, wherever the map leaves a walker's
 * width of it between the kerb and the house fronts, the things standing on it must leave him somewhere across it to
 * walk. Where they don't, the smallest give way first: a bike rack, a bus stop, a sign, a light or a tree moves to the
 * kerb's edge of the sidewalk (nothing is moved out onto the road), and a rack, a bin, a bench or a lamp that still
 * closes it is left out. Signs, lights and bus stops are moved but never left out: they are how a child finds the way.
 *
 *   keepWayClear(t, things, fixed?) -> things   (t: the tile's planning context, as in core/world.js; fixed: things
 *                                               already standing nearby, a neighbour tile's or a site's, which count
 *                                               but are never moved)
 */
import { WALK } from '../../config.js';
import { roadAt, trackBeside, toPavement, onRoad } from './street.js';
import { offsetLine } from '../map/sides.js';
import { BUILDING_CLEARANCE } from '../map/walk.js';
import { siteBlocks } from '../sites/index.js';

const GAP = WALK.radius * 2 + 0.06; // units: the narrowest gap he walks through
const MOVABLE = new Set(['corner-sign', 'traffic-light', 'bus-stop', 'bench', 'picnic-table', 'bin', 'bike-rack', 'lamp', 'tap', 'playground', 'sport-kit', 'street-lamp', 'road-sign']);
// signs, lights and bus stops are how a child finds the way: they are moved, and left out only when nowhere along the
// kerb leaves the way open; playground and sports kit that a mapped playground puts on the pavement is left out
const DROPPABLE = new Set(['bench', 'picnic-table', 'bin', 'bike-rack', 'lamp', 'tap', 'playground', 'sport-kit', 'street-lamp', 'road-sign']);
// small things give way first; what is how a child finds the way, last
const ORDER = ['bin', 'bike-rack', 'road-sign', 'tap', 'lamp', 'street-lamp', 'picnic-table', 'bench', 'bus-stop', 'corner-sign', 'traffic-light', 'tree'];
/** What moves to the kerb's edge of the sidewalk when it closes the sidewalk. */
const KERBSIDE = new Set(['bike-rack', 'bus-stop', 'corner-sign', 'traffic-light', 'tree', 'street-lamp', 'road-sign']);
const KERB_EDGE = 0.02; // units in from the kerb that a kerbside thing's near side stands
const MAX_SHIFT = 0.6; // units a thing may move to reach the kerb (further, and it would be somewhere else)
const SLIDES = [0.6, -0.6, 1.2, -1.2]; // units up or down the kerb a bus stop or a sign may slide to leave the way open
const order = (o) => { const i = ORDER.indexOf(o.kind); return i < 0 ? ORDER.length : i; };

/** The lines across a street's sidewalk (kerb to house side, every 0.05 units), worked out once per street and side. */
const LINES = new WeakMap();
function sidewalkLines(st, i) {
  if (!LINES.has(st)) LINES.set(st, []);
  const cache = LINES.get(st);
  if (!cache[i]) {
    const sign = i === 0 ? 1 : -1;
    cache[i] = [];
    for (let d = 0.02; d <= st.sides[i].sidewalk; d += 0.05) cache[i].push(offsetLine(st.pts, sign * (st.half + d)));
  }
  return cache[i];
}

const REACH = 3; // units past the tile's edge it checks: its kerbside things can stand that far over the line

export function keepWayClear(t, things, fixed = []) {
  const idx = t.tile.index;
  const own = things.filter((s) => s.solid && s.kind !== 'car');
  // parked cars count (a tree moved to the kerb mustn't stand in a car's way), but are never moved
  const { rect } = t.tile;
  const nearTile = (s) => s.x > rect.x0 - 3 && s.x < rect.x1 + 3 && s.z > rect.z0 - 3 && s.z < rect.z1 + 3;
  const solids = [...own, ...things.filter((s) => s.solid && s.kind === 'car'), ...fixed.filter((s) => s.solid && nearTile(s))];
  const dropped = new Set();
  /** Whether s would stand on another solid thing at `at`. */
  const crowds = (s, [x, z]) => solids.some((o) => o !== s && !dropped.has(o) && Math.hypot(o.x - x, o.z - z) < (o.solid + s.solid) * 0.85);

  // nothing solid on a cycle track (the outer strip of a road): out to the sidewalk, or out
  for (const s of own) {
    if (!MOVABLE.has(s.kind)) continue;
    const road = roadAt(t, s.x, s.z, 2);
    if (!road || road.d >= 0 || road.d < -trackBeside(road, s.x, s.z)) continue;
    const spot = toPavement(t, s.x, s.z, 0.2);
    if (spot && !crowds(s, spot)) [s.x, s.z] = spot;
    else if (DROPPABLE.has(s.kind)) dropped.add(s);
  }

  // every sidewalk in the tile, cross-section by cross-section (every half unit along it): where the map leaves a
  // walker's width of it, the things on it must leave him a spot to stand somewhere across it
  let near = solids; // the solid things near the stretch being checked (set per stretch below: most stretches have none)
  const blockedBy = (x, z) => near.filter((o) => !dropped.has(o) && Math.abs(o.x - x) < 1 && Math.abs(o.z - z) < 1 && Math.hypot(o.x - x, o.z - z) < o.solid + WALK.radius);
  const mapStops = (x, z) => idx.buildingAt(x, z, BUILDING_CLEARANCE) !== null || idx.inWater(x, z) || siteBlocks(x, z) || !t.inRegion(x, z); // as the walk rules
  for (const st of idx.streetsIn(rect.x0 - REACH, rect.z0 - REACH, rect.x1 + REACH, rect.z1 + REACH)) {
    if (!st.sides) continue;
    st.sides.forEach((side, i) => {
      if (!side.sidewalk) return;
      const sign = i === 0 ? 1 : -1;
      const lines = sidewalkLines(st, i);
      const mid = lines[Math.floor(lines.length / 2)];
      for (let k = 0; k < st.pts.length - 1; k++) {
        const [p, q] = [st.pts[k], st.pts[k + 1]]; // a stretch nowhere near this tile: skip it whole
        const m = st.half + side.sidewalk + 1.2;
        if (Math.max(p[0], q[0]) < rect.x0 - m || Math.min(p[0], q[0]) > rect.x1 + m || Math.max(p[1], q[1]) < rect.z0 - m || Math.min(p[1], q[1]) > rect.z1 + m) continue;
        // the solid things that could touch this stretch's sidewalk at all; none (most stretches): nothing to check
        near = solids.filter((o) => { const r = o.solid + WALK.radius + m; return o.x > Math.min(p[0], q[0]) - r && o.x < Math.max(p[0], q[0]) + r && o.z > Math.min(p[1], q[1]) - r && o.z < Math.max(p[1], q[1]) + r; });
        if (!near.length) continue;
        const L = Math.hypot(mid[k + 1][0] - mid[k][0], mid[k + 1][1] - mid[k][1]); // measured along the sidewalk itself
        for (let u = 0.25; u < L; u += 0.25) {
          const f = u / L;
          const at = (ln) => [ln[k][0] + (ln[k + 1][0] - ln[k][0]) * f, ln[k][1] + (ln[k + 1][1] - ln[k][1]) * f];
          const spots = lines.map(at);
          const [cx, cz] = spots[0];
          if (cx < rect.x0 - REACH || cx >= rect.x1 + REACH || cz < rect.z0 - REACH || cz >= rect.z1 + REACH || !t.inRegion(cx, cz)) continue; // (a little past its edge: its things may close a neighbour's sidewalk)
          // only a cross-section with something solid on it can be closed: the rest need no map check (most of them)
          const [ex, ez] = spots[spots.length - 1];
          const [x0, x1, z0, z1] = [Math.min(cx, ex), Math.max(cx, ex), Math.min(cz, ez), Math.max(cz, ez)];
          const touches = (o) => { const r = o.solid + WALK.radius; return o.x > x0 - r && o.x < x1 + r && o.z > z0 - r && o.z < z1 + r; };
          if (!near.some((o) => !dropped.has(o) && touches(o))) continue;
          let run = 0;
          let wide = 0;
          for (const [x, z] of spots) { run = mapStops(x, z) ? 0 : run + 1; wide = Math.max(wide, run); }
          if (wide * 0.05 < GAP - 0.06) continue; // the map leaves no walker's width here: the road is the way
          // open: two neighbouring spots across it where he can stand (one alone is too fine a thread to count on)
          const open = () => spots.some(([x, z], n) => n > 0 && !mapStops(x, z) && !blockedBy(x, z).length && !mapStops(...spots[n - 1]) && !blockedBy(...spots[n - 1]).length);
          if (open()) continue;
          // who closes it, small things first: a rack, a bus stop, a sign, a light or a tree moves to the kerb's
          // edge (nothing goes out onto the road); a rack, a bin or a bench that still closes it is left out
          const culprits = [...new Set(spots.flatMap(([x, z]) => blockedBy(x, z)))].filter((o) => own.includes(o) || (o.kind === 'car' && things.includes(o))).sort((a, b) => order(a) - order(b));
          for (const o of culprits) {
            if (KERBSIDE.has(o.kind)) {
              const [kx, kz] = at(offsetLine(st.pts, sign * (st.half + KERB_EDGE + o.solid * 0.5)));
              const was = [o.x, o.z];
              if (Math.hypot(kx - o.x, kz - o.z) < MAX_SHIFT && !crowds(o, [kx, kz]) && !onRoad(idx, kx, kz) && !idx.inWater(kx, kz)) [o.x, o.z] = [kx, kz];
              if (!open() && DROPPABLE.has(o.kind)) { [o.x, o.z] = was; dropped.add(o); }
              // a bus stop or a sign that still closes it slides along the kerb, a little up or down the street
              for (const shift of open() || DROPPABLE.has(o.kind) ? [] : SLIDES) {
                const v = (u + shift) / L;
                if (v < 0 || v > 1) continue;
                const k2 = offsetLine(st.pts, sign * (st.half + KERB_EDGE + o.solid * 0.5));
                const spot = [k2[k][0] + (k2[k + 1][0] - k2[k][0]) * v, k2[k][1] + (k2[k + 1][1] - k2[k][1]) * v];
                if (crowds(o, spot) || onRoad(idx, ...spot) || mapStops(...spot)) continue; // round a corner: another road
                [o.x, o.z] = spot;
                if (open()) break;
              }
              if (!open() && o.kind === 'traffic-light') { [o.x, o.z] = was; dropped.add(o); } // its crossing still shows
            } else if (DROPPABLE.has(o.kind) || o.kind === 'car') dropped.add(o); // (its own parked car too: a neighbour's rack can't move for it)
            if (open()) break;
          }
        }
      }
    });
  }
  return things.filter((s) => !dropped.has(s));
}
