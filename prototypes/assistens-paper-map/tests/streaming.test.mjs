// The world streams: the game starts with the tiles round the walker only, loads more as he goes and drops what he
// left behind, and the styles' look-ups for printing the ground a piece at a time (game.map.covered) stay true.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headlessGame, run } from './helpers.mjs';
import { TILES } from '../src/config.js';

const { game, input } = await headlessGame(); // no pins: as the papercraft style now plays
const store = game.map.store;
const startTiles = store.tiles.size;

test('starts with only the tiles round the walker', () => {
  const all = store.manifest.tiles.length;
  assert.ok(startTiles > 0);
  // the load radius round the start covers well under half the play area: start-up does not grow with the map
  assert.ok(startTiles < all * 0.4, `${startTiles} of ${all} tiles loaded at the start`);
  const h = game.state.hero;
  const want = store.keysWithin(h.x, h.z, TILES.load).filter((k) => store.available(k));
  for (const k of want) assert.ok(store.has(k), `tile ${k} round the start is loaded`);
});

test('covered: true where every tile under a rectangle is loaded (or has none), false where one is missing', () => {
  const h = game.state.hero;
  assert.equal(game.map.covered({ x0: h.x - 5, z0: h.z - 5, x1: h.x + 5, z1: h.z + 5 }), true);
  const missing = store.manifest.tiles.map((t) => t.key ?? t).find((k) => !store.has(k));
  if (missing) assert.equal(game.map.covered(store.rectOf(missing)), false);
  const b = game.map.bounds;
  assert.equal(game.map.covered({ x0: b.x1 + 50, z0: b.z1 + 50, x1: b.x1 + 60, z1: b.z1 + 60 }), true, 'no tiles there at all');
});

test('loads ahead and drops behind as he goes', async () => {
  input.set(1, 0, true); // a few steps east, then a jump across the map (as the route or an address does)
  await run(game, 3);
  input.set(0, 0);
  const from = { ...game.state.hero };
  // the far corner of the play area from the start: the first spot there he can stand on
  const r = game.map.region;
  const tx = from.x > (r.x0 + r.x1) / 2 ? r.x0 + 30 : r.x1 - 30;
  const tz = from.z > (r.z0 + r.z1) / 2 ? r.z0 + 30 : r.z1 - 30;
  let moved = false;
  for (let i = 0; i < 60 && !moved; i++) moved = await game.goTo(tx + (i % 8) * 2, tz + Math.floor(i / 8) * 2);
  assert.ok(moved, 'found a spot over there');
  await run(game, 2);
  const h = game.state.hero;
  assert.ok(Math.hypot(h.x - from.x, h.z - from.z) > 150, 'he went a long way');
  const want = store.keysWithin(h.x, h.z, TILES.load * 0.8).filter((k) => store.available(k));
  for (const k of want) assert.ok(store.has(k), `tile ${k} near where he is now is loaded`);
  assert.ok(store.tiles.size < store.manifest.tiles.length * 0.5, `${store.tiles.size} tiles held`);
  for (const k of store.tiles.keys()) {
    const r = store.rectOf(k);
    const d = Math.hypot(Math.max(r.x0 - h.x, 0, h.x - r.x1), Math.max(r.z0 - h.z, 0, h.z - r.z1));
    assert.ok(d <= TILES.keep + 1, `tile ${k} ${d.toFixed(0)} units away was dropped`);
  }
});
