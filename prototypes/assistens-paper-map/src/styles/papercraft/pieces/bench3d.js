/**
 * The Copenhagen bench in paper: its model is data (src/assets/bench.js), built by the papercraft model builder
 * (pieces/model.js). In metres; stand it at BENCH_SCALE, the toy height of a bench (config.js TOY.heights.bench).
 *   const bench = createBench3d(H);  popup(null, null, { node: bench(), scale: BENCH_SCALE, ... })
 */
import { TOY, SCALE } from '../../../config.js';
import { COPENHAGEN_BENCH, HEIGHT } from '../../../assets/bench.js';
import { createModelBuilder } from './model.js';

export function createBench3d(H) {
  const build = createModelBuilder(H);
  return () => build(COPENHAGEN_BENCH);
}

/** Units per metre of the model: the scale to stand it at (popup's scale), so it is a bench's toy height. */
export const BENCH_SCALE = (TOY.heights.bench * SCALE) / HEIGHT;
