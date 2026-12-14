#!/usr/bin/env node
/**
 * Building pipeline, step 2: match the city's buildings (step 1, buildings/kk-buildings.json) to the game's footprints
 * (OpenStreetMap, the world tiles).
 *
 *   node tools/buildings/match.mjs [worldDir=data/world]
 *
 * Each OpenStreetMap footprint is sampled on a 0.5 m grid; every sample takes the city building it falls in. A footprint
 * is matched to the city buildings that cover at least a tenth of it; `share` is how much of the footprint each covers,
 * `cover` how much of the footprint any city building covers, and `off` flags a footprint the city's map puts mostly
 * elsewhere (cover under 70 %: drawn differently, or gone).
 *
 * Writes worldDir/buildings/match.json: { <osm id>: { parts: [{ id, share }], cover, off } }
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { readJson, writeJson, inside, boxOf, round } from './lib.mjs';

const [worldDir = 'data/world'] = process.argv.slice(2);
const kk = readJson(join(worldDir, 'buildings', 'kk-buildings.json'));

// the game's footprints, once each
const osm = new Map();
for (const f of readdirSync(join(worldDir, 'tiles'))) {
  for (const b of readJson(join(worldDir, 'tiles', f)).buildings) if (!osm.has(b.id)) osm.set(b.id, b);
}

// the city's buildings in 20 m bins
const BIN = 20;
const bins = new Map();
for (const b of kk) {
  b.box = boxOf(b.ring);
  for (let i = Math.floor(b.box.x0 / BIN); i <= Math.floor(b.box.x1 / BIN); i++) {
    for (let j = Math.floor(b.box.z0 / BIN); j <= Math.floor(b.box.z1 / BIN); j++) {
      const k = `${i},${j}`;
      if (!bins.has(k)) bins.set(k, []);
      bins.get(k).push(b);
    }
  }
}
const at = (x, z) => (bins.get(`${Math.floor(x / BIN)},${Math.floor(z / BIN)}`) ?? []).find((b) => x >= b.box.x0 && x <= b.box.x1 && z >= b.box.z0 && z <= b.box.z1 && inside(b.ring, x, z));

const STEP = 0.5;
const out = {};
let matched = 0;
let off = 0;
for (const [id, b] of osm) {
  const box = boxOf(b.pts);
  const counts = new Map();
  let total = 0;
  for (let x = box.x0 + STEP / 2; x < box.x1; x += STEP) {
    for (let z = box.z0 + STEP / 2; z < box.z1; z += STEP) {
      if (!inside(b.pts, x, z)) continue;
      total++;
      const k = at(x, z);
      if (k) counts.set(k.id, (counts.get(k.id) ?? 0) + 1);
    }
  }
  if (!total) continue;
  const parts = [...counts].map(([kid, c]) => ({ id: kid, share: round(c / total, 2) })).filter((p) => p.share >= 0.1).sort((a, c) => c.share - a.share);
  const cover = round([...counts.values()].reduce((s, c) => s + c, 0) / total, 2);
  out[id] = { parts, cover, off: cover < 0.7 };
  if (parts.length) matched++;
  if (cover < 0.7) off++;
}
writeJson(join(worldDir, 'buildings', 'match.json'), out);
console.log(`match: ${matched} of ${osm.size} footprints matched to the city's buildings (${off} with under 70 % covered: drawn differently or gone)`);
