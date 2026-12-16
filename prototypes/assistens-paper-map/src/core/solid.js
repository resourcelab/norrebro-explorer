/**
 * Solid radii (units), by kind: how close the walker's centre may come to a thing's centre (plus his own radius,
 * WALK.radius). Sized from the toy heights (config.js TOY): a trunk, a headstone, a bench's length. A style may draw a
 * thing larger or smaller; collision stays the same (core/colliders.js).
 */
import { SCALE, TOY } from '../config.js';

const P = TOY.person * SCALE; // a metre of something people use, in units
export const SOLID = {
  tree: 0.11, // the trunk: he walks under the crown, close by the trunk, as on a real sidewalk
  // a bench and a bike rack are long and narrow: the circle is their depth, so a sidewalk stays walkable beside them
  grave: 0.55 * P, bench: 0.21, lamp: 0.15, tap: 0.3 * P, rack: 0.2, sign: 0.12, fingerpost: 0.15,
  notable: 0.8 * P, gatePost: 0.3, playground: 1.6 * P,
  car: 0.19, // across a parked car's middle, kept on the road (its ends stay passable: the walker squeezes between bumpers)
  streetLamp: 0.08, roadSign: 0.07, // the city's thin posts (plan/street.js planRegisterPoints): he passes close by
  bin: 0.3 * P, picnic: 1.0 * P, busStop: 0.22, light: 0.12, flagpole: 0.12, goal: 0.35, hoop: 0.2, table: 0.6, ramp: 0.9,
  /** Play equipment by kind: roughly half its footprint, so you walk between the pieces, not through them. */
  kit: { swings: 1.2, basketswing: 1.1, slide: 1.1, climber: 1.0, sandpit: 0.0, springy: 0.25, seesaw: 0.7, roundabout: 0.6, playhouse: 0.6,
    // the neighbourhood's own (data/signature-playgrounds.js); the rubber hills you walk over
    'plane-nose': 0.9, 'plane-wing': 0.6, 'plane-tail': 0.7, galleon: 1.4, hill: 0, tent: 0.25,
    // Superkilen's Red Square (core/sites/red-square/)
    elephant: 0.7, fitness: 0.3, 'boxing-ring': 0.75, 'sound-system': 0.4 },
};

/**
 * Play equipment's own footprint, for collision: [x0, x1, z0, z1] in the piece's frame (x along its yaw, units), measured
 * from the drawn models. Collision is a capsule along the long side (kitRun), a little inside the frame, so he walks
 * right up to the legs and round the ends; a circle (SOLID.kit) is only the room planning keeps round it.
 */
export const KIT_BOX = {
  swings: [-0.86, 0.86, -0.47, 0.47], basketswing: [-0.82, 0.82, -0.5, 0.5], slide: [-0.43, 0.47, -0.88, 1.02],
  climber: [-0.5, 0.5, -0.5, 0.5], springy: [-0.22, 0.39, -0.07, 0.07], seesaw: [-0.33, 0.33, -0.75, 0.74],
  playhouse: [-0.45, 0.45, -0.44, 0.45], roundabout: [-0.45, 0.45, -0.45, 0.45], tent: [-0.97, 0.97, -0.84, 0.84],
  'plane-nose': [-0.29, 1.94, -1.41, 0.31], 'plane-wing': [0.2, 0.87, -1.2, -0.41], 'plane-tail': [-1.55, 0.05, -0.92, 0.59],
  galleon: [-1.09, 0.92, -2.01, 2.04],
  elephant: [-0.3, 0.3, -0.85, 0.95], fitness: [-0.3, 0.3, -0.05, 0.3], 'boxing-ring': [-0.7, 0.7, -0.7, 0.7], 'sound-system': [-0.32, 0.42, -0.16, 0.16],
};
const KIT_INSET = 0.88; // of the drawn frame: legs splay, a roof overhangs; he may brush them

/** The collision run of a piece of play equipment at (x, z) turned yaw: { a, b, half } or null (sand, hills). */
export function kitRun(kind, x, z, yaw = 0) {
  const box = KIT_BOX[kind];
  if (!box || SOLID.kit[kind] === 0) return null;
  const [x0, x1, z0, z1] = box;
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const [w, d] = [(x1 - x0) * KIT_INSET, (z1 - z0) * KIT_INSET];
  const half = Math.min(w, d) / 2;
  const reach = Math.max(w, d) / 2 - half; // the capsule's spine, either side of the middle
  const [ux, uz] = w >= d ? [1, 0] : [0, 1];
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const world = (lx, lz) => [x + lx * c - lz * s, z + lx * s + lz * c]; // the piece's frame to the map
  return { a: world(cx - ux * reach, cz - uz * reach), b: world(cx + ux * reach, cz + uz * reach), half };
}
