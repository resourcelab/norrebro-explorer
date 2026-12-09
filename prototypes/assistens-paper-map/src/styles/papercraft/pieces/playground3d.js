/**
 * Playground equipment in paper: the models are data (src/assets/playground.js), built by the papercraft model builder
 * (pieces/model.js) into small 3D paper models, so a child knows a slide from any side. Each kind is built once and
 * merged into one mesh per print, then copied for every piece in the world (sharing geometry and prints).
 */
import { PLAYGROUND, PLAYGROUND_KINDS } from '../../../assets/playground.js';
import { createModelBuilder } from './model.js';

/** kind -> a copy of its model (front to +z, standing on y = 0, in units). */
export function createKit3d(H) {
  const build = createModelBuilder(H);
  return (kind) => build(PLAYGROUND[kind] ?? PLAYGROUND.climber);
}

export const KIT_3D = PLAYGROUND_KINDS;
