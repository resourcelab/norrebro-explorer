/**
 * Playground equipment as small 3D paper models, so a child knows it at a glance from any side: a swing set on its
 * A-frames with two seats on chains, a basket swing, a slide with its tower, ladder and roof, a climbing frame, a
 * sandpit with its wooden edge and a bucket, a spring rider, a seesaw, a roundabout and a playhouse; and the pieces of
 * the neighbourhood's own playgrounds (data/signature-playgrounds.js): the crashed plane and the shipwreck of the
 * Bermuda Triangle in Nørrebroparken, Guldberg Byplads' rubber hills and its white tent. Like the walker,
 * each is built from paper cards: poles are two slotted strips (they read from every side), seats, platforms and
 * planks are cards laid flat, panels are drawn cards.
 *
 * Every model is built once (its prints made once) and merged into one mesh per print (merge.js), then copied for
 * each piece in the world, sharing geometry and prints: a climbing frame draws in a few calls, not hundreds. Models stand on y = 0, front to +z, in units, the swing frame TOY.heights.playground tall.
 */
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';
import { TOY, SCALE } from '../../../config.js';
import { mergeByMaterial } from './merge.js';

const D = P2.draw2;
const RED = '#c4523a';
const YELLOW = '#e8b93a';
const BLUE = '#3f7fb5';
const GREEN = '#5f9a48';
const ORANGE = '#e07a32';
const WOOD = '#b07c46';
const IRON = '#3a3a36';
const SAND = '#e8cf8f';
const TALL = TOY.heights.playground * SCALE; // units: the top of the swing frame
const UP = new THREE.Vector3(0, 1, 0);
const POLE = 1.5;

/** A plain painted print: the colour with a soft gradient, felt grain and a shaded edge, like the walker's cards. */
const plain = (col) => (P) => {
  P.gradient(P2.shade(col, 0.18), P2.shade(col, -0.04), 0.5); // a little brighter than the walker: bold playground paint
  P.felt();
  P.innerShade(P2.shade(col, -0.5), { alpha: 0.25, blurPx: 6 });
};
const rect = (w, h, y0 = 0) => [[-w / 2, y0], [w / 2, y0], [w / 2, y0 + h], [-w / 2, y0 + h]];
const circle = (r, n = 18) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * Math.PI) * r, Math.sin((i / n) * 2 * Math.PI) * r]);

const POLE_PRINT = 4; // units: the strip every pole is cut from

export function createKit3d(H) {
  const prints = new Map();
  /** One card from an outline and a paint (the print shared by every card with the same key). */
  const card = (pts, paint, key, { thickness = 0.02, printPts = pts } = {}) => {
    if (!prints.has(key)) prints.set(key, H.printed(printPts, paint, { res: 0.6 }));
    const m = makeCard(pts, { materials: prints.get(key), paper: H.paper, thickness, edgeWidth: 0.012, folds: [], back: 'mirror' });
    m.castShadow = true;
    return m;
  };
  const colourCard = (pts, col, key, opts) => card(pts, plain(col), `${key}|${col}`, opts);

  /** A pole from a to b ([x, y, z]), w wide: two strips slotted through each other. */
  function pole(parent, a, b, w0, col) {
    const w = w0 * POLE; // thicker than life, so the frames read at the game's distance
    const A = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(A);
    const L = dir.length();
    const g = new THREE.Group();
    g.position.copy(A);
    g.quaternion.setFromUnitVectors(UP, dir.normalize());
    const pts = rect(w, L);
    // a plain colour: one long strip printed per width and colour, every pole cut from it (no print per length)
    const long = Math.max(POLE_PRINT, Math.ceil(L));
    const opts = { printPts: rect(w, long) };
    const key = `pole|${w.toFixed(3)}|${long}`;
    const s1 = colourCard(pts, col, key, opts);
    const s2 = colourCard(pts, P2.shade(col, -0.08), key, opts);
    s2.rotation.y = Math.PI / 2;
    g.add(s1, s2);
    parent.add(g);
    return g;
  }
  /** A card laid flat (a seat, a platform, a floor) at height y, turned by ry. */
  function flat(parent, pts, col, key, { x = 0, y = 0, z = 0, ry = 0, tilt = 0 } = {}) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = ry;
    const m = colourCard(pts, col, key);
    m.rotation.x = -Math.PI / 2 + tilt;
    holder.add(m);
    parent.add(holder);
    return holder;
  }
  /** A drawn card standing upright (a panel, a wall, an animal) at (x, y, z), turned by ry. */
  function panel(parent, [pts, paint], key, { x = 0, y = 0, z = 0, ry = 0 } = {}) {
    const m = card(pts, paint, key);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    parent.add(m);
    return m;
  }

  /**
   * A flat four-cornered (or three-cornered) card through 3D points [[x, y, z], ...], all in one plane: a face of a
   * fuselage, a fin, a hull's side. It faces the side the corners turn anticlockwise round.
   */
  function quad(parent, corners, col, key) {
    const V = corners.map((c) => new THREE.Vector3(...c));
    const u = V[1].clone().sub(V[0]).normalize();
    const n = u.clone().cross(V[V.length - 1].clone().sub(V[0])).normalize();
    const v = n.clone().cross(u);
    const pts = V.map((q) => { const d = q.clone().sub(V[0]); return [d.dot(u), d.dot(v)]; });
    // every face of one colour is cut from one print (big enough for any face), so a fuselage is a few prints, not dozens
    const m = colourCard(pts, col, 'face', { printPts: rect(7, 7, -3.5) });
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, n));
    m.position.copy(V[0]);
    parent.add(m);
    return m;
  }
  /**
   * A tube along z from rings: [[z, halfWidth, halfHeight, y], ...], each ring a rounded octagon; its faces are cards
   * (a fuselage, a boat's hull). Open at both ends unless capped.
   */
  function tube(parent, rings, col, key, { capFront = false, shade = -0.1 } = {}) {
    const ring = ([z, w, h, y = 0]) => Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) / 8) * 2 * Math.PI; return [Math.cos(a) * w, y + Math.sin(a) * h, z]; });
    for (let r = 0; r < rings.length - 1; r++) {
      const [A, B] = [ring(rings[r]), ring(rings[r + 1])];
      for (let k = 0; k < 8; k++) {
        const k1 = (k + 1) % 8;
        const lower = (A[k][1] + A[k1][1]) / 2 < (rings[r][3] ?? 0); // the underside a shade darker
        quad(parent, [A[k], A[k1], B[k1], B[k]], lower ? P2.shade(col, shade) : col, `${key}${r}-${k}`);
      }
    }
    if (capFront) { const F = ring(rings[rings.length - 1]); quad(parent, [F[0], F[2], F[4], F[6]], P2.shade(col, -0.2), `${key}cap`); }
  }

  const PLANE = '#93abc4'; // the crashed plane: a pale blue-grey, as painted (with its graffiti, kept off here)
  const HULL = '#5b3a22'; // the galleon's old dark wood
  const RUBBER = '#d9b981'; // Guldberg's hills: sand-coloured safety rubber
  const TENT = '#f3f0e8';

  const MODELS = {
    swings() {
      const g = new THREE.Group();
      for (const x of [-0.8, 0.8]) { // the A-frames at the ends, and the top bar
        pole(g, [x, 0, 0.42], [x, 1, 0], 0.07, RED);
        pole(g, [x, 0, -0.42], [x, 1, 0], 0.07, RED);
      }
      pole(g, [-0.86, 0.98, 0], [0.86, 0.98, 0], 0.08, RED);
      for (const [x, col] of [[-0.36, YELLOW], [0.36, BLUE]]) { // two seats on chains
        pole(g, [x - 0.12, 0.98, 0], [x - 0.12, 0.3, 0], 0.018, IRON);
        pole(g, [x + 0.12, 0.98, 0], [x + 0.12, 0.3, 0], 0.018, IRON);
        flat(g, rect(0.32, 0.12, -0.06), col, 'seat', { x, y: 0.3 });
      }
      return g;
    },
    basketswing() {
      const g = new THREE.Group();
      for (const x of [-0.75, 0.75]) {
        pole(g, [x, 0, 0.42], [x, 1, 0], 0.07, GREEN);
        pole(g, [x, 0, -0.42], [x, 1, 0], 0.07, GREEN);
      }
      pole(g, [-0.8, 0.98, 0], [0.8, 0.98, 0], 0.08, GREEN);
      for (const [x, z] of [[-0.18, 0.18], [0.18, 0.18], [-0.18, -0.18], [0.18, -0.18]]) pole(g, [x * 0.6, 0.98, 0], [x, 0.3, z], 0.016, IRON);
      flat(g, circle(0.3), ORANGE, 'basket', { y: 0.3 });
      flat(g, circle(0.2), P2.shade(ORANGE, -0.25), 'basket-in', { y: 0.31 });
      return g;
    },
    slide() {
      const g = new THREE.Group();
      const top = 0.55;
      for (const [x, z] of [[-0.2, -0.45], [0.2, -0.45], [-0.2, -0.05], [0.2, -0.05]]) pole(g, [x, 0, z], [x, top + 0.42, z], 0.06, BLUE); // the tower's posts
      flat(g, rect(0.46, 0.46, -0.48), WOOD, 'deck', { y: top, z: 0 });
      // the roof: two cards meeting at a ridge
      for (const s of [-1, 1]) {
        const h = new THREE.Group();
        h.position.set(s * 0.13, top + 0.52, -0.25);
        h.rotation.z = s * -0.75;
        h.add(colourCard(rect(0.36, 0.56, -0.28).map(([a, b]) => [a, b]), RED, 'roof'));
        h.children[0].rotation.x = -Math.PI / 2;
        g.add(h);
      }
      // the ladder at the back: two rails and rungs
      pole(g, [-0.15, 0, -0.85], [-0.15, top, -0.47], 0.04, BLUE);
      pole(g, [0.15, 0, -0.85], [0.15, top, -0.47], 0.04, BLUE);
      for (let k = 1; k < 5; k++) { const f = k / 5; pole(g, [-0.15, top * f, -0.85 + 0.38 * f], [0.15, top * f, -0.85 + 0.38 * f], 0.03, YELLOW); }
      // the chute down the front, with its sides
      const chute = new THREE.Group();
      chute.position.set(0, top, -0.03);
      const L = Math.hypot(top, 1.0);
      chute.rotation.x = Math.atan2(top, 1.0);
      const bed = colourCard(rect(0.34, L), YELLOW, 'chute');
      bed.rotation.x = Math.PI / 2;
      chute.add(bed);
      for (const s of [-1, 1]) {
        const side = colourCard([[0, 0], [L, 0], [L, 0.08], [0, 0.1]], ORANGE, 'chute-side');
        side.position.x = s * 0.17;
        side.rotation.y = -Math.PI / 2;
        chute.add(side);
      }
      g.add(chute);
      return g;
    },
    climber() {
      const g = new THREE.Group();
      const s = 0.38;
      const cols = [RED, BLUE, YELLOW, GREEN];
      for (const x of [-s, 0, s]) for (const z of [-s, 0, s]) if (x !== 0 || z !== 0) pole(g, [x, 0, z], [x, 0.78, z], 0.05, cols[(Math.round(x / s) + Math.round(z / s) + 4) % 4]);
      for (const y of [0.26, 0.52, 0.78]) {
        for (const z of [-s, 0, s]) pole(g, [-s, y, z], [s, y, z], 0.04, y === 0.78 ? RED : BLUE);
        for (const x of [-s, 0, s]) pole(g, [x, y, -s], [x, y, s], 0.04, y === 0.78 ? RED : YELLOW);
      }
      return g;
    },
    sandpit() {
      const g = new THREE.Group();
      flat(g, rect(0.9, 0.9, -0.45), SAND, 'sand', { y: 0.02 });
      for (const [x, z, ry] of [[0, 0.45, 0], [0, -0.45, 0], [0.45, 0, Math.PI / 2], [-0.45, 0, Math.PI / 2]]) {
        panel(g, [rect(0.96, 0.1), plain(WOOD)], 'sand-edge', { x, z, ry });
      }
      // a bucket and a spade
      panel(g, P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink(RED);
        D.poly(gg, [[-0.07, 0], [0.07, 0], [0.09, 0.14], [-0.09, 0.14]]);
        gg.fillStyle = ink(P2.shade(RED, -0.3), 'print');
        D.rect(gg, -0.09, 0.12, 0.18, 0.02);
      }, { w: 0.22, h: 0.18, name: 'bucket' }), 'bucket', { x: 0.2, y: 0.02, z: 0.1, ry: 0.4 });
      panel(g, P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink(BLUE);
        D.rect(gg, -0.012, 0.06, 0.024, 0.18);
        D.poly(gg, [[-0.05, 0], [0.05, 0], [0.04, 0.08], [-0.04, 0.08]]);
      }, { w: 0.12, h: 0.26, name: 'spade' }), 'spade', { x: -0.15, y: 0.02, z: -0.1, ry: -0.6 });
      return g;
    },
    springy() {
      const g = new THREE.Group();
      // the spring: a coil drawn on two slotted cards
      const coil = () => P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink(IRON);
        D.rect(gg, -0.08, 0, 0.16, 0.03);
        D.rect(gg, -0.012, 0, 0.024, 0.28); // the spine ties the coils into one card
        for (let k = 0; k < 5; k++) D.poly(gg, [[-0.07, 0.03 + k * 0.05], [0.07, 0.06 + k * 0.05], [0.07, 0.085 + k * 0.05], [-0.07, 0.055 + k * 0.05]]);
      }, { w: 0.2, h: 0.3, name: 'coil' });
      panel(g, coil(), 'coil');
      panel(g, coil(), 'coil', { ry: Math.PI / 2 });
      // the horse: its side on a card along x, with a narrow front card across it
      const horse = P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink(RED);
        D.ell(gg, 0, 0.12, 0.22, 0.1); // the body
        D.poly(gg, [[0.14, 0.14], [0.26, 0.34], [0.34, 0.32], [0.24, 0.1]]); // the neck
        D.ell(gg, 0.32, 0.34, 0.08, 0.05); // the head
        gg.fillStyle = ink(YELLOW);
        D.poly(gg, [[0.22, 0.36], [0.2, 0.3], [0.16, 0.18], [0.2, 0.18], [0.26, 0.3]]); // the mane
        gg.fillStyle = ink('#2a1608', 'print');
        D.ell(gg, 0.33, 0.36, 0.012, 0.012);
        gg.fillStyle = ink(BLUE);
        D.rect(gg, -0.04, 0.2, 0.12, 0.05, 0.02); // the saddle
        D.rect(gg, 0.2, 0.24, 0.02, 0.1); // a handle
      }, { w: 0.8, h: 0.5, name: 'horse' });
      panel(g, horse, 'horse', { y: 0.2, ry: 0 });
      panel(g, [rect(0.14, 0.18), plain(RED)], 'horse-front', { y: 0.24, x: 0.02, ry: Math.PI / 2 });
      return g;
    },
    seesaw() {
      const g = new THREE.Group();
      // the pivot: two triangles slotted
      const tri = [[-0.12, 0], [0.12, 0], [0, 0.22]];
      panel(g, [tri, plain(GREEN)], 'pivot');
      panel(g, [tri, plain(GREEN)], 'pivot', { ry: Math.PI / 2 });
      // the plank, tilted, with its handles and seats
      const plank = new THREE.Group();
      plank.position.y = 0.22;
      plank.rotation.z = 0.18;
      const board = colourCard(rect(1.5, 0.12, -0.06), YELLOW, 'plank');
      board.rotation.x = -Math.PI / 2;
      plank.add(board);
      for (const s of [-1, 1]) {
        pole(plank, [s * 0.58, 0, 0], [s * 0.58, 0.16, 0], 0.03, RED);
        pole(plank, [s * 0.58, 0.16, -0.08], [s * 0.58, 0.16, 0.08], 0.03, RED);
        const seat = colourCard(rect(0.2, 0.14, -0.07), RED, 'seesaw-seat');
        seat.rotation.x = -Math.PI / 2;
        seat.position.set(s * 0.68, 0.012, 0);
        plank.add(seat);
      }
      g.add(plank);
      return g;
    },
    roundabout() {
      const g = new THREE.Group();
      pole(g, [0, 0, 0], [0, 0.32, 0], 0.06, IRON);
      flat(g, circle(0.5, 24), RED, 'disc', { y: 0.1 });
      // painted segments on the disc, and the rails
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        flat(g, [[0, 0], [Math.cos(a) * 0.48, Math.sin(a) * 0.48], [Math.cos(a + 0.78) * 0.48, Math.sin(a + 0.78) * 0.48]], YELLOW, `seg${k}`, { y: 0.112 });
        pole(g, [Math.cos(a) * 0.05, 0.32, Math.sin(a) * 0.05], [Math.cos(a) * 0.42, 0.1, Math.sin(a) * 0.42], 0.03, BLUE);
      }
      return g;
    },
    // ---- the Bermuda Triangle in Nørrebroparken (MONSTRUM): a plane crashed in three pieces, and a shipwreck ----------
    // the plane's front: its fuselage nose-down in the bark, the cockpit's canopy, the propeller, one wing still on
    'plane-nose'() {
      const g = new THREE.Group();
      const body = new THREE.Group();
      body.position.y = 0.46;
      body.rotation.x = 0.22; // nose down into the ground
      tube(body, [[0, 0.42, 0.4], [1.0, 0.42, 0.42], [1.55, 0.34, 0.33], [1.9, 0.16, 0.16]], PLANE, 'nose', { capFront: true });
      quad(body, [[-0.22, 0.36, 0.6], [0.22, 0.36, 0.6], [0.16, 0.56, 1.05], [-0.16, 0.56, 1.05]], '#2f4150', 'canopy');
      quad(body, [[-0.16, 0.56, 1.05], [0.16, 0.56, 1.05], [0.22, 0.38, 1.3], [-0.22, 0.38, 1.3]], '#3c5466', 'canopy');
      // the propeller: a spinner and two blades crossed
      tube(body, [[1.9, 0.12, 0.12], [2.08, 0.04, 0.04]], '#c8c3b8', 'spinner', { capFront: true });
      quad(body, [[-0.05, -0.7, 1.98], [0.05, -0.7, 1.98], [0.05, 0.7, 1.98], [-0.05, 0.7, 1.98]], '#2b2a28', 'blade');
      quad(body, [[-0.7, -0.05, 1.99], [0.7, -0.05, 1.99], [0.7, 0.05, 1.99], [-0.7, 0.05, 1.99]], '#2b2a28', 'blade');
      // the wing still on, its tip in the ground
      quad(body, [[0.4, -0.12, 0.55], [1.9, -0.6, 0.75], [1.9, -0.6, 1.15], [0.4, -0.12, 1.3]], PLANE, 'wing-on');
      quad(body, [[0.4, -0.13, 1.3], [1.9, -0.61, 1.15], [1.9, -0.61, 0.75], [0.4, -0.13, 0.55]], P2.shade(PLANE, -0.18), 'wing-on-under');
      g.add(body);
      return g;
    },
    // a wing torn off, lying tilted: you balance along it
    'plane-wing'() {
      const g = new THREE.Group();
      const w = new THREE.Group();
      w.rotation.z = 0.28;
      w.position.y = 0.2;
      quad(w, [[-1.3, 0, -0.38], [1.3, 0, -0.26], [1.3, 0, 0.22], [-1.3, 0, 0.42]].map(([x, y, z]) => [x, y, -z]), PLANE, 'wing');
      quad(w, [[-1.3, -0.02, 0.38], [1.3, -0.02, 0.26], [1.3, -0.02, -0.22], [-1.3, -0.02, -0.42]].map(([x, y, z]) => [x, y, -z]), P2.shade(PLANE, -0.2), 'wing-under');
      quad(w, [[-1.3, -0.02, 0.42], [1.3, -0.02, 0.22], [1.3, 0, 0.22], [-1.3, 0, 0.42]], P2.shade(PLANE, -0.1), 'wing-edge');
      // the roundel on its top
      flat(w, circle(0.16, 14), '#f2efe6', 'roundel', { x: 0.7, y: 0.004 });
      flat(w, circle(0.08, 12), '#c4523a', 'roundel-in', { x: 0.7, y: 0.006 });
      g.add(w);
      return g;
    },
    // the tail: the fuselage's back end, its fin and tailplane, settled on its side a little
    'plane-tail'() {
      const g = new THREE.Group();
      const t = new THREE.Group();
      t.position.y = 0.36;
      t.rotation.z = 0.12;
      t.rotation.x = -0.08;
      tube(t, [[0, 0.36, 0.36], [0.9, 0.26, 0.28], [1.5, 0.1, 0.14, 0.1]], PLANE, 'tail');
      quad(t, [[0, 0.2, 1.0], [0, 0.2, 1.5], [0, 0.95, 1.55], [0, 0.85, 1.2]], PLANE, 'fin');
      quad(t, [[0, 0.85, 1.2], [0, 0.95, 1.55], [0, 0.2, 1.5], [0, 0.2, 1.0]], P2.shade(PLANE, -0.1), 'fin-back');
      for (const sgn of [-1, 1]) quad(t, sgn > 0 ? [[0.08, 0.12, 1.15], [0.75, 0.1, 1.3], [0.75, 0.1, 1.5], [0.08, 0.12, 1.5]] : [[-0.08, 0.12, 1.5], [-0.75, 0.1, 1.5], [-0.75, 0.1, 1.3], [-0.08, 0.12, 1.15]], PLANE, `tailplane${sgn}`);
      g.add(t);
      return g;
    },
    // the shipwrecked galleon: a dark wooden hull listing in the bark, a deck, the high stern, a broken mast with a
    // torn sail (its slide stands at the stern: a slide piece)
    galleon() {
      const g = new THREE.Group();
      const ship = new THREE.Group();
      ship.rotation.z = -0.1; // listing
      // the hull: rings from the stern (z = -1.9) to the bow (z = 2.1), deep and round under a flat deck
      tube(ship, [[-1.9, 0.62, 0.45, 0.45], [-1.0, 0.7, 0.55, 0.45], [0.6, 0.68, 0.55, 0.45], [1.5, 0.46, 0.45, 0.5], [2.1, 0.08, 0.3, 0.58]], HULL, 'hull', { shade: -0.18 });
      flat(ship, [[-0.6, -1.85], [0.6, -1.85], [0.62, 0.6], [0.4, 1.5], [0, 2.05], [-0.4, 1.5], [-0.62, 0.6]].map(([x, z]) => [x, -z]), '#8a6a45', 'deck', { y: 0.86 });
      // the stern castle: a raised box with windows, at the back
      const castle = P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink(P2.shade(HULL, 0.1));
        D.rect(gg, -0.6, 0, 1.2, 0.5);
        gg.fillStyle = ink('#e8b93a', 'print');
        for (const x of [-0.4, -0.1, 0.2]) D.rect(gg, x, 0.22, 0.18, 0.14, 0.03);
      }, { w: 1.25, h: 0.55, name: 'stern castle' });
      panel(ship, castle, 'stern', { y: 0.86, z: -1.86, ry: Math.PI });
      panel(ship, castle, 'stern-front', { y: 0.86, z: -1.1 });
      for (const sgn of [-1, 1]) panel(ship, [rect(0.76, 0.5), plain(P2.shade(HULL, 0.05))], 'castle-side', { x: sgn * 0.6, y: 0.86, z: -1.48, ry: Math.PI / 2 });
      flat(ship, rect(1.22, 0.78, -0.39), '#8a6a45', 'castle-top', { y: 1.36, z: -1.48 });
      // the mast, snapped, and what is left of its sail
      pole(ship, [0, 0.86, 0.4], [0.06, 2.3, 0.36], 0.08, '#4a3020');
      panel(ship, P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink('#efe6cf');
        D.poly(gg, [[-0.5, 0], [0.5, 0.06], [0.42, 0.8], [0.1, 0.6], [-0.15, 0.85], [-0.46, 0.7]]);
      }, { w: 1.05, h: 0.9, name: 'torn sail' }), 'sail', { x: 0.04, y: 1.3, z: 0.42 });
      g.add(ship);
      return g;
    },
    // ---- Guldberg Byplads: low hills of sand-coloured rubber on the old street, with round holes to look into --------
    hill() {
      const g = new THREE.Group();
      const ell = (rx, rz, n = 22) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * Math.PI) * rx, Math.sin((i / n) * 2 * Math.PI) * rz]);
      // terraced like a contour model: each layer a little smaller and higher
      const layers = [[1.25, 0.8, 0], [1.08, 0.68, 0.09], [0.86, 0.54, 0.18], [0.6, 0.38, 0.26]];
      layers.forEach(([rx, rz, y], k) => {
        flat(g, ell(rx, rz), P2.shade(RUBBER, -0.06 + k * 0.04), `hill${k}`, { y: y + 0.02 });
        // its edge, so the step reads from the side
        for (let i = 0; i < 22; i++) {
          const [a, b] = [ell(rx, rz)[i], ell(rx, rz)[(i + 1) % 22]];
          quad(g, [[a[0], y + 0.02, a[1]], [b[0], y + 0.02, b[1]], [b[0], y - 0.07, b[1]], [a[0], y - 0.07, a[1]]].map(([x, yy, z]) => [x, Math.max(0, yy), z]), P2.shade(RUBBER, -0.2), `hill-edge${k}-${i}`);
        }
      });
      // round holes, dark, to peer into
      for (const [x, z, r] of [[-0.55, 0.1, 0.11], [0.15, -0.15, 0.13], [0.62, 0.22, 0.09], [-0.1, 0.35, 0.08]]) flat(g, circle(r, 14), '#3a2a1c', 'hole', { x, z, y: 0.3 - Math.hypot(x / 1.25, z / 0.8) * 0.2 });
      return g;
    },
    // a white tent of stretched cloth on a pole: shade on the square
    tent() {
      const g = new THREE.Group();
      const n = 6;
      const R = 0.95;
      const top = [0, 1.45, 0];
      for (let k = 0; k < n; k++) {
        const [a0, a1] = [(k / n) * 2 * Math.PI, ((k + 1) / n) * 2 * Math.PI];
        quad(g, [[Math.cos(a1) * R, 0.35, Math.sin(a1) * R], [Math.cos(a0) * R, 0.35, Math.sin(a0) * R], top], k % 2 ? TENT : P2.shade(TENT, -0.06), `tent${k}`);
        pole(g, [Math.cos(a0) * R, 0, Math.sin(a0) * R], [Math.cos(a0) * R, 0.36, Math.sin(a0) * R], 0.025, '#b9bdc0');
      }
      pole(g, [0, 0, 0], top, 0.04, '#b9bdc0');
      return g;
    },
    playhouse() {
      const g = new THREE.Group();
      const W = 0.6;
      const wall = (door) => P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink(YELLOW);
        D.poly(gg, [[-W / 2, 0], [W / 2, 0], [W / 2, 0.42], [0, 0.66], [-W / 2, 0.42]]);
        gg.fillStyle = ink(P2.shade(YELLOW, -0.25), 'print');
        for (let k = 1; k < 5; k++) D.rect(gg, -W / 2, k * 0.09, W, 0.008); // the boards
        gg.fillStyle = ink(door ? BLUE : '#3b4653', 'print');
        if (door) D.rect(gg, -0.09, 0, 0.18, 0.32, 0.06);
        else D.rect(gg, -0.1, 0.18, 0.2, 0.14);
        gg.fillStyle = ink('#fbf6ea', 'print');
        if (!door) { D.rect(gg, -0.005, 0.18, 0.01, 0.14); D.rect(gg, -0.1, 0.245, 0.2, 0.01); }
      }, { w: W + 0.05, h: 0.7, name: door ? 'house front' : 'house back' });
      panel(g, wall(true), 'house-front', { z: W / 2 });
      panel(g, wall(false), 'house-back', { z: -W / 2, ry: Math.PI });
      for (const s of [-1, 1]) {
        panel(g, [rect(W, 0.42), plain(P2.shade(YELLOW, -0.08))], 'house-side', { x: s * W / 2, ry: Math.PI / 2 });
        const roof = new THREE.Group();
        roof.position.set(s * (W / 4 + 0.02), 0.54 + 0.01, 0);
        roof.rotation.z = s * -0.68;
        const r = colourCard(rect(0.46, W + 0.12, -(W + 0.12) / 2), RED, 'house-roof');
        r.rotation.x = -Math.PI / 2;
        roof.add(r);
        g.add(roof);
      }
      return g;
    },
  };

  const templates = new Map();
  /** A copy of the model for `kind`, scaled to the world, sharing the template's geometry and prints. */
  return function make(kind) {
    if (!templates.has(kind)) {
      const t = mergeByMaterial((MODELS[kind] ?? MODELS.climber)()); // a few draw calls, not three per card
      t.scale.setScalar(TALL);
      t.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; }); // copies share it: never dispose it
      templates.set(kind, t);
    }
    return templates.get(kind).clone();
  };
}

export const KIT_3D = ['swings', 'basketswing', 'slide', 'climber', 'sandpit', 'springy', 'seesaw', 'roundabout', 'playhouse', 'plane-nose', 'plane-wing', 'plane-tail', 'galleon', 'hill', 'tent'];
