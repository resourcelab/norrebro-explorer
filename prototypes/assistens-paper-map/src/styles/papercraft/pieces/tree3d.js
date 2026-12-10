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

const TAU = Math.PI * 2;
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
function envelope({ base, width, widest, flat }) {
  const R = width / 2;
  const mid = lerp(base, 1, widest);
  const radiusAt = (y) => {
    if (y <= base || y >= 1) return 0;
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
export function growTree(species, seed = 1, { twigs = false } = {}) {
  const form = TREE_FORMS[species] ?? TREE_FORMS.linden;
  const rnd = rng(seed * 7919 + 13);
  const env = envelope(form.crown);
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
    for (let k = 0; k < n; k++) {
      const t = lerp(L.from, L.to, (k + 0.2 + rnd() * 0.6) / n);
      const { p, d, r } = at(parent, t);
      az += GOLDEN + (rnd() - 0.5) * 0.6;
      const [u, w] = frameOf(d);
      const out = u.multiplyScalar(Math.cos(az)).addScaledVector(w, Math.sin(az));
      const ang = pick(L.angle, rnd());
      const cd = d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(out, Math.sin(ang)).normalize();
      const reach = env.exit(p, cd) * pick(L.reach, rnd());
      const length = Math.max(0.035, Math.min(reach, parent.length * (li === 0 ? 0.9 : 0.75)));
      const radius = Math.max(0.0012, Math.min(r * 0.85, r * L.ratio * (0.8 + rnd() * 0.4) * (li === 0 ? 1.6 - t * 0.8 : 1)));
      const segs = Math.max(3, Math.min(10, Math.round(length / 0.035)));
      const child = line(p, cd, length, radius, 0.28, { wander: L.wander, rise: L.rise, segs, level: li + 1, keepIn: true, parent });
      branchOut(child, li + 1);
    }
  }

  // the stem: up through the crown as a leader, leaning a little; the limbs spring from it
  const T = form.trunk;
  const lean = new THREE.Vector3((rnd() - 0.5) * T.lean * 2, 1, (rnd() - 0.5) * T.lean * 2).normalize();
  const trunk = line(new THREE.Vector3(), lean, T.leader, T.radius, 0.12, { wander: T.wander * 0.4, rise: 0, segs: 14, level: 0, keepIn: false });
  branchOut(trunk, 0);

  // leaf clusters along the outer twigs
  const F = form.leaves;
  const last = form.levels.length;
  // the fine twigs (when the leaves are thin or gone): short, thin, off the outermost branches, their own randomness
  // so the rest of the tree is the same tree with or without them
  if (twigs && form.twigs) {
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
  const clumps = new Map(); // a clump: the leaves on one branch of the last-but-one order, shaded as one mass
  for (const b of branches) {
    if (b.level < last - 1 || b.level > last) continue; // not on the trunk and limbs, nor the fine twigs
    const home = b.level === last ? b.parent : b;
    if (!clumps.has(home)) clumps.set(home, { centre: new THREE.Vector3(), n: 0, gone: rnd() });
    const clump = clumps.get(home);
    const n = Math.max(1, Math.round(b.length * F.per * (b.level === last ? 1 : 0.45)));
    for (let i = 0; i < n; i++) {
      const t = lerp(F.along, 1, (i + rnd()) / n);
      const { p } = at(b, t);
      p.x += (rnd() - 0.5) * F.size * 0.8;
      p.y += (rnd() - 0.5) * F.size * 0.6;
      p.z += (rnd() - 0.5) * F.size * 0.8;
      clump.centre.add(p);
      clump.n++;
      leaves.push({ p, clump, size: F.size * (0.75 + rnd() * 0.5), r: rnd(), tone: rnd(), turn: rnd() });
    }
  }
  for (const c of clumps.values()) c.centre.divideScalar(c.n);
  // leaves on the ground round the foot, thicker under the crown
  const litter = [];
  for (let i = 0; i < F.litter; i++) {
    const a = rnd() * TAU;
    const d = env.R * 1.15 * Math.sqrt(rnd());
    litter.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, turn: rnd() * TAU, size: F.size * (0.3 + rnd() * 0.2), tone: rnd() });
  }
  return { form, env, branches, leaves, litter };
}

// --- textures, drawn once -------------------------------------------------------------------------------------------

const textures = {};

/** A cluster of heart-shaped leaves on their stalks, in greys (the leaf colour is the vertex colour). */
function leafTexture(shape) {
  if (textures[shape]) return textures[shape];
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rnd = rng(shape.length * 101 + 7);
  const leaf = (L, W) => {
    g.beginPath();
    g.moveTo(L * 0.06, 0);
    g.bezierCurveTo(-L * 0.08, -W * 0.62, L * 0.42, -W * 0.82, L, -W * 0.04);
    g.bezierCurveTo(L * 0.5, W * 0.78, -L * 0.1, W * 0.6, L * 0.06, 0);
    g.closePath();
  };
  const n = 34;
  for (let i = 0; i < n; i++) {
    const k = i / n; // back to front: the leaves behind darker
    const a = rnd() * TAU;
    const d = Math.sqrt(rnd()) * 84;
    const L = 24 + rnd() * 12;
    g.save();
    g.translate(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d);
    g.rotate(a + (rnd() - 0.5) * 1.4);
    g.strokeStyle = 'rgb(120,120,110)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(-14, 0); g.lineTo(0, 0); g.stroke(); // the stalk
    const v = Math.round(185 + k * 55 + rnd() * 15);
    const grad = g.createLinearGradient(0, -L * 0.4, 0, L * 0.4);
    grad.addColorStop(0, `rgb(${v},${v},${v})`);
    grad.addColorStop(1, `rgb(${v - 28},${v - 28},${v - 28})`);
    g.fillStyle = grad;
    leaf(L, L * 0.86);
    g.fill();
    g.strokeStyle = 'rgba(60,60,50,0.18)';
    g.lineWidth = 1;
    g.stroke();
    g.strokeStyle = `rgba(255,255,240,0.35)`; // the midrib and two veins
    g.beginPath(); g.moveTo(L * 0.06, 0); g.lineTo(L * 0.92, 0);
    for (const s of [-1, 1]) { g.moveTo(L * 0.25, 0); g.lineTo(L * 0.55, s * L * 0.28); }
    g.stroke();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return (textures[shape] = tex);
}

/** Bark: fine vertical fissures over grey-brown plates, in greys (the bark colour is the vertex colour). */
function barkTexture({ furrows, plates }) {
  const key = `bark${furrows}|${plates}`;
  if (textures[key]) return textures[key];
  const W = 128;
  const Hh = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = Hh;
  const g = c.getContext('2d');
  const rnd = rng(furrows * 31 + 3);
  g.fillStyle = '#e8e8e8';
  g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 900; i++) { // grain
    const v = 195 + Math.round(rnd() * 60);
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    g.fillRect(rnd() * W, rnd() * Hh, 1 + rnd() * 2, 2 + rnd() * 5);
  }
  for (let i = 0; i < furrows; i++) { // fissures, wandering down and wrapping round
    let x = rnd() * W;
    g.strokeStyle = `rgba(40,36,32,${0.35 + rnd() * 0.4})`;
    g.lineWidth = 1 + rnd() * 2.2;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= Hh; y += 16) {
      x += (rnd() - 0.5) * 7;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < plates * 60; i++) { // cross cracks between the plates
    g.strokeStyle = 'rgba(50,45,40,0.35)';
    g.lineWidth = 1;
    const x = rnd() * W;
    const y = rnd() * Hh;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 + rnd() * 8, y + (rnd() - 0.5) * 3); g.stroke();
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
  for (const b of tree.branches) {
    const sides = b.level === 0 ? 10 : b.level === 1 ? 7 : b.level === 2 ? 5 : b.level === 3 ? 4 : 3;
    const first = pos.length / 3;
    let [u, w] = frameOf(b.dirs[0]);
    let along = 0;
    for (let i = 0; i < b.pts.length; i++) {
      const p = b.pts[i];
      const d = b.dirs[i];
      if (i > 0) { // carry the frame along the bend without twisting
        along += p.distanceTo(b.pts[i - 1]);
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
    for (let i = 0; i < b.pts.length - 1; i++) {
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

/** A leaf's colour: the season's, varied a little per cluster; in autumn some still green and some gone brown. */
function leafColour(look, season, tone, hue) {
  col.set(look.leaf);
  if (season === 'autumn') {
    if (tone < 0.16) col.lerp(new THREE.Color('#9aa24a'), 0.55); // a few still green
    else if (tone > 0.82) col.lerp(new THREE.Color('#9a6a34'), 0.6); // a few gone brown
  }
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
  const fall = season === 'autumn' ? form.leaves.fall : 0;
  if (season !== 'winter') {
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
      const colour = leafColour(look, season, L.tone * 0.6 + L.clump.gone * 0.4, form.leaves.hue).clone().multiplyScalar(ao);
      for (let k = 0; k < form.leaves.cards; k++) {
        const facing = new THREE.Vector3(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).normalize().lerp(n, 0.45).normalize();
        const [u, w] = frameOf(facing);
        const turn = L.turn * TAU + k * 1.1;
        const a = u.clone().multiplyScalar(Math.cos(turn)).addScaledVector(w, Math.sin(turn)).multiplyScalar(L.size);
        const b = new THREE.Vector3().crossVectors(facing, a).normalize().multiplyScalar(L.size);
        quad(L.p, a, b, n, colour);
      }
    }
  }
  if (season === 'autumn') {
    const up = new THREE.Vector3(0, 1, 0);
    for (const f of tree.litter) {
      const a = new THREE.Vector3(Math.cos(f.turn), 0, Math.sin(f.turn)).multiplyScalar(f.size);
      const b = new THREE.Vector3(-Math.sin(f.turn), 0, Math.cos(f.turn)).multiplyScalar(f.size);
      quad(new THREE.Vector3(f.x, 0.002 + f.tone * 0.001, f.z), a, b, up, leafColour(look, season, f.tone, 0.1).clone().multiplyScalar(0.92));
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
function windy(material, { sway, flutter, speed }, phase, leaves, key) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, r) => {
    before?.call(material, shader, r);
    shader.uniforms.uWind = wind;
    shader.uniforms.uPhase = { value: phase };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
uniform float uWind;
uniform float uPhase;`).replace('#include <begin_vertex>', `#include <begin_vertex>
{
  float t = uWind * ${speed.toFixed(3)} + uPhase;
  float h = max(0.0, position.y - 0.12);
  float bend = h * h;
  float gust = 0.6 + 0.4 * sin(t * 0.37);
  transformed.x += (sin(t) + 0.35 * sin(t * 2.3 + 1.7)) * ${sway.toFixed(4)} * bend * gust;
  transformed.z += (sin(t * 0.83 + 2.1) + 0.3 * sin(t * 1.9)) * ${(sway * 0.6).toFixed(4)} * bend * gust;
  ${leaves ? `float f = sin(uWind * 5.3 + uPhase + dot(position, vec3(41.0, 23.0, 37.0)));
  transformed += vec3(f, 0.6 * f, -f) * ${flutter.toFixed(4)} * gust;` : ''}
}`);
  };
  material.customProgramCacheKey = () => key; // one program for every tree: the phase is a uniform
  return material;
}

/** Leaf cards lit from both sides alike: their normal is the crown's, so a card seen from behind isn't dark. */
function leafMaterial(map) {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  return m;
}

/** A tree to stand in the scene: its foot at the origin, `height` units tall. */
export function buildTree3d({ species = 'linden', seed = 1, height = 3.6, season = 'autumn' } = {}) {
  const tree = growTree(species, seed, { twigs: season === 'autumn' || season === 'winter' });
  const look = { ...TREE_LOOK[species], ...(TREE_SEASONS[season]?.[species] ?? {}) };
  const barkHex = look.trunk ?? tree.form.bark.colour;
  const group = new THREE.Group();
  const W = tree.form.wind;
  const phase = (seed * 2.399) % TAU;
  const bark = new THREE.Mesh(barkGeometry(tree, barkHex), windy(new THREE.MeshLambertMaterial({ map: barkTexture(tree.form.bark), vertexColors: true }), W, phase, false, 'tree3d-bark'));
  bark.castShadow = bark.receiveShadow = true;
  bark.customDepthMaterial = windy(new THREE.MeshDepthMaterial(), W, phase, false, 'tree3d-bark-depth');
  bark.onBeforeRender = tick;
  group.add(bark);
  const leafGeom = leafGeometry(tree, look, season);
  if (leafGeom.index.count) {
    const map = leafTexture(tree.form.leaves.shape);
    const leaves = new THREE.Mesh(leafGeom, windy(leafMaterial(map), W, phase, true, 'tree3d-leaves'));
    leaves.castShadow = leaves.receiveShadow = true;
    leaves.customDepthMaterial = windy(new THREE.MeshDepthMaterial({ map, alphaTest: 0.42 }), W, phase, true, 'tree3d-leaves-depth');
    leaves.onBeforeRender = tick;
    group.add(leaves);
  }
  group.scale.setScalar(height);
  group.userData = { species, seed, season, height, crown: tree.env.R * height, branches: tree.branches.length, clusters: tree.leaves.length };
  return group;
}
