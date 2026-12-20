/**
 * A real 3D tree, grown from its form (src/assets/tree-forms.js), not cut from paper: a stem and branches as tapered
 * tubes with bark, and the leaves as clusters of crossed leaf cards round the outer twigs. The crown is shaded as one
 * soft volume (each leaf card's normal points out from the crown's middle) and darker inside and underneath, so it
 * reads as a mass of leaves lit from above, the way a real crown does.
 *
 *   growTree(species, seed)                          the skeleton, at height 1: { branches, leaves, litter, env }
 *   buildTree3d({ species, seed, height, season })   a THREE.Group, its foot at the origin, `height` units tall:
 *                                                    two meshes (bark, leaves), both casting shadows
 *
 * The same seed grows the same tree. Seasons: spring and summer in leaf, autumn turning and thinning with leaves on
 * the ground and fine twigs showing, winter bare. It sways in the wind (the vertex shader; the leaves flutter too).
 */
import * as THREE from 'three';
import { TREE_FORMS } from '../../../assets/tree-forms.js';
import { TREE_LOOK, TREE_SEASONS } from '../../../assets/trees.js';
import { SPECIES } from '../../../core/trees.js';
import { getImage, imageCanvas } from '../../../assets/images.js';
import { leafSlot } from '../../../assets/image-slots.js';

const TAU = Math.PI * 2;
/**
 * How much of a tree is drawn, by how near it is: near, everything; far, a third of the leaf clusters (bigger, so the
 * crown is as full) and no twigs; distant, the trunk and limbs and a few big clusters. The tree is the same tree.
 */
export const DETAIL = {
  near: { per: 1, size: 1, maxLevel: 9, cards: null, twigs: true },
  far: { per: 0.18, size: 1.9, maxLevel: 1, cards: 2, twigs: false, stride: 2, sides: [6, 4, 3] },
  distant: { per: 0.035, size: 3.6, maxLevel: 1, cards: 2, twigs: false, stride: 3, sides: [4, 3, 3] },
};
const GOLDEN = 2.39996; // radians: the next branch turns this far round its parent, as leaves and buds do

function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const pick = ([a, b], r) => lerp(a, b, r);

/** The crown's envelope at height 1: how wide it is at each height, and how far a branch can grow before it leaves. */
function envelope({ base, width, widest = 0.4, flat = 1, shape = 'ovoid', taper = 1 }) {
  const R = width / 2;
  const cone = shape === 'cone';
  const mid = cone ? lerp(base, 1, 0.3) : lerp(base, 1, widest);
  const radiusAt = (y) => {
    if (y <= base || y >= 1) return 0;
    if (cone) return R * Math.min(1, ((1 - y) / (1 - base)) ** taper * Math.min(1, (y - base) / 0.04 + 0.6)); // widest at the foot, to a point
    if (y < mid) return R * Math.sqrt(Math.max(0, 1 - ((mid - y) / (mid - base)) ** 2));
    return R * Math.max(0, 1 - ((y - mid) / (1 - mid)) ** (2 / flat)) ** 0.5;
  };
  const inside = (p, k = 1) => Math.hypot(p.x, p.z) <= radiusAt(p.y) * k;
  return {
    R, base, mid, radiusAt, inside,
    centre: new THREE.Vector3(0, mid, 0),
    /** how far from p along d until the envelope is left (at least a little, so every branch grows) */
    exit(p, d) {
      const q = new THREE.Vector3();
      let s = 0;
      while (s < 1.4) {
        q.copy(p).addScaledVector(d, s + 0.01);
        if (!inside(q)) break;
        s += 0.01;
      }
      return Math.max(s, 0.04);
    },
  };
}

/** Two axes square to d, so a direction can be turned round d. */
function frameOf(d) {
  const a = Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(d, a).normalize();
  return [u, new THREE.Vector3().crossVectors(d, u).normalize()];
}

/** The skeleton: every branch as points and radii along it, the leaf clusters, and the leaves fallen round the foot. */
export function growTree(species, seed = 1, { twigs = false, detail = 'near' } = {}) {
  const D = DETAIL[detail] ?? DETAIL.near;
  const form = TREE_FORMS[species] ?? TREE_FORMS.linden;
  const rnd = rng(seed * 7919 + 13);
  const env = envelope({ width: (SPECIES[species] ?? SPECIES.linden).crown, ...form.crown });
  const branches = [];

  /** One branch: grown in steps from p0 along d, bending (wander, rise), kept inside the crown, tapering to tip. */
  function line(p0, d0, length, r0, tip, { wander, rise, segs, level, keepIn, parent = null }) {
    const pts = [p0.clone()];
    const dirs = [d0.clone()];
    const d = d0.clone();
    const p = p0.clone();
    const step = length / segs;
    for (let i = 1; i <= segs; i++) {
      d.x += (rnd() - 0.5) * wander * 2;
      d.z += (rnd() - 0.5) * wander * 2;
      d.y += (rnd() - 0.5) * wander + rise / segs;
      d.normalize();
      if (keepIn && !env.inside(p, 1.02)) { // back toward the crown's middle at its height
        const back = new THREE.Vector3(-p.x, (env.mid - p.y) * 0.5, -p.z).normalize();
        d.lerp(back, 0.35).normalize();
      }
      p.addScaledVector(d, step);
      pts.push(p.clone());
      dirs.push(d.clone());
    }
    const r = pts.map((_, i) => r0 * lerp(1, tip, (i / segs) ** 0.8));
    const b = { pts, dirs, r, level, length, parent };
    branches.push(b);
    return b;
  }
  const at = (b, t) => {
    const f = t * (b.pts.length - 1);
    const i = Math.min(b.pts.length - 2, Math.floor(f));
    const k = f - i;
    return {
      p: b.pts[i].clone().lerp(b.pts[i + 1], k),
      d: b.dirs[i].clone().lerp(b.dirs[i + 1], k).normalize(),
      r: lerp(b.r[i], b.r[i + 1], k),
    };
  };

  function branchOut(parent, li) {
    const L = form.levels[li];
    if (!L) return;
    const n = Math.round(pick(L.count, rnd()));
    let az = rnd() * TAU;
    const whorl = L.whorl ?? 1; // conifers: branches in whorls round the stem, a whorl every so far up
    for (let k = 0; k < n; k++) {
      const ring = Math.floor(k / whorl);
      const rings = Math.ceil(n / whorl);
      const t = whorl > 1 ? lerp(L.from, L.to, (ring + 0.5 + (rnd() - 0.5) * 0.3) / rings) : lerp(L.from, L.to, (k + 0.2 + rnd() * 0.6) / n);
      const { p, d, r } = at(parent, t);
      az = whorl > 1 ? ring * 0.9 + ((k % whorl) / whorl) * TAU + (rnd() - 0.5) * 0.5 : az + GOLDEN + (rnd() - 0.5) * 0.6;
      const [u, w] = frameOf(d);
      const out = u.multiplyScalar(Math.cos(az)).addScaledVector(w, Math.sin(az));
      const ang = pick(L.angle, rnd());
      const cd = L.hang // weeping: the twig hangs straight down, a little out from where it starts
        ? new THREE.Vector3(out.x * 0.3 + p.x * 0.6, -1, out.z * 0.3 + p.z * 0.6).normalize()
        : d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(out, Math.sin(ang)).normalize();
      const reach = (L.hang ? pick(L.length ?? [0.15, 0.3], rnd()) : env.exit(p, cd)) * pick(L.reach, rnd());
      const length = Math.max(0.035, Math.min(reach, L.hang ? 1 : parent.length * (li === 0 ? 0.9 : 0.75)));
      const radius = Math.max(0.0012, Math.min(r * 0.85, r * L.ratio * (0.8 + rnd() * 0.4) * (li === 0 ? 1.6 - t * 0.8 : 1)));
      const segs = Math.max(3, Math.min(10, Math.round(length / 0.035)));
      const child = line(p, cd, length, radius, 0.28, { wander: L.wander, rise: L.rise, segs, level: li + 1, keepIn: !L.hang, parent });
      branchOut(child, li + 1);
    }
  }

  // the stem: up through the crown as a leader, leaning a little; the limbs spring from it
  const T = form.trunk;
  const lean = new THREE.Vector3((rnd() - 0.5) * T.lean * 2, 1, (rnd() - 0.5) * T.lean * 2).normalize();
  const trunk = line(new THREE.Vector3(), lean, T.leader, (SPECIES[species] ?? SPECIES.linden).trunk ?? T.radius, 0.12, { wander: T.wander * 0.4, rise: 0, segs: 14, level: 0, keepIn: false });
  branchOut(trunk, 0);

  // leaf clusters along the outer twigs
  const F = form.leaves;
  const last = form.levels.length;
  // the fine twigs (when the leaves are thin or gone): short, thin, off the outermost branches, their own randomness
  // so the rest of the tree is the same tree with or without them
  if (twigs && D.twigs && form.twigs) {
    const W = form.twigs;
    const tr = rng(seed * 104729 + 1);
    for (const b of branches.filter((x) => x.level === last)) {
      const n = Math.round(pick(W.count, tr()));
      for (let k = 0; k < n; k++) {
        const { p, d, r } = at(b, 0.3 + 0.7 * tr());
        const [u, w] = frameOf(d);
        const az = tr() * TAU;
        const ang = pick(W.angle, tr());
        const out = u.multiplyScalar(Math.cos(az)).addScaledVector(w, Math.sin(az));
        const cd = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(out, Math.sin(ang)).add(new THREE.Vector3(0, 0.25, 0)).normalize();
        const tw = { pts: [p, p.clone().addScaledVector(cd, pick(W.length, tr()))], dirs: [cd, cd], r: [Math.max(0.0007, r * 0.6), 0.0003], level: last + 1, length: 0, parent: b };
        branches.push(tw);
      }
    }
  }
  const leaves = [];
  let carry = 0;
  const clumps = new Map(); // a clump: the leaves on one branch of the last-but-one order, shaded as one mass
  const onFrom = F.from ?? last - 1; // the leaves grow on the branches of this order and finer (not the stem)
  const clumpLevel = F.clump ?? last - 1; // a clump: the leaves on one branch of this order
  for (const b of branches) {
    if (b.level < onFrom || b.level > last || b.level === 0) continue; // not on the trunk and limbs, nor the fine twigs
    let home = b;
    while (home.level > clumpLevel && home.parent) home = home.parent;
    if (!clumps.has(home)) clumps.set(home, { centre: new THREE.Vector3(), n: 0, gone: rnd() });
    const clump = clumps.get(home);
    // how many clusters this branch carries: the fraction carries on to the next branch, so a light tree (far off) has
    // a few clusters spread over the crown rather than at least one on every twig
    carry += b.length * F.per * D.per * (b.level === last ? 1 : F.inner ?? 0.45);
    const n = D.per < 1 ? Math.floor(carry) : Math.max(1, Math.round(carry));
    carry -= n;
    if (!n) continue;
    for (let i = 0; i < n; i++) {
      const t = lerp(b.level === last ? F.along : F.alongInner ?? F.along, 1, (i + rnd()) / n);
      const { p } = at(b, t);
      p.x += (rnd() - 0.5) * F.size * 0.8;
      p.y += (rnd() - 0.5) * F.size * 0.6;
      p.z += (rnd() - 0.5) * F.size * 0.8;
      clump.centre.add(p);
      clump.n++;
      leaves.push({ p, clump, size: F.size * D.size * (0.75 + rnd() * 0.5), r: rnd(), tone: rnd(), turn: rnd() });
    }
  }
  for (const c of clumps.values()) if (c.n) c.centre.divideScalar(c.n);
  // leaves on the ground round the foot, thicker under the crown
  const litter = [];
  for (let i = 0; i < (form.evergreen ? 0 : F.litter); i++) {
    const a = rnd() * TAU;
    const d = env.R * 1.15 * Math.sqrt(rnd());
    litter.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, turn: rnd() * TAU, size: F.size * (0.3 + rnd() * 0.2), tone: rnd() });
  }
  return { form, env, branches, leaves, litter, detail: D };
}

// --- textures, drawn once -------------------------------------------------------------------------------------------

const textures = {};

/**
 * How a cluster of each kind of leaf is drawn (in greys: the leaf colour is the vertex colour): how many leaves or
 * sprays, how long (px on a 256 px card), how far out from the middle they spread, and the outline of one, drawn at
 * the origin pointing along +x. Broad leaves have a midrib and veins; needles and scales are drawn as sprays.
 */
const LEAF_SHAPES = {
  heart: { n: 34, len: [24, 36], spread: 84 },
  palmate: { n: 22, len: [30, 42], spread: 80 }, // maple, plane: five lobes
  oval: { n: 36, len: [22, 32], spread: 86 }, // beech, elm, hornbeam, cherry, fruit
  lobed: { n: 30, len: [26, 36], spread: 84 }, // oak: wavy lobes
  compound: { n: 9, len: [54, 70], spread: 60 }, // horse chestnut: seven leaflets from one point
  pinnate: { n: 12, len: [46, 62], spread: 70 }, // ash, robinia, walnut, rowan: leaflets in pairs along a stalk
  narrow: { n: 44, len: [30, 42], spread: 86 }, // willow
  small: { n: 46, len: [16, 22], spread: 92 }, // birch
  fan: { n: 30, len: [22, 30], spread: 84 }, // ginkgo
  needles: { n: 10, len: [70, 96], spread: 60, spray: true }, // pine: long needles in bunches
  short: { n: 12, len: [64, 88], spread: 62, spray: true }, // spruce: short needles all round the twig
  scales: { n: 9, len: [70, 96], spread: 58, spray: true }, // thuja: flat scaly sprays
  flat: { n: 11, len: [64, 90], spread: 60, spray: true }, // yew: flat needles in two rows
};

function leafOutline(g, shape, L, rnd) {
  const W = L * 0.86;
  g.beginPath();
  if (shape === 'heart') {
    g.moveTo(L * 0.06, 0);
    g.bezierCurveTo(-L * 0.08, -W * 0.62, L * 0.42, -W * 0.82, L, -W * 0.04);
    g.bezierCurveTo(L * 0.5, W * 0.78, -L * 0.1, W * 0.6, L * 0.06, 0);
  } else if (shape === 'palmate') { // five pointed lobes round the stalk's end
    for (let k = 0; k <= 60; k++) {
      const a = -Math.PI + (k / 60) * TAU;
      const lobe = Math.abs(Math.cos(2.5 * (a + Math.PI / 2))) ** 0.7;
      const r = L * 0.5 * (0.5 + 0.5 * lobe) * (a > Math.PI * 0.75 || a < -Math.PI * 0.75 ? 0.6 : 1);
      const x = L * 0.45 + Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (k) g.lineTo(x, y); else g.moveTo(x, y);
    }
  } else if (shape === 'lobed') { // oak: an oval with rounded lobes along its sides
    for (let k = 0; k <= 40; k++) {
      const t = k / 40;
      const w = W * 0.42 * Math.sin(Math.PI * t) ** 0.8 * (0.68 + 0.32 * Math.abs(Math.sin(t * Math.PI * 4.5)));
      if (k) g.lineTo(t * L, -w); else g.moveTo(0, 0);
    }
    for (let k = 40; k >= 0; k--) {
      const t = k / 40;
      g.lineTo(t * L, W * 0.42 * Math.sin(Math.PI * t) ** 0.8 * (0.68 + 0.32 * Math.abs(Math.sin(t * Math.PI * 4.5 + 0.6))));
    }
  } else if (shape === 'fan') { // ginkgo: a fan with a notch in its edge
    g.moveTo(0, 0);
    g.lineTo(L * 0.85, -L * 0.48);
    g.quadraticCurveTo(L * 1.05, -L * 0.2, L * 0.92, -L * 0.03);
    g.lineTo(L * 0.8, 0);
    g.lineTo(L * 0.92, L * 0.03);
    g.quadraticCurveTo(L * 1.05, L * 0.2, L * 0.85, L * 0.48);
  } else { // oval, narrow, small, a leaflet: pointed at the tip
    const w = shape === 'narrow' ? L * 0.2 : shape === 'small' ? L * 0.66 : shape === 'leaflet' ? L * 0.36 : L * 0.55;
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.22, -w * 0.75, L * 0.7, -w * 0.62, L, 0);
    g.bezierCurveTo(L * 0.7, w * 0.62, L * 0.22, w * 0.75, 0, 0);
  }
  g.closePath();
}

/** One leaf (or a compound leaf's leaflets), filled and veined. v: its grey. */
function drawLeaf(g, shape, L, v, rnd) {
  const fill = (vv) => {
    const grad = g.createLinearGradient(0, -L * 0.4, 0, L * 0.4);
    grad.addColorStop(0, `rgb(${vv},${vv},${vv})`);
    grad.addColorStop(1, `rgb(${vv - 28},${vv - 28},${vv - 28})`);
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(60,60,50,0.18)';
    g.lineWidth = 1;
    g.stroke();
  };
  g.strokeStyle = 'rgb(120,120,110)';
  g.lineWidth = 2;
  if (shape === 'compound') { // seven leaflets from the stalk's end
    g.beginPath(); g.moveTo(-18, 0); g.lineTo(0, 0); g.stroke();
    for (let k = -3; k <= 3; k++) {
      g.save();
      g.rotate(k * 0.42);
      leafOutline(g, 'leaflet', L * (1 - Math.abs(k) * 0.13), rnd);
      fill(v - Math.abs(k) * 4);
      g.restore();
    }
    return;
  }
  if (shape === 'pinnate') { // pairs of leaflets along a stalk, one at the tip
    g.beginPath(); g.moveTo(-8, 0); g.lineTo(L, 0); g.stroke();
    for (let k = 0; k < 4; k++) {
      for (const s of [-1, 1]) {
        g.save();
        g.translate(L * (0.18 + k * 0.2), 0);
        g.rotate(s * 1.05);
        leafOutline(g, 'leaflet', L * 0.34, rnd);
        fill(v);
        g.restore();
      }
    }
    g.save(); g.translate(L * 0.92, 0); leafOutline(g, 'leaflet', L * 0.36, rnd); fill(v); g.restore();
    return;
  }
  g.beginPath(); g.moveTo(shape === 'palmate' ? -10 : -12, 0); g.lineTo(0, 0); g.stroke(); // the stalk
  leafOutline(g, shape, L, rnd);
  fill(v);
  g.strokeStyle = 'rgba(255,255,240,0.35)'; // the midrib and veins
  g.lineWidth = 1;
  g.beginPath();
  if (shape === 'palmate') for (let k = -2; k <= 2; k++) { g.moveTo(0, 0); g.lineTo(L * 0.45 + Math.cos(k * 0.75) * L * 0.42, Math.sin(k * 0.75) * L * 0.42); }
  else if (shape === 'fan') for (let k = -3; k <= 3; k++) { g.moveTo(0, 0); g.lineTo(L * 0.85, k * L * 0.12); }
  else { g.moveTo(L * 0.04, 0); g.lineTo(L * 0.92, 0); for (const s of [-1, 1]) { g.moveTo(L * 0.25, 0); g.lineTo(L * 0.5, s * L * 0.18); } }
  g.stroke();
}

/** A spray of needles or scales along a twig, pointing along +x. */
function drawSpray(g, shape, L, v, rnd) {
  const c = (vv, a = 1) => `rgba(${vv},${vv},${vv},${a})`;
  g.strokeStyle = c(110);
  g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke(); // the twig
  if (shape === 'needles') { // pine: bunches of long needles near the twig's end
    for (let k = 0; k < 70; k++) {
      const t = 0.35 + 0.65 * rnd();
      const a = (rnd() - 0.5) * 2.4;
      const l = L * (0.35 + rnd() * 0.25);
      g.strokeStyle = c(v - 20 + Math.round(rnd() * 40));
      g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(t * L, 0); g.lineTo(t * L + Math.cos(a * 0.6 + 0.3) * l, Math.sin(a) * l * 0.7); g.stroke();
    }
  } else if (shape === 'short' || shape === 'flat') { // spruce: short needles all round; yew: two flat rows
    const flat = shape === 'flat';
    for (let k = 0; k < (flat ? 44 : 90); k++) {
      const t = rnd();
      const side = flat ? (k % 2 ? 1 : -1) : (rnd() < 0.5 ? 1 : -1);
      const l = L * (flat ? 0.16 : 0.1 + rnd() * 0.05) * (1 - t * 0.35);
      const a = side * (flat ? 1.25 : 0.4 + rnd() * 1.1);
      g.strokeStyle = c(v - 15 + Math.round(rnd() * 30));
      g.lineWidth = flat ? 3.2 : 1.8;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(t * L, 0); g.lineTo(t * L + Math.cos(a) * l, Math.sin(a) * l); g.stroke();
    }
    if (!flat) for (let k = 0; k < 4; k++) { // a few side shoots
      const t = 0.2 + k * 0.18;
      const s = k % 2 ? 1 : -1;
      for (let j = 0; j < 18; j++) {
        const u = rnd();
        const x = t * L + u * L * 0.3;
        const y = s * u * L * 0.22;
        const a = (rnd() - 0.5) * 3;
        g.strokeStyle = c(v - 10 + Math.round(rnd() * 25));
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke();
      }
    }
  } else { // thuja: flat, branching sprays of tiny scales
    const branch = (x0, y0, a, l, depth) => {
      const steps = Math.max(3, Math.round(l / 6));
      for (let k = 0; k < steps; k++) {
        const x = x0 + Math.cos(a) * (k * l) / steps;
        const y = y0 + Math.sin(a) * (k * l) / steps;
        g.fillStyle = c(v - 10 + Math.round(rnd() * 25));
        g.beginPath(); g.ellipse(x, y, 4.2 - depth, 3 - depth * 0.6, a, 0, TAU); g.fill();
        if (depth < 2 && k % 2 === 1 && k < steps - 1) branch(x, y, a + (k % 4 === 1 ? 0.8 : -0.8), l * 0.45, depth + 1);
      }
    };
    branch(0, 0, 0, L, 0);
  }
}

export function leafTexture(shape, species) {
  const slot = species ? leafSlot(species) : null;
  const art = slot ? getImage(slot) : null;
  const key = art ? `img|${slot}` : shape;
  if (textures[key]) return textures[key];
  if (art) { // custom cluster: keep the 256 px card, alphaTest and anisotropy of the procedural leaf
    const tex = new THREE.CanvasTexture(imageCanvas(art, 256, 256));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return (textures[key] = tex);
  }
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rnd = rng(shape.length * 101 + 7);
  const K = LEAF_SHAPES[shape] ?? LEAF_SHAPES.heart;
  for (let i = 0; i < K.n; i++) {
    const k = i / K.n; // back to front: the leaves behind darker
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * K.spread * (K.spray ? 0.5 : 1);
    const L = pick(K.len, rnd());
    g.save();
    g.translate(S / 2 + Math.cos(a) * d - (K.spray ? Math.cos(a) * L * 0.4 : 0), S / 2 + Math.sin(a) * d - (K.spray ? Math.sin(a) * L * 0.4 : 0));
    g.rotate(a + (rnd() - 0.5) * (K.spray ? 0.6 : 1.4));
    const v = Math.round(185 + k * 55 + rnd() * 15);
    if (K.spray) drawSpray(g, shape, L, v, rnd);
    else drawLeaf(g, shape, L, v, rnd);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return (textures[key] = tex);
}

/**
 * Bark, in greys (its colour is the vertex colour), by pattern: fissured (linden, oak, ash, robinia: vertical
 * furrows between plates), smooth (beech, hornbeam: smooth and faintly mottled), birch (white with black marks across),
 * plane (peeling patches), cherry (glossy with bands of pores across), scaly (pine, spruce: irregular plates).
 */
function barkTexture({ pattern = 'fissured', furrows = 26, plates = 0.35 }) {
  const art = getImage('bark');
  const key = art ? 'bark|img' : `bark|${pattern}|${furrows}|${plates}`;
  if (textures[key]) return textures[key];
  if (art) {
    const tex = new THREE.CanvasTexture(imageCanvas(art, 128, 256));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return (textures[key] = tex);
  }
  const W = 128;
  const Hh = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Hh;
  const g = c.getContext('2d');
  const rnd = rng(furrows * 31 + pattern.length * 7 + 3);
  const grey = (v, a) => `rgba(${v},${v},${v},${a})`;
  g.fillStyle = '#e8e8e8';
  g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 900; i++) { // grain
    g.fillStyle = grey(195 + Math.round(rnd() * 60), pattern === 'smooth' || pattern === 'birch' ? 0.25 : 0.5);
    g.fillRect(rnd() * W, rnd() * Hh, 1 + rnd() * 2, 2 + rnd() * 5);
  }
  if (pattern === 'fissured' || pattern === 'scaly') {
    for (let i = 0; i < furrows; i++) { // fissures, wandering down and wrapping round
      let x = rnd() * W;
      g.strokeStyle = grey(40, 0.35 + rnd() * 0.4);
      g.lineWidth = 1 + rnd() * (pattern === 'scaly' ? 1.5 : 2.2);
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= Hh; y += 16) { x += (rnd() - 0.5) * (pattern === 'scaly' ? 14 : 7); g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < plates * (pattern === 'scaly' ? 160 : 60); i++) { // cracks across, between the plates
      g.strokeStyle = grey(50, 0.4);
      g.lineWidth = 1;
      const x = rnd() * W;
      const y = rnd() * Hh;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 + rnd() * 10, y + (rnd() - 0.5) * 3); g.stroke();
    }
  } else if (pattern === 'smooth') {
    for (let i = 0; i < 40; i++) { g.fillStyle = grey(200 + Math.round(rnd() * 50), 0.3); g.beginPath(); g.ellipse(rnd() * W, rnd() * Hh, 6 + rnd() * 10, 10 + rnd() * 20, 0, 0, TAU); g.fill(); }
  } else if (pattern === 'birch') { // white, with black dashes across and darker marks
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 70; i++) { g.fillStyle = grey(30, 0.75); g.fillRect(rnd() * W, rnd() * Hh, 6 + rnd() * 22, 1.5 + rnd() * 2.5); }
    for (let i = 0; i < 10; i++) { g.fillStyle = grey(40, 0.7); g.beginPath(); g.ellipse(rnd() * W, rnd() * Hh, 4 + rnd() * 8, 3 + rnd() * 5, 0, 0, TAU); g.fill(); }
  } else if (pattern === 'plane') { // patches where the bark has peeled
    for (let i = 0; i < 60; i++) {
      g.fillStyle = grey(rnd() < 0.5 ? 175 : 245, 0.7);
      g.beginPath();
      const x = rnd() * W;
      const y = rnd() * Hh;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) g.lineTo(x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 30);
      g.fill();
    }
  } else if (pattern === 'cherry') { // bands of pores across a glossy bark
    for (let y = 4; y < Hh; y += 10 + rnd() * 8) { g.fillStyle = grey(70, 0.45); g.fillRect(0, y, W, 1.5 + rnd()); }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return (textures[key] = tex);
}

// --- meshes ---------------------------------------------------------------------------------------------------------

const col = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };

/** Every branch as a tapered tube along its points (parallel-transported rings), with bark mapped round and along. */
function barkGeometry(tree, barkHex) {
  const pos = [];
  const nor = [];
  const uv = [];
  const colours = [];
  const index = [];
  const base = new THREE.Color(barkHex);
  const { flare } = tree.form.trunk;
  const D = tree.detail ?? DETAIL.near;
  for (const b of tree.branches) {
    if (b.level > D.maxLevel) continue;
    const sides = D.sides ? D.sides[Math.min(2, b.level)] : b.level === 0 ? 10 : b.level === 1 ? 7 : b.level === 2 ? 5 : 3;
    const first = pos.length / 3;
    let [u, w] = frameOf(b.dirs[0]);
    let along = 0;
    const keep = b.pts.map((_, i) => i).filter((i) => i % (D.stride ?? 1) === 0 || i === b.pts.length - 1); // fewer rings further off
    for (let ki = 0; ki < keep.length; ki++) {
      const i = keep[ki];
      const p = b.pts[i];
      const d = b.dirs[i];
      if (ki > 0) { // carry the frame along the bend without twisting
        along += p.distanceTo(b.pts[keep[ki - 1]]);
        u = u.clone().addScaledVector(d, -u.dot(d)).normalize();
        w = new THREE.Vector3().crossVectors(d, u).normalize();
      }
      let r = b.r[i];
      if (b.level === 0 && p.y < 0.07) r *= 1 + (flare - 1) * (1 - p.y / 0.07) ** 2; // the foot spreads into roots
      const shadeK = b.level === 0 ? lerp(0.85, 1, Math.min(1, p.y / 0.3)) : 1.05 + b.level * 0.05;
      col.copy(base).multiplyScalar(shadeK);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * TAU;
        const n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
        pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
        nor.push(n.x, n.y, n.z);
        uv.push((j / sides) * (b.level === 0 ? 2 : 1), along / 0.05);
        colours.push(col.r, col.g, col.b);
      }
    }
    for (let i = 0; i < keep.length - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const a = first + i * (sides + 1) + j;
        const c = a + sides + 1;
        index.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  return g;
}

/** A leaf's colour: the season's, varied a little per cluster; in autumn some still green and some gone brown; some
 *  clusters in blossom (spring) or with berries (rowan, cherry, fruit) where the look has them. */
function leafColour(look, season, tone, hue, evergreen) {
  col.set(look.leaf);
  if (season === 'autumn' && !evergreen) {
    if (tone < 0.16) col.lerp(new THREE.Color('#9aa24a'), 0.55); // a few still green
    else if (tone > 0.82) col.lerp(new THREE.Color('#9a6a34'), 0.6); // a few gone brown
  }
  if (look.berry && tone > (look.bloom ? 0.7 : 0.86) && season !== 'winter') col.set(look.berry); // blossom, berries
  col.getHSL(hsl);
  col.setHSL(hsl.h + (tone - 0.5) * hue, hsl.s, hsl.l + (tone - 0.5) * 0.1);
  return col;
}

/** The leaf clusters as crossed cards, and the fallen leaves as cards flat on the ground. */
function leafGeometry(tree, look, season) {
  const { env, form } = tree;
  const pos = [];
  const nor = [];
  const uv = [];
  const colours = [];
  const index = [];
  const rnd = rng(tree.leaves.length + 5);
  const quad = (c, a, b, n, colour) => { // centre, half-axes a and b, shading normal n
    const first = pos.length / 3;
    for (const [s, t, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      pos.push(c.x + a.x * s + b.x * t, c.y + a.y * s + b.y * t, c.z + a.z * s + b.z * t);
      nor.push(n.x, n.y, n.z);
      uv.push(uu, vv);
      colours.push(colour.r, colour.g, colour.b);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const fall = season === 'autumn' && !form.evergreen ? form.leaves.fall : 0;
  if (season !== 'winter' || form.evergreen) {
    for (const L of tree.leaves) {
      if (L.r < fall * 0.6 || L.clump.gone < fall * 0.5) continue; // autumn: some leaves gone, some clumps bare
      // each clump lit as a mass of its own, within the crown as a whole: the normal leans out from both middles,
      // and the crown is darker inside and underneath
      const crown = L.p.clone().sub(env.centre);
      crown.y *= 0.8;
      const own = L.p.clone().sub(L.clump.centre);
      const n = crown.normalize().multiplyScalar(0.45).add(own.normalize().multiplyScalar(0.55)).lerp(new THREE.Vector3(0, 1, 0), 0.2).normalize();
      const edge = Math.min(1, Math.hypot(L.clump.centre.x, L.clump.centre.z) / Math.max(0.05, env.radiusAt(L.clump.centre.y) || env.R));
      const up = Math.min(1, Math.max(0, (L.p.y - env.base) / (1 - env.base)));
      const ao = 0.48 + 0.3 * edge + 0.2 * up + 0.12 * Math.max(-1, Math.min(1, (L.p.y - L.clump.centre.y) / form.leaves.size));
      const colour = leafColour(look, season, L.tone * 0.6 + L.clump.gone * 0.4, form.leaves.hue, form.evergreen).clone().multiplyScalar(ao);
      for (let k = 0; k < (tree.detail?.cards ?? form.leaves.cards); k++) {
        const facing = new THREE.Vector3(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).normalize().lerp(n, 0.45).normalize();
        const [u, w] = frameOf(facing);
        const turn = L.turn * TAU + k * 1.1;
        const a = u.clone().multiplyScalar(Math.cos(turn)).addScaledVector(w, Math.sin(turn)).multiplyScalar(L.size);
        const b = new THREE.Vector3().crossVectors(facing, a).normalize().multiplyScalar(L.size);
        quad(L.p, a, b, n, colour);
      }
    }
  }
  if (season === 'autumn' && !form.evergreen) {
    const up = new THREE.Vector3(0, 1, 0);
    for (const [i, f] of tree.litter.entries()) {
      if (i % Math.round(1 / (tree.detail?.per ?? 1)) !== 0) continue;
      const a = new THREE.Vector3(Math.cos(f.turn), 0, Math.sin(f.turn)).multiplyScalar(f.size);
      const b = new THREE.Vector3(-Math.sin(f.turn), 0, Math.cos(f.turn)).multiplyScalar(f.size);
      quad(new THREE.Vector3(f.x, 0.002 + f.tone * 0.001, f.z), a, b, up, leafColour({ leaf: look.leaf }, season, f.tone, 0.1).clone().multiplyScalar(0.92));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  return g;
}

/** The wind's clock, shared by every tree. */
const wind = { value: 0 };
const tick = () => { wind.value = performance.now() / 1000; };

/**
 * Sway in the wind, in the vertex shader (the tree's own space, foot at 0, top at 1): the crown leans and comes back,
 * more the higher up (the stem barely moves), each tree on its own phase; leaves flutter on top of that.
 */
function windy(material, { sway, flutter, speed }, phase, leaves, key, fade = false) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    before?.call(material, shader, r);
    shader.uniforms.uWind = wind;
    shader.uniforms.uPhase = { value: phase };
    if (fade) { // the game's trees fade in and out (and one detail into another) by a fine dither, not all at once
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vFade;`).replace('void main() {', `void main() {
  float dth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vFade.y > 0.5) dth = 1.0 - dth; // the one going out keeps the pixels the one coming in leaves
  if (dth >= vFade.x) discard;`);
    }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
uniform float uWind;
uniform float uPhase;${fade ? '\nattribute vec2 aFade;\nvarying vec2 vFade;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>
${fade ? 'vFade = aFade;' : ''}
{
  float ph = uPhase;
#ifdef USE_INSTANCING
  ph += instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.53; // each tree on its own rhythm
#endif
  float t = uWind * ${speed.toFixed(3)} + ph;
  float h = max(0.0, position.y - 0.12);
  float bend = h * h;
  float gust = 0.6 + 0.4 * sin(t * 0.37);
  transformed.x += (sin(t) + 0.35 * sin(t * 2.3 + 1.7)) * ${sway.toFixed(4)} * bend * gust;
  transformed.z += (sin(t * 0.83 + 2.1) + 0.3 * sin(t * 1.9)) * ${(sway * 0.6).toFixed(4)} * bend * gust;
  ${leaves ? `float f = sin(uWind * 5.3 + ph + dot(position, vec3(41.0, 23.0, 37.0)));
  transformed += vec3(f, 0.6 * f, -f) * ${flutter.toFixed(4)} * gust;` : ''}
}`);
  };
  material.customProgramCacheKey = () => `${key}${fade ? '-fade' : ''}`; // one program for every tree: the phase is a uniform
  return material;
}

/** Leaf cards lit from both sides alike: their normal is the crown's, so a card seen from behind isn't dark. */
export function leafMaterial(map) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  return m;
}

/**
 * A tree's meshes, one unit tall, for instancing: { bark: { geometry, material, depth }, leaves: same or null }. The
 * game's tree layer (world/trees.js) draws every tree of a template as an instance of it, placed, turned and sized.
 */
export function treeTemplate({ species = 'linden', seed = 1, season = 'autumn', detail = 'near', fade = false } = {}) {
  const evergreen = TREE_FORMS[species]?.evergreen;
  const tree = growTree(species, seed, { twigs: (season === 'autumn' || season === 'winter') && !evergreen, detail });
  const look = { ...TREE_LOOK[species], ...(TREE_SEASONS[season]?.[species] ?? {}) };
  const W = tree.form.wind;
  const phase = (seed * 2.399) % TAU;
  const bark = {
    geometry: barkGeometry(tree, look.trunk ?? tree.form.bark.colour),
    material: windy(new THREE.MeshLambertMaterial({ map: barkTexture(tree.form.bark), vertexColors: true }), W, phase, false, 'tree3d-bark', fade),
    depth: windy(new THREE.MeshDepthMaterial(), W, phase, false, 'tree3d-bark-depth', fade),
  };
  const geometry = leafGeometry(tree, look, season);
  let leaves = null;
  if (geometry.index.count) {
    const map = leafTexture(tree.form.leaves.shape, species);
    leaves = {
      geometry,
      material: windy(leafMaterial(map), W, phase, true, 'tree3d-leaves', fade),
      depth: windy(new THREE.MeshDepthMaterial({ map, alphaTest: 0.42 }), W, phase, true, 'tree3d-leaves-depth', fade),
    };
  }
  return { bark, leaves, crown: tree.env.R, tick };
}

/** A tree to stand in the scene: its foot at the origin, `height` units tall. */
export function buildTree3d({ species = 'linden', seed = 1, height = 3.6, season = 'autumn', detail = 'near' } = {}) {
  const t = treeTemplate({ species, seed, season, detail });
  const group = new THREE.Group();
  for (const part of [t.bark, t.leaves]) {
    if (!part) continue;
    const m = new THREE.Mesh(part.geometry, part.material);
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = part.depth;
    m.onBeforeRender = tick;
    group.add(m);
  }
  group.scale.setScalar(height);
  group.userData = { species, seed, season, height, crown: t.crown * height };
  return group;
}
