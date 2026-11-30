/**
 * Parked cars (core/plan/parking.js), two ways at once so they read from any angle:
 *   - from above, printed on the street (ground-neighbourhood.js calls printCars): body, roof, windscreens, wheels,
 *     so from the higher zooms, where pieces aren't built, a street lined with cars looks lined with cars
 *   - near the walker, a little paper car built up from four cut cards: the two side views (wheels in their arches
 *     with hub caps, windows, door seams and handles, bumpers, a mirror), the bonnet-and-boot top and the roof
 * Five kinds of car (hatchback, estate, saloon, small car, van: SHAPES) in the common colours; which kind stands in a
 * space comes from the spot, so its piece and its print agree. One set of prints per kind and colour, made the first
 * time one stands; every car of that look is a copy.
 */
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';

const D = P2.draw2;
/** The colours cars come in round here (white and greys most). paint (0-8) picks one. */
export const CAR_COLOURS = ['#f1efe8', '#c9cbcc', '#8d9196', '#2f3236', '#2c4a6e', '#b33a2c', '#8fb3c9', '#4f6b4c', '#e8e2d0'];
const GLASS = '#a8bcc4';
const TYRE = '#26231f';
const TRIM = '#3a3836'; // bumpers, mirrors, roof rails
const HUB = '#cfd2d2';

/**
 * The kinds of car, each 1 unit long (front to +x), y up from the street: cabin = its side outline above the body
 * (BODY high), span = where the cabin stands seen from above, roof = the roof's height, windows = the side windows,
 * doors = where the door seams fall, share = how common it is. Vans come only in work colours.
 */
const BODY = 0.2;
export const SHAPES = {
  hatchback: { share: 34, roof: 0.335, span: [-0.4, 0.12], cabin: [[-0.45, BODY], [-0.39, 0.335], [0.08, 0.335], [0.26, BODY]],
    windows: [[[-0.4, 0.215], [-0.35, 0.315], [-0.14, 0.315], [-0.14, 0.215]], [[-0.11, 0.215], [-0.11, 0.315], [0.07, 0.315], [0.2, 0.215]]], doors: [-0.125, 0.22] },
  estate: { share: 24, roof: 0.33, span: [-0.46, 0.1], rails: true, cabin: [[-0.49, BODY], [-0.47, 0.33], [0.06, 0.33], [0.25, BODY]],
    windows: [[[-0.45, 0.215], [-0.44, 0.31], [-0.3, 0.31], [-0.3, 0.215]], [[-0.27, 0.215], [-0.27, 0.31], [-0.08, 0.31], [-0.08, 0.215]], [[-0.05, 0.215], [-0.05, 0.31], [0.05, 0.31], [0.19, 0.215]]], doors: [-0.285, -0.065, 0.2] },
  saloon: { share: 18, roof: 0.32, span: [-0.3, 0.1], cabin: [[-0.37, BODY], [-0.26, 0.32], [0.04, 0.32], [0.23, BODY]],
    windows: [[[-0.31, 0.215], [-0.24, 0.3], [-0.1, 0.3], [-0.1, 0.215]], [[-0.07, 0.215], [-0.07, 0.3], [0.03, 0.3], [0.17, 0.215]]], doors: [-0.085, 0.2] },
  small: { share: 14, roof: 0.36, span: [-0.42, 0.16], cabin: [[-0.47, BODY], [-0.43, 0.36], [0.1, 0.36], [0.32, BODY]],
    windows: [[[-0.42, 0.22], [-0.39, 0.34], [-0.12, 0.34], [-0.12, 0.22]], [[-0.09, 0.22], [-0.09, 0.34], [0.09, 0.34], [0.25, 0.22]]], doors: [-0.105, 0.26] },
  van: { share: 10, roof: 0.44, span: [-0.49, 0.2], van: true, cabin: [[-0.5, BODY], [-0.5, 0.44], [0.2, 0.44], [0.38, 0.23], [0.38, BODY]],
    windows: [[[0.05, 0.25], [0.05, 0.4], [0.19, 0.4], [0.32, 0.25]]], doors: [-0.42, 0.02, 0.3] },
};
const SHAPE_NAMES = Object.keys(SHAPES);
const WORK_COLOURS = [0, 1, 3, 4]; // white, silver, black, navy: what vans come in
/** A stripe along a van's side, by colour (a firm's livery), or none. */
const LIVERY = { 0: '#c4523a', 1: '#2c4a6e', 4: '#e8b93a' };

const hash = (x, z) => { const h = Math.sin(Math.round(x * 10) * 12.9898 + Math.round(z * 10) * 78.233) * 43758.5453; return h - Math.floor(h); };
/** Which kind of car stands here: the same for its piece and its print on the street (from its spot, so it never changes). */
export function shapeOf(c) {
  let u = hash(c.x, c.z) * 100;
  for (const name of SHAPE_NAMES) { u -= SHAPES[name].share; if (u < 0) return name; }
  return 'hatchback';
}
/** The car's colour index: a van in a colour vans don't come in takes the nearest work colour. */
export function colourOf(c, shape = shapeOf(c)) {
  const i = c.paint % CAR_COLOURS.length;
  return SHAPES[shape].van && !WORK_COLOURS.includes(i) ? WORK_COLOURS[i % WORK_COLOURS.length] : i;
}

/** The side view, 1 unit long (front to the right), its print. Scaled by the car's length. */
export function carSide(colour, S, ci) {
  const dark = P2.shade(colour, -0.35);
  return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(colour);
    D.rect(g, -0.5, 0.055, 1.0, BODY - 0.045, 0.045); // the body
    D.poly(g, S.cabin); // the cabin (a van's box)
    g.fillStyle = ink(TRIM);
    D.rect(g, -0.515, 0.05, 0.06, 0.06, 0.02); // bumpers
    D.rect(g, 0.455, 0.05, 0.06, 0.06, 0.02);
    const [mx] = S.cabin[S.cabin.length - (S.van ? 2 : 1)];
    D.poly(g, [[mx - 0.03, BODY - 0.005], [mx - 0.02, BODY + 0.035], [mx + 0.025, BODY + 0.03], [mx + 0.02, BODY - 0.005]]); // the mirror
    if (S.rails) D.rect(g, -0.45, S.roof - 0.005, 0.46, 0.018, 0.006);
    for (const x of [-0.31, 0.31]) { // the wheels in their arches
      g.fillStyle = ink(P2.shade(colour, -0.55), 'print');
      D.ell(g, x, 0.08, 0.095, 0.09);
      g.fillStyle = ink(TYRE);
      D.ell(g, x, 0.075, 0.075, 0.075);
      g.fillStyle = ink(HUB, 'print');
      D.ell(g, x, 0.075, 0.042, 0.042);
      g.fillStyle = ink('#8d9196', 'print');
      D.ell(g, x, 0.075, 0.013, 0.013);
    }
    g.fillStyle = ink(GLASS, 'print');
    for (const w of S.windows) D.poly(g, w);
    if (S.van) D.poly(g, [[0.33, 0.245], [0.37, 0.245], [0.37, 0.235], [0.33, 0.235]]);
    g.fillStyle = ink(dark, 'print');
    D.rect(g, -0.48, 0.135, 0.96, 0.01); // the crease along the side
    for (const x of S.doors) D.rect(g, x, 0.07, 0.008, (S.van ? S.roof - 0.02 : 0.24) - 0.07); // door seams
    for (const x of S.doors.slice(1)) D.rect(g, x - 0.06, 0.165, 0.035, 0.012, 0.004); // handles
    if (S.van && LIVERY[ci]) { g.fillStyle = ink(LIVERY[ci], 'print'); D.rect(g, -0.49, 0.25, 0.52, 0.045); }
    g.fillStyle = ink('#f3e2a0', 'print');
    D.rect(g, 0.46, 0.15, 0.04, 0.03, 0.01); // head and tail lights
    g.fillStyle = ink('#b8382a', 'print');
    D.rect(g, -0.5, 0.15, 0.035, 0.03, 0.01);
  }, { w: 1.1, h: S.roof + 0.04, res: 140, name: 'car' });
}

/** A car 1 unit long: its width. */
const W = 0.41;

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** The top of the body, seen from above (front to +x): bonnet and boot in the colour, glass where the cabin stands. */
const topPaint = (colour, S) => (P) => {
  P.draw((g) => {
    g.fillStyle = colour;
    g.fillRect(-0.5, -W / 2, 1, W);
    g.fillStyle = GLASS;
    g.fillRect(S.span[0], -W * 0.42, S.span[1] - S.span[0], W * 0.84);
    g.fillStyle = P2.shade(colour, -0.25);
    g.fillRect(0.3, -W * 0.4, 0.012, W * 0.8); // the bonnet's edge
    g.fillStyle = '#f3e2a0';
    g.fillRect(0.47, -W * 0.42, 0.03, W * 0.16); // headlights
    g.fillRect(0.47, W * 0.26, 0.03, W * 0.16);
  });
  P.innerShade(P2.shade(colour, -0.6), { alpha: 0.25, blurPx: 5 });
};
const roofPaint = (colour, S) => (P) => {
  P.gradient(P2.shade(colour, 0.06), P2.shade(colour, -0.1), 0.5);
  if (S.rails) P.draw((g) => { g.fillStyle = TRIM; g.fillRect(S.span[0], -W * 0.4, S.span[1] - S.span[0], 0.012); g.fillRect(S.span[0], W * 0.39, S.span[1] - S.span[0], 0.012); });
  P.innerShade(P2.shade(colour, -0.6), { alpha: 0.25, blurPx: 4 });
};

/**
 * The paper cars to copy, one per kind and colour, each made the first time a car of it stands: get(i) is a THREE.Group
 * standing on y = 0, 1 unit long along x, front to +x; lookOf(car) says which i a parked car is.
 */
export function createCarTemplates(H) {
  const looks = [];
  for (const shape of SHAPE_NAMES) CAR_COLOURS.forEach((_, ci) => { if (!SHAPES[shape].van || WORK_COLOURS.includes(ci)) looks.push({ shape, ci }); });
  const index = new Map(looks.map((l, i) => [`${l.shape}|${l.ci}`, i]));
  const made = new Map();
  function make({ shape, ci }) {
    const S = SHAPES[shape];
    const c = CAR_COLOURS[ci];
    const [sidePts, sidePaint] = carSide(c, S, ci);
    const topPts = rect(-0.5, -W / 2, 0.5, W / 2);
    const roofPts = rect(S.span[0] + 0.03, -W * 0.4, S.span[1] - 0.05, W * 0.4);
    const opts = { paper: H.paper, thickness: 0.025, edgeWidth: 0.02, folds: [] };
    const sideMat = H.printed(sidePts, sidePaint, { res: 0.8 });
    const topMat = H.printed(topPts, topPaint(c, S), { res: 0.8 });
    const roofMat = H.printed(roofPts, roofPaint(c, S), { res: 0.6 });
    const g = new THREE.Group();
    for (const side of [1, -1]) { // the side views, facing out
      const m = makeCard(sidePts, { ...opts, materials: sideMat, folds: ['bottom'] });
      m.position.z = (side * W) / 2;
      if (side < 0) m.rotation.y = Math.PI;
      if (side < 0) m.scale.x = -1; // so its front is still at +x
      g.add(m);
    }
    const top = makeCard(topPts, { ...opts, materials: topMat });
    top.rotation.x = -Math.PI / 2;
    top.position.y = BODY;
    const roof = makeCard(roofPts, { ...opts, materials: roofMat });
    roof.rotation.x = -Math.PI / 2;
    roof.position.y = S.roof;
    g.add(top, roof);
    return g;
  }
  return {
    count: looks.length,
    looks,
    get(i) { if (!made.has(i)) made.set(i, make(looks[i])); return made.get(i); },
    lookOf(car) { const shape = shapeOf(car); return index.get(`${shape}|${colourOf(car, shape)}`); },
  };
}

/**
 * The cars seen from above, printed on the ground: { g, X, Z, ppu } is the ground print's canvas and projection;
 * cars [{ x, z, yaw, len, wid, paint }] (units, yaw = heading).
 */
export function printCars({ g, X, Z, ppu }, cars) {
  for (const c of cars) {
    const S = SHAPES[shapeOf(c)];
    const colour = CAR_COLOURS[colourOf(c)];
    g.save();
    g.translate(X(c.x), Z(c.z));
    g.rotate(c.yaw);
    g.scale(ppu, ppu);
    const [L, W] = [c.len, c.wid];
    g.fillStyle = 'rgba(40, 30, 20, 0.28)'; // its shadow, a little to the south-east (the light is from the north-west)
    g.beginPath(); g.roundRect(-L / 2 + 0.03, -W / 2 + 0.04, L, W, W * 0.25); g.fill();
    g.fillStyle = TYRE;
    for (const [u, v] of [[-0.31, -1], [0.31, -1], [-0.31, 1], [0.31, 1]]) g.fillRect(u * L - L * 0.07, v * (W / 2) - W * 0.06 - (v > 0 ? W * 0.02 : -W * 0.02) - W * 0.03, L * 0.14, W * 0.12);
    g.fillStyle = colour;
    g.beginPath(); g.roundRect(-L / 2, -W / 2, L, W, W * 0.28); g.fill();
    const [s0, s1] = S.span;
    g.fillStyle = GLASS; // windscreen, roof, rear window (front to +x), where this kind of car has its cabin
    g.fillRect(L * (s1 - 0.08), -W * 0.38, L * 0.12, W * 0.76);
    if (!S.van) g.fillRect(L * s0, -W * 0.36, L * 0.08, W * 0.72);
    g.fillStyle = P2.shade(colour, -0.12);
    g.fillRect(L * (S.van ? s0 : s0 + 0.08), -W * 0.4, L * (s1 - 0.08 - (S.van ? s0 : s0 + 0.08)), W * 0.8); // the roof
    g.restore();
  }
}
