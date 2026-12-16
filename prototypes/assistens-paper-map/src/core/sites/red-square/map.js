/**
 * Superkilen's Red Square (Den Røde Plads) in world units: its outline, its surfaces, the cycle path through it and
 * where every mapped thing stands. Source: src/data/sites/red-square.js (the city's park register and OpenStreetMap,
 * as [longitude, latitude]; tools/sites/red-square.mjs). Computed once, then read-only.
 *
 * What neither source maps (the neon signs, the sound system, which play piece is the elephant slide) is placed here by
 * hand, from photos and descriptions of the square: PLACED below, each with a note.
 */
import { RED_SQUARE as R } from '../../../data/sites/red-square.js';
import { lonLatToUnits } from '../../geo.js';
import { inPolygon, polylineDistance, boundsOf, centroid } from '../../map/math.js';

const U = ([lon, lat]) => lonLatToUnits(lon, lat);

export const OUTLINE = R.outline.map(U);
export const BOUNDS = boundsOf(OUTLINE);
export const CENTRE = centroid(OUTLINE);
export const insideSquare = (x, z) => x >= BOUNDS.x0 && x <= BOUNDS.x1 && z >= BOUNDS.z0 && z <= BOUNDS.z1 && inPolygon(x, z, OUTLINE);
/** Distance (units) to the square's edge. It has no wall: this only keeps the neighbourhood's own things off it. */
export const edgeDistance = (x, z) => polylineDistance(x, z, [...OUTLINE, OUTLINE[0]]);

/**
 * The surfaces, as the register maps them: clinker (the red herringbone of the 2018 renovation), red asphalt (the
 * parking), concrete (the skate area), pavers, fall rubber (under the play and fitness kit), the skate ramp; then the
 * grass, the planted beds and the bench decks. Kinds a style can print: see SURFACES.
 */
export const SURFACES = ['clinker', 'red-asphalt', 'concrete', 'pavers', 'rubber', 'ramp'];
export const AREAS = R.areas.map(([kind, pts]) => ({ kind, pts: pts.map(U) }));

/** The Superkilen cycle path, through the square from Nørrebrogade to Mimersgade. */
export const CYCLEWAY = R.cycleway.map(U);
export const CYCLE_HALF = 0.36; // 3 m wide, a little wider than life (the benches that line it stand just beside it)

/** Lawn (for footsteps): the grass and the planted beds. */
const LAWNS = AREAS.filter((a) => a.kind === 'grass' || a.kind === 'bed');
export const onLawn = (x, z) => LAWNS.some((a) => inPolygon(x, z, a.pts));

// ---- what stands on it --------------------------------------------------------------------------------------------
export const TREES = R.trees.map(([lon, lat, species]) => [...U([lon, lat]), species === 'maple' ? 'redmaple' : species === 'beech' ? 'copperbeech' : 'plum']);
export const BENCHES = R.benches.map(U);
export const BINS = R.bins.map(U);
export const BOLLARDS = R.bollards.map(U);
export const POSTS = R.posts.map(U);
export const RACKS = R.racks.map((line) => line.map(U));
export const PLAY = R.play.map(U);
export const FITNESS = R.fitness.map(U);
export const SWINGS = R.swings.map(U);
export const BOXING_RING = R.boxingRing.map(U);
export const SKATE = R.skate.map(U);
export const ROUND_BENCH = R.roundBench.map(U);
export const CAR_RACK = U(R.carRack);
export const MURAL = U(R.mural);
export const SCULPTURE = U(R.sculpture);

/** Inside the boxing ring's platform (the walker goes round it). */
export const inRing = (x, z) => inPolygon(x, z, BOXING_RING);

/**
 * Placed by hand (no map has them), from photos of the square:
 *   neon      the neon signs gathered from round the world, high on poles along the cycle path's west side and over the
 *             square's middle (the Qatari dentist's tooth, a star, a cup, a heart, a sun): positions approximate
 *   sound     the Jamaican sound system, a wall of speakers, by the fitness area: position approximate
 * The play points the register maps: the five by the mural are the Iraqi swing bench (OpenStreetMap maps the same
 * swings); of the two south of them, the northern is the Chernobyl elephant slide, the southern the Indian climbing frame
 * (which is which is a guess).
 */
const along = (t) => { // a point a share t along the cycle path, and the path's direction there
  let total = 0;
  const seg = CYCLEWAY.slice(1).map((b, i) => { const a = CYCLEWAY[i]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); total += L; return { a, b, L }; });
  let d = t * total;
  for (const s of seg) {
    if (d <= s.L) { const k = d / s.L; return { x: s.a[0] + (s.b[0] - s.a[0]) * k, z: s.a[1] + (s.b[1] - s.a[1]) * k, dx: (s.b[0] - s.a[0]) / s.L, dz: (s.b[1] - s.a[1]) / s.L }; }
    d -= s.L;
  }
  const s = seg[seg.length - 1];
  return { x: s.b[0], z: s.b[1], dx: (s.b[0] - s.a[0]) / s.L, dz: (s.b[1] - s.a[1]) / s.L };
};
const beside = (t, off) => { const p = along(t); return [p.x - p.dz * off, p.z + p.dx * off]; };
export const PLACED = {
  neon: [[0.2, 'tooth'], [0.38, 'star'], [0.55, 'cup'], [0.72, 'heart'], [0.86, 'sun']].map(([t, sign], i) => ({ at: beside(t, i % 2 ? 1.6 : -1.6), sign })),
  sound: (() => { const [x, z] = centroid(FITNESS); return [x + 2.6, z + 0.4]; })(),
};
// the play points that are not swings, north (smaller z) first: the elephant slide, then the climbing frame
const others = PLAY.filter(([x, z]) => SWINGS.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 0.4)).sort((a, b) => a[1] - b[1]);
PLACED.elephant = others[0] ?? null;
PLACED.climber = others[1] ?? null;
