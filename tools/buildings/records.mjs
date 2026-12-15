#!/usr/bin/env node
/**
 * Building pipeline, step 3: one record per game footprint, from the city's buildings matched to it (steps 1 and 2):
 * its heights, its roof, what it is built of, and how much detail it gets.
 *
 *   node tools/buildings/records.mjs [worldDir=data/world]
 *
 * Writes worldDir/buildings/records.json: { <osm id>: {
 *   eaves     the gutter's height above the ground, metres: the city's estimate for the main part (measured)
 *   top       the highest roof edge above the ground, metres (measured: GeoDanmark's roof outline); `tall`: the same
 *             where it stands more than 7 m over the gutter (a tower or a taller wing, not the ridge), else null
 *   ridge     the ridge's height above the ground, metres; `ridgeFrom`: 'edges' where the outline climbs a gable (the
 *             top edge is the ridge's foot or the gable's top, measured), else 'pitch' (estimated from the roof's
 *             material and the building's depth). Danmarks Højdemodel would measure it: docs/building-data.md
 *   roof      'flat' | 'pitched' | 'mansard' (an attic storey under a steep roof); `roofLook`: 'red-tile' | 'slate' |
 *             'black-felt' | 'grey' | 'metal' | 'green' | 'glass' | null, from the register's roof material
 *   storeys   the register's, else from the gutter's height (`storeysFrom`: 'register' | 'eaves')
 *   wall      'brick' | 'wood' | 'concrete' | 'glass' | 'metal' | 'timber-frame' | null (brick in the register is often
 *             rendered: the colour comes from the facade photos, a later step)
 *   year, address, axis (the main axis, radians), depth (across it, metres)
 *   tier      'listed' (fredet) | 'save' (SAVE 1 to 3: high preservation value) | 'ordinary'; `save`: the SAVE value
 * } }
 */
import { join } from 'node:path';
import { readJson, writeJson, mainAxis, round } from './lib.mjs';
import { readdirSync } from 'node:fs';

const [worldDir = 'data/world'] = process.argv.slice(2);
const kk = new Map(readJson(join(worldDir, 'buildings', 'kk-buildings.json')).map((b) => [b.id, b]));
const match = readJson(join(worldDir, 'buildings', 'match.json'));
const osm = new Map();
for (const f of readdirSync(join(worldDir, 'tiles'))) {
  for (const b of readJson(join(worldDir, 'tiles', f)).buildings) if (!osm.has(b.id)) osm.set(b.id, b);
}

const FLAT = new Set(['Built-up', 'Tagpap med lille hældning', 'Levende tage']);
const LOOK = {
  Tegl: 'red-tile', 'Tagpap med stor hældning': 'black-felt', 'Tagpap med lille hældning': 'black-felt', 'Built-up': 'black-felt',
  'Fibercement herunder asbest': 'grey', 'Fibercement uden asbest': 'grey', Betontagsten: 'grey', Metal: 'metal',
  'Levende tage': 'green', Glas: 'glass', Plastmaterialer: 'glass', Skifer: 'slate',
};
// usual roof pitches here (degrees), by the roof's material: tiles steep, felt and sheeting shallower
const PITCH = { 'red-tile': 45, slate: 40, grey: 35, 'black-felt': 30, metal: 30, null: 35 };
const WALL = { Mursten: 'brick', Træ: 'wood', Betonelementer: 'concrete', Glas: 'glass', Metal: 'metal', Bindingsværk: 'timber-frame', Letbetonsten: 'concrete' };
const STOREY = 3.1; // metres a storey in Nørrebro's blocks (3.0 to 3.3 in the 1890s tenements)
const GABLE_MAX = 7; // metres: the most a gable rises over the gutter here (a 14 m deep block under a 45° roof)
const GROUND_FLOOR = 0.6; // metres the ground floor stands above the pavement (cellar windows under it)

const out = {};
const counts = { records: 0, ridgeEdges: 0, ridgePitch: 0, flat: 0, pitched: 0, mansard: 0, listed: 0, save: 0 };
for (const [id, m] of Object.entries(match)) {
  if (!m.parts.length) continue;
  const parts = m.parts.map((p) => ({ ...kk.get(p.id), share: p.share })).filter((p) => p.ring);
  const main = parts[0];
  if (!main.edges.some((z) => (z ?? null) !== null)) continue; // no roof heights measured: nothing to say
  const ground = main.ground;
  const edges = parts.flatMap((p) => p.edges.filter((z) => (z ?? null) !== null).map((z) => z - ground));
  const lowEdge = Math.min(...main.edges.filter((z) => (z ?? null) !== null)) - ground;
  const eaves = main.eaves ?? lowEdge;
  // a gutter under 1.5 m over the ground is a sunken or ground-level structure (or a bad ground height): no record,
  // the game guesses from the storeys
  if (eaves < 1.5) { counts.low = (counts.low ?? 0) + 1; continue; }
  const top = Math.max(...edges);
  const [axis, , depth] = mainAxis(osm.get(id)?.pts ?? main.ring);
  const roofLook = LOOK[main.roof] ?? null;
  const roof = FLAT.has(main.roof) ? 'flat' : main.attic > 0 && (main.storeys ?? 0) >= 3 ? 'mansard' : main.roof || top - eaves > 1.5 ? 'pitched' : 'flat';
  let ridge = eaves;
  let ridgeFrom = 'flat';
  if (roof !== 'flat') {
    // (a top edge far above the gutter is a tower or a taller wing, not the gable: kept as `tall`, the ridge estimated)
    if (top - eaves > 1.5 && top - eaves <= GABLE_MAX) { ridge = top; ridgeFrom = 'edges'; counts.ridgeEdges++; } else {
      ridge = roof === 'mansard' ? eaves + 3.2 : eaves + (Math.min(depth, 14) / 2) * Math.tan(((PITCH[roofLook] ?? 35) * Math.PI) / 180);
      ridgeFrom = 'pitch';
      counts.ridgePitch++;
    }
  }
  const storeys = main.storeys ?? Math.max(1, Math.round((eaves - GROUND_FLOOR) / STOREY));
  const best = parts.reduce((s, p) => (p.save && (!s || p.save.value < s.value || p.save.listed) ? p.save : s), null);
  const tier = best?.listed ? 'listed' : best && best.value >= 1 && best.value <= 3 ? 'save' : 'ordinary';
  out[id] = {
    eaves: round(eaves), top: round(top), ridge: round(ridge), tall: top - eaves > GABLE_MAX ? round(top) : null, ridgeFrom, roof, roofLook,
    storeys, storeysFrom: main.storeys ? 'register' : 'eaves', wall: WALL[main.wall] ?? null,
    year: main.year, address: main.address, axis: round(axis, 3), depth: round(depth),
    tier, save: best?.value ?? null, kk: parts.map((p) => p.id),
  };
  counts.records++;
  counts[roof]++;
  if (tier !== 'ordinary') counts[tier]++;
}
writeJson(join(worldDir, 'buildings', 'records.json'), out);
console.log(`records: ${counts.records} footprints; roofs ${counts.flat} flat, ${counts.pitched} pitched, ${counts.mansard} mansard; ridges ${counts.ridgeEdges} from the roof outline, ${counts.ridgePitch} estimated from the pitch; ${counts.listed} listed, ${counts.save} with SAVE 1 to 3`);
