#!/usr/bin/env node
/**
 * Pack the repo's world tiles (data/world, made by tools/import-osm.mjs) into what the game loads: world/ in this
 * prototype. The source tiles keep full detail; the packed ones are what a browser needs, and no more.
 *
 *   node scripts/pack-world.mjs [source=../../data/world] [out=world]
 *
 * What it does:
 *   1. reads every source tile and drops the duplicates (a feature crossing a tile edge is listed in every tile)
 *   2. simplifies outlines and centre lines (Douglas-Peucker) and rounds to whole metres
 *   3. cuts the area into tiles again, this time with a MARGIN: a tile holds every outline or street whose box comes
 *      within MARGIN of it, so the game can plan a tile (trees clear of walls, signs at corners) from that tile alone,
 *      and get the same answer whichever tiles happen to be loaded
 *   4. writes an overview: the whole area, flat and simplified harder, for minimaps, map views and the far landscape,
 *      plus the full footprints of the landmark buildings (they stand everywhere, so they can't wait for their tile)
 *
 * Output, format "norrebro-explorer/packed@1" (metres from the area's north-west corner, x east, z south):
 *   world/manifest.json      origin, bbox, tile size, grid, margin, the tile list, source and licence
 *   world/overview.json      { bounds, streets, areas, buildings, landmarks, play (places for children: playgrounds,
 *                            courts, sports halls, pools, libraries... areas with pts, points with x, z) }
 *   world/addresses.json     { street: [[house number, x, z], ...] } (rounded to half metres), for "where do you live?"
 *   world/tiles/<i>_<j>.json { i, j, buildings, streets, areas, barriers, trees, props, pois, parking }
 *                            areas carry `sport` for pitches; barriers are fences, hedges and walls (lines);
 *                            props: [x, z, kind] or, for ones mapped as a strip, [x, z, kind, angle, length]
 *                            pois: [x, z, name, category, type] (type: bakery, cafe, hairdresser... from the OSM tags),
 *                            with the margin like the outlines; trees and props only in the tile they stand in
 *                            street (where data/world/kk-streets.json is, tools/import-kk-streets.mjs): the streets as
 *                            surveyed, to the centimetre: { kerbs: [[kind, x, z, x, z, ...]], marks: [[kind, x, z, ...]]
 *                            (painted on the road: outlines), tracks: [[width m, x, z, ...]], islands: [[x, z, ...]],
 *                            lamps, bollards, signs, stops, signals: [[x, z, ...]] }; lines in every tile they come within
 *                            STREET_MARGIN of, points in the tile they stand in
 *
 * Map data © OpenStreetMap contributors, ODbL 1.0.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANDMARKS } from '../src/data/landmarks.js';
import { ASSISTENS } from '../src/data/sites/assistens.js';
import { colourBuildings } from '../src/core/world/facades.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [srcArg, outArg] = process.argv.slice(2);
const SRC = srcArg ?? join(root, '..', '..', 'data', 'world');
const OUT = outArg ?? join(root, 'world');

/** Metres: an outline or street within this distance of a tile is packed into it. */
const MARGIN = 30;
/** Simplification tolerances (metres): tiles, then the overview. */
const EPS = { building: 1.2, area: 1.0, street: 0.8, overview: 2.5 };
/** What the overview keeps: the streets and areas you can see on a map (no service roads in yards, no flowerbeds). */
const OVERVIEW_STREETS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'living_street', 'pedestrian', 'unclassified', 'service', 'cycleway', 'busway']);
const OVERVIEW_AREAS = new Set(['water', 'park', 'grass', 'garden', 'pitch', 'playground', 'cemetery', 'square', 'wood', 'scrub']);

// ---- geometry ---------------------------------------------------------------------------------------------------------
function douglasPeucker(pts, eps) {
  if (pts.length < 3) return pts;
  const [ax, az] = pts[0];
  const [bx, bz] = pts[pts.length - 1];
  const L = Math.hypot(bx - ax, bz - az);
  let dmax = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, z] = pts[i];
    const d = L < 1e-6 ? Math.hypot(x - ax, z - az) : Math.abs((bz - az) * x - (bx - ax) * z + bx * az - bz * ax) / L;
    if (d > dmax) { dmax = d; idx = i; }
  }
  if (dmax <= eps) return [pts[0], pts[pts.length - 1]];
  return douglasPeucker(pts.slice(0, idx + 1), eps).slice(0, -1).concat(douglasPeucker(pts.slice(idx), eps));
}

/** A closed ring, simplified: split at the point furthest from the first, simplify both halves, rejoin (open ring). */
function simplifyRing(pts, eps) {
  const same = pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
  const ring = same ? pts.slice(0, -1) : pts;
  if (ring.length < 4) return ring;
  let far = 0;
  let best = -1;
  ring.forEach(([x, z], i) => { const d = Math.hypot(x - ring[0][0], z - ring[0][1]); if (d > best) { best = d; far = i; } });
  const a = douglasPeucker(ring.slice(0, far + 1), eps);
  const b = douglasPeucker(ring.slice(far).concat([ring[0]]), eps);
  return a.slice(0, -1).concat(b.slice(0, -1));
}

const rounded = (pts) => {
  const out = [];
  for (const [x, z] of pts) {
    const p = [Math.round(x), Math.round(z)];
    const last = out[out.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
  }
  return out;
};
const boxOf = (pts) => {
  let x0 = Infinity; let z0 = Infinity; let x1 = -Infinity; let z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0, z0, x1, z1];
};

// ---- read and de-duplicate -------------------------------------------------------------------------------------------
if (!existsSync(join(SRC, 'manifest.json'))) {
  console.error(`pack-world: no world tiles at ${SRC} (make them with: npm run import-osm in the repo root)`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(join(SRC, 'manifest.json'), 'utf8'));
const T = manifest.tileSize;
const { nx: NX, nz: NZ } = manifest.grid;
const seen = new Set();
const all = { buildings: [], streets: [], areas: [], barriers: [], trees: new Map(), props: [], pois: [] };
const playPois = [];

/**
 * Places for children to play and learn (the game's play places, core/map/play-places.js), as OpenStreetMap maps them:
 * playgrounds, ball courts, sports halls, swimming pools, skate parks, outdoor gyms, table tennis, sledding hills,
 * libraries and culture houses. A point's kind, or null.
 */
function playKindOf(p) {
  const t = p.tags ?? {};
  if (t['piste:type'] === 'sled') return 'sledding';
  if (t.leisure === 'playground') return 'playground';
  if (t.leisure === 'sports_centre' || t.leisure === 'sports_hall') return /swimming/.test(t.sport ?? '') ? 'swimming' : 'sports-hall';
  if (t.leisure === 'swimming_pool' || t.leisure === 'water_park' || t.amenity === 'swimming_pool') return 'swimming';
  if (t.leisure === 'pitch') return /skateboard/.test(t.sport ?? '') ? 'skate' : /table_tennis/.test(t.sport ?? '') ? 'table-tennis' : 'pitch';
  if (t.leisure === 'skatepark') return 'skate';
  if (t.leisure === 'fitness_station') return 'fitness';
  if (t.amenity === 'library') return 'library';
  if (t.amenity === 'community_centre' && /kulturhus/i.test(p.name ?? '')) return 'culture';
  return null;
}
for (const key of manifest.tiles) {
  const tile = JSON.parse(readFileSync(join(SRC, 'tiles', `${key}.json`), 'utf8'));
  for (const kind of ['buildings', 'streets', 'areas', 'barriers']) {
    for (const f of tile[kind] ?? []) {
      if (seen.has(f.id)) continue;
      seen.add(f.id);
      all[kind].push(f);
    }
  }
  for (const [x, z] of tile.trees) all.trees.set(`${Math.round(x)},${Math.round(z)}`, [Math.round(x), Math.round(z)]);
  for (const [x, z, kind, angle, length] of tile.props) all.props.push(angle === undefined ? [Math.round(x * 2) / 2, Math.round(z * 2) / 2, kind] : [Math.round(x * 2) / 2, Math.round(z * 2) / 2, kind, angle, length]);
  for (const p of tile.pois) {
    const kind = playKindOf(p);
    if (kind && !seen.has('play:' + p.id)) { seen.add('play:' + p.id); playPois.push({ id: String(p.id), kind, name: p.name ?? null, x: Math.round(p.x), z: Math.round(p.z), ...(p.tags?.opening_hours ? { hours: p.tags.opening_hours } : {}), ...(p.tags?.sport ? { sport: p.tags.sport } : {}) }); }
    if (seen.has('poi:' + p.id) || !p.name) continue;
    seen.add('poi:' + p.id);
    const t = p.tags ?? {};
    const type = t.shop ?? t.amenity ?? t.craft ?? t.tourism ?? t.leisure ?? t.historic ?? null;
    all.pois.push([Math.round(p.x), Math.round(p.z), p.name, p.category, type]);
  }
}

// ---- Copenhagen's street register (data/world/kk.json, tools/import-kk.mjs) ---------------------------------------------
// Where the city has registered trees, benches, bins, bike racks and play equipment, its positions (to the half metre)
// and species win; OpenStreetMap's are kept only where the register has nothing near. Parking stretches come only from
// the register. Inside Assistens Kirkegård, trees, benches and hedges go to the cemetery's own plan instead
// (src/data/sites/assistens-kk.js, written below).
const kkFile = join(SRC, 'kk.json');
const kk = existsSync(kkFile) ? JSON.parse(readFileSync(kkFile, 'utf8')) : null;
const half = (v) => Math.round(v * 2) / 2;
let parking = [];
if (kk) {
  const grid = (pts, cell = 10) => { const m = new Map(); for (const p of pts) { const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`; (m.get(k) ?? m.set(k, []).get(k)).push(p); } return m; };
  const nearIn = (m, x, z, r, cell = 10) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of m.get(`${Math.floor(x / cell) + a},${Math.floor(z / cell) + b}`) ?? []) if (Math.hypot(p[0] - x, p[1] - z) < r) return true; return false; };
  const kkTrees = grid(kk.trees);
  for (const [k, [x, z]] of all.trees) if (nearIn(kkTrees, x, z, 3)) all.trees.delete(k);
  // [x, z, species, crown, guessed, planted]: guessed = 1 when the species is the nearest named neighbour's
  // (tools/import-kk.mjs); planted: the year, where the register has it
  for (const [x, z, species, crown, planted, guess] of kk.trees) {
    const sp = species ?? guess ?? null;
    all.trees.set(`kk${x},${z}`, sp || crown || planted ? [half(x), half(z), sp, crown, species ? 0 : 1, planted ?? null] : [half(x), half(z)]);
  }
  // street furniture: the register's kind replaces OpenStreetMap's of the same kind nearby
  const reg = { bench: [], picnic: [], bin: [], bikes: [], play: [] };
  // the register's own stand where the city has them (to 10 cm), marked so the game doesn't move them: [x, z, kind,
  // angle, length, 1] (core/plan/street.js)
  const dm = (v) => Math.round(v * 10) / 10;
  for (const [x, z, kind] of kk.benches) reg[kind].push([dm(x), dm(z), kind, null, null, 1]);
  for (const [x, z] of kk.bins) reg.bin.push([dm(x), dm(z), 'bin', null, null, 1]);
  // a rack: its length from its places (0.7 m a bike, both sides share), its direction from the kerb in the game
  for (const [x, z, n, , sides] of kk.racks) reg.bikes.push([dm(x), dm(z), 'bikes', null, Math.max(1.5, Math.round(((n * 0.7) / sides) * 2) / 2), 1]);
  // play equipment: the register rarely says what a piece is, so only the ones it names join OpenStreetMap's (which
  // usually does say: swing, slide...); OpenStreetMap's are kept
  for (const [x, z, kind, comment] of kk.play) { const k = playKind(kind, comment); if (k) reg.play.push([half(x), half(z), `play:${k}`]); }
  const regGrid = Object.fromEntries(Object.entries(reg).map(([k, v]) => [k, grid(v)]));
  const REACH = { bench: 4, picnic: 4, bin: 4, bikes: 6, play: 0 };
  all.props = all.props.filter(([x, z, kind]) => {
    const k = kind.startsWith('play:') ? 'play' : kind;
    return !regGrid[k] || !nearIn(regGrid[k], x, z, REACH[k]);
  });
  for (const list of Object.values(reg)) all.props.push(...list);
  parking = kk.parking.map((p) => ({ pts: p.pts.map(([x, z]) => [half(x), half(z)]), n: p.n, a: p.angle })).map((p) => ({ ...p, box: boxOf(p.pts) }));
}
// the cemetery's own: trees (species, crown), benches and the clipped hedges round the grave plots, inside its outline
if (kk) {
  const inside = (x, z, poly = ASSISTENS.outline) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i];
      const [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  const r = (v) => Math.round(v * 10) / 10;
  const site = {
    trees: kk.trees.filter(([x, z]) => inside(x, z)).map(([x, z, species, crown, planted, guess]) => [r(x), r(z), species ?? guess ?? null, crown ?? null, species ? 0 : 1, planted ?? null]),
    benches: kk.benches.filter(([x, z]) => inside(x, z)).map(([x, z, kind]) => [r(x), r(z), kind]),
    bins: kk.bins.filter(([x, z]) => inside(x, z)).map(([x, z]) => [r(x), r(z)]),
    hedges: kk.hedges.filter((h) => h.pts.some(([x, z]) => inside(x, z))).map((h) => [h.h, h.pts.map(([x, z]) => [r(x), r(z)])]),
  };
  const js = `// Assistens Kirkegård from Copenhagen Municipality's street register (Københavns Kommune, KBH Kort, wfs-kbhkort.kk.dk):
// the real trees ([x, z, species, crown m, guessed, planted]: guessed 1 = the nearest named neighbour's species), benches and
// tables, and the clipped hedges round the grave plots
// ([height m, pts]). The world frame, metres, like assistens.js. Written by scripts/pack-world.mjs from
// data/world/kk.json (tools/import-kk.mjs): don't edit by hand.
export const ASSISTENS_KK = {
trees:${JSON.stringify(site.trees)},
benches:${JSON.stringify(site.benches)},
bins:${JSON.stringify(site.bins)},
hedges:${JSON.stringify(site.hedges)},
};
`;
  writeFileSync(join(root, 'src', 'data', 'sites', 'assistens-kk.js'), js);
  console.log(`assistens-kk: ${site.trees.length} trees, ${site.benches.length} benches, ${site.bins.length} bins, ${site.hedges.length} hedges`);
}

/** The register's play pieces by what its note says (Danish), as OpenStreetMap's playground=* kinds. */
function playKind(kind, comment) {
  if (kind !== 'kit' || !comment) return null;
  const c = comment.toLowerCase();
  for (const [re, k] of [[/gynge/, 'swing'], [/rutsje/, 'slide'], [/vippe(?!dyr)/, 'seesaw'], [/karrusel|drejeskive/, 'roundabout'], [/sandkasse|sand/, 'sandpit'],
    [/fjeder|vippedyr|træhest|hest/, 'springy'], [/legehus|hus/, 'playhouse'], [/klatre|net|tårn/, 'climbingframe'], [/svævebane/, 'zipwire']]) if (re.test(c)) return k;
  return null;
}

// ---- the streets as surveyed (data/world/kk-streets.json, tools/import-kk-streets.mjs) ----------------------------------
// kerbs, road markings, cycle tracks and islands as flat [kind, x, z, x, z...] lists, and the furniture points that the
// register has and OpenStreetMap mostly lacks: lamps, bollards, signs, bus stops, signals
const STREET_MARGIN = 3; // metres: a line is packed into every tile it comes this close to
const streetsFile = join(SRC, 'kk-streets.json');
const surveyed = existsSync(streetsFile) ? JSON.parse(readFileSync(streetsFile, 'utf8')) : null;
const flatLine = (head, pts) => ({ row: [...head, ...pts.flat()], box: boxOf(pts) });
const street = surveyed && {
  kerbs: surveyed.kerbs.map((l) => flatLine([l.k], l.pts)),
  marks: surveyed.marks.map((l) => flatLine([l.k], l.pts)),
  tracks: surveyed.tracks.map((l) => flatLine([l.w], l.pts)),
  islands: surveyed.islands.map((l) => flatLine([], l.pts)),
  points: { lamps: surveyed.lamps, bollards: surveyed.bollards, signs: surveyed.signs, stops: surveyed.stops, signals: surveyed.signals },
};

// ---- the building pipeline's records (tools/buildings, docs/building-data.md): measured heights and roofs -----------------
// per footprint `rec`: [gutter m, ridge m, roof (0 flat, 1 pitched, 2 mansard), roof look, storeys]; and on every
// building `lk`: its colour, [kind of wall (data/building-palette.js KINDS), slot] (core/world/facades.js)
const recordsFile = join(SRC, 'buildings', 'records.json');
const records = existsSync(recordsFile) ? JSON.parse(readFileSync(recordsFile, 'utf8')) : {};
const ROOF_CODE = { flat: 0, pitched: 1, mansard: 2 };
const recOf = (id) => { const r = records[id]; return r ? { rec: [r.eaves, r.ridge, ROOF_CODE[r.roof], r.roofLook, r.storeys] } : {}; };

// ---- simplify ---------------------------------------------------------------------------------------------------------
const buildings = all.buildings
  .map((b) => ({ id: b.id, pts: rounded(simplifyRing(b.pts, EPS.building)), levels: b.levels ?? null, kind: b.kind ?? null, name: b.name ?? null, ...recOf(b.id) }))
  .filter((b) => b.pts.length >= 3);
// each building's colour (core/world/facades.js): [kind of wall, slot in its colours], neighbours differing
const colours = colourBuildings(buildings.map((b) => ({ id: b.id, pts: b.pts, record: records[b.id] ?? null })));
for (const b of buildings) b.lk = colours.get(b.id);
const streets = all.streets
  .map((s) => ({ id: s.id, name: s.name ?? null, kind: s.kind, width: s.width, ...(s.sidewalk ? { sidewalk: s.sidewalk } : {}), ...(s.cycleway ? { cycleway: s.cycleway } : {}), pts: rounded(douglasPeucker(s.pts, EPS.street)) }))
  .filter((s) => s.pts.length >= 2);
const areas = all.areas
  .map((a) => ({ id: a.id, kind: a.kind, name: a.name ?? null, ...(a.sport ? { sport: a.sport } : {}), ...(a.of ? { of: a.of } : {}), pts: rounded(simplifyRing(a.pts, EPS.area)) }))
  .filter((a) => a.pts.length >= 3);
// fences, hedges and walls: the game stands them round playgrounds, schoolyards and pitches
const barriers = all.barriers
  .filter((b) => ['fence', 'hedge', 'wall'].includes(b.kind))
  .map((b) => ({ id: b.id, kind: b.kind, pts: rounded(douglasPeucker(b.pts, EPS.street)) }))
  .filter((b) => b.pts.length >= 2);
for (const list of [buildings, streets, areas, barriers]) for (const f of list) f.box = boxOf(f.pts);
if (surveyed) fitStreets(streets, surveyed.kerbs);

// ---- tiles, with a margin ---------------------------------------------------------------------------------------------
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'tiles'), { recursive: true });
const strip = ({ box: _box, ...f }) => f;
const tiles = [];
let bytes = 0;
for (let i = 0; i < NX; i++) {
  for (let j = 0; j < NZ; j++) {
    const [x0, z0, x1, z1] = [i * T - MARGIN, j * T - MARGIN, (i + 1) * T + MARGIN, (j + 1) * T + MARGIN];
    const touches = (f) => f.box[2] >= x0 && f.box[0] <= x1 && f.box[3] >= z0 && f.box[1] <= z1;
    const owns = ([x, z]) => x >= i * T && x < (i + 1) * T && z >= j * T && z < (j + 1) * T; // points: in one tile only
    const near = ([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1; // within the margin
    const tile = {
      i, j,
      buildings: buildings.filter(touches).map(strip),
      streets: streets.filter(touches).map(strip),
      areas: areas.filter(touches).map(strip),
      barriers: barriers.filter(touches).map(strip),
      trees: [...all.trees.values()].filter(owns),
      props: all.props.filter(owns),
      pois: all.pois.filter(near), // with the margin: shopfronts on one block are planned together (core/plan/shops.js)
      // parking stretches that reach into the tile or its margin (the game parks the cars it owns: core/plan/parking.js)
      parking: parking.filter(touches).map(strip),
    };
    if (street) {
      const [sx0, sz0, sx1, sz1] = [i * T - STREET_MARGIN, j * T - STREET_MARGIN, (i + 1) * T + STREET_MARGIN, (j + 1) * T + STREET_MARGIN];
      const hits = (f) => f.box[2] >= sx0 && f.box[0] <= sx1 && f.box[3] >= sz0 && f.box[1] <= sz1;
      tile.street = {
        ...Object.fromEntries(['kerbs', 'marks', 'tracks', 'islands'].map((k) => [k, street[k].filter(hits).map((f) => f.row)])),
        ...Object.fromEntries(Object.entries(street.points).map(([k, pts]) => [k, pts.filter(owns)])),
      };
    }
    if (!tile.buildings.length && !tile.streets.length && !tile.areas.length && !tile.trees.length) continue;
    const key = `${i}_${j}`;
    const text = JSON.stringify(tile);
    bytes += text.length;
    writeFileSync(join(OUT, 'tiles', `${key}.json`), text);
    tiles.push(key);
  }
}

// ---- overview ---------------------------------------------------------------------------------------------------------
const landmarkIds = new Set(LANDMARKS.filter((l) => l.building).map((l) => l.building));
const overview = {
  bounds: [0, 0, Math.round(manifest.size.width), Math.round(manifest.size.depth)],
  streets: all.streets.filter((s) => OVERVIEW_STREETS.has(s.kind))
    .map((s) => ({ name: s.name ?? null, kind: s.kind, width: s.width, pts: rounded(douglasPeucker(s.pts, EPS.overview)) }))
    .filter((s) => s.pts.length >= 2),
  areas: all.areas.filter((a) => OVERVIEW_AREAS.has(a.kind))
    .map((a) => ({ kind: a.kind, name: a.name ?? null, pts: rounded(simplifyRing(a.pts, EPS.overview)) }))
    .filter((a) => a.pts.length >= 3),
  buildings: all.buildings.map((b) => rounded(simplifyRing(b.pts, EPS.overview))).filter((pts) => pts.length >= 3),
  landmarks: Object.fromEntries(buildings.filter((b) => landmarkIds.has(b.id)).map((b) => [b.id, b.pts])),
  // where children play: mapped areas (playgrounds, ball courts and named parks, with their outline) and points (a
  // sports hall, a library...); a point inside an area of the same kind is that area (core/map/play-places.js)
  play: [
    ...all.areas.filter((a) => a.kind === 'playground' || a.kind === 'pitch' || (a.kind === 'park' && a.name))
      .map((a) => ({ id: String(a.id), kind: a.kind === 'pitch' && /skateboard/.test(a.sport ?? '') ? 'skate' : a.kind, name: a.name ?? null, ...(a.sport ? { sport: a.sport } : {}), pts: rounded(simplifyRing(a.pts, EPS.area)) })),
    ...playPois,
  ],
};
for (const id of landmarkIds) if (!overview.landmarks[id]) throw new Error(`pack-world: landmark building ${id} is not in the world tiles`);
const overviewText = JSON.stringify(overview);
writeFileSync(join(OUT, 'overview.json'), overviewText);

writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({
  format: 'norrebro-explorer/packed@1',
  origin: manifest.origin,
  bboxLonLat: manifest.bboxLonLat,
  tileSize: T,
  grid: manifest.grid,
  size: manifest.size,
  margin: MARGIN,
  tiles,
  source: manifest.source,
  licence: 'Map data © OpenStreetMap contributors, ODbL 1.0',
}, null, 1));

// the address points, read only when a player types where they live
const addressesIn = existsSync(join(SRC, 'addresses.json')) ? JSON.parse(readFileSync(join(SRC, 'addresses.json'), 'utf8')) : {};
const addresses = Object.fromEntries(Object.entries(addressesIn).map(([street, list]) => [street, list.map(([nr, x, z]) => [nr, half(x), half(z)])]));
writeFileSync(join(OUT, 'addresses.json'), JSON.stringify(addresses));

const kb = (n) => `${Math.round(n / 1024)} KB`;
console.log(`pack-world: ${tiles.length} tiles (${kb(bytes)}), overview ${kb(overviewText.length)} -> ${OUT.replace(root + '/', '')}/`);

// ---- fitting the streets to their kerbs -------------------------------------------------------------------------------
/**
 * Each road's real widths, side by side, from the surveyed kerbs: walking along its middle line every FIT_STEP metres,
 * a line square to it finds, on each side, the carriageway's kerb ('road') and beyond it a cycle track's outer kerb
 * ('track', within TRACK_MAX of it). Where enough of the road found them, it gets
 *   fit: [left, right], each [carriageway half (m from the middle line), cycle track width (m) or 0]
 * (left of the way's direction is side 0, as core/map/sides.js). The game then draws the road as it is built instead of
 * from OpenStreetMap's width (core/world/features.js).
 */
function fitStreets(list, kerbs) {
  const FIT_KINDS = new Set(['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'busway', 'primary_link', 'secondary_link', 'tertiary_link']);
  const FIT_STEP = 4; // metres
  const REACH = 14; // metres: the farthest a kerb is looked for from the middle line
  const TRACK_MAX = 4; // metres beyond the carriageway's kerb for a cycle track's
  const CELL = 20;
  const grid = new Map();
  for (const k of kerbs) {
    if (k.k !== 'road' && k.k !== 'track') continue;
    for (let i = 0; i < k.pts.length - 1; i++) {
      const seg = [k.pts[i], k.pts[i + 1], k.k];
      const [x0, x1] = [Math.min(seg[0][0], seg[1][0]), Math.max(seg[0][0], seg[1][0])];
      const [z0, z1] = [Math.min(seg[0][1], seg[1][1]), Math.max(seg[0][1], seg[1][1])];
      for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) {
        const key = `${a},${b}`;
        (grid.get(key) ?? grid.set(key, []).get(key)).push(seg);
      }
    }
  }
  /** Distances along the ray from p in direction n to every kerb it crosses within REACH: [[d, kind], ...]. */
  function hits(p, n) {
    const q = [p[0] + n[0] * REACH, p[1] + n[1] * REACH];
    const seen = new Set();
    const out = [];
    for (let a = Math.floor(Math.min(p[0], q[0]) / CELL); a <= Math.floor(Math.max(p[0], q[0]) / CELL); a++) {
      for (let b = Math.floor(Math.min(p[1], q[1]) / CELL); b <= Math.floor(Math.max(p[1], q[1]) / CELL); b++) {
        for (const seg of grid.get(`${a},${b}`) ?? []) {
          if (seen.has(seg)) continue;
          seen.add(seg);
          const [c, d] = seg;
          const [rx, rz] = [q[0] - p[0], q[1] - p[1]];
          const [sx, sz] = [d[0] - c[0], d[1] - c[1]];
          const den = rx * sz - rz * sx;
          if (Math.abs(den) < 1e-9) continue;
          const t = ((c[0] - p[0]) * sz - (c[1] - p[1]) * sx) / den;
          const u = ((c[0] - p[0]) * rz - (c[1] - p[1]) * rx) / den;
          if (t > 0 && t <= 1 && u >= 0 && u <= 1) out.push([t * REACH, seg[2]]);
        }
      }
    }
    return out.sort((x, y) => x[0] - y[0]);
  }
  const median = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  let fitted = 0;
  let mirrored = 0;
  for (const st of list) {
    if (!FIT_KINDS.has(st.kind)) continue;
    const sides = [[], []]; // per side: [road, track] samples
    let samples = 0;
    for (let i = 0; i < st.pts.length - 1; i++) {
      const [a, b] = [st.pts[i], st.pts[i + 1]];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1) continue;
      const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      for (let s = Math.min(FIT_STEP / 2, L / 2); s < L; s += FIT_STEP) {
        const p = [a[0] + ux * s, a[1] + uz * s];
        samples++;
        [[uz, -ux], [-uz, ux]].forEach((n, side) => {
          const h = hits(p, n);
          const road = h.find(([, k]) => k === 'road');
          if (!road || road[0] < 1.5) return; // (a kerb right at the middle: an island, or a crossing street's)
          const track = h.find(([d, k]) => k === 'track' && d > road[0] + 0.8 && d < road[0] + TRACK_MAX);
          sides[side].push([road[0], track ? track[0] - road[0] : 0]);
        });
      }
    }
    // a side is measured where its kerb was found along at least a quarter of the road, at a plausible distance; a
    // road measured on at least one side along 40 % of it is fitted, the other side (no kerb in the register there:
    // the municipal border runs down the middle of some, as Åboulevard) mirrored from the measured one
    const MEASURED = 0.25;
    const ENOUGH = 0.4;
    const ok = sides.map((v) => v.length >= Math.max(2, samples * MEASURED) && median(v.map((x) => x[0])) >= 1.8 && median(v.map((x) => x[0])) <= 12);
    const best = Math.max(...sides.map((v, i) => (ok[i] ? v.length : 0)));
    if (samples < 2 || best < samples * ENOUGH) {
      if (process.env.FIT_DEBUG) {
        const L = st.pts.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - st.pts[i][0], p[1] - st.pts[i][1]), 0);
        console.log(JSON.stringify({ name: st.name, kind: st.kind, w: st.width, len: Math.round(L), samples, sides: sides.map((v) => v.length), at: st.pts[0].map(Math.round), roads: sides.map((v) => (v.length ? median(v.map((x) => x[0])).toFixed(1) : '-')) }));
      }
      continue;
    }
    const measured = sides.map((v, i) => {
      if (!ok[i]) return null;
      const road = Math.round(median(v.map((x) => x[0])) * 10) / 10;
      const withTrack = v.filter((x) => x[1] > 0);
      const track = withTrack.length > v.length * 0.5 ? Math.round(median(withTrack.map((x) => x[1])) * 10) / 10 : 0;
      return [road, track];
    });
    st.fit = measured.map((m, i) => m ?? measured[1 - i]);
    if (!ok[0] || !ok[1]) mirrored++;
    fitted++;
  }
  console.log(`fitted ${fitted} of ${list.filter((x) => FIT_KINDS.has(x.kind)).length} roads to their surveyed kerbs (${mirrored} measured on one side, mirrored)`);
}
