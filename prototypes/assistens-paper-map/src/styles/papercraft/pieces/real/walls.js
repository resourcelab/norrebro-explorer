/**
 * Walls, fences and hedges in the look of the 3D trees (solid, in real materials, lit and shadowed), in place of the
 * paper prism folds of pieces/walls.js. Each run is one piece on a hinge, as before: built along its own x from
 * -L/2 to L/2, its thickness along z, then turned onto the run (the same frame as placeRun, so it lands where the paper
 * one did).
 *
 *   realWall(H, popup, [a, b], { h, t, colour, coping, kind })   a wall: brick or a washed brick wall ('plaster'),
 *                                                                a coping on top (snow on it in winter)
 *   realHedge(H, popup, [a, b], { h, t })                        a clipped hedge: a dark core under a skin of leaf
 *                                                                cards cut from the trees' own leaf sprigs
 *   realFence(H, popup, [a, b], { h, colour })                   iron railings: posts, two rails and bars
 *   realGatePost(H, popup, x, z, scale)                          a square pillar with a pyramid cap
 *
 * Every run of a kind shares its materials; each run's parts merge into one mesh per material, so a run draws in two
 * or three calls whatever its length.
 */
import * as THREE from 'three';
import { surface, shade } from './materials.js';
import { leafTexture, leafMaterial } from '../tree3d.js';
import { mergeByMaterial } from '../merge.js';
import { PALETTE as C, SEASON } from '../../settings.js';

const WINTER = SEASON === 'winter';
const SNOW = '#f4f6f8';
const BRICK_TILE = 0.8; // units: one tile of the brick texture (eight courses, four bricks across): bigger than life, to read

/** The run's frame: centre, length and turn, the front toward the camera (as placeRun). */
function frame([[ax, az], [bx, bz]]) {
  const L = Math.hypot(bx - ax, bz - az);
  let yaw = Math.atan2(-(bz - az), bx - ax);
  if (Math.cos(yaw) < 0) yaw += Math.PI;
  return { L, cx: (ax + bx) / 2, cz: (az + bz) / 2, yaw };
}

/** A box w × h × d (x, y, z) standing on y = 0, its texture tiled by size (one tile per `tile` units). */
function box(w, h, d, material, { y = 0, x = 0, z = 0, tile = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (tile) { // BoxGeometry's faces: +x, -x, +y, -y, +z, -z, four vertices each
    const uv = g.attributes.uv;
    const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * size[f][0] / tile, uv.getY(i) * size[f][1] / tile); }
  }
  const m = new THREE.Mesh(g, material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Merge a built group into one mesh per material, and stand it on a hinge. */
function stand(popup, group, { L, cx, cz, yaw }, h, extra = {}) {
  const node = new THREE.Group();
  const merged = mergeByMaterial(group);
  merged.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  node.add(merged);
  return popup(null, null, { node, height: h, x: cx, z: cz, yaw, level: true, ...extra });
}

export function realWall(H, popup, ends, { h, t, colour = C.wall, coping = C.coping, kind = 'plaster' }) {
  const f = frame(ends);
  const g = new THREE.Group();
  const ch = Math.min(0.08, h * 0.12); // the coping's height
  g.add(box(f.L, h - ch, t, surface(colour, kind), { tile: BRICK_TILE }));
  g.add(box(f.L + 0.01, Math.min(0.09, h * 0.12), t + 0.01, surface(shade(colour, -0.35), 'stone'))); // a darker plinth
  g.add(box(f.L + 0.02, ch, t + 0.05, surface(shade(coping, -0.3), 'stone'), { y: h - ch })); // darker: it faces the sun
  if (WINTER) g.add(box(f.L, 0.025, t + 0.03, surface(SNOW, 'matte'), { y: h }));
  return stand(popup, g, f, h);
}

/** The hedge's leaves: one material for every hedge (the trees' small-leaved sprig, its colour from the cards). */
let hedgeLeaves = null;
const leavesOf = () => (hedgeLeaves ??= (() => {
  const map = leafTexture('small');
  return { material: leafMaterial(map), depth: new THREE.MeshDepthMaterial({ map, alphaTest: 0.42 }) };
})());
const CARD = 0.11; // units: half a leaf card's side
const PER_AREA = 240; // leaf cards per square unit of hedge face

/** A seeded random from the run's place, so the same hedge grows the same leaves each time. */
function rng(seed) {
  let a = Math.floor(seed * 1e4) | 1;
  return () => { a = (a + 0x6d2b79f5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

export function realHedge(H, popup, ends, { h, t }) {
  const f = frame(ends);
  const { L } = f;
  const g = new THREE.Group();
  const green = new THREE.Color(C.hedge);
  g.add(box(L - 0.04, h * 0.94, t * 0.84, surface(shade(C.hedge, -0.15), 'leather'), { y: 0 })); // the shade between the leaves
  // the skin: leaf cards over the two long faces, the top and the ends, each facing out (tilted a little at random),
  // lit as the face it grows on, darker low down and in, lighter on top; in winter the top is snowy
  const rnd = rng(f.cx * 7.1 + f.cz * 3.3 + L);
  const pos = [];
  const nor = [];
  const uv = [];
  const col = [];
  const index = [];
  const c = new THREE.Color();
  const card = (p, n, tone) => {
    const facing = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.3).add(n).normalize();
    const ref = Math.abs(facing.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(facing, ref).normalize();
    const w = new THREE.Vector3().crossVectors(facing, u).normalize();
    const turn = rnd() * Math.PI * 2;
    const size = CARD * (0.8 + rnd() * 0.45);
    const a = u.clone().multiplyScalar(Math.cos(turn)).addScaledVector(w, Math.sin(turn)).multiplyScalar(size);
    const b = new THREE.Vector3().crossVectors(facing, a).normalize().multiplyScalar(size);
    const shadeN = n.clone().lerp(new THREE.Vector3(0, 1, 0), 0.6).normalize(); // lit mostly from the sky, as a tree's crown is
    c.copy(green).multiplyScalar(tone * (0.9 + rnd() * 0.2));
    if (WINTER && n.y > 0.5 && rnd() < 0.7) c.set(SNOW);
    const first = pos.length / 3;
    for (const [s, q, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      pos.push(p.x + a.x * s + b.x * q, p.y + a.y * s + b.y * q, p.z + a.z * s + b.z * q);
      nor.push(shadeN.x, shadeN.y, shadeN.z);
      uv.push(uu, vv);
      col.push(c.r, c.g, c.b);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const out = (k) => 0.005 + rnd() * k; // how far a card stands proud of the core
  const faces = [
    { n: [0, 0, 1], area: L * h, at: (s, q) => [(s - 0.5) * L, q * h, t / 2 - 0.03 + out(0.05)] },
    { n: [0, 0, -1], area: L * h, at: (s, q) => [(s - 0.5) * L, q * h, -t / 2 + 0.03 - out(0.05)] },
    { n: [0, 1, 0], area: L * t, at: (s, q) => [(s - 0.5) * L, h - 0.02 + out(0.04) - Math.abs(q - 0.5) * 0.06, (q - 0.5) * t] },
    { n: [1, 0, 0], area: t * h, at: (s, q) => [L / 2 - 0.02 + out(0.04), q * h, (s - 0.5) * t] },
    { n: [-1, 0, 0], area: t * h, at: (s, q) => [-L / 2 + 0.02 - out(0.04), q * h, (s - 0.5) * t] },
  ];
  for (const face of faces) {
    const n = new THREE.Vector3(...face.n);
    const count = Math.max(4, Math.round(face.area * PER_AREA));
    for (let i = 0; i < count; i++) {
      const [s, q] = [rnd(), rnd()];
      const [x, y, z] = face.at(s, q);
      const tone = n.y > 0.5 ? 1.5 : 0.95 + 0.5 * Math.min(1, y / h); // the top in the light, the foot in the shade
      card(new THREE.Vector3(x, Math.max(0.01, y), z), n, tone);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  const leaves = leavesOf();
  const skin = new THREE.Mesh(geo, leaves.material);
  skin.customDepthMaterial = leaves.depth;
  // the core merges; the skin stays its own mesh (its own geometry already, and its depth material)
  const node = new THREE.Group();
  node.add(mergeByMaterial(g));
  skin.castShadow = skin.receiveShadow = true;
  node.add(skin);
  node.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  return popup(null, null, { node, height: h, x: f.cx, z: f.cz, yaw: f.yaw, level: true });
}

const POST_EVERY = 0.9; // units between a fence's posts
const BAR_EVERY = 0.075; // units between its bars

export function realFence(H, popup, ends, { h, colour = '#2f4a37' }) {
  const f = frame(ends);
  const { L } = f;
  const g = new THREE.Group();
  const iron = surface(colour, 'iron');
  const posts = Math.max(1, Math.round(L / POST_EVERY));
  for (let k = 0; k <= posts; k++) {
    const x = -L / 2 + (k * L) / posts;
    g.add(box(0.045, h, 0.045, iron, { x }));
    g.add(box(0.06, 0.03, 0.06, iron, { x, y: h })); // its cap
  }
  for (const y of [h * 0.12, h * 0.86]) g.add(box(L, 0.022, 0.018, iron, { y })); // the rails
  // the bars: one box geometry repeated, merged with the rest
  const bars = Math.max(2, Math.round(L / BAR_EVERY));
  for (let k = 1; k < bars; k++) {
    const x = -L / 2 + (k * L) / bars;
    g.add(box(0.012, h * 0.92, 0.012, iron, { x, y: h * 0.04 }));
  }
  if (WINTER) g.add(box(L, 0.012, 0.03, surface(SNOW, 'matte'), { y: h * 0.86 + 0.022 }));
  return stand(popup, g, f, h);
}

/** A square gate pillar with a pyramid cap, in the model units of the paper one (0.64 across, 1.9 high, its cap 0.45). */
export function realGatePost(H, popup, x, z, scale = 1) {
  const g = new THREE.Group();
  g.add(box(0.64, 1.9, 0.64, surface(C.wall, 'plaster'), { tile: BRICK_TILE / scale }));
  g.add(box(0.74, 0.1, 0.74, surface(shade(C.coping, -0.3), 'stone'), { y: 1.9 }));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.37 * Math.SQRT2, 0.45, 4), surface(WINTER ? SNOW : shade(C.coping, -0.3), 'stone'));
  cap.position.y = 2.0 + 0.225;
  cap.rotation.y = Math.PI / 4;
  g.add(cap);
  return stand(popup, g, { L: 0, cx: x, cz: z, yaw: 0.3 }, 2.4, { solid: 0.5, scale });
}
