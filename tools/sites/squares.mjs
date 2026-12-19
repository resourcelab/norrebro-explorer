#!/usr/bin/env node
/**
 * Nørrebro's public squares as site data: reads the city's park register cut to each square
 * (data/raw/2026-12-19-squares-kk.json, KBH Kort WFS, CC BY 4.0) and OpenStreetMap
 * (data/raw/2026-12-15-norrebro-osm.json, ODbL), and writes prototypes/assistens-paper-map/src/data/sites/squares.js:
 * per square, everything as [longitude, latitude], so moving the map frame needs no rerun.
 *
 *   node tools/sites/squares.mjs [squares-kk.json] [norrebro-osm.json]
 *
 * Per square (Den Røde Plads has a site of its own, tools/sites/red-square.mjs, and is left out):
 *   outline       OpenStreetMap's place=square
 *   holes         its playgrounds and ball courts (OpenStreetMap): left to the tiles, whose playground planner fills
 *                 them (the neighbourhood's own playgrounds among them, data/signature-playgrounds.js)
 *   areas         [kind, ring]: the surfaces, grass, beds and shrubs, skate ramps, steps, pools (the register)
 *   lines         [kind, line]: hedges, walls, fences, bike racks (the register)
 *   structures    [kind, ring]: shelters and pergolas (the register)
 *   trees         [lon, lat, species, planted]: the register's, each once; palms apart
 *   points        { kind: [[lon, lat, name?]] }: benches, bins, bollards, posts, grills, monuments (with their names),
 *                 stones, fountains, drinking posts, lifebuoys, pillars, trellises, play and fitness pieces (the
 *                 register); toilets, recycling, charge points, picnic tables, artworks (OpenStreetMap, where the
 *                 register has nothing within 3 m)
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [kkPath = 'data/raw/2026-12-19-squares-kk.json', osmPath = 'data/raw/2026-12-15-norrebro-osm.json'] = process.argv.slice(2);
const OUT = 'prototypes/assistens-paper-map/src/data/sites/squares.js';
const kk = JSON.parse(readFileSync(kkPath, 'utf8'));
const osm = JSON.parse(readFileSync(osmPath, 'utf8'));

const r7 = (v) => Math.round(v * 1e7) / 1e7;
const ll = ([lon, lat]) => [r7(lon), r7(lat)];
const first = (c) => { while (Array.isArray(c[0])) c = c[0]; return ll(c); };
const centre = (pts) => [r7(pts.reduce((a, p) => a + p[0], 0) / pts.length), r7(pts.reduce((a, p) => a + p[1], 0) / pts.length)];
const rings = (f) => (f.t === 'MultiPolygon' ? f.c.map((p) => p[0]) : f.t === 'Polygon' ? [f.c[0]] : []).map((r) => r.map(ll));
const lines = (f) => (f.t === 'MultiLineString' ? f.c : f.t === 'LineString' ? [f.c] : []).map((l) => l.map(ll));
const pointOf = (f) => (f.t === 'Point' ? ll(f.c) : f.t.includes('Polygon') ? centre(rings(f)[0]) : first(f.c));
function inPoly(x, y, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i]; const [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }
const metres = ([a, b], [c, d]) => Math.hypot((a - c) * 62700, (b - d) * 110574);
const slug = (s) => s.toLowerCase().replace(/æ/g, 'ae').replace(/ø/g, 'oe').replace(/å/g, 'aa').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ---- the register's kinds -> the game's ----------------------------------------------------------------------------
const SURFACE = {
  Asfalt: 'asphalt', 'Betonsten og -fliser': 'pavers', 'Natursten og -fliser': 'setts', 'Andre faste belægninger': 'pavers',
  Grus: 'gravel', 'Grus (pryd)': 'gravel', 'OB-belægning': 'gravel', Flis: 'woodchip', Træhulsrist: 'grate',
  'Klinker og tegl': 'clinker', Beton: 'concrete',
};
const PLAY_AREA = { 'Skater- og løbehjulsramper': 'ramp', 'Gummiasfalt normalzone': 'rubber', 'Gummiasfalt faldzone': 'rubber', 'Faldgrus faldzone': 'gravel' };
const LINE = { Hæk: 'hedge', Mur: 'wall', 'Terrænmur uden fuger': 'wall', 'Terrænmur med lukkede fuger': 'wall', Hegn: 'fence', Legepladshegn: 'fence', Cykelstativer: 'rack' };
const POINT = {
  'Borner, pullerter mv.': 'bollard', Pæle: 'post', Grill: 'grill', 'Monumenter og skulpturer': 'monument', Sten: 'stone',
  Redningsposte: 'lifebuoy', 'Espalierstativer punkt': 'trellis', Murpille: 'pillar', Legeredskaber: 'play',
  'Motions-, fitness- og parkourredskaber': 'fitness', 'Springvand i søer og bassiner': 'fountain',
  'Drikkepost med vinterlukning': 'drinking', 'Drikkepost uden vinterlukning': 'drinking',
};
// Danish genus -> the game's tree (as tools/import-kk.mjs); palms are drawn as a piece of their own
const GENUS = {
  Lind: 'linden', Løn: 'maple', Hestekastanie: 'chestnut', Poppel: 'poplar', Birk: 'birch', Eg: 'oak', Bøg: 'beech', Ask: 'ash',
  Platan: 'plane', Elm: 'elm', Robinie: 'robinia', Avnbøg: 'hornbeam', Pil: 'willow', Valnød: 'walnut', Æble: 'fruit',
  'Kirsebær/Blomme': 'cherry', Pære: 'fruit', Tjørn: 'fruit', Røn: 'rowan', Bærmispel: 'fruit', Fyr: 'pine', Gran: 'spruce',
  Tretorn: 'robinia', Hjertetræ: 'hornbeam', Kinesertræ: 'ash', Syren: 'fruit', Guldregn: 'fruit',
};
const LATIN = { Tilia: 'linden', Acer: 'maple', Gleditsia: 'robinia', Salix: 'willow', Platanus: 'plane', Quercus: 'oak', Prunus: 'cherry', Malus: 'fruit', Sorbus: 'rowan', Pinus: 'pine', Ulmus: 'elm', Amelanchier: 'fruit', Cercidiphýllum: 'hornbeam', Pyrus: 'fruit', Koelreuteria: 'ash', Fraxinus: 'ash', Aesculus: 'chestnut', Syringa: 'fruit', Trachycarpus: 'palm' };
const speciesOf = (p) => LATIN[(p.slaegt ?? '').split(' ')[0]] ?? GENUS[p.slaegtsnavn] ?? null;

// ---- OpenStreetMap inside each square ------------------------------------------------------------------------------
const nodes = new Map(osm.elements.filter((e) => e.type === 'node' && 'lon' in e).map((e) => [e.id, [e.lon, e.lat]]));
const osmFeats = osm.elements.filter((e) => e.tags).map((e) => {
  if (e.type === 'node' && 'lon' in e) return { tags: e.tags, at: [e.lon, e.lat] };
  if (e.type === 'way') { const pts = e.nodes.map((n) => nodes.get(n)).filter(Boolean); if (pts.length) return { tags: e.tags, at: centre(pts), pts: pts.map(ll), closed: e.nodes[0] === e.nodes[e.nodes.length - 1] }; }
  return null;
}).filter(Boolean);
const OSM_POINT = (t) => (t.amenity === 'toilets' ? 'toilets' : t.amenity === 'recycling' ? 'recycling'
  : t.amenity === 'charging_station' || t.man_made === 'charge_point' ? 'charge' : t.leisure === 'picnic_table' ? 'picnic'
    : t.tourism === 'artwork' ? 'artwork' : t.amenity === 'drinking_water' ? 'drinking' : t.amenity === 'fountain' ? 'fountain'
      : t.amenity === 'bbq' ? 'grill' : null);

const squares = [];
for (const [name, sq] of Object.entries(kk.squares)) {
  const ring = sq.ring.map(ll);
  const inside = ([x, y]) => inPoly(x, y, ring);
  const L = sq.layers;
  const by = (layer, under) => (L[layer] ?? []).filter((f) => (f.p.under_element ?? f.p.element) === under);
  const holes = osmFeats.filter((f) => f.pts && f.closed && (f.tags.leisure === 'playground' || f.tags.leisure === 'pitch') && inside(f.at)).map((f) => f.pts);
  const areas = [
    ...(L.dp_belaegninger ?? []).flatMap((f) => rings(f).map((r) => [SURFACE[f.p.under_element] ?? 'pavers', r])),
    ...(L.dp_lege_aktivitetselementer_f ?? []).flatMap((f) => rings(f).map((r) => [PLAY_AREA[f.p.under_element] ?? 'rubber', r])),
    ...(L.dp_bygvaerker_f ?? []).filter((f) => /Trapper/.test(f.p.under_element)).flatMap((f) => rings(f).map((r) => ['steps', r])),
    ...(L.dp_vandinstallationer_f ?? []).flatMap((f) => rings(f).map((r) => ['pool', r])),
    ...(L.dp_graes ?? []).flatMap((f) => rings(f).map((r) => ['grass', r])),
    ...(L.dp_blomster_f ?? []).flatMap((f) => rings(f).map((r) => ['bed', r])),
    ...(L.dp_bevoksninger ?? []).flatMap((f) => rings(f).map((r) => ['shrubs', r])),
    ...(L.dp_byinventar_f ?? []).filter((f) => f.p.under_element === 'Bænkflade').flatMap((f) => rings(f).map((r) => ['bench-deck', r])),
  ];
  const lineList = [
    ...(L.dp_haek ?? []).flatMap((f) => lines(f).map((l) => ['hedge', l])),
    ...['dp_bygvaerker_l', 'dp_lege_aktivitetselementer_l', 'dp_byinventar_l'].flatMap((layer) => (L[layer] ?? [])
      .filter((f) => LINE[f.p.under_element]).flatMap((f) => lines(f).map((l) => [LINE[f.p.under_element], l]))),
  ];
  const structures = (L.dp_bygvaerker_f ?? []).filter((f) => /Halvtag|Pergola/.test(f.p.under_element))
    .flatMap((f) => rings(f).map((r) => [f.p.under_element === 'Pergola' ? 'pergola' : 'shelter', r]));
  // trees: each once (the register lists some twice); palms are points of their own
  const seen = new Set();
  const trees = [];
  const points = {};
  const put = (kind, p) => (points[kind] ??= []).push(p);
  for (const f of L.trae_basis ?? []) {
    const at = pointOf(f);
    const key = at.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const species = speciesOf(f.p);
    const planted = Number.parseInt(f.p.planteaar, 10);
    if (species === 'palm') put('palm', at);
    else trees.push([...at, species, Number.isFinite(planted) && planted > 1800 ? planted : null]);
  }
  // seats: the register's taken-out-of-use ones are gone; tables with benches are picnic sets, concrete plinths blocks
  for (const f of L.baenke_borde_puma ?? []) {
    if (/UdAfDrift/.test(f.p.status ?? '')) continue;
    const type = f.p.geoobjekttype ?? '';
    put(/Bordebænkesæt|A-borde|Grillbord/.test(type) ? 'picnic' : /Plint/.test(type) ? 'plinth' : 'bench', pointOf(f));
  }
  for (const f of L.affaldskurve_puma ?? []) put('bin', pointOf(f));
  for (const layer of ['dp_byinventar_p', 'dp_bygvaerker_p', 'dp_lege_aktivitetselementer_p', 'dp_vandinstallationer_p']) {
    for (const f of L[layer] ?? []) {
      const kind = POINT[f.p.under_element];
      if (!kind) continue;
      if (kind === 'monument') put(kind, [...pointOf(f), f.p.monument_navn ?? null]);
      else put(kind, pointOf(f));
    }
  }
  // OpenStreetMap's, where the register has nothing of the kind within 3 m
  for (const f of osmFeats) {
    const kind = OSM_POINT(f.tags);
    if (!kind || !inside(f.at)) continue;
    const at = ll(f.at);
    const same = { picnic: ['bench', 'picnic'], artwork: ['monument', 'artwork'], grill: ['grill'], fountain: ['fountain'], drinking: ['drinking'] }[kind] ?? [kind];
    if (same.some((k) => (points[k] ?? []).some((p) => metres(p, at) < 3))) continue;
    put(kind, kind === 'artwork' ? [...at, f.tags.name ?? null] : at);
  }
  squares.push({ id: slug(name), name, way: sq.way, outline: ring, holes, areas, lines: lineList, structures, trees, points });
}
squares.sort((a, b) => a.name.localeCompare(b.name, 'da'));

const head = `// Nørrebro's public squares: generated by tools/sites/squares.mjs from ${kkPath} (Københavns Kommune's park register,
// KBH Kort WFS, CC BY 4.0) and ${osmPath} (OpenStreetMap contributors, ODbL). Do not edit by hand: rerun the tool.
// Every point is [longitude, latitude]. Read by core/sites/squares/. Den Røde Plads has its own (red-square.js).
`;
writeFileSync(OUT, `${head}export const SQUARES = [\n${squares.map((s) => `  ${JSON.stringify(s)},`).join('\n')}\n];\n`);
for (const s of squares) {
  const n = Object.entries(s.points).map(([k, v]) => `${k} ${v.length}`).join(', ');
  console.log(`${s.name}: ${s.areas.length} areas, ${s.lines.length} lines, ${s.trees.length} trees, ${s.holes.length} holes; ${n}`);
}
