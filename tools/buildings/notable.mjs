#!/usr/bin/env node
/**
 * Building pipeline, step 4: the worklist of notable buildings, the ones that get their own detailed shape: listed
 * (fredet), rated SAVE 1 to 3, or one of the game's landmarks. Says which already have a shape in the game
 * (prototypes/assistens-paper-map/src/data/building-shapes.js) and which have been checked against the city's data.
 *
 *   node tools/buildings/notable.mjs [worldDir=data/world]
 *
 * Writes worldDir/buildings/notable.json: [{ osm, address, year, tier, save, eaves, ridge, shape, checked }], listed
 * first, then by SAVE value; and prints how many are done.
 */
import { join } from 'node:path';
import { readdirSync } from 'node:fs';
import { readJson, writeJson, projection, inside } from './lib.mjs';

const [worldDir = 'data/world'] = process.argv.slice(2);
const records = readJson(join(worldDir, 'buildings', 'records.json'));
const { toMetres } = projection(worldDir);
const osm = new Map();
for (const f of readdirSync(join(worldDir, 'tiles'))) {
  for (const b of readJson(join(worldDir, 'tiles', f)).buildings) if (!osm.has(b.id)) osm.set(b.id, b);
}

// the shapes the game has, by where they stand (their `at`), read from the data file without importing the game
const shapesFile = 'prototypes/assistens-paper-map/src/data/building-shapes.js';
const { BUILDING_SHAPES } = await import(join(process.cwd(), shapesFile));
const shapeAt = Object.entries(BUILDING_SHAPES).map(([id, s]) => ({ id, at: toMetres(s.at), checked: Boolean(s.source) }));

const list = [];
for (const [id, r] of Object.entries(records)) {
  const ring = osm.get(id)?.pts;
  const shape = ring ? shapeAt.find((s) => inside(ring, ...s.at)) : null;
  if (r.tier === 'ordinary' && !shape) continue;
  list.push({ osm: id, address: r.address, year: r.year, tier: r.tier, save: r.save, eaves: r.eaves, ridge: r.ridge, shape: shape?.id ?? null, checked: shape?.checked ?? false });
}
const rank = { listed: 0, save: 1, ordinary: 2 };
list.sort((a, b) => rank[a.tier] - rank[b.tier] || (a.save ?? 9) - (b.save ?? 9) || String(a.address).localeCompare(String(b.address)));
writeJson(join(worldDir, 'buildings', 'notable.json'), list);
console.log(`notable: ${list.length} buildings (${list.filter((b) => b.tier === 'listed').length} listed, ${list.filter((b) => b.tier === 'save').length} SAVE 1 to 3); ${list.filter((b) => b.shape).length} have a shape, ${list.filter((b) => b.checked).length} checked against the city's data and photos`);
