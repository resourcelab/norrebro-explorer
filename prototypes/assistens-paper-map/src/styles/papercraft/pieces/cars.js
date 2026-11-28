/**
 * Parked cars (core/plan/parking.js), two ways at once so they read from any angle:
 *   - from above, printed on the street (ground-neighbourhood.js calls printCars): body, roof, windscreens, wheels,
 *     so from the higher zooms, where pieces aren't built, a street lined with cars looks lined with cars
 *   - near the walker, a little paper car built up from four cut cards: the two side views (a hatchback in one of
 *     the common car colours, wheels, windows), the bonnet-and-boot top and the cabin roof, lying flat on top
 * One set of prints per colour, made once; every car of that colour is a copy (no new prints).
 */
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';

const D = P2.draw2;
/** The colours cars come in round here (white and greys most). paint (0-8) picks one. */
export const CAR_COLOURS = ['#f1efe8', '#c9cbcc', '#8d9196', '#2f3236', '#2c4a6e', '#b33a2c', '#8fb3c9', '#4f6b4c', '#e8e2d0'];
const GLASS = '#a8bcc4';
const TYRE = '#26231f';

/** The side view, 1 unit long (front to the right), its print. Scaled by the car's length. */
function carSide(colour) {
  return P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(TYRE);
    D.ell(g, -0.31, 0.075, 0.075, 0.075); // wheels
    D.ell(g, 0.31, 0.075, 0.075, 0.075);
    g.fillStyle = ink(colour);
    D.rect(g, -0.5, 0.06, 1.0, 0.15, 0.05); // the body
    D.poly(g, [[-0.42, 0.2], [-0.34, 0.33], [0.1, 0.33], [0.26, 0.2]]); // the cabin
    g.fillStyle = ink(GLASS, 'print');
    D.poly(g, [[-0.37, 0.215], [-0.31, 0.31], [-0.1, 0.31], [-0.1, 0.215]]); // windows
    D.poly(g, [[-0.07, 0.215], [-0.07, 0.31], [0.08, 0.31], [0.2, 0.215]]);
    g.fillStyle = ink(P2.shade(colour, -0.35), 'print');
    D.rect(g, -0.48, 0.13, 0.96, 0.012); // a crease along the side
    g.fillStyle = ink('#f3e2a0', 'print');
    D.rect(g, 0.46, 0.15, 0.04, 0.03, 0.01); // head and tail lights
    g.fillStyle = ink('#b8382a', 'print');
    D.rect(g, -0.5, 0.15, 0.035, 0.03, 0.01);
  }, { w: 1.1, h: 0.36, name: 'car' });
}

/** A car 1 unit long: its width, the top of the body and the cabin roof (fractions of its length), the cabin's span. */
const W = 0.41;
const BODY = 0.2;
const ROOF = 0.33;
const CABIN = [-0.36, 0.12];

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** The top of the body, seen from above (front to +x): bonnet and boot in the colour, glass where the cabin stands. */
const topPaint = (colour) => (P) => {
  P.draw((g) => {
    g.fillStyle = colour;
    g.fillRect(-0.5, -W / 2, 1, W);
    g.fillStyle = GLASS;
    g.fillRect(CABIN[0], -W * 0.42, CABIN[1] - CABIN[0], W * 0.84);
    g.fillStyle = P2.shade(colour, -0.25);
    g.fillRect(0.3, -W * 0.4, 0.012, W * 0.8); // the bonnet's edge
  });
  P.innerShade(P2.shade(colour, -0.6), { alpha: 0.25, blurPx: 5 });
};
const roofPaint = (colour) => (P) => { P.gradient(P2.shade(colour, 0.06), P2.shade(colour, -0.1), 0.5); P.innerShade(P2.shade(colour, -0.6), { alpha: 0.25, blurPx: 4 }); };

/** One paper car per colour, to copy: a THREE.Group standing on y = 0, 1 unit long along x, front to +x. */
export function createCarTemplates(H) {
  return CAR_COLOURS.map((c) => {
    const [sidePts, sidePaint] = carSide(c);
    const topPts = rect(-0.5, -W / 2, 0.5, W / 2);
    const roofPts = rect(CABIN[0] + 0.03, -W * 0.4, CABIN[1] - 0.05, W * 0.4);
    const opts = { paper: H.paper, thickness: 0.025, edgeWidth: 0.02, folds: [] };
    const sideMat = H.printed(sidePts, sidePaint, { res: 0.8 });
    const topMat = H.printed(topPts, topPaint(c), { res: 0.8 });
    const roofMat = H.printed(roofPts, roofPaint(c), { res: 0.6 });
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
    roof.position.y = ROOF;
    g.add(top, roof);
    return g;
  });
}
export const CAR_HEIGHT = ROOF;

/**
 * The cars seen from above, printed on the ground: { g, X, Z, ppu } is the ground print's canvas and projection;
 * cars [{ x, z, yaw, len, wid, paint }] (units, yaw = heading).
 */
export function printCars({ g, X, Z, ppu }, cars) {
  for (const c of cars) {
    const colour = CAR_COLOURS[c.paint % CAR_COLOURS.length];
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
    g.fillStyle = GLASS; // windscreen, roof, rear window (front to +x)
    g.fillRect(L * 0.06, -W * 0.38, L * 0.12, W * 0.76);
    g.fillRect(-L * 0.36, -W * 0.36, L * 0.08, W * 0.72);
    g.fillStyle = P2.shade(colour, -0.12);
    g.fillRect(-L * 0.28, -W * 0.4, L * 0.34, W * 0.8); // the roof
    g.restore();
  }
}
