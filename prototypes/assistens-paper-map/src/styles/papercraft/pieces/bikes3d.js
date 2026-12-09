/**
 * Bicycles in paper, to ride: the town bike and the Christiania are data (src/assets/bikes.js), built by the
 * papercraft model builder (pieces/model.js). A model's moving parts are in its userData: wheels (spin about x),
 * crank (turns about x), steer (turns about y), stand; and where the rider goes: saddle, bars, pedals.
 *
 *   const bikes = createBikes3d(H);
 *   const model = bikes('bike' | 'christiania');
 */
import { BIKES } from '../../../assets/bikes.js';
import { createModelBuilder } from './model.js';

export { BIKE_RIDE } from '../../../assets/bikes.js';

export function createBikes3d(H) {
  const build = createModelBuilder(H);
  return (kind) => build(BIKES[kind]);
}
