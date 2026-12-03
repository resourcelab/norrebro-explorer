/**
 * Bicycles as small 3D paper models, to ride: a town bike (a Copenhagen step-through with a basket, a rack and
 * mudguards) and a Christiania (the cargo trike with a wooden box in front, steered by turning the whole box). Like the
 * playground kit (playground3d.js), each is cut from paper cards: tubes are two slotted strips, wheels are drawn discs
 * (tyre, rim and spokes printed on them), the box is plank-printed cards.
 *
 * Built in the walker's own units (walker.js: he stands 3.1 tall, his hips at 0.95), front to +z, so a model and the
 * walker share one popup scale (scaleOf('walker')) and he sits on the saddle as drawn. The moving parts are named in
 * userData: wheels (spin about x), crank (turns about x), steer (turns about y: the fork, or the Christiania's box),
 * and where the rider goes: saddle (his hips), bars (his hands), pedals (the crank's middle).
 *
 *   const bikes = createBikes3d(H);
 *   const model = bikes('bike' | 'christiania');
 */
import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';

const D = P2.draw2;
const UP = new THREE.Vector3(0, 1, 0);
const TYRE = '#2b2724';
const STEEL = '#b9bdc0';
const WOOD = '#c99a5f';
const WICKER = '#c4914f';
const SADDLE = '#5a3a26';

const plain = (col) => (P) => {
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.06), 0.5);
  P.felt();
  P.innerShade(P2.shade(col, -0.5), { alpha: 0.25, blurPx: 6 });
};
const rect = (w, h, y0 = 0) => [[-w / 2, y0], [w / 2, y0], [w / 2, y0 + h], [-w / 2, y0 + h]];

/** A wheel's card: the tyre, a steel rim, spokes and a hub printed on a disc of pale paper (cut whole, as a toy is). */
const wheelPrint = (r) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(TYRE);
  D.ell(g, 0, r, r, r);
  g.fillStyle = ink('#f4ecd9', 'print'); // the paper between the spokes
  D.ell(g, 0, r, r * 0.8, r * 0.8);
  g.strokeStyle = ink(STEEL, 'print');
  g.lineWidth = r * 0.07;
  g.beginPath(); g.arc(0, r, r * 0.8, 0, Math.PI * 2); g.stroke();
  g.lineWidth = r * 0.025;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.08, r + Math.sin(a) * r * 0.08); g.lineTo(Math.cos(a + 0.3) * r * 0.8, r + Math.sin(a + 0.3) * r * 0.8); g.stroke(); }
  g.fillStyle = ink(STEEL, 'print');
  D.ell(g, 0, r, r * 0.12, r * 0.12);
  g.fillStyle = ink('#5e5a55', 'print'); // tread marks, so the turning shows
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; D.ell(g, Math.cos(a) * r * 0.9, r + Math.sin(a) * r * 0.9, r * 0.03, r * 0.03); }
}, { w: r * 2.05, h: r * 2.05, name: 'wheel' });

/** A wooden side of the Christiania's box: planks, their joints and a darker edge. */
const plankPrint = (w, h) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(WOOD);
  D.rect(g, -w / 2, 0, w, h, 0.02);
  const rows = Math.max(2, Math.round(h / 0.16));
  for (let k = 0; k < rows; k++) {
    g.fillStyle = ink(P2.shade(WOOD, (k % 3) * 0.05 - 0.04), 'print');
    D.rect(g, -w / 2, (k * h) / rows, w, h / rows - 0.012);
  }
  g.fillStyle = ink(P2.shade(WOOD, -0.45), 'print');
  for (const x of [-w / 2, w / 2 - 0.04]) D.rect(g, x, 0, 0.04, h); // the corner battens
}, { w, h, name: 'plank' });

export function createBikes3d(H) {
  const prints = new Map();
  const card = (pts, paint, key, { thickness = 0.02, printPts = pts } = {}) => {
    if (!prints.has(key)) prints.set(key, H.printed(printPts, paint, { res: 0.7 }));
    const m = makeCard(pts, { materials: prints.get(key), paper: H.paper, thickness, edgeWidth: 0.012, folds: [], back: 'mirror' });
    m.castShadow = true;
    return m;
  };
  const colourCard = (pts, col, key, opts) => card(pts, plain(col), `${key}|${col}`, opts);
  const drawn = ([pts, paint], key) => card(pts, paint, key);

  /** A tube from a to b, w wide: two strips slotted through each other (it reads from every side). */
  function tube(parent, a, b, w, col) {
    const A = new THREE.Vector3(...a);
    const dir = new THREE.Vector3(...b).sub(A);
    const L = dir.length();
    const g = new THREE.Group();
    g.position.copy(A);
    g.quaternion.setFromUnitVectors(UP, dir.normalize());
    const long = Math.max(2, Math.ceil(L));
    const key = `tube|${w.toFixed(3)}|${long}`;
    const s1 = colourCard(rect(w, L), col, key, { printPts: rect(w, long) });
    const s2 = colourCard(rect(w, L), P2.shade(col, -0.1), key, { printPts: rect(w, long) });
    s2.rotation.y = Math.PI / 2;
    g.add(s1, s2);
    parent.add(g);
    return g;
  }
  /** A card laid flat at height y (a saddle, a rack, the box's floor). */
  function flat(parent, pts, col, key, { x = 0, y = 0, z = 0, tilt = 0 } = {}) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    const m = colourCard(pts, col, key);
    m.rotation.x = -Math.PI / 2 + tilt;
    holder.add(m);
    parent.add(holder);
    return holder;
  }
  /** A wheel at (x, y, z), turning about x: its card stands in the y-z plane, inside a spinning holder. */
  function wheel(parent, r, [x, y, z]) {
    const at = new THREE.Group();
    at.position.set(x, y, z);
    const spin = new THREE.Group();
    const disc = drawn(wheelPrint(r), `wheel|${r}`);
    disc.position.y = -r * 1.025; // the card's origin is its bottom edge: centre it on the axle
    const face = new THREE.Group();
    face.rotation.y = Math.PI / 2;
    face.add(disc);
    spin.add(face);
    at.add(spin);
    parent.add(at);
    at.userData = { spin, r };
    return at;
  }
  /** Pedals on their cranks, turning about x at (0, y, z). */
  function crankset(parent, [x, y, z]) {
    const c = new THREE.Group();
    c.position.set(x, y, z);
    for (const s of [-1, 1]) {
      tube(c, [s * 0.1, 0, 0], [s * 0.1, -s * 0.2, 0], 0.035, STEEL);
      flat(c, rect(0.14, 0.08, -0.04), '#3a3632', 'pedal', { x: s * 0.16, y: -s * 0.2 });
    }
    parent.add(c);
    return c;
  }

  const MODELS = {
    // a Copenhagen town bike: a low step-through frame, mudguards, a rack behind and a basket in front
    bike() {
      const g = new THREE.Group();
      const R = 0.46;
      const RED = '#c4523a';
      const rear = wheel(g, R, [0, R, -0.78]);
      tube(g, [0, 0.42, -0.06], [0, 0.98, -0.38], 0.07, RED); // seat tube
      tube(g, [0, 0.42, -0.06], [0, 0.82, 0.56], 0.07, RED); // the low down tube (step-through)
      tube(g, [0, 0.62, -0.25], [0, 0.9, 0.52], 0.06, RED); // the second, curved-looking tube
      tube(g, [0, 0.78, 0.6], [0, 1.02, 0.5], 0.075, RED); // head tube
      for (const s of [-1, 1]) {
        tube(g, [0, 0.42, -0.06], [s * 0.07, R, -0.78], 0.04, RED); // chain stays
        tube(g, [0, 0.9, -0.34], [s * 0.07, R, -0.78], 0.035, RED); // seat stays
      }
      tube(g, [0, 0.98, -0.38], [0, 1.06, -0.42], 0.04, STEEL); // seat post
      flat(g, [[-0.1, -0.16], [0.1, -0.16], [0.07, 0.12], [0, 0.2], [-0.07, 0.12]], SADDLE, 'saddle', { y: 1.07, z: -0.43 });
      flat(g, rect(0.3, 0.42, -0.21), STEEL, 'rack', { y: 0.98, z: -0.76 }); // the rack behind
      for (const s of [-1, 1]) tube(g, [s * 0.13, 0.98, -0.95], [s * 0.07, R, -0.78], 0.025, STEEL);
      tube(g, [0, R + 0.5, -0.5], [0, R + 0.48, -1.1], 0.06, RED); // mudguard (a strip over the wheel)
      const crank = crankset(g, [0, 0.42, -0.06]);
      // the front: fork, wheel, handlebar and basket turn together about the head tube
      const steer = new THREE.Group();
      steer.position.set(0, 0, 0.56);
      g.add(steer);
      const front = wheel(steer, R, [0, R, 0.22]);
      for (const s of [-1, 1]) tube(steer, [s * 0.06, 0.8, 0.03], [s * 0.07, R, 0.22], 0.04, RED);
      tube(steer, [0, R + 0.5, 0.0], [0, R + 0.46, 0.55], 0.06, RED); // front mudguard
      tube(steer, [0, 1.0, -0.04], [0, 1.24, -0.1], 0.04, STEEL); // stem
      tube(steer, [-0.36, 1.26, -0.2], [0.36, 1.26, -0.2], 0.04, STEEL); // the bar, swept back
      tube(steer, [0, 1.24, -0.1], [0, 1.26, -0.2], 0.04, STEEL);
      for (const s of [-1, 1]) tube(steer, [s * 0.36, 1.26, -0.2], [s * 0.46, 1.26, -0.28], 0.06, '#6b4a32'); // grips
      // the wicker basket: a front, two sides and a floor
      const basket = new THREE.Group();
      basket.position.set(0, 0.92, 0.12);
      steer.add(basket);
      const wick = P2.drawnPiece((gg, ink) => {
        gg.fillStyle = ink(WICKER);
        D.rect(gg, -0.22, 0, 0.44, 0.26, 0.03);
        gg.strokeStyle = ink(P2.shade(WICKER, -0.3), 'print');
        gg.lineWidth = 0.012;
        for (let y = 0.04; y < 0.26; y += 0.05) { gg.beginPath(); gg.moveTo(-0.22, y); gg.lineTo(0.22, y); gg.stroke(); }
        for (let x = -0.2; x < 0.22; x += 0.06) { gg.beginPath(); gg.moveTo(x, 0); gg.lineTo(x, 0.26); gg.stroke(); }
      }, { w: 0.46, h: 0.28, name: 'basket' });
      for (const [x, z, ry] of [[0, 0.18, 0], [0, -0.18, Math.PI], [-0.22, 0, -Math.PI / 2], [0.22, 0, Math.PI / 2]]) {
        const m = drawn(wick, 'basket');
        m.position.set(x, 0, z);
        m.rotation.y = ry;
        if (Math.abs(x) > 0) m.scale.x = 0.82;
        basket.add(m);
      }
      flat(basket, rect(0.44, 0.36, -0.18), P2.shade(WICKER, -0.15), 'basket-floor', { y: 0.01 });
      const stand = tube(g, [-0.06, 0.4, -0.2], [-0.3, 0.0, -0.36], 0.03, STEEL); // the kickstand (put up to ride)
      g.userData = {
        wheels: [rear, front], crank, steer, stand,
        saddle: [0, 1.1, -0.44], bars: [0, 1.26, 0.3], pedals: [0, 0.42, -0.06],
        wheelbase: 1.56, leans: true,
      };
      return g;
    },
    // a Christiania: a box in front on two wheels, turned on a pivot by a bar on its back wall; the rider behind
    christiania() {
      const g = new THREE.Group();
      const RR = 0.5;
      const RF = 0.36;
      const FRAME = '#2f4a3e';
      const rear = wheel(g, RR, [0, RR, -1.25]);
      tube(g, [0, 0.46, -0.62], [0, 1.0, -0.9], 0.075, FRAME); // seat tube
      tube(g, [0, 0.46, -0.62], [0, 0.58, 0.0], 0.085, FRAME); // the beam to the pivot
      tube(g, [0, 0.92, -0.86], [0, 0.72, 0.0], 0.07, FRAME); // the top beam
      for (const s of [-1, 1]) {
        tube(g, [0, 0.46, -0.62], [s * 0.07, RR, -1.25], 0.04, FRAME);
        tube(g, [0, 0.92, -0.86], [s * 0.07, RR, -1.25], 0.035, FRAME);
      }
      tube(g, [0, 1.0, -0.9], [0, 1.08, -0.94], 0.04, STEEL);
      flat(g, [[-0.11, -0.17], [0.11, -0.17], [0.08, 0.12], [0, 0.21], [-0.08, 0.12]], SADDLE, 'saddle-c', { y: 1.09, z: -0.95 });
      tube(g, [0, RR + 0.52, -0.95], [0, RR + 0.5, -1.55], 0.065, FRAME); // mudguard
      tube(g, [0, 0.5, 0.0], [0, 0.78, 0.0], 0.12, STEEL); // the pivot
      const crank = crankset(g, [0, 0.46, -0.62]);
      // the box turns on the pivot: floor, sides, a bench for children, two wheels under it, the bar on its back wall
      const steer = new THREE.Group();
      g.add(steer);
      const z0 = 0.18;
      const z1 = 1.42;
      const xw = 0.52;
      const y0 = 0.42;
      const hgt = 0.5;
      flat(steer, rect(xw * 2, z1 - z0, -(z1 - z0) / 2), P2.shade(WOOD, -0.1), 'box-floor', { y: y0, z: (z0 + z1) / 2 });
      const side = plankPrint(z1 - z0, hgt);
      for (const s of [-1, 1]) {
        const m = drawn(side, 'box-side');
        m.position.set(s * xw, y0, (z0 + z1) / 2);
        m.rotation.y = s * Math.PI / 2;
        steer.add(m);
      }
      const end = plankPrint(xw * 2, hgt);
      const back = drawn(end, 'box-end');
      back.position.set(0, y0, z0);
      steer.add(back);
      const frontWall = new THREE.Group(); // the front leans out, as the real one does
      frontWall.position.set(0, y0, z1);
      frontWall.rotation.x = 0.28;
      frontWall.add(drawn(end, 'box-end'));
      steer.add(frontWall);
      flat(steer, rect(xw * 2 - 0.08, 0.26, -0.13), WOOD, 'bench', { y: y0 + 0.24, z: z0 + 0.2 }); // the children's bench
      const wl = wheel(steer, RF, [-xw - 0.1, RF, 0.86]);
      const wr = wheel(steer, RF, [xw + 0.1, RF, 0.86]);
      tube(steer, [-xw - 0.1, RF, 0.86], [xw + 0.1, RF, 0.86], 0.05, FRAME); // the axle
      for (const s of [-1, 1]) tube(steer, [s * 0.36, y0 + hgt, z0], [s * 0.4, 1.24, z0 - 0.24], 0.045, FRAME);
      tube(steer, [-0.44, 1.24, z0 - 0.24], [0.44, 1.24, z0 - 0.24], 0.045, FRAME);
      for (const s of [-1, 1]) tube(steer, [s * 0.44, 1.24, z0 - 0.24], [s * 0.56, 1.24, z0 - 0.24], 0.065, '#6b4a32');
      // in the box: a red ball and a picnic basket
      const ball = drawn(P2.drawnPiece((gg, ink) => { gg.fillStyle = ink('#d9473a'); D.ell(gg, 0, 0.13, 0.13, 0.13); gg.fillStyle = ink('#f3e2a0', 'print'); D.rect(gg, -0.13, 0.11, 0.26, 0.04); }, { w: 0.28, h: 0.28, name: 'ball' }), 'ball');
      ball.position.set(0.22, y0, 1.0);
      steer.add(ball);
      const ball2 = ball.clone(); ball2.rotation.y = Math.PI / 2; steer.add(ball2);
      const hamper = drawn(P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(WICKER); D.rect(gg, -0.16, 0, 0.32, 0.2, 0.03); gg.strokeStyle = ink('#7a5a32'); gg.lineWidth = 0.025; gg.beginPath(); gg.arc(0, 0.2, 0.12, Math.PI, 0); gg.stroke(); }, { w: 0.34, h: 0.34, name: 'hamper' }), 'hamper');
      hamper.position.set(-0.24, y0, 1.1);
      steer.add(hamper);
      g.userData = {
        wheels: [rear, wl, wr], crank, steer, stand: null,
        saddle: [0, 1.12, -0.95], bars: [0, 1.24, z0 - 0.24], pedals: [0, 0.46, -0.62],
        wheelbase: 2.1, leans: false,
      };
      return g;
    },
  };
  return (kind) => MODELS[kind]();
}

/** How each rides (in world units and seconds): its top speed, how quickly it gets there, how far the front turns. */
export const BIKE_RIDE = {
  bike: { speed: 6, accel: 4, brake: 9, maxSteer: 0.5, steerRate: 2.4, turnBase: 1.5, name: ['Cykel', 'Bicycle'] },
  christiania: { speed: 4.2, accel: 2.4, brake: 7, maxSteer: 0.6, steerRate: 1.4, turnBase: 2.2, name: ['Christianiacykel', 'Christiania bike'] },
};
