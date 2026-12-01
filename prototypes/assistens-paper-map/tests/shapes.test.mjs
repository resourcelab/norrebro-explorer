// The landmark buildings' hand-kept shapes (src/data/building-shapes.js) against their mapped footprints, and the
// school buildings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUILDING_SHAPES } from '../src/data/building-shapes.js';
import { LANDMARKS } from '../src/data/landmarks.js';
import { ASSISTENS } from '../src/data/sites/assistens.js';
import { lonLatToMetres } from '../src/core/geo.js';
import { inPolygon, segmentDistance } from '../src/core/map/math.js';
import { REGION } from '../src/config.js';
import { headlessGame } from './helpers.mjs';

const overview = JSON.parse(readFileSync(new URL('../world/overview.json', import.meta.url), 'utf8'));
const flat = (f) => { const pts = []; for (let i = 0; i < f.length; i += 2) pts.push([f[i], f[i + 1]]); return pts; };
/** Footprints in metres: the churches from the overview, the cemetery's buildings from the site data. */
const FOOTPRINTS = {
  ...Object.fromEntries(LANDMARKS.filter((l) => l.building).map((l) => [l.id, overview.landmarks[l.building]])),
  'assistens-chapel': ASSISTENS.chapel,
};
const near = (pts, x, z) => ASSISTENS.smallBuildings.map(flat).find((p) => inPolygon(x, z, p)) ?? pts;

/** A shape's volumes' plans as world-metre polygons. */
function plans(s) {
  const [cx, cz] = lonLatToMetres(...s.at);
  const a = (s.axis * Math.PI) / 180;
  const w = ([u, v]) => [cx + u * Math.cos(a) - v * Math.sin(a), cz + u * Math.sin(a) + v * Math.cos(a)];
  return s.volumes.flatMap((v) => {
    if (v.rect) { const [u0, u1, v0, v1] = v.rect; return [[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(w)]; }
    if (v.pts) return [v.pts.map(w)];
    return [];
  });
}
const edgeDistance = (x, z, ring) => Math.min(...ring.map((p, i) => segmentDistance(x, z, p, ring[(i + 1) % ring.length])));

test('every church landmark has a shape, and every shape a footprint to check it against', () => {
  for (const l of LANDMARKS.filter((x) => x.kind === 'church')) assert.ok(BUILDING_SHAPES[l.id], `${l.id} has a shape`);
  for (const id of Object.keys(BUILDING_SHAPES)) {
    const s = BUILDING_SHAPES[id];
    const [cx, cz] = lonLatToMetres(...s.at);
    assert.ok(FOOTPRINTS[id] || near(null, cx, cz), `${id}: a mapped footprint`);
  }
});

test('the shapes fit their footprints: inside them, and covering them', () => {
  for (const [id, s] of Object.entries(BUILDING_SHAPES)) {
    const [cx, cz] = lonLatToMetres(...s.at);
    const fp = FOOTPRINTS[id] ?? near(null, cx, cz);
    const polys = plans(s);
    // every corner of every volume is in the footprint, or within 1.5 m of its edge (the overview rounds to metres)
    for (const poly of polys) for (const [x, z] of poly) assert.ok(inPolygon(x, z, fp) || edgeDistance(x, z, fp) < 1.5, `${id}: corner ${x.toFixed(1)}, ${z.toFixed(1)} is outside the footprint`);
    // and the volumes cover the footprint
    let inside = 0;
    let covered = 0;
    const xs = fp.map((p) => p[0]);
    const zs = fp.map((p) => p[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.5) {
        if (!inPolygon(x, z, fp) || edgeDistance(x, z, fp) < 1) continue;
        inside++;
        if (polys.some((p) => inPolygon(x, z, p))) covered++;
      }
    }
    assert.ok(covered / inside > 0.88, `${id}: covers ${((100 * covered) / inside).toFixed(0)} % of its footprint`);
  }
});

test('school and kindergarten buildings are known as such, with their school\'s name', async () => {
  const { game } = await headlessGame({ pins: REGION });
  const blocks = game.things.filter((t) => t.kind === 'block' && t.use);
  for (const name of ['Nørrebro Park Skole', 'Blågårds Skole', 'Guldberg Skole']) {
    const own = blocks.filter((b) => b.useName === name);
    assert.ok(own.length >= 2, `${name}: its buildings`);
    assert.ok(own.every((b) => b.use === 'school'));
    assert.ok(own.every((b) => b.levels <= 6), `${name}: school storeys`);
  }
  assert.ok(blocks.some((b) => b.use === 'kindergarten' && b.useName === 'Stenurten'), 'Stenurten is a kindergarten');
  assert.equal(blocks.some((b) => /akademi|erhverv/i.test(b.useName ?? '')), false, 'an academy is not a school');
});

test('a building with its own shape is not also drawn as an ordinary block', async () => {
  const { game } = await headlessGame({ pins: REGION });
  const { SITE_SHAPES } = await import('../src/core/map/shapes.js');
  for (const s of SITE_SHAPES) {
    const dup = game.things.find((t) => t.kind === 'block' && Math.hypot(t.x - s.x, t.z - s.z) < 0.8);
    assert.equal(dup, undefined, `${s.id} is not a block too`);
  }
});
