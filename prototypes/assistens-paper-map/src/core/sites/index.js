/**
 * Sites: places with a hand-kept plan in more detail than the world tiles (see sites/assistens/index.js for what a
 * site provides). The tiles give every street, block and park; a site adds what OpenStreetMap's general data can't
 * say on its own (where the gates are, which graves are famous). Most of Nørrebro needs no site at all.
 *
 * Nørrebro's public squares are sites too, one per square, all from one data file (squares/).
 *
 * To add one: a folder here with the same shape as assistens/, its data in src/data/sites/, and a line in SITES.
 */
import { assistens } from './assistens/index.js';
import { redSquare } from './red-square/index.js';
import { SQUARE_SITES } from './squares/index.js';

export const SITES = [assistens, redSquare, ...SQUARE_SITES];

/** The site at (x, z), or null. */
export const siteAt = (x, z) => SITES.find((s) => s.inside(x, z)) ?? null;
/**
 * Whether a site at (x, z) holds that ground for `use`: 'furniture' (trees, benches, bins, racks, play kit: a site
 * puts its own) or 'street' (lamps, signs, traffic lights, bus stops, corner signs, shopfronts: an open site, a
 * square, leaves those to the tiles, its streets running through it).
 */
export const siteHolds = (x, z, use = 'furniture') => SITES.some((s) => (use === 'furniture' || !s.open) && s.inside(x, z));
/** True when a footprint lies wholly inside a site that draws its own buildings (a square's kiosk is the tiles'). */
export const insideSite = (pts) => SITES.some((s) => !s.keepsBuildings && pts.every(([x, z]) => s.inside(x, z)));
/** Distance (units) to the nearest site edge, capped. */
export const siteEdgeDistance = (x, z, cap = 10) => {
  let d = cap;
  for (const s of SITES) {
    if (s.open) continue; // a square has no wall to keep things off
    const { x0, z0, x1, z1 } = s.bounds;
    if (x < x0 - cap || x > x1 + cap || z < z0 - cap || z > z1 + cap) continue;
    d = Math.min(d, s.edgeDistance(x, z));
  }
  return d;
};
/** True where any site stops the walker. */
export const siteBlocks = (x, z) => SITES.some((s) => {
  const { x0, z0, x1, z1 } = s.bounds;
  return x > x0 - 2 && x < x1 + 2 && z > z0 - 2 && z < z1 + 2 && s.blocks(x, z);
});
