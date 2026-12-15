// The building pipeline's output (tools/buildings, docs/building-data.md) holds together, and a building shape marked
// as checked against it (src/data/building-shapes.js `source`) keeps to its measured heights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUILDING_SHAPES } from '../src/data/building-shapes.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../../../data/world/buildings/${name}`, import.meta.url), 'utf8'));
const records = read('records.json');
const notable = read('notable.json');

test('every footprint the city has gets a record with heights that make sense', () => {
  const list = Object.values(records);
  assert.ok(list.length > 1500, `${list.length} records`);
  for (const r of list) {
    assert.ok(r.eaves >= 1.5 && r.eaves < 80, `eaves ${r.eaves} at ${r.address}`); // (the tower blocks north of the park reach 67 m)
    assert.ok(r.ridge >= r.eaves - 0.05, `ridge ${r.ridge} under eaves ${r.eaves} at ${r.address}`);
    assert.ok(['flat', 'pitched', 'mansard'].includes(r.roof));
    assert.ok(['listed', 'save', 'ordinary'].includes(r.tier));
  }
});

test('the notable buildings are listed, listed buildings first', () => {
  assert.ok(notable.length > 100);
  const firstOrdinary = notable.findIndex((b) => b.tier !== 'listed');
  assert.ok(notable.slice(firstOrdinary).every((b) => b.tier !== 'listed'));
});

test('a shape checked against the city\'s data stands at its measured heights', () => {
  const checked = Object.entries(BUILDING_SHAPES).filter(([, s]) => s.source);
  assert.ok(checked.length >= 1, 'at least the sample building');
  for (const [id, s] of checked) {
    const entry = notable.find((b) => b.shape === id);
    assert.ok(entry, `${id} is on the worklist`);
    const r = records[entry.osm];
    const walls = s.volumes.filter((v) => v.type === 'hall').map((v) => (v.from ?? 0) + v.wall);
    assert.ok(Math.abs(Math.min(...walls) - r.eaves) < 0.6, `${id}: lowest gutter ${Math.min(...walls)} m, measured ${r.eaves} m`);
    assert.ok(Math.abs(Math.max(...walls) - r.top) < 0.6, `${id}: highest wall ${Math.max(...walls)} m, measured roof edge ${r.top} m`);
  }
});
