/**
 * Playground equipment as data: a swing set on its A-frames with two seats on chains, a basket swing, a slide with its
 * tower, ladder and roof, a climbing frame, a sandpit with its wooden edge and a bucket, a spring rider, a seesaw, a
 * roundabout and a playhouse; and the pieces of the neighbourhood's own playgrounds (data/signature-playgrounds.js):
 * the Bermuda Triangle's crashed plane and shipwreck in Nørrebroparken, Guldberg Byplads' rubber hills and white tent.
 *
 * In the kit's own units (1 = the top of the swing frame, about TOY.heights.playground), front to +z, standing on
 * y = 0. Format: src/assets/README.md.
 *   PLAYGROUND[kind] -> a model spec
 */
import { rect, circle, ellipse, shade } from './shapes.js';

const RED = '#c4523a';
const YELLOW = '#e8b93a';
const BLUE = '#3f7fb5';
const GREEN = '#5f9a48';
const ORANGE = '#e07a32';
const WOOD = '#b07c46';
const IRON = '#3a3a36';
const SAND = '#e8cf8f';
const PLANE = '#93abc4'; // the crashed plane: a pale blue-grey, as painted (its graffiti left off)
const HULL = '#5b3a22'; // the galleon's old dark wood
const RUBBER = '#d9b981'; // Guldberg's hills: sand-coloured safety rubber
const TENT = '#f3f0e8';
const STEEL = '#b9bdc0';
const ELEPHANT = '#a9a59d'; // the Chernobyl elephant: grey
const RING_FLOOR = '#3f6fa8';

// poles are drawn thicker than life (poleWiden), so the frames read at the game's distance
const PROFILE = { res: 0.6, edge: 0.012, thickness: 0.02, hi: 0.18, lo: -0.04, poleWiden: 1.5, poleShade: -0.08, poleLength: 4, merge: true };
const pole = (a, b, w, c) => ({ pole: [a, b], w, c });
const flat = (pts, c, at = [0, 0, 0], o = {}) => ({ flat: pts, c, at, ...o });
const plain = (pts, c, at = [0, 0, 0], ry = 0) => ({ panel: { plain: pts, c }, at, ry });
const quad = (corners, c) => ({ quad: corners, c });
const model = (parts) => ({ profile: PROFILE, parts });

// ---- drawings --------------------------------------------------------------------------------------------------------

const BUCKET = { name: 'bucket', w: 0.22, h: 0.18, ops: [['fill', RED], ['poly', [[-0.07, 0], [0.07, 0], [0.09, 0.14], [-0.09, 0.14]]], ['fill', shade(RED, -0.3), 'print'], ['rect', -0.09, 0.12, 0.18, 0.02]] };
const SPADE = { name: 'spade', w: 0.12, h: 0.26, ops: [['fill', BLUE], ['rect', -0.012, 0.06, 0.024, 0.18], ['poly', [[-0.05, 0], [0.05, 0], [0.04, 0.08], [-0.04, 0.08]]]] };
// the spring: a coil drawn on two slotted cards
const COIL = { name: 'coil', w: 0.2, h: 0.3, ops: [['fill', IRON], ['rect', -0.08, 0, 0.16, 0.03], ['rect', -0.012, 0, 0.024, 0.28], // the spine ties the coils into one card
  ...[0, 1, 2, 3, 4].map((k) => ['poly', [[-0.07, 0.03 + k * 0.05], [0.07, 0.06 + k * 0.05], [0.07, 0.085 + k * 0.05], [-0.07, 0.055 + k * 0.05]]])] };
// the horse: its side on a card along x
const HORSE = { name: 'horse', w: 0.8, h: 0.5, ops: [
  ['fill', RED], ['ell', 0, 0.12, 0.22, 0.1], ['poly', [[0.14, 0.14], [0.26, 0.34], [0.34, 0.32], [0.24, 0.1]]], ['ell', 0.32, 0.34, 0.08, 0.05], // body, neck, head
  ['fill', YELLOW], ['poly', [[0.22, 0.36], [0.2, 0.3], [0.16, 0.18], [0.2, 0.18], [0.26, 0.3]]], // the mane
  ['fill', '#2a1608', 'print'], ['ell', 0.33, 0.36, 0.012, 0.012],
  ['fill', BLUE], ['rect', -0.04, 0.2, 0.12, 0.05, 0.02], ['rect', 0.2, 0.24, 0.02, 0.1], // the saddle, a handle
] };
/** The playhouse's front (with its door) or back (with a window): a gable wall of boards. */
const houseWall = (door, W = 0.6) => ({ name: door ? 'house front' : 'house back', w: W + 0.05, h: 0.7, ops: [
  ['fill', YELLOW], ['poly', [[-W / 2, 0], [W / 2, 0], [W / 2, 0.42], [0, 0.66], [-W / 2, 0.42]]],
  ['fill', shade(YELLOW, -0.25), 'print'], ...[1, 2, 3, 4].map((k) => ['rect', -W / 2, k * 0.09, W, 0.008]), // the boards
  ['fill', door ? BLUE : '#3b4653', 'print'], door ? ['rect', -0.09, 0, 0.18, 0.32, 0.06] : ['rect', -0.1, 0.18, 0.2, 0.14],
  ...(door ? [] : [['fill', '#fbf6ea', 'print'], ['rect', -0.005, 0.18, 0.01, 0.14], ['rect', -0.1, 0.245, 0.2, 0.01]]),
] });
const CASTLE = { name: 'stern castle', w: 1.25, h: 0.55, ops: [['fill', shade(HULL, 0.1)], ['rect', -0.6, 0, 1.2, 0.5], ['fill', '#e8b93a', 'print'], ...[-0.4, -0.1, 0.2].map((x) => ['rect', x, 0.22, 0.18, 0.14, 0.03])] };
const SAIL = { name: 'torn sail', w: 1.05, h: 0.9, ops: [['fill', '#efe6cf'], ['poly', [[-0.5, 0], [0.5, 0.06], [0.42, 0.8], [0.1, 0.6], [-0.15, 0.85], [-0.46, 0.7]]]] };

// ---- the models ------------------------------------------------------------------------------------------------------

/** A swing-like frame: A-frames at ±x and a top bar. */
const frame = (x, col, bar) => [-x, x].flatMap((xx) => [pole([xx, 0, 0.42], [xx, 1, 0], 0.07, col), pole([xx, 0, -0.42], [xx, 1, 0], 0.07, col)]).concat([pole([-bar, 0.98, 0], [bar, 0.98, 0], 0.08, col)]);

const TOP = 0.55; // the slide's deck
const CHUTE = Math.hypot(TOP, 1.0);
const S = 0.38; // the climbing frame's grid
const CLIMB = [RED, BLUE, YELLOW, GREEN];
const W = 0.6; // the playhouse

/** A fuselage-like tube, its faces cards. */
const tube = (rings, c, o = {}) => ({ tube: rings, c, ...o });

export const PLAYGROUND = {
  swings: model([
    ...frame(0.8, RED, 0.86),
    ...[[-0.36, YELLOW], [0.36, BLUE]].flatMap(([x, col]) => [ // two seats on chains
      pole([x - 0.12, 0.98, 0], [x - 0.12, 0.3, 0], 0.018, IRON),
      pole([x + 0.12, 0.98, 0], [x + 0.12, 0.3, 0], 0.018, IRON),
      flat(rect(0.32, 0.12, -0.06), col, [x, 0.3, 0]),
    ]),
  ]),
  basketswing: model([
    ...frame(0.75, GREEN, 0.8),
    ...[[-0.18, 0.18], [0.18, 0.18], [-0.18, -0.18], [0.18, -0.18]].map(([x, z]) => pole([x * 0.6, 0.98, 0], [x, 0.3, z], 0.016, IRON)),
    flat(circle(0.3), ORANGE, [0, 0.3, 0]),
    flat(circle(0.2), shade(ORANGE, -0.25), [0, 0.31, 0]),
  ]),
  slide: model([
    ...[[-0.2, -0.45], [0.2, -0.45], [-0.2, -0.05], [0.2, -0.05]].map(([x, z]) => pole([x, 0, z], [x, TOP + 0.42, z], 0.06, BLUE)), // the tower's posts
    flat(rect(0.46, 0.46, -0.48), WOOD, [0, TOP, 0]),
    // the roof: two cards meeting at a ridge
    ...[-1, 1].map((s) => ({ group: [flat(rect(0.36, 0.56, -0.28), RED)], at: [s * 0.13, TOP + 0.52, -0.25], rotate: [0, 0, s * -0.75] })),
    // the ladder at the back: two rails and rungs
    pole([-0.15, 0, -0.85], [-0.15, TOP, -0.47], 0.04, BLUE),
    pole([0.15, 0, -0.85], [0.15, TOP, -0.47], 0.04, BLUE),
    ...[1, 2, 3, 4].map((k) => { const f = k / 5; return pole([-0.15, TOP * f, -0.85 + 0.38 * f], [0.15, TOP * f, -0.85 + 0.38 * f], 0.03, YELLOW); }),
    // the chute down the front, with its sides
    { group: [
      flat(rect(0.34, CHUTE), YELLOW, [0, 0, 0], { tilt: Math.PI }),
      ...[-1, 1].map((s) => plain([[0, 0], [CHUTE, 0], [CHUTE, 0.08], [0, 0.1]], ORANGE, [s * 0.17, 0, 0], -Math.PI / 2)),
    ], at: [0, TOP, -0.03], rotate: [Math.atan2(TOP, 1.0), 0, 0] },
  ]),
  climber: model([
    ...[-S, 0, S].flatMap((x) => [-S, 0, S].filter((z) => x !== 0 || z !== 0).map((z) => pole([x, 0, z], [x, 0.78, z], 0.05, CLIMB[(Math.round(x / S) + Math.round(z / S) + 4) % 4]))),
    ...[0.26, 0.52, 0.78].flatMap((y) => [
      ...[-S, 0, S].map((z) => pole([-S, y, z], [S, y, z], 0.04, y === 0.78 ? RED : BLUE)),
      ...[-S, 0, S].map((x) => pole([x, y, -S], [x, y, S], 0.04, y === 0.78 ? RED : YELLOW)),
    ]),
  ]),
  sandpit: model([
    flat(rect(0.9, 0.9, -0.45), SAND, [0, 0.02, 0]),
    ...[[0, 0.45, 0], [0, -0.45, 0], [0.45, 0, Math.PI / 2], [-0.45, 0, Math.PI / 2]].map(([x, z, ry]) => plain(rect(0.96, 0.1), WOOD, [x, 0, z], ry)),
    { panel: BUCKET, at: [0.2, 0.02, 0.1], ry: 0.4 }, // a bucket and a spade
    { panel: SPADE, at: [-0.15, 0.02, -0.1], ry: -0.6 },
  ]),
  springy: model([
    { panel: COIL }, { panel: COIL, ry: Math.PI / 2 },
    { panel: HORSE, at: [0, 0.2, 0] },
    plain(rect(0.14, 0.18), RED, [0.02, 0.24, 0], Math.PI / 2), // its narrow front
  ]),
  seesaw: model([
    // the pivot: two triangles slotted
    plain([[-0.12, 0], [0.12, 0], [0, 0.22]], GREEN), plain([[-0.12, 0], [0.12, 0], [0, 0.22]], GREEN, [0, 0, 0], Math.PI / 2),
    // the plank, tilted, with its handles and seats
    { group: [
      flat(rect(1.5, 0.12, -0.06), YELLOW),
      ...[-1, 1].flatMap((s) => [
        pole([s * 0.58, 0, 0], [s * 0.58, 0.16, 0], 0.03, RED),
        pole([s * 0.58, 0.16, -0.08], [s * 0.58, 0.16, 0.08], 0.03, RED),
        flat(rect(0.2, 0.14, -0.07), RED, [s * 0.68, 0.012, 0]),
      ]),
    ], at: [0, 0.22, 0], rotate: [0, 0, 0.18] },
  ]),
  roundabout: model([
    pole([0, 0, 0], [0, 0.32, 0], 0.06, IRON),
    flat(circle(0.5, 24), RED, [0, 0.1, 0]),
    ...[0, 1, 2, 3].flatMap((k) => { // painted segments on the disc, and the rails
      const a = (k / 4) * Math.PI * 2;
      return [
        flat([[0, 0], [Math.cos(a) * 0.48, Math.sin(a) * 0.48], [Math.cos(a + 0.78) * 0.48, Math.sin(a + 0.78) * 0.48]], YELLOW, [0, 0.112, 0]),
        pole([Math.cos(a) * 0.05, 0.32, Math.sin(a) * 0.05], [Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42], 0.03, BLUE),
      ];
    }),
  ]),
  playhouse: model([
    { panel: houseWall(true), at: [0, 0, W / 2] },
    { panel: houseWall(false), at: [0, 0, -W / 2], ry: Math.PI },
    ...[-1, 1].flatMap((s) => [
      plain(rect(W, 0.42), shade(YELLOW, -0.08), [s * W / 2, 0, 0], Math.PI / 2),
      { group: [flat(rect(0.46, W + 0.12, -(W + 0.12) / 2), RED)], at: [s * (W / 4 + 0.02), 0.55, 0], rotate: [0, 0, s * -0.68] },
    ]),
  ]),

  // ---- the Bermuda Triangle in Nørrebroparken (MONSTRUM): a plane crashed in three pieces, and a shipwreck ----------
  // the plane's front: its fuselage nose-down in the bark, the cockpit's canopy, the propeller, one wing still on
  'plane-nose': model([{ group: [
    tube([[0, 0.42, 0.4], [1.0, 0.42, 0.42], [1.55, 0.34, 0.33], [1.9, 0.16, 0.16]], PLANE, { cap: true }),
    quad([[-0.22, 0.36, 0.6], [0.22, 0.36, 0.6], [0.16, 0.56, 1.05], [-0.16, 0.56, 1.05]], '#2f4150'),
    quad([[-0.16, 0.56, 1.05], [0.16, 0.56, 1.05], [0.22, 0.38, 1.3], [-0.22, 0.38, 1.3]], '#3c5466'),
    tube([[1.9, 0.12, 0.12], [2.08, 0.04, 0.04]], '#c8c3b8', { cap: true }), // the spinner, and two blades crossed
    quad([[-0.05, -0.7, 1.98], [0.05, -0.7, 1.98], [0.05, 0.7, 1.98], [-0.05, 0.7, 1.98]], '#2b2a28'),
    quad([[-0.7, -0.05, 1.99], [0.7, -0.05, 1.99], [0.7, 0.05, 1.99], [-0.7, 0.05, 1.99]], '#2b2a28'),
    quad([[0.4, -0.12, 0.55], [1.9, -0.6, 0.75], [1.9, -0.6, 1.15], [0.4, -0.12, 1.3]], PLANE), // the wing still on, its tip in the ground
    quad([[0.4, -0.13, 1.3], [1.9, -0.61, 1.15], [1.9, -0.61, 0.75], [0.4, -0.13, 0.55]], shade(PLANE, -0.18)),
  ], at: [0, 0.46, 0], rotate: [0.22, 0, 0] }]), // nose down into the ground
  // a wing torn off, lying tilted: you balance along it
  'plane-wing': model([{ group: [
    quad([[-1.3, 0, 0.38], [1.3, 0, 0.26], [1.3, 0, -0.22], [-1.3, 0, -0.42]], PLANE),
    quad([[-1.3, -0.02, -0.38], [1.3, -0.02, -0.26], [1.3, -0.02, 0.22], [-1.3, -0.02, 0.42]], shade(PLANE, -0.2)),
    quad([[-1.3, -0.02, 0.42], [1.3, -0.02, 0.22], [1.3, 0, 0.22], [-1.3, 0, 0.42]], shade(PLANE, -0.1)),
    flat(circle(0.16, 14), '#f2efe6', [0.7, 0.004, 0]), // the roundel on its top
    flat(circle(0.08, 12), '#c4523a', [0.7, 0.006, 0]),
  ], at: [0, 0.2, 0], rotate: [0, 0, 0.28] }]),
  // the tail: the fuselage's back end, its fin and tailplane, settled on its side a little
  'plane-tail': model([{ group: [
    tube([[0, 0.36, 0.36], [0.9, 0.26, 0.28], [1.5, 0.1, 0.14, 0.1]], PLANE),
    quad([[0, 0.2, 1.0], [0, 0.2, 1.5], [0, 0.95, 1.55], [0, 0.85, 1.2]], PLANE),
    quad([[0, 0.85, 1.2], [0, 0.95, 1.55], [0, 0.2, 1.5], [0, 0.2, 1.0]], shade(PLANE, -0.1)),
    quad([[0.08, 0.12, 1.15], [0.75, 0.1, 1.3], [0.75, 0.1, 1.5], [0.08, 0.12, 1.5]], PLANE),
    quad([[-0.08, 0.12, 1.5], [-0.75, 0.1, 1.5], [-0.75, 0.1, 1.3], [-0.08, 0.12, 1.15]], PLANE),
  ], at: [0, 0.36, 0], rotate: [-0.08, 0, 0.12] }]),
  // the shipwrecked galleon: a dark wooden hull listing in the bark, a deck, the high stern, a broken mast with a torn
  // sail (its slide stands at the stern: a slide piece)
  galleon: model([{ group: [
    tube([[-1.9, 0.62, 0.45, 0.45], [-1.0, 0.7, 0.55, 0.45], [0.6, 0.68, 0.55, 0.45], [1.5, 0.46, 0.45, 0.5], [2.1, 0.08, 0.3, 0.58]], HULL, { shade: -0.18 }),
    flat([[-0.6, -1.85], [0.6, -1.85], [0.62, 0.6], [0.4, 1.5], [0, 2.05], [-0.4, 1.5], [-0.62, 0.6]].map(([x, z]) => [x, -z]), '#8a6a45', [0, 0.86, 0]),
    { panel: CASTLE, at: [0, 0.86, -1.86], ry: Math.PI }, // the stern castle: a raised box with windows
    { panel: CASTLE, at: [0, 0.86, -1.1] },
    ...[-1, 1].map((s) => plain(rect(0.76, 0.5), shade(HULL, 0.05), [s * 0.6, 0.86, -1.48], Math.PI / 2)),
    flat(rect(1.22, 0.78, -0.39), '#8a6a45', [0, 1.36, -1.48]),
    pole([0, 0.86, 0.4], [0.06, 2.3, 0.36], 0.08, '#4a3020'), // the mast, snapped, and what is left of its sail
    { panel: SAIL, at: [0.04, 1.3, 0.42] },
  ], rotate: [0, 0, -0.1] }]), // listing
  // ---- Guldberg Byplads: low hills of sand-coloured rubber on the old street, with round holes to look into ----------
  hill: model([
    // terraced like a contour model: each layer a little smaller and higher, its edge so the step reads from the side
    ...[[1.25, 0.8, 0], [1.08, 0.68, 0.09], [0.86, 0.54, 0.18], [0.6, 0.38, 0.26]].flatMap(([rx, rz, y], k) => {
      const e = ellipse(rx, rz);
      return [
        flat(e, shade(RUBBER, -0.06 + k * 0.04), [0, y + 0.02, 0]),
        ...e.map((a, i) => { const b = e[(i + 1) % e.length]; return quad([[a[0], y + 0.02, a[1]], [b[0], y + 0.02, b[1]], [b[0], Math.max(0, y - 0.07), b[1]], [a[0], Math.max(0, y - 0.07), a[1]]], shade(RUBBER, -0.2)); }),
      ];
    }),
    // round holes, dark, to peer into
    ...[[-0.55, 0.1, 0.11], [0.15, -0.15, 0.13], [0.62, 0.22, 0.09], [-0.1, 0.35, 0.08]].map(([x, z, r]) => flat(circle(r, 14), '#3a2a1c', [x, 0.3 - Math.hypot(x / 1.25, z / 0.8) * 0.2, z])),
  ]),
  // a white tent of stretched cloth on a pole: shade on the square
  tent: model([
    ...[0, 1, 2, 3, 4, 5].flatMap((k) => {
      const [a0, a1, R] = [(k / 6) * 2 * Math.PI, ((k + 1) / 6) * 2 * Math.PI, 0.95];
      return [
        quad([[Math.cos(a1) * R, 0.35, Math.sin(a1) * R], [Math.cos(a0) * R, 0.35, Math.sin(a0) * R], [0, 1.45, 0]], k % 2 ? TENT : shade(TENT, -0.06)),
        pole([Math.cos(a0) * R, 0, Math.sin(a0) * R], [Math.cos(a0) * R, 0.36, Math.sin(a0) * R], 0.025, STEEL),
      ];
    }),
    pole([0, 0, 0], [0, 1.45, 0], 0.04, STEEL),
  ]),

  // ---- Superkilen's Red Square (core/sites/red-square/): the things brought from round the world --------------------
  // the elephant slide from Chernobyl: a grey elephant whose trunk is the slide, a ladder up its back
  elephant: model([
    tube([[-0.55, 0.2, 0.22, 0.5], [-0.3, 0.3, 0.32, 0.52], [0.15, 0.3, 0.34, 0.54], [0.42, 0.22, 0.28, 0.6]], ELEPHANT, { cap: true, shade: -0.12 }),
    tube([[0.4, 0.2, 0.22, 0.74], [0.62, 0.16, 0.2, 0.74]], ELEPHANT, { cap: true }), // the head
    ...[-1, 1].map((s) => plain(ellipse(0.17, 0.2), shade(ELEPHANT, -0.18), [s * 0.2, 0.68, 0.48], s * 0.5)), // the ears
    ...[[-0.15, -0.38], [0.15, -0.38], [-0.15, 0.28], [0.15, 0.28]].map(([x, z]) => pole([x, 0, z], [x, 0.42, z], 0.12, ELEPHANT)), // the legs
    ...[-1, 1].map((s) => flat(circle(0.03, 8), '#2a2622', [s * 0.15, 0.78, 0.74])), // the eyes
    // the trunk: the slide, down to the ground in front
    { group: [
      flat(rect(0.2, 0.86), shade(ELEPHANT, 0.08), [0, 0, 0], { tilt: Math.PI }),
      ...[-1, 1].map((s) => plain([[0, 0], [0.86, 0], [0.86, 0.06], [0, 0.07]], shade(ELEPHANT, -0.1), [s * 0.1, 0, 0], -Math.PI / 2)),
    ], at: [0, 0.66, 0.72], rotate: [0.8, 0, 0] },
    pole([-0.1, 0, -0.85], [-0.1, 0.62, -0.5], 0.035, IRON), // the ladder up its back
    pole([0.1, 0, -0.85], [0.1, 0.62, -0.5], 0.035, IRON),
    ...[1, 2, 3, 4].map((k) => { const f = k / 5; return pole([-0.1, 0.62 * f, -0.85 + 0.35 * f], [0.1, 0.62 * f, -0.85 + 0.35 * f], 0.025, IRON); }),
  ]),
  // an outdoor gym station: a pull-up bar on two posts, and a low bar for dips
  fitness: model([
    pole([-0.28, 0, 0], [-0.28, 0.5, 0], 0.06, STEEL), pole([0.28, 0, 0], [0.28, 0.5, 0], 0.06, STEEL),
    pole([-0.3, 0.48, 0], [0.3, 0.48, 0], 0.04, IRON),
    pole([-0.1, 0, 0.22], [-0.1, 0.24, 0.22], 0.05, STEEL), pole([0.1, 0, 0.22], [0.1, 0.24, 0.22], 0.05, STEEL),
    pole([-0.1, 0.24, 0.12], [-0.1, 0.24, 0.32], 0.035, IRON), pole([0.1, 0.24, 0.12], [0.1, 0.24, 0.32], 0.035, IRON),
  ]),
  // the Thai boxing ring: a raised blue floor, red and blue corner posts, three white ropes
  'boxing-ring': model([
    flat(rect(1.3, 1.3, -0.65), RING_FLOOR, [0, 0.1, 0]),
    ...[[0, 0.65, 0], [0, -0.65, 0], [0.65, 0, Math.PI / 2], [-0.65, 0, Math.PI / 2]].map(([x, z, ry]) => plain(rect(1.32, 0.1), shade(RING_FLOOR, -0.3), [x, 0, z], ry)),
    ...[[-1, -1, RED], [1, -1, BLUE], [1, 1, RED], [-1, 1, BLUE]].map(([sx, sz, c]) => pole([sx * 0.62, 0, sz * 0.62], [sx * 0.62, 0.5, sz * 0.62], 0.06, c)),
    ...[0.22, 0.33, 0.44].flatMap((y) => [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]
      .map(([ax, az, bx, bz]) => pole([ax * 0.62, y, az * 0.62], [bx * 0.62, y, bz * 0.62], 0.018, '#f4f1ea'))),
  ]),
  // the Jamaican sound system: a wall of speaker boxes, their cones painted on
  'sound-system': model([
    ...[[-0.3, 0, 0.34], [0.06, 0, 0.34], [-0.25, 0.32, 0.3], [0.05, 0.32, 0.3], [-0.1, 0.6, 0.24]].flatMap(([x, y, w]) => [
      plain(rect(w, w - 0.02), '#2b2826', [x + w / 2, y, 0.15]),
      plain(rect(w, w - 0.02), '#24211f', [x + w / 2, y, -0.15], Math.PI),
      plain(rect(0.3, w - 0.02), '#3a3532', [x, y, 0], -Math.PI / 2),
      plain(rect(0.3, w - 0.02), '#3a3532', [x + w, y, 0], Math.PI / 2),
      flat(rect(w, 0.3, -0.15), '#4a4440', [x + w / 2, y + w - 0.02, 0]),
      { panel: { plain: circle(w * 0.32, 14).map(([a, b]) => [a, b + w * 0.48]), c: '#8c8780' }, at: [x + w / 2, y, 0.152] },
      { panel: { plain: circle(w * 0.12, 10).map(([a, b]) => [a, b + w * 0.48]), c: '#d9c24a' }, at: [x + w / 2, y, 0.154] },
    ]),
  ]),
};

/** Every kind of playground equipment there is a model for. */
export const PLAYGROUND_KINDS = Object.keys(PLAYGROUND);
