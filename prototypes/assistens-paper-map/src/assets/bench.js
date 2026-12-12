/**
 * The Copenhagen bench (Københavnerbænken): the city's own bench since the 1880s, in the geometry Mogens Lillie drew
 * for it in 1974. Two cast-iron ends, each a front leg rising into an armrest that rolls over into a scroll, a back
 * leg sweeping up and back into the back support, a rail under the seat and a low stretcher; a tie rod under the seat;
 * four straight seat planks and two broad back boards; everything the city's dark bottle green.
 *
 * In metres, front to +z, standing on y = 0. The game stands it at the toy height of a bench (config.js
 * TOY.heights.bench): scale = that height / HEIGHT.
 */
import { rect, shade } from './shapes.js';

export const HEIGHT = 0.86; // metres: the top of the back
const IRON = '#1f4430'; // the cast iron: the planks' bottle green, a shade deeper
const PLANK = '#2c5a3a'; // the planks: the same green, a shade lighter where the paint has seen the sun
const LENGTH = 1.8; // metres: the planks
const END = 0.78; // metres from the middle to each cast-iron end
const BAR = 1.4; // cast iron drawn chunkier than life, so it reads at the game's distance

const bar = (a, b, w) => ({ pole: [a, b], w: w * BAR, c: IRON });
const planks = { c: PLANK, paint: 'planks' };

/** One cast-iron end at x. */
const end = (x) => [
  bar([x, 0, 0.27], [x, 0.6, 0.29], 0.045), // the front leg, up into the arm
  bar([x, 0, -0.3], [x, 0.41, -0.22], 0.05), // the back leg...
  bar([x, 0.41, -0.22], [x, HEIGHT, -0.37], 0.045), // ...sweeping up into the back support
  bar([x, 0.42, 0.29], [x, 0.39, -0.24], 0.05), // the rail under the seat
  bar([x, 0.61, -0.29], [x, 0.63, 0.26], 0.04), // the armrest
  bar([x, 0.12, 0.26], [x, 0.13, -0.28], 0.03), // the stretcher, low between the legs
  ...[0.27, -0.3].map((z) => bar([x - 0.05, 0.005, z], [x + 0.05, 0.005, z], 0.06)), // the feet
  { panel: SCROLL, at: [x, 0.54, 0.29], ry: Math.PI / 2 }, // the armrest's scroll
];

/** The armrest's scroll: an iron spiral, seen from the side. */
const SCROLL = {
  name: 'bench scroll', w: 0.15, h: 0.15,
  ops: [
    ['stroke', IRON, 0.022, null, 'round'],
    ['line', Array.from({ length: 61 }, (_, k) => { const a = (k / 60) * Math.PI * 3.2; const r = 0.055 * (1 - k / 75); return [Math.cos(a + Math.PI / 2) * r, 0.065 + Math.sin(a + Math.PI / 2) * r]; })],
  ],
};

/** A seat plank d deep at (y, z), tilted by tilt: its top and its front edge. */
const plank = (y, z, d, tilt) => ({ group: [
  { flat: rect(LENGTH, d, -d / 2), c: planks },
  { panel: { plain: rect(LENGTH, 0.035, -0.035), c: shade(PLANK, -0.12) }, at: [0, 0, d / 2] },
], at: [0, y, z], rotate: [tilt, 0, 0] });

export const COPENHAGEN_BENCH = {
  name: ['Københavnerbænk', 'Copenhagen bench'],
  // its cards are cut and printed ten times bigger and shrunk back: a print's cut edge is sized for cards a unit or so
  // across, and a plank is a tenth of a metre
  profile: { K: 10, res: 0.8, thickness: 0.01, edge: 0.004, hi: 0.14, lo: -0.06, poleShade: 0, poleLength: 1.2, thinPoles: true, merge: true },
  // what it is made of, for the realistic builder (styles/papercraft/pieces/real/model.js): cast iron, painted wood
  surfaces: { [IRON]: 'iron' },
  real: { thickness: 0.035, poleWiden: 1 },
  parts: [
    ...end(-END), ...end(END),
    bar([-END, 0.33, 0.02], [END, 0.33, 0.02], 0.025), // the tie rod
    // four seat planks, the seat falling a little to the back
    ...[0, 1, 2, 3].map((k) => plank(0.44 - k * 0.012, 0.25 - k * 0.125, 0.105, -0.06)),
    // two broad back boards along the back support, leaning back
    ...[[0.58, -0.285], [0.76, -0.335]].map(([y, z]) => ({ group: [{ panel: { plain: rect(LENGTH, 0.14, -0.07), c: planks } }], at: [0, y, z], rotate: [-0.26, 0, 0] })),
  ],
};
