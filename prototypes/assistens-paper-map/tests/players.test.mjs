// Players: your pose as a snapshot, others' poses in game.state.others (core/players.js), the seam a shared game uses.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOthers, snapshotOf, STALE } from '../src/core/players.js';
import { headlessGame, run } from './helpers.mjs';

const { game } = await headlessGame();

test('a snapshot is your pose, small and plain (JSON round-trips it)', async () => {
  await run(game, 0.2);
  const s = game.snapshot('Ida');
  assert.deepEqual(JSON.parse(JSON.stringify(s)), s);
  for (const k of ['x', 'z', 'y', 'heading', 'speed']) assert.equal(typeof s[k], 'number', k);
  assert.equal(s.mode, 'walk');
  assert.equal(s.activity, null);
  assert.equal(s.name, 'Ida');
  assert.ok(JSON.stringify(s).length < 200, 'small enough to send many times a second');
});

test('another player appears in game.state.others, and goes when not heard from', async () => {
  const me = game.snapshot();
  assert.equal(game.applyOther('classmate-1', { ...me, x: me.x + 2, character: 'girl', name: 'Noor' }), true);
  await run(game, 0.1);
  assert.equal(game.state.others.length, 1);
  assert.equal(game.state.others[0].id, 'classmate-1');
  assert.equal(game.state.others[0].name, 'Noor');
  await run(game, STALE + 0.5);
  assert.equal(game.state.others.length, 0, 'dropped once stale');
});

test('what arrives from outside is checked: junk is refused, long strings are cut', () => {
  const others = createOthers();
  assert.equal(others.apply('a', null, 0), false);
  assert.equal(others.apply('a', { x: 'far', z: 0, y: 0, heading: 0, speed: 0 }, 0), false);
  assert.equal(others.apply('a', { x: NaN, z: 0, y: 0, heading: 0, speed: 0 }, 0), false);
  assert.equal(others.apply(7, { x: 0, z: 0, y: 0, heading: 0, speed: 0 }, 0), false);
  assert.equal(others.apply('b', { x: 1, z: 2, y: 0, heading: 0, speed: 0, name: 'x'.repeat(200), extra: { evil: true } }, 0), true);
  const [b] = others.list(1);
  assert.equal(b.name.length, 24);
  assert.equal(b.extra, undefined);
  others.remove('b');
  assert.equal(others.list(1).length, 0);
  assert.equal(snapshotOf({ hero: { x: 1.234567, z: 2, heading: 0, speed: 0 }, activity: { kind: 'swing' } }).activity, 'swing');
});
