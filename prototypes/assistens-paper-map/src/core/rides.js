/**
 * Bikes to ride: e-bikes (the most common), town bikes, Christianias, long johns and short johns left on the pavements, one or two a tile. Walk up to one
 * and the game offers it (game.state.canPlay, kind 'ride'); press E (game.play()) and he gets on, and the walker goes
 * by the bike's numbers (config.js MOVE_MODES.bike / .christiania, core/movement.js). E again and he gets off: the
 * bike stays parked where he left it, for as long as the game runs.
 *
 *   RIDES[bike]                         { name, verb, icon } for the offer
 *   GET_OFF                             the offer while he rides
 *   planParkedBikes(t, things)          where a tile's bikes stand: [{ x, z, heading, bike }]
 *   bikeNear(things, x, z)              the parked bike he could get on, or null
 *
 * A parked bike is a thing of kind 'bike': { x, z, heading, bike: a kind of src/assets/bikes.js BIKES, seed }. heading as the
 * walker's (0 faces south, +z; π/2 east). It isn't solid: you can walk through a bike, as you'd step past one.
 */
import { ROADS, onRoad, onCycleTrack } from './plan/street.js';
import { polylineDistance } from './map/math.js';
import { freeGround } from './plan/neighbourhood.js';

export const RIDES = {
  bike: { icon: '🚲', name: ['Cykel', 'Bicycle'], verb: ['Cykl!', 'Ride the bike!'] },
  christiania: { icon: '🚲', name: ['Christianiacykel', 'Christiania bike'], verb: ['Kør Christianiacyklen!', 'Ride the Christiania!'] },
  longjohn: { icon: '🚲', name: ['Long John', 'Long john'], verb: ['Kør på Long Johnen!', 'Ride the long john!'] },
  shortjohn: { icon: '🚲', name: ['Short John', 'Short john'], verb: ['Kør på Short Johnen!', 'Ride the short john!'] },
  ebike: { icon: '⚡', name: ['Elcykel', 'E-bike'], verb: ['Kør på elcyklen!', 'Ride the e-bike!'] },
};
export const GET_OFF = { icon: '🚲', name: ['Stå af', 'Get off'], verb: ['Stå af', 'Get off'] };

const REACH = 0.8; // units: how near a bike he must stand to get on
// what's parked, by share (one draw picks it, so the bikes stand where they always did)
// e-bikes are common: about every other tile has one, so one is never far off
const MIX = [['ebike', 0.4], ['christiania', 0.12], ['longjohn', 0.09], ['shortjohn', 0.09]]; // the rest are town bikes
const kindOf = (r) => { let a = 0; for (const [k, p] of MIX) if (r < (a += p)) return k; return 'bike'; };
const KERB_OUT = 0.32; // units past a street's drawn edge: on the pavement, by the kerb
const ROOM = 0.45; // units clear of anything solid
const APART = 3; // units between two bikes

/**
 * Where this tile's bikes stand: by the kerb of its streets, clear of walls, things, roads and cycle lanes, parked a
 * little angled.
 * @param t the planning context (core/plan/neighbourhood.js): tile, rnd, inRegion
 * @param things the tile's things so far (to keep clear of the solid ones)
 */
export function planParkedBikes(t, things) {
  const { rect, streets, index } = t.tile;
  const streetsHere = streets.filter((s) => ROADS.has(s.kind) && s.pts.some(([x, z]) => x >= rect.x0 - 5 && x < rect.x1 + 5 && z >= rect.z0 - 5 && z < rect.z1 + 5));
  const r = t.rnd();
  const want = r < 0.15 ? 0 : r < 0.6 ? 1 : 2;
  const out = [];
  if (!streetsHere.length) return out;
  const solids = things.filter((o) => o.solid || o.run);
  for (let tries = 0; tries < 24 && out.length < want; tries++) {
    const s = streetsHere[Math.floor(t.rnd() * streetsHere.length)];
    const i = Math.floor(t.rnd() * (s.pts.length - 1));
    const [a, b] = [s.pts[i], s.pts[i + 1]];
    const u = t.rnd();
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const L = Math.hypot(dx, dz);
    if (L < 1) continue;
    const side = t.rnd() < 0.5 ? 1 : -1;
    const off = s.half + KERB_OUT;
    const x = a[0] + dx * u - (dz / L) * off * side;
    const z = a[1] + dz * u + (dx / L) * off * side;
    const kind = kindOf(t.rnd());
    const flip = t.rnd() < 0.5 ? 0 : Math.PI;
    const tilt = (t.rnd() - 0.5) * 0.5;
    if (x < rect.x0 || x >= rect.x1 || z < rect.z0 || z >= rect.z1) continue; // a thing belongs to the tile it is in
    if (!freeGround(t, x, z, 0.35) || onRoad(index, x, z) || onCycleTrack(t, x, z) || onCycleway(t, x, z)) continue;
    if (solids.some((o) => (o.run ? Math.hypot(o.x - x, o.z - z) < 1 : Math.hypot(o.x - x, o.z - z) < o.solid + ROOM))) continue;
    if (out.some((q) => Math.hypot(q.x - x, q.z - z) < APART)) continue;
    // along the kerb, either way, a little turned
    out.push({ x, z, heading: Math.atan2(dx, dz) + flip + tilt, bike: kind });
  }
  return out;
}

/** On a cycleway mapped as its own way (the blue lanes beside Nørrebrogade): no place to leave a bike. */
const onCycleway = (t, x, z) => t.tile.streets.some((s) => s.kind === 'cycleway' && s.box[0] - 2 < x && s.box[2] + 2 > x && s.box[1] - 2 < z && s.box[3] + 2 > z && polylineDistance(x, z, s.pts) < s.half + 0.2);

/** The parked bike nearest (x, z) within reach: { thing } or null. */
export function bikeNear(things, x, z) {
  let best = null;
  let bestD = REACH;
  for (const t of things) {
    if (t.kind !== 'bike') continue;
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < bestD) { bestD = d; best = t; }
  }
  return best;
}
