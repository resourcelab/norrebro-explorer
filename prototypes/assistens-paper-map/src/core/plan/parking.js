/**
 * Parked cars, where Copenhagen's parking register says the spaces are (p_pladser: tools/import-kk.mjs): each stretch
 * along a kerb with its number of spaces and how they are marked (along the kerb, or angled at 45°, 60°, 90°...).
 * Cars fill most of the spaces (a weekday's worth), against the kerb on the register line's side (or in a row down the
 * middle of a wide street where the register puts one), nose to the kerb when angled, leaving a lane down
 * the middle; angled rows keep their marked angle (on a tight street, a little smaller cars). So the streets look the way a
 * child walking them sees them: lined with cars where they are lined, empty where they are not.
 *
 * Returns [{ x, z, yaw, len, wid, paint }] for the cars standing in this tile (units; yaw: the car's heading, radians,
 * 0 = facing +x). A stretch is listed by every tile it reaches, and each tile keeps the cars whose middle it owns.
 */
import { SCALE, TOY, WALK } from '../../config.js';
import { roadAt, onRoad, ROADS } from './street.js';
import { segmentDistance } from '../map/math.js';
import { BUILDING_CLEARANCE } from '../map/walk.js';
import { SOLID } from '../solid.js';
import { rng, seedOf } from '../random.js';

const CAR = { len: 4.4 * TOY.car * SCALE, wid: 1.8 * TOY.car * SCALE }; // units
const FILLED = 0.41; // share of spaces with a car in: about half what the street really has, so the kerbs breathe
const PAINTS = 9; // how many car colours a style offers; paint picks one
const ROAD_REACH = 2.5; // units: a stretch further than this from any road is a car park off the street
const DRIVE = 3.2 * TOY.streetWiden * SCALE; // units: the lane left free down the middle for traffic (3.2 m, widened)
const DRIVE_FITTED = 3.0 * SCALE; // on a road drawn as surveyed (its real width): the real lane, 3 m
const KERB_GAP = 0.06; // units between a parked car and the kerb (or the cycle track's kerb)
const MIDDLE = 0.3; // a register line nearer the middle than this share of the half-width is a row down the middle
const MIN_FIT = 0.75; // an angled row on a tight street: its cars drawn down to this share of their size, to fit
// the walker must always get past a parked car on the sidewalk side: his centre needs this much room between the car's
// reach (its solid plus his radius) and where the house fronts stop him (BUILDING_CLEARANCE)
const PASS = 0.12;
const LOOK_OUT = 2; // units past the kerb searched for the house fronts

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
      let len = Math.min(CAR.len, (angled ? CAR.len : pitch) * 0.92);
      let wid = Math.min(CAR.wid, angled ? pitch * Math.sin(a) * 0.88 : CAR.wid);
      // how far it reaches out from the kerb, and its heading: along the stretch, or turned in by the marked angle
      let depth = angled ? len * Math.sin(a) + wid * Math.cos(a) : wid;
      let [x, z] = [sx, sz];
      let heading = Math.atan2(uz, ux);
      const road = roadAt(t, sx, sz, ROAD_REACH);
      if (road) {
        const [ra, rb] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
        const L = Math.hypot(rb[0] - ra[0], rb[1] - ra[1]) || 1;
        const [dx, dz] = [(rb[0] - ra[0]) / L, (rb[1] - ra[1]) / L];
        const s = Math.max(0, Math.min(L, (sx - ra[0]) * dx + (sz - ra[1]) * dz));
        const [cx, cz] = [ra[0] + dx * s, ra[1] + dz * s];
        let [nx, nz] = [-dz, dx]; // toward the stretch's side
        if ((sx - cx) * nx + (sz - cz) * nz < 0) [nx, nz] = [-nx, -nz];
        const off = (sx - cx) * nx + (sz - cz) * nz;
        // the carriageway on each side: up to the kerb, or to the cycle track's kerb
        const sides = road.s.sides ?? [];
        const edgeOf = (side) => road.s.half - (side?.track ?? 0) - KERB_GAP;
        const mine = sides[(sx - cx) * (rb[1] - ra[1]) - (sz - cz) * (rb[0] - ra[0]) >= 0 ? 0 : 1];
        const edge = edgeOf(mine);
        // room for a row on each side and a free lane between. An angled row keeps its real angle: where it doesn't
        // fit, its cars are drawn a little smaller (down to MIN_FIT), and where even that doesn't fit they stand as
        // marked and the lane between is narrower. A car along the kerb that doesn't fit isn't drawn.
        const drive = road.s.fitted ? DRIVE_FITTED : DRIVE;
        const room = (edgeOf(sides[0]) + edgeOf(sides[1] ?? sides[0]) - drive) / 2;
        // (on a road drawn at its real width, a car along the kerb is drawn smaller where it doesn't fit, as an angled one)
        if ((angled || road.s.fitted) && depth > room) {
          const f = Math.max(MIN_FIT, room / depth);
          if (!angled && depth * f > room + 0.02) continue; // still too big along the kerb: the space stays empty
          [len, wid, depth] = [len * f, wid * f, depth * f];
        } else if (depth > room + 0.02) continue;
        const middle = Math.abs(off * (road.s.fitted ? 1 : TOY.streetWiden)) < road.s.half * MIDDLE && road.s.half > 2 * depth + drive;
        let out_ = middle ? depth / 2 + drive / 2 : edge - depth / 2; // against the kerb, or a row down the middle
        if (!middle) {
          // where the house fronts stand close to a widened street, the car moves out from the kerb until the walker
          // fits between it and the houses; if the road has no room for that, the space is left empty
          // (scanned from the middle of the road: on a widened street a house front can stand inside the drawn road)
          // (and along the car's whole length, front to back: a house corner can stand beside one end)
          let wall = road.s.half + LOOK_OUT;
          for (const along of [-len / 2 - 0.2, 0, len / 2 + 0.2]) {
            for (let d = depth / 2; d < wall; d += 0.05) { // (nearer the middle than half a car can't matter)
              const [px, pz] = [cx + dx * along + nx * d, cz + dz * along + nz * d];
              if (t.tile.index.buildingAt(px, pz, BUILDING_CLEARANCE) !== null || t.tile.index.inWater(px, pz)) { wall = d; break; }
            }
          }
          const most = wall - SOLID.car - WALK.radius - PASS; // the furthest out the car's centre may be
          if (out_ > most) {
            if (most < depth / 2 + 0.1) continue; // no room for both him and a car here
            out_ = most;
          }
        }
        [x, z] = [cx + nx * out_, cz + nz * out_];
        heading = Math.atan2(dz, dx);
        if (angled) heading = Math.atan2(nz, nx) + (Math.PI / 2 - a); // nose in toward the kerb, all one way
      } else if (t.tile.index.buildingAt(sx, sz, 0.2)) continue; // a car park under a roof: not seen
      if (crossings.some((c) => Math.hypot(c.x - x, c.z - z) < c.length / 2 + 0.7)) continue; // never on the zebra
      if (road && !onRoad(t.tile.index, x, z)) continue; // the road bends away: it would stand on the pavement
      if (t.tile.index.buildingAt(x, z, 0)) continue; // a road drawn under an arch or a passage
      if (road && inJunction(t, road.s, x, z, depth)) continue; // where another street crosses: nobody parks there
      const car = { x, z, yaw: heading, len, wid, paint: Math.floor(r() * PAINTS) };
      if (out.some((o) => overlaps(o, car))) continue; // two register lines that land on the same kerb: one row
      out.push(car);
    }
  }
  return out;
}

/** Whether two parked cars overlap (each a box: its length along its heading, its width across). */
function overlaps(a, b) {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const [ux, uz] = [Math.cos(a.yaw), Math.sin(a.yaw)];
  const along = Math.abs(dx * ux + dz * uz);
  const across = Math.abs(-dx * uz + dz * ux);
  const turn = Math.abs(Math.sin(b.yaw - a.yaw)); // b turned across a: its length counts across, its width along
  const bAlong = b.len * (1 - turn) + b.wid * turn;
  const bAcross = b.wid * (1 - turn) + b.len * turn;
  return along < (a.len + bAlong) / 2 * 0.95 && across < (a.wid + bAcross) / 2 * 0.95;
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
