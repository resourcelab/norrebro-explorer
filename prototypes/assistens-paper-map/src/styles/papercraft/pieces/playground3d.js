/**
 * Playground equipment as small 3D paper models, so a child knows it at a glance from any side: a swing set on its
 * A-frames with two seats on chains, a basket swing, a slide with its tower, ladder and roof, a climbing frame, a
 * sandpit with its wooden edge and a bucket, a spring rider, a seesaw, a roundabout and a playhouse. Like the walker,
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

export const KIT_3D = ['swings', 'basketswing', 'slide', 'climber', 'sandpit', 'springy', 'seesaw', 'roundabout', 'playhouse'];
