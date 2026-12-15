/**
 * Packed tile data (metres, see scripts/pack-world.mjs) -> map features in world units, with what the game needs to
 * know about each:
 *
 *   building  { type, id, kind, levels, storeys, name, pts, box, area, raised, open, landmark, record }
 *             levels: as mapped (or null); storeys: mapped or guessed (storeysOf); raised: it stands up as a block;
 *             record: measured by the building pipeline ({ eaves, ridge (m), roof, roofLook, storeys }) or null;
 *             look: its colour, [kind of wall, slot] (core/world/facades.js), or null
 *             when near (every building with walls but a landmark, which has its own piece); open: a roof without
 *             walls (a carport), printed only, and no obstacle; pts are wound with negative signed area, so the shape
 *             lies behind its first edge (what folds expect)
 *   street    { type, id, name, kind, width, pts, box, half, sides, sidepath }   half: the DRAWN half width (units), a
 *             little wider than life (TOY.streetWiden) so the streets read as the way through; sides: what runs along
 *             a road's sides (sidesOf); sidepath: a footway or cycleway mapped along a road (drawn by the road's sides)
 *   area      { type, id, kind, name, sport, pts, box, axis }    park, grass, garden, pitch, playground, square,
 *             schoolyard, parking, flowerbed, water, wood, scrub (cemetery areas are left to the site that owns them).
 *             sport: a pitch's (soccer, basketball, table_tennis, skateboard...); of: a schoolyard's (school,
 *             kindergarten, childcare); axis: the area's oriented box
 *             { x, z, angle, length, width } (angle: its long side, radians), for goals at the ends and line markings
 *   barrier   { id, kind, pts }                                   fence, hedge, wall (a line)
 *
 * Buildings inside a site (the cemetery's chapel and sheds) are left out: the site draws its own.
 */
import { SCALE, TOY } from '../../config.js';
import { toUnits } from '../geo.js';
import { signedArea, boundsOf, segmentDistance } from '../map/math.js';
import { offsetLine } from '../map/sides.js';

/** Roofs without walls (a carport, a canopy): printed from above, and the walker goes under them. */
const OPEN = new Set(['roof', 'carport']);
/** Outbuildings: one low storey. */
const LOW = new Set(['garage', 'garages', 'shed', 'kiosk', 'service', 'toilets', 'hut']);
/** Footprints this small (units², 4 = 100 m²) are a storey high; untagged ones up to MID_AREA (250 m²) two. */
const SMALL_AREA = 4;
const MID_AREA = 10;
/** Blocks without a storey count: Nørrebro's usual five or six. */
const USUAL_STOREYS = [5, 6];

/** A stable 0..1 number from a building's id, so its guessed height is the same on every load. */
function idNoise(id) {
  let h = 2166136261;
  for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}

/** How many storeys a building has: mapped, or guessed from what it is and how big. */
export function storeysOf({ id, kind, levels }, area) {
  if (levels) return levels;
  if (LOW.has(kind) || area < SMALL_AREA) return 1;
  if (kind === 'yes' && area < MID_AREA) return 2;
  return USUAL_STOREYS[Math.floor(idNoise(id) * USUAL_STOREYS.length)];
}

export const drawnHalf = (widthMetres) => (widthMetres * SCALE * TOY.streetWiden) / 2;

/**
 * What runs along a road's sides: [left, right] (left and right of the way's direction, x east and z south), each
 * { track, lane, sidewalk } in units. A raised cycle track (Copenhagen's usual kind) is the outer `track` of the road's
 * drawn width, kerbed off from the carriageway (OpenStreetMap's road width includes it); a cycle lane is painted on the
 * carriageway's edge; the sidewalk runs outside the drawn width.
 * From OpenStreetMap's sidewalk and cycleway tags (tools/import-osm.mjs); where nothing is tagged, a street has
 * sidewalks on both sides and no cycle track, a service road (a yard, a driveway) and a living street have none.
 * null for paths, footways and cycleways (they are their own way).
 */
export const CYCLE_TRACK = 0.5; // units (about 2 m, widened like the streets)
export const SIDEWALK = 0.7; // units (about 2.5 m)
const WITH_SIDEWALKS = new Set(['primary', 'secondary', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'busway']);
const ROAD_KINDS = new Set([...WITH_SIDEWALKS, 'service', 'living_street', 'pedestrian']);
export function sidesOf(s) {
  if (!ROAD_KINDS.has(s.kind)) return null;
  const usual = WITH_SIDEWALKS.has(s.kind) ? 'yes' : 'no';
  return [0, 1].map((k) => {
    const sw = s.sidewalk?.[k] ?? usual;
    const cy = s.cycleway?.[k] ?? null;
    return { track: cy === 'track' ? CYCLE_TRACK : 0, lane: cy === 'lane', sidewalk: sw === 'yes' ? SIDEWALK : 0 };
  });
}

/**
 * The smallest box round a shape, turned to fit it (tried along each edge's direction): { x, z, angle, length,
 * width }, with length along `angle` and length >= width.
 */
export function axisOf(pts) {
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[(i + 1) % pts.length];
    const a = Math.atan2(bz - az, bx - ax);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    let u0 = Infinity; let u1 = -Infinity; let v0 = Infinity; let v1 = -Infinity;
    for (const [x, z] of pts) { const u = x * c + z * s; const v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) {
      const [um, vm] = [(u0 + u1) / 2, (v0 + v1) / 2];
      const long = u1 - u0 >= v1 - v0;
      best = { area, x: um * c - vm * s, z: um * s + vm * c, angle: long ? a : a + Math.PI / 2, length: Math.max(u1 - u0, v1 - v0), width: Math.min(u1 - u0, v1 - v0) };
    }
  }
  const { area: _area, ...axis } = best;
  return axis;
}
const box = (pts) => { const b = boundsOf(pts); return [b.x0, b.z0, b.x1, b.z1]; };

/** Ways mapped beside a road as their own line: a sidewalk or a cycle track drawn as a footway or a cycleway. */
const SIDE_KINDS = new Set(['footway', 'cycleway', 'path']);
const SIDEPATH_REACH = 1.2; // units beyond a road's drawn edge that a parallel way counts as running along it
const SIDEPATH_SHARE = 0.7; // ...for at least this share of its length

/**
 * Mark (sidepath: true) the footways and cycleways that run along a road, a few metres out, as OpenStreetMap often
 * maps Copenhagen's sidewalks and cycle tracks: the road's own sides (sidesOf) already draw them, true to the widened
 * street, so drawing the separate line too would put a second cycle track or sidewalk beside it, off by the widening.
 */
function markSidepaths(streets) {
  const roads = streets.filter((r) => r.sides);
  for (const s of streets) {
    if (!SIDE_KINDS.has(s.kind)) continue;
    let along = 0;
    let total = 0;
    for (let i = 0; i < s.pts.length - 1; i++) {
      const [a, b] = [s.pts[i], s.pts[i + 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) continue;
      const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      total += L;
      const beside = roads.some((r) => r.pts.some((p, k) => {
        const q = r.pts[k + 1];
        if (!q) return false;
        const R = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        if (Math.abs(ux * (q[0] - p[0]) / R + uz * (q[1] - p[1]) / R) < 0.9) return false; // not parallel
        return segmentDistance(mx, mz, p, q) < r.half + SIDEPATH_REACH;
      }));
      if (beside) along += L;
    }
    if (total > 0 && along / total >= SIDEPATH_SHARE) s.sidepath = true;
  }
}

/**
 * @param raw a packed tile
 * @param ctx { landmarkIds: Set, insideSite(pts) -> boolean }
 */
export function prepareTile(raw, { landmarkIds, insideSite }) {
  const buildings = [];
  for (const b of raw.buildings) {
    let pts = b.pts.map(toUnits);
    if (signedArea(pts) > 0) pts = pts.slice().reverse();
    if (insideSite(pts)) continue;
    const area = Math.abs(signedArea(pts));
    const landmark = landmarkIds.has(b.id);
    const open = OPEN.has(b.kind);
    // every building with walls stands up when near, so what the walker bumps into is always there to see; a
    // landmark stands as its own piece (a church), an open roof stays printed
    const raised = !landmark && !open;
    // measured (the building pipeline, docs/building-data.md): gutter and ridge in metres, roof, storeys; or null
    const record = b.rec ? { eaves: b.rec[0], ridge: b.rec[1], roof: ['flat', 'pitched', 'mansard'][b.rec[2]], roofLook: b.rec[3], storeys: b.rec[4] } : null;
    buildings.push({ type: 'building', id: b.id, kind: b.kind, levels: b.levels ?? null, storeys: storeysOf(b, area), name: b.name, pts, box: box(pts), area, raised, open, landmark, record, look: b.lk ?? null });
  }
  const streets = raw.streets.map((s) => {
    if (s.fit) return fittedStreet(s);
    const pts = s.pts.map(toUnits);
    const half = drawnHalf(s.width);
    return { type: 'street', id: s.id, name: s.name, kind: s.kind, width: s.width, pts, box: box(pts), half, sides: sidesOf(s) };
  });
  markSidepaths(streets);
  const areas = raw.areas.filter((a) => a.kind !== 'cemetery').map((a) => {
    const pts = a.pts.map(toUnits);
    return { type: 'area', id: a.id, kind: a.kind, name: a.name, sport: a.sport ?? null, of: a.of ?? null, pts, box: box(pts), axis: axisOf(pts) };
  });
  const barriers = (raw.barriers ?? []).map((b) => ({ id: b.id, kind: b.kind, pts: b.pts.map(toUnits) }));
  return {
    buildings, streets, areas, barriers,
    // [x, z, species?, crown m?, guessed, planted?]: species, crown and planting year from Copenhagen's register
    // (core/trees.js), where it has them
    trees: raw.trees.map(([x, z, species, crown, guessed, planted]) => [...toUnits([x, z]), species ?? null, crown ?? null, Boolean(guessed), planted ?? null]),
    // [x, z, kind, angle?, length?, reg?]: angle in radians (null: along the kerb), length in units, for props with a length
    // a sixth field 1: from Copenhagen's register, standing where the city has it (core/plan/street.js leaves it there)
    props: raw.props.map(([x, z, kind, angle, length, reg]) => (length === undefined || length === null
      ? (reg ? [...toUnits([x, z]), kind, angle ?? undefined, undefined, true] : [...toUnits([x, z]), kind, angle ?? undefined])
      : [...toUnits([x, z]), kind, angle, length * SCALE, Boolean(reg)])),
    // parking stretches along the kerbs: { pts (units), n spaces, a: angle to the kerb in degrees } (core/plan/parking.js)
    parking: (raw.parking ?? []).map((p) => ({ pts: p.pts.map(toUnits), n: p.n, a: p.a })),
    pois: raw.pois.map(([x, z, name, category, type]) => ({ x: x * SCALE, z: z * SCALE, name, category, type: type ?? null })),
    street: raw.street ? surveyedStreet(raw.street) : null,
  };
}

/**
 * The streets as surveyed (Copenhagen's register, scripts/pack-world.mjs), in units: { kerbs: [{ k, pts, box }], marks:
 * [{ k, pts, box }] (the road's painted markings, outlines), tracks: [{ w, pts }], islands: [{ pts }], lamps, bollards,
 * signs, stops, signals: [[x, z, ...]] }. Lines come packed flat: [head..., x, z, x, z, ...].
 */
function surveyedStreet(raw) {
  const unpack = (row, head) => {
    const pts = [];
    for (let i = head; i < row.length - 1; i += 2) pts.push([row[i] * SCALE, row[i + 1] * SCALE]);
    return pts;
  };
  const withBox = (pts, f) => ({ ...f, pts, box: box(pts) });
  const points = (list = []) => list.map(([x, z, ...rest]) => [x * SCALE, z * SCALE, ...rest]);
  return {
    kerbs: (raw.kerbs ?? []).map((r) => withBox(unpack(r, 1), { k: r[0] })),
    marks: (raw.marks ?? []).map((r) => withBox(unpack(r, 1), { k: r[0] })),
    tracks: (raw.tracks ?? []).map((r) => withBox(unpack(r, 1), { w: r[0] })),
    islands: (raw.islands ?? []).map((r) => withBox(unpack(r, 0), {})),
    lamps: points(raw.lamps), bollards: points(raw.bollards), signs: points(raw.signs), stops: points(raw.stops), signals: points(raw.signals),
  };
}

/**
 * A road fitted to its surveyed kerbs (scripts/pack-world.mjs fitStreets): drawn as built, at its real widths. fit is
 * [left, right], each [carriageway half (m), cycle track width (m)]; the drawn half on a side is both. Where the two
 * sides differ, the middle line moves over so the road's edges fall on the kerbs; OpenStreetMap still says where its
 * sidewalks are.
 */
function fittedStreet(s) {
  const [[roadL, trackL], [roadR, trackR]] = s.fit;
  const [hL, hR] = [(roadL + trackL) * SCALE, (roadR + trackR) * SCALE];
  const half = (hL + hR) / 2;
  const pts = offsetLine(s.pts.map(toUnits), (hL - hR) / 2);
  const sides = (sidesOf(s) ?? [{ sidewalk: SIDEWALK }, { sidewalk: SIDEWALK }]).map((side, i) => ({ ...side, track: (i === 0 ? trackL : trackR) * SCALE }));
  const width = roadL + trackL + roadR + trackR;
  return { type: 'street', id: s.id, name: s.name, kind: s.kind, width, pts, box: box(pts), half, sides, fitted: true };
}

/** The overview (whole area, flat): { bounds: {x0, z0, x1, z1}, streets, areas, buildings: pts[], landmarks: id -> pts }. */
export function prepareOverview(raw) {
  const [x0, z0, x1, z1] = raw.bounds.map((v) => v * SCALE);
  return {
    bounds: { x0, z0, x1, z1 },
    streets: raw.streets.map((s) => { const pts = s.pts.map(toUnits); return { type: 'street', ...s, pts, box: box(pts), half: drawnHalf(s.width) }; }),
    areas: raw.areas.map((a) => { const pts = a.pts.map(toUnits); return { type: 'area', ...a, pts, box: box(pts) }; }),
    buildings: raw.buildings.map((pts) => pts.map(toUnits)),
    // places for children (core/map/play-places.js): areas with pts, points with x, z
    play: (raw.play ?? []).map((p) => (p.pts ? { ...p, pts: p.pts.map(toUnits) } : { ...p, x: p.x * SCALE, z: p.z * SCALE })),
    landmarks: Object.fromEntries(Object.entries(raw.landmarks).map(([id, pts]) => {
      let p = pts.map(toUnits);
      if (signedArea(p) > 0) p = p.slice().reverse();
      return [id, p];
    })),
  };
}
