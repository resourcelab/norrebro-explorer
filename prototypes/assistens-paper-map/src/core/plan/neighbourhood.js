/**
 * The neighbourhood's rules, applied one TILE at a time: street and park trees, playgrounds, corner signs where named
 * streets meet. Play equipment is in plan/play.js, street furniture and crossings in plan/street.js, shops in
 * plan/shops.js. Positions only; core/world.js turns them into things.
 *
 * Every rule here reads only the tile it is given (its features come with a margin, see scripts/pack-world.mjs) and the
 * sites, and draws from the tile's own random stream, so a tile plans the same whichever tiles are loaded round it.
 * A thing belongs to the tile its position falls in.
 *
 * Each function takes a planning context `t`:
 *   t.tile          the loaded tile (core/world/store.js): rect, reach, buildings, streets, areas, trees, props, index
 *   t.rnd           the tile's random stream
 *   t.inRegion      (x, z) -> inside the play area
 */
import { polylineDistance, segmentIntersection, segmentDistance, centroid, inPolygon, signedArea } from '../map/math.js';
import { lonLatToUnits, unitsOf } from '../geo.js';
import { PLAYGROUND_POINTS } from '../../data/landmarks.js';
import { siteHolds, siteEdgeDistance } from '../sites/index.js';
import { axisOf } from '../world/features.js';
import { toPavement, roadAt, onRoad, trackBeside } from './street.js';
import { guessSpecies, treeSize, SPECIES } from '../trees.js';
import { SCALE } from '../../config.js';


const owns = ({ rect }, x, z) => x >= rect.x0 && x < rect.x1 && z >= rect.z0 && z < rect.z1;

/** True within the tile's reach: its square plus the packing margin, where it knows every building and street. */
const inReach = ({ reach }, x, z) => x >= reach.x0 && x <= reach.x1 && z >= reach.z0 && z <= reach.z1;

/**
 * Free ground outside the sites: within the tile's reach, in the play area, not in a building (with margin r) nor water, clear
 * of site walls. Outside its reach a tile can't see the ground, so nothing is put there.
 */
/** Ground a tile may put a thing on; `use` 'street' for a lamp, sign or the like, which an open site (a square) leaves to the tiles. */
export const freeGround = (t, x, z, r = 0.6, use = 'furniture') => inReach(t.tile, x, z) && t.inRegion(x, z) && !siteHolds(x, z, use) && !t.tile.index.buildingAt(x, z, r) && !t.tile.index.inWater(x, z) && siteEdgeDistance(x, z) > 1.2;

/**
 * The street and park trees where they stand, each its own species and size (Copenhagen's register, else
 * OpenStreetMap). A tree on the kerb that falls inside a road's drawn (widened) width is moved out onto the pavement
 * (plan/street.js toPavement); beside a road drawn at its surveyed width it stays where the city has it (fixed: the
 * spreading out in core/world.js moves it a few centimetres at most). Then the crowd is thinned by crown: the biggest trees are placed first, and a tree whose
 * trunk would stand deep inside a crown already placed (closer than CROWN_SHARE of their two crowns' radii, and never
 * closer than TREE_GAP) is left out. A double row stays a double row; a grove of saplings the register lists one by
 * one, or trees the move to the pavement piled together, become a few good trees with room to walk between them.
 * Returns [{ x, z, kind, size, named, fixed }] (named: the register gave its species).
 */
const TREE_GAP = 0.75; // units (3.75 m): never two trunks closer than this
const CROWN_SHARE = 0.62; // of the two crowns' radii added: closer than this, one crown would swallow the other
export function planStreetTrees(t) {
  const found = [];
  for (const [mx, mz, species, crown, guessed, planted] of t.tile.trees) {
    // where the city has it, beside a road drawn as surveyed (or away from roads); beside one drawn at OpenStreetMap's
    // guessed, widened width, a kerb tree can fall on the drawn road and is moved out onto the pavement
    const road = roadAt(t, mx, mz);
    const onTrack = road && road.d < 0 && road.d >= -trackBeside(road, mx, mz);
    const asIs = freeGround(t, mx, mz, 0.1) && (!road || road.s.fitted) && !onTrack && !onRoad(t.tile.index, mx, mz);
    const spot = asIs ? [mx, mz] : toPavement(t, mx, mz, 0.35);
    if (!spot) continue;
    const [x, z] = spot;
    const where = t.tile.areas.some((a) => (a.kind === 'park' || a.kind === 'grass') && inBox(a.box, x, z) && inPolygon(x, z, a.pts)) ? 'park' : 'street';
    const kind = species ?? guessSpecies(where, t.rnd);
    const size = treeSize(kind, crown, planted, t.rnd);
    found.push({ x, z, kind, size, named: Boolean(species) && !guessed, r: crownRadius(kind, size), fixed: asIs });
  }
  // biggest first (ties: as listed), so the old chestnut stays and the sapling under it goes
  const order = found.map((f, i) => [f, i]).sort((a, b) => b[0].r - a[0].r || a[1] - b[1]).map(([f]) => f);
  const kept = [];
  for (const f of order) {
    if (kept.some((q) => Math.hypot(q.x - f.x, q.z - f.z) < Math.max(TREE_GAP, CROWN_SHARE * (q.r + f.r)))) continue;
    kept.push(f);
  }
  // back in the order they were listed, so what follows draws from the same stream whatever was left out
  return found.filter((f) => kept.includes(f)).map(({ r, ...tree }) => tree);
}
/** A tree's crown radius (units), from its species' grown crown and its size. */
const crownRadius = (kind, size) => { const S = SPECIES[kind] ?? SPECIES.linden; return (S.height * S.crown * size * SCALE) / 2; };
const inBox = (b, x, z) => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3];

/**
 * Playgrounds owned by this tile (their middle is in it): every mapped play area in the play area, plus the ones
 * OpenStreetMap maps as a point, drawn as a sandpit (data/landmarks.js PLAYGROUND_POINTS). Returns
 * [{ pts, axis, sandpit }] (axis: the oriented box, core/world/features.js).
 */
/** A playground on a roof (a kindergarten's, mapped over its building): most of its outline's points in a building.
 * (And one under 2 square units, 50 m², is a sandbox in a yard, not a playground to fill.) */
const onRoof = (tile, pts) => pts.filter(([x, z]) => tile.index.buildingAt(x, z, 0)).length > pts.length * 0.6;

export function planPlaygrounds(t) {
  const out = t.tile.areas
    .filter((a) => a.kind === 'playground' && owns(t.tile, ...centroid(a.pts)) && a.pts.some(([x, z]) => t.inRegion(x, z)) && !onRoof(t.tile, a.pts) && Math.abs(signedArea(a.pts)) >= 2)
    .map((a) => ({ pts: a.pts, axis: a.axis, sandpit: false }));
  for (const p of PLAYGROUND_POINTS) {
    const [x, z] = lonLatToUnits(...p.lonLat);
    if (!owns(t.tile, x, z)) continue;
    const [rx, rz] = [unitsOf(p.rx), unitsOf(p.rz)];
    const pts = Array.from({ length: 12 }, (_, k) => [x + Math.cos((k / 12) * 2 * Math.PI) * rx, z + Math.sin((k / 12) * 2 * Math.PI) * rz]);
    out.push({ pts, axis: axisOf(pts), sandpit: true });
  }
  return out;
}

// ---- corner signs ----------------------------------------------------------------------------------------------------

const JUNCTION_SNAP = 1.0; // units: a street ending this close to another street meets it
const CORNER_CLUSTER = 6; // units: junction points closer than this are one corner
const SIGN_SPACING = 9; // units: no two signs closer than this

/** Where named streets meet: [{ x, z, names: Set, streets }]. T-junctions (one street ends on another) and crossings. */
export function namedJunctions(streets) {
  const named = streets.filter((s) => s.name);
  const hits = [];
  const add = (x, z, a, b, sa, sb) => hits.push({ x, z, names: new Set([a, b]), streets: [sa, sb] });
  for (let i = 0; i < named.length; i++) {
    const A = named[i];
    for (let j = i + 1; j < named.length; j++) {
      const B = named[j];
      if (A.name === B.name) continue;
      for (const [P, Q] of [[A, B], [B, A]]) {
        for (const end of [P.pts[0], P.pts[P.pts.length - 1]]) {
          if (polylineDistance(end[0], end[1], Q.pts) < JUNCTION_SNAP) add(end[0], end[1], P.name, Q.name, P, Q);
        }
      }
      for (let a = 0; a < A.pts.length - 1; a++) {
        for (let b = 0; b < B.pts.length - 1; b++) {
          const q = segmentIntersection(A.pts[a], A.pts[a + 1], B.pts[b], B.pts[b + 1]);
          if (q) add(q[0], q[1], A.name, B.name, A, B);
        }
      }
    }
  }
  // merge hits into corners, in a fixed order (west to east), so neighbouring tiles that both see a corner on their
  // shared edge find the same corner at the same spot, and exactly one of them owns it
  hits.sort((p, q) => p.x - q.x || p.z - q.z);
  const corners = [];
  for (const h of hits) {
    const c = corners.find((k) => Math.hypot(k.x0 - h.x, k.z0 - h.z) < CORNER_CLUSTER);
    if (c) { for (const n of h.names) c.names.add(n); c.streets.push(...h.streets); c.n++; c.sx += h.x; c.sz += h.z; } else corners.push({ ...h, x0: h.x, z0: h.z, n: 1, sx: h.x, sz: h.z, streets: [...h.streets] });
  }
  for (const c of corners) { c.x = c.sx / c.n; c.z = c.sz / c.n; }
  return corners;
}

/** Unit direction of a street near (x, z). */
function directionNear(street, x, z) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < street.pts.length - 1; i++) {
    const d = segmentDistance(x, z, street.pts[i], street.pts[i + 1]);
    if (d < bestD) { bestD = d; best = [street.pts[i], street.pts[i + 1]]; }
  }
  const [[ax, az], [bx, bz]] = best;
  const L = Math.hypot(bx - ax, bz - az) || 1;
  return [(bx - ax) / L, (bz - az) / L];
}

/**
 * A sign at each corner in this tile where named streets meet: on the pavement in the corner nearest the camera
 * (south) that is clear of buildings, naming up to two of the streets. Returns [{ x, z, names: string[] }].
 */
export function planCornerSigns(t) {
  // every corner the tile can see (its own and its neighbours' within reach), in a fixed order, spaced out; then only
  // its own are kept. Neighbouring tiles see the same corners round their shared edge, so they space them the same way.
  const signs = [];
  for (const c of namedJunctions(t.tile.streets)) {
    if (!inReach(t.tile, c.x, c.z) || !t.inRegion(c.x, c.z) || siteHolds(c.x, c.z, 'street')) continue;
    const [sa, sb] = c.streets;
    const a = directionNear(sa, c.x, c.z);
    const b = directionNear(sb, c.x, c.z);
    const sin = Math.abs(a[0] * b[1] - a[1] * b[0]);
    if (sin < 0.3) continue; // nearly parallel: a fork, not a corner
    const ta = (sa.half + 0.8) / sin;
    const tb = (sb.half + 0.8) / sin;
    const options = [];
    for (const i of [-1, 1]) for (const j of [-1, 1]) options.push([c.x + b[0] * tb * i + a[0] * ta * j, c.z + b[1] * tb * i + a[1] * ta * j]);
    options.sort((p, q) => q[1] - p[1]); // the corner nearest the camera first
    const spot = options.find(([x, z]) => freeGround(t, x, z, 0.3, 'street') && t.tile.index.streetDistance(x, z) > -0.1);
    if (!spot || signs.some((g) => Math.hypot(g.x - spot[0], g.z - spot[1]) < SIGN_SPACING)) continue;
    signs.push({ x: spot[0], z: spot[1], names: [...c.names].sort().slice(0, 2), own: owns(t.tile, c.x, c.z) });
  }
  return signs.filter((g) => g.own).map(({ own: _own, ...g }) => g);
}
