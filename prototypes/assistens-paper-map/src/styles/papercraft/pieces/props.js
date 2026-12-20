/**
 * Small props: benches, Copenhagen park lamps, green water taps and the brick sheds.
 */
import * as P2 from '../../../engine/print.js';
import { prismFold } from '../../../engine/cards.js';
import { lidPaint } from './walls.js';
import { snowy } from '../settings.js';
import { centroid } from '../../../core/map/math.js';
import { imageCutout } from './cutout.js';

const D = P2.draw2;

const IRON = '#2c3a30'; // the dark green cast iron of the city's benches
const WOOD = '#a8743f'; // oiled hardwood slats
const SLAT = (k) => P2.shade(WOOD, [0.04, -0.03, 0.07, -0.06, 0.02][k % 5]);

/**
 * A Copenhagen park bench, seen from the front: two dark green cast-iron ends with scrolled armrests and feet, a seat
 * of wooden slats (its front edge shows) and a backrest of three slats with gaps between them, every slat its own
 * tone with grain and screw heads. Height 1.12 at scale 1 (BASE.bench in settings.js).
 */
export function parkBench() {
  return P2.drawnPiece((g, ink) => {
    const half = 1.1;
    // the backrest: three slats on two iron uprights (the gaps show the paper behind)
    g.fillStyle = ink(IRON);
    for (const x of [-half + 0.16, half - 0.24]) D.rect(g, x, 0.5, 0.08, 0.64, 0.02);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = ink(SLAT(k));
      D.rect(g, -half + 0.06, 0.66 + k * 0.17, half * 2 - 0.12, 0.12, 0.025);
    }
    // the seat: its front edge, two slats deep
    for (let k = 0; k < 2; k++) {
      g.fillStyle = ink(SLAT(k + 3));
      D.rect(g, -half, 0.44 + k * 0.07, half * 2, 0.065, 0.02);
    }
    // the cast-iron ends: a leg to the front and the back, the scrolled armrest, the foot
    g.fillStyle = ink(IRON);
    for (const side of [-1, 1]) {
      const x = side * (half - 0.14);
      D.poly(g, [[x - 0.1, 0], [x - 0.02, 0], [x + 0.02, 0.44], [x - 0.06, 0.44]]); // the leg
      D.rect(g, x - 0.14, 0, 0.22, 0.05, 0.02); // the foot
      D.poly(g, [[x - 0.04, 0.44], [x + 0.02, 0.44], [x + 0.04, 0.72], [x - 0.02, 0.72]]); // up to the armrest
      D.rect(g, x - 0.16 * side - 0.08, 0.7, 0.3, 0.06, 0.03); // the armrest
      D.ell(g, x + side * 0.14, 0.73, 0.055, 0.055); // its scroll
    }
    // print: grain and screw heads on the slats, the scrolls' curl, a highlight along the iron
    g.fillStyle = ink(P2.shade(WOOD, -0.32), 'print');
    for (let k = 0; k < 3; k++) {
      const y = 0.66 + k * 0.17;
      for (let n = 0; n < 4; n++) D.rect(g, -half + 0.2 + n * 0.53, y + 0.035 + ((n + k) % 3) * 0.02, 0.32, 0.006);
      for (const x of [-half + 0.2, half - 0.2]) D.ell(g, x, y + 0.06, 0.012, 0.012);
    }
    for (const x of [-half + 0.2, half - 0.2]) D.ell(g, x, 0.475, 0.01, 0.01);
    g.fillStyle = ink('#1a2420', 'print');
    for (const side of [-1, 1]) D.ell(g, side * (half - 0.14) + side * 0.14, 0.73, 0.022, 0.022);
    g.fillStyle = ink('#5f7a66', 'print');
    for (const side of [-1, 1]) D.rect(g, side * (half - 0.14) - 0.05, 0.06, 0.012, 0.36);
  }, { w: 2.4, h: 1.18, res: 120, name: 'bench' });
}

export function createPropPrints(H) {
  const [benchPts, benchPaint] = imageCutout('bench', { w: 2.4, h: 1.18, res: 120, name: 'bench' }) ?? parkBench();
  const bench = { pts: benchPts, mat: H.printed(benchPts, benchPaint) };

  const [lampPts, lampPaint] = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#34443a');
    D.rect(g, -0.07, 0, 0.14, 2.72); // post
    D.rect(g, -0.2, 0, 0.4, 0.18, 0.04); // foot
    D.poly(g, [[-0.32, 2.6], [0, 3.0], [0.32, 2.6]]); // cap
    g.fillStyle = ink('#c9b47c');
    D.rect(g, -0.2, 2.14, 0.4, 0.44, 0.05); // glass
    g.fillStyle = ink('#34443a', 'print');
    D.rect(g, -0.02, 2.12, 0.04, 0.5);
  }, { w: 0.8, h: 3.0, name: 'lamp' });
  const lamp = { pts: lampPts, mat: H.printed(lampPts, lampPaint) };

  const tap = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#3f5a44');
    D.rect(g, -0.14, 0, 0.28, 1.2, 0.06);
    D.rect(g, -0.3, 0, 0.6, 0.12, 0.03);
    D.rect(g, 0.1, 0.9, 0.3, 0.1, 0.04);
    g.fillStyle = ink('#9fb0b0', 'print'); // a watering can by the tap
    D.rect(g, -0.36, 0.05, 0.3, 0.3, 0.04);
  }, { w: 0.9, h: 1.3, name: 'tap' });

  return { bench, lamp, tap };
}

/**
 * A small brick shed or service building at its mapped spot, turned along its longest wall. Drawn at a standard size
 * (1.6-3.2 × 1.4 units) rather than the exact footprint: the real ones are tiny at this scale.
 */
export function shed(H, popup, footprintUnits, scale = 1) {
  const pts = footprintUnits;
  const [cx, cz] = centroid(pts);
  // turn the shed along its longest wall, front toward the camera
  let yaw = 0;
  let longest = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L > longest) { longest = L; yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); }
  }
  if (Math.cos(yaw) < 0) yaw += Math.PI;
  const w = Math.max(1.6, Math.min(3.2, longest * 1.2));
  const d = 1.4;
  const brick = (P) => {
    P.gradient('#b8664a', '#9a503a', 0.4);
    P.marks('brick', { color: '#5a2a1a', alpha: 0.4, size: 0.06 });
  };
  const node = prismFold([[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]], {
    h: 1.6, roof: 'pyramid', roofH: 0.9, paints: { wall: brick, roof: snowy(lidPaint('#5d5a55')) }, paper: H.paper, seed: 60 + pts.length,
    print: H.cardOpts(cx, cz),
  });
  return popup(null, null, { node, height: 2.5, x: cx, z: cz, yaw, level: true, solid: 1.3, scale });
}
