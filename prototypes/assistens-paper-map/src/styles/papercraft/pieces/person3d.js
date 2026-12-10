/**
 * A real 3D person, not paper: a body with proper proportions (src/assets/people.js FIGURE), dressed by its look
 * (LOOKS: the coat, trousers, shoes, hair, hat, scarf, what they carry), in cloth that shades softly with fabric
 * texture: wool for the coat, knit for the hat and scarf. A face with eyes, brows, nose and ears.
 *
 *   createPerson3d(id)  a THREE.Group standing on y = 0, facing +z, 3.1 units tall for a grown-up (as the paper walker
 *                       is), with the walker's interface:
 *     userData.stride(walked, gait)  a walk: the legs swing from the hip and bend at the knee as they swing through,
 *                                    the foot rolls, the arms swing opposite and bend a little at the elbow, the body
 *                                    bobs and the shoulders turn against the hips
 *     userData.ride(crank)           on a bike: sitting, the feet on the pedals going round, the hands on the bars
 *     userData.rest()                standing still
 *     userData.limbs                 { legs, arms (hip and shoulder pivots), knees, elbows, body, size, seat }
 */
import * as THREE from 'three';
import { LOOKS, FIGURE as F } from '../../../assets/people.js';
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

const mats = new Map();
/** A material for a colour and cloth (none: skin, eyes, soles). Shared, so every person of a look costs nothing more. */
function mat(colour, cloth = null, { rough = 0.88, side = THREE.FrontSide } = {}) {
  const key = `${colour}|${cloth}|${rough}|${side}`;
  if (!mats.has(key)) {
    const map = cloth ? clothTexture(cloth) : null;
    mats.set(key, new THREE.MeshLambertMaterial({ color: colour, map, bumpMap: map, bumpScale: cloth === 'knit' ? 1.6 : 0.6, side })); // matte, like the rest of the scene (rough is kept for a later sheen)
  }
  return mats.get(key);
}

const shade = (hex, k) => `#${new THREE.Color(hex).multiplyScalar(1 + k).getHexString()}`;

// --- parts -----------------------------------------------------------------------------------------------------------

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
/** A limb segment hanging down from its joint: tapered, rounded at the joint. */
function segment(parent, length, [r0, r1], material) {
  mesh(new THREE.CylinderGeometry(r0, r1, length, 16, 1, true), material, parent, { at: [0, -length / 2, 0] });
  mesh(sphere, material, parent, { scale: [r0, r0, r0] });
}
const pivot = (parent, x, y, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};

/** The coat: its outline turned round (a lathe), squashed to an oval, with a placket, buttons and pockets. */
function coat(body, c) {
  const C = F.coat;
  const hem = C.hem - c.coatLong * C.longer;
  const flare = c.coatLong * 0.15;
  const pts = [[C.outline[0][0] + flare, hem], ...C.outline].map(([r, y]) => new THREE.Vector2(r, y));
  const cloth = mat(c.coat, 'wool', { side: THREE.DoubleSide });
  mesh(new THREE.LatheGeometry(pts, 32), cloth, body, { scale: [C.across, 1, C.deep] });
  const front = (y) => { // the coat's front surface at a height
    let r = C.outline[0][0];
    for (let i = 0; i < C.outline.length - 1; i++) {
      const [ra, ya] = C.outline[i];
      const [rb, yb] = C.outline[i + 1];
      if (y >= ya && y <= yb) r = ra + ((rb - ra) * (y - ya)) / (yb - ya);
    }
    return r * C.deep;
  };
  const dark = mat(shade(c.coat, -0.35), 'wool');
  const placket = mesh(new THREE.BoxGeometry(0.018, 2.42 - hem, 0.01), dark, body, { at: [0.02, (2.42 + hem) / 2, front(1.9) + 0.004] });
  placket.scale.z = 1;
  for (let k = 0; k < 4; k++) {
    const y = 2.3 - k * 0.2;
    mesh(smallSphere, mat('#2a2622', null, { rough: 0.5 }), body, { at: [0.055, y, front(y) + 0.008], scale: [0.018, 0.018, 0.01] });
  }
  for (const s of [-1, 1]) { // pockets with a flap
    mesh(new THREE.BoxGeometry(0.17, 0.025, 0.02), dark, body, { at: [s * 0.17, 1.72, front(1.72) - 0.005], rot: [0, s * 0.35, 0] });
  }
  mesh(new THREE.TorusGeometry(0.115, 0.035, 8, 24), mat(shade(c.coat, -0.08), 'wool'), body, { at: [0, 2.57, 0], rot: [Math.PI / 2 - 0.15, 0, 0], scale: [1.05, 0.95, 1] }); // the collar
  return hem;
}

function head(body, c, who) {
  const h = pivot(body, 0, F.head.y, F.head.z);
  if (who.size < 0.85) h.scale.setScalar(F.child.head);
  const [rx, ry, rz] = F.head.r;
  const skin = mat(c.skin, null, { rough: 0.62 });
  mesh(sphere, skin, h, { scale: [rx, ry, rz] }); // the skull
  mesh(sphere, skin, h, { at: [0, -0.095, 0.045], scale: [0.12, 0.095, 0.125] }); // jaw and chin
  mesh(sphere, mat(shade(c.skin, -0.04), null, { rough: 0.55 }), h, { at: [0, -0.02, 0.172], scale: [0.03, 0.05, 0.04] }); // nose
  for (const s of [-1, 1]) {
    mesh(sphere, skin, h, { at: [s * 0.163, -0.01, -0.005], scale: [0.024, 0.052, 0.038] }); // ears
    mesh(smallSphere, mat('#f4f0ea', null, { rough: 0.3 }), h, { at: [s * 0.062, 0.022, 0.146], scale: [0.03, 0.022, 0.018] }); // eye whites
    mesh(smallSphere, mat('#2a2018', null, { rough: 0.2 }), h, { at: [s * 0.062, 0.022, 0.16], scale: [0.016, 0.017, 0.008] }); // irises
    mesh(new THREE.BoxGeometry(0.065, 0.013, 0.016), mat(c.hair), h, { at: [s * 0.064, 0.062, 0.16], rot: [0, 0, -s * 0.12] }); // brows
  }
  mesh(new THREE.BoxGeometry(0.07, 0.012, 0.012), mat(shade(c.skin, -0.3), null, { rough: 0.5 }), h, { at: [0, -0.088, 0.163] }); // mouth
  const hair = mat(c.hair, 'wool', { rough: 0.75 });
  if (c.hairStyle !== 'none') { // a cap of hair over the crown and the back, sideburns down by the ears
    const cap = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
    mesh(cap, hair, h, { at: [0, 0.008, -0.012], scale: [rx * 1.07, ry * 1.06, rz * 1.08], rot: [-0.42, 0, 0] });
    if (c.hairStyle === 'long') mesh(sphere, hair, h, { at: [0, -0.2, -0.09], scale: [0.17, 0.28, 0.1] });
    if (c.hairStyle === 'bun') mesh(sphere, hair, h, { at: [0, 0.13, -0.15], scale: [0.08, 0.08, 0.08] });
    if (c.hairStyle === 'pigtails') for (const s of [-1, 1]) mesh(sphere, hair, h, { at: [s * 0.2, -0.12, -0.06], scale: [0.05, 0.13, 0.05], rot: [0, 0, s * 0.3] });
  }
  if (c.beard) mesh(sphere, hair, h, { at: [0, -0.115, 0.07], scale: [0.13, 0.09, 0.115] });
  if (c.glasses) {
    const frame = mat('#2a2622', null, { rough: 0.4 });
    for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.038, 0.006, 6, 18), frame, h, { at: [s * 0.062, 0.022, 0.172] });
    mesh(new THREE.BoxGeometry(0.05, 0.008, 0.008), frame, h, { at: [0, 0.03, 0.176] });
  }
  const hat = c.hat === 'none' ? null : mat(c.hatColour, c.hat === 'beanie' || c.hat === 'bobble' ? 'knit' : 'wool');
  if (c.hat === 'beanie' || c.hat === 'bobble') { // a knitted hat with a turned-up cuff, sitting back on the head
    const top = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    mesh(top, hat, h, { at: [0, 0.035, -0.008], scale: [rx * 1.12, ry * 1.08, rz * 1.12], rot: [-0.16, 0, 0] });
    mesh(new THREE.CylinderGeometry(rx * 1.16, rx * 1.18, 0.075, 28, 1, true), mat(shade(c.hatColour, -0.06), 'knit', { side: THREE.DoubleSide }), h, { at: [0, 0.04, -0.012], scale: [1, 1, rz / rx], rot: [-0.16, 0, 0] });
    if (c.hat === 'bobble') mesh(sphere, hat, h, { at: [0, 0.255, -0.05], scale: [0.06, 0.06, 0.06] });
  } else if (c.hat === 'cap' || c.hat === 'flatcap') {
    mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), hat, h, { at: [0, 0.03, 0], scale: [rx * 1.1, ry * (c.hat === 'flatcap' ? 0.8 : 1.05), rz * 1.12], rot: [c.hat === 'flatcap' ? 0.12 : 0, 0, 0] });
    mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 20, 1, false, -Math.PI / 2, Math.PI), hat, h, { at: [0, 0.07, 0.15], scale: [1, 1, 0.9], rot: [0.15, 0, 0] }); // the peak
  } else if (c.hat === 'beret') {
    mesh(sphere, hat, h, { at: [0.02, 0.14, -0.01], scale: [0.2, 0.06, 0.2], rot: [0, 0, -0.18] });
  }
  return h;
}

function scarf(body, colour) {
  const knit = mat(colour, 'knit');
  mesh(new THREE.TorusGeometry(0.115, 0.052, 10, 28), knit, body, { at: [0, 2.6, 0.005], rot: [Math.PI / 2 - 0.12, 0, 0], scale: [1.08, 0.95, 1] });
  mesh(sphere, knit, body, { at: [-0.07, 2.55, 0.15], scale: [0.065, 0.06, 0.05] }); // the knot
  const tail = new THREE.CapsuleGeometry(0.045, 0.3, 4, 10);
  mesh(tail, knit, body, { at: [-0.095, 2.34, 0.215], rot: [-0.14, 0, 0.1], scale: [1.1, 1, 0.45] }); // two ends down the front
  mesh(tail, knit, body, { at: [-0.045, 2.3, 0.2], rot: [-0.16, 0, -0.06], scale: [1.05, 0.85, 0.45] });
}

/** What they carry: a tote or a handbag in the hand, a stick, or a backpack. */
function carried(c, hand, body) {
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
    mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 8), mat(c.carryColour, null, { rough: 0.6 }), hand, { at: [0, -0.6, 0.06] });
  } else if (c.carry === 'backpack') {
    mesh(new THREE.BoxGeometry(0.5, 0.58, 0.22), m, body, { at: [0, 2.02, -0.29] });
    mesh(new THREE.BoxGeometry(0.4, 0.2, 0.06), mat(shade(c.carryColour, -0.12), 'wool'), body, { at: [0, 1.88, -0.42] });
  }
}

// --- the person -----------------------------------------------------------------------------------------------------

export function createPerson3d(id = 'local') {
  const who = characterById(id);
  const c = { shoes: '#2a2420', ...(LOOKS[who.id] ?? LOOKS.local) };
  const g = new THREE.Group();
  const body = new THREE.Group(); // bobs as he walks
  body.scale.setScalar(who.size);
  g.add(body);
  const torso = pivot(body, 0, F.hip.y, 0); // turns a little against the hips
  const upper = pivot(torso, 0, -F.hip.y, 0);

  // legs: hip, knee and ankle pivots; trousers, then the shoe
  const trousers = mat(c.trousers, 'twill');
  const knees = [];
  const ankles = [];
  const legs = [-1, 1].map((s) => {
    const hip = pivot(body, s * F.hip.x, F.hip.y);
    segment(hip, F.thigh.length, F.thigh.r, trousers);
    const knee = pivot(hip, 0, -F.thigh.length);
    segment(knee, F.shin.length, F.shin.r, trousers);
    const ankle = pivot(knee, 0, -F.shin.length);
    const shoe = mat(c.shoes, null, { rough: 0.55 });
    mesh(sphere, shoe, ankle, { at: [0, -0.035, 0.06], scale: [0.068, 0.06, 0.16] });
    mesh(new THREE.BoxGeometry(0.13, 0.025, 0.3), mat('#1a1614', null, { rough: 0.9 }), ankle, { at: [0, -0.085, 0.055] }); // the sole
    knees.push(knee);
    ankles.push(ankle);
    return hip;
  });

  coat(upper, c);
  mesh(new THREE.CylinderGeometry(F.neck.r, F.neck.r * 1.1, F.neck.length, 14), mat(c.skin, null, { rough: 0.62 }), upper, { at: [0, F.neck.y + F.neck.length / 2, 0] });
  head(upper, c, who);
  if (c.scarf) scarf(upper, c.scarf);

  // arms: shoulder, elbow and wrist; sleeves with a cuff, a hand with a thumb
  const sleeve = mat(c.coat, 'wool');
  const elbows = [];
  const hands = [];
  const arms = [-1, 1].map((s) => {
    const shoulder = pivot(upper, s * F.shoulder.x, F.shoulder.y);
    shoulder.rotation.z = s * F.shoulder.out;
    const hang = pivot(shoulder, 0, 0, 0); // swings
    segment(hang, F.upperArm.length, F.upperArm.r, sleeve);
    const elbow = pivot(hang, 0, -F.upperArm.length);
    segment(elbow, F.forearm.length, F.forearm.r, sleeve);
    mesh(new THREE.CylinderGeometry(F.forearm.r[1] * 1.12, F.forearm.r[1] * 1.12, 0.06, 14, 1, true), mat(shade(c.coat, -0.15), 'wool', { side: THREE.DoubleSide }), elbow, { at: [0, -F.forearm.length + 0.03, 0] });
    const wrist = pivot(elbow, 0, -F.forearm.length);
    const skin = mat(c.skin, null, { rough: 0.62 });
    mesh(sphere, skin, wrist, { at: [0, -0.08, 0.005], scale: [0.042, 0.085, 0.065] });
    mesh(sphere, skin, wrist, { at: [-s * 0.01, -0.06, 0.06], scale: [0.02, 0.045, 0.02], rot: [0.4, 0, 0] }); // thumb
    elbows.push(elbow);
    hands.push(wrist);
    return hang;
  });
  carried(c, hands[1], upper);

  // --- poses ---
  const stepLen = F.stepLength * who.size;
  const carrySwing = c.carry === 'stick' || c.carry === 'tote' ? 0.35 : c.carry === 'handbag' ? 0.5 : 1;
  const rest = () => {
    for (const l of legs) l.rotation.set(0, 0, 0);
    for (const k of knees) k.rotation.set(0, 0, 0);
    for (const a of ankles) a.rotation.set(0, 0, 0);
    arms.forEach((a, i) => a.rotation.set(0, 0, 0));
    for (const e of elbows) e.rotation.set(-0.12, 0, 0);
    torso.rotation.set(0, 0, 0);
    body.position.y = 0;
  };
  /** One leg at phase q (0: heel strike in front, pi: toe off behind), the gait 0..1 */
  const leg = (i, q, gait) => {
    const cq = Math.cos(q);
    const thigh = gait * cq * (cq > 0 ? 0.4 : 0.26); // forward at q = 0 (heel strike), less far behind
    const swing = Math.sin(q) < 0 ? -Math.sin(q) : 0; // the swing half: the knee lifts and folds
    const knee = gait * (0.06 + 0.7 * swing ** 1.6 + 0.08 * Math.max(0, cq));
    legs[i].rotation.x = -thigh;
    knees[i].rotation.x = knee;
    ankles[i].rotation.x = thigh * 0.5 - knee * 0.55 + gait * 0.15 * Math.sin(q + 0.6); // the foot rolls heel to toe
  };
  const stride = (walked, gait) => {
    if (gait < 0.01) { rest(); return; }
    const p = (walked / (2 * stepLen)) * Math.PI * 2;
    leg(0, p, gait);
    leg(1, p + Math.PI, gait);
    arms[0].rotation.x = 0.36 * gait * Math.cos(p);
    arms[1].rotation.x = 0.36 * gait * Math.cos(p + Math.PI) * carrySwing;
    elbows[0].rotation.x = -(0.18 + 0.22 * gait * Math.max(0, -Math.cos(p)));
    elbows[1].rotation.x = -(0.18 + 0.22 * gait * Math.max(0, -Math.cos(p + Math.PI))) * carrySwing;
    torso.rotation.y = 0.07 * gait * Math.cos(p); // the shoulders turn against the stride
    body.position.y = (0.03 * Math.abs(Math.sin(p)) - 0.035) * gait * who.size; // lowest with both feet down, up over the planted foot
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
  rest();
  g.userData.stride = stride;
  g.userData.ride = ride;
  g.userData.rest = rest;
  g.userData.limbs = { legs, arms, knees, elbows, body, size: who.size, seat: F.hip.y - 0.12 };
  g.userData.real3d = true;
  return g;
}
