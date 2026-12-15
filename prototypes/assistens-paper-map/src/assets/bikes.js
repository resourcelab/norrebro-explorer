/**
 * Bicycles as data: a Copenhagen town bike (a step-through with a basket, a rack and mudguards), a Christiania (the
 * cargo trike with a wooden box in front, steered by turning the whole box), a long john (the long two-wheeled cargo
 * bike: a low wooden box between the rider and a small front wheel, steered by a rod from the bars), a short john (a
 * small front wheel under a crate fixed to the frame) and a fast e-bike (a sporty frame with its battery on the down tube). Their moving parts are named, so the game
 * can ride them: wheels (each turns about x), crank (turns about x), steer (turns about y: the fork, or the
 * Christiania's box), stand (the kickstand, put up to ride); and where the rider goes (info): saddle (his hips), bars
 * (his hands), pedals (the crank's middle), the wheelbase, and whether it leans into a turn.
 *
 * In the walker's own units (he stands 3.1 tall, his hips at 0.95), front to +z: a bike and the walker share one
 * scale, so he sits on the saddle as drawn. Format: src/assets/README.md.
 *   BIKES[kind] -> a model spec   (kind: 'bike' | 'christiania' | 'longjohn' | 'shortjohn' | 'ebike')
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
const FLOWERS = { name: 'flowers', w: 0.36, h: 0.4, ops: [
  ['stroke', '#5f8a4a', 0.018], ...[-0.1, -0.04, 0.02, 0.08, 0.12].map((x, k) => ['line', [[x * 0.4, 0], [x, 0.26 + (k % 2) * 0.06]]]),
  ...[[-0.1, 0.27, '#d9473a'], [-0.04, 0.33, '#e8c25c'], [0.02, 0.27, '#e2906f'], [0.08, 0.33, '#d9473a'], [0.12, 0.27, '#f3e2a0']].map(([x, y, c]) => [['fill', c], ['ell', x, y, 0.04, 0.05]]).flat(),
  ['fill', '#e9dcc0', 'print'], ['poly', [[-0.1, 0], [0.1, 0], [0.13, 0.14], [-0.13, 0.14]]], // the paper round the stems
] };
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
const BLUE = '#3f6f8c'; // the long john
const RLJ = 0.3; // its small front wheel (and the short john's)
const LJ = { z0: 0.15, z1: 1.25, xw: 0.32, y0: 0.31, h: 0.3 }; // its low box
const ORANGE = '#d38b3a'; // the short john
const CHARCOAL = '#2e3540'; // the e-bike
const ZAP = '#e0c341'; // its battery's stripe
const BATTERY = '#3a3632';

/** A kickstand: down while parked, put up to ride. */
const kickstand = (at) => tube(at, [at[0] - 0.24, 0.0, at[2] - 0.16], 0.03, STEEL, 'stand');
/** Swept-back bars on a stem rising from (0, y, 0) to (0, top, back): grips at the ends. */
const handlebar = (y, top, back = -0.2, c = STEEL) => [
  tube([0, y, -0.04], [0, top - 0.02, back / 2], 0.04, c), // stem
  tube([0, top - 0.02, back / 2], [0, top, back], 0.04, c),
  tube([-0.34, top, back], [0.34, top, back], 0.04, STEEL),
  ...[-1, 1].map((s) => tube([s * 0.34, top, back], [s * 0.44, top, back - 0.08], 0.06, GRIP)),
];
/** A wooden crate: four plank sides on a floor, w across and d deep, at (0, y, z) its centre. */
const crate = (w, d, h, y, z) => [
  flat(rect(w, d, -d / 2), shade(WOOD, -0.1), [0, y, z]),
  ...[-1, 1].map((s) => ({ panel: plankArt(d, h), at: [s * w / 2, y, z], ry: s * Math.PI / 2 })),
  ...[-1, 1].map((s) => ({ panel: plankArt(w, h), at: [0, y, z + s * d / 2] })),
];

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

  // a long john: rider behind, a low wooden box slung between the frame's rails, a small front wheel far ahead,
  // steered by a rod from the bars (named 'handlebar': they turn with the fork)
  longjohn: { profile: PROFILE, surfaces: SURFACES, real: REAL, info: { saddle: [0, 1.08, -0.9], bars: [0, 1.24, -0.3], pedals: [0, 0.42, -0.55], wheelbase: 2.79, leans: true }, parts: [
    wheel(R, [0, R, -1.25]),
    tube([0, 0.42, -0.55], [0, 1.0, -0.85], 0.07, BLUE), // seat tube
    tube([0, 0.92, -0.81], [0, 0.95, -0.12], 0.065, BLUE), // top tube, to the bars' head tube
    tube([0, 0.42, -0.55], [0, 0.29, 0.15], 0.08, BLUE), // down to the box
    tube([0, 0.62, -0.06], [0, 1.0, -0.14], 0.075, BLUE), // the bars' head tube
    tube([0, 0.62, -0.06], [0, 0.31, 0.14], 0.06, BLUE),
    ...[-1, 1].flatMap((s) => [
      tube([0, 0.42, -0.55], [s * 0.07, R, -1.25], 0.04, BLUE),
      tube([0, 0.92, -0.81], [s * 0.07, R, -1.25], 0.035, BLUE),
      tube([s * (LJ.xw - 0.02), LJ.y0 - 0.03, LJ.z0], [s * (LJ.xw - 0.02), LJ.y0 - 0.03, LJ.z1], 0.05, BLUE), // the rails under the box
    ]),
    tube([-LJ.xw, LJ.y0 - 0.03, LJ.z0], [LJ.xw, LJ.y0 - 0.03, LJ.z0], 0.05, BLUE),
    tube([-LJ.xw, LJ.y0 - 0.03, LJ.z1], [LJ.xw, LJ.y0 - 0.03, LJ.z1], 0.05, BLUE),
    tube([0, LJ.y0 - 0.03, LJ.z1], [0, 0.62, 1.42], 0.08, BLUE), // up to the front head tube
    tube([0, 0.62, 1.42], [0, 0.86, 1.38], 0.075, BLUE),
    tube([0.1, 0.56, -0.02], [0.1, 0.56, 1.36], 0.025, STEEL), // the steering rod
    tube([0, 1.0, -0.85], [0, 1.07, -0.89], 0.04, STEEL),
    flat([[-0.1, -0.16], [0.1, -0.16], [0.07, 0.12], [0, 0.2], [-0.07, 0.12]], SADDLE, [0, 1.08, -0.9]),
    tube([0, R + 0.5, -0.97], [0, R + 0.48, -1.57], 0.06, BLUE), // mudguard
    crankset([0, 0.42, -0.55]),
    // the box, and what's in it: a picnic hamper and a red ball
    ...crate(LJ.xw * 2, LJ.z1 - LJ.z0, LJ.h, LJ.y0, (LJ.z0 + LJ.z1) / 2),
    { panel: HAMPER, at: [-0.12, LJ.y0, 0.5] },
    { panel: BALL, at: [0.14, LJ.y0, 0.95] }, { panel: BALL, at: [0.14, LJ.y0, 0.95], ry: Math.PI / 2 },
    { name: 'handlebar', at: [0, 0, -0.1], group: handlebar(1.0, 1.24, -0.2) },
    { name: 'steer', at: [0, 0, 1.4], group: [
      wheel(RLJ, [0, RLJ, 0.14]),
      ...[-1, 1].map((s) => tube([s * 0.05, 0.62, 0], [s * 0.06, RLJ, 0.14], 0.04, BLUE)),
      tube([0, RLJ + 0.36, -0.06], [0, RLJ + 0.34, 0.4], 0.055, BLUE), // front mudguard
      tube([0, 0.84, 0.02], [0, 0.84, 0.12], 0.09, '#f3e2a0'), // the lamp
    ] },
    { name: 'stand', group: [-1, 1].map((s) => tube([s * 0.2, LJ.y0 - 0.03, 0.4], [s * 0.3, 0.0, 0.48], 0.035, STEEL)) },
  ] },

  // a short john: a small front wheel under a crate on a carrier fixed to the frame, the bars on a tall stem above it
  shortjohn: { profile: PROFILE, surfaces: SURFACES, real: REAL, info: { saddle: [0, 1.08, -0.55], bars: [0, 1.3, 0.22], pedals: [0, 0.42, -0.2], wheelbase: 1.56, leans: true }, parts: [
    wheel(R, [0, R, -0.9]),
    tube([0, 0.42, -0.2], [0, 1.0, -0.5], 0.07, ORANGE), // seat tube
    tube([0, 0.42, -0.2], [0, 0.76, 0.42], 0.075, ORANGE), // down tube
    tube([0, 0.92, -0.46], [0, 0.98, 0.38], 0.065, ORANGE), // top tube
    tube([0, 0.72, 0.44], [0, 1.02, 0.38], 0.075, ORANGE), // head tube
    ...[-1, 1].flatMap((s) => [
      tube([0, 0.42, -0.2], [s * 0.07, R, -0.9], 0.04, ORANGE),
      tube([0, 0.92, -0.46], [s * 0.07, R, -0.9], 0.035, ORANGE),
      tube([0, 0.74, 0.44], [s * 0.22, 0.7, 0.55], 0.04, ORANGE), // the carrier's arms from the head tube
      tube([s * 0.22, 0.7, 0.5], [s * 0.22, 0.7, 1.08], 0.04, ORANGE), // its rails
    ]),
    tube([0, 1.0, -0.5], [0, 1.07, -0.54], 0.04, STEEL),
    flat([[-0.1, -0.16], [0.1, -0.16], [0.07, 0.12], [0, 0.2], [-0.07, 0.12]], SADDLE, [0, 1.08, -0.55]),
    tube([0, R + 0.5, -0.62], [0, R + 0.48, -1.22], 0.06, ORANGE), // mudguard
    crankset([0, 0.42, -0.2]),
    // the crate on the carrier, with flowers for someone
    ...crate(0.5, 0.56, 0.26, 0.72, 0.8),
    { panel: FLOWERS, at: [0.06, 0.72, 0.8] }, { panel: FLOWERS, at: [0.06, 0.72, 0.8], ry: Math.PI / 2 },
    { panel: HAMPER, at: [-0.12, 0.72, 0.72] },
    { name: 'steer', at: [0, 0, 0.42], group: [
      wheel(RLJ, [0, RLJ, 0.24]),
      ...[-1, 1].map((s) => tube([s * 0.05, 0.74, 0.0], [s * 0.06, RLJ, 0.24], 0.04, ORANGE)),
      tube([0, RLJ + 0.34, 0.06], [0, RLJ + 0.32, 0.44], 0.05, ORANGE), // front mudguard
      ...handlebar(1.0, 1.3, -0.2),
    ] },
    kickstand([-0.06, 0.4, -0.34]),
  ] },

  // a fast e-bike: a sporty diamond frame, the battery on the down tube, a motor in the back hub, flat bars and a lamp
  ebike: { profile: PROFILE, surfaces: SURFACES, real: REAL, info: { saddle: [0, 1.13, -0.42], bars: [0, 1.17, 0.6], pedals: [0, 0.44, -0.06], wheelbase: 1.56, leans: true }, parts: [
    wheel(R, [0, R, -0.78]),
    tube([-0.11, R, -0.78], [0.11, R, -0.78], 0.18, BATTERY), // the hub motor
    tube([0, 0.44, -0.06], [0, 1.02, -0.36], 0.07, CHARCOAL), // seat tube
    tube([0, 0.98, -0.33], [0, 1.04, 0.52], 0.07, CHARCOAL), // top tube
    tube([0, 0.44, -0.06], [0, 0.84, 0.58], 0.09, CHARCOAL), // down tube
    tube([0, 0.82, 0.6], [0, 1.08, 0.52], 0.08, CHARCOAL), // head tube
    tube([0, 0.53, 0.09], [0, 0.78, 0.49], 0.16, BATTERY), // the battery, on the down tube
    tube([0, 0.63, 0.25], [0, 0.668, 0.31], 0.17, ZAP), // its stripe: a band round the middle
    ...[-1, 1].flatMap((s) => [
      tube([0, 0.44, -0.06], [s * 0.07, R, -0.78], 0.045, CHARCOAL),
      tube([0, 0.94, -0.32], [s * 0.07, R, -0.78], 0.04, CHARCOAL),
    ]),
    tube([0, 1.02, -0.36], [0, 1.1, -0.4], 0.045, STEEL),
    flat([[-0.08, -0.18], [0.08, -0.18], [0.05, 0.12], [0, 0.22], [-0.05, 0.12]], '#3a3632', [0, 1.11, -0.42]), // a narrow saddle
    flat(rect(0.22, 0.36, -0.18), CHARCOAL, [0, 0.98, -0.78]), // a small rack
    ...[-1, 1].map((s) => tube([s * 0.1, 0.98, -0.94], [s * 0.07, R, -0.78], 0.025, CHARCOAL)),
    tube([0, 0.95, -0.97], [0, 0.95, -1.0], 0.1, '#d9473a'), // the rear light
    tube([0, R + 0.5, -0.5], [0, R + 0.46, -1.06], 0.045, BATTERY), // mudguard
    crankset([0, 0.44, -0.06]),
    { name: 'steer', at: [0, 0, 0.56], group: [
      wheel(R, [0, R, 0.22]),
      ...[-1, 1].map((s) => tube([s * 0.06, 0.8, 0.02], [s * 0.07, R, 0.22], 0.045, CHARCOAL)),
      tube([0, R + 0.5, 0.0], [0, R + 0.46, 0.5], 0.045, BATTERY), // front mudguard
      tube([0, 1.04, -0.04], [0, 1.14, 0.06], 0.045, CHARCOAL), // stem, forward
      tube([-0.4, 1.16, 0.06], [0.4, 1.16, 0.06], 0.04, CHARCOAL), // flat bar
      ...[-1, 1].map((s) => tube([s * 0.4, 1.16, 0.06], [s * 0.5, 1.16, 0.06], 0.065, GRIP)),
      flat(rect(0.12, 0.08, -0.04), BATTERY, [0, 1.17, 0.02]), // the display
      tube([0, 0.98, 0.08], [0, 0.98, 0.17], 0.1, '#f3e2a0'), // the lamp
    ] },
    kickstand([-0.06, 0.42, -0.2]),
  ] },
};

/** How each rides on the workbench (src/workbench/ride.js; the game's numbers are config.js MOVE_MODES). */
export const BIKE_RIDE = {
  bike: { speed: 6, accel: 4, brake: 9, maxSteer: 0.5, steerRate: 2.4, turnBase: 1.5, name: ['Cykel', 'Bicycle'] },
  christiania: { speed: 4.2, accel: 2.4, brake: 7, maxSteer: 0.6, steerRate: 1.4, turnBase: 2.2, name: ['Christianiacykel', 'Christiania bike'] },
  longjohn: { speed: 5, accel: 2.8, brake: 7.5, maxSteer: 0.5, steerRate: 1.8, turnBase: 2.8, name: ['Long John', 'Long john'] },
  shortjohn: { speed: 5.4, accel: 3.2, brake: 8, maxSteer: 0.55, steerRate: 2.1, turnBase: 1.6, name: ['Short John', 'Short john'] },
  ebike: { speed: 8.5, accel: 5.5, brake: 10, maxSteer: 0.45, steerRate: 2.4, turnBase: 1.6, name: ['Elcykel', 'E-bike'] },
};
