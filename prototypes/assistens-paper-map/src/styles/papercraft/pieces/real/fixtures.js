/**
 * The squares' own things (core/sites/squares/), solid in real materials like the 3D trees, walls and hedges: what
 * the city's register and OpenStreetMap map there that the game had no piece for.
 *
 *   createFixtures(H, popup) -> (t) => a piece for a 'fixture' thing: t.model one of FIXTURE_MODELS, at t.x, t.z,
 *                               turned by t.yaw; a shelter or pergola sized by t.w, t.d (units)
 *
 * Models, front to +z, standing on y = 0, in world units (people-sized things at the toy scale: P units a metre):
 *   street furniture  grill, drinking (a drinking post), lifebuoy, trellis, stone (a boulder), plinth (a concrete
 *                     seat block), toilet (a small kiosk), recycling (three bins), charge (an EV charging post)
 *   trees             palm (the Black Square's Chinese fan palms)
 *   water             fountain (a round stone basin, a jet), star-fountain (a tiled star basin), rain-house (a bronze
 *                     house that rains into its pool)
 *   art               statue (a figure on a plinth), bust, reclining (a river god on a long plinth), troll (a squat
 *                     stone troll), leaf (a big bronze leaf on its stem), figure-pillar (a small figure on a stone
 *                     pillar), abstract, plaque (a bronze disc in the ground)
 *   built             shelter (posts and a lean-to roof), pergola (posts and beams)
 * Each is built once; every piece is a copy sharing its geometry and materials.
 */
import * as THREE from 'three';
import { surface, part, rod } from './materials.js';
import { SCALE, TOY } from '../../../../config.js';
import { SEASON } from '../../settings.js';

const P = TOY.person * SCALE; // a metre of something people use, in units
const WINTER = SEASON === 'winter';

// shared materials
const M = {
  steel: () => surface('#8c9196', 'steel'),
  dark: () => surface('#3b3f42', 'iron'),
  stone: () => surface('#a9a49a', 'stone'),
  granite: () => surface('#7f7c78', 'stone'),
  concrete: () => surface('#c4beb2', 'stone'),
  bronze: () => surface('#4f6b55', 'iron'), // old bronze: green with patina
  wood: () => surface('#8a6038', 'wood'),
  water: () => surface('#6fa4c0', 'glass'),
  jet: () => new THREE.MeshLambertMaterial({ color: '#e6f3fa', transparent: true, opacity: 0.7 }),
  leaf: () => surface('#4f7a3a', 'matte', { side: THREE.DoubleSide }),
  green: () => surface('#3f6a4a', 'paint'),
};
const mats = {};
const mat = (k) => (mats[k] ??= M[k]());

const box = (g, w, h, d, m, at = [0, 0, 0]) => part(new THREE.BoxGeometry(w, h, d), m, g, { at: [at[0], at[1] + h / 2, at[2]] });
const cyl = (g, r0, r1, h, m, at = [0, 0, 0], n = 16) => part(new THREE.CylinderGeometry(r1, r0, h, n), m, g, { at: [at[0], at[1] + h / 2, at[2]] });
const ball = (g, r, m, at, scale = null) => part(new THREE.SphereGeometry(r, 14, 10), m, g, { at, scale });

/** A stone plinth, its top at h. */
const plinth = (g, w, h, d, m = mat('stone')) => { box(g, w, h, d, m); box(g, w + 0.03, 0.025, d + 0.03, mat('granite'), [0, h - 0.025, 0]); return h; };

/** A simple figure: legs, a body, arms, a head (h tall), standing at y0, in the given material. */
function figure(g, h, m, y0 = 0, { seated = false } = {}) {
  const leg = seated ? h * 0.25 : h * 0.45;
  if (!seated) { for (const s of [-1, 1]) cyl(g, h * 0.055, h * 0.045, leg, m, [s * h * 0.07, y0, 0], 8); }
  else { box(g, h * 0.3, h * 0.12, h * 0.32, m, [0, y0, h * 0.1]); }
  const by = y0 + leg;
  cyl(g, h * 0.15, h * 0.11, h * 0.34, m, [0, by, 0], 10);
  for (const s of [-1, 1]) rod([s * h * 0.12, by + h * 0.3, 0], [s * h * 0.17, by + h * 0.06, h * 0.05], h * 0.04, m, g, 8);
  ball(g, h * 0.1, m, [0, by + h * 0.44, 0]);
}

const MODELS = {
  grill(g) { cyl(g, 0.035, 0.035, 0.8 * P, mat('dark'), [0, 0, 0], 8); box(g, 0.6 * P, 0.22 * P, 0.4 * P, mat('steel'), [0, 0.8 * P, 0]); for (let i = -2; i <= 2; i++) box(g, 0.56 * P, 0.01, 0.012, mat('dark'), [0, 1.02 * P, i * 0.07 * P]); },
  drinking(g) { cyl(g, 0.07 * P, 0.06 * P, 1.0 * P, mat('steel')); cyl(g, 0.13 * P, 0.16 * P, 0.08 * P, mat('steel'), [0, 1.0 * P, 0.05 * P]); rod([0, 1.05 * P, 0], [0, 1.12 * P, 0.07 * P], 0.012, mat('dark'), g, 6); },
  lifebuoy(g) {
    box(g, 0.1 * P, 1.6 * P, 0.1 * P, mat('wood'));
    const ring = part(new THREE.TorusGeometry(0.28 * P, 0.07 * P, 8, 20), surface('#e8622e', 'plastic'), g, { at: [0, 1.15 * P, 0.1 * P] });
    ring.rotation.y = 0;
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) part(new THREE.TorusGeometry(0.28 * P, 0.075 * P, 6, 4, 0.35), surface('#f4f1ea', 'plastic'), g, { at: [0, 1.15 * P, 0.1 * P], rot: [0, 0, a] });
  },
  trellis(g) {
    for (const s of [-1, 1]) box(g, 0.06 * P, 2.2 * P, 0.06 * P, mat('wood'), [s * 0.6 * P, 0, 0]);
    for (let k = 0; k < 5; k++) box(g, 1.26 * P, 0.03 * P, 0.04 * P, mat('wood'), [0, (0.4 + k * 0.42) * P, 0]);
    box(g, 1.1 * P, 1.7 * P, 0.16 * P, surface(WINTER ? '#5a6b4c' : '#4f7a3a', 'fur'), [0, 0.35 * P, 0]);
  },
  stone(g) { const s = part(new THREE.IcosahedronGeometry(0.45 * P, 1), mat('granite'), g, { at: [0, 0.22 * P, 0], scale: [1.2, 0.6, 0.9] }); s.rotation.y = 0.4; },
  plinth(g) { box(g, 0.55 * P, 0.45 * P, 0.55 * P, mat('concrete')); },
  toilet(g) {
    const wall = surface('#3f5f4f', 'paint');
    cyl(g, 0.95 * P, 0.95 * P, 2.3 * P, wall, [0, 0, 0], 16);
    cyl(g, 1.08 * P, 1.0 * P, 0.18 * P, mat('dark'), [0, 2.3 * P, 0], 16);
    box(g, 0.8 * P, 1.9 * P, 0.06 * P, surface('#2a3a32', 'paint'), [0, 0, 0.93 * P]);
    box(g, 0.34 * P, 0.34 * P, 0.03 * P, surface('#f4f1ea', 'paint'), [0, 2.0 * P, 0.94 * P]);
  },
  recycling(g) { ['#4f7a3a', '#7a5a3a', '#6a6e72'].forEach((c, i) => { box(g, 0.7 * P, 1.25 * P, 0.7 * P, surface(c, 'paint'), [(i - 1) * 0.78 * P, 0, 0]); box(g, 0.24 * P, 0.06 * P, 0.02, mat('dark'), [(i - 1) * 0.78 * P, 1.0 * P, 0.36 * P]); }); },
  charge(g) { box(g, 0.4 * P, 1.4 * P, 0.25 * P, surface('#e9ecee', 'paint')); box(g, 0.26 * P, 0.22 * P, 0.02, surface('#1d2a38', 'glass'), [0, 1.0 * P, 0.13 * P]); box(g, 0.3 * P, 0.06 * P, 0.02, surface('#4fb36a', 'light'), [0, 1.3 * P, 0.13 * P]); rod([0.12 * P, 0.8 * P, 0.14 * P], [0.2 * P, 0.15 * P, 0.3 * P], 0.025 * P, mat('dark'), g, 6); },
  palm(g) {
    const trunk = surface('#6a5236', 'fur');
    cyl(g, 0.16 * P, 0.11 * P, 4.6 * P, trunk, [0, 0, 0], 10);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const fan = part(new THREE.CircleGeometry(0.75 * P, 10, -0.5, 1), mat('leaf'), g, { at: [Math.cos(a) * 0.45 * P, 4.55 * P, Math.sin(a) * 0.45 * P] });
      fan.rotation.set(-Math.PI / 2 + 0.55 + (k % 3) * 0.15, -a + Math.PI / 2, 0, 'YXZ');
    }
  },
  fountain(g) {
    const R = 1.5 * P;
    const ring = part(new THREE.TorusGeometry(R, 0.14 * P, 8, 28), mat('stone'), g, { at: [0, 0.22 * P, 0], rot: [Math.PI / 2, 0, 0] });
    ring.scale.set(1, 1, 1.4);
    part(new THREE.CircleGeometry(R, 28), mat('water'), g, { at: [0, 0.2 * P, 0], rot: [-Math.PI / 2, 0, 0] });
    cyl(g, 0.2 * P, 0.16 * P, 0.6 * P, mat('stone'), [0, 0, 0], 12);
    if (!WINTER) { cyl(g, 0.05 * P, 0.02 * P, 1.6 * P, mat('jet'), [0, 0.6 * P, 0], 8); ball(g, 0.3 * P, mat('jet'), [0, 2.1 * P, 0], [1, 0.5, 1]); }
  },
  'star-fountain'(g) {
    const pts = [];
    for (let i = 0; i < 16; i++) { const r = (i % 2 ? 1.1 : 1.7) * P; const a = (i / 16) * Math.PI * 2; pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
    const star = new THREE.Shape(pts);
    part(new THREE.ExtrudeGeometry(star, { depth: 0.35 * P, bevelEnabled: false }), surface('#e9eef0', 'paint'), g, { rot: [-Math.PI / 2, 0, 0] });
    part(new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => p.clone().multiplyScalar(0.86)))), surface('#2f6fa8', 'glass'), g, { at: [0, 0.36 * P, 0], rot: [-Math.PI / 2, 0, 0] });
    cyl(g, 0.12 * P, 0.1 * P, 0.7 * P, surface('#e9eef0', 'paint'), [0, 0, 0], 10);
    if (!WINTER) cyl(g, 0.04 * P, 0.015 * P, 0.9 * P, mat('jet'), [0, 0.7 * P, 0], 8);
  },
  'rain-house'(g) {
    part(new THREE.CircleGeometry(1.3 * P, 24), mat('water'), g, { at: [0, 0.03, 0], rot: [-Math.PI / 2, 0, 0] });
    const b = mat('bronze');
    box(g, 1.2 * P, 1.1 * P, 0.9 * P, b, [0, 0.5 * P, 0]);
    const roof = new THREE.Shape([new THREE.Vector2(-0.7 * P, 0), new THREE.Vector2(0.7 * P, 0), new THREE.Vector2(0, 0.6 * P)]);
    part(new THREE.ExtrudeGeometry(roof, { depth: 1.0 * P, bevelEnabled: false }), b, g, { at: [0, 1.6 * P, -0.5 * P] });
    cyl(g, 0.12 * P, 0.12 * P, 0.5 * P, mat('stone'), [0, 0, 0], 8);
    if (!WINTER) for (let i = -3; i <= 3; i++) box(g, 0.015, 1.5 * P, 0.015, mat('jet'), [i * 0.2 * P, 0.1 * P, 0.48 * P]);
  },
  statue(g) { const top = plinth(g, 0.9 * P, 1.2 * P, 0.9 * P); figure(g, 1.9 * P, mat('bronze'), top); },
  bust(g) { box(g, 0.5 * P, 1.5 * P, 0.5 * P, mat('stone')); const m = mat('bronze'); cyl(g, 0.3 * P, 0.22 * P, 0.4 * P, m, [0, 1.5 * P, 0], 12); ball(g, 0.2 * P, m, [0, 2.1 * P, 0]); },
  reclining(g) {
    const top = plinth(g, 2.6 * P, 0.9 * P, 1.2 * P, mat('stone'));
    const m = surface('#d8d2c4', 'stone');
    part(new THREE.CapsuleGeometry(0.28 * P, 1.5 * P, 4, 10), m, g, { at: [0.1 * P, top + 0.32 * P, 0], rot: [0, 0, Math.PI / 2 - 0.15] });
    ball(g, 0.24 * P, m, [-1.0 * P, top + 0.75 * P, 0]);
    rod([-0.7 * P, top + 0.5 * P, 0.1 * P], [-0.9 * P, top + 0.15 * P, 0.4 * P], 0.1 * P, m, g, 8);
  },
  troll(g) { const m = surface('#8f8a7e', 'stone'); ball(g, 0.5 * P, m, [0, 0.45 * P, 0], [1, 0.9, 0.9]); ball(g, 0.32 * P, m, [0, 1.05 * P, 0.05 * P]); ball(g, 0.1 * P, m, [0, 1.0 * P, 0.36 * P], [1, 1, 1.6]); for (const s of [-1, 1]) ball(g, 0.14 * P, m, [s * 0.25 * P, 0.1 * P, 0.25 * P], [1, 0.6, 1.4]); },
  leaf(g) { const m = mat('bronze'); rod([0, 0, 0], [0.1 * P, 1.4 * P, 0], 0.05 * P, m, g, 8); const s = part(new THREE.SphereGeometry(0.9 * P, 16, 8), m, g, { at: [0.2 * P, 2.0 * P, 0], scale: [0.55, 1, 0.12] }); s.rotation.z = -0.35; },
  'figure-pillar'(g) { cyl(g, 0.24 * P, 0.22 * P, 1.6 * P, surface('#d6cdb8', 'stone'), [0, 0, 0], 12); box(g, 0.56 * P, 0.1 * P, 0.56 * P, surface('#d6cdb8', 'stone'), [0, 1.6 * P, 0]); figure(g, 0.9 * P, surface('#e2dccd', 'stone'), 1.7 * P, { seated: true }); },
  abstract(g) { const m = mat('bronze'); part(new THREE.TorusKnotGeometry(0.45 * P, 0.12 * P, 48, 8), m, g, { at: [0, 1.3 * P, 0] }); box(g, 0.6 * P, 0.6 * P, 0.6 * P, mat('granite')); },
  plaque(g) { cyl(g, 0.5 * P, 0.5 * P, 0.03, mat('bronze'), [0, 0, 0], 20); },
  shelter(g, { w = 1, d = 1 } = {}) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(g, 0.1 * P, (sz > 0 ? 2.4 : 2.9) * P, 0.1 * P, mat('wood'), [sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.1)]);
    const roof = box(g, w + 0.1, 0.08 * P, d + 0.1, surface('#5a5f63', 'steel'), [0, 2.7 * P, 0]);
    roof.rotation.x = Math.atan2(0.5 * P, d);
  },
  pergola(g, { w = 1, d = 1 } = {}) {
    const nx = Math.max(2, Math.round(w / 0.8)); const nz = Math.max(2, Math.round(d / 0.8));
    for (let i = 0; i < nx; i++) for (const sz of [-1, 1]) box(g, 0.09 * P, 2.5 * P, 0.09 * P, mat('wood'), [-w / 2 + (i + 0.5) * (w / nx), 0, sz * (d / 2 - 0.1)]);
    for (const sz of [-1, 1]) box(g, w, 0.1 * P, 0.1 * P, mat('wood'), [0, 2.5 * P, sz * (d / 2 - 0.1)]);
    for (let k = 0; k <= nz * 2; k++) box(g, 0.06 * P, 0.08 * P, d + 0.1, mat('wood'), [-w / 2 + (k / (nz * 2)) * w, 2.6 * P, 0]);
  },
};
export const FIXTURE_MODELS = Object.keys(MODELS);
/** How tall each stands (units), for the piece's height. */
const HEIGHT = { palm: 5 * P, statue: 3.2 * P, bust: 2.4 * P, toilet: 2.5 * P, trellis: 2.2 * P, shelter: 3 * P, pergola: 2.7 * P, 'figure-pillar': 2.6 * P, leaf: 2.9 * P, fountain: 2.3 * P, 'rain-house': 2.2 * P };

export function createFixtures(H, popup) {
  const templates = new Map();
  const templateOf = (model, size) => {
    const key = model === 'shelter' || model === 'pergola' ? `${model}:${size.w.toFixed(2)}:${size.d.toFixed(2)}` : model;
    if (!templates.has(key)) {
      const g = new THREE.Group();
      (MODELS[model] ?? MODELS.statue)(g, size);
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      templates.set(key, g);
    }
    return templates.get(key);
  };
  return (t) => {
    const node = templateOf(t.model, { w: t.w ?? 1, d: t.d ?? 1 }).clone();
    return popup(null, null, { node, height: HEIGHT[t.model] ?? 1.4 * P, x: t.x, z: t.z, yaw: t.yaw ?? 0, level: true });
  };
}
