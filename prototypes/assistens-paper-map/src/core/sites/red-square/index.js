/**
 * Superkilen's Red Square (Den Røde Plads) as a SITE (core/sites/index.js): the square as it is since its 2018
 * renovation, at the real positions the city's park register and OpenStreetMap give (map.js):
 *   the ground   red clinker in four shades laid in herringbone, the red asphalt parking, the concrete skate area,
 *                fall rubber under the play and fitness kit, grass and planted beds, the Superkilen cycle path
 *   the trees    only red-leaved ones, by design: purple-leaf plums, Crimson King maples, copper beeches
 *   furniture    the benches and picnic tables, bins, bollards and bike racks
 *   the world's things   the Thai boxing ring, the Iraqi swing bench, the Chernobyl elephant slide, the Indian climbing
 *                frame, the outdoor gym, the Jamaican sound system, and neon signs from round the world
 * The tiles still give the streets round it and the buildings beside it; inside, the site's things replace theirs.
 */
import { SOLID, kitRun } from '../../solid.js';
import { treeSolid } from '../../trees.js';
import { centroid } from '../../map/math.js';
import { BENCH, benchRun } from '../../plan/bench-size.js';
import {
  OUTLINE, BOUNDS, CENTRE, insideSquare, edgeDistance, AREAS, SURFACES, CYCLEWAY, CYCLE_HALF, onLawn, inRing, TREES, BENCHES, BINS,
  BOLLARDS, POSTS, RACKS, FITNESS, SWINGS, BOXING_RING, PLACED,
} from './map.js';

const LAYER = Object.fromEntries(SURFACES.map((k) => [k, 'under'])); // surfaces go under the cycle path; lawns, beds over
const GROUND = {
  // the whole square is clinker, then each mapped surface over it
  areas: [{ kind: 'clinker', pts: OUTLINE, layer: 'under' }, ...AREAS.map((a) => ({ ...a, layer: LAYER[a.kind] ?? 'over' }))],
  paths: [{ kind: 'cycleway', surface: 'red-asphalt', half: CYCLE_HALF, pts: CYCLEWAY }],
};

const SET = 0.6; // units: the register's bench points this close together are one set (benches round a table)
const headingOf = (x, z) => Math.atan2(x, z);
const lineYaw = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** The nearest point on the cycle path to (x, z), and the distance to it. */
function nearestOnPath(x, z) {
  let best = { d: Infinity, x, z };
  for (let i = 1; i < CYCLEWAY.length; i++) {
    const [a, b] = [CYCLEWAY[i - 1], CYCLEWAY[i]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const [px, pz] = [a[0] + dx * k, a[1] + dz * k];
    const d = Math.hypot(px - x, pz - z);
    if (d < best.d) best = { d, x: px, z: pz };
  }
  return best;
}
const onPath = (x, z, margin = 0) => nearestOnPath(x, z).d < CYCLE_HALF + margin;

/** Keep points that are at least `gap` from every point kept before them (and from `also`). */
function spaced(points, gap, also = []) {
  const kept = [];
  for (const p of points) if ([...kept, ...also].every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) >= gap)) kept.push(p);
  return kept;
}

export const redSquare = {
  id: 'red-square',
  name: 'Den Røde Plads',
  bounds: BOUNDS,
  inside: insideSquare,
  edgeDistance,
  blocks: (x, z) => inRing(x, z), // the ring's raised floor: you walk round it
  ground: GROUND,
  surfaceAt: (x, z) => (onLawn(x, z) ? 'grass' : 'paving'),

  plan(keep) {
    keep.add(...centroid(BOXING_RING), 1.0);
    // the kit first, then the trees (all of them: they are the square), then the furniture round them
    const ring = { at: centroid(BOXING_RING), yaw: lineYaw(BOXING_RING[0], BOXING_RING[1]) };
    const swingLine = [SWINGS[0], SWINGS[SWINGS.length - 1]].sort((a, b) => a[1] - b[1]);
    const swingYaw = lineYaw(...swingLine);
    const swings = [0.5].map((k) => [swingLine[0][0] + (swingLine[1][0] - swingLine[0][0]) * k, swingLine[0][1] + (swingLine[1][1] - swingLine[0][1]) * k]);
    const kit = [
      ...swings.map(([x, z]) => ({ x, z, kind: 'swings', yaw: swingYaw })),
      ...(PLACED.elephant ? [{ x: PLACED.elephant[0], z: PLACED.elephant[1], kind: 'elephant', yaw: swingYaw + Math.PI / 2 }] : []),
      ...(PLACED.climber ? [{ x: PLACED.climber[0], z: PLACED.climber[1], kind: 'climber', yaw: swingYaw }] : []),
      ...spaced(FITNESS.filter(([x, z]) => Math.hypot(x - ring.at[0], z - ring.at[1]) > 1.1), 0.75).map(([x, z]) => ({ x, z, kind: 'fitness', yaw: headingOf(CENTRE[0] - x, CENTRE[1] - z) })),
      { x: PLACED.sound[0], z: PLACED.sound[1], kind: 'sound-system', yaw: headingOf(ring.at[0] - PLACED.sound[0], ring.at[1] - PLACED.sound[1]) },
    ];
    for (const k of kit) keep.add(k.x, k.z, 0.5);
    const kitAt = kit.map((k) => [k.x, k.z]);
    const trees = TREES.map(([x, z, species], i) => ({ x, z, species, size: species === 'plum' ? 0.85 + (i % 3) * 0.08 : 0.7 + (i % 4) * 0.06 }))
      .filter((t) => !inRing(t.x, t.z) && kitAt.every(([x, z]) => Math.hypot(x - t.x, z - t.z) > 0.45));
    const trunks = trees.map((t) => [t.x, t.z]);
    // the register maps each bench apart: a long row of them beside the cycle path chains into one long set (benches
    // stand along it at toy spacing); a small set of three or four (two benches and a table) is a picnic table; a
    // single point one bench
    const sets = [];
    for (const p of BENCHES) { const s = sets.find((q) => q.some((r) => Math.hypot(r[0] - p[0], r[1] - p[1]) < SET)); if (s) s.push(p); else sets.push([p]); }
    const extent = (set) => Math.max(...set.flatMap((a) => set.map((b) => Math.hypot(a[0] - b[0], a[1] - b[1]))));
    const clear = ([x, z]) => !onPath(x, z, 0.1) && trunks.every(([tx, tz]) => Math.hypot(tx - x, tz - z) > 0.35) && kitAt.every(([kx, kz]) => Math.hypot(kx - x, kz - z) > 0.8);
    const rows = sets.filter((set) => extent(set) > 0.9);
    const picnics = spaced(sets.filter((set) => set.length >= 3 && !rows.includes(set)).map(centroid).filter(clear), 0.9);
    const singles = [...rows.flat(), ...sets.filter((set) => set.length < 3 && !rows.includes(set)).map(centroid)];
    const benches = spaced(singles.filter(clear), BENCH.length * 0.95, picnics)
      .map(([x, z]) => {
        const p = nearestOnPath(x, z);
        const facing = p.d < 4 ? headingOf(p.x - x, p.z - z) : headingOf(CENTRE[0] - x, CENTRE[1] - z);
        return { x, z, facing };
      });
    const bins = spaced(BINS.filter(([x, z]) => !onPath(x, z, 0.15)), 0.5, [...trunks, ...picnics, ...benches.map((b) => [b.x, b.z])]);
    const bollards = [...BOLLARDS, ...POSTS.filter(([x, z]) => !inRing(x, z) && Math.hypot(x - ring.at[0], z - ring.at[1]) > 1.0)];
    // each mapped rack line is one rack (a row of hoops), along the line
    const racks = RACKS.map((line) => {
      const [a, b] = [line[0], line[line.length - 1]];
      return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, yaw: lineYaw(a, b) };
    }).filter((r) => !onPath(r.x, r.z, 0.2) && trunks.every(([tx, tz]) => Math.hypot(tx - r.x, tz - r.z) > 0.3));
    const neon = PLACED.neon.filter(({ at: [x, z] }) => insideSquare(x, z) && !onPath(x, z, 0.2)
      && kit.every((k) => Math.hypot(k.x - x, k.z - z) > (SOLID.kit[k.kind] ?? 0.5) + 0.3) && trunks.every(([tx, tz]) => Math.hypot(tx - x, tz - z) > 0.3));
    return { ring, kit, trees, benches, bins, bollards, racks: spaced(racks.map((r) => [r.x, r.z, r.yaw]), SOLID.rack * 2 * 0.8 + 0.02).map(([x, z, yaw]) => ({ x, z, yaw })), picnics, neon };
  },

  things(plan, rnd, add) {
    add('playground', { x: plan.ring.at[0], z: plan.ring.at[1], equipment: 'boxing-ring', yaw: plan.ring.yaw, site: 'red-square' });
    for (const k of plan.kit) add('playground', { x: k.x, z: k.z, equipment: k.kind, yaw: k.yaw, site: 'red-square', solid: SOLID.kit[k.kind] || undefined, run: kitRun(k.kind, k.x, k.z, k.yaw) ?? undefined });
    for (const t of plan.trees) add('tree', { x: t.x, z: t.z, species: t.species, size: t.size, seed: Math.floor(rnd() * 1e6), solid: treeSolid(t.species, t.size), area: 'square' });
    for (const b of plan.benches) add('bench', { x: b.x, z: b.z, facing: b.facing, yaw: b.facing, solid: SOLID.bench, run: benchRun(b.x, b.z, b.facing) });
    for (const [x, z] of plan.picnics) add('picnic-table', { x, z, yaw: lineYaw(CYCLEWAY[0], CYCLEWAY[CYCLEWAY.length - 1]), solid: SOLID.picnic });
    for (const [x, z] of plan.bins) add('bin', { x, z, solid: SOLID.bin });
    for (const [x, z] of plan.bollards) add('bollard', { x, z, type: 'Varmgalvaniseret', fixed: true });
    for (const r of plan.racks) add('bike-rack', { x: r.x, z: r.z, yaw: r.yaw, solid: SOLID.rack, fixed: true });
    for (const n of plan.neon) add('neon-sign', { x: n.at[0], z: n.at[1], sign: n.sign, yaw: 0, solid: SOLID.sign });
  },
};
