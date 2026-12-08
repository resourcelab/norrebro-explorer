// Play places: where children play and learn (core/map/play-places.js), their markers, and the finds.
//   npm test   (packs the world first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGION } from '../src/config.js';
import { PLAY_KINDS } from '../src/data/play-places.js';
import { createFinds } from '../src/core/finds.js';
import { createPlayPlaces } from '../src/core/map/play-places.js';
import { inPolygon } from '../src/core/map/math.js';
import { headlessGame, run } from './helpers.mjs';

const { game } = await headlessGame({ pins: REGION });
const play = game.map.play;
const inRegion = (x, z) => x > REGION.x0 && x < REGION.x1 && z > REGION.z0 && z < REGION.z1;

test('the play area has its playgrounds, courts, sports hall, library and culture house', () => {
  const count = (kind) => play.filter((p) => p.kind === kind).length;
  assert.ok(count('playground') >= 15, `playgrounds: ${count('playground')}`);
  assert.ok(count('pitch') >= 10, `courts: ${count('pitch')}`);
  for (const name of ['Korsgadehallen', 'Blågårdens Bibliotek', 'Kulturhus Støberiet', 'Legepladsen Wesselsgade']) {
    assert.ok(play.some((p) => p.name[0] === name), name);
  }
  assert.equal(play.find((p) => p.name[0] === 'Korsgadehallen').kind, 'sports-hall');
});

test('every place is in the play area, of a known kind, named in both languages, with its marker inside it', () => {
  const ids = new Set();
  for (const p of play) {
    assert.ok(PLAY_KINDS[p.kind], p.kind);
    assert.ok(inRegion(p.x, p.z), p.name[0]);
    assert.equal(p.name.length, 2);
    assert.ok(p.name[0] && p.name[1]);
    assert.ok(!ids.has(p.id), `twice: ${p.id}`);
    ids.add(p.id);
    if (p.pts) assert.ok(inPolygon(p.pin[0], p.pin[1], p.pts), `marker outside ${p.name[0]}`);
    assert.ok(!game.map.store.index.buildingAt(p.pin[0], p.pin[1]) || p.kind === 'park', `marker on a roof: ${p.name[0]}`);
  }
  // an unnamed place is named after its street, which teaches the street too
  assert.ok(play.some((p) => / ved /.test(p.name[0]) && / on /.test(p.name[1])));
});

test('every play place has a marker, and every kind of place has its texts', () => {
  const pins = game.things.filter((t) => t.kind === 'play-pin');
  assert.equal(pins.length, play.length);
  assert.ok(pins.every((t) => !t.solid), 'markers never block the way');
  for (const [kind, k] of Object.entries(PLAY_KINDS)) {
    for (const key of ['name', 'about', 'tip']) assert.equal(k[key].length, 2, `${kind}.${key}`);
    assert.ok(k.icon && /^#[0-9a-f]{6}$/.test(k.color), kind);
  }
});

test('kinds the map has none of yet (a pool, a sledding hill) come in from the hand-kept list', () => {
  const overview = { play: [] };
  const index = { nearestStreet: () => ({ street: { name: 'Nørre Allé' } }), buildingAt: () => null, inWater: () => false };
  const extra = [{ id: 'hill', kind: 'sledding', name: null, lonLat: [12.556, 55.690] }, { id: 'pool', kind: 'swimming', name: 'Badet', lonLat: [12.557, 55.689] }];
  const places = createPlayPlaces(overview, index, () => true, extra);
  assert.deepEqual(places.list.map((p) => p.kind), ['sledding', 'swimming']);
  assert.deepEqual(places.list[0].name, ['Kælkebakke ved Nørre Allé', 'Sledding hill on Nørre Allé']);
  const pool = places.list[1];
  assert.equal(places.at(pool.x + 1, pool.z), pool);
  assert.equal(places.at(pool.x + 50, pool.z), null);
});

test('walking into a playground finds it; finds are kept once', async () => {
  const p = play.find((q) => q.kind === 'playground' && q.pts && !game.query.blocked(q.pin[0], q.pin[1]));
  assert.ok(await game.goTo(p.pin[0], p.pin[1]));
  await run(game, 0.3);
  // you are in it, or in a smaller place inside it (a ball court in the playground): the smallest is where you are
  const at = game.state.playPlace;
  assert.ok(at, 'found nothing');
  const contains = (q) => (q.pts ? inPolygon(game.state.hero.x, game.state.hero.z, q.pts) : Math.hypot(q.x - game.state.hero.x, q.z - game.state.hero.z) < q.range);
  assert.ok(at.id === p.id || contains(at), at.name[0]);
  const finds = createFinds(['old', 7]);
  assert.equal(finds.add(p.id), true);
  assert.equal(finds.add(p.id), false);
  assert.equal(finds.count(play), 1);
  assert.deepEqual(finds.ids, ['old', p.id]);
  game.reset();
  await run(game, 0.3);
});

/** A spot by this kit where the walker may stand, within reach of it. */
function besideKit(t) {
  for (let r = 0.9; r < 1.6; r += 0.1) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x = t.x + Math.cos(a) * r;
    const z = t.z + Math.sin(a) * r;
    if (!game.query.blocked(x, z)) return [x, z];
  }
  return null;
}

for (const [kind, equipment] of [['swing', 'swings'], ['slide', 'slide']]) {
  test(`by a ${kind} he is offered it, has a go (off the ground), and steps off where he may stand`, async () => {
    const kits = game.things.filter((t) => t.kind === 'playground' && t.equipment === equipment);
    assert.ok(kits.length > 0, `no ${equipment} in the play area`);
    let tried = 0;
    for (const kit of kits) {
      const spot = besideKit(kit);
      if (!spot || !(await game.goTo(...spot))) continue;
      await run(game, 0.3);
      if (game.state.canPlay?.kind !== kind) continue; // another kit is nearer here
      tried++;
      assert.equal(game.play(), true);
      assert.equal(game.state.activity.kind, kind);
      let high = 0;
      for (let i = 0; i < 60 * 10 && game.state.activity; i++) { game.step(1 / 60); high = Math.max(high, game.state.hero.y); }
      assert.equal(game.state.activity, null, 'it ends by itself');
      assert.ok(high > 0.1, `off the ground: ${high.toFixed(2)}`);
      assert.equal(game.state.hero.y, 0);
      assert.ok(!game.query.blocked(game.state.hero.x, game.state.hero.z), 'he steps off where he may stand');
      break;
    }
    assert.ok(tried, `no ${equipment} he could stand by`);
    game.reset();
    await run(game, 0.3);
  });
}

test('without kit near, play() does nothing; only the ways of getting about that exist can be chosen', async () => {
  game.reset();
  await run(game, 0.3);
  assert.equal(game.play(), false);
  assert.equal(game.setMode('scooter'), false, 'no scooter yet');
  assert.equal(game.setMode('walk'), true);
});
