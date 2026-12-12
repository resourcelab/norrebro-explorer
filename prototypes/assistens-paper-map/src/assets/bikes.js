/**
 * Bicycles as data: a Copenhagen town bike (a step-through with a basket, a rack and mudguards) and a Christiania (the
 * cargo trike with a wooden box in front, steered by turning the whole box). Their moving parts are named, so the game
 * can ride them: wheels (each turns about x), crank (turns about x), steer (turns about y: the fork, or the
 * Christiania's box), stand (the kickstand, put up to ride); and where the rider goes (info): saddle (his hips), bars
 * (his hands), pedals (the crank's middle), the wheelbase, and whether it leans into a turn.
 *
 * In the walker's own units (he stands 3.1 tall, his hips at 0.95), front to +z: a bike and the walker share one
 * scale, so he sits on the saddle as drawn. Format: src/assets/README.md.
 *   BIKES[kind] -> a model spec   (kind: 'bike' | 'christiania')
 */
import { rect, shade } from './shapes.js';

const TYRE = '#2b2724';
const STEEL = '#b9bdc0';
const WOOD = '#c99a5f';
const WICKER = '#c4914f';
const SADDLE = '#5a3a26';
const GRIP = '#6b4a32';

// what each colour is made of, for the realistic builder (styles/papercraft/pieces/real/model.js)
const SURFACES = { [TYRE]: 'rubber', [STEEL]: 'chrome', [WOOD]: 'wood', [WICKER]: 'wicker', [SADDLE]: 'leather', [GRIP]: 'leather', '#3a3632': 'plastic' };
const REAL = { thickness: 0.02, poleWiden: 0.75 };
const PROFILE = { res: 0.7, edge: 0.012, thickness: 0.02, hi: 0.14, lo: -0.06, poleWiden: 1, poleShade: -0.1, poleLength: 2, merge: false };
const tube = (a, b, w, c, name) => ({ pole: [a, b], w, c, ...(name ? { name } : {}) });
const flat = (pts, c, at = [0, 0, 0]) => ({ flat: pts, c, at });

/** A wheel's card: the tyre, a steel rim, spokes and a hub printed on a disc of pale paper (cut whole, as a toy is). */
const wheelArt = (r) => ({ name: `wheel ${r}`, w: r * 2.05, h: r * 2.05, ops: [
  ['fill', TYRE], ['ell', 0, r, r, r],
  ['fill', '#f4ecd9', 'print'], ['ell', 0, r, r * 0.8, r * 0.8], // the paper between the spokes
  ['stroke', STEEL, r * 0.07, 'print'], ['arc', 0, r, r * 0.8, 0, Math.PI * 2],
  ['stroke', STEEL, r * 0.025, 'print'],
  ...Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2; return ['line', [[Math.cos(a) * r * 0.08, r + Math.sin(a) * r * 0.08], [Math.cos(a + 0.3) * r * 0.8, r + Math.sin(a + 0.3) * r * 0.8]]]; }),
  ['fill', STEEL, 'print'], ['ell', 0, r, r * 0.12, r * 0.12],
  ['fill', '#5e5a55', 'print'], // tread marks, so the turning shows
  ...Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * Math.PI * 2; return ['ell', Math.cos(a) * r * 0.9, r + Math.sin(a) * r * 0.9, r * 0.03, r * 0.03]; }),
] });
const wheel = (r, at) => ({ wheel: r, art: wheelArt(r), at, list: 'wheels' });

/** A wooden side of the Christiania's box: planks, their joints and a darker edge. */
const plankArt = (w, h, rows = Math.max(2, Math.round(h / 0.16))) => ({ name: 'plank', w, h, ops: [
  ['fill', WOOD], ['rect', -w / 2, 0, w, h, 0.02],
  ...Array.from({ length: rows }, (_, k) => [['fill', shade(WOOD, (k % 3) * 0.05 - 0.04), 'print'], ['rect', -w / 2, (k * h) / rows, w, h / rows - 0.012]]).flat(),
  ['fill', shade(WOOD, -0.45), 'print'], ...[-w / 2, w / 2 - 0.04].map((x) => ['rect', x, 0, 0.04, h]), // the corner battens
] });

const BASKET = { name: 'basket', w: 0.46, h: 0.28, ops: [
  ['fill', WICKER], ['rect', -0.22, 0, 0.44, 0.26, 0.03],
  ['stroke', shade(WICKER, -0.3), 0.012, 'print'],
  ...[0.04, 0.09, 0.14, 0.19, 0.24].map((y) => ['line', [[-0.22, y], [0.22, y]]]),
  ...[-0.2, -0.14, -0.08, -0.02, 0.04, 0.1, 0.16].map((x) => ['line', [[x, 0], [x, 0.26]]]),
] };
const BALL = { name: 'ball', w: 0.28, h: 0.28, ops: [['fill', '#d9473a'], ['ell', 0, 0.13, 0.13, 0.13], ['fill', '#f3e2a0', 'print'], ['rect', -0.13, 0.11, 0.26, 0.04]] };
const HAMPER = { name: 'hamper', w: 0.34, h: 0.34, ops: [['fill', WICKER], ['rect', -0.16, 0, 0.32, 0.2, 0.03], ['stroke', '#7a5a32', 0.025], ['arc', 0, 0.2, 0.12, Math.PI, 0]] };

/** Pedals on their cranks, turning about x at (0, y, z). */
const crankset = (at) => ({ name: 'crank', at, group: [-1, 1].flatMap((s) => [
  tube([s * 0.1, 0, 0], [s * 0.1, -s * 0.2, 0], 0.035, STEEL),
  flat(rect(0.14, 0.08, -0.04), '#3a3632', [s * 0.16, -s * 0.2, 0]),
]) });

const R = 0.46; // the town bike's wheels
const RED = '#c4523a';
const RR = 0.5; // the Christiania's back wheel
const RF = 0.36; // its front wheels
const FRAME = '#2f4a3e';
const BOX = { z0: 0.18, z1: 1.42, xw: 0.52, y0: 0.42, h: 0.5 };

export const BIKES = {
  // a Copenhagen town bike: a low step-through frame, mudguards, a rack behind and a basket in front
  bike: { profile: PROFILE, surfaces: SURFACES, real: REAL, info: { saddle: [0, 1.1, -0.44], bars: [0, 1.26, 0.3], pedals: [0, 0.42, -0.06], wheelbase: 1.56, leans: true }, parts: [
    wheel(R, [0, R, -0.78]),
    tube([0, 0.42, -0.06], [0, 0.98, -0.38], 0.07, RED), // seat tube
    tube([0, 0.42, -0.06], [0, 0.82, 0.56], 0.07, RED), // the low down tube (step-through)
    tube([0, 0.62, -0.25], [0, 0.9, 0.52], 0.06, RED), // the second, curved-looking tube
    tube([0, 0.78, 0.6], [0, 1.02, 0.5], 0.075, RED), // head tube
    ...[-1, 1].flatMap((s) => [
      tube([0, 0.42, -0.06], [s * 0.07, R, -0.78], 0.04, RED), // chain stays
      tube([0, 0.9, -0.34], [s * 0.07, R, -0.78], 0.035, RED), // seat stays
    ]),
    tube([0, 0.98, -0.38], [0, 1.06, -0.42], 0.04, STEEL), // seat post
    flat([[-0.1, -0.16], [0.1, -0.16], [0.07, 0.12], [0, 0.2], [-0.07, 0.12]], SADDLE, [0, 1.07, -0.43]),
    flat(rect(0.3, 0.42, -0.21), STEEL, [0, 0.98, -0.76]), // the rack behind
    ...[-1, 1].map((s) => tube([s * 0.13, 0.98, -0.95], [s * 0.07, R, -0.78], 0.025, STEEL)),
    tube([0, R + 0.5, -0.5], [0, R + 0.48, -1.1], 0.06, RED), // mudguard (a strip over the wheel)
    crankset([0, 0.42, -0.06]),
    // the front: fork, wheel, handlebar and basket turn together about the head tube
    { name: 'steer', at: [0, 0, 0.56], group: [
      wheel(R, [0, R, 0.22]),
      ...[-1, 1].map((s) => tube([s * 0.06, 0.8, 0.03], [s * 0.07, R, 0.22], 0.04, RED)),
      tube([0, R + 0.5, 0.0], [0, R + 0.46, 0.55], 0.06, RED), // front mudguard
      tube([0, 1.0, -0.04], [0, 1.24, -0.1], 0.04, STEEL), // stem
      tube([-0.36, 1.26, -0.2], [0.36, 1.26, -0.2], 0.04, STEEL), // the bar, swept back
      tube([0, 1.24, -0.1], [0, 1.26, -0.2], 0.04, STEEL),
      ...[-1, 1].map((s) => tube([s * 0.36, 1.26, -0.2], [s * 0.46, 1.26, -0.28], 0.06, GRIP)), // grips
      // the wicker basket: a front, a back, two sides and a floor
      { at: [0, 0.92, 0.12], group: [
        ...[[0, 0.18, 0], [0, -0.18, Math.PI], [-0.22, 0, -Math.PI / 2], [0.22, 0, Math.PI / 2]].map(([x, z, ry]) => ({ panel: BASKET, at: [x, 0, z], ry, ...(x ? { sx: 0.82 } : {}) })),
        flat(rect(0.44, 0.36, -0.18), shade(WICKER, -0.15), [0, 0.01, 0]),
      ] },
    ] },
    tube([-0.06, 0.4, -0.2], [-0.3, 0.0, -0.36], 0.03, STEEL, 'stand'), // the kickstand (put up to ride)
  ] },

  // a Christiania: a box in front on two wheels, turned on a pivot by a bar on its back wall; the rider behind
  christiania: { profile: PROFILE, surfaces: SURFACES, real: REAL, info: { saddle: [0, 1.12, -0.95], bars: [0, 1.24, BOX.z0 - 0.24], pedals: [0, 0.46, -0.62], wheelbase: 2.1, leans: false, stand: null }, parts: [
    wheel(RR, [0, RR, -1.25]),
    tube([0, 0.46, -0.62], [0, 1.0, -0.9], 0.075, FRAME), // seat tube
    tube([0, 0.46, -0.62], [0, 0.58, 0.0], 0.085, FRAME), // the beam to the pivot
    tube([0, 0.92, -0.86], [0, 0.72, 0.0], 0.07, FRAME), // the top beam
    ...[-1, 1].flatMap((s) => [tube([0, 0.46, -0.62], [s * 0.07, RR, -1.25], 0.04, FRAME), tube([0, 0.92, -0.86], [s * 0.07, RR, -1.25], 0.035, FRAME)]),
    tube([0, 1.0, -0.9], [0, 1.08, -0.94], 0.04, STEEL),
    flat([[-0.11, -0.17], [0.11, -0.17], [0.08, 0.12], [0, 0.21], [-0.08, 0.12]], SADDLE, [0, 1.09, -0.95]),
    tube([0, RR + 0.52, -0.95], [0, RR + 0.5, -1.55], 0.065, FRAME), // mudguard
    tube([0, 0.5, 0.0], [0, 0.78, 0.0], 0.12, STEEL), // the pivot
    crankset([0, 0.46, -0.62]),
    // the box turns on the pivot: floor, sides, a bench for children, two wheels under it, the bar on its back wall
    { name: 'steer', group: [
      flat(rect(BOX.xw * 2, BOX.z1 - BOX.z0, -(BOX.z1 - BOX.z0) / 2), shade(WOOD, -0.1), [0, BOX.y0, (BOX.z0 + BOX.z1) / 2]),
      ...[-1, 1].map((s) => ({ panel: plankArt(BOX.z1 - BOX.z0, BOX.h), at: [s * BOX.xw, BOX.y0, (BOX.z0 + BOX.z1) / 2], ry: s * Math.PI / 2 })),
      { panel: plankArt(BOX.xw * 2, BOX.h), at: [0, BOX.y0, BOX.z0] },
      { group: [{ panel: plankArt(BOX.xw * 2, BOX.h) }], at: [0, BOX.y0, BOX.z1], rotate: [0.28, 0, 0] }, // the front leans out, as the real one does
      flat(rect(BOX.xw * 2 - 0.08, 0.26, -0.13), WOOD, [0, BOX.y0 + 0.24, BOX.z0 + 0.2]), // the children's bench
      wheel(RF, [-BOX.xw - 0.1, RF, 0.86]),
      wheel(RF, [BOX.xw + 0.1, RF, 0.86]),
      tube([-BOX.xw - 0.1, RF, 0.86], [BOX.xw + 0.1, RF, 0.86], 0.05, FRAME), // the axle
      ...[-1, 1].map((s) => tube([s * 0.36, BOX.y0 + BOX.h, BOX.z0], [s * 0.4, 1.24, BOX.z0 - 0.24], 0.045, FRAME)),
      tube([-0.44, 1.24, BOX.z0 - 0.24], [0.44, 1.24, BOX.z0 - 0.24], 0.045, FRAME),
      ...[-1, 1].map((s) => tube([s * 0.44, 1.24, BOX.z0 - 0.24], [s * 0.56, 1.24, BOX.z0 - 0.24], 0.065, GRIP)),
      // in the box: a red ball and a picnic basket
      { panel: BALL, at: [0.22, BOX.y0, 1.0] }, { panel: BALL, at: [0.22, BOX.y0, 1.0], ry: Math.PI / 2 },
      { panel: HAMPER, at: [-0.24, BOX.y0, 1.1] },
    ] },
  ] },
};

/** How each rides on the workbench (src/workbench/ride.js; the game's numbers are config.js MOVE_MODES). */
export const BIKE_RIDE = {
  bike: { speed: 6, accel: 4, brake: 9, maxSteer: 0.5, steerRate: 2.4, turnBase: 1.5, name: ['Cykel', 'Bicycle'] },
  christiania: { speed: 4.2, accel: 2.4, brake: 7, maxSteer: 0.6, steerRate: 1.4, turnBase: 2.2, name: ['Christianiacykel', 'Christiania bike'] },
};
