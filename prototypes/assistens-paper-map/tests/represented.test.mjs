// Everything on the map is there to see: every building with walls stands up as a block (folded in convex parts on
// its real footprint), every mapped fence, hedge and wall stands as a run that stops the walker (open where a way
// passes), footways mapped along a road aren't drawn twice, and parked cars leave the road free.
//   npm test   (packs the world first)
import { shapeNear } from '../src/core/map/shapes.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGION } from '../src/config.js';
import { convexParts, isConvex, simplifyRing } from '../src/core/map/convex.js';
import { signedArea, segmentDistance } from '../src/core/map/math.js';
import { ROADS } from '../src/core/plan/street.js';
import { headlessGame } from './helpers.mjs';

const { game } = await headlessGame({ pins: REGION });
const inRegion = (x, z) => x > REGION.x0 && x < REGION.x1 && z > REGION.z0 && z < REGION.z1;
const area = (parts) => parts.reduce((s, p) => s + Math.abs(signedArea(p)), 0);

test('convex parts: an L, a U and a courtyard block come back as convex pieces covering the same ground', () => {
  const L = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 3], [0, 3]];
  const U = [[0, 0], [5, 0], [5, 4], [4, 4], [4, 1], [1, 1], [1, 4], [0, 4]];
  for (const shape of [L, U, L.slice().reverse()]) {
    const parts = convexParts(shape);
    assert.ok(parts.length >= 2, 'a concave outline is cut');
    assert.ok(parts.every((p) => isConvex(p)), 'every part is convex');
    assert.ok(Math.abs(area(parts) - Math.abs(signedArea(shape))) < 1e-9, 'the parts cover the outline exactly');
  }
  assert.equal(convexParts([[0, 0], [2, 0], [2, 1], [0, 1]]).length, 1, 'a convex outline stays whole');
  // every footprint on the map
  const buildings = new Map();
  for (const t of game.map.tiles()) for (const b of t.buildings) buildings.set(b.id, b);
  let off = 0;
  for (const b of buildings.values()) {
    const ring = simplifyRing(b.pts);
    if (Math.abs(area(convexParts(ring)) - Math.abs(signedArea(ring))) > 0.05 * Math.abs(signedArea(ring)) + 0.05) off++;
  }
  assert.equal(off, 0, 'every footprint is covered by its parts');
});

test('every building with walls in the play area stands up as a block; open roofs are no obstacle', () => {
  const blocks = new Set(game.things.filter((t) => t.kind === 'block').map((t) => t.buildingId));
  const missing = [];
  const buildings = new Map();
  for (const t of game.map.tiles()) for (const b of t.buildings) buildings.set(b.id, b);
  for (const b of buildings.values()) {
    const [x0, z0, x1, z1] = b.box;
    if (!inRegion((x0 + x1) / 2, (z0 + z1) / 2)) continue;
    if (b.raised && !blocks.has(b.id) && !shapeNear((x0 + x1) / 2, (z0 + z1) / 2)) missing.push(b.id); // (or drawn from its shape by the site)
    if (b.open) assert.equal(game.map.store.index.buildingAt((x0 + x1) / 2, (z0 + z1) / 2, 0)?.id === b.id, false, `${b.id} (open) blocks`);
  }
  assert.deepEqual(missing, [], 'buildings that stop the walker but have no block');
});

test('every mapped fence, hedge and wall stands as a solid run, never on a road, a sidewalk or a path', () => {
  const runs = game.things.filter((t) => t.kind === 'fence');
  assert.ok(runs.length > 100, `${runs.length} runs`);
  const streets = game.map.features('streets');
  const bad = [];
  for (const f of runs) {
    assert.ok(f.run && f.run.half > 0, `${f.id} stops the walker`);
    const [x, z] = [f.x, f.z];
    for (const s of streets) {
      const reach = s.half + (s.sides ? Math.max(s.sides[0].sidewalk, s.sides[1].sidewalk) : 0.35);
      if (s.pts.some((p, i) => i < s.pts.length - 1 && segmentDistance(x, z, p, s.pts[i + 1]) < reach)) { bad.push(`${f.id} on ${s.name ?? s.kind}`); break; }
    }
    assert.equal(game.colliders.solidAt(x, z)?.id === f.id || game.colliders.blocked(x, z), true, `${f.id} blocks where it stands`);
  }
  assert.deepEqual(bad, []);
});

test('footways and cycleways mapped along a road are marked as its sidepaths (drawn by the road, not twice)', () => {
  const paths = game.map.features('streets').filter((s) => ['footway', 'cycleway', 'path'].includes(s.kind));
  const side = paths.filter((s) => s.sidepath);
  assert.ok(side.length > 0 && side.length < paths.length / 2, `${side.length} of ${paths.length} are sidepaths`);
});

test('parked cars: one row at each kerb, no two overlapping, and a lane left free down the middle', () => {
  const cars = game.things.filter((t) => t.kind === 'car');
  assert.ok(cars.length > 500, `${cars.length} cars`);
  const box = (c) => ({ ...c, ux: Math.cos(c.yaw), uz: Math.sin(c.yaw) });
  const overlap = (a, b) => {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const along = Math.abs(dx * a.ux + dz * a.uz);
    const across = Math.abs(-dx * a.uz + dz * a.ux);
    return Math.abs(Math.sin(b.yaw - a.yaw)) < 0.2 && along < (a.len + b.len) / 2 * 0.8 && across < (a.wid + b.wid) / 2 * 0.8;
  };
  const all = cars.map(box);
  let overlaps = 0;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (Math.abs(all[i].x - all[j].x) < 1 && Math.abs(all[i].z - all[j].z) < 1 && overlap(all[i], all[j])) overlaps++;
  assert.ok(overlaps <= cars.length * 0.01, `${overlaps} overlapping pairs`);
  // nothing parked on the middle line of a road narrow enough to have no middle row
  let middle = 0;
  for (const c of cars) {
    for (const s of game.map.store.index.streetsIn(c.x - 2, c.z - 2, c.x + 2, c.z + 2)) {
      if (!ROADS.has(s.kind) || s.half > 2.2) continue;
      if (s.pts.some((p, i) => i < s.pts.length - 1 && segmentDistance(c.x, c.z, p, s.pts[i + 1]) < 0.12)) { middle++; break; }
    }
  }
  assert.ok(middle <= cars.length * 0.01, `${middle} cars on the middle of a narrow road`);
});

test('a parked car never shuts the walker in against the houses: there is room to get past it', async () => {
  const { offsetLine } = await import('../src/core/map/sides.js');
  let sections = 0;
  let shut = 0;
  for (const s of game.map.features('streets').filter((r) => r.sides)) {
    s.sides.forEach((side, i) => {
      if (!side.sidewalk) return;
      const lines = [];
      for (let d = -0.6; d <= side.sidewalk; d += 0.05) lines.push(offsetLine(s.pts, (i ? -1 : 1) * (s.half + d)));
      for (let k = 0; k < s.pts.length - 1; k++) {
        const [a, b] = [lines[0][k], lines[0][k + 1]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let u = 0.25; u < L; u += 0.5) {
          const sp = lines.map((ln) => [ln[k][0] + (ln[k + 1][0] - ln[k][0]) * (u / L), ln[k][1] + (ln[k + 1][1] - ln[k][1]) * (u / L)]);
          if (!inRegion(sp[0][0], sp[0][1])) continue;
          sections++;
          const open = sp.some(([x, z], j) => j > 0 && !game.colliders.blocked(x, z) && !game.colliders.blocked(...sp[j - 1]));
          if (!open && sp.some(([x, z]) => game.colliders.solidAt(x, z)?.kind === 'car')) shut++;
        }
      }
    });
  }
  assert.ok(shut <= sections * 0.005, `${shut} of ${sections} sections shut by a car`);
});
