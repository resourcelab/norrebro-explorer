/**
 * The world as a list of THINGS: everything that stands on the map, described by what it is, never by how it looks.
 * Things are the contract between the game core and the styles: a style is told when things arrive and leave and
 * decides how each kind looks (a paper card, a pixel sprite, a flat icon). Every thing is plain data:
 *
 *   { id, kind, category, x, z, tile, solid?, always?, ...fields of its kind }
 *
 *   id      stable string ('tree-6_7-12'), the same on every load, used to say it has come near or gone far
 *   x, z    where it stands (world units; x east, z south). Long things (wall runs) also give a and b.
 *   category  what sort of thing it is (core/kinds.js): a style that doesn't know the kind draws it by this
 *   tile    the tile it belongs to (the one its position falls in), or 'world' for things that are always there
 *   solid   radius (units) the walker cannot enter, or absent. core/colliders.js builds collision from it.
 *   always  true for landmarks: always "near", so a style keeps them standing to steer by
 *
 * Kinds and their fields:
 *   chapel        pts (footprint), yaw                   shed         pts
 *   wall          a, b, wall: 'wall' | 'hedge'           gate-post    -
 *   tree          species, size, seed                    grave        variant, size
 *                 (size: this one's height against the usual for its kind, TOY.heights in config.js: 0.85-1.27)
 *   notable-grave name, index, tall                       bench, lamp, tap
 *   critter       species: 'crow' | 'squirrel'           block        pts, levels, buildingId, use ('school' |
 *                                                                     'kindergarten' | null), useName
 *   playground    equipment: swings | basketswing | slide | climber | sandpit | springy | seesaw | roundabout |
 *                 playhouse; yaw; mapped (true where OpenStreetMap maps it, false where filled in by size)
 *   sport-kit     equipment: goal | hoop | table | ramp; yaw (goals and hoops face down the pitch)
 *   flagpole      name (the school or kindergarten)           fence     a, b, style: fence | hedge | wall
 *   bin, picnic-table (yaw), bus-stop (yaw), traffic-light (yaw)
 *   crossing      a zebra crossing: angle (across the road), along (the road's direction), length (its width),
 *                 signals
 *   bike-rack     lane (true: in a parking lane, as the city has it) corner-sign  names
 *   street-lamp   toward (its arm's way, radians, or null)  bollard   type (the register's material: Varmgalvaniseret,
 *                                                                     Træ, Granit)
 *   road-sign     codes (the Danish sign codes on its post, most telling first: 'C61', 'E33'...), yaw (the way it faces)
 *   fingerpost    arms: [{ name, dx, metres }]          flag         name, color
 *   church        name, pts, tower: [x, z], shape (core/map/shapes.js: its volumes, or null)
 *   shopfront     name, place (OSM type: bakery, cafe...), group (food | shop | everyday | culture), label (the type
 *                 in words), a, b (its two ends on the facade), yaw (the way it faces), height (the shop floor),
 *                 footprint (the block's outline), buildingId
 * Cyclists move, so they are not things: core/traffic.js keeps them in the game state.
 *
 * Where things come from:
 *   describeTile     a tile's own things (blocks, shopfronts, street trees, playground kit, racks, benches, corner
 *                    signs), planned
 *                    from that tile alone with its own random stream
 *   describeSite     a site's things (Assistens: the chapel, walls, graves...), planned once, then handed out to the
 *                    tiles they stand on
 *   describeLandmarks  churches, flags and fingerposts: always there, whatever is loaded
 *   describePlayPins   a marker over every play place (core/map/play-places.js): play-pin { playKind, placeId, name }
 *
 * Sizes: a style draws each kind at its TOY.heights (config.js), times a thing's own `size` where it has one, so every
 * style keeps the same proportions.
 */
import { lookOf, recordGuess } from './world/facades.js';
import { SOLID, kitRun } from './solid.js';
import { treeSolid } from './trees.js';
import { WALK } from '../config.js';
import { planParkedBikes } from './rides.js';
import { benchRun } from './plan/benches.js';
import { KINDS, KIND_CATEGORY } from './kinds.js';
import { rng, seedOf } from './random.js';
import { planStreetTrees, planPlaygrounds, planCornerSigns, freeGround } from './plan/neighbourhood.js';
import { planPlaygroundKit, planSchoolyards, planPitchKit } from './plan/play.js';
import { planBarriers } from './plan/barriers.js';
import { planStreetFurniture, planRegisterPoints, planCrossings, onRoad } from './plan/street.js';
import { planParking } from './plan/parking.js';
import { keepWayClear } from './plan/walkway.js';
import { planShopfronts } from './plan/shops.js';
import { inPolygon } from './map/math.js';
import { shapeNear } from './map/shapes.js';

/** Colleges and academies are mapped as schools too, but don't look like one. */
const NOT_A_SCHOOL = /akademi|erhverv|gymnasium|college|universitet/i;
/**
 * A school or a kindergarten building: mapped as one (building=school | kindergarten), or standing in a school's or
 * kindergarten's grounds. { use: 'school' | 'kindergarten', name } or null.
 */
function schoolUse(b, areas, x, z) {
  if (b.kind === 'school' || b.kind === 'kindergarten') {
    const yard = areas.find((a) => a.kind === 'schoolyard' && inPolygon(x, z, a.pts));
    if (!NOT_A_SCHOOL.test(yard?.name ?? b.name ?? '')) return { use: b.kind, name: yard?.name ?? b.name ?? null };
  }
  const yard = areas.find((a) => a.kind === 'schoolyard' && a.of && inPolygon(x, z, a.pts) && !NOT_A_SCHOOL.test(a.name ?? ''));
  if (!yard) return null;
  return { use: yard.of === 'school' ? 'school' : 'kindergarten', name: yard.name ?? null };
}

export { KINDS };

/** A thing maker: add(kind, fields) -> thing, with ids `${kind}-${prefix}-${n}` (or `${kind}-${n}` with no prefix). */
export function thingMaker(prefix, tile) {
  const things = [];
  const counters = {};
  const add = (kind, fields) => {
    counters[kind] = (counters[kind] ?? 0) + 1;
    if (!KIND_CATEGORY[kind]) throw new Error(`world: unknown kind "${kind}" (add it to core/kinds.js)`);
    const thing = { id: prefix ? `${kind}-${prefix}-${counters[kind]}` : `${kind}-${counters[kind]}`, kind, category: KIND_CATEGORY[kind], tile, ...fields };
    things.push(thing);
    return thing;
  };
  return { things, add };
}

/**
 * A tile's plan and things. Seeded by the tile's key: the same tile always plans the same.
 * @param tile a loaded tile (core/world/store.js)
 * @param inRegion (x, z) -> inside the play area
 * @returns {{ plan: { streetTrees, playgrounds, playgroundKit, schoolyards, pitchKit, fences, furniture, crossings,
 *   cornerSigns, shopfronts }, things }}
 */
export function describeTile(tile, inRegion) {
  const rnd = rng(seedOf(tile.key));
  const t = { tile, rnd, inRegion };
  const streetTrees = planStreetTrees(t);
  const playgrounds = planPlaygrounds(t);
  const playgroundKit = planPlaygroundKit(t, playgrounds);
  const schoolyards = planSchoolyards(t);
  const pitchKit = planPitchKit(t);
  const fences = planBarriers(t);
  const furniture = planStreetFurniture(t);
  const registered = planRegisterPoints(t);
  const crossings = planCrossings(t);
  const parking = planParking({ ...t, crossings });
  const cornerSigns = planCornerSigns(t);
  const shopfronts = planShopfronts(t);

  const { things: made, add } = thingMaker(tile.key, tile.key);
  // a block belongs to the tile its middle is in (every tile it touches lists it)
  for (const b of tile.buildings) {
    if (!b.raised) continue;
    const [x0, z0, x1, z1] = b.box;
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    if (x < tile.rect.x0 || x >= tile.rect.x1 || z < tile.rect.z0 || z >= tile.rect.z1 || !inRegion(x, z)) continue;
    if (shapeNear(x, z)) continue; // a site building with its own shape (the cemetery office on the wall line) is the site's
    const use = schoolUse(b, tile.areas, x, z);
    // a school without a mapped storey count: four tall floors (a kindergarten one), not a block of flats' five or six
    const levels = use && !b.levels && b.storeys > 2 ? (use.use === 'school' ? 4 : 1) : b.storeys;
    add('block', { x, z, pts: b.pts, levels, low: levels <= 1 && !use, buildingId: b.id, use: use?.use ?? null, useName: use?.name ?? null, record: b.record ?? recordGuess({ id: b.id, storeys: levels }), look: lookOf(b.look, { shop: shopfronts.some((f) => f.buildingId === b.id), small: b.area < 2 || (levels <= 1 && b.area < 4), id: b.id }) });
  }
  for (const s of streetTrees) add('tree', { x: s.x, z: s.z, species: s.kind, size: s.size, named: s.named, seed: Math.floor(rnd() * 1e6), solid: treeSolid(s.kind, s.size), area: 'street', ...(s.fixed ? { fixed: true } : {}) });
  for (const e of [...playgroundKit, ...schoolyards.kit.filter((k) => !k.sport)]) {
    add('playground', { x: e.x, z: e.z, equipment: e.kind, yaw: e.yaw, mapped: e.mapped, ...(e.signature ? { signature: e.signature } : {}), solid: SOLID.kit[e.kind] || undefined, run: kitRun(e.kind, e.x, e.z, e.yaw) ?? undefined });
  }
  const KIT = { goal: SOLID.goal, hoop: SOLID.hoop, table: SOLID.table, ramp: SOLID.ramp };
  for (const e of [...pitchKit, ...schoolyards.kit.filter((k) => k.sport)]) add('sport-kit', { x: e.x, z: e.z, equipment: e.kind, yaw: e.yaw, solid: KIT[e.kind] });
  for (const f of schoolyards.flagpoles) add('flagpole', { x: f.x, z: f.z, name: f.name, solid: SOLID.flagpole });
  for (const f of fences) add('fence', { x: f.x, z: f.z, a: f.a, b: f.b, style: f.style, run: { a: f.a, b: f.b, half: f.half } }); // stops him: open where a way passes
  for (const r of furniture.racks) add('bike-rack', { x: r.x, z: r.z, yaw: r.yaw, solid: SOLID.rack, ...(r.fixed ? { fixed: true } : {}), ...(r.lane ? { lane: true } : {}) });
  for (const b of furniture.benches) add('bench', { x: b.x, z: b.z, yaw: b.yaw, facing: b.facing, solid: SOLID.bench, ...(b.fixed ? { fixed: true } : {}) });
  for (const b of furniture.bins) add('bin', { x: b.x, z: b.z, solid: SOLID.bin, ...(b.fixed ? { fixed: true } : {}) });
  for (const p of furniture.picnics) add('picnic-table', { x: p.x, z: p.z, yaw: p.yaw, solid: SOLID.picnic });
  for (const p of furniture.taps) add('tap', { x: p.x, z: p.z, solid: SOLID.tap });
  for (const p of furniture.lamps) add('lamp', { x: p.x, z: p.z, solid: SOLID.lamp });
  // the city's own lamp posts, bollards and road signs, where its register has them (plan/street.js)
  for (const p of registered.lamps) add('street-lamp', { x: p.x, z: p.z, toward: p.toward, solid: SOLID.streetLamp, fixed: true });
  for (const b of registered.bollards) add('bollard', { x: b.x, z: b.z, type: b.type, fixed: true }); // (low: walked past, not round)
  for (const s of registered.signs) add('road-sign', { x: s.x, z: s.z, yaw: s.yaw, codes: s.codes, solid: SOLID.roadSign, fixed: true });
  for (const p of furniture.busStops) add('bus-stop', { x: p.x, z: p.z, yaw: p.yaw, solid: SOLID.busStop });
  for (const c of crossings) {
    add('crossing', { x: c.x, z: c.z, angle: c.angle, along: c.along, length: c.length, signals: c.signals });
    for (const [x, z] of c.lights) add('traffic-light', { x, z, yaw: c.along, solid: SOLID.light });
  }
  for (const s of cornerSigns) add('corner-sign', { x: s.x, z: s.z, names: s.names, solid: SOLID.sign });
  for (const f of shopfronts) add('shopfront', f); // on the block's wall: the block is the solid part
  const spread = keepWayClear(t, spreadOut(made, (x, z, th) => (th.lane ? onRoad(tile.index, x, z) : freeGround(t, x, z, 0.2) && !onRoad(tile.index, x, z))));
  // parked cars last: one that would stand against a rack, a tree or a sign at the kerb, or on another car, is left out
  const solids = spread.filter((s) => s.solid);
  const parked = [];
  for (const c of parking) {
    if (solids.some((s) => Math.hypot(s.x - c.x, s.z - c.z) < (s.solid + SOLID.car) * 0.9)) continue;
    if (parked.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < SOLID.car * 2)) continue;
    parked.push(c);
  }
  const before = made.length;
  for (const c of parked) add('car', { x: c.x, z: c.z, yaw: c.yaw, len: c.len, wid: c.wid, paint: c.paint, solid: SOLID.car, run: carRun(c) });
  // bikes to ride, here and there by the kerb (core/rides.js)
  const bikes = planParkedBikes(t, [...spread, ...made.slice(before)]);
  for (const b of bikes) add('bike', { x: b.x, z: b.z, heading: b.heading, bike: b.bike, seed: Math.floor(rnd() * 1e6) });
  const things = [...spread, ...made.slice(before)];
  for (const th of things) if (th.kind === 'bench' && th.facing !== undefined) th.run = benchRun(th.x, th.z, th.facing); // where it ended up
  return { plan: { streetTrees, playgrounds, playgroundKit, schoolyards, pitchKit, fences, furniture, crossings, parking: parked, bikes, cornerSigns, shopfronts }, things };
}

/**
 * A parked car's solid part: its length, not just its middle, so he walks round its ends instead of through them
 * (core/colliders.js runs: a band with round ends). Its ends a little inside the drawn bumpers, so he squeezes between two parked cars as before.
 */
function carRun(c) {
  const [ux, uz] = [Math.cos(c.yaw), Math.sin(c.yaw)];
  const half = (c.wid / 2) * 0.85;
  const e = Math.max(0, c.len / 2 - half) * 0.6;
  return { a: [c.x - ux * e, c.z - uz * e], b: [c.x + ux * e, c.z + uz * e], half };
}

/** Which solid things give way to which when two crowd each other: earlier in the list stays put. */
const STAYS = ['playground', 'sport-kit', 'corner-sign', 'traffic-light', 'bus-stop', 'flagpole', 'tree', 'street-lamp', 'road-sign', 'bench', 'picnic-table', 'bike-rack', 'bin', 'tap', 'lamp'];

/**
 * Solid things that crowd each other (a bench against a tree trunk, a bin in a bike rack) are nudged apart: the one
 * lower in STAYS steps up to 0.7 units to the nearest free spot, or is left out if there is none. Two that would leave
 * a gap too narrow to walk through (PASS) step apart too, if there is room; else they stay as they are.
 */
const PASS = WALK.radius * 2 + 0.05; // units: the narrowest gap between two things he walks through
const FIXED_SHIFT = 0.3; // units: the furthest the register's furniture steps from where the city has it (1.5 m)
function spreadOut(things, free) {
  const order = (t) => { const i = STAYS.indexOf(t.kind); return i < 0 ? -1 : i; };
  const solid = things.filter((t) => t.solid && order(t) >= 0).sort((a, b) => order(a) - order(b));
  const kept = [];
  const dropped = new Set();
  const apart = (t, x, z) => kept.every((o) => Math.hypot(o.x - x, o.z - z) >= (o.solid + t.solid) * 0.85);
  // ...and either side by side or with room to walk between: a gap narrower than the walker is a pocket he gets caught in
  const roomy = (t, x, z) => kept.every((o) => { const gap = Math.hypot(o.x - x, o.z - z) - o.solid - t.solid; return gap <= -0.04 || gap >= PASS || Math.abs(o.x - x) > 2 || Math.abs(o.z - z) > 2; });
  const clear = (t, x, z) => apart(t, x, z) && roomy(t, x, z);
  for (const t of solid) {
    if (clear(t, t.x, t.z)) { kept.push(t); continue; }
    // the register's (fixed) stay close to where the city has them: drawn larger than life (the toy scale), two that
    // stand side by side really may touch here, and only step a little apart
    let spot = null;
    for (let r = 0.15; r <= (t.fixed ? FIXED_SHIFT : 0.7) + 1e-9 && !spot; r += t.fixed ? 0.05 : 0.15) {
      for (let k = 0; k < 12 && !spot; k++) {
        const [x, z] = [t.x + Math.cos((k / 12) * 2 * Math.PI) * r, t.z + Math.sin((k / 12) * 2 * Math.PI) * r];
        if (clear(t, x, z) && free(x, z, t)) spot = [x, z];
      }
    }
    if (spot) { [t.x, t.z] = spot; kept.push(t); } else if (apart(t, t.x, t.z)) kept.push(t); else dropped.add(t); // no roomier spot: as it was, or left out if it would stand in another
  }
  return things.filter((t) => !dropped.has(t));
}

/**
 * A site's plan and things, each thing tagged with the tile it stands on.
 * @param site from core/sites/; @param keep shared keep-out zones; @param keyAt (x, z) -> tile key
 */
export function describeSite(site, keep, keyAt) {
  const rnd = rng(seedOf(site.id));
  const plan = site.plan(keep, rnd);
  const { things, add } = thingMaker(site.id, null);
  site.things(plan, rnd, add);
  for (const t of things) t.tile = keyAt(t.x, t.z);
  return { plan, things };
}

/** Churches, flags and fingerposts: always there (tile 'world'). */
export function describeLandmarks(landmarks, fingerposts) {
  const { things, add } = thingMaker(null, 'world');
  for (const c of landmarks.churches) add('church', { x: c.centre[0], z: c.centre[1], name: c.name, pts: c.pts, tower: c.tower, shape: c.shape, always: true, landmarkId: c.id });
  for (const f of landmarks.flags) add('flag', { x: f.at[0], z: f.at[1], name: f.name, color: f.color, always: true });
  for (const p of fingerposts) add('fingerpost', { x: p.x, z: p.z, arms: p.arms, solid: SOLID.fingerpost });
  return things;
}

/** A marker over each play place, where children play and learn. Not solid: it floats over the place, for finding it. */
export function describePlayPins(places) {
  const { things, add } = thingMaker(null, 'world');
  for (const p of places) add('play-pin', { x: p.pin[0], z: p.pin[1], playKind: p.kind, placeId: p.id, name: p.name });
  return things;
}
