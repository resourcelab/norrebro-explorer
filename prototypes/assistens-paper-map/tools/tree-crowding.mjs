// Street and park trees round the start: how many stand in each 40 m square, and how many stand deep in another crown.
//   node tools/tree-crowding.mjs
import { headlessGame } from '../tests/helpers.mjs';
import { SPECIES } from '../src/core/trees.js';
import { SCALE } from '../src/config.js';
const { game } = await headlessGame();
const trees = game.things.filter((t) => t.kind === 'tree' && t.area === 'street');
const cells = new Map();
for (const t of trees) { const k = Math.floor(t.x / 8) + ',' + Math.floor(t.z / 8); cells.set(k, (cells.get(k) ?? 0) + 1); }
const counts = [...cells.values()].sort((a, b) => b - a);
const crownR = (t) => { const S = SPECIES[t.species] ?? SPECIES.linden; return (S.height * S.crown * t.size * SCALE) / 2; };
let overl = 0;
for (const t of trees) for (const o of trees) if (o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 0.6 * (crownR(o) + crownR(t))) { overl++; break; }
console.log('street/park trees', trees.length, 'cells', cells.size, 'top cells', counts.slice(0, 8).join(' '), 'median', counts[Math.floor(counts.length / 2)], 'trees deep in another crown', overl);
process.exit(0);
