/**
 * A real 3D person, not paper: a body with proper proportions (src/assets/people.js FIGURES: a grown-up's, or a
 * child's with a big head, short legs and a round tummy), dressed by its look (LOOKS) in cloth that shades softly
 * with fabric texture: wool for a coat, quilted nylon for a puffer, knit for hats and scarves, twill for trousers.
 * A face with eyes that catch the light, brows, nose, ears, a mouth; a child's has rosy cheeks and a smile.
 *
 *   createPerson3d(id)  a THREE.Group standing on y = 0, facing +z (3.1 units tall for a grown-up, as the paper walker
 *                       is; 2.3 for a child), with the walker's interface:
 *     userData.stride(walked, gait)  a walk: the legs swing from the hip and bend at the knee as they swing through,
 *                                    the foot rolls, the arms swing opposite and bend at the elbow, the body bobs and
 *                                    the shoulders turn against the hips; a child's is quicker and bouncier
 *     userData.ride(crank)           on a bike: sitting, the feet on the pedals going round, the hands on the bars
 *     userData.rest()                standing still
 *     userData.jump(air)             in the air, 0..1 through a jump
 *     userData.limbs                 { legs, arms (hip and shoulder pivots), knees, elbows, body, size, seat }
 */
import * as THREE from 'three';
import { LOOKS, FIGURES } from '../../../assets/people.js';
import { characterById } from '../../../data/characters.js';

// --- cloth -----------------------------------------------------------------------------------------------------------

const textures = {};
function clothTexture(kind) {
  if (textures[kind]) return textures[kind];
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#ececec';
  g.fillRect(0, 0, S, S);
  let seed = kind.length * 977;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  if (kind === 'knit') { // ribs of V-stitches
    for (let x = 0; x < S; x += 8) {
      for (let y = 0; y < S; y += 8) {
        g.fillStyle = 'rgba(70,70,70,0.35)';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 7); g.lineTo(x + 8, y); g.lineTo(x + 4, y + 3); g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(40,40,40,0.3)';
      g.fillRect(x, 0, 1, S);
    }
  } else if (kind === 'twill') { // trousers: fine diagonal weave
    for (let i = -S; i < S; i += 3) {
      g.strokeStyle = `rgba(60,60,60,${0.12 + rnd() * 0.12})`;
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke();
    }
  } else if (kind === 'nylon') { // a puffer's ripstop: a faint grid and a soft sheen across it
    const grad = g.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, '#f4f4f4'); grad.addColorStop(0.5, '#e2e2e2'); grad.addColorStop(1, '#f2f2f2');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(90,90,90,0.12)';
    for (let i = 0; i < S; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
  } else if (kind === 'fleece') { // a pompom, a mitten: fluffy
    for (let i = 0; i < 2600; i++) {
      const v = 160 + Math.round(rnd() * 95);
      g.fillStyle = `rgba(${v},${v},${v},0.6)`;
      g.beginPath(); g.arc(rnd() * S, rnd() * S, 0.8 + rnd() * 1.6, 0, Math.PI * 2); g.fill();
    }
  } else { // wool: soft speckle
    for (let i = 0; i < 1400; i++) {
      const v = 150 + Math.round(rnd() * 100);
      g.fillStyle = `rgba(${v},${v},${v},0.5)`;
      g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 2, 1 + rnd());
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(kind === 'knit' ? 3 : 2, kind === 'knit' ? 2 : 4);
  return (textures[kind] = t);
}

const BUMP = { knit: 1.6, fleece: 1.2, nylon: 0.25, twill: 0.6, wool: 0.6 };
const mats = new Map();
/** A material for a colour and cloth (none: skin, eyes, soles). Shared, so every person of a look costs nothing more. */
function mat(colour, cloth = null, { side = THREE.FrontSide, emissive = null } = {}) {
  const key = `${colour}|${cloth}|${side}|${emissive}`;
  if (!mats.has(key)) {
    const map = cloth ? clothTexture(cloth) : null;
    // matte, like the rest of the scene (the engine's paper light is Lambert's)
    const m = new THREE.MeshLambertMaterial({ color: colour, map, bumpMap: map, bumpScale: BUMP[cloth] ?? 0, side });
    if (emissive) m.emissive = new THREE.Color(emissive);
    mats.set(key, m);
  }
  return mats.get(key);
}
const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(1 + k).getHexString()}`;
const mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

// --- shapes -----------------------------------------------------------------------------------------------------------

function mesh(geometry, material, parent, { at = [0, 0, 0], scale = null, rot = null } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  if (scale) m.scale.set(...scale);
  if (rot) m.rotation.set(...rot);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const sphere = new THREE.SphereGeometry(1, 24, 16);
const smallSphere = new THREE.SphereGeometry(1, 12, 8);
const roundedBoxes = new Map();
/** A box with rounded edges and corners (radius r): bags, boots, pockets. */
function roundedBox(w, h, d, r) {
  const key = `${w}|${h}|${d}|${r}`;
  if (roundedBoxes.has(key)) return roundedBoxes.get(key);
  const g = new THREE.BoxGeometry(1, 1, 1, 8, 8, 8);
  const p = g.attributes.position;
  const half = [w / 2, h / 2, d / 2];
  const v = new THREE.Vector3();
  const inner = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) * w, p.getY(i) * h, p.getZ(i) * d);
    inner.set(...[v.x, v.y, v.z].map((c, k) => Math.max(-half[k] + r, Math.min(half[k] - r, c))));
    v.sub(inner).normalize().multiplyScalar(r).add(inner);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  roundedBoxes.set(key, g);
  return g;
}
/** A limb segment hanging down from its joint: tapered, rounded at the joint. */
function segment(parent, length, [r0, r1], material) {
  mesh(new THREE.CylinderGeometry(r0, r1, length, 16, 1, true), material, parent, { at: [0, -length / 2, 0] });
  mesh(sphere, material, parent, { scale: [r0, r0, r0] });
}
/** A puffy sleeve or leg: the segment swells between quilting seams. */
function puffySegment(parent, length, [r0, r1], material, bands) {
  const pts = [];
  for (let i = 0; i <= bands * 6; i++) {
    const t = i / (bands * 6);
    const r = r0 + (r1 - r0) * t;
    pts.push(new THREE.Vector2(r * (1 + 0.13 * Math.abs(Math.sin(Math.PI * t * bands))), -t * length));
  }
  mesh(new THREE.LatheGeometry(pts, 18), material, parent);
  mesh(sphere, material, parent, { scale: [r0 * 1.05, r0 * 1.05, r0 * 1.05] });
}
const pivot = (parent, x, y, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

// --- clothes -----------------------------------------------------------------------------------------------------------

/** How far the coat's front (or back) is from the middle at a height, from its outline. */
function surfaceAt(C, y) {
  let r = C.outline[0][0];
  for (let i = 0; i < C.outline.length - 1; i++) {
    const [ra, ya] = C.outline[i];
    const [rb, yb] = C.outline[i + 1];
    if (y >= ya && y <= yb) r = ra + ((rb - ra) * (y - ya)) / (yb - ya);
  }
  return r * C.deep;
}

/** The coat: its outline turned round (a lathe), squashed to an oval. A wool coat is buttoned with pockets; a puffer
 *  is quilted (it swells between the seams), zipped, with a stand-up collar and a hood rolled behind the neck. */
function coat(body, c, F) {
  const C = F.coat;
  const hem = C.hem - c.coatLong * C.longer;
  const puffer = c.coatStyle === 'puffer';
  let pts;
  if (puffer) { // quilted bands, each swelling out between two seams
    const bands = 5;
    const top = C.outline[C.outline.length - 3][1]; // the quilting stops below the shoulders
    pts = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const y = hem + ((C.outline[C.outline.length - 1][1] - hem) * i) / steps;
      const base = surfaceAt(C, Math.max(C.outline[0][1], y)) / C.deep;
      const k = y < top ? Math.abs(Math.sin((Math.PI * (y - hem) * bands) / (top - hem))) : 0;
      pts.push(new THREE.Vector2(base * (1 + 0.075 * k) + 0.012, y));
    }
  } else {
    pts = [[C.outline[0][0] + c.coatLong * 0.15, hem], ...C.outline].map(([r, y]) => new THREE.Vector2(r, y));
  }
  const cloth = mat(c.coat, puffer ? 'nylon' : 'wool', { side: THREE.DoubleSide });
  mesh(new THREE.LatheGeometry(pts, 36), cloth, body, { scale: [C.across, 1, C.deep] });
  const front = (y) => surfaceAt(C, y) * (puffer ? 1.09 : 1);
  const dark = mat(shade(c.coat, -0.35), puffer ? 'nylon' : 'wool');
  const neckY = C.outline[C.outline.length - 1][1];
  if (puffer) {
    // the zip, its pull, a stand-up collar, the hood rolled up behind the neck, a hem band
    const zipLine = pts.filter((q) => q.y < neckY - 0.03).map((q) => new THREE.Vector3(0, q.y, q.x * C.deep + 0.004)); // on the quilting
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zipLine), 60, 0.007, 6, false), mat('#c9ccd0'), body);
    const pull = zipLine[zipLine.length - 4];
    mesh(roundedBox(0.028, 0.05, 0.012, 0.005), mat('#9aa0a6'), body, { at: [0.012, pull.y - 0.03, pull.z + 0.012] });
    mesh(new THREE.CylinderGeometry(0.135, 0.15, 0.11, 24, 1, true), mat(c.coat, 'nylon', { side: THREE.DoubleSide }), body, { at: [0, neckY + 0.02, 0.005], scale: [1.05, 1, 0.95] });
    mesh(sphere, mat(shade(c.coat, -0.06), 'nylon'), body, { at: [0, neckY - 0.015, -surfaceAt(C, neckY - 0.06) * 1.05 - 0.02], scale: [0.15, 0.06, 0.07], rot: [0.25, 0, 0] }); // the hood, rolled up on the shoulders
    mesh(new THREE.CylinderGeometry(C.outline[0][0] * 1.04, C.outline[0][0] * 1.04, 0.04, 36, 1, true), mat(shade(c.coat, -0.12), 'nylon', { side: THREE.DoubleSide }), body, { at: [0, hem + 0.02, 0], scale: [C.across, 1, C.deep] });
    if (c.reflectors) { // a reflector band round the hem, as Danish children's coats have
      mesh(new THREE.CylinderGeometry(C.outline[0][0] * 1.06, C.outline[0][0] * 1.06, 0.022, 36, 1, true), mat('#dfe3e6', null, { emissive: '#3a3e42' }), body, { at: [0, hem + 0.07, 0], scale: [C.across, 1, C.deep] });
    }
  } else {
    mesh(new THREE.BoxGeometry(0.018, F.shoulder.y - hem, 0.01), dark, body, { at: [0.02, (F.shoulder.y + hem) / 2, front((F.shoulder.y + hem) / 2) + 0.004] });
    for (let k = 0; k < 4; k++) {
      const y = F.shoulder.y - 0.12 - k * (F.shoulder.y - hem - 0.3) / 3.5;
      mesh(smallSphere, mat('#2a2622'), body, { at: [0.055, y, front(y) + 0.008], scale: [0.018, 0.018, 0.01] });
    }
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.17, 0.025, 0.02), dark, body, { at: [s * 0.17, hem + 0.3, front(hem + 0.3) - 0.005], rot: [0, s * 0.35, 0] }); // pockets
    mesh(new THREE.TorusGeometry(0.115, 0.035, 8, 24), mat(shade(c.coat, -0.08), 'wool'), body, { at: [0, neckY - 0.03, 0], rot: [Math.PI / 2 - 0.15, 0, 0], scale: [1.05, 0.95, 1] }); // the collar
  }
  return { hem, front, back: (y) => -surfaceAt(C, y) * (puffer ? 1.09 : 1) };
}

/** The head: the face, the hair, a hat. A child's face is rounder, with bigger eyes, rosy cheeks and a smile. */
function head(body, c, F, child) {
  const h = pivot(body, 0, F.head.y, F.head.z);
  const [rx, ry, rz] = F.head.r;
  const skin = mat(c.skin);
  mesh(sphere, skin, h, { scale: [rx, ry, rz] }); // the skull
  // the face is laid out for a head of BASE radii, and stretched to this one's, so the features sit on its surface
  const base = child ? [0.178, 0.198, 0.188] : [0.165, 0.2, 0.18];
  const f = pivot(h, 0, 0, 0);
  f.scale.set(rx / base[0], ry / base[1], rz / base[2]);
  if (child) { // round cheeks and a small chin
    mesh(sphere, skin, f, { at: [0, -0.07, 0.05], scale: [0.15, 0.115, 0.13] });
    for (const s of [-1, 1]) mesh(sphere, mat(mix(c.skin, c.cheeks ?? '#e8927c', 0.45)), f, { at: [s * 0.095, -0.06, 0.128], scale: [0.045, 0.034, 0.03] });
  } else {
    mesh(sphere, skin, f, { at: [0, -0.095, 0.045], scale: [0.12, 0.095, 0.125] }); // jaw and chin
  }
  const nose = child ? [0.022, 0.026, 0.026] : [0.03, 0.05, 0.04];
  mesh(sphere, mat(shade(c.skin, -0.04)), f, { at: [0, child ? -0.035 : -0.02, child ? 0.18 : 0.172], scale: nose });
  const eye = child ? { x: 0.07, y: 0.0, z: 0.152, w: 0.036, h: 0.034, iris: 0.024 } : { x: 0.062, y: 0.022, z: 0.146, w: 0.03, h: 0.022, iris: 0.016 };
  for (const s of [-1, 1]) {
    mesh(sphere, skin, f, { at: [s * (base[0] - 0.004), -0.01, -0.005], scale: [0.026, 0.052, 0.04] }); // ears
    mesh(smallSphere, mat('#f6f2ec'), f, { at: [s * eye.x, eye.y, eye.z], scale: [eye.w, eye.h, 0.018] }); // the white
    mesh(smallSphere, mat(child ? '#5a3a24' : '#2a2018'), f, { at: [s * eye.x, eye.y - 0.002, eye.z + 0.013], scale: [eye.iris, eye.iris * 1.05, 0.009] }); // the iris
    mesh(smallSphere, mat('#120c08'), f, { at: [s * eye.x, eye.y - 0.002, eye.z + 0.019], scale: [eye.iris * 0.5, eye.iris * 0.55, 0.005] }); // the pupil
    mesh(smallSphere, mat('#ffffff', null, { emissive: '#bbbbbb' }), f, { at: [s * eye.x + 0.008, eye.y + 0.009, eye.z + 0.023], scale: [0.006, 0.006, 0.003] }); // a catch of light
    mesh(new THREE.BoxGeometry(child ? 0.055 : 0.065, child ? 0.01 : 0.013, 0.014), mat(c.hair), f, { at: [s * eye.x, eye.y + (child ? 0.05 : 0.042), eye.z + 0.014], rot: [0, 0, -s * (child ? 0.18 : 0.12)] }); // brows
  }
  if (child) { // a smile
    mesh(new THREE.TorusGeometry(0.034, 0.0075, 6, 16, Math.PI * 0.8), mat(shade(c.skin, -0.4)), f, { at: [0, -0.068, 0.181], rot: [0.25, 0, Math.PI + Math.PI * 0.1] });
  } else {
    mesh(new THREE.BoxGeometry(0.07, 0.012, 0.012), mat(shade(c.skin, -0.3)), f, { at: [0, -0.088, 0.163] });
  }
  const hair = mat(c.hair, 'wool');
  if (c.hairStyle !== 'none') { // a cap of hair over the crown and the back
    const cap = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
    mesh(cap, hair, h, { at: [0, 0.008, -0.012], scale: [rx * 1.07, ry * 1.06, rz * 1.08], rot: [-0.42, 0, 0] });
    if (c.hairStyle === 'fringe') { // tufts across the forehead and round the ears, from under the hat
      for (let k = -3; k <= 3; k++) {
        const a = k * 0.21;
        mesh(sphere, hair, h, { at: [Math.sin(a) * rx * 0.98, 0.075 - Math.abs(k) * 0.006, Math.cos(a) * rz * 0.9], scale: [0.04, 0.05, 0.025], rot: [0.3, a, k * 0.25] });
      }
      for (const s of [-1, 1]) for (const z of [-0.06, 0.02]) mesh(sphere, hair, h, { at: [s * rx * 0.95, 0.02, z], scale: [0.028, 0.06, 0.04], rot: [0, 0, s * 0.2] });
    }
    if (c.hairStyle === 'long') mesh(sphere, hair, h, { at: [0, -0.2, -0.09], scale: [0.17, 0.28, 0.1] });
    if (c.hairStyle === 'bun') mesh(sphere, hair, h, { at: [0, 0.13, -0.15], scale: [0.08, 0.08, 0.08] });
    if (c.hairStyle === 'pigtails') for (const s of [-1, 1]) mesh(sphere, hair, h, { at: [s * 0.2, -0.12, -0.06], scale: [0.05, 0.13, 0.05], rot: [0, 0, s * 0.3] });
  }
  if (c.beard) mesh(sphere, hair, h, { at: [0, -0.115, 0.07], scale: [0.13, 0.09, 0.115] });
  if (c.glasses) {
    const frame = mat('#2a2622');
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.038, 0.006, 6, 18), frame, h, { at: [s * 0.062, 0.022, 0.172] });
    mesh(new THREE.BoxGeometry(0.05, 0.008, 0.008), frame, h, { at: [0, 0.03, 0.176] });
  }
  const knitted = c.hat === 'beanie' || c.hat === 'bobble';
  const hat = c.hat === 'none' ? null : mat(c.hatColour, knitted ? 'knit' : 'wool');
  if (knitted) { // a knitted hat with a turned-up cuff, sitting back on the head; a bobble on top
    const top = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
    mesh(top, hat, h, { at: [0, 0.045, -0.006], scale: [rx * 1.12, ry * 1.12, rz * 1.12], rot: [-0.16, 0, 0] });
    mesh(new THREE.TorusGeometry(rx * 1.1, 0.034, 10, 32), mat(shade(c.hatColour, -0.07), 'knit'), h, { at: [0, 0.055, -0.004], rot: [Math.PI / 2 - 0.16, 0, 0], scale: [1, rz / rx, 1.1] });
    if (c.hat === 'bobble') mesh(sphere, mat(c.bobble ?? c.hatColour, 'fleece'), h, { at: [0, 0.27, -0.05], scale: [0.07, 0.065, 0.07] });
  } else if (c.hat === 'cap' || c.hat === 'flatcap') {
    mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hat, h, { at: [0, 0.03, 0], scale: [rx * 1.1, ry * (c.hat === 'flatcap' ? 0.8 : 1.05), rz * 1.12], rot: [c.hat === 'flatcap' ? 0.12 : 0, 0, 0] });
    mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), hat, h, { at: [0, 0.07, 0.15], scale: [1, 1, 0.9], rot: [0.15, 0, 0] }); // the peak
  } else if (c.hat === 'beret') {
    mesh(sphere, hat, h, { at: [0.02, 0.14, -0.01], scale: [0.2, 0.06, 0.2], rot: [0, 0, -0.18] });
  }
  return h;
}

function scarf(body, colour, F) {
  const knit = mat(colour, 'knit');
  const y = F.neck.y + 0.04;
  mesh(new THREE.TorusGeometry(0.115, 0.052, 10, 28), knit, body, { at: [0, y, 0.005], rot: [Math.PI / 2 - 0.12, 0, 0], scale: [1.08, 0.95, 1] });
  mesh(sphere, knit, body, { at: [-0.07, y - 0.05, 0.15], scale: [0.065, 0.06, 0.05] }); // the knot
  const tail = new THREE.CapsuleGeometry(0.045, 0.3, 4, 10);
  mesh(tail, knit, body, { at: [-0.095, y - 0.26, 0.215], rot: [-0.14, 0, 0.1], scale: [1.1, 1, 0.45] }); // two ends down the front
  mesh(tail, knit, body, { at: [-0.045, y - 0.3, 0.2], rot: [-0.16, 0, -0.06], scale: [1.05, 0.85, 0.45] });
}

/** A school backpack worn on both shoulders: a rounded bag with a top handle, a zipped front pocket, a reflector
 *  patch, and padded straps over the shoulders down to under the arms. */
function backpack(body, c, F, shape) {
  const top = F.shoulder.y - 0.02;
  const H = (top - shape.hem) * 0.72;
  const W = F.shoulder.x * 1.5;
  const D = W * 0.42;
  const cy = top - 0.04 - H / 2;
  const z = shape.back(cy) - D / 2 + 0.03;
  const bag = mat(c.carryColour, 'nylon');
  const dark = mat(shade(c.carryColour, -0.3), 'nylon');
  mesh(roundedBox(W, H, D, Math.min(W, D) * 0.32), bag, body, { at: [0, cy, z] });
  mesh(roundedBox(W * 0.78, H * 0.42, D * 0.45, D * 0.18), mat(c.pocket ?? shade(c.carryColour, -0.2), 'nylon'), body, { at: [0, cy - H * 0.2, z - D / 2 - D * 0.12] }); // the front pocket
  mesh(new THREE.BoxGeometry(W * 0.7, 0.008, 0.01), mat('#c9ccd0'), body, { at: [0, cy - H * 0.02, z - D / 2 - D * 0.33] }); // its zip
  mesh(roundedBox(W * 0.42, H * 0.1, 0.008, 0.004), mat('#dfe3e6', null, { emissive: '#3a3e42' }), body, { at: [0, cy - H * 0.3, z - D / 2 - D * 0.35] }); // a reflector patch
  mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 14, Math.PI), dark, body, { at: [0, cy + H / 2 - 0.005, z + 0.01] }); // the top handle
  // the straps: from the top of the bag over the shoulder, down the chest on the coat's surface, out under the arm
  // and back to the bag's foot
  const C = F.coat;
  const k = c.coatStyle === 'puffer' ? 1.1 : 1.02;
  const on = (x, y, side) => side * C.deep * k * Math.sqrt(Math.max(0, (surfaceAt(C, y) / C.deep) ** 2 - (x / C.across) ** 2)) + side * 0.018;
  for (const s of [-1, 1]) {
    const x = s * F.shoulder.x * 0.58;
    const pts = [
      [x * 0.9, cy + H * 0.4, z + D * 0.42], [x, top - 0.01, on(x, top - 0.05, -1) * 0.75], [x, top + 0.055, 0],
      [x * 1.02, top + 0.01, on(x, top - 0.02, 1) * 0.75], [x * 1.04, top - 0.12, on(x * 1.04, top - 0.12, 1)],
      [x * 1.15, top - 0.28, on(x * 1.15, top - 0.28, 1)], [x * 1.5, top - 0.42, on(x * 1.5, top - 0.42, 1) * 0.7],
      [x * 1.7, cy - H * 0.32, 0], [x * 1.3, cy - H * 0.42, z + D * 0.3],
    ].map((p) => new THREE.Vector3(...p));
    const strap = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.022, 8, false), dark, body);
    strap.scale.x = 1;
  }
}

/** What they carry in the hand: a tote, a handbag, a stick. */
function carried(c, hand) {
  const m = mat(c.carryColour, 'wool');
  if (c.carry === 'tote') { // hanging from the hand by its two handles
    const bag = pivot(hand, 0, -0.07, 0);
    mesh(new THREE.BoxGeometry(0.035, 0.42, 0.36), m, bag, { at: [0, -0.42, 0] });
    for (const z of [-0.06, 0.06]) mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6), m, bag, { at: [0, -0.1, z], rot: [-Math.sign(z) * 0.5, 0, 0] });
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.006, 20), mat(c.scarf ?? '#b4432f'), bag, { at: [0.02, -0.42, 0], rot: [0, 0, Math.PI / 2] });
  } else if (c.carry === 'handbag') {
    mesh(new THREE.BoxGeometry(0.1, 0.22, 0.28), m, hand, { at: [0.02, -0.28, 0] });
    mesh(new THREE.TorusGeometry(0.08, 0.012, 6, 16, Math.PI), m, hand, { at: [0.02, -0.16, 0], rot: [0, Math.PI / 2, 0] });
  } else if (c.carry === 'stick') {
    mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 8), mat(c.carryColour), hand, { at: [0, -0.6, 0.06] });
  }
}

// --- the person -----------------------------------------------------------------------------------------------------

export function createPerson3d(id = 'local') {
  const who = characterById(id);
  const c = { shoes: '#2a2420', ...(LOOKS[id] ?? LOOKS[who.id] ?? LOOKS.local) };
  const F = FIGURES[c.figure ?? 'adult'];
  const size = c.figure ? 1 : who.size; // a look drawn on its own body is its own size
  const child = c.figure === 'child';
  const g = new THREE.Group();
  const body = new THREE.Group(); // bobs as he walks
  body.scale.setScalar(size);
  g.add(body);
  const torso = pivot(body, 0, F.hip.y, 0); // turns and leans against the hips
  const upper = pivot(torso, 0, -F.hip.y, 0);
  const puffer = c.coatStyle === 'puffer';

  // legs: hip, knee and ankle pivots; trousers, then shoes or rubber boots
  const trousers = mat(c.trousers, 'twill');
  const knees = [];
  const ankles = [];
  const legs = [-1, 1].map((s) => {
    const hip = pivot(body, s * F.hip.x, F.hip.y);
    segment(hip, F.thigh.length, F.thigh.r, trousers);
    const knee = pivot(hip, 0, -F.thigh.length);
    segment(knee, F.shin.length, F.shin.r, trousers);
    const ankle = pivot(knee, 0, -F.shin.length);
    const r = F.shin.r[1];
    if (c.shoeStyle === 'boots') { // a rubber boot: the leg up the shin, a rounded foot, a ridged sole
      const boot = mat(c.shoes);
      mesh(new THREE.CylinderGeometry(r * 1.32, r * 1.22, 0.26, 18), boot, ankle, { at: [0, 0.07, 0] });
      mesh(new THREE.TorusGeometry(r * 1.32, 0.012, 6, 20), mat(shade(c.shoes, -0.1)), ankle, { at: [0, 0.2, 0], rot: [Math.PI / 2, 0, 0] });
      mesh(roundedBox(r * 2.5, 0.12, r * 4.3, 0.05), boot, ankle, { at: [0, -0.035, r * 0.9] });
      mesh(roundedBox(r * 2.6, 0.03, r * 4.45, 0.012), mat('#3a2e26'), ankle, { at: [0, -0.09, r * 0.9] });
    } else {
      const shoe = mat(c.shoes);
      mesh(sphere, shoe, ankle, { at: [0, -0.035, 0.06], scale: [0.068, 0.06, 0.16] });
      mesh(new THREE.BoxGeometry(0.13, 0.025, 0.3), mat('#1a1614'), ankle, { at: [0, -0.085, 0.055] }); // the sole
    }
    knees.push(knee);
    ankles.push(ankle);
    return hip;
  });

  const shape = coat(upper, c, F);
  mesh(new THREE.CylinderGeometry(F.neck.r, F.neck.r * 1.1, F.neck.length, 14), mat(c.skin), upper, { at: [0, F.neck.y + F.neck.length / 2, 0] });
  head(upper, c, F, child).scale.setScalar(!child && size < 0.85 ? F.child.head : 1);
  if (c.scarf) scarf(upper, c.scarf, F);
  if (c.carry === 'backpack') backpack(upper, c, F, shape);

  // arms: shoulder, elbow and wrist; sleeves (puffy for a puffer) with a cuff, a hand or a mitten
  const sleeve = mat(c.coat, puffer ? 'nylon' : 'wool');
  const elbows = [];
  const hands = [];
  const arms = [-1, 1].map((s) => {
    const shoulder = pivot(upper, s * F.shoulder.x, F.shoulder.y);
    shoulder.rotation.z = s * F.shoulder.out;
    const hang = pivot(shoulder, 0, 0, 0); // swings
    if (puffer) puffySegment(hang, F.upperArm.length, F.upperArm.r, sleeve, 2);
    else segment(hang, F.upperArm.length, F.upperArm.r, sleeve);
    const elbow = pivot(hang, 0, -F.upperArm.length);
    if (puffer) puffySegment(elbow, F.forearm.length, F.forearm.r, sleeve, 2);
    else segment(elbow, F.forearm.length, F.forearm.r, sleeve);
    const cuffR = F.forearm.r[1] * (puffer ? 1.02 : 1.12);
    mesh(new THREE.CylinderGeometry(cuffR, cuffR, 0.05, 16, 1, true), mat(shade(c.coat, -0.15), puffer ? 'nylon' : 'wool', { side: THREE.DoubleSide }), elbow, { at: [0, -F.forearm.length + 0.025, 0] });
    if (c.reflectors) mesh(new THREE.CylinderGeometry(F.forearm.r[0] * 1.13, F.forearm.r[0] * 1.13, 0.024, 16, 1, true), mat('#dfe3e6', null, { emissive: '#3a3e42' }), elbow, { at: [0, -F.forearm.length * 0.4, 0] });
    const wrist = pivot(elbow, 0, -F.forearm.length);
    if (c.mittens) { // a mitten: the hand and a thumb
      const m = mat(c.mittens, 'fleece');
      mesh(sphere, m, wrist, { at: [0, -0.07, 0.005], scale: [0.05, 0.085, 0.065] });
      mesh(sphere, m, wrist, { at: [-s * 0.012, -0.045, 0.055], scale: [0.024, 0.042, 0.024], rot: [0.5, 0, 0] });
    } else {
      const skin = mat(c.skin);
      mesh(sphere, skin, wrist, { at: [0, -0.08, 0.005], scale: [0.042, 0.085, 0.065] });
      mesh(sphere, skin, wrist, { at: [-s * 0.01, -0.06, 0.06], scale: [0.02, 0.045, 0.02], rot: [0.4, 0, 0] }); // thumb
    }
    elbows.push(elbow);
    hands.push(wrist);
    return hang;
  });
  carried(c, hands[1]);

  // --- poses ---
  const S = F.swing;
  const stepLen = F.stepLength * size;
  const carrySwing = c.carry === 'stick' || c.carry === 'tote' ? 0.35 : c.carry === 'handbag' ? 0.5 : 1;
  const rest = () => {
    for (const l of legs) l.rotation.set(0, 0, 0);
    for (const k of knees) k.rotation.set(0, 0, 0);
    for (const a of ankles) a.rotation.set(0, 0, 0);
    for (const a of arms) a.rotation.set(0, 0, 0);
    for (const e of elbows) e.rotation.set(-0.12, 0, 0);
    torso.rotation.set(0, 0, 0);
    body.position.y = 0;
  };
  /** One leg at phase q (0: heel strike in front, pi: toe off behind), the gait 0..1 */
  const leg = (i, q, gait) => {
    const cq = Math.cos(q);
    const thigh = gait * cq * (cq > 0 ? S.thigh : S.thigh * 0.65); // forward at q = 0 (heel strike), less far behind
    const swing = Math.sin(q) < 0 ? -Math.sin(q) : 0; // the swing half: the knee lifts and folds
    const knee = gait * (0.06 + S.knee * swing ** 1.6 + 0.08 * Math.max(0, cq));
    legs[i].rotation.x = -thigh;
    knees[i].rotation.x = knee;
    ankles[i].rotation.x = thigh * 0.5 - knee * 0.55 + gait * 0.15 * Math.sin(q + 0.6); // the foot rolls heel to toe
  };
  const stride = (walked, gait) => {
    if (gait < 0.01) { rest(); return; }
    const p = (walked / (2 * stepLen)) * Math.PI * 2;
    leg(0, p, gait);
    leg(1, p + Math.PI, gait);
    arms[0].rotation.x = S.arm * gait * Math.cos(p);
    arms[1].rotation.x = S.arm * gait * Math.cos(p + Math.PI) * carrySwing;
    elbows[0].rotation.x = -(0.18 + 0.25 * gait * Math.max(0, -Math.cos(p)));
    elbows[1].rotation.x = -(0.18 + 0.25 * gait * Math.max(0, -Math.cos(p + Math.PI))) * carrySwing;
    torso.rotation.y = 0.07 * gait * Math.cos(p); // the shoulders turn against the stride
    torso.rotation.x = (child ? 0.04 : 0.02) * gait; // leaning into the walk
    body.position.y = (S.bob * Math.abs(Math.sin(p)) - S.bob) * gait * size; // lowest with both feet down
  };
  const ride = (crank) => {
    for (let i = 0; i < 2; i++) {
      const q = crank + i * Math.PI;
      legs[i].rotation.x = -1.0 + 0.3 * Math.sin(q);
      knees[i].rotation.x = 1.25 + 0.45 * Math.cos(q + 0.4);
      ankles[i].rotation.x = -0.25;
    }
    arms[0].rotation.x = arms[1].rotation.x = -0.75;
    elbows[0].rotation.x = elbows[1].rotation.x = -0.45;
    torso.rotation.set(0.22, 0, 0); // leaning a little forward over the bars
    body.position.y = 0;
  };
  /** In the air, air 0..1 through a jump: knees tucked and arms up at the top, legs reaching down to land. */
  const jump = (air) => {
    const k = Math.sin(Math.PI * Math.min(1, air));
    for (let i = 0; i < 2; i++) {
      legs[i].rotation.x = -0.9 * k + (i ? 0.15 : -0.1) * k;
      knees[i].rotation.x = 1.5 * k;
      ankles[i].rotation.x = 0.35 * k;
    }
    arms[0].rotation.x = arms[1].rotation.x = -2.4 * k;
    arms[0].rotation.z = 0.25 * k;
    arms[1].rotation.z = -0.25 * k;
    elbows[0].rotation.x = elbows[1].rotation.x = -0.3;
    torso.rotation.set(0.08 * k, 0, 0);
    body.position.y = 0;
  };
  rest();
  g.userData.jump = jump;
  g.userData.stride = stride;
  g.userData.ride = ride;
  g.userData.rest = rest;
  g.userData.limbs = { legs, arms, knees, elbows, body, size, seat: F.hip.y - 0.12 };
  g.userData.real3d = true;
  return g;
}

/**
 * A portrait for the menus: the model's head and shoulders, rendered once with the game's renderer into a canvas
 * (px square), lit like the street, on a transparent background.
 */
export function personPortrait(renderer, id, px = 160) {
  const person = createPerson3d(id);
  person.userData.rest?.();
  const c = { ...(LOOKS[id] ?? LOOKS.local) };
  const F = FIGURES[c.figure ?? 'adult'];
  const y = F.head.y * (c.figure ? 1 : characterById(id).size);
  const scene = new THREE.Scene();
  scene.add(person);
  scene.add(new THREE.HemisphereLight('#fff6e6', '#b9a382', 1.6));
  const key = new THREE.DirectionalLight('#fff1dc', 1.8);
  key.position.set(1.5, 3, 2.5);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  camera.position.set(0.3, y + 0.04, 1.65);
  camera.lookAt(0, y - 0.14, 0);
  const target = new THREE.WebGLRenderTarget(px, px, { samples: 4 });
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(), color: renderer.getClearColor(new THREE.Color()), shadows: renderer.shadowMap.enabled };
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = false;
  renderer.clear();
  renderer.render(scene, camera);
  const pixels = new Uint8Array(px * px * 4);
  renderer.readRenderTargetPixels(target, 0, 0, px, px, pixels);
  renderer.setRenderTarget(before.target);
  renderer.setClearColor(before.color, before.alpha);
  renderer.shadowMap.enabled = before.shadows;
  target.dispose();
  person.traverse((o) => o.geometry?.dispose());
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const image = new ImageData(px, px);
  for (let row = 0; row < px; row++) image.data.set(pixels.subarray((px - 1 - row) * px * 4, (px - row) * px * 4), row * px * 4); // flipped: GL rows run up
  canvas.getContext('2d').putImageData(image, 0, 0);
  return canvas;
}
