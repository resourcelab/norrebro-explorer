#!/usr/bin/env node
/**
 * Import the streets as Copenhagen Municipality has them surveyed (Københavns Kommune, KBH Kort WFS,
 * wfs-kbhkort.kk.dk/k101, CC BY 4.0) into the world frame next to the OpenStreetMap import: where the kerbs run, every
 * painted marking on the road, the cycle tracks with their widths, and the street furniture where it stands.
 *
 *   node tools/import-kk-streets.mjs data/raw/<date>-kk-norrebro-streets.json [outDir=data/world]
 *
 * The input is the bundle the browser saves from the WFS (docs/street-data.md says how):
 *   { source, fetched, bboxLonLat, layers: { <layer>: [{ g: { t: geometry type, c: coordinates (EPSG:4326) }, p: { props } }] } }
 * with the layers vejkant, afmaerkning_total, cykelsti, blaa_cykelfelt, fodgaengerfelt, helle, chikane,
 * baenke_borde_puma, affaldskurve_puma, cykelstativ, pullert, gadetraer, mast, skilte_total, stoppesteder_movia,
 * trafiksignal_oversigt, p_pladser, dp_byinventar_p, dp_lege_aktivitetselementer_p, legeplads, dp_belaegninger, rist.
 *
 * Writes outDir/kk-streets.json (metres, x east and z south from the NW corner, like the tiles; to the centimetre):
 *   kerbs     [{ k, pts }]   k: 'road' (the carriageway's edge), 'track' (a cycle track's outer edge), 'path', 'drive'
 *   marks     [{ k, pts }]   painted on the road, each an outline (its outer ring): k: 'white' (lines, stop lines,
 *                            give-way teeth), 'yellow', 'symbol' (painted bikes, words), 'arrow', 'parking', 'service'
 *                            (the 10 m no-parking marks), 'crossing' (zebra stripes), 'bump', 'blue' (cycle crossings),
 *                            'ramp', 'red'
 *   tracks    [{ pts, w }]   cycle tracks: the line along them, width in metres
 *   islands   [{ pts }]      traffic islands' outlines (helle)
 *   chicanes  [{ pts }]
 *   lamps     [[x, z]]       masts: street lamps (and the odd signal or sign mast)
 *   bollards  [[x, z, type]]
 *   signs     [[x, z, main sign code, text]]
 *   stops     [[x, z, name]]  bus stops
 *   signals   [[x, z, junction]]
 *   drains    [[x, z]]
 * The trees, benches, bins, racks, parking and play stay in kk.json (tools/import-kk.mjs).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [input, outDir = 'data/world'] = process.argv.slice(2);
if (!input) { console.error('usage: node tools/import-kk-streets.mjs <bundle.json> [outDir]'); process.exit(1); }
const raw = JSON.parse(readFileSync(input, 'utf8'));
const manifest = JSON.parse(readFileSync(join(outDir, 'manifest.json'), 'utf8'));
const [W, S, E, N] = manifest.bboxLonLat ?? manifest.bbox;

// the same projection as tools/import-osm.mjs: equirectangular round the bbox's middle latitude
const lat0 = (S + N) / 2;
const KX = 111320 * Math.cos((lat0 * Math.PI) / 180);
const KZ = 110574;
const cm = (v) => Math.round(v * 100) / 100;
const project = ([lon, lat]) => [cm((lon - W) * KX), cm((N - lat) * KZ)];
const MARGIN = 0.0004; // degrees (about 30 m): kept round the map's box, so a kerb at its edge isn't cut short
const inBox = ([lon, lat]) => lon > W - MARGIN && lon < E + MARGIN && lat > S - MARGIN && lat < N + MARGIN;

const layer = (name) => raw.layers[name] ?? [];
/** Every line of a (Multi)LineString, every outer ring of a (Multi)Polygon, every point of a (Multi)Point. */
function lines(g) {
  if (!g) return [];
  if (g.t === 'LineString') return [g.c];
  if (g.t === 'MultiLineString') return g.c;
  if (g.t === 'Polygon') return [g.c[0]];
  if (g.t === 'MultiPolygon') return g.c.map((p) => p[0]);
  return [];
}
function points(g) {
  if (!g) return [];
  if (g.t === 'Point') return [g.c];
  if (g.t === 'MultiPoint') return g.c;
  return [];
}
const xy = (c) => [c[0], c[1]]; // (kerbs carry a height: dropped)
const projLine = (pts) => pts.map(xy).map(project);
const keepLine = (pts) => pts.length > 1 && pts.some((p) => inBox(xy(p)));

/** Drops points closer than 2 cm to the last kept one (survey lines are dense). */
const thin = (pts) => pts.filter((p, i) => i === 0 || i === pts.length - 1 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.02);

const KERB = { 'Kørevej': 'road', 'Cykelsti langs vej': 'track', Hovedsti: 'path', Indkørselsvej: 'drive', Internvej: 'drive' };
const kerbs = [];
const unknownKerbs = new Map();
for (const f of layer('vejkant')) {
  const k = KERB[f.p.vejtype];
  if (!k) { unknownKerbs.set(f.p.vejtype, (unknownKerbs.get(f.p.vejtype) ?? 0) + 1); continue; }
  for (const l of lines(f.g)) if (keepLine(l)) kerbs.push({ k, pts: thin(projLine(l)) });
}

const MARK = {
  Hvidafmærkning: 'white', 'Gul afmærkning': 'yellow', 'Symboler på kørebane': 'symbol', Pileafmærkning: 'arrow', Parkering: 'parking',
  'Servicemarkering (10m regel)': 'service', Fodgængerfelt: 'crossing', Vejbump: 'bump', 'Blå cykelfelt': 'blue', 'Cykel rampe': 'ramp', 'Rød belægning (OB)': 'red',
};
const marks = [];
const unknownMarks = new Map();
for (const f of layer('afmaerkning_total')) {
  const k = MARK[f.p.type];
  if (!k) { unknownMarks.set(f.p.type, (unknownMarks.get(f.p.type) ?? 0) + 1); continue; }
  for (const l of lines(f.g)) if (keepLine(l)) marks.push({ k, pts: thin(projLine(l)) });
}

const tracks = [];
for (const f of layer('cykelsti')) for (const l of lines(f.g)) if (keepLine(l)) tracks.push({ pts: thin(projLine(l)), w: Number(f.p.bredde) || null });
const islands = layer('helle').flatMap((f) => lines(f.g).filter(keepLine).map((l) => ({ pts: thin(projLine(l)) })));
const chicanes = layer('chikane').flatMap((f) => lines(f.g).filter(keepLine).map((l) => ({ pts: thin(projLine(l)) })));

const pointsOf = (name, extra = () => []) => layer(name).flatMap((f) => points(f.g).filter((p) => inBox(xy(p))).map((p) => [...project(xy(p)), ...extra(f.p)]));
const lamps = pointsOf('mast');
const bollards = pointsOf('pullert', (p) => [p.pullert_type ?? null]);
const signs = pointsOf('skilte_total', (p) => [p.hovedtavle_1 ?? null, p.tekst_i_hovedtavle_1 ?? null]);
const stops = pointsOf('stoppesteder_movia', (p) => [p.stopnavn ?? null]);
const signals = pointsOf('trafiksignal_oversigt', (p) => [p.krydsets_navn ?? null]);
const drains = pointsOf('rist');

const out = {
  source: `${raw.source}, fetched ${raw.fetched?.slice(0, 10)}`,
  licence: 'CC BY 4.0, Københavns Kommune',
  kerbs, marks, tracks, islands, chicanes, lamps, bollards, signs, stops, signals, drains,
};
writeFileSync(join(outDir, 'kk-streets.json'), JSON.stringify(out));
const count = Object.fromEntries(Object.entries(out).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length]));
console.log('wrote', join(outDir, 'kk-streets.json'), count);
const kinds = (list) => Object.entries(list.reduce((o, m) => ({ ...o, [m.k]: (o[m.k] ?? 0) + 1 }), {})).map(([k, n]) => `${k} ${n}`).join(', ');
console.log('kerbs:', kinds(kerbs));
console.log('marks:', kinds(marks));
if (unknownKerbs.size) console.warn('kerb types not used:', Object.fromEntries(unknownKerbs));
if (unknownMarks.size) console.warn('marking types not used:', Object.fromEntries(unknownMarks));
