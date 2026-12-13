// Nobody gets boxed in at a playground: from every free spot round every piece of play equipment (and the swings and
// slides the map itself puts there), the walker can walk away: out past the playground, at least ESCAPE units off.
// Equipment, its neighbours, a building's corner and a sign together must never close a pocket round him.
//   npm test   (packs the world first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WALK } from '../src/config.js';
import { headlessGame, run } from './helpers.mjs';

const { game } = await headlessGame();
const STEP = 0.1; // units: the flood's grid
const ESCAPE = 9; // units from the piece: out of any playground
const RING = 16; // spots tried round each piece

/** The cells reachable from (x, z) on foot, within ESCAPE + 1 of (cx, cz): does any reach ESCAPE out? */
function escapes(x, z, cx, cz) {
  const key = (i, j) => i * 100000 + j;
  const [i0, j0] = [Math.round(x / STEP), Math.round(z / STEP)];
  const seen = new Set([key(i0, j0)]);
  const queue = [[i0, j0]];
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, b] = [i + di, j + dj];
      const k = key(a, b);
      if (seen.has(k)) continue;
      seen.add(k);
      const [px, pz] = [a * STEP, b * STEP];
      const d = Math.hypot(px - cx, pz - cz);
      if (d > ESCAPE + 1 || game.query.blocked(px, pz)) continue;
      if (d >= ESCAPE) return true;
      queue.push([a, b]);
    }
  }
  return false;
}

test('from all round every piece of play equipment, the walker can walk away', async () => {
  const kit = game.things.filter((t) => (t.kind === 'playground' || t.kind === 'sport-kit') && (t.solid || t.run));
  assert.ok(kit.length > 30, `${kit.length} pieces`);
  const trapped = [];
  for (const t of kit) {
    game.place(t.x + 3, t.z + 3); // bring its tiles (and their solid things) in
    await run(game, 0.05);
    const reach = (t.run ? Math.hypot(t.run.b[0] - t.run.a[0], t.run.b[1] - t.run.a[1]) / 2 + t.run.half : t.solid) + WALK.radius + 0.2;
    for (let n = 0; n < RING; n++) {
      const a = (n / RING) * Math.PI * 2;
      const [x, z] = [t.x + Math.cos(a) * reach, t.z + Math.sin(a) * reach];
      if (game.query.blocked(x, z)) continue;
      if (!escapes(x, z, t.x, t.z)) { trapped.push(`${t.equipment} at ${t.x.toFixed(1)},${t.z.toFixed(1)} (from ${x.toFixed(1)},${z.toFixed(1)})`); break; }
    }
  }
  assert.deepEqual(trapped, [], `boxed in beside: ${trapped.join('; ')}`);
});
