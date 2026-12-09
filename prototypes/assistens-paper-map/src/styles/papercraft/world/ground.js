/**
 * The printed ground sheet everything stands on, painted once into one big texture by the harness's printGround.
 * Layers, bottom to top: the neighbourhood (parks, streets, flat roofs, street names), then each site from its ground
 * layers (Assistens: lawn, plot beds, fallen leaves, paths, the chapel forecourt). Each layer lives in its own module.
 *
 * The sheet covers the play area and a ring of the overview round it, so the style pins the play area's tiles
 * (index.js): they are all loaded before the sheet is printed. Round the walker it is printed again, sharper and with more
 * on it (world/ground-detail.js). Printing the whole ground tile by tile, so it too can stream, is the next step before the map grows past the lakes (one sheet of 4096 px holds about 1.6 km across at 12.5 px a unit).
 *
 * Every layer function gets the same drawing context `k` from printGround:
 *   g        a 2D canvas context; X(x), Z(z) turn world units into canvas pixels, ppu = pixels per unit
 *   rnd      the print's seeded random stream (use it, not Math.random, so the ground is the same every load)
 *   torn(pts, fill, edge?)       a torn-paper polygon      bandOf(pts, half)  a polyline thickened into a polygon
 *   line(pts, half, colour)      a soft stroke             washes(colours)    watercolour washes over the clip
 *   drifts(fn, { n })            scattered marks (leaves, grass) placed by drift noise
 */
import { printNeighbourhoodGround } from './ground-neighbourhood.js';
import { printSiteGround } from './ground-site.js';

/**
 * Ground print resolution: pixels per world unit, at most 14, and less on a sheet so big its longer side would pass
 * MAX_SIDE pixels (a texture every GPU takes: 4096; the play area down to the lakes prints at about 12.5).
 */
const PIXELS_PER_UNIT = 14;
const MAX_SIDE = 4096;
export const groundPpu = (sheet) => Math.min(PIXELS_PER_UNIT, Math.floor((MAX_SIDE / Math.max(sheet.x1 - sheet.x0, sheet.z1 - sheet.z0)) * 10) / 10);

/** The ground's layers, onto any print of it: the whole sheet, or a detail square (world/ground-detail.js). */
export function printGroundLayers(k, map) {
  printNeighbourhoodGround(k, map);
  for (const site of map.sites) printSiteGround(k, site, map.sitePlans[site.id]);
}

/** @param map game.map  @param sheet the printed sheet's bounds (index.js). Returns the sheet's mesh. */
export function printGround(H, map, sheet) {
  return H.printGround((k) => printGroundLayers(k, map), { ppu: groundPpu(sheet) });
}
