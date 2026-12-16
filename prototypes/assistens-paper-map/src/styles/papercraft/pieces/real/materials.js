/**
 * Real surfaces for the realistic pieces (the look of the 3D trees and people, not paper): each a material with a
 * small canvas texture for its grain and a bump map so light catches it. Made once per colour and kind, shared by
 * every piece.
 *
 *   surface(colour, kind)   kind: 'paint' (painted steel, a car's body: glossy), 'iron' (cast iron, satin and
 *                           pitted), 'steel' (bare or galvanised: brushed), 'chrome', 'wood' (planks: grain along x),
 *                           'rubber' (tyres: matte, a tread), 'wicker', 'leather', 'plastic', 'glass' (dark, a sky
 *                           reflection painted in), 'light' (a lamp or a car's lights: glows), 'feather', 'fur',
 *                           'stone' (granite, concrete: speckled), 'brick' (courses of bricks in mortar), 'plaster'
 *                           (a washed brick wall: the courses faintly through), 'matte' (anything else)
 *
 * Shiny kinds are Phong (a highlight that moves as the camera turns); the rest Lambert, like the trees' bark.
 */
import * as THREE from 'three';

const S = 128;
const textures = new Map();

/** A seeded random, so every texture is the same each time. */
function rnd(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** A grey canvas texture drawn by fn(g, r), tiling. */
function canvasTexture(key, fn, { size = S, repeat = [1, 1], colour = false } = {}) {
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  fn(g, rnd(key.length * 7919 + key.charCodeAt(0)), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 4;
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  textures.set(key, t);
  return t;
}

/** Speckles: n dots of grey around base, each r..2r px. */
function speckle(g, r, n, base, spread, size, rad = 1) {
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < n; i++) {
    const v = Math.round(base + (r() - 0.5) * 2 * spread);
    g.fillStyle = `rgb(${v},${v},${v})`;
    const [x, y, s] = [r() * size, r() * size, rad * (1 + r())];
    g.fillRect(x, y, s, s);
  }
}

const GRAIN = {
  paint: (g, r, n) => speckle(g, r, 900, 236, 10, n, 0.6),
  iron: (g, r, n) => { speckle(g, r, 2600, 210, 40, n, 1); },
  steel: (g, r, n) => { g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, n, n); for (let i = 0; i < 260; i++) { const v = 190 + r() * 60; g.strokeStyle = `rgba(${v},${v},${v},0.6)`; g.lineWidth = 0.6; const y = r() * n; g.beginPath(); g.moveTo(0, y); g.lineTo(n, y + (r() - 0.5) * 2); g.stroke(); } },
  chrome: (g, r, n) => speckle(g, r, 200, 245, 6, n, 0.5),
  wood: (g, r, n) => {
    g.fillStyle = '#c8c8c8';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 70; i++) { // long grain lines along x, a little wavy
      const y = r() * n;
      const v = 120 + r() * 110;
      g.strokeStyle = `rgba(${v},${v},${v},${0.35 + r() * 0.4})`;
      g.lineWidth = 0.5 + r() * 1.6;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= n; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 1.5);
      g.stroke();
    }
    for (let i = 0; i < 3; i++) { const [x, y] = [r() * n, r() * n]; g.fillStyle = 'rgba(90,90,90,0.5)'; g.beginPath(); g.ellipse(x, y, 4 + r() * 4, 1.6, 0, 0, 7); g.fill(); } // knots
  },
  rubber: (g, r, n) => { speckle(g, r, 1200, 200, 25, n, 0.8); g.fillStyle = 'rgba(80,80,80,0.6)'; for (let x = 0; x < n; x += 8) g.fillRect(x, 0, 3, n); },
  wicker: (g, r, n) => { g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 8) for (let x = 0; x < n; x += 16) { const o = (y / 8) % 2 ? 8 : 0; g.fillStyle = 'rgba(240,240,240,0.9)'; g.beginPath(); g.ellipse(x + o + 4, y + 4, 6, 3, 0, 0, 7); g.fill(); } },
  leather: (g, r, n) => speckle(g, r, 1600, 220, 22, n, 1.2),
  plastic: (g, r, n) => speckle(g, r, 500, 235, 8, n, 0.7),
  glass: (g, r, n) => { const gr = g.createLinearGradient(0, 0, 0, n); gr.addColorStop(0, '#f4f8fa'); gr.addColorStop(0.45, '#9fb0b8'); gr.addColorStop(0.5, '#5c6870'); gr.addColorStop(1, '#3a4248'); g.fillStyle = gr; g.fillRect(0, 0, n, n); },
  light: (g, r, n) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n); },
  feather: (g, r, n) => { g.fillStyle = '#c0c0c0'; g.fillRect(0, 0, n, n); for (let i = 0; i < 400; i++) { const v = 140 + r() * 110; g.strokeStyle = `rgba(${v},${v},${v},0.7)`; g.lineWidth = 0.8; const [x, y] = [r() * n, r() * n]; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3, y + 2, x + 6, y + 1); g.stroke(); } },
  fur: (g, r, n) => { g.fillStyle = '#bdbdbd'; g.fillRect(0, 0, n, n); for (let i = 0; i < 1400; i++) { const v = 120 + r() * 130; g.strokeStyle = `rgba(${v},${v},${v},0.6)`; g.lineWidth = 0.6; const [x, y] = [r() * n, r() * n]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1, y + 4); g.stroke(); } },
  stone: (g, r, n) => speckle(g, r, 3200, 200, 45, n, 1.1),
  brick: (g, r, n) => bricks(g, r, n, { mortar: 236, low: 150, high: 215, line: 2 }),
  plaster: (g, r, n) => { bricks(g, r, n, { mortar: 238, low: 178, high: 226, line: 2 }); speckle2(g, r, 2400, n); },
  matte: (g, r, n) => speckle(g, r, 1200, 225, 18, n, 1),
};

/** Bricks in stretcher bond: eight courses of four, each course half a brick over, each brick its own grey. */
function bricks(g, r, n, { mortar, low, high, line }) {
  g.fillStyle = `rgb(${mortar},${mortar},${mortar})`;
  g.fillRect(0, 0, n, n);
  const [rows, cols] = [8, 4];
  const [bh, bw] = [n / rows, n / cols];
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x < cols; x++) {
      const v = Math.round(low + r() * (high - low));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x * bw + (y % 2 ? bw / 2 : 0) + line / 2, y * bh + line / 2, bw - line, bh - line);
    }
  }
}
/** A wash over a wall: soft blotches lighter and darker. */
function speckle2(g, r, count, n) {
  for (let i = 0; i < count; i++) {
    const v = 180 + r() * 70;
    g.fillStyle = `rgba(${v},${v},${v},0.18)`;
    g.fillRect(r() * n, r() * n, 2 + r() * 3, 2 + r() * 3);
  }
}

/** How each kind lights: Phong shininess (none: Lambert), how strong its grain shows in colour and in bump. */
const KIND = {
  paint: { shine: 70, spec: '#4a4a4a', tint: 0.08, bump: 0.15 },
  iron: { shine: 12, spec: '#1c1c1c', tint: 0.35, bump: 0.9 },
  steel: { shine: 40, spec: '#777777', tint: 0.25, bump: 0.3 },
  chrome: { shine: 110, spec: '#cccccc', tint: 0.05, bump: 0.05 },
  wood: { tint: 0.55, bump: 1.2 },
  rubber: { tint: 0.3, bump: 0.8 },
  wicker: { tint: 0.6, bump: 2 },
  leather: { shine: 15, spec: '#202020', tint: 0.25, bump: 0.6 },
  plastic: { shine: 30, spec: '#2c2c2c', tint: 0.1, bump: 0.2 },
  glass: { shine: 90, spec: '#bbbbbb', tint: 1, bump: 0, colourMap: true },
  light: { tint: 0, bump: 0, glow: true },
  feather: { shine: 8, spec: '#111111', tint: 0.45, bump: 0.8 },
  sheen: { shine: 28, spec: '#39405a', tint: 0.4, bump: 0.6, grain: 'feather' }, // black feathers: a blue-violet gloss
  fur: { tint: 0.5, bump: 1 },
  stone: { tint: 0.45, bump: 1 },
  brick: { tint: 0.65, bump: 1.4 },
  plaster: { tint: 0.55, bump: 1 },
  matte: { tint: 0.25, bump: 0.5 },
};

const materials = new Map();
/** The material for a colour and kind (shared: never dispose it). */
export function surface(colour, kind = 'matte', { side = THREE.FrontSide, repeat = 1 } = {}) {
  const key = `${colour}|${kind}|${side}|${repeat}`;
  if (materials.has(key)) return materials.get(key);
  const k = KIND[kind] ?? KIND.matte;
  const grainKind = k.grain ?? kind;
  const grain = canvasTexture(`${grainKind}|${repeat}`, GRAIN[grainKind] ?? GRAIN.matte, { repeat: [repeat, repeat], colour: Boolean(k.colourMap) });
  const opts = { color: colour, side };
  if (k.tint > 0) { opts.map = grain; opts.color = tintFor(colour, k.tint); }
  if (k.bump > 0) { opts.bumpMap = grain; opts.bumpScale = k.bump; }
  let m;
  if (k.glow) m = new THREE.MeshBasicMaterial({ color: colour, side });
  else if (k.shine) m = new THREE.MeshPhongMaterial({ ...opts, shininess: k.shine, specular: k.spec });
  else m = new THREE.MeshLambertMaterial(opts);
  m.userData.shared = true;
  materials.set(key, m);
  return m;
}

/** A grey map darkens what it multiplies: lift the colour to make up for it, more where the grain is stronger. */
function tintFor(colour, tint) {
  const c = new THREE.Color(colour);
  const lift = 1 / (1 - tint * 0.2);
  return c.multiplyScalar(lift);
}

export const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(1 + k).getHexString()}`;

/** A mesh that casts and takes shadows, placed in parent. */
export function part(geometry, material, parent, { at = [0, 0, 0], rot = null, scale = null } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  if (rot) m.rotation.set(...rot);
  if (scale) m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** A round bar from a to b (radius r). */
export function rod(a, b, r, material, parent, sides = 10) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const L = A.distanceTo(B);
  const m = part(new THREE.CylinderGeometry(r, r, L, sides, 1), material, parent);
  m.position.copy(A).add(B).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  return m;
}
