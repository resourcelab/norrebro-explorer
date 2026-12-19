/**
 * Nørrebro's public squares as SITES (core/sites/index.js), one per square, from src/data/sites/squares.js (the city's
 * park register and OpenStreetMap: tools/sites/squares.mjs). Each puts what the maps say is there where they say it:
 *   the ground   the register's surfaces (asphalt, pavers, setts, gravel, wood chips, tree grates, steps, pools, the
 *                skate ramps, rubber) under, its grass, flower beds and shrubs over (styles print them)
 *   trees        every one, its species and planting year from the register; the Black Square's palms as palms
 *   furniture    benches (facing into the square), picnic sets, concrete plinths, bins, bollards, bike racks
 *   lines        the hedges, low walls and railings, as runs that stop the walker
 *   the rest     grills, drinking posts, fountains, statues and sculptures (each by its name), stones, lifebuoys,
 *                trellises, pillars, shelters, pergolas, toilets, recycling bins, charge points, play and gym pieces
 * What a square holds that is not its own stays the tiles': its buildings (a kiosk on Sankt Hans Torv), the streets
 * that run through it (and their lamps, signs and parked cars), and its playgrounds and ball courts, left as holes the
 * tiles' playground planner fills (the neighbourhood's own playgrounds among them). A square's loose things give way to
 * those streets and buildings when their tile arrives (core/game.js givesWay).
 *
 * Den Røde Plads has its own site (core/sites/red-square/).
 */
import { SQUARES } from '../../../data/sites/squares.js';
import { lonLatToUnits } from '../../geo.js';
import { inPolygon, polylineDistance, boundsOf, centroid, splitRuns } from '../../map/math.js';
import { SOLID, kitRun } from '../../solid.js';
import { treeSolid, treeSize } from '../../trees.js';
import { BENCH, benchRun } from '../../plan/bench-size.js';
import { HOME_PLACES } from '../../../data/home-places.js';

// the places he can live stay free ground (core/round.js): nothing solid within this of one
const HOMES = HOME_PLACES.map((h) => lonLatToUnits(...h.lonLat));
const HOME_CLEAR = 0.5;
const offHome = (x, z, r = 0) => HOMES.every(([a, b]) => Math.hypot(a - x, b - z) > HOME_CLEAR + r);

const U = ([lon, lat]) => lonLatToUnits(lon, lat);
const UNDER = new Set(['asphalt', 'pavers', 'setts', 'gravel', 'woodchip', 'grate', 'steps', 'ramp', 'rubber', 'clinker', 'concrete', 'pool', 'black-asphalt']);
const LAWN = new Set(['grass', 'bed', 'shrubs']);
const HALF = { fence: 0.05, hedge: 0.15, wall: 0.1 }; // as core/plan/barriers.js
const RUN = 3; // units: the longest straight piece a hedge, wall or railing is cut into
const headingTo = (x, z, [cx, cz]) => Math.atan2(cx - x, cz - z);

/** A monument's piece by its name (the register's); anything else a figure on a plinth. */
const MONUMENT = {
  'Huset, der regner': 'rain-house', Nilen: 'reclining', Tiberen: 'reclining', 'Michael Christian Lyngsie': 'bust',
  'Stort blad': 'leaf', Buksetrold: 'troll', 'Jorden bærer dit aftryk': 'plaque', 'Farvel til våbnene': 'abstract',
  'Figuren Blågårds Plads': 'figure-pillar',
};
/** Fixtures' collision radii (units); 0 walks over. */
const FIXTURE_SOLID = {
  grill: 0.18, drinking: 0.1, lifebuoy: 0.08, trellis: 0.2, stone: 0.2, plinth: 0.14, toilet: 0.4, recycling: 0.5, charge: 0.12,
  palm: 0.12, fountain: 0.62, 'star-fountain': 0.68, 'rain-house': 0.52, statue: 0.24, bust: 0.14, reclining: 0.55, troll: 0.22,
  leaf: 0.1, 'figure-pillar': 0.12, abstract: 0.16, plaque: 0, shelter: 0, pergola: 0,
};

/** Keep points at least `gap` from every point kept before them and from `also`. */
function spaced(points, gap, also = []) {
  const kept = [];
  for (const p of points) if ([...kept, ...also].every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) >= gap)) kept.push(p);
  return kept;
}

function squareSite(sq) {
  const outline = sq.outline.map(U);
  const holes = sq.holes.map((h) => h.map(U));
  const bounds = boundsOf(outline);
  const middle = centroid(outline);
  const inHole = (x, z) => holes.some((h) => inPolygon(x, z, h));
  const inside = (x, z) => x >= bounds.x0 && x <= bounds.x1 && z >= bounds.z0 && z <= bounds.z1 && inPolygon(x, z, outline) && !inHole(x, z);
  // the Black Square is black asphalt with white lines (Superkilen): its asphalt prints so
  const black = sq.id === 'den-sorte-plads';
  const areas = sq.areas.map(([kind, ring]) => ({ kind: black && kind === 'asphalt' ? 'black-asphalt' : kind, pts: ring.map(U) }));
  const ground = { areas: areas.map((a) => ({ ...a, layer: UNDER.has(a.kind) ? 'under' : 'over' })), paths: [] };
  const pools = areas.filter((a) => a.kind === 'pool');
  const lawns = areas.filter((a) => LAWN.has(a.kind));
  const pts = (kind) => (sq.points[kind] ?? []).map((p) => [...U(p), p[2] ?? null]);

  return {
    id: `square-${sq.id}`,
    name: sq.name,
    bounds,
    inside,
    edgeDistance: (x, z) => polylineDistance(x, z, [...outline, outline[0]]),
    blocks: (x, z) => pools.some((p) => inPolygon(x, z, p.pts)),
    keepsBuildings: true, // a square's kiosk or pavilion is the tiles' to stand
    open: true, // its streets' lamps, signs and shopfronts too (sites/index.js siteHolds)
    ownsBarriers: sq.lines.some(([k]) => k !== 'rack'), // the register's hedges and walls here, not OpenStreetMap's
    ground,
    surfaceAt: (x, z) => (lawns.some((a) => inPolygon(x, z, a.pts)) ? 'grass' : 'paving'),

    plan(keep, rnd) {
      const own = (p) => inside(p[0], p[1]);
      const fixtures = [];
      const fix = (model, [x, z], extra = {}) => fixtures.push({ model, x, z, yaw: extra.yaw ?? headingTo(x, z, middle), ...extra });
      for (const p of pts('grill').filter(own)) fix('grill', p);
      for (const p of pts('drinking').filter(own)) fix('drinking', p);
      for (const p of pts('lifebuoy').filter(own)) fix('lifebuoy', p);
      // (a trellis the register has where it has a tree is the tree's frame, pleached: the tree stands)
      const treeAt = sq.trees.map(([lon, lat]) => U([lon, lat]));
      for (const p of pts('trellis').filter(own)) if (treeAt.every(([x, z]) => Math.hypot(x - p[0], z - p[1]) > 0.3)) fix('trellis', p);
      for (const p of pts('stone').filter(own)) fix('stone', p, { yaw: rnd() * 6.28 });
      for (const p of pts('plinth').filter(own)) fix('plinth', p);
      for (const p of pts('toilets').filter(own)) fix('toilet', p);
      for (const p of spaced(pts('recycling').filter(own), 0.9)) fix('recycling', p);
      for (const p of spaced(pts('charge').filter(own), 0.3)) fix('charge', p);
      for (const p of pts('palm').filter(own)) fix('palm', p, { yaw: rnd() * 6.28 });
      for (const p of pts('fountain').filter(own)) fix(black ? 'star-fountain' : sq.points.monument?.some((m) => MONUMENT[m[2]] === 'rain-house') ? 'rain-house' : 'fountain', p);
      for (const p of pts('monument').filter(own)) if (!(MONUMENT[p[2]] === 'rain-house' && fixtures.some((f) => f.model === 'rain-house'))) fix(MONUMENT[p[2]] ?? 'statue', p, { name: p[2] });
      for (const p of spaced(pts('artwork').filter(own), 0.25)) fix(sq.id === 'blaagaards-plads' ? 'figure-pillar' : 'statue', p, { name: p[2] });
      for (const [kind, ring] of sq.structures) {
        const R = ring.map(U); const b = boundsOf(R);
        fix(kind, centroid(R), { w: Math.max(0.6, b.x1 - b.x0), d: Math.max(0.6, b.z1 - b.z0), yaw: 0 });
      }
      // two fixtures the register has closer than they could stand (a pair of grills on one slab): the first stands
      for (let i = fixtures.length - 1; i >= 0; i--) {
        const f = fixtures[i]; const r = FIXTURE_SOLID[f.model] ?? 0;
        if (r && (!offHome(f.x, f.z, r) || fixtures.slice(0, i).some((o) => FIXTURE_SOLID[o.model] && Math.hypot(o.x - f.x, o.z - f.z) < (r + FIXTURE_SOLID[o.model]) * 0.9))) fixtures.splice(i, 1);
      }
      for (const f of fixtures) if (FIXTURE_SOLID[f.model]) keep.add(f.x, f.z, FIXTURE_SOLID[f.model] + 0.2);
      const taken = fixtures.filter((f) => FIXTURE_SOLID[f.model]).map((f) => [f.x, f.z]);
      // play and gym pieces outside the playgrounds
      const play = [
        ...pts('play').filter(own).map((p, i) => ({ x: p[0], z: p[1], kind: ['springy', 'climber', 'seesaw'][i % 3] })),
        ...pts('fitness').filter(own).map((p) => ({ x: p[0], z: p[1], kind: 'fitness' })),
      ].filter((k) => offHome(k.x, k.z, 0.4) && taken.every(([x, z]) => Math.hypot(x - k.x, z - k.z) > 0.8));
      for (const k of play) { k.yaw = headingTo(k.x, k.z, middle); keep.add(k.x, k.z, 0.5); }
      const busy = [...taken, ...play.map((k) => [k.x, k.z])];
      const trees = sq.trees.map(([lon, lat, species, planted]) => { const [x, z] = U([lon, lat]); const sp = species ?? 'linden'; return { x, z, species: sp, size: treeSize(sp, null, planted, rnd) }; })
        .filter((t) => own([t.x, t.z]) && offHome(t.x, t.z, 0.1) && busy.every(([x, z]) => Math.hypot(x - t.x, z - t.z) > 0.35));
      const trunks = trees.map((t) => [t.x, t.z]);
      const clear = (r) => ([x, z]) => offHome(x, z, r) && trunks.every(([a, b]) => Math.hypot(a - x, b - z) > r) && busy.every(([a, b]) => Math.hypot(a - x, b - z) > r + 0.3);
      const picnics = spaced(pts('picnic').filter(own).filter(clear(0.4)), 0.7);
      const benches = spaced(pts('bench').filter(own).filter(clear(0.3)), BENCH.length * 0.95, picnics).map(([x, z]) => ({ x, z, facing: headingTo(x, z, middle) }));
      const seats = [...picnics, ...benches.map((b) => [b.x, b.z])];
      const bins = spaced(pts('bin').filter(own).filter(([x, z]) => offHome(x, z)), 0.5, [...trunks, ...seats]);
      const bollards = spaced([...pts('bollard'), ...pts('post')].filter(own), 0.25, seats);
      const pillars = pts('pillar').filter(own);
      const runs = [];
      for (const [kind, line] of sq.lines) {
        const L = line.map(U);
        if (kind === 'rack') {
          const [a, b] = [L[0], L[L.length - 1]];
          const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          // (one rack to a mapped row; rows side by side, a rack's width apart, are one row)
          if (own([x, z]) && offHome(x, z) && runs.every((r) => r.kind !== 'rack' || Math.hypot(r.x - x, r.z - z) > SOLID.rack * 2)) runs.push({ kind, x, z, yaw: Math.atan2(b[1] - a[1], b[0] - a[0]) });
          continue;
        }
        for (const [a, b] of splitRuns(L, { maxLen: RUN })) {
          const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (inPolygon(x, z, outline) && offHome(x, z)) runs.push({ kind, a, b, x, z });
        }
      }
      return { fixtures, play, trees, picnics, benches, bins, bollards, pillars, runs };
    },

    things(plan, rnd, add) {
      for (const f of plan.fixtures) add('fixture', { ...f, solid: FIXTURE_SOLID[f.model] || undefined, fixed: true });
      for (const k of plan.play) add('playground', { x: k.x, z: k.z, site: `square-${sq.id}`, equipment: k.kind, yaw: k.yaw, solid: SOLID.kit[k.kind] || undefined, run: kitRun(k.kind, k.x, k.z, k.yaw) ?? undefined });
      for (const t of plan.trees) add('tree', { x: t.x, z: t.z, species: t.species, size: t.size, seed: Math.floor(rnd() * 1e6), solid: treeSolid(t.species, t.size), area: 'square' });
      for (const [x, z] of plan.picnics) add('picnic-table', { x, z, yaw: headingTo(x, z, middle), solid: SOLID.picnic });
      for (const b of plan.benches) add('bench', { x: b.x, z: b.z, facing: b.facing, yaw: b.facing, solid: SOLID.bench, run: benchRun(b.x, b.z, b.facing) });
      for (const [x, z] of plan.bins) add('bin', { x, z, solid: SOLID.bin });
      for (const [x, z] of plan.bollards) add('bollard', { x, z, type: 'Varmgalvaniseret', fixed: true });
      for (const [x, z] of plan.pillars) add('gate-post', { x, z, solid: 0.12, fixed: true });
      for (const r of plan.runs) {
        if (r.kind === 'rack') add('bike-rack', { x: r.x, z: r.z, yaw: r.yaw, solid: SOLID.rack, fixed: true });
        else add('fence', { x: r.x, z: r.z, a: r.a, b: r.b, style: r.kind, run: { a: r.a, b: r.b, half: HALF[r.kind] } });
      }
    },
  };
}

// a square the register has nothing for (Helle Gotveds Plads) is left to the tiles
export const SQUARE_SITES = SQUARES.filter((s) => s.trees.length || s.areas.length || Object.keys(s.points).length).map(squareSite);
