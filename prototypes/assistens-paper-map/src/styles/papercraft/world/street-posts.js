/**
 * The city's own posts, where its register has them (core/plan/street.js planRegisterPoints): street lamps, bollards
 * and road signs. Hundreds of thin things, so they are drawn as instances, like the parked cars (world/cars.js): one
 * instanced mesh per part (a lamp's pole, arm and head; a bollard of each material; a sign's post, and its plates by
 * kind), so a street lined with them costs a few draw calls. Every UPDATE seconds the ones within reach of the walker
 * are written into the instances; they stand straight away (no rising, no folding).
 *
 * The plates: the Danish sign codes sorted into the shapes a child knows: red-ringed bans, blue orders, warning
 * triangles, give way and stop, the blue P and other blue information squares.
 *
 *   createStreetPostLayer(H, game) -> { stats() }
 */
import * as THREE from 'three';

const UPDATE = 0.4; // seconds
const REACH = { close: 20, street: 26, neighbourhood: 40, map: 56 }; // units round the walker
const CAPACITY = { lamp: 500, bollard: 500, post: 700, plate: 400 };

// sizes (units; 1 m = 0.2), a little larger than life like the rest of the street furniture
const LAMP = { h: 1.3, r: 0.02, arm: 0.34, head: [0.18, 0.035, 0.08] };
const BOLLARD = {
  Varmgalvaniseret: { r: 0.022, h: 0.17, colour: '#8a8f94', cap: '#6d7277' },
  Træ: { r: 0.028, h: 0.16, colour: '#7b5b3c', cap: '#5f4630' },
  Granit: { r: 0.034, h: 0.12, colour: '#c8c2b4', cap: '#b3ad9f' },
};
const SIGN = { h: 0.52, r: 0.009, plate: 0.15, gap: 0.165 };

/** A sign code (C61, E33/E23(ny), D15,3...) -> the plate drawn for it. */
export function plateOf(code) {
  const c = code.replace(/[^A-Z0-9]/g, ' ').trim().split(' ')[0];
  if (c === 'B11') return 'giveway';
  if (c === 'B12') return 'stop';
  if (c === 'C19') return 'noentry';
  if (c === 'C61') return 'nostop';
  if (c === 'C62') return 'nopark';
  if (c === 'E33') return 'parking';
  switch (c[0]) {
    case 'A': return 'warning';
    case 'B': return 'warning';
    case 'C': return 'ban';
    case 'D': return 'order';
    default: return 'info';
  }
}
const PLATES = ['giveway', 'stop', 'noentry', 'nostop', 'nopark', 'parking', 'warning', 'ban', 'order', 'info'];

const RED = '#c8303a';
const BLUE = '#2b62ad';
/** A plate's face (front: its colours; back: the grey of the metal) on a 128 px canvas, transparent round its shape. */
function drawPlate(kind, back) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const disc = (r, fill) => { g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const tri = (up, inset) => { const [t, b] = up ? [8 + inset * 1.6, 116 - inset] : [120 - inset * 1.6, 12 + inset]; return [[64, t], [8 + inset * 1.7, b], [120 - inset * 1.7, b]]; };
  const square = (inset, fill) => { g.fillStyle = fill; g.fillRect(10 + inset, 10 + inset, 108 - 2 * inset, 108 - 2 * inset); };
  const grey = '#9a9a96';
  const round = ['noentry', 'nostop', 'nopark', 'ban', 'order'].includes(kind);
  if (back) {
    if (round) disc(58, grey);
    else if (kind === 'warning') poly(tri(true, 0), grey);
    else if (kind === 'giveway') poly(tri(false, 0), grey);
    else if (kind === 'stop') poly(octagon(58), grey);
    else square(0, grey);
    return c;
  }
  g.lineCap = 'round';
  switch (kind) {
    case 'giveway': poly(tri(false, 0), RED); poly(tri(false, 12), '#f6f3ea'); break;
    case 'warning': poly(tri(true, 0), RED); poly(tri(true, 12), '#f6f3ea'); g.fillStyle = '#222'; g.fillRect(60, 50, 8, 30); g.fillRect(60, 86, 8, 8); break;
    case 'stop':
      poly(octagon(58), RED); g.strokeStyle = '#f6f3ea'; g.lineWidth = 4; g.beginPath(); octagon(50).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
      g.fillStyle = '#f6f3ea'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 64, 66); break;
    case 'noentry': disc(58, RED); g.fillStyle = '#f6f3ea'; g.fillRect(26, 56, 76, 16); break;
    case 'nostop': case 'nopark':
      disc(58, RED); disc(46, BLUE); g.strokeStyle = RED; g.lineWidth = 11;
      g.beginPath(); g.moveTo(32, 32); g.lineTo(96, 96); if (kind === 'nostop') { g.moveTo(96, 32); g.lineTo(32, 96); } g.stroke(); break;
    case 'ban': disc(58, RED); disc(45, '#f6f3ea'); break;
    case 'order':
      disc(58, BLUE); g.strokeStyle = '#f6f3ea'; g.lineWidth = 10;
      g.beginPath(); g.moveTo(64, 96); g.lineTo(64, 40); g.moveTo(44, 58); g.lineTo(64, 36); g.lineTo(84, 58); g.stroke(); break;
    case 'parking':
      square(0, BLUE); g.fillStyle = '#f6f3ea'; g.font = 'bold 84px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 64, 68); break;
    default: square(0, BLUE); square(22, '#f6f3ea'); square(34, BLUE);
  }
  return c;
}
function octagon(r) {
  return Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r]; });
}

export function createStreetPostLayer(H, game) {
  const lambert = (colour, extra = {}) => new THREE.MeshLambertMaterial({ color: colour, ...extra });
  const parts = new Map(); // name -> { mesh, n }
  function part(name, geometry, material, cap, shadow = false) {
    const mesh = new THREE.InstancedMesh(geometry, material, cap);
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    H.scene.add(mesh);
    parts.set(name, { mesh, n: 0, cap });
  }
  // the lamp: pole, arm out over the road, a flat head with the light under it
  const pole = new THREE.CylinderGeometry(LAMP.r * 0.75, LAMP.r, LAMP.h, 8).translate(0, LAMP.h / 2, 0);
  const arm = new THREE.BoxGeometry(LAMP.arm, 0.014, 0.014).translate(LAMP.arm / 2, LAMP.h - 0.02, 0);
  const head = new THREE.BoxGeometry(...LAMP.head).translate(LAMP.arm, LAMP.h - 0.045, 0);
  const lantern = new THREE.CylinderGeometry(0.035, 0.05, 0.09, 8).translate(0, LAMP.h + 0.04, 0);
  const lampGrey = lambert('#3f4744');
  part('lampPole', pole, lampGrey, CAPACITY.lamp, true);
  part('lampArm', arm, lampGrey, CAPACITY.lamp, true);
  part('lampHead', head, [lampGrey, lampGrey, lampGrey, lambert('#f3ead0', { emissive: '#6a6250' }), lampGrey, lampGrey], CAPACITY.lamp);
  part('lantern', lantern, lambert('#2f3533', { emissive: '#3a3528' }), CAPACITY.lamp);
  for (const [type, b] of Object.entries(BOLLARD)) {
    part(`bollard:${type}`, new THREE.CylinderGeometry(b.r, b.r, b.h, 8).translate(0, b.h / 2, 0), lambert(b.colour), CAPACITY.bollard);
    part(`bollardCap:${type}`, new THREE.SphereGeometry(b.r, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, b.h, 0), lambert(b.cap), CAPACITY.bollard);
  }
  part('signPost', new THREE.CylinderGeometry(SIGN.r, SIGN.r, SIGN.h, 6).translate(0, SIGN.h / 2, 0), lambert('#8d9195'), CAPACITY.post);
  const plate = new THREE.PlaneGeometry(SIGN.plate, SIGN.plate);
  const plateMaterial = (canvas) => {
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = H.renderer.capabilities.getMaxAnisotropy();
    return lambert('#ffffff', { map, alphaTest: 0.5, side: THREE.FrontSide });
  };
  for (const kind of PLATES) {
    part(`plate:${kind}`, plate.clone().translate(0, 0, SIGN.r + 0.002), plateMaterial(drawPlate(kind, false)), CAPACITY.plate);
    part(`plateBack:${kind}`, plate.clone().rotateY(Math.PI).translate(0, 0, SIGN.r + 0.001), plateMaterial(drawPlate(kind, true)), CAPACITY.plate);
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const put = (name, x, y, z, yaw) => {
    const p = parts.get(name);
    if (!p || p.n >= p.cap) return;
    p.mesh.setMatrixAt(p.n++, m.compose(pos.set(x, y, z), q.setFromAxisAngle(up, yaw), one));
  };

  let shown = 0;
  function update() {
    const hero = game.state.hero;
    const r = REACH[game.state.zoom] ?? REACH.street;
    for (const p of parts.values()) p.n = 0;
    shown = 0;
    for (const t of game.things) {
      if (t.kind !== 'street-lamp' && t.kind !== 'bollard' && t.kind !== 'road-sign') continue;
      if (Math.abs(t.x - hero.x) > r || Math.abs(t.z - hero.z) > r) continue;
      shown++;
      if (t.kind === 'street-lamp') {
        if (t.toward === null || t.toward === undefined) { put('lampPole', t.x, 0, t.z, 0); put('lantern', t.x, 0, t.z, 0); continue; }
        const yaw = -t.toward; // three.js turns about y the other way from atan2(dz, dx)
        put('lampPole', t.x, 0, t.z, yaw);
        put('lampArm', t.x, 0, t.z, yaw);
        put('lampHead', t.x, 0, t.z, yaw);
      } else if (t.kind === 'bollard') {
        const type = BOLLARD[t.type] ? t.type : 'Varmgalvaniseret';
        put(`bollard:${type}`, t.x, 0, t.z, 0);
        put(`bollardCap:${type}`, t.x, 0, t.z, 0);
      } else {
        put('signPost', t.x, 0, t.z, 0);
        // the plate's face looks along t.yaw (atan2(dz, dx)); a plane faces +z, so turned by pi/2 - yaw
        const yaw = Math.PI / 2 - t.yaw;
        t.codes.forEach((code, i) => {
          const kind = plateOf(code);
          const y = SIGN.h - SIGN.plate / 2 - i * SIGN.gap;
          put(`plate:${kind}`, t.x, y, t.z, yaw);
          put(`plateBack:${kind}`, t.x, y, t.z, yaw);
        });
      }
    }
    for (const p of parts.values()) {
      p.mesh.count = p.n;
      p.mesh.visible = p.n > 0;
      if (p.n) p.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  let since = UPDATE;
  H.onStep((t, dt) => { since += dt; if (since >= UPDATE) { since = 0; update(); } });
  game.onZoom(() => { since = UPDATE; });
  return { update, stats: () => ({ posts: shown }) };
}
