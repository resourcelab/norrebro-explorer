// Go there: from anywhere in the walkable area a route along the streets leads to any spot in it, no much longer than
// it need be; it is trimmed as the walker follows it, found anew if he wanders off, and says when he is there.
//   npm test   (packs the world first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRouteGraph } from '../src/core/map/route-graph.js';
import { createGuide } from '../src/core/route.js';
import { rng } from '../src/core/random.js';
import { headlessGame, run } from './helpers.mjs';

const { game } = await headlessGame();
const graph = buildRouteGraph(game.map, { inRegion: game.query.inRegion });
const R = game.map.region;
const spots = (n, seed) => {
  const r = rng(seed);
  const out = [];
  while (out.length < n) {
    const [x, z] = [R.x0 + r() * (R.x1 - R.x0), R.z0 + r() * (R.z1 - R.z0)];
    if (game.query.inRegion(x, z)) out.push([x, z]);
  }
  return out;
};
const lengthOf = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

test('the street network is one piece, bar scraps at the edge', () => {
  const [main, ...rest] = graph.pieces();
  assert.ok(main > 900, `main piece ${main} nodes`);
  for (const n of rest) assert.ok(n < 25, `a cut-off piece of ${n} nodes`); // (the bigger map's edge cuts off a few short closes)
});

test('from any spot to any spot there is a route, ending near the spot, not much longer than it need be', () => {
  const from = spots(20, 7);
  const to = spots(20, 11);
  const detours = [];
  for (const a of from) {
    for (const b of to) {
      const r = graph.route(a, b);
      assert.ok(r, `no route from ${a} to ${b}`);
      assert.ok(Math.hypot(r.pts[0][0] - a[0], r.pts[0][1] - a[1]) <= 0.3, 'starts at the walker');
      assert.ok(Math.abs(lengthOf(r.pts) - r.length) < 1e-6);
      assert.ok(Math.hypot(r.to[0] - b[0], r.to[1] - b[1]) < 30, 'ends on the way nearest the spot');
      const crow = Math.hypot(r.to[0] - a[0], r.to[1] - a[1]);
      if (crow > 25) detours.push(r.length / crow);
    }
  }
  detours.sort((x, y) => x - y);
  assert.ok(detours[detours.length >> 1] < 1.6, `median detour ${detours[detours.length >> 1]}`);
  assert.ok(detours.at(-1) < 4, `worst detour ${detours.at(-1)}`);
});

test('the route stays on the streets: every bend is on a street or a site path', () => {
  const ways = [...game.map.overview.streets.map((s) => s.pts), ...game.map.sites.flatMap((s) => s.ground.paths.map((p) => p.pts))];
  const onWay = ([x, z]) => ways.some((pts) => pts.some((a, i) => {
    const b = pts[i + 1];
    if (!b) return false;
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z) < 4.5; // a path's gate joins a street up to 4 units off
  }));
  for (const [a, b] of [[spots(1, 3)[0], spots(1, 5)[0]], [spots(1, 9)[0], spots(1, 13)[0]]]) {
    const r = graph.route(a, b);
    for (const p of r.pts.slice(1)) assert.ok(onWay(p), `bend ${p} is off the ways`);
  }
});

test('following the route trims it, wandering off finds a new one, and getting there says so', async () => {
  const guide = createGuide(game);
  const h = game.state.hero;
  const target = [h.x + 40, h.z + 25];
  const r = guide.to(...target, { name: 'test' });
  assert.ok(r && game.state.route === r && r.left > 20);
  const first = r.left;
  // walk him along it by hand, a few points on
  const along = r.pts[Math.min(3, r.pts.length - 1)];
  assert.ok(game.place(along[0], along[1]) || true);
  await run(game, 0.5);
  assert.ok(game.state.route.left < first, 'the walked part is trimmed');
  // far off it for a while: a new route from where he is
  const v = game.state.route.version;
  const away = spots(40, 21).find(([x, z]) => game.place(x, z) && graph.route([x, z], target) && Math.hypot(x - along[0], z - along[1]) > 30);
  assert.ok(away, 'somewhere to wander off to');
  await run(game, 2.2);
  assert.ok(game.state.route.version > v, 'a new route after wandering off');
  // there
  const end = game.state.route.to;
  game.place(end[0], end[1]);
  await run(game, 0.3);
  assert.ok(game.state.route?.arrived, "says you're there");
  await run(game, 3.5);
  assert.equal(game.state.route, null, 'and then the route goes');
});
