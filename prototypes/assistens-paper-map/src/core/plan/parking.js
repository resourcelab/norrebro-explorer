/**
 * Parked cars, where Copenhagen's parking register says the spaces are (p_pladser: tools/import-kk.mjs): each stretch
 * along a kerb with its number of spaces and how they are marked (along the kerb, or angled at 45°, 60°, 90°...).
 * Cars fill most of the spaces (a weekday's worth), against the kerb on the register line's side (or in a row down the
 * middle of a wide street where the register puts one), nose to the kerb when angled, leaving a lane down
 * the middle; angled rows keep their marked angle (on a tight street, a little smaller cars). So the streets look the way a
 * child walking them sees them: lined with cars where they are lined, empty where they are not.
 *
 * Where the city's survey has the bays painted (tile.street marks 'parking': the lines between angled and square
 * bays), those bays are a stretch's spaces: its cars stand square in them, at their angle, nose to the kerb, no
 * bigger than they are (paintedBays below); the register's even spacing fills only the unpainted rest. Cars along the kerb keep the register's even spacing (their short end ticks are too few
 * in the survey to find the bays by).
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
  const bays = paintedBays(t.tile.street);
  for (const p of t.tile.parking) {
    const along = lengthOf(p.pts);
    if (along < 0.5) continue;
    const pitch = along / p.n;
    const angled = p.a > 0;
    const a = (p.a * Math.PI) / 180;
    // the painted bays along a stretch are its spaces (angled or square: the paint is newer than the register's type,
    // which calls some painted rows "along the kerb"); the register's even spacing fills only the unpainted rest
    const mine = bays.filter((b) => !b.taken && nearLine(p.pts, b.x, b.z, BAY_REACH));
    for (const b of mine) {
      b.taken = true;
      if (b.x < rect.x0 || b.x >= rect.x1 || b.z < rect.z0 || b.z >= rect.z1 || !t.inRegion(b.x, b.z)) continue;
      const r = rng(seedOf(`car:${Math.round(b.x * 10)},${Math.round(b.z * 10)}`));
      if (r() > FILLED) continue;
      const road = roadAt(t, b.x, b.z, ROAD_REACH);
      if (road && !road.s.fitted) continue; // (the paint lines up only with a road drawn at its surveyed width)
      // nose in toward the kerb: along the bay, the way that points away from the road's middle
      let yaw = b.yaw;
      if (road) {
        const [ra, rb] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
        const side = (b.x - ra[0]) * (rb[1] - ra[1]) - (b.z - ra[1]) * (rb[0] - ra[0]);
        const [nx, nz] = side >= 0 ? [rb[1] - ra[1], -(rb[0] - ra[0])] : [-(rb[1] - ra[1]), rb[0] - ra[0]];
        if (Math.cos(yaw) * nx + Math.sin(yaw) * nz < 0) yaw += Math.PI;
      }
      const car = { x: b.x, z: b.z, yaw, len: Math.min(CAR.len, b.len * 0.96), wid: Math.min(CAR.wid, b.wid * 0.86), paint: Math.floor(r() * PAINTS) };
      if (crossings.some((c) => Math.hypot(c.x - car.x, c.z - car.z) < c.length / 2 + 0.7)) continue;
      // on the road, most of its length (where the paint runs well past the drawn kerb, the bay stays empty)
      const ends = [-0.3, 0, 0.3].map((f) => [car.x + Math.cos(yaw) * car.len * f, car.z + Math.sin(yaw) * car.len * f]);
      if (road && !ends.every(([x, z]) => onRoad(t.tile.index, x, z))) continue;
      if (t.tile.index.buildingAt(car.x, car.z, 0)) continue;
      if (out.some((o) => overlaps(o, car))) continue;
      out.push(car);
    }
    for (let k = 0; k < p.n; k++) {
      const [sx, sz, ux, uz] = pointAt(p.pts, (k + 0.5) * pitch);
      // painted here: a bay's (a car along the kerb takes a car's length of it)
      if (mine.some((b) => Math.hypot(b.x - sx, b.z - sz) < BAY_REACH + (angled ? pitch / 2 : CAR.len / 2))) continue;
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

// painted bays: the lines between them are strokes this long and thin (m), side by side this far apart (m)
const DIVIDER = { min: 3.5, max: 6.8, thin: 0.5 };
const BAY_WIDTH = { min: 1.8, max: 3.4 };
const BAY_REACH = 3.5 * SCALE; // units: a painted bay this near an angled register line is one of its spaces

/**
 * The painted bays round a tile, from the survey's parking marks (thin outlines of painted strokes): two long strokes
 * side by side, near parallel, are the sides of a bay; its middle is between them, its length theirs. [{ x, z, yaw,
 * len, wid, taken }] in units (yaw along the bay; taken: by a stretch, as planParking goes).
 */
export function paintedBays(street) {
  if (!street) return [];
  const strokes = [];
  for (const m of street.marks) {
    if (m.k !== 'parking') continue;
    const pts = m.pts.length > 2 && m.pts[0][0] === m.pts[m.pts.length - 1][0] && m.pts[0][1] === m.pts[m.pts.length - 1][1] ? m.pts.slice(0, -1) : m.pts;
    if (pts.length < 2) continue;
    let [cx, cz] = [0, 0];
    for (const [x, z] of pts) { cx += x; cz += z; }
    [cx, cz] = [cx / pts.length, cz / pts.length];
    let [sxx, sxz, szz] = [0, 0, 0];
    for (const [x, z] of pts) { sxx += (x - cx) ** 2; sxz += (x - cx) * (z - cz); szz += (z - cz) ** 2; }
    const angle = 0.5 * Math.atan2(2 * sxz, sxx - szz); // the stroke's long axis
    const [ux, uz] = [Math.cos(angle), Math.sin(angle)];
    let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of pts) {
      const a = (x - cx) * ux + (z - cz) * uz;
      const b = -(x - cx) * uz + (z - cz) * ux;
      [a0, a1, b0, b1] = [Math.min(a0, a), Math.max(a1, a), Math.min(b0, b), Math.max(b1, b)];
    }
    const [L, W] = [(a1 - a0) / SCALE, (b1 - b0) / SCALE];
    if (L < DIVIDER.min || L > DIVIDER.max || W > DIVIDER.thin) continue;
    strokes.push({ x: cx + ux * (a0 + a1) / 2, z: cz + uz * (a0 + a1) / 2, ux, uz, len: L * SCALE });
  }
  const bays = [];
  for (const s of strokes) {
    // its neighbour on one side (the +normal side, so each bay is found once)
    let best = null;
    for (const o of strokes) {
      if (o === s || Math.abs(s.ux * o.ux + s.uz * o.uz) < 0.97) continue;
      const [dx, dz] = [o.x - s.x, o.z - s.z];
      const across = (-dx * s.uz + dz * s.ux) / SCALE;
      const along = Math.abs(dx * s.ux + dz * s.uz);
      if (across < BAY_WIDTH.min || across > BAY_WIDTH.max || along > s.len * 0.8) continue;
      if (!best || across < best.across) best = { o, across };
    }
    if (!best) continue;
    const { o, across } = best;
    bays.push({ x: (s.x + o.x) / 2, z: (s.z + o.z) / 2, yaw: Math.atan2(s.uz, s.ux), len: Math.min(s.len, o.len), wid: across * SCALE, taken: false });
  }
  return bays;
}

const nearLine = (pts, x, z, reach) => {
  for (let i = 1; i < pts.length; i++) if (segmentDistance(x, z, pts[i - 1], pts[i]) < reach) return true;
  return false;
};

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
