/**
 * A swatch of the street, realistic: a strip across a Copenhagen street to judge the new ground by before it is printed
 * over the whole map. From the grass verge: a pavement of grey concrete slabs (fliser) between bands of granite setts
 * (chaussésten), a granite kerb, a raised cycle track in dark asphalt with a white bike painted on it, a second kerb,
 * and the carriageway's asphalt with its fine stone in it and a patch where it was mended; a tree pit edged in setts.
 * Kerbs stand proud, as they do (a kerb is a step a child can see). Units: the game's (20 to 100 m).
 *
 *   groundSwatch(length)  -> a THREE.Group, lying on y = 0, along x, the verge at -z and the road at +z
 */
import * as THREE from 'three';

const PX = 512; // pixels per texture tile
const textures = new Map();

function rnd(seed) {
  let s = seed;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** A colour texture and its bump (the same drawing, grey) for a tile `tile` units across. */
function tileTexture(key, paint) {
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = PX;
  const g = c.getContext('2d');
  const b = document.createElement('canvas');
  b.width = b.height = PX;
  const gb = b.getContext('2d');
  paint(g, gb, rnd(key.length * 2654435761 >>> 0 || 7));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(b);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  textures.set(key, { map, bump });
  return { map, bump };
}

const grey = (v) => `rgb(${v},${v},${v})`;
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

const PAINT = {
  asphalt: (g, b, r) => {
    g.fillStyle = '#4b4c4f'; g.fillRect(0, 0, PX, PX);
    b.fillStyle = grey(128); b.fillRect(0, 0, PX, PX);
    for (let i = 0; i < 26000; i++) { // the stone in it: light and dark grains
      const [x, y, s] = [r() * PX, r() * PX, 0.8 + r() * 1.8];
      const v = r() < 0.5 ? 40 + r() * 30 : 95 + r() * 70;
      g.fillStyle = grey(Math.round(v)); g.fillRect(x, y, s, s);
      b.fillStyle = grey(Math.round(110 + r() * 80)); b.fillRect(x, y, s, s);
    }
    g.strokeStyle = 'rgba(25,25,28,0.55)'; g.lineWidth = 1.2; // hairline cracks
    for (let i = 0; i < 5; i++) { let [x, y] = [r() * PX, r() * PX]; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
  },
  patch: (g, b, r) => { PAINT.asphalt(g, b, r); g.fillStyle = 'rgba(20,20,22,0.35)'; g.fillRect(0, 0, PX, PX); },
  track: (g, b, r) => { PAINT.asphalt(g, b, r); g.fillStyle = 'rgba(60,40,40,0.12)'; g.fillRect(0, 0, PX, PX); },
  slabs: (g, b, r) => { // 4 x 4 concrete slabs per tile, each its own grey, joints between
    const n = 4;
    const s = PX / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = 172 + Math.round((r() - 0.5) * 22);
      g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.fillRect(i * s, j * s, s, s);
      b.fillStyle = grey(150); b.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 900; k++) { const w = v + Math.round((r() - 0.5) * 30); g.fillStyle = `rgb(${w},${w - 2},${w - 6})`; g.fillRect(i * s + r() * s, j * s + r() * s, 1.2, 1.2); }
      if (r() < 0.25) { g.fillStyle = 'rgba(80,70,60,0.12)'; g.beginPath(); g.ellipse(i * s + r() * s, j * s + r() * s, 10 + r() * 20, 6 + r() * 14, r() * 3, 0, 7); g.fill(); } // a stain
    }
    g.strokeStyle = '#7d7a73'; g.lineWidth = 3; b.strokeStyle = grey(40); b.lineWidth = 4;
    for (let k = 0; k <= n; k++) for (const ctx of [g, b]) { ctx.beginPath(); ctx.moveTo(k * s, 0); ctx.lineTo(k * s, PX); ctx.moveTo(0, k * s); ctx.lineTo(PX, k * s); ctx.stroke(); }
  },
  setts: (g, b, r) => { // granite setts in rows, each a rounded stone, dark joints with grit
    g.fillStyle = '#3e3c3a'; g.fillRect(0, 0, PX, PX);
    b.fillStyle = grey(30); b.fillRect(0, 0, PX, PX);
    const rows = 8;
    const h = PX / rows;
    for (let y = 0; y < rows; y++) {
      let x = (y % 2) * -h * 0.5;
      while (x < PX) {
        const w = h * (0.85 + r() * 0.4);
        const hue = r() < 0.3 ? 15 : 220;
        const l = 42 + r() * 18;
        g.fillStyle = hsl(hue, hue === 15 ? 12 : 4, l);
        rounded(g, x + 2, y * h + 2, w - 4, h - 4, 7); g.fill();
        b.fillStyle = grey(150 + Math.round(r() * 70)); rounded(b, x + 2, y * h + 2, w - 4, h - 4, 9); b.fill();
        for (let k = 0; k < 60; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)'; g.fillRect(x + 4 + r() * (w - 8), y * h + 4 + r() * (h - 8), 1.5, 1.5); }
        x += w;
      }
    }
  },
  kerb: (g, b, r) => {
    g.fillStyle = '#a9a8a4'; g.fillRect(0, 0, PX, PX);
    b.fillStyle = grey(140); b.fillRect(0, 0, PX, PX);
    for (let i = 0; i < 30000; i++) { const v = r() < 0.15 ? 40 + r() * 40 : 140 + r() * 90; g.fillStyle = grey(Math.round(v)); g.fillRect(r() * PX, r() * PX, 1.3, 1.3); }
    g.strokeStyle = 'rgba(40,40,40,0.6)'; g.lineWidth = 2; for (let x = 0; x < PX; x += PX / 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, PX); g.stroke(); } // the joints between kerbstones
  },
  grass: (g, b, r) => {
    g.fillStyle = '#4f6e34'; g.fillRect(0, 0, PX, PX);
    b.fillStyle = grey(110); b.fillRect(0, 0, PX, PX);
    for (let i = 0; i < 14000; i++) { // blades: short strokes in many greens, a few dry
      const [x, y] = [r() * PX, r() * PX];
      const dry = r() < 0.08;
      g.strokeStyle = dry ? hsl(48, 35, 45 + r() * 15) : hsl(80 + r() * 30, 35 + r() * 25, 22 + r() * 26);
      g.lineWidth = 1 + r();
      const [dx, dy] = [(r() - 0.5) * 5, -4 - r() * 7];
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke();
      b.strokeStyle = grey(140 + Math.round(r() * 100)); b.lineWidth = 1.2; b.beginPath(); b.moveTo(x, y); b.lineTo(x + dx, y + dy); b.stroke();
    }
  },
  soil: (g, b, r) => { g.fillStyle = '#4a3a2c'; g.fillRect(0, 0, PX, PX); b.fillStyle = grey(110); b.fillRect(0, 0, PX, PX); for (let i = 0; i < 8000; i++) { g.fillStyle = hsl(25, 25, 15 + r() * 20); g.fillRect(r() * PX, r() * PX, 2, 2); b.fillStyle = grey(Math.round(80 + r() * 120)); b.fillRect(r() * PX, r() * PX, 2, 2); } },
};

function rounded(g, x, y, w, h, rad) {
  g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath();
}

/** A band of ground: a box `length` x `depth` x `height`, its top textured with `kind` at `tile` units per tile. */
function band(parent, kind, tile, { x0, x1, z0, z1, y0 = -0.05, y1 = 0 }) {
  const { map, bump } = tileTexture(kind, PAINT[kind]);
  const [w, d] = [x1 - x0, z1 - z0];
  const m = map.clone();
  const bm = bump.clone();
  for (const t of [m, bm]) { t.repeat.set(w / tile, d / tile); t.needsUpdate = true; }
  const top = new THREE.MeshLambertMaterial({ map: m, bumpMap: bm, bumpScale: kind === 'grass' ? 2 : 1.2 });
  const side = new THREE.MeshLambertMaterial({ color: kind === 'kerb' ? '#9a9994' : '#55524d' });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, d), [side, side, top, side, side, side]);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  mesh.receiveShadow = true;
  mesh.castShadow = y1 > 0.005;
  parent.add(mesh);
  return mesh;
}

/** White road paint: a flat mesh of quads (pts on the ground) at height y. */
function paintMark(parent, shapes, y) {
  const mat = new THREE.MeshLambertMaterial({ color: '#ecebe4', transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const pts of shapes) {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))));
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    parent.add(m);
  }
}

export function groundSwatch(length = 8) {
  const g = new THREE.Group();
  const [x0, x1] = [-length / 2, length / 2];
  const KERB = 0.035; // a kerb's width (about 17 cm)
  const UP = 0.028; // how far kerbs, the track and the pavement stand above the road (about 14 cm)
  // across, from the verge (-z) to the road (+z)
  band(g, 'grass', 1.2, { x0, x1, z0: -3.4, z1: -2.3, y1: UP * 0.6 });
  band(g, 'setts', 0.25, { x0, x1, z0: -2.3, z1: -2.18, y1: UP });
  band(g, 'slabs', 0.5, { x0, x1, z0: -2.18, z1: -1.5, y1: UP });
  band(g, 'setts', 0.25, { x0, x1, z0: -1.5, z1: -1.3, y1: UP });
  band(g, 'kerb', 0.3, { x0, x1, z0: -1.3, z1: -1.3 + KERB, y1: UP + 0.004 });
  band(g, 'track', 1.0, { x0, x1, z0: -1.3 + KERB, z1: -0.85, y1: UP * 0.55 });
  band(g, 'kerb', 0.3, { x0, x1, z0: -0.85, z1: -0.85 + KERB, y1: UP * 0.55 + 0.004 });
  band(g, 'asphalt', 1.2, { x0, x1, z0: -0.85 + KERB, z1: 1.0 });
  band(g, 'patch', 1.2, { x0: 0.6, x1: 2.1, z0: 0.05, z1: 0.6, y1: 0.002 });
  // a tree pit in the pavement: soil in a ring of setts
  band(g, 'setts', 0.25, { x0: -2.4, x1: -1.6, z0: -2.1, z1: -1.55, y1: UP + 0.002 });
  band(g, 'soil', 0.6, { x0: -2.3, x1: -1.7, z0: -2.02, z1: -1.63, y1: UP + 0.003 });
  // paint: a white bike on the track (two rings and a frame), the road's edge line
  const paint = new THREE.MeshLambertMaterial({ color: '#ecebe4', polygonOffset: true, polygonOffsetFactor: -2 });
  const bike = new THREE.Group();
  const s = 1.4;
  for (const x of [-0.11 * s, 0.11 * s]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.05 * s, 0.07 * s, 24), paint);
    ring.rotation.x = -Math.PI / 2;
    ring.position.x = x;
    bike.add(ring);
  }
  const bar = (a, b) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(dx, dz), 0.016 * s), paint);
    m.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx));
    m.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
    bike.add(m);
  };
  const P = (x, z) => [x * s, z * s];
  bar(P(-0.11, 0), P(0, 0)); bar(P(0, 0), P(0.08, -0.07)); bar(P(-0.04, -0.08), P(0.08, -0.07)); bar(P(-0.04, -0.08), P(-0.11, 0)); bar(P(0.08, -0.07), P(0.11, 0));
  bike.position.set(-1.4, UP * 0.55 + 0.0015, -1.0);
  bike.rotation.y = Math.PI; // ridden away from the viewer's left
  g.add(bike);
  paintMark(g, [[[x0, -0.75], [x1, -0.75], [x1, -0.72], [x0, -0.72]]], 0.0015);
  return g;
}
