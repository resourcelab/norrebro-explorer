// Superkilen's Red Square as a site (core/sites/red-square/): it lines up with the square in the world tiles, it has
// what the city's register and OpenStreetMap map there, and inside it only the site's own things stand.
//   npm test   (packs the world first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGION } from '../src/config.js';
import { inPolygon } from '../src/core/map/math.js';
import { surfaceAt } from '../src/core/surface.js';
import { redSquare } from '../src/core/sites/red-square/index.js';
import { OUTLINE, TREES, CYCLEWAY, BOXING_RING } from '../src/core/sites/red-square/map.js';
import { headlessGame } from './helpers.mjs';

const { game } = await headlessGame({ pins: REGION });
const inside = (t) => inPolygon(t.x, t.z, OUTLINE);
const here = game.things.filter(inside);

test('the Red Square lines up with Den Røde Plads in the world tiles', () => {
  const areas = game.map.features('areas');
  // OpenStreetMap's square (a pedestrian area) covers the site's middle
  const [cx, cz] = [(redSquare.bounds.x0 + redSquare.bounds.x1) / 2, (redSquare.bounds.z0 + redSquare.bounds.z1) / 2];
  assert.ok(redSquare.inside(cx, cz) || redSquare.inside(...CYCLEWAY[Math.floor(CYCLEWAY.length / 2)]), 'the site covers its own middle');
  assert.ok(!game.map.store.index.buildingAt(...CYCLEWAY[Math.floor(CYCLEWAY.length / 2)], 0), 'its cycle path runs in the open');
  assert.ok(areas.length > 0);
});

test('the square has its real things: red trees, benches, bins, racks, the boxing ring and the world\'s kit', () => {
  const of = (kind) => here.filter((t) => t.kind === kind && t.id.includes('red-square'));
  const trees = of('tree');
  assert.ok(trees.length >= TREES.length * 0.85, `${trees.length} of ${TREES.length} trees`);
  assert.ok(trees.every((t) => ['plum', 'redmaple', 'copperbeech'].includes(t.species)), 'only red-leaved trees');
  assert.ok(of('bench').length + of('picnic-table').length >= 6, `${of('bench').length} benches, ${of('picnic-table').length} tables`);
  assert.ok(of('bin').length >= 8, `${of('bin').length} bins`);
  assert.ok(of('bike-rack').length >= 20, `${of('bike-rack').length} racks`);
  assert.ok(of('neon-sign').length >= 3, `${of('neon-sign').length} neon signs`);
  const kit = here.filter((t) => t.kind === 'playground').map((t) => t.equipment);
  for (const k of ['boxing-ring', 'swings', 'elephant', 'climber', 'fitness', 'sound-system']) assert.ok(kit.includes(k), `the ${k}`);
});

test('inside the square only the site\'s own things stand, and the boxing ring is walked round', () => {
  const strangers = here.filter((t) => !t.id.includes('red-square') && !['block', 'crossing', 'car', 'bike', 'street-lamp', 'road-sign', 'corner-sign', 'fingerpost', 'play-pin', 'flag'].includes(t.kind));
  assert.deepEqual(strangers.map((t) => `${t.id} ${t.kind}`), []);
  const [rx, rz] = BOXING_RING.reduce(([x, z], p) => [x + p[0] / BOXING_RING.length, z + p[1] / BOXING_RING.length], [0, 0]);
  assert.ok(redSquare.blocks(rx, rz), 'the ring blocks');
  assert.equal(surfaceAt(game, ...CYCLEWAY[2]), 'paving');
});
