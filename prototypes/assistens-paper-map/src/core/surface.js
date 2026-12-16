/**
 * What is underfoot at (x, z), for footsteps: 'grass' on a lawn (a park, a garden, the cemetery off its paths),
 * 'gravel' on the cemetery's gravel paths, else 'paving' (streets, pavements, squares).
 */
import { siteAt } from './sites/index.js';
import { inPolygon, polylineDistance } from './map/math.js';

const LAWNS = new Set(['park', 'grass', 'garden', 'playground', 'cemetery', 'pitch']);

export function surfaceAt(game, x, z) {
  const site = siteAt(x, z);
  if (site) {
    if (site.surfaceAt) return site.surfaceAt(x, z);
    const path = site.ground.paths.find((p) => polylineDistance(x, z, p.pts) < p.half + 0.05);
    if (path) return path.surface === 'gravel' ? 'gravel' : 'paving';
    return 'grass';
  }
  for (const a of game.map.features('areas')) {
    if (!LAWNS.has(a.kind) || !a.box) continue;
    const [x0, z0, x1, z1] = a.box;
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1 && inPolygon(x, z, a.pts)) return 'grass';
  }
  return 'paving';
}
