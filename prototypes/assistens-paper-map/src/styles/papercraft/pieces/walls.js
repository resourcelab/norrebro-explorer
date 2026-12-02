/**
 * Walls, hedges and gate posts as thin prism folds (a box of card), so a wall seen end-on still shows a face and a lid.
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { prismFold, makeCard } from 'papercraft/lib/paperkit-3d.js';
import { mergeByMaterial } from './merge.js';
import { PALETTE as C, snowy } from '../settings.js';
export { splitRuns } from '../../../core/map/math.js';

export function wallPaint(P) {
  P.gradient(P2.shade(C.wall, 0.08), P2.shade(C.wall, -0.1), 0.4);
  P.marks('brick', { color: P2.shade(C.wall, -0.4), alpha: 0.35, size: 0.05 });
  P.draw((g) => {
    g.fillStyle = C.coping;
    g.fillRect(P.box.x0 - 1, P.box.y1 - P.box.h * 0.14, P.box.w + 2, P.box.h * 0.15);
    g.fillStyle = P2.shade(C.wall, -0.25);
    g.fillRect(P.box.x0 - 1, P.box.y0 - 1, P.box.w + 2, P.box.h * 0.1);
  });
  P.innerShade(P2.shade(C.wall, -0.6), { alpha: 0.25, blurPx: 6 });
}

export const lidPaint = (col) => (P) => {
  P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.1), 0.5);
  P.marks('tick', { color: P2.shade(col, -0.35), alpha: 0.3, size: 0.06 });
};

export function hedgePaint(P) {
  P.gradient(P2.shade(C.hedge, 0.12), P2.shade(C.hedge, -0.12), 0.6);
  P.marks('leaf', { color: P2.shade(C.hedge, 0.3), alpha: 0.7, size: 0.12 });
  P.marks('leaf', { color: P2.shade(C.hedge, -0.3), alpha: 0.5, size: 0.1 });
}

/** Prints shared by every run: by paint, length (rounded up to a step) and height or thickness. */
const runPrints = new Map();
const RUN_STEP = 0.5;
const paintIds = new Map();
const paintId = (fn) => { if (!paintIds.has(fn)) paintIds.set(fn, paintIds.size); return paintIds.get(fn); };
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
/** A wall's lid with snow on it in winter: one snowy paint per lid paint, so the prints stay shared. */
const snowLids = new Map();
const snowLid = (lid) => { if (!snowLids.has(lid)) snowLids.set(lid, snowy(lid)); return snowLids.get(lid); };
function runPrint(H, paint, w, h, tag) {
  const wr = Math.ceil(w / RUN_STEP) * RUN_STEP;
  const key = `${tag}|${paintId(paint)}|${wr}|${h.toFixed(2)}`;
  if (!runPrints.has(key)) runPrints.set(key, H.printed(rect(0, 0, wr, h), paint, { res: 0.8 }));
  return runPrints.get(key);
}

/**
 * One wall or hedge run as a box of card on a hinge (two long faces, two ends, a lid), its front turned toward the
 * camera. Faces are cut from prints shared across runs of about the same length, and the box is merged into one mesh
 * per print: a street of fences prints a dozen faces and draws a few calls per run, not a fresh print per face.
 */
export function placeRun(H, popup, [[ax, az], [bx, bz]], { h, t, wall, lid }) {
  const L = Math.hypot(bx - ax, bz - az);
  const cx = (ax + bx) / 2;
  const cz = (az + bz) / 2;
  let yaw = Math.atan2(-(bz - az), bx - ax);
  if (Math.cos(yaw) < 0) yaw += Math.PI;
  const box = new H.THREE.Group();
  const card = { paper: H.paper, thickness: 0.04, edgeWidth: 0.04, folds: ['bottom'] };
  const face = (w, x, z, ry) => {
    const m = makeCard(rect(0, 0, w, h), { ...card, materials: runPrint(H, wall, w, h, 'face') });
    m.position.set(x, 0, z); m.rotation.y = ry; box.add(m);
  };
  face(L, -L / 2, t / 2, 0);            // front (faces +z)
  face(L, L / 2, -t / 2, Math.PI);      // back
  face(t, L / 2, t / 2, Math.PI / 2);   // right end
  face(t, -L / 2, -t / 2, -Math.PI / 2); // left end
  const top = makeCard(rect(0, 0, L, t), { ...card, folds: [], materials: runPrint(H, snowLid(lid), L, t, 'lid') });
  top.rotation.x = -Math.PI / 2; top.position.set(-L / 2, h, t / 2); box.add(top);
  const node = new H.THREE.Group();
  node.add(mergeByMaterial(box));
  return popup(null, null, { node, height: h, x: cx, z: cz, yaw, level: true });
}

/** A square gate pillar with a pyramid cap. */
export function gatePost(H, popup, x, z, scale = 1) {
  const node = prismFold([[-0.32, 0.32], [0.32, 0.32], [0.32, -0.32], [-0.32, -0.32]], {
    h: 1.9, roof: 'pyramid', roofH: 0.45, paints: { wall: wallPaint, roof: lidPaint(C.coping) }, paper: H.paper, seed: 90,
    print: H.cardOpts(x, z),
  });
  return popup(null, null, { node, height: 2.4, x, z, yaw: 0.3, level: true, solid: 0.5, scale });
}
