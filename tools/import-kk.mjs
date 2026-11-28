#!/usr/bin/env node
/**
 * Import Copenhagen Municipality's street register (Københavns Kommune, KBH Kort WFS, wfs-kbhkort.kk.dk) into the
 * world frame next to the OpenStreetMap import: the real trees (with species and crown size), benches and tables,
 * bins, bike racks, the parking stretches along the kerbs, play equipment and clipped hedges.
 *
 *   node tools/import-kk.mjs data/raw/2026-11-28-kk-street-data.json [outDir=data/world]
 *
 * The input is the compact extract made from these WFS layers (EPSG:4326, the map's bbox):
 *   trae_basis                     trees: [lon, lat, genus (da), name (da), crown class, planted, category, place type]
 *   baenke_borde_puma              benches and tables: [lon, lat, type]
 *   affaldskurve_puma              bins: [lon, lat, type]
 *   cykelstativ                    racks: [lon, lat, places, bike direction, single/double sided, model]
 *   p_pladser                      parking: [[lines of [lon, lat]], spaces, type ("Afmærket skråparkering, 45°"...), restricted, street]
 *   dp_lege_aktivitetselementer_p  play: [lon, lat, group, comment, place]
 *   dp_haek                        hedges: [[lines], height m, element]
 * Its bbox must be the OSM extract's (data/world/manifest.json bboxLonLat), so both share one projection.
 *
 * Writes outDir/kk.json (metres, x east and z south from the NW corner, like the tiles):
 *   trees    [[x, z, species, crown m | null, planted | null, guess]]   species: the game's (SPECIES below), or null;
 *            guess: for a tree without one, its nearest named neighbour's species (within 12 m), or null
 *   benches  [[x, z, 'bench' | 'picnic']]
 *   bins     [[x, z]]
 *   racks    [[x, z, places, 'across' | 'along' | null, sides]]
 *   parking  [{ pts: [[x, z], ...], n, angle (degrees; 0 = parallel to the kerb), marked }]
 *   play     [[x, z, kind, comment]]   kind: 'kit' | 'fitness' | 'goal'
 *   hedges   [{ pts, h }]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [input, outDir = 'data/world'] = process.argv.slice(2);
if (!input) { console.error('usage: node tools/import-kk.mjs <extract.json> [outDir]'); process.exit(1); }
const raw = JSON.parse(readFileSync(input, 'utf8'));
const manifest = JSON.parse(readFileSync(join(outDir, 'manifest.json'), 'utf8'));
const [W, S, , N] = manifest.bboxLonLat ?? manifest.bbox;
if (raw.bbox.some((v, i) => Math.abs(v - (manifest.bboxLonLat ?? manifest.bbox)[i]) > 1e-6)) console.warn('warning: the extract\'s bbox differs from the OSM import\'s');

// the same projection as tools/import-osm.mjs: equirectangular round the bbox's middle latitude
const lat0 = (S + N) / 2;
const KX = 111320 * Math.cos((lat0 * Math.PI) / 180);
const KZ = 110574;
const r1 = (v) => Math.round(v * 10) / 10;
const project = (lon, lat) => [r1((lon - W) * KX), r1((N - lat) * KZ)];

/** Danish genus name -> how the game draws it. Fruit and small flowering trees share one small round shape. */
const SPECIES = {
  Lind: 'linden', Løn: 'maple', Hestekastanie: 'chestnut', Poppel: 'poplar', Birk: 'birch', Eg: 'oak', Bøg: 'beech',
  Ask: 'ash', Platan: 'plane', Elm: 'elm', Robinie: 'robinia', Avnbøg: 'hornbeam', Pil: 'willow', Valnød: 'walnut',
  Æble: 'fruit', 'Kirsebær/Blomme': 'cherry', Pære: 'fruit', Tjørn: 'fruit', Røn: 'rowan', Bærmispel: 'fruit',
  Kornel: 'fruit', Hassel: 'fruit', Magnolie: 'fruit', Hyld: 'fruit', Paradisæble: 'fruit', Ambratræ: 'maple',
  Taks: 'yew', Thuja: 'thuja', Fyr: 'pine', Gran: 'spruce', Ædelgran: 'spruce', Lærk: 'pine', Cypres: 'thuja',
  Ginkgo: 'ginkgo', Gingko: 'ginkgo', Tulipantræ: 'linden', Sumpcypres: 'pine', Vingevalnød: 'walnut', Rødel: 'elm', El: 'elm',
  Magnolia: 'fruit', Guldregn: 'fruit', Kastanie: 'chestnut', Tretorn: 'robinia', Sophora: 'robinia', Vandgran: 'spruce',
  Hemlock: 'spruce', Douglasgran: 'spruce', Ceder: 'pine', Dværgcypres: 'thuja', Ene: 'thuja', Paulównia: 'linden',
};
const CROWN = { 'under 5': 4, '5-8': 6.5, '8-10': 9, '10-12': 11, '12-15': 13.5, 'over 15': 16 };
const unknownGenera = new Map();
const trees = raw.trees.map(([lon, lat, genus, , crown, planted]) => {
  const species = genus ? SPECIES[genus] ?? null : null;
  if (genus && !SPECIES[genus]) unknownGenera.set(genus, (unknownGenera.get(genus) ?? 0) + 1);
  const year = Number.parseInt(planted, 10);
  return [...project(lon, lat), species, CROWN[crown] ?? null, Number.isFinite(year) && year > 1700 ? year : null];
});

// A tree the register has without a species most likely matches its nearest named neighbour (rows and avenues are
// planted alike): within 12 m, that species goes along as a guess (marked as one: the game never calls it a fact).
{
  const cell = 12;
  const grid = new Map();
  for (const t of trees) if (t[2]) { const k = `${Math.floor(t[0] / cell)},${Math.floor(t[1] / cell)}`; (grid.get(k) ?? grid.set(k, []).get(k)).push(t); }
  for (const t of trees) {
    if (t[2]) continue;
    let best = null;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of grid.get(`${Math.floor(t[0] / cell) + a},${Math.floor(t[1] / cell) + b}`) ?? []) {
      const d = Math.hypot(q[0] - t[0], q[1] - t[1]);
      if (d < cell && (!best || d < best.d)) best = { d, species: q[2] };
    }
    t[5] = best?.species ?? null;
  }
}

const TABLES = new Set(['Bordebænkesæt', 'A-borde', 'Andet bord']);
const benches = raw.benches.map(([lon, lat, type]) => [...project(lon, lat), TABLES.has(type) ? 'picnic' : 'bench']);
const bins = raw.bins.map(([lon, lat]) => project(lon, lat));
const racks = raw.racks.map(([lon, lat, n, dir, sides]) => [...project(lon, lat), n ?? 6, dir === 'Vinkelret' ? 'across' : dir === 'Parallel' ? 'along' : null, sides === 'Dobbeltsidet' ? 2 : 1]);

// parking: "Afmærket skråparkering, 45°" is marked angled parking at 45° to the kerb; plain "parkering" runs along it
const parking = raw.parking.filter(([, n]) => n > 0).flatMap(([lines, n, type, restricted]) => {
  const angle = Number.parseInt(/(\d+)°/.exec(type ?? '')?.[1] ?? '0', 10);
  const all = lines.map((l) => l.map(([lon, lat]) => project(lon, lat)));
  const total = all.reduce((s, pts) => s + length(pts), 0) || 1;
  // a stretch drawn as several lines shares its spaces out by length
  return all.filter((pts) => pts.length > 1).map((pts) => ({ pts, n: Math.max(1, Math.round((n * length(pts)) / total)), angle, marked: /^Afmærket/.test(type ?? ''), restricted: restricted === 'ja' }));
});
function length(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; }

const PLAY = { Legeredskaber: 'kit', 'Motions-, fitness- og parkourredskaber': 'fitness', 'Legepladsmål og -net': 'goal', 'Boldmål og -net': 'goal' };
const play = raw.play.map(([lon, lat, group, comment]) => [...project(lon, lat), PLAY[group] ?? 'kit', comment ?? null]);
const hedges = raw.hedges.flatMap(([lines, h]) => lines.map((l) => ({ pts: l.map(([lon, lat]) => project(lon, lat)), h: h ?? 1.2 })));

writeFileSync(join(outDir, 'kk.json'), JSON.stringify({ source: raw.source, trees, benches, bins, racks, parking, play, hedges }));
const named = trees.filter((t) => t[2]).length;
console.log(`kk: ${trees.length} trees (${named} with a species, ${trees.filter((t) => t[5]).length} guessed from a neighbour), ${benches.length} benches and tables, ${bins.length} bins, ${racks.length} racks, ${parking.length} parking stretches (${parking.reduce((s, p) => s + p.n, 0)} spaces), ${play.length} play pieces, ${hedges.length} hedges`);
if (unknownGenera.size) console.log('genera drawn as a plain broadleaf:', [...unknownGenera].sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} ${n}`).join(', '));
