/**
 * Parked cars, realistic: the same five kinds and colours as the paper cars (pieces/cars.js SHAPES, CAR_COLOURS), as
 * solid models in the look of the 3D trees. A body with rounded edges and wheel arches in glossy paint; the cabin on
 * it with its pillars in the body colour, tinted side windows, a raked windscreen and rear window catching the sky;
 * black tyres with silver wheels; headlights, red tail lights, dark bumpers, mirrors, door handles and seams, a white
 * Danish number plate front and back; roof rails on an estate, a company stripe on a van.
 *
 *   const cars = createRealCarTemplates();  cars.get(i) / cars.lookOf(car) / cars.count / cars.looks
 *   as createCarTemplates (pieces/cars.js): a THREE.Group standing on y = 0, 1 unit long along x, front to +x, one
 *   mesh per material (world/cars.js instances each)
 */
import * as THREE from 'three';
import { SHAPES, CAR_COLOURS, shapeOf as kindOf, colourOf } from '../cars.js';
import { surface, part } from './materials.js';
import { mergeByMaterial } from '../merge.js';

const W = 0.41; // the car's width (its length is 1)
const BODY = 0.2; // the top of the body, where the cabin stands (SHAPES' cabin outlines start here)
const WHEEL_R = 0.095;
const AXLES = [-0.32, 0.31];
const WORK_COLOURS = [0, 1, 3, 4];
const LIVERY = { 0: '#c4523a', 1: '#2c4a6e', 4: '#e8b93a' };

export function createRealCarTemplates() {
  const looks = [];
  for (const shape of Object.keys(SHAPES)) CAR_COLOURS.forEach((_, ci) => { if (!SHAPES[shape].van || WORK_COLOURS.includes(ci)) looks.push({ shape, ci }); });
  const index = new Map(looks.map((l, i) => [`${l.shape}|${l.ci}`, i]));
  const made = new Map();
  return {
    count: looks.length,
    looks,
    get(i) { if (!made.has(i)) made.set(i, buildCar(looks[i].shape, looks[i].ci)); return made.get(i); },
    lookOf(car) { const shape = kindOf(car); return index.get(`${shape}|${colourOf(car, shape)}`); },
  };
}

/** One car of a kind and colour, merged into a mesh per material. */
export function buildCar(shape, ci) {
  const S = SHAPES[shape];
  const colour = CAR_COLOURS[ci];
  const paint = surface(colour, 'paint');
  const glass = surface('#ffffff', 'glass');
  const trim = surface('#2a2a2c', 'plastic');
  const g = new THREE.Group();

  // the body: the side outline from the sill to BODY, a rounded nose and tail, arches cut over the wheels
  const nose = S.van ? 0.06 : 0.1; // how far the bonnet drops at the front
  const body = new THREE.Shape();
  body.moveTo(-0.5, 0.075);
  body.lineTo(-0.5, BODY - 0.025);
  body.quadraticCurveTo(-0.5, BODY, -0.47, BODY);
  body.lineTo(0.36, BODY);
  body.quadraticCurveTo(0.5, BODY - nose * 0.3, 0.5, BODY - nose);
  body.lineTo(0.5, 0.075);
  for (const x of [...AXLES].reverse()) { // along the bottom from the front, round each arch
    const r = WHEEL_R * 1.18;
    body.lineTo(x + r, 0.075);
    body.absarc(x, 0.075, r, 0, Math.PI, false);
  }
  body.lineTo(-0.5, 0.075);
  const bevel = 0.03;
  const bodyGeo = new THREE.ExtrudeGeometry(body, { depth: W - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.022, bevelSegments: 4, curveSegments: 16 });
  bodyGeo.translate(0, 0, -(W - bevel * 2) / 2);
  part(bodyGeo, paint, g);

  // the cabin: its outline (SHAPES) narrower than the body, the roof and pillars in paint
  const cabinW = W * 0.84;
  const cab = S.cabin.map(([x, y]) => new THREE.Vector2(x, y - 0.004));
  const cabGeo = new THREE.ExtrudeGeometry(new THREE.Shape(cab), { depth: cabinW - 0.04, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.014, bevelSegments: 3 });
  cabGeo.translate(0, 0, -(cabinW - 0.04) / 2);
  part(cabGeo, paint, g);
  // side windows: tinted glass, a hair proud of the cabin's sides
  for (const side of [1, -1]) {
    for (const win of S.windows) {
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(win.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.006, bevelEnabled: false });
      geo.translate(0, 0, side > 0 ? cabinW / 2 + 0.003 : -cabinW / 2 - 0.009);
      part(geo, glass, g);
    }
  }
  // the windscreen and the rear window: glass on the cabin's raked front and back
  const [rb, rt] = [S.cabin[0], S.cabin[1]];
  const [ft, fb] = [S.cabin[S.cabin.length - 2], S.cabin[S.cabin.length - 1]];
  screen(g, glass, fb, ft, cabinW * 0.86, 0.004);
  if (!S.van) screen(g, glass, rt, rb, cabinW * 0.8, 0.004);

  // wheels: a tyre and a silver wheel with five spokes' worth of hub cap
  const tyre = surface('#1e1c1b', 'rubber');
  const alloy = surface('#c9ccce', 'steel');
  for (const x of AXLES) {
    for (const side of [1, -1]) {
      const z = side * (W / 2 - 0.045);
      part(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.075, 24), tyre, g, { at: [x, WHEEL_R, z], rot: [Math.PI / 2, 0, 0] });
      part(new THREE.CylinderGeometry(WHEEL_R * 0.62, WHEEL_R * 0.62, 0.012, 20), alloy, g, { at: [x, WHEEL_R, z + side * 0.034], rot: [Math.PI / 2, 0, 0] });
      part(new THREE.CylinderGeometry(WHEEL_R * 0.16, WHEEL_R * 0.16, 0.016, 10), trim, g, { at: [x, WHEEL_R, z + side * 0.038], rot: [Math.PI / 2, 0, 0] });
    }
  }

  // bumpers, lights, a number plate front and back, mirrors, door handles and seams
  for (const [x, dir] of [[0.5, 1], [-0.5, -1]]) {
    part(roundBox(0.03, 0.045, W * 0.96, 0.012), trim, g, { at: [x + dir * 0.006, 0.09, 0] });
    part(new THREE.BoxGeometry(0.008, 0.026, 0.1), surface('#f4f4f0', 'plastic'), g, { at: [x + dir * 0.024, 0.115, 0] }); // the plate
    part(new THREE.BoxGeometry(0.009, 0.022, 0.092), surface('#c8312a', 'plastic'), g, { at: [x + dir * 0.022, 0.115, 0], scale: [1, 1.12, 1.07] }); // its red rim
    for (const side of [1, -1]) {
      const lamp = dir > 0 ? surface('#f6f2e2', 'light') : surface('#b8231c', 'light');
      const y = dir > 0 ? BODY - nose * 0.75 : BODY - 0.035;
      part(roundBox(0.012, 0.03, 0.07, 0.006), lamp, g, { at: [x - dir * (dir > 0 ? 0.005 : 0.003), y, side * (W / 2 - 0.06)] });
    }
  }
  const [mx] = S.cabin[S.cabin.length - 2];
  for (const side of [1, -1]) {
    part(roundBox(0.035, 0.022, 0.03, 0.008), paint, g, { at: [mx - 0.02, BODY + 0.025, side * (W / 2 + 0.008)] }); // mirror
    for (const dx of S.doors) {
      part(new THREE.BoxGeometry(0.003, BODY - 0.08, 0.004), trim, g, { at: [dx, (BODY + 0.08) / 2, side * (W / 2 + 0.0005)] }); // a door's seam
      part(roundBox(0.03, 0.008, 0.008, 0.003), surface('#d4d6d8', 'chrome'), g, { at: [dx - 0.04, BODY - 0.03, side * (W / 2 + 0.002)] }); // its handle
    }
  }
  if (S.rails) for (const side of [1, -1]) part(new THREE.BoxGeometry(S.span[1] - S.span[0], 0.012, 0.012), surface('#3a3a3c', 'steel'), g, { at: [(S.span[0] + S.span[1]) / 2, S.roof + 0.018, side * cabinW * 0.4] });
  if (S.van && LIVERY[ci]) for (const side of [1, -1]) part(new THREE.BoxGeometry(0.62, 0.035, 0.004), surface(LIVERY[ci], 'paint'), g, { at: [-0.16, 0.27, side * (cabinW / 2 + 0.012)] });

  const merged = mergeByMaterial(g);
  merged.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; });
  return merged;
}

/** A pane of glass on the cabin's raked face from a to b (side-view points), w wide, set a little in front of it. */
function screen(parent, material, a, b, w, proud) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dy);
  const m = part(new THREE.BoxGeometry(L * 0.9, 0.004, w), material, parent);
  const n = [dy / L, -dx / L]; // the face's outward normal in the side view
  const sign = n[1] < 0 ? -1 : 1;
  m.position.set((a[0] + b[0]) / 2 + n[0] * sign * (0.012 + proud), (a[1] + b[1]) / 2 + n[1] * sign * (0.012 + proud), 0);
  m.rotation.z = Math.atan2(dy, dx);
}

const boxes = new Map();
/** A box with softly rounded edges. */
function roundBox(w, h, d, r) {
  const key = `${w}|${h}|${d}|${r}`;
  if (boxes.has(key)) return boxes.get(key);
  const s = new THREE.Shape();
  const [x, y] = [-w / 2, -h / 2];
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -d / 2);
  boxes.set(key, geo);
  return geo;
}
