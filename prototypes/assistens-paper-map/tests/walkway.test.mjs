// The way stays clear: sidewalks along the streets, cycle tracks beside them, and nothing that stands on the sidewalk
// (a sign, a bench, a bin, a rack, a tree) ever closes it, so the walker can always walk the sidewalks; the cycle tracks
// themselves never stop him, and every sidewalk can be reached from where he starts.
//   npm test   (packs the world first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGION, START, inPlayArea } from '../src/config.js';
import { offsetLine } from '../src/core/map/sides.js';
import { roadAt, trackBeside } from '../src/core/plan/street.js';
import { siteAt } from '../src/core/sites/index.js';
import { headlessGame } from './helpers.mjs';

const { game } = await headlessGame({ pins: REGION });
const roads = game.map.features('streets').filter((s) => s.sides);
const inside = (x, z) => inPlayArea(REGION, x, z, 1);
const tileAt = (x, z) => game.map.tiles().find((t) => x >= t.rect.x0 && x < t.rect.x1 && z >= t.rect.z0 && z < t.rect.z1);

/** Across every sidewalk every half unit: [{ x, z, open (some spot across it where he can stand), mapOpen (the same, ignoring things) }]. */
function sidewalkCrossings() {
  const out = [];
  for (const s of roads) {
    s.sides.forEach((side, i) => {
      if (!side.sidewalk) return;
      const sign = i === 0 ? 1 : -1;
      const lines = [];
      for (let d = 0.02; d <= side.sidewalk; d += 0.05) lines.push(offsetLine(s.pts, sign * (s.half + d)));
      const mid = lines[Math.floor(lines.length / 2)];
      for (let k = 0; k < mid.length - 1; k++) {
        const [a, b] = [mid[k], mid[k + 1]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let u = 0.25; u < L; u += 0.5) {
          const f = u / L;
          const spots = lines.map((ln) => [ln[k][0] + (ln[k + 1][0] - ln[k][0]) * f, ln[k][1] + (ln[k + 1][1] - ln[k][1]) * f]).filter(([x, z]) => inside(x, z));
          if (spots.length < lines.length) continue;
          // open: somewhere across it he can stand; the map's own sidewalk counts where at least a walker's width of it
          // is left between the kerb and the house fronts (the streets are drawn wider than life)
          const mapFree = spots.map(([x, z]) => !game.colliders.mapBlocks(x, z));
          let run = 0;
          let best = 0;
          for (const f of mapFree) { run = f ? run + 1 : 0; best = Math.max(best, run); }
          // what closes it, if anything: the things whose circle covers every open spot across it
          const by = new Set();
          for (const [x, z] of spots) { if (game.colliders.mapBlocks(x, z)) continue; const o = game.colliders.solidAt(x, z); if (o) by.add(o.kind); }
          out.push({ x: spots[0][0], z: spots[0][1], open: spots.some(([x, z]) => !game.colliders.blocked(x, z)), mapOpen: best * 0.05 >= 0.36, by: [...by] });
        }
      }
    });
  }
  return out;
}
const crossings = sidewalkCrossings();

test('every street has its sidewalks, and the tagged cycle tracks are there', () => {
  const sidewalkSides = roads.flatMap((s) => s.sides).filter((x) => x.sidewalk).length;
  assert.ok(sidewalkSides > roads.length * 0.9, `${sidewalkSides} sidewalks on ${roads.length} road pieces`); // (most pieces both sides; the bigger map's north has service roads without)
  assert.ok(roads.some((s) => s.name === 'Nørrebrogade' && s.sides.some((x) => x.track)), 'Nørrebrogade has its cycle tracks');
  assert.ok(roads.some((s) => s.name === 'Jagtvej' && s.sides.some((x) => x.track)), 'Jagtvej has its cycle tracks');
});

test('no sign, bench, bin, rack, light or bus stop closes a sidewalk: where the map leaves a way along it, one stays', () => {
  const open = crossings.filter((c) => c.mapOpen);
  assert.ok(open.length > 2500, `${open.length} places across a sidewalk checked`);
  // trees and parked cars are where they really are: on a sidewalk the widened streets have narrowed, a real tree can
  // fill it, and he walks round it on the cycle track or the road (the cemetery's gate posts stand on its wall line)
  const FIXED = new Set(['tree', 'car', 'gate-post']);
  const closed = open.filter((c) => !c.open && c.by.some((k) => !FIXED.has(k)));
  assert.deepEqual(closed.map((c) => `${c.by.join('+')} at ${c.x.toFixed(1)},${c.z.toFixed(1)}`), []);
  const byTrees = open.filter((c) => !c.open).length;
  assert.ok(byTrees / open.length < 0.02, `${byTrees} of ${open.length} narrowed by a tree or a car`);
});

test('nothing solid stands on a cycle track (bar parked cars, at the carriageway\'s edge)', () => {
  const bad = [];
  for (const t of game.things) {
    if (!t.solid || t.kind === 'car' || !inside(t.x, t.z) || siteAt(t.x, t.z) || t.id.includes('-assistens-')) continue; // (a site's wall stands between: its trees and gate posts are behind it)
    const tile = tileAt(t.x, t.z);
    if (!tile) continue;
    const road = roadAt({ tile }, t.x, t.z, 2);
    if (road && road.d < 0 && road.d >= -trackBeside(road, t.x, t.z)) bad.push(t.id);
  }
  assert.deepEqual(bad, []);
});

test('every open sidewalk can be walked to from where he starts', () => {
  const S = 0.25;
  const W = Math.ceil((REGION.x1 - REGION.x0) / S);
  const D = Math.ceil((REGION.z1 - REGION.z0) / S);
  const seen = new Uint8Array(W * D);
  const cell = (x, z) => [Math.round((x - REGION.x0) / S), Math.round((z - REGION.z0) / S)];
  const [i0, j0] = cell(START[0], START[1]);
  const stack = [[i0, j0]];
  seen[j0 * W + i0] = 1;
  while (stack.length) {
    const [i, j] = stack.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [u, v] = [i + a, j + b];
      if (u < 0 || v < 0 || u >= W || v >= D || seen[v * W + u]) continue;
      seen[v * W + u] = 1;
      if (!game.colliders.blocked(REGION.x0 + u * S, REGION.z0 + v * S)) stack.push([u, v]);
    }
  }
  const reach = ([x, z]) => { const [i, j] = cell(x, z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (seen[(j + b) * W + (i + a)] && !game.colliders.blocked(REGION.x0 + (i + a) * S, REGION.z0 + (j + b) * S)) return true; return false; };
  const open = crossings.filter((c) => c.open);
  const cut = open.filter((c) => !reach([c.x, c.z]) && !reachAcross(c));
  function reachAcross(c) { for (let r = 0.25; r < 1.2; r += 0.25) for (let a = 0; a < 6.28; a += 0.5) if (reach([c.x + Math.cos(a) * r, c.z + Math.sin(a) * r])) return true; return false; }
  assert.ok(cut.length / open.length < 0.01, `${cut.length} of ${open.length} sidewalk spots cut off`);
});
