// Bikes to ride (core/rides.js): parked about the pavements, got on with E (game.play()), ridden, left where he gets off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { headlessGame, run } from './helpers.mjs';
import { MOVE_MODES } from '../src/config.js';
import { RIDES } from '../src/core/rides.js';
import { BIKES } from '../src/assets/bikes.js';

const { game, input } = await headlessGame();

test('bikes and Christianias stand about the pavements, off the roads and clear of walls', () => {
  const bikes = game.things.filter((t) => t.kind === 'bike');
  assert.ok(bikes.length >= 15, `${bikes.length} bikes round the start`);
  assert.ok(bikes.some((b) => b.bike === 'christiania'), 'a Christiania among them');
  for (const b of bikes) {
    assert.equal(game.query.onRoad(b.x, b.z), false, `${b.id} is not on a road`);
    assert.equal(game.colliders.mapBlocks(b.x, b.z), false, `${b.id} is not in a wall`);
    assert.ok(Number.isFinite(b.heading));
  }
});

/** The way from where he stands with the longest clear run (of 8), as an intent { x, z }. */
function openWay() {
  const h = game.state.hero;
  let best = null;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 2 * Math.PI;
    let run = 0;
    while (run < 8 && !game.colliders.blocked(h.x + Math.sin(a) * (run + 0.2), h.z + Math.cos(a) * (run + 0.2))) run += 0.2;
    if (!best || run > best.run) best = { run, x: Math.sin(a), z: Math.cos(a) };
  }
  return best;
}

/** Walk up to the nearest bike he can stand by, and wait for the offer. */
async function walkUpTo(kind) {
  const h = game.state.hero;
  const bikes = game.things.filter((t) => t.kind === 'bike' && t.bike === kind).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
  for (const b of bikes) {
    for (const [dx, dz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) {
      if (await game.goTo(b.x + dx, b.z + dz)) { await run(game, 0.3); return b; }
    }
  }
  return null;
}

test('by a bike he is offered it; E gets him on, and he rides by its numbers', async () => {
  const bike = await walkUpTo('bike');
  assert.ok(bike, 'a bike he can walk up to');
  assert.equal(game.state.canPlay?.kind, 'bike');
  assert.equal(game.play(), true);
  assert.deepEqual(game.state.riding?.bike, 'bike');
  assert.equal(game.state.hero.mode, 'bike');
  assert.equal(game.things.includes(bike), false, 'the parked bike went with him');
  assert.equal(game.state.canPlay?.kind, 'get-off');
  // pedal off the most open way: he turns the bike to it and gets up past walking pace
  const h = game.state.hero;
  const way = openWay();
  input.set(way.x, way.z);
  let top = 0;
  for (let i = 0; i < 150; i++) { game.step(1 / 60); top = Math.max(top, h.speed); }
  input.clear();
  assert.ok(top > game.settings.walk.speed, `rides faster than he walks (${top.toFixed(2)})`);
  assert.ok(top <= MOVE_MODES.bike.speed + 1e-9);
});

test('E again: he gets off beside it, and the bike stays parked where he stopped', async () => {
  await run(game, 1); // coast to a stop
  const h = game.state.hero;
  const [x, z] = [h.x, h.z];
  assert.equal(game.play(), true);
  assert.equal(game.state.riding, null);
  assert.equal(h.mode, 'walk');
  const left = game.things.find((t) => t.kind === 'bike' && t.id.startsWith('bike-left-'));
  assert.ok(left, 'a bike left behind');
  assert.ok(Math.hypot(left.x - x, left.z - z) < 1e-9);
  assert.equal(game.colliders.blocked(h.x, h.z), false, 'he stands where he may');
  assert.ok(game.colliders.radius === game.settings.walk.radius);
});

test('a Christiania rides slower than a bike', async () => {
  const c = await walkUpTo('christiania');
  assert.ok(c, 'a Christiania he can walk up to');
  assert.equal(game.state.canPlay?.kind, 'christiania');
  game.play();
  assert.equal(game.state.hero.mode, 'christiania');
  const h = game.state.hero;
  const way = openWay();
  input.set(way.x, way.z);
  let top = 0;
  for (let i = 0; i < 240; i++) { game.step(1 / 60); top = Math.max(top, h.speed); }
  input.clear();
  assert.ok(top <= MOVE_MODES.christiania.speed + 1e-9 && top < MOVE_MODES.bike.speed);
  game.reset();
  assert.equal(game.state.riding, null, 'back to the start on foot');
  assert.equal(game.state.hero.mode, 'walk');
});

test('long johns, short johns and e-bikes are parked too, and each rides by its own numbers', async () => {
  const kinds = new Set(game.things.filter((t) => t.kind === 'bike').map((b) => b.bike));
  assert.ok(['longjohn', 'shortjohn', 'ebike'].filter((k) => kinds.has(k)).length >= 2, `new bikes round the start: ${[...kinds]}`);
  for (const k of Object.keys(RIDES)) assert.ok(MOVE_MODES[k] && BIKES[k], `${k}: numbers to ride by and a model`);
  const tops = {};
  for (const k of ['ebike', 'longjohn']) {
    game.reset();
    const b = await walkUpTo(k);
    assert.ok(b, `a ${k} he can walk up to`);
    assert.equal(game.state.canPlay?.kind, k);
    game.play();
    assert.equal(game.state.hero.mode, k);
    const h = game.state.hero;
    const way = openWay();
    input.set(way.x, way.z);
    let top = 0;
    for (let i = 0; i < 240; i++) { game.step(1 / 60); top = Math.max(top, h.speed); }
    input.clear();
    assert.ok(top <= MOVE_MODES[k].speed + 1e-9);
    tops[k] = top;
  }
  assert.ok(tops.ebike > MOVE_MODES.bike.speed, `the e-bike goes faster than a town bike can (${tops.ebike.toFixed(2)})`);
  game.reset();
});

test('Space jumps on foot and hops a town bike, and he lands where he can stand; a cargo bike stays down', async () => {
  game.reset();
  const h = game.state.hero;
  assert.equal(game.jump(), true, 'jumps on foot');
  assert.equal(game.jump(), false, 'not again in the air');
  let top = 0;
  for (let i = 0; i < 20; i++) { game.step(1 / 60); top = Math.max(top, h.y); }
  assert.ok(Math.abs(top - game.settings.walk.jump.height) < 0.03, `up about the jump's height (${top.toFixed(3)})`);
  await run(game, 0.6);
  assert.equal(h.y, 0, 'back on the ground');
  assert.equal(h.air, 0);
  // on a town bike: a hop, riding on
  const b = await walkUpTo('bike');
  assert.ok(b);
  game.play();
  const way = openWay();
  input.set(way.x, way.z);
  await run(game, 1);
  assert.equal(game.jump(), true, 'a bunny hop');
  let up = 0;
  for (let i = 0; i < 30; i++) { game.step(1 / 60); up = Math.max(up, h.y); }
  assert.ok(up > 0.1 && h.speed > 1, 'off the ground and still going');
  await run(game, 0.5);
  input.clear();
  assert.equal(h.y, 0);
  assert.equal(game.colliders.blocked(h.x, h.z), false);
  // a cargo bike: too heavy to hop
  game.reset();
  let cargo = null;
  for (const k of ['longjohn', 'shortjohn', 'christiania']) if (!cargo && await walkUpTo(k)) cargo = k;
  assert.ok(cargo, 'a cargo bike he can walk up to');
  game.play();
  assert.equal(game.jump(), false);
  game.reset();
});

test("a bike model's named parts never share a name with its info (the parts would be hidden behind it)", () => {
  const names = (parts, out = []) => { for (const p of parts) { if (p.name) out.push(p.name); if (p.group) names(p.group, out); } return out; };
  for (const [k, spec] of Object.entries(BIKES)) {
    const n = names(spec.parts);
    for (const need of ['steer', 'crank']) assert.ok(n.includes(need), `${k} has a ${need}`);
    for (const key of Object.keys(spec.info)) assert.ok(!n.includes(key), `${k}: a part named ${key} clashes with info.${key}`);
  }
});
