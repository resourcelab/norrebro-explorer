/**
 * The hand-kept shapes of the landmark buildings (src/data/building-shapes.js), placed in the world: each shape's frame
 * in units, so a style can fold the volumes where the building stands. The volumes stay in metres in the building's own
 * frame (u along `angle`, v at right angles); a style turns them into its own units.
 */
import { BUILDING_SHAPES } from '../../data/building-shapes.js';
import { lonLatToUnits } from '../geo.js';

/** A shape by id with its frame: { id, ...the data, x, z (units), angle (radians) }, or null. */
export function placedShape(id) {
  const s = BUILDING_SHAPES[id];
  if (!s) return null;
  const [x, z] = lonLatToUnits(...s.at);
  return { id, ...s, x, z, angle: (s.axis * Math.PI) / 180 };
}

/** The shapes of the buildings inside a site, placed: the cemetery's chapel, office and mausoleum. */
export const SITE_SHAPES = ['assistens-chapel', 'assistens-office', 'von-scholten'].map(placedShape);

/** A shape whose frame centre is within `reach` units of (x, z) (a site's footprint matched to its shape), or null. */
export const shapeNear = (x, z, reach = 0.8) => SITE_SHAPES.find((s) => Math.hypot(s.x - x, s.z - z) < reach) ?? null;
