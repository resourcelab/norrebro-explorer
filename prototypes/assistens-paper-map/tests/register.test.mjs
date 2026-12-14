// Copenhagen's street register in the game (tools/import-kk.mjs -> data/world/kk.json): the trees, benches, bins and
// parked cars stand where the city says they are, so a child walking the game learns the real street.
//   npm test   (packs the world first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REGION, SCALE, inPlayArea } from '../src/config.js';
import { SPECIES } from '../src/core/trees.js';
import { onRoad } from '../src/core/plan/street.js';
import { headlessGame } from './helpers.mjs';

const kk = JSON.parse(readFileSync(new URL('../../../data/world/kk.json', import.meta.url), 'utf8'));
const { game } = await headlessGame({ pins: REGION });
const inside = ([x, z]) => inPlayArea(REGION, x * SCALE, z * SCALE, 1);
/** Share of the register's points (metres) with a game thing of these kinds within `m` metres. */
function within(src, kinds, m) {
  const got = game.things.filter((t) => kinds.includes(t.kind));
  const pts = src.filter(inside);
  return pts.filter(([x, z]) => got.some((t) => Math.abs(t.x / SCALE - x) < m && Math.abs(t.z / SCALE - z) < m && Math.hypot(t.x / SCALE - x, t.z / SCALE - z) <= m)).length / pts.length;
}

test('the register\'s trees stand where they are (cemetery too), each a species the styles draw', () => {
  assert.ok(within(kk.trees, ['tree'], 5) > 0.85, 'nearly every registered tree has a tree within 5 m');
  const trees = game.things.filter((t) => t.kind === 'tree');
  assert.ok(trees.every((t) => SPECIES[t.species]), 'every tree is a known species');
  assert.ok(trees.filter((t) => t.named).length > 600, 'hundreds carry the register\'s own species');
  assert.ok(trees.filter((t) => t.area === 'cemetery').length > 1200, 'the cemetery\'s trees are its real ones');
});

test('benches, tables and bins from the register are there, near where they are registered', () => {
  // a bench that would close a sidewalk (the streets are drawn wider than life, so some sidewalks are narrow) is left
  // out (core/plan/walkway.js): about a third of the register's street benches
  assert.ok(within(kk.benches, ['bench', 'picnic-table'], 5) > 0.65, 'benches and tables');
  assert.ok(within(kk.bins, ['bin'], 5) > 0.75, 'bins');
});

test('cars are parked on the roads, along the register\'s parking stretches, about two spaces in five taken', () => {
  const cars = game.things.filter((t) => t.kind === 'car');
  const spaces = kk.parking.filter((p) => p.pts.some(inside)).reduce((s, p) => s + p.n, 0);
  assert.ok(cars.length > spaces * 0.3 && cars.length < spaces * 0.5, `${cars.length} cars for ${spaces} spaces (about two in five taken)`);
  const idx = game.map.store.index;
  assert.ok(cars.every((c) => onRoad(idx, c.x, c.z)), 'every car on a road');
  const lines = kk.parking.filter((p) => p.pts.some(inside));
  const nearLine = (c) => lines.some((p) => p.pts.some(([x, z]) => Math.hypot(x * SCALE - c.x, z * SCALE - c.z) < 4));
  assert.ok(cars.filter(nearLine).length / cars.length > 0.95, 'and beside a parking stretch');
});

const streets = JSON.parse(readFileSync(new URL('../../../data/world/kk-streets.json', import.meta.url), 'utf8'));

test('the street trees stand where the city has them: most exactly, beside the roads drawn at their surveyed width', () => {
  assert.ok(within(kk.trees, ['tree'], 0.5) > 0.5, 'over half the registered trees have a tree within half a metre');
  assert.ok(game.things.filter((t) => t.kind === 'tree' && t.fixed).length > 800, 'hundreds stand as registered');
});

test('the city\'s lamp posts, bollards and road signs stand where its register has them', () => {
  assert.ok(within(streets.lamps, ['street-lamp'], 1) > 0.7, 'lamp posts');
  assert.ok(within(streets.bollards, ['bollard'], 0.2) > 0.9, 'bollards, exactly');
  const signPosts = streets.signs.filter(([, , code]) => code && /^[A-E]/.test(code));
  assert.ok(within(signPosts, ['road-sign'], 1) > 0.6, 'road signs');
  for (const t of game.things.filter((x) => x.kind === 'road-sign')) {
    assert.ok(t.codes.length >= 1 && t.codes.length <= 2, `${t.id}: one or two signs on its post`);
    assert.ok(Number.isFinite(t.yaw), `${t.id} faces somewhere`);
  }
  for (const t of game.things.filter((x) => x.kind === 'street-lamp' || x.kind === 'road-sign')) {
    assert.equal(onRoad(game.map.store.index, t.x, t.z), false, `${t.id} is off the carriageway`);
  }
});

test('racks the city stands in a parking lane stand there, and no car is parked on them', () => {
  const lane = game.things.filter((t) => t.kind === 'bike-rack' && t.lane);
  assert.ok(lane.length > 100, `${lane.length} racks in parking lanes`);
  const cars = game.things.filter((t) => t.kind === 'car');
  for (const r of lane) {
    assert.ok(onRoad(game.map.store.index, r.x, r.z), `${r.id} is on the road`);
    assert.ok(!cars.some((c) => Math.hypot(c.x - r.x, c.z - r.z) < (c.solid + r.solid) * 0.9), `${r.id}: no car on it`);
  }
});

test('most roads are drawn at their surveyed width (Frederiksberg\'s, outside the city\'s register, at their guessed one)', () => {
  const roads = game.map.features('streets').filter((s) => s.fitted);
  assert.ok(roads.length > 250, `${roads.length} roads at their surveyed width`);
});

test('cars in painted bays stand square in them, on the road', async () => {
  const { paintedBays } = await import('../src/core/plan/parking.js');
  const bays = game.map.tiles().flatMap((t) => paintedBays(t.street));
  assert.ok(bays.length > 200, `${bays.length} painted bays found`);
  const inBay = game.things.filter((c) => c.kind === 'car' && bays.some((b) => Math.hypot(b.x - c.x, b.z - c.z) < 0.01));
  assert.ok(inBay.length > 50, `${inBay.length} cars in painted bays`);
  for (const c of inBay) {
    const b = bays.find((x) => Math.hypot(x.x - c.x, x.z - c.z) < 0.01);
    assert.ok(Math.abs(Math.sin(c.yaw - b.yaw)) < 0.01, `${c.id} lies along its bay`);
    assert.ok(c.wid < b.wid && c.len <= b.len, `${c.id} fits its bay`);
  }
});
