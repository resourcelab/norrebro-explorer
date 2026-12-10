/**
 * Placement inside the walls: notable graves, trees, grave plots, benches and lamp posts. Positions only; things.js
 * turns them into things.
 */
import { rng, tileNoise } from '../../random.js';
import { ASSISTENS as OSM } from '../../../data/sites/assistens.js';
import { ASSISTENS_KK as KK } from '../../../data/sites/assistens-kk.js';
import { guessSpecies, treeSize } from '../../trees.js';
import { toUnits } from '../../geo.js';
import { inPolygon, polylineDistance, besideSegment, centroid } from '../../map/math.js';
import { OUTLINE, BOUNDS, insideCemetery, AVENUES, pathDistance, wallDistance } from './map.js';

/**
 * The paths are drawn wider than life: a thing mapped at a path's edge that now falls on its drawn width steps out to
 * the verge, `room` units from the path (gradient ascent on path distance). Returns [x, z].
 */
function toVerge(x, z, room) {
  for (let it = 0; it < 6 && pathDistance(x, z) < room - 0.05; it++) {
    const e = 0.08;
    const gx = pathDistance(x + e, z) - pathDistance(x - e, z);
    const gz = pathDistance(x, z + e) - pathDistance(x, z - e);
    const n = Math.hypot(gx, gz) || 1;
    const step = room - pathDistance(x, z);
    x += (gx / n) * step;
    z += (gz / n) * step;
  }
  return [x, z];
}

/** Notable graves at their mapped positions: [{ x, z, name }]. */
export function planNotableGraves(keep) {
  const notable = OSM.tombs.map(([x, z, name]) => {
    const [ux, uz] = toUnits([x, z]);
    return { x: ux, z: uz, name };
  });
  for (const n of notable) keep.add(n.x, n.z, 1.3);
  return notable;
}

/**
 * Trees: every tree Copenhagen's register has inside the walls (about 2,900, with species and crown where it knows
 * them; data/sites/assistens-kk.js), plus OpenStreetMap's where the register has none near. Where they stand, not
 * filled in. The paths are drawn wider than life, so a tree on a path's drawn width steps out onto the verge. Only
 * trees closer than TREE_GAP to one already placed are left out. Returns [{ x, z, kind, size, named }].
 */
const TREE_GAP = 0.65; // units (3.2 m)
export function planTrees(keep, rnd) {
  const trees = [];
  const tooClose = (x, z, r) => trees.some((t) => Math.abs(t.x - x) < r && Math.abs(t.z - z) < r && Math.hypot(t.x - x, t.z - z) < r);
  const [cx, cz] = centroid(OUTLINE); // the outline, a little larger (4 % from its centre): trees on the wall line
  const grown = OUTLINE.map(([px, pz]) => [cx + (px - cx) * 1.04, cz + (pz - cz) * 1.04]);
  const kkSpots = KK.trees.map(([x, z]) => toUnits([x, z]));
  const fromOsm = OSM.trees.filter((m) => { const [x, z] = toUnits(m); return !kkSpots.some(([kx, kz]) => Math.hypot(kx - x, kz - z) < 0.6); });
  const all = [...KK.trees.map(([x, z, species, crown, guessed, planted]) => ({ at: [x, z], species, crown, guessed, planted })), ...fromOsm.map((at) => ({ at, species: null, crown: null, guessed: false, planted: null }))];
  const poplarAvenue = AVENUES[1].pts;

  for (const { at, species, crown, guessed, planted } of all) {
    const [x, z] = toVerge(...toUnits(at), 0.35);
    if (!insideCemetery(x, z) && !inPolygon(x, z, grown)) continue;
    if (tooClose(x, z, TREE_GAP) || pathDistance(x, z) < 0.2 || !keep.clear(x, z, 0.35)) continue;
    // Poppelalléen is poplars (the register agrees where it names them)
    const kind = species ?? (polylineDistance(x, z, poplarAvenue) < 2.2 ? 'poplar' : guessSpecies('cemetery', rnd));
    trees.push({ x, z, kind, size: treeSize(kind, crown, planted, rnd), named: Boolean(species) && !guessed });
  }
  for (const t of trees) keep.add(t.x, t.z, 0.3); // graves may stand under the crowns, not on the trunk
  return trees;
}

/**
 * Grave plots: a staggered grid (2.4 × 1.9 units) off the paths, walls, trees and landmarks, with a few open lawns
 * left by a noise mask. Ordinary graves are procedural; only the notable ones sit at real positions.
 * Returns [{ x, z, variant }] where variant picks the stone, size and tilt.
 */
export function planPlots(keep) {
  const lawnMask = tileNoise(64, 6, rng(23));
  const lawnAt = (x, z) => {
    const j = Math.floor(((z - BOUNDS.z0) / (BOUNDS.z1 - BOUNDS.z0)) * 63) & 63;
    const i = Math.floor(((x - BOUNDS.x0) / (BOUNDS.x1 - BOUNDS.x0)) * 63) & 63;
    return lawnMask[j * 64 + i];
  };
  const plots = [];
  const r = rng(31);
  for (let z = BOUNDS.z0; z < BOUNDS.z1; z += 1.9) {
    for (let x = BOUNDS.x0 + (Math.round(z / 1.9) % 2) * 1.2; x < BOUNDS.x1; x += 2.4) {
      const px = x + (r() - 0.5) * 0.9;
      const pz = z + (r() - 0.5) * 0.6;
      if (!insideCemetery(px, pz) || pathDistance(px, pz) < 0.7 || wallDistance(px, pz) < 1.1 || !keep.clear(px, pz, 0.5)) continue;
      if (lawnAt(px, pz) > 0.86 || r() < 0.04) continue;
      plots.push({ x: px, z: pz, variant: Math.floor(r() * 1e6) });
    }
  }
  return plots;
}

/**
 * Benches and tables: Copenhagen's register inside the walls, plus OpenStreetMap's where it has none near, a bench
 * pair kept as a pair (only ones closer than 0.7 units are left out). Returns [[x, z, kind]] (kind: bench | picnic).
 */
export function planBenches(keep) {
  const benches = [];
  const kk = KK.benches.map(([x, z, kind]) => [...toVerge(...toUnits([x, z]), 0.3), kind]);
  const osm = OSM.benches.map((b) => [...toUnits(b), 'bench']).filter(([x, z]) => !kk.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.5));
  for (const [x, z, kind] of [...kk, ...osm]) {
    if (insideCemetery(x, z) && benches.every((q) => Math.hypot(q[0] - x, q[1] - z) > 0.7)) benches.push([x, z, kind]);
  }
  for (const [x, z] of benches) keep.add(x, z, 0.5);
  return benches;
}

/** The bins inside the walls (Copenhagen's register). Returns [[x, z]]. */
export function planBins(keep) {
  const bins = KK.bins.map((b) => toVerge(...toUnits(b), 0.15)).filter(([x, z]) => insideCemetery(x, z) && pathDistance(x, z) > 0.1);
  for (const [x, z] of bins) keep.add(x, z, 0.3);
  return bins;
}

/** Copenhagen park lamps every 9 units along the two asphalt avenues, alternating sides. Returns [[x, z]]. */
export function planLamps(keep) {
  const SPACING = 9;
  const lamps = [];
  for (const p of AVENUES) {
    let next = 4; // distance from the current segment's start to the next lamp
    let side = 1;
    for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i];
      const b = p.pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; next < L; next += SPACING) {
        const [x, z] = besideSegment(a, b, next / L, side * (p.half + 0.5));
        if (insideCemetery(x, z) && keep.clear(x, z, 0.3)) lamps.push([x, z]);
        side = -side;
      }
      next -= L; // carry the remainder into the next segment (short segments are stepped over correctly)
    }
  }
  return lamps;
}
