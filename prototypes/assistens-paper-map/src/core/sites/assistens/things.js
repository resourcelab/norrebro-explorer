/**
 * Assistens Kirkegård as things: the chapel, sheds, wall runs and gate posts, hedges, trees, grave plots, the notable
 * graves, benches, lamps, taps and a few crows and squirrels. See core/world.js for what a thing is.
 */
import { ASSISTENS as OSM } from '../../../data/sites/assistens.js';
import { toUnits } from '../../geo.js';
import { segmentDistance, splitRuns } from '../../map/math.js';
import { SOLID } from '../../solid.js';
import { treeSolid } from '../../trees.js';
import { rng } from '../../random.js';
import { placedShape, shapeNear } from '../../map/shapes.js';
import { benchRun } from '../../plan/benches.js';
import { insideCemetery, pathDistance, WALLS, HEDGES, GATES, openingTestFor, CHAPEL, CHAPEL_CENTRE, CHAPEL_YAW, SHEDS } from './map.js';

/** Graves that get the tall stele. */
const TALL_GRAVES = /Andersen|Kierkegaard|Bohr|Ørsted/;
const WALL_RUN = 5; // units: walls are cut into straight runs no longer than this
const HEDGE_RUN = 4;
const GATE_POST_OFFSET = 1.55; // units either side of a gate's centre
const CRITTER_TRIES = 26;

/**
 * @param plan from the site's plan()
 * @param rnd the site's random stream
 * @param add (kind, fields) -> thing
 */
export function describeAssistens(plan, rnd, add) {
  add('chapel', { x: CHAPEL_CENTRE[0], z: CHAPEL_CENTRE[1], pts: CHAPEL, yaw: CHAPEL_YAW, always: true, shape: placedShape('assistens-chapel') });
  for (const pts of SHEDS) {
    const x = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const z = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    add('shed', { x, z, pts, shape: shapeNear(x, z) }); // the office and the mausoleum have their own shapes
  }
  WALLS.forEach((w, i) => {
    for (const [a, b] of splitRuns(w, { maxLen: WALL_RUN, gap: openingTestFor(i) })) add('wall', { wall: 'wall', a, b, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 });
  });
  const posts = gatePosts();
  for (const [x, z] of posts) add('gate-post', { x, z, solid: SOLID.gatePost });
  for (const h of HEDGES) {
    for (const [a, b] of splitRuns(h, { maxLen: HEDGE_RUN })) add('wall', { wall: 'hedge', a, b, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 });
  }
  for (const t of plan.trees) {
    if (posts.some(([x, z]) => Math.hypot(x - t.x, z - t.z) < (SOLID.gatePost + treeSolid(t.kind, t.size)) * 0.9)) continue; // not in a gateway
    add('tree', { x: t.x, z: t.z, species: t.kind, size: t.size, named: t.named, seed: Math.floor(rnd() * 1e6), solid: treeSolid(t.kind, t.size), area: 'cemetery' });
  }
  for (const p of plan.plots) {
    const size = 1 + (p.variant % 7) * 0.045;
    add('grave', { x: p.x, z: p.z, variant: p.variant, size, solid: SOLID.grave * size });
  }
  plan.notable.forEach((n, index) => add('notable-grave', { x: n.x, z: n.z, name: n.name, index, tall: TALL_GRAVES.test(n.name), solid: SOLID.notable }));
  for (const [x, z, kind] of plan.benches) {
    if (pathDistance(x, z) <= 0.1) continue; // not on the widened paths
    const crowded = (list, r) => list.some((q) => Math.hypot(q.x - x, q.z - z) < r(q));
    if (crowded(plan.trees, (q) => (treeSolid(q.kind, q.size) + SOLID.bench) * 0.85) || crowded(plan.plots, () => (SOLID.grave + SOLID.bench) * 0.85)) continue; // never on a trunk or a grave
    if (kind === 'picnic') add('picnic-table', { x, z, yaw: pathYaw(x, z), solid: SOLID.picnic });
    else { const facing = pathFacing(x, z); add('bench', { x, z, yaw: pathYaw(x, z), facing, solid: SOLID.bench, run: benchRun(x, z, facing) }); }
  }
  for (const [x, z] of plan.lamps) add('lamp', { x, z, solid: SOLID.lamp });
  // a bin usually stands right by a bench: at this scale the bench is bigger, so the bin moves out to the bench's end
  const placedBenches = [];
  const placedBins = [];
  for (const [x, z, kind] of plan.benches) placedBenches.push({ x, z, r: kind === 'picnic' ? SOLID.picnic : SOLID.bench });
  for (let [x, z] of plan.bins) {
    const b = placedBenches.find((q) => Math.hypot(q.x - x, q.z - z) < (q.r + SOLID.bin) * 0.9);
    if (b) {
      const d = Math.hypot(x - b.x, z - b.z);
      const [ux, uz] = d > 0.01 ? [(x - b.x) / d, (z - b.z) / d] : [1, 0];
      [x, z] = [b.x + ux * (b.r + SOLID.bin) * 0.95, b.z + uz * (b.r + SOLID.bin) * 0.95];
    }
    if (plan.trees.some((q) => Math.hypot(q.x - x, q.z - z) < (treeSolid(q.kind, q.size) + SOLID.bin) * 0.85)) continue;
    if (placedBins.some((q) => Math.hypot(q.x - x, q.z - z) < SOLID.bin * 2)) continue; // the same bin twice
    if (placedBenches.some((q) => Math.hypot(q.x - x, q.z - z) < (q.r + SOLID.bin) * 0.85)) continue;
    placedBins.push({ x, z });
    add('bin', { x, z, solid: SOLID.bin });
  }
  for (const f of OSM.fountains) {
    const [x, z] = toUnits(f);
    add('tap', { x, z, solid: SOLID.tap });
  }
  // crows on the lawns and squirrels under the trees (every third one), just south of random trees
  const r = rng(77);
  for (let k = 0; k < CRITTER_TRIES; k++) {
    const t = plan.trees[Math.floor(r() * plan.trees.length)];
    const x = t.x + (r() - 0.5) * 4;
    const z = t.z + 1.5 + r() * 1.5;
    if (!insideCemetery(x, z) || pathDistance(x, z) < 0) continue;
    add('critter', { x, z, species: k % 3 === 0 ? 'squirrel' : 'crow' });
  }
}

/** A bench's facing (a heading: core/plan/benches.js): square to the nearest path, toward it. */
function pathFacing(x, z) {
  const e = 0.1;
  const nx = pathDistance(x - e, z) - pathDistance(x + e, z);
  const nz = pathDistance(x, z - e) - pathDistance(x, z + e);
  return nx || nz ? Math.atan2(nx, nz) : 0;
}

/**
 * A bench's card facing: square to the nearest path (the way the path-distance falls), turned to face the camera's side
 * like the street benches (core/plan/street.js), so its seat shows.
 */
function pathYaw(x, z) {
  const e = 0.1;
  let nx = pathDistance(x - e, z) - pathDistance(x + e, z);
  let nz = pathDistance(x, z - e) - pathDistance(x, z + e);
  if (!nx && !nz) return 0;
  if (nz < 0) [nx, nz] = [-nx, -nz];
  return Math.max(-1.2, Math.min(1.2, Math.atan2(nx, nz)));
}

/** A pair of gate posts at each gate in a wall, set along the wall. */
function gatePosts() {
  const posts = [];
  for (const [gx, gz] of GATES) {
    let best = null;
    for (const w of WALLS) {
      for (let i = 0; i < w.length - 1; i++) {
        const d = segmentDistance(gx, gz, w[i], w[i + 1]);
        if (!best || d < best.d) best = { d, a: w[i], b: w[i + 1] };
      }
    }
    if (!best || best.d > 2) continue; // a gate in a fence, not a wall
    const L = Math.hypot(best.b[0] - best.a[0], best.b[1] - best.a[1]);
    const ux = (best.b[0] - best.a[0]) / L;
    const uz = (best.b[1] - best.a[1]) / L;
    for (const side of [-1, 1]) posts.push([gx + ux * side * GATE_POST_OFFSET, gz + uz * side * GATE_POST_OFFSET]);
  }
  return posts;
}
