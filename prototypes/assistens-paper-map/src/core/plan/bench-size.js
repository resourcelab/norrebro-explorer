/**
 * A bench's size and its solid part, on their own (no map, no plan), so a site can stand benches without the planner:
 *   BENCH                  { length, depth } in units
 *   benchRun(x, z, facing) the bench's solid part: a band along its length (core/colliders.js runs)
 */
import { SCALE, TOY } from '../../config.js';

const P = TOY.person * SCALE; // a metre of something people use, in units
export const BENCH = { length: 1.8 * P, depth: 0.62 * P };

/** The bench's solid part: a band along its length, a little in from the ends (core/colliders.js runs). */
export function benchRun(x, z, facing) {
  const [ax, az] = [Math.cos(facing), -Math.sin(facing)]; // along the bench: square to its facing
  const half = BENCH.depth / 2;
  const e = Math.max(0, BENCH.length / 2 - half) * 0.6; // its ends a little inside the planks: he squeezes past them
  return { a: [x - ax * e, z - az * e], b: [x + ax * e, z + az * e], half };
}
