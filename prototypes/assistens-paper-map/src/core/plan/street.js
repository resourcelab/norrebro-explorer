/**
 * Street furniture and road markings, planned per tile (see plan/neighbourhood.js for the context `t`), all from what
 * OpenStreetMap maps where it maps it:
 *
 *   benches, bike racks, bins, picnic tables, drinking taps, street lamps, bus stops
 *   zebra crossings, and traffic lights at the ones with signals
 *
 * Streets are drawn wider than mapped (TOY.streetWiden), so something mapped on the kerb can fall on the drawn
 * carriageway. Such a thing is moved straight out onto the pavement (toPavement) rather than dropped; only if there is
 * no room within reach is it left out.
 */
import { SCALE } from '../../config.js';
import { segmentDistance } from '../map/math.js';
import { freeGround } from './neighbourhood.js';
import { benchPlace, benchFacing } from './benches.js';


/** Streets cars drive on: nothing stands on their drawn width. Footways, cycleways and squares are walkable ground. */
export const ROADS = new Set(['primary', 'secondary', 'tertiary', 'tertiary_link', 'residential', 'living_street', 'unclassified', 'service', 'busway']);
const KERB = 0.25; // units out from the drawn road edge that a moved thing stands
const MOVE_REACH = 2.5; // units: further than this from where it was mapped, a thing is dropped instead
/** How close two of the same kind may stand (units): benches in a row, racks along a wall. */
const SPACING = { bench: 0.6, bikes: 0.9, bin: 1.5, picnic: 1.6, tap: 1.5, lamp: 2, 'bus-stop': 4 };

/** True when (x, z) is on a road's drawn width (a spatial index's view: no planning context needed). */
export function onRoad(index, x, z) {
  for (const s of index.streetsIn(x - 3, z - 3, x + 3, z + 3)) {
    if (!ROADS.has(s.kind)) continue;
    for (let i = 0; i < s.pts.length - 1; i++) if (segmentDistance(x, z, s.pts[i], s.pts[i + 1]) - s.half < -0.15) return true;
  }
  return false;
}

/**
 * Whether (x, z) is street space a fence or a wall can't stand on: a road's drawn width with its sidewalks, or a
 * footway, a cycleway or a path (a little wider than drawn, so a gate in a fence is wide enough to walk through).
 */
export function onStreetSpace(t, x, z) {
  for (const s of t.tile.index.streetsIn(x - 4, z - 4, x + 4, z + 4)) {
    const reach = s.half + (s.sides ? Math.max(s.sides[0].sidewalk, s.sides[1].sidewalk) : 0.35) + 0.1;
    for (let i = 0; i < s.pts.length - 1; i++) if (segmentDistance(x, z, s.pts[i], s.pts[i + 1]) < reach) return true;
  }
  return false;
}

/** The nearest road segment at (x, z), with the distance from its drawn edge (negative: on it). */
export function roadAt(t, x, z, reach = 4) {
  let best = null;
  for (const s of t.tile.index.streetsIn(x - reach, z - reach, x + reach, z + reach)) {
    if (!ROADS.has(s.kind)) continue;
    for (let i = 0; i < s.pts.length - 1; i++) {
      const d = segmentDistance(x, z, s.pts[i], s.pts[i + 1]) - s.half;
      if (!best || d < best.d) best = { s, i, d };
    }
  }
  return best;
}

/**
 * The width (units) of the cycle track on the side of road `road` (from roadAt) that (x, z) is on, or 0. The track is
 * the outer strip of the drawn road: from road.d = -track to 0.
 */
export function trackBeside(road, x, z) {
  if (!road.s.sides) return 0;
  const [a, b] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
  const left = (x - a[0]) * (b[1] - a[1]) - (z - a[1]) * (b[0] - a[0]) >= 0; // left of the way's direction (x east, z south)
  return road.s.sides[left ? 0 : 1].track;
}

/** Whether (x, z) is on a cycle track (the outer strip of a road; separate cycleways are paths you may walk across). */
export function onCycleTrack(t, x, z) {
  const road = roadAt(t, x, z, 2);
  return Boolean(road) && road.d < 0 && road.d >= -trackBeside(road, x, z);
}

/** Whether (x, z) is on a carriageway: a road, not its cycle tracks (where cars drive, and where a child mustn't step). */
export function onCarriageway(t, x, z) {
  const road = roadAt(t, x, z, 3);
  return Boolean(road) && road.d < -trackBeside(road, x, z) - 0.15;
}

/**
 * (x, z), or the nearest pavement spot to it if it lies on a road's drawn width: straight out from the road, to the
 * side it was mapped on. Returns [x, z] or null when there is no free ground close enough.
 */
export function toPavement(t, x, z, room = 0.3, use = 'furniture') {
  let [px, pz] = [x, z];
  for (let pass = 0; pass < 3; pass++) {
    const road = roadAt(t, px, pz);
    if (!road || road.d >= KERB * 0.6) break; // (a cycle track is inside the road's drawn width: past the road is past it)
    const [a, b] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const L = Math.hypot(dx, dz) || 1;
    let [nx, nz] = [-dz / L, dx / L];
    if ((px - a[0]) * nx + (pz - a[1]) * nz < 0) [nx, nz] = [-nx, -nz]; // the side it was mapped on
    const push = KERB - road.d;
    [px, pz] = [px + nx * push, pz + nz * push];
  }
  if (Math.hypot(px - x, pz - z) > MOVE_REACH) return null;
  const road = roadAt(t, px, pz);
  if (road && road.d < KERB * 0.5) return null; // a narrow island between two roads
  return freeGround(t, px, pz, room, use) ? [px, pz] : null;
}

/**
 * Mapped street furniture: { benches, racks, bins, picnics, taps, lamps, busStops }, each [{ x, z, yaw? }]; a bench
 * also its facing (core/plan/benches.js: its back to a wall and set against it, else facing the water or the nearest way).
 * A bike-parking strip mapped as an area gets a rack every 2.5 m along it.
 */
const LANE = 2.6 * SCALE; // units in from the kerb (or the cycle track's kerb) that a parking lane takes

export function planStreetFurniture(t) {
  const out = { bench: [], bikes: [], bin: [], picnic: [], tap: [], lamp: [], 'bus-stop': [] };
  const place = (kind, x, z, yaw, reg = false) => {
    if (!out[kind]) return; // (a tile's props are its own: each is mapped in one tile only)
    // from Copenhagen's register: where the city has it, on free ground (not in a building or water, clear of the
    // cemetery's walls and gates) beside a road drawn as built
    // (only beside a road drawn as surveyed, or away from roads: beside one drawn from OpenStreetMap's guessed width,
    // the city's spot can fall on the drawn road, and it goes to the drawn pavement as before)
    const road = roadAt(t, x, z);
    // a rack the city stands out in a parking lane (a bike corral, where a car would park): on a road drawn as
    // surveyed it stands there too, off the cycle track, the parked cars making room (core/world.js)
    if (reg && kind === 'bikes' && road?.s.fitted && onRoad(t.tile.index, x, z)) {
      const track = trackBeside(road, x, z);
      const inLane = road.d <= -track - 0.05 && road.d >= -track - LANE;
      if (inLane && t.tile.index.buildingAt(x, z, 0.05) === null && !t.tile.index.inWater(x, z)) {
        out.bikes.push({ x, z, yaw: yaw ?? streetYaw(t, x, z), fixed: true, lane: true });
      }
      return;
    }
    const use = kind === 'bus-stop' || kind === 'lamp' ? 'street' : 'furniture';
    const asIs = reg && freeGround(t, x, z, 0.05, use) && (!road || road.s.fitted) && !onRoad(t.tile.index, x, z);
    const spot = asIs ? [x, z] : toPavement(t, x, z, kind === 'bus-stop' ? 0.5 : 0.3, use);
    if (!spot || (!asIs && out[kind].some((q) => Math.hypot(q.x - spot[0], q.z - spot[1]) < SPACING[kind]))) return;
    if (kind === 'bench') {
      const b = asIs ? { x, z, facing: benchFacing(t, x, z) } : benchPlace(t, ...spot);
      out.bench.push({ x: b.x, z: b.z, yaw: yaw ?? streetYaw(t, b.x, b.z), facing: b.facing, fixed: asIs });
      return;
    }
    out[kind].push({ x: spot[0], z: spot[1], yaw: yaw ?? streetYaw(t, ...spot), fixed: asIs });
  };
  for (const [x, z, kind, mappedAngle, length, reg] of t.tile.props) {
    // a rack from Copenhagen's register has its length but no direction: it runs along the kerb beside it
    const angle = mappedAngle ?? (length !== undefined ? kerbAngle(t, x, z) : undefined);
    if (kind === 'bikes' && length > 3 * SCALE) {
      const n = Math.max(2, Math.round(length / (2.5 * SCALE)));
      for (let k = 0; k < n; k++) {
        const s = (k - (n - 1) / 2) * (length / n);
        place('bikes', x + Math.cos(angle) * s, z + Math.sin(angle) * s, Math.atan2(-Math.sin(angle), Math.cos(angle)), reg);
      }
    } else if (kind === 'bus-stop') place('bus-stop', x, z);
    else place(kind, x, z, angle === undefined ? undefined : Math.atan2(-Math.sin(angle), Math.cos(angle)), reg);
  }
  return { benches: out.bench, racks: out.bikes, bins: out.bin, picnics: out.picnic, taps: out.tap, lamps: out.lamp, busStops: out['bus-stop'] };
}

/**
 * The street lamps, bollards and road signs where Copenhagen's register has them (tile.street: lamp masts, pullert,
 * skilte_total). Each stands where the city has it, on free ground beside a road drawn as surveyed (or away from
 * roads); beside a road drawn at its guessed, widened width it is moved out onto the drawn pavement. A post the register
 * lists several signs on is one post: its signs stacked, the most telling first.
 * Returns { lamps: [{ x, z, toward }], bollards: [{ x, z, type }], signs: [{ x, z, yaw, codes }] }: yaw the way the sign faces,
 * toward the traffic coming at it (driving on the right); toward: the direction to the nearest road's middle (radians,
 * atan2(dz, dx)), or null.
 */
const SAME_POST = 0.08; // units (40 cm): signs closer than this are on one post
const SIGN_ORDER = 'BCDAE'; // stop and give way, then bans, orders, warnings, information
export function planRegisterPoints(t) {
  const street = t.tile.street;
  const out = { lamps: [], bollards: [], signs: [] };
  if (!street) return out;
  const spotFor = (x, z, room) => {
    const road = roadAt(t, x, z);
    // (on a cycle track, the game's track being a little wider than the city's: out onto the pavement, by the kerb)
    const onTrack = road && road.d < 0 && road.d >= -trackBeside(road, x, z);
    if (freeGround(t, x, z, 0.03, 'street') && (!road || road.s.fitted) && !onTrack && !onRoad(t.tile.index, x, z)) return [x, z];
    return toPavement(t, x, z, room, 'street');
  };
  for (const [x, z] of street.lamps) {
    const spot = spotFor(x, z, 0.2);
    if (!spot) continue;
    // its arm reaches out over the nearest road (none near: a park lamp, a lantern on top)
    const road = roadAt(t, spot[0], spot[1], 2);
    let toward = null;
    if (road) {
      const [a, b] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const s = Math.max(0, Math.min(L, ((spot[0] - a[0]) * (b[0] - a[0]) + (spot[1] - a[1]) * (b[1] - a[1])) / L));
      const [cx, cz] = [a[0] + ((b[0] - a[0]) / L) * s, a[1] + ((b[1] - a[1]) / L) * s];
      toward = Math.atan2(cz - spot[1], cx - spot[0]);
    }
    out.lamps.push({ x: spot[0], z: spot[1], toward });
  }
  // a bollard stands exactly where it is, on the road too: a row of them is what closes a street to cars (he walks past
  // them: they are not solid)
  for (const [x, z, type] of street.bollards) {
    if (!t.inRegion(x, z) || t.tile.index.buildingAt(x, z, 0) !== null || t.tile.index.inWater(x, z)) continue;
    out.bollards.push({ x, z, type: type ?? null });
  }
  const posts = [];
  for (const [x, z, code] of street.signs) {
    if (!code || !/^[A-E]/.test(code)) continue; // the plates under a sign (numbers, "SO"): not a sign of their own
    const post = posts.find((p) => Math.hypot(p.x - x, p.z - z) < SAME_POST);
    if (post) { if (!post.codes.includes(code)) post.codes.push(code); } else posts.push({ x, z, codes: [code] });
  }
  for (const p of posts) {
    const spot = spotFor(p.x, p.z, 0.15);
    if (!spot) continue;
    const codes = p.codes.sort((a, b) => SIGN_ORDER.indexOf(a[0]) - SIGN_ORDER.indexOf(b[0])).slice(0, 2);
    // facing the traffic on its side of the road: on the right of the way's direction, it comes along it
    const road = roadAt(t, spot[0], spot[1], 3);
    let yaw = 0;
    if (road) {
      const [a, b] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
      const left = (spot[0] - a[0]) * (b[1] - a[1]) - (spot[1] - a[1]) * (b[0] - a[0]) >= 0;
      const heading = Math.atan2(b[1] - a[1], b[0] - a[0]) + (left ? 0 : Math.PI);
      yaw = heading; // the plate's face looks along this: at the cars coming the other way along its kerb
    }
    out.signs.push({ x: spot[0], z: spot[1], yaw, codes });
  }
  return out;
}

/** The direction (radians, in the x-z plane) of the nearest road at (x, z), or 0 when no road is near. */
function kerbAngle(t, x, z) {
  const road = roadAt(t, x, z, 6);
  if (!road) return 0;
  const [a, b] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/** A card's facing beside the nearest road: its face along the road, toward the camera (south). 0 if no road. */
function streetYaw(t, x, z) {
  const road = roadAt(t, x, z, 6);
  if (!road) return 0;
  const [a, b] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
  let [nx, nz] = [-(b[1] - a[1]), b[0] - a[0]];
  if (nz < 0) [nx, nz] = [-nx, -nz];
  return Math.max(-1.2, Math.min(1.2, Math.atan2(nx, nz)));
}

/**
 * Crossings mapped on roads: [{ x, z, angle, length, signals, lights: [[x, z], [x, z]] }]. angle runs ACROSS the road
 * (the way you walk), length is the drawn road's width; lights are the kerb spots for traffic lights when it has
 * signals. A crossing belongs to the tile it is mapped in.
 */
export function planCrossings(t) {
  const out = [];
  for (const [x, z, kind] of t.tile.props) {
    if (!kind.startsWith('crossing:') || kind === 'crossing:no') continue;
    if (x < t.tile.rect.x0 || x >= t.tile.rect.x1 || z < t.tile.rect.z0 || z >= t.tile.rect.z1 || !t.inRegion(x, z)) continue;
    const road = roadAt(t, x, z, 2);
    if (!road || road.d > 0.2) continue; // a crossing of a cycle path or footway: nothing to paint at this scale
    const [a, b] = [road.s.pts[road.i], road.s.pts[road.i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    // slide the crossing onto the road's centre line, across it
    const s = (x - a[0]) * ux + (z - a[1]) * uz;
    const [cx, cz] = [a[0] + ux * s, a[1] + uz * s];
    const [nx, nz] = [-uz, ux];
    const half = road.s.half;
    if (out.some((c) => Math.hypot(c.x - cx, c.z - cz) < half * 2.2)) continue; // the other half of a mapped pair
    const signals = kind === 'crossing:traffic_signals';
    const lights = signals ? [-1, 1].map((k) => toPavement(t, cx + nx * k * (half + 0.3), cz + nz * k * (half + 0.3), 0.1, 'street')).filter(Boolean) : [];
    out.push({ x: cx, z: cz, angle: Math.atan2(nz, nx), length: half * 2, along: Math.atan2(uz, ux), signals, lights });
  }
  return out;
}
