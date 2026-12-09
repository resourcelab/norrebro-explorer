/**
 * The Copenhagen bench (Københavnerbænken) as a small 3D paper model: the city's own bench since the 1880s, in the
 * geometry Mogens Lillie drew for it in 1974. Two cast-iron ends, each a front leg rising into an armrest that rolls
 * over into a scroll, a back leg sweeping up and back into the back support, a rail under the seat and a low
 * stretcher; a tie rod under the seat between them; four straight seat planks and two broad back boards, everything
 * painted the city's dark bottle green. Built like the playground kit (playground3d.js): poles are two slotted
 * strips, planks are cards with a front edge, the scrolls drawn cards. Merged into one mesh per print, copied for
 * every bench.
 *
 * Drawn in metres (front to +z, standing on y = 0); stand it at BENCH_SCALE, the toy height of a bench (config.js
 * TOY.heights.bench).
 *   const bench = createBench3d(H);  popup(null, null, { node: bench(), scale: BENCH_SCALE, ... })
 */
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';
import { TOY, SCALE } from '../../../config.js';
import { mergeByMaterial } from './merge.js';

const IRON = '#1f4430'; // the cast iron: the planks' bottle green, a shade deeper
const PLANK = '#2c5a3a'; // the planks: the same green, a shade lighter where the paint has seen the sun
const HEIGHT = 0.86; // metres: the top of the back
const UP = new THREE.Vector3(0, 1, 0);
const LENGTH = 1.8; // metres: the planks
const END = 0.78; // metres from the middle to each cast-iron end
const K = 10; // cards are made at this many times the bench's size (see card)

const plain = (col) => (P) => {
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.06), 0.5);
  P.felt();
  P.innerShade(P2.shade(col, -0.5), { alpha: 0.25, blurPx: 6 });
};
/** Painted planks: the green with the grain of the wood showing through along them. */
const planks = (col) => (P) => {
  plain(col)(P);
  P.draw((g) => { // a few long grain lines (in the print's units: K to the metre, along x, across y)
    g.strokeStyle = 'rgba(15,30,20,0.22)';
    g.lineWidth = 0.06;
    for (const f of [-0.3, 0.05, 0.32]) { const y = f * P.box.h; g.beginPath(); g.moveTo(P.box.x0, y); g.bezierCurveTo(-4, y + 0.08, 3, y - 0.07, P.box.x1, y); g.stroke(); }
  });
};
const rect = (w, h, y0 = 0) => [[-w / 2, y0], [w / 2, y0], [w / 2, y0 + h], [-w / 2, y0 + h]];

export function createBench3d(H) {
  const prints = new Map();
  // cards are cut and printed K times bigger than the bench and shrunk back: a print's cut edge and shading are sized
  // for cards a unit or so across (like the playground kit's), and a plank is only a tenth of a metre
  const card = (pts, paint, key, { printPts = pts, big = false, thin = false } = {}) => {
    const up = (list) => (big ? list : list.map(([a, b]) => [a * K, b * K]));
    if (!prints.has(key)) prints.set(key, H.printed(up(printPts), paint, { res: 0.8 }));
    // a bar's strips are thin card, so their cut edges (paper-coloured) don't show as pale lines on the iron
    const m = makeCard(up(pts), { materials: prints.get(key), paper: H.paper, thickness: thin ? 0.025 : 0.1, edgeWidth: thin ? 0.008 : 0.04, folds: [], back: 'mirror' });
    m.scale.setScalar(1 / K);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  /** An iron bar from a to b ([x, y, z], metres), w wide: two strips slotted through each other. */
  function bar(parent, a, b, w0) {
    const w = w0 * 1.4; // chunkier than life, as cast iron reads at the game's distance
    const A = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(A);
    const L = dir.length();
    const g = new THREE.Group();
    g.position.copy(A);
    g.quaternion.setFromUnitVectors(UP, dir.normalize());
    const key = `bar|${w.toFixed(3)}`;
    const opts = { printPts: rect(w, 1.2), thin: true };
    const s1 = card(rect(w, L), plain(IRON), key, opts);
    const s2 = card(rect(w, L), plain(IRON), key, opts);
    s2.rotation.y = Math.PI / 2;
    g.add(s1, s2);
    parent.add(g);
  }

  /** A plank along the bench (x), d deep, at (y, z), tilted back by `tilt` (radians): its top and its front edge. */
  function plank(parent, y, z, d, tilt = 0) {
    const g = new THREE.Group();
    g.position.set(0, y, z);
    g.rotation.x = tilt;
    const top = card(rect(LENGTH, d, -d / 2), planks(PLANK), `plank|${d}`);
    top.rotation.x = -Math.PI / 2;
    const edge = card(rect(LENGTH, 0.035, -0.035), plain(P2.shade(PLANK, -0.12)), 'plank-edge');
    edge.position.z = d / 2;
    g.add(top, edge);
    parent.add(g);
  }

  /** The armrest's scroll: an iron spiral, drawn on a card across the end (seen from the side), at K to the metre. */
  const scrollPrint = P2.drawnPiece((g, ink) => {
    g.strokeStyle = ink(IRON);
    g.lineWidth = 0.022 * K;
    g.lineCap = 'round';
    g.beginPath();
    for (let k = 0; k <= 60; k++) {
      const a = (k / 60) * Math.PI * 3.2;
      const r = 0.055 * K * (1 - k / 75);
      const [x, y] = [Math.cos(a + Math.PI / 2) * r, 0.065 * K + Math.sin(a + Math.PI / 2) * r];
      if (k) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.stroke();
  }, { w: 0.15 * K, h: 0.15 * K, name: 'bench scroll' });

  function model() {
    const g = new THREE.Group();
    for (const x of [-END, END]) {
      bar(g, [x, 0, 0.27], [x, 0.6, 0.29], 0.045); // the front leg, up into the arm
      bar(g, [x, 0, -0.3], [x, 0.41, -0.22], 0.05); // the back leg...
      bar(g, [x, 0.41, -0.22], [x, HEIGHT, -0.37], 0.045); // ...sweeping up into the back support
      bar(g, [x, 0.42, 0.29], [x, 0.39, -0.24], 0.05); // the rail under the seat
      bar(g, [x, 0.61, -0.29], [x, 0.63, 0.26], 0.04); // the armrest
      bar(g, [x, 0.12, 0.26], [x, 0.13, -0.28], 0.03); // the stretcher, low between the legs
      for (const z of [0.27, -0.3]) bar(g, [x - 0.05, 0.005, z], [x + 0.05, 0.005, z], 0.06); // the feet
      const s = card(...scrollPrint, 'bench-scroll', { big: true });
      s.position.set(x, 0.54, 0.29);
      s.rotation.y = Math.PI / 2;
      g.add(s);
    }
    bar(g, [-END, 0.33, 0.02], [END, 0.33, 0.02], 0.025); // the tie rod
    // four seat planks, the seat falling a little to the back
    for (let k = 0; k < 4; k++) plank(g, 0.44 - k * 0.012, 0.25 - k * 0.125, 0.105, -0.06);
    // two broad back boards along the back support
    for (const [y, z] of [[0.58, -0.285], [0.76, -0.335]]) {
      const b = new THREE.Group();
      b.position.set(0, y, z);
      b.rotation.x = -0.26; // standing, leaning back, its face to the front
      b.add(card(rect(LENGTH, 0.14, -0.07), planks(PLANK), 'back-board'));
      g.add(b);
    }
    return g;
  }

  let template = null;
  return function make() {
    if (!template) {
      template = mergeByMaterial(model());
      template.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; });
    }
    return template.clone();
  };
}

/** Units per metre of the model: the scale to stand it at (popup's scale), so it is a bench's toy height. */
export const BENCH_SCALE = (TOY.heights.bench * SCALE) / HEIGHT;
