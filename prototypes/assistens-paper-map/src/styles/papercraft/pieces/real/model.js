/**
 * The realistic builder for our models: the same data as the paper one (pieces/model.js, src/assets/README.md), built
 * as solid things in real materials, the look of the 3D trees and people. The data says what a thing is; the paper
 * builder cuts it from card, this one makes it solid:
 *
 *   pole    a round bar (a tube of the pole's width)
 *   flat    a plank or a plate: the outline with a thickness, its top where the card lay
 *   panel   a drawing made solid: each filled shape a thin slab, the details printed on it a little proud of both
 *           faces, each stroked line a bent rod (an iron scroll), each arc a curved rod; { plain } a slab
 *   quad    a thin plate through its corners
 *   tube    a smooth tube through its rings (oval sections, rounded shading)
 *   wheel   a tyre, a rim, spokes and a hub, turning about x (the drawing is the paper wheel's; ignored here)
 *   group   as in the paper builder
 *
 * What each colour is made of comes from the spec's `surfaces` ({ colour: kind }, kinds in real/materials.js) or a
 * part's own `surface`; otherwise it is painted metal (a bar) or matte (anything else). `real: { thickness }` sets
 * the plank thickness (metres in the model's units).
 *
 *   const build = createRealBuilder();
 *   build(spec)  -> a THREE.Group, the same named parts in its userData as the paper builder gives
 */
import * as THREE from 'three';
import { surface, part as mesh, rod } from './materials.js';
import { mergeByMaterial } from '../merge.js';

const UP = new THREE.Vector3(0, 1, 0);

export function createRealBuilder() {
  const templates = new Map();
  return function build(spec) {
    if (!(spec.profile?.merge ?? true)) return makeModel(spec);
    if (!templates.has(spec)) templates.set(spec, makeModel(spec));
    return templates.get(spec).clone();
  };
}

function makeModel(spec) {
  const kinds = spec.surfaces ?? {};
  const thick = spec.real?.thickness ?? 0.03;
  const colourOf = (c) => (typeof c === 'object' ? c.c : c);
  const kindOf = (c, fallback, own) => own ?? (typeof c === 'object' && c.paint === 'planks' ? 'wood' : kinds[colourOf(c)] ?? fallback);
  const mat = (c, fallback = 'matte', own = null) => surface(colourOf(c), kindOf(c, fallback, own));
  const info = {};

  function add(parent, p) {
    const o = make(parent, p);
    if (p.name) info[p.name] = o;
    return o;
  }

  function make(parent, p) {
    if (p.pole) {
      const g = new THREE.Group();
      const [a, b] = p.pole;
      const A = new THREE.Vector3(...a);
      const dir = new THREE.Vector3(...b).sub(A);
      const L = dir.length();
      g.position.copy(A);
      g.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
      const r = (p.w / 2) * (spec.real?.poleWiden ?? 0.8);
      mesh(new THREE.CylinderGeometry(r, r, L, 10), mat(p.c, 'paint', p.surface), g, { at: [0, L / 2, 0] });
      parent.add(g);
      return g;
    }
    if (p.flat) {
      const holder = new THREE.Group();
      holder.position.set(...(p.at ?? [0, 0, 0]));
      holder.rotation.y = p.ry ?? 0;
      const d = p.thick ?? thick;
      const geo = new THREE.ExtrudeGeometry(shapeOf(p.flat), { depth: d, bevelEnabled: true, bevelThickness: d * 0.2, bevelSize: Math.min(d * 0.2, 0.006), bevelSegments: 1 });
      geo.translate(0, 0, -d);
      const m = mesh(uvAlongX(geo), mat(p.c, 'matte', p.surface), holder);
      m.rotation.x = -Math.PI / 2 + (p.tilt ?? 0);
      parent.add(holder);
      return holder;
    }
    if (p.panel) {
      const g = solidArt(p.panel, p.surface);
      g.position.set(...(p.at ?? [0, 0, 0]));
      g.rotation.y = p.ry ?? 0;
      if (p.sx) g.scale.x *= p.sx;
      parent.add(g);
      return g;
    }
    if (p.quad) {
      const V = p.quad.map((c) => new THREE.Vector3(...c));
      const u = V[1].clone().sub(V[0]).normalize();
      const n = u.clone().cross(V[V.length - 1].clone().sub(V[0])).normalize();
      const v = n.clone().cross(u);
      const pts = V.map((q) => { const dq = q.clone().sub(V[0]); return [dq.dot(u), dq.dot(v)]; });
      const d = p.thick ?? thick * 0.5;
      const geo = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: d, bevelEnabled: false });
      geo.translate(0, 0, -d / 2);
      const m = mesh(geo, mat(p.c, 'paint', p.surface), parent);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, n));
      m.position.copy(V[0]);
      return m;
    }
    if (p.tube) return mesh(loft(p.tube, p.cap), mat(p.c, 'paint', p.surface), parent);
    if (p.wheel) {
      const r = p.wheel;
      const at = new THREE.Group();
      at.position.set(...p.at);
      const spin = new THREE.Group();
      const face = new THREE.Group();
      face.rotation.y = Math.PI / 2; // the wheel's plane is y-z: it turns about x
      wheel(face, r, spec.wheel ?? {});
      spin.add(face);
      at.add(spin);
      parent.add(at);
      at.userData = { spin, r };
      (info[p.list ?? 'wheels'] ??= []).push(at);
      return at;
    }
    if (p.group) {
      const g = new THREE.Group();
      if (p.at) g.position.set(...p.at);
      if (p.rotate) g.rotation.set(...p.rotate);
      if (p.scale) g.scale.setScalar(p.scale);
      for (const q of p.group) add(g, q);
      parent.add(g);
      return g;
    }
    throw new Error(`real model: unknown part ${JSON.stringify(Object.keys(p))}`);
  }

  /**
   * A drawing ({ w, h, ops } in the panel's plane, y up from its bottom edge, facing +z) made solid. The first fills
   * are the body, a slab; later ones marked 'print' are details on it, a little proud of both faces; strokes are rods.
   */
  function solidArt(art, own) {
    const g = new THREE.Group();
    const d = art.depth ?? Math.max(0.012, Math.min(art.w ?? 0.2, art.h ?? 0.2) * 0.08);
    if (art.plain) {
      const geo = new THREE.ExtrudeGeometry(shapeOf(art.plain), { depth: d, bevelEnabled: false });
      geo.translate(0, 0, -d / 2);
      mesh(geo, mat(art.c, 'matte', own), g);
      return g;
    }
    let fill = null;
    let fillPrint = false;
    let stroke = null;
    let width = 0.01;
    let layer = 0;
    const slab = (shape) => {
      const proud = fillPrint ? d + 0.004 + layer * 0.0015 : d;
      const geo = new THREE.ExtrudeGeometry(shape, { depth: proud, bevelEnabled: false, curveSegments: 10 });
      geo.translate(0, 0, -proud / 2);
      mesh(geo, mat(fill, 'matte', own), g);
      if (fillPrint) layer++;
    };
    for (const [kind, ...a] of art.ops) {
      if (kind === 'fill') { fill = a[0]; fillPrint = a[1] === 'print'; } else if (kind === 'stroke') { stroke = a[0]; width = a[1]; } else if (kind === 'rect') slab(roundRect(a[0], a[1], a[2], a[3], a[4] ?? 0));
      else if (kind === 'ell') { const s = new THREE.Shape(); s.absellipse(a[0], a[1], a[2], a[3], 0, Math.PI * 2); slab(s); } else if (kind === 'poly') slab(shapeOf(a[0]));
      else if (kind === 'line') {
        const pts = a[0].map(([x, y]) => new THREE.Vector3(x, y, 0));
        if (a[1]) pts.push(pts[0].clone());
        const r = width / 2;
        const m = mat(stroke, 'paint', own);
        if (pts.length === 2) rod(pts[0].toArray(), pts[1].toArray(), r, m, g, 8);
        else mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.min(160, pts.length * 3), r, 8, false), m, g);
      } else if (kind === 'arc') {
        const [cx, cy, R, a0, a1] = a;
        const geo = new THREE.TorusGeometry(R, width / 2, 8, 48, a1 - a0);
        geo.rotateZ(a0);
        geo.translate(cx, cy, 0);
        mesh(geo, mat(stroke, 'paint', own), g);
      } else throw new Error(`real model: unknown drawing op "${kind}"`);
    }
    return g;
  }

  const root = new THREE.Group();
  for (const p of spec.parts) add(root, p);
  if (!(spec.profile?.merge ?? true)) { root.userData = { ...spec.info, ...info }; return root; }
  const t = mergeByMaterial(root);
  t.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; });
  t.userData = { ...spec.info };
  return t;
}

/** A bicycle wheel in the y-z plane: a tyre, a steel rim, spokes crossing to a hub. */
function wheel(parent, r, { tyre = '#26231f', rim = '#c9cdd0', spokes = 32 } = {}) {
  const t = r * 0.075; // the tyre's section radius
  mesh(new THREE.TorusGeometry(r - t, t, 10, 40), surface(tyre, 'rubber'), parent, { rot: [0, Math.PI / 2, 0] });
  mesh(new THREE.TorusGeometry(r - t * 2.1, t * 0.45, 6, 40), surface(rim, 'chrome'), parent, { rot: [0, Math.PI / 2, 0] });
  const hub = r * 0.07;
  mesh(new THREE.CylinderGeometry(hub, hub, r * 0.22, 12), surface(rim, 'chrome'), parent, { rot: [0, 0, Math.PI / 2] });
  const steel = surface(rim, 'steel');
  for (let k = 0; k < spokes; k++) { // laced: each spoke leaves the hub at a tangent, alternating sides
    const a = (k / spokes) * Math.PI * 2;
    const side = k % 2 ? 1 : -1;
    const from = [side * r * 0.09, Math.sin(a + side * 0.4) * hub, Math.cos(a + side * 0.4) * hub];
    const to = [0, Math.sin(a) * (r - t * 2.3), Math.cos(a) * (r - t * 2.3)];
    rod(from, to, r * 0.006, steel, parent, 4);
  }
}

/** A smooth tube along z through rings [[z, halfW, halfH, y?], ...]: oval sections, a cap at the end if asked. */
function loft(rings, cap) {
  const N = 16;
  const pos = [];
  const idx = [];
  rings.forEach(([z, w, h, y = 0]) => {
    for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2; pos.push(Math.cos(a) * w, y + Math.sin(a) * h, z); }
  });
  for (let r = 0; r < rings.length - 1; r++) {
    for (let k = 0; k < N; k++) {
      const [a, b] = [r * N + k, r * N + ((k + 1) % N)];
      const [c, e] = [a + N, b + N];
      idx.push(a, c, b, b, c, e);
    }
  }
  if (cap) {
    const last = (rings.length - 1) * N;
    const [z, , , y = 0] = rings[rings.length - 1];
    const centre = pos.length / 3;
    pos.push(0, y, z);
    for (let k = 0; k < N; k++) idx.push(last + k, last + ((k + 1) % N), centre);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pos.length / 3) * 2).fill(0), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const shapeOf = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

function roundRect(x, y, w, h, r) {
  const s = new THREE.Shape();
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Extrude's uvs run in metres of the outline: scale them so the wood grain runs along the plank at a sensible size. */
function uvAlongX(geo) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.2, uv.getY(i) * 1.2);
  return geo;
}
