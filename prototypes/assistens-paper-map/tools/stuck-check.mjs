// How often does the walker get stuck on a tree, a bench, a parked car...? For things round the start, walk at each
// one from 8 directions (head on and a little off centre) for 1.6 s and count the walks that don't get past it.
// Walks whose straight line crosses the map's walls or another solid thing are left out: only the thing itself counts.
//   node tools/stuck-check.mjs          on foot
//   node tools/stuck-check.mjs bike     on a bike (or christiania), set off facing the thing
import { headlessGame } from '../tests/helpers.mjs';
import { createMover } from '../src/core/movement.js';
import { WALK, MOVE_MODES } from '../src/config.js';

const { game } = await headlessGame();
const C = game.colliders;
const mode = process.argv[2] ?? 'walk';
const M = MOVE_MODES[mode] ?? WALK;
C.setRadius(M.radius);
const KINDS = ['tree', 'bench', 'car', 'bin', 'lamp', 'bike-rack', 'bus-stop', 'traffic-light', 'corner-sign'];
const per = {};
for (const kind of KINDS) {
  const things = game.things.filter((t) => t.kind === kind).slice(0, 160);
  let walks = 0;
  let stuck = 0;
  let slow = 0;
  for (const t of things) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI + 0.13;
      const d = [Math.cos(a), Math.sin(a)];
      const p = [-d[1], d[0]];
      for (const o of [0, 0.07, -0.16]) {
        const sx = t.x - d[0] * 1.4 + p[0] * o;
        const sz = t.z - d[1] * 1.4 + p[1] * o;
        // the line must be clear of everything but this thing
        let clear = true;
        for (let s = 0; s <= 28 && clear; s++) {
          const x = sx + d[0] * s * 0.1;
          const z = sz + d[1] * s * 0.1;
          if (C.mapBlocks(x, z)) clear = false;
          const hit = C.solidAt(x, z);
          if (hit && hit !== t) clear = false;
        }
        if (!clear) continue;
        const m = createMover(M, [sx, sz]);
        m.place(sx, sz, Math.atan2(d[0], d[1]));
        for (let i = 0; i < 96; i++) m.step(1 / 60, { x: d[0], z: d[1] }, C.blocked, C);
        const prog = (m.state.x - sx) * d[0] + (m.state.z - sz) * d[1];
        walks++;
        if (prog < 2.2) stuck++;
        else if (prog < 3.0) slow++;
      }
    }
  }
  per[kind] = { things: things.length, walks, stuck: +(stuck / (walks || 1) * 100).toFixed(1) + '%', slowed: +(slow / (walks || 1) * 100).toFixed(1) + '%' };
}
console.table(per);
process.exit(0);
