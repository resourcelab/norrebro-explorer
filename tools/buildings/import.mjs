#!/usr/bin/env node
/**
 * Building pipeline, step 1: import Copenhagen's buildings (Københavns Kommune, KBH Kort WFS, wfs-kbhkort.kk.dk/k101,
 * CC BY 4.0) into the world frame.
 *
 *   node tools/buildings/import.mjs data/raw/<date>-kk-buildings.json [worldDir=data/world]
 *
 * The input is the bundle the browser saves from the WFS (docs/building-data.md says how):
 *   { source, fetched, bboxLonLat, buildings: [{ p: { props }, g: MultiPolygon [[[lon, lat, z], ...]] }], save: [{ props }] }
 * from the layers `bygning` (GeoDanmark footprints, measured at the roof's edge with its height above sea level, joined
 * to the building register BBR: storeys, year, wall and roof material, use, and the city's estimate of the gutter's height
 * above the ground) and `fredede_bygninger_save` (the national register of listed and preserved buildings, FBB: SAVE
 * value 1 to 9, 1 the highest, and whether it is listed).
 *
 * Writes worldDir/buildings/kk-buildings.json: [{
 *   id        the BBR building id (bygningid), or 'kk<n>' where the footprint has none
 *   address, year, storeys, roof (BBR roof material), wall (BBR outer wall material), use, note
 *   ring      the outer ring of its largest part, [[x, z], ...] metres
 *   edges     the roof-edge height of each ring corner, metres above sea level (GeoDanmark measures the roof outline:
 *             most corners at the gutter, gable corners and taller parts higher)
 *   eaves     the gutter's height above the ground, metres (the city's estimate, tagrendehoejde_estimat), or null
 *   ground    the ground's height above sea level: the lowest roof edge less the gutter's height (or from neighbours)
 *   save      { value, listed, why } from FBB, or null
 * }]
 */
import { join } from 'node:path';
import { readJson, writeJson, projection, area, median, round } from './lib.mjs';

const [input, worldDir = 'data/world'] = process.argv.slice(2);
if (!input) { console.error('usage: node tools/buildings/import.mjs <bundle.json> [worldDir]'); process.exit(1); }
const raw = readJson(input);
const { toMetres } = projection(worldDir);

const saveById = new Map(raw.save.filter((s) => s.bygnings_id_bbr).map((s) => [s.bygnings_id_bbr, s]));

const out = [];
let n = 0;
for (const { p, g } of raw.buildings) {
  if (p.bygningsstatus && p.bygningsstatus !== 'Opført') continue; // planned or demolished
  // the largest part's outer ring
  let best = null;
  for (const poly of g) {
    const ring = poly[0].slice(0, -1);
    const pts = ring.map(([lon, lat]) => toMetres([lon, lat]));
    const a = area(pts);
    // (a height under -50 m is the source's "no value" (-999): dropped)
    if (!best || a > best.a) best = { a, pts, z: ring.map((q) => ((q[2] ?? null) !== null && q[2] > -50 ? q[2] : null)) };
  }
  if (!best || best.a < 4) continue;
  const id = p.bygningid ?? `kk${n++}`;
  const s = p.bygningid ? saveById.get(p.bygningid) : null;
  const zs = best.z.filter((z) => (z ?? null) !== null);
  const minEdge = zs.length ? Math.min(...zs) : null;
  out.push({
    id,
    address: p.adgangs_adresse ?? null,
    year: p.opfoerelselsaar ?? null,
    storeys: p.antaletager || null, // 0 in the register: not recorded
    roof: p.tagdaekningsmateriale ?? null,
    wall: p.ydervaeggensmateriale ?? null,
    use: p.bygningensanvendelse ?? null,
    note: p.notattekst ?? null,
    attic: p.samlettagetageareal || 0,
    ring: best.pts,
    edges: best.z.map((z) => round(z, 2)),
    eaves: p.tagrendehoejde_estimat ?? null,
    ground: (p.tagrendehoejde_estimat ?? null) !== null && (minEdge ?? null) !== null ? round(minEdge - p.tagrendehoejde_estimat, 2) : null,
    save: s ? { value: Number(s.bevaringsvaerdi), listed: s.fredet === 'Fredet', why: s.frednings_beskrivelse ?? s.byens_sjael_begrundelse ?? null } : null,
  });
}

// where the city has no gutter estimate, the ground is the median of the nearest buildings that have one
const known = out.filter((b) => (b.ground ?? null) !== null);
const centre = (b) => [b.ring.reduce((s, q) => s + q[0], 0) / b.ring.length, b.ring.reduce((s, q) => s + q[1], 0) / b.ring.length];
for (const b of out) {
  if ((b.ground ?? null) !== null) continue;
  const [x, z] = centre(b);
  const near = known.map((k) => [Math.hypot(centre(k)[0] - x, centre(k)[1] - z), k.ground]).sort((a, c) => a[0] - c[0]).slice(0, 6);
  b.ground = round(median(near.map((q) => q[1])), 2);
  b.groundFrom = 'neighbours';
}

writeJson(join(worldDir, 'buildings', 'kk-buildings.json'), out);
console.log(`buildings: ${out.length} imported (${out.filter((b) => (b.eaves ?? null) !== null).length} with the city's gutter height, ${out.filter((b) => b.storeys).length} with storeys, ${out.filter((b) => b.save).length} with a SAVE value, ${out.filter((b) => b.save?.listed).length} listed)`);
