/**
 * Parked cars, where Copenhagen's parking register says the spaces are (p_pladser: tools/import-kk.mjs): each stretch
 * along a kerb with its number of spaces and how they are marked (along the kerb, or angled at 45°, 60°, 90°...).
 * Cars fill most of the spaces (a weekday's worth), standing where the register's line is across the street (stretched
 * like the drawn street, kept on it), nose to the kerb when angled, so the streets look the way a child walking them sees them: lined with cars where they are
 * lined, empty where they are not.
 *
 * Returns [{ x, z, yaw, len, wid, paint }] for the cars standing in this tile (units; yaw: the car's heading, radians,
 * 0 = facing +x). A stretch is listed by every tile it reaches, and each tile keeps the cars whose middle it owns.
 */
import { SCALE, TOY } from '../../config.js';
import { roadAt, onRoad, ROADS } from './street.js';
import { segmentDistance } from '../map/math.js';
import { rng, seedOf } from '../random.js';

const CAR = { len: 4.4 * TOY.car * SCALE, wid: 1.8 * TOY.car * SCALE }; // units
const FILLED = 0.82; // share of spaces with a car in
const PAINTS = 9; // how many car colours a style offers; paint picks one
const ROAD_REACH = 2.5; // units: a stretch further than this from any road is a car park off the street

export function planParking(t) {
  const out = [];
  const { rect } = t.tile;
  const crossings = t.crossings ?? [];
  for (const p of t.tile.parking) {
    const along = lengthOf(p.pts);
    if (along < 0.5) continue;
    const pitch = along / p.n;
    const angled = p.a > 0;
    const a = (p.a * Math.PI) / 180;
    for (let k = 0; k < p.n; k++) {
      const [sx, sz, ux, uz] = pointAt(p.pts, (k + 0.5) * pitch);
      if (sx < rect.x0 || sx >= rect.x1 || sz < rect.z0 || sz >= rect.z1 || !t.inRegion(sx, sz)) continue;
      const r = rng(seedOf(`car:${Math.round(sx * 10)},${Math.round(sz * 10)}`));
      if (r() > FILLED) continue;
      // the car's size: shorter than the space it is in (a tight street packs them closer than life)
      const len = Math.min(CAR.len, (angled ? CAR.len : pitch) * 0.92);
      const wid = Math.min(CAR.wid, angled ? pitch * Math.sin(a) * 0.88 : CAR.wid);
      // how far it reaches out from the kerb, and its heading: along the stretch, or turned in by the marked angle
      const depth = angled ? len * Math.sin(a) + wid * Math.cos(a) : wid;
      let [x, z] = [sx, sz];
      let heading = Math.atan2(uz, ux);
      const road = roadAt(t, sx, sz, ROAD_REACH);
      if (road) {
        // onto the road's drawn edge, on the stretch's side of the middle line
        const [ra, rb] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
        const L = Math.hypot(rb[0] - ra[0], rb[1] - ra[1]) || 1;
        const [dx, dz] = [(rb[0] - ra[0]) / L, (rb[1] - ra[1]) / L];
        const s = Math.max(0, Math.min(L, (sx - ra[0]) * dx + (sz - ra[1]) * dz));
        const [cx, cz] = [ra[0] + dx * s, ra[1] + dz * s];
        let [nx, nz] = [-dz, dx]; // toward the stretch's side
        if ((sx - cx) * nx + (sz - cz) * nz < 0) [nx, nz] = [-nx, -nz];
        // as far out as the register's line lies from the middle, stretched like the drawn street (TOY.streetWiden):
        // a kerbside row lands on the drawn kerb, a row down the middle of a wide street stays in the middle
        const off = (sx - cx) * nx + (sz - cz) * nz;
        // never over the kerb, nor on a cycle track (the road's outer strip on that side)
        const side = road.s.sides?.[(sx - cx) * (rb[1] - ra[1]) - (sz - cz) * (rb[0] - ra[0]) >= 0 ? 0 : 1];
        const edge = road.s.half - (side?.track ?? 0) - (side?.track ? 0.05 : 0.12);
        const out_ = Math.max(depth / 2, Math.min(off * TOY.streetWiden, edge - depth / 2));
        [x, z] = [cx + nx * out_, cz + nz * out_];
        heading = Math.atan2(dz, dx);
        if (angled) heading = Math.atan2(nz, nx) + (Math.PI / 2 - a); // nose in toward the kerb, all one way
      } else if (t.tile.index.buildingAt(sx, sz, 0.2)) continue; // a car park under a roof: not seen
      if (crossings.some((c) => Math.hypot(c.x - x, c.z - z) < c.length / 2 + 0.7)) continue; // never on the zebra
      if (road && !onRoad(t.tile.index, x, z)) continue; // the road bends away: it would stand on the pavement
      if (t.tile.index.buildingAt(x, z, 0)) continue; // a road drawn under an arch or a passage
      if (road && inJunction(t, road.s, x, z, depth)) continue; // where another street crosses: nobody parks there
      out.push({ x, z, yaw: heading, len, wid, paint: Math.floor(r() * PAINTS) });
    }
  }
  return out;
}

/** Whether a car at (x, z) would stand on another street's drawn width (a junction, a corner). */
function inJunction(t, own, x, z, depth) {
  const r = 3;
  for (const s of t.tile.index.streetsIn(x - r, z - r, x + r, z + r)) {
    if (s === own || !ROADS.has(s.kind) || (s.name && s.name === own.name)) continue;
    for (let i = 0; i < s.pts.length - 1; i++) if (segmentDistance(x, z, s.pts[i], s.pts[i + 1]) < s.half + depth * 0.6) return true;
  }
  return false;
}

const lengthOf = (pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };

/** The point `d` along a polyline and the direction there: [x, z, ux, uz]. */
function pointAt(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i === pts.length - 1) {
      const f = L ? Math.min(1, d / L) : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1)];
    }
    d -= L;
  }
  return [...pts[0], 1, 0];
}
