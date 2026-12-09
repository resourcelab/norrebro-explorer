/**
 * The papercraft builder for our 3D models: it turns an asset's data (src/assets/: parts, sizes, colours, the named
 * parts that move) into paper, in the papercraft look. The data says what a thing is; this file says how paper makes
 * it, so another style can build the same data its own way.
 *
 *   const build = createModelBuilder(H);
 *   build(spec)  -> a THREE.Group (a copy of a template made once per spec; named parts in its userData)
 *
 * A spec (src/assets/README.md has the full format):
 *   { profile: { res, edge, thickness, K, hi, lo, poleWiden, poleShade, poleLength, thinPoles, merge },
 *     info: { ... }  copied into the model's userData (a bike's saddle, its wheelbase...),
 *     parts: [part, ...] }
 * Parts, every position in the model's own units ([x, y, z], y up, front to +z):
 *   { pole: [a, b], w, c }               a bar or tube: two strips slotted through each other (reads from every side)
 *   { flat: pts, c, at, ry, tilt }       a card laid flat (a seat, a deck): pts in x and -z
 *   { panel: art, at, ry, sx }           a card standing up, facing +z: art is a drawing ({ w, h, ops }) or
 *                                        { plain: pts, c } (a plain painted outline)
 *   { quad: corners, c }                 a flat card through 3 or 4 points in space (a fuselage's face, a fin)
 *   { tube: rings, c, cap, shade }       a tube along z from rings [[z, halfW, halfH, y?], ...]
 *   { wheel: r, art, at, list }          a disc turning about x (userData[list] gets { spin, r })
 *   { group: [parts], at, rotate, scale, name }   parts moved together; a name puts the group in userData[name]
 * c is a colour, or { c, paint: 'planks' } for painted planks with their grain showing.
 */
import * as THREE from 'three';
import * as P2 from '../../../engine/print.js';
import { makeCard } from '../../../engine/cards.js';
import { mergeByMaterial } from './merge.js';

const UP = new THREE.Vector3(0, 1, 0);
const DEFAULT = { res: 0.6, edge: 0.012, thickness: 0.02, K: 1, hi: 0.18, lo: -0.04, poleWiden: 1, poleShade: -0.08, poleLength: 4, thinPoles: false, merge: true };
const rect = (w, h, y0 = 0) => [[-w / 2, y0], [w / 2, y0], [w / 2, y0 + h], [-w / 2, y0 + h]];

/** Run a drawing's ops ({ w, h, ops }: src/assets/README.md) on a canvas, at k times its size. */
function runOps(g, ink, ops, k = 1) {
  g.save();
  if (k !== 1) g.scale(k, k);
  for (const op of ops) {
    const [kind, ...a] = op;
    if (kind === 'fill') g.fillStyle = ink(a[0], a[1]);
    else if (kind === 'stroke') { g.strokeStyle = ink(a[0], a[2]); g.lineWidth = a[1]; g.lineCap = a[3] ?? 'butt'; }
    else if (kind === 'rect') P2.draw2.rect(g, a[0], a[1], a[2], a[3], a[4] ?? 0);
    else if (kind === 'ell') P2.draw2.ell(g, a[0], a[1], a[2], a[3]);
    else if (kind === 'poly') P2.draw2.poly(g, a[0]);
    else if (kind === 'line') { g.beginPath(); a[0].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (a[1]) g.closePath(); g.stroke(); }
    else if (kind === 'arc') { g.beginPath(); g.arc(a[0], a[1], a[2], a[3], a[4]); g.stroke(); }
    else throw new Error(`model: unknown drawing op "${kind}"`);
  }
  g.restore();
}

export function createModelBuilder(H) {
  const templates = new Map(); // spec -> its template
  return function build(spec) {
    if (!(spec.profile?.merge ?? DEFAULT.merge)) return makeTemplate(H, spec); // moving parts: each its own (a bike)
    if (!templates.has(spec)) templates.set(spec, makeTemplate(H, spec));
    return templates.get(spec).clone();
  };
}

function makeTemplate(H, spec) {
  const pf = { ...DEFAULT, ...spec.profile };
  const { K } = pf;
  const prints = H.__modelPrints ?? (H.__modelPrints = new Map()); // shared by every model: a pole strip prints once
  const plain = (col) => (P) => {
    P.gradient(P2.shade(col, pf.hi), P2.shade(col, pf.lo), 0.5);
    P.felt();
    P.innerShade(P2.shade(col, -0.5), { alpha: 0.25, blurPx: 6 });
  };
  const planks = (col) => (P) => {
    plain(col)(P);
    P.draw((g) => { // a few long grain lines across the card
      g.strokeStyle = 'rgba(15,30,20,0.22)';
      g.lineWidth = 0.006 * K;
      for (const f of [-0.3, 0.05, 0.32]) { const y = f * P.box.h; g.beginPath(); g.moveTo(P.box.x0, y); g.bezierCurveTo(-0.4 * K, y + 0.008 * K, 0.3 * K, y - 0.007 * K, P.box.x1, y); g.stroke(); }
    });
  };
  const paintOf = (c) => (typeof c === 'object' ? (c.paint === 'planks' ? planks(c.c) : plain(c.c)) : plain(c));
  const colourKey = (c) => (typeof c === 'object' ? `${c.c}|${c.paint}` : c);
  const up = (pts) => (K === 1 ? pts : pts.map(([a, b]) => [a * K, b * K]));

  /** A card: cut and printed K times bigger and shrunk back (so a print's cut edge suits a small card). */
  function card(pts, paint, key, { printPts = pts, thin = false } = {}) {
    const k = `${K}|${pf.res}|${pf.hi}|${pf.lo}|${key}`;
    if (!prints.has(k)) prints.set(k, H.printed(up(printPts), paint, { res: pf.res }));
    const m = makeCard(up(pts), { materials: prints.get(k), paper: H.paper, thickness: (thin ? pf.thickness / 4 : pf.thickness) * K, edgeWidth: (thin ? pf.edge / 5 : pf.edge) * K, folds: [], back: 'mirror' });
    if (K !== 1) m.scale.setScalar(1 / K);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  const colourCard = (pts, c, key, opts) => card(pts, paintOf(c), `${key}|${colourKey(c)}`, opts);
  const drawn = (art) => {
    if (art.plain) return colourCard(art.plain, art.c, `plain|${art.plain.map((p) => p.join(',')).join(';')}`);
    const [pts, paint] = P2.drawnPiece((g, ink) => runOps(g, ink, art.ops, K), { w: art.w * K, h: art.h * K, name: art.name ?? 'art' });
    const k = `${K}|${pf.res}|art|${art.name}|${art.w}x${art.h}`;
    if (!prints.has(k)) prints.set(k, H.printed(pts, paint, { res: pf.res }));
    const m = makeCard(pts, { materials: prints.get(k), paper: H.paper, thickness: pf.thickness * K, edgeWidth: pf.edge * K, folds: [], back: 'mirror' });
    if (K !== 1) m.scale.setScalar(1 / K);
    m.castShadow = true;
    return m;
  };

  const info = {};
  /** Make a part in parent; a named one goes in the model's userData under its name. */
  function add(parent, part) {
    const o = make(parent, part);
    if (part.name) info[part.name] = o;
    return o;
  }
  function make(parent, part) {
    if (part.pole) {
      const [a, b] = part.pole;
      const w = part.w * pf.poleWiden;
      const A = new THREE.Vector3(...a);
      const dir = new THREE.Vector3(...b).sub(A);
      const L = dir.length();
      const g = new THREE.Group();
      g.position.copy(A);
      g.quaternion.setFromUnitVectors(UP, dir.normalize());
      // a plain colour: one long strip printed per width and colour, every pole cut from it (no print per length)
      const long = Math.max(pf.poleLength, Math.ceil(L));
      const opts = { printPts: rect(w, long), thin: pf.thinPoles };
      const key = `pole|${w.toFixed(3)}|${long}`;
      const s1 = colourCard(rect(w, L), part.c, key, opts);
      const s2 = colourCard(rect(w, L), P2.shade(typeof part.c === 'object' ? part.c.c : part.c, pf.poleShade), key, opts);
      s2.rotation.y = Math.PI / 2;
      g.add(s1, s2);
      parent.add(g);
      return g;
    }
    if (part.flat) {
      const [x = 0, y = 0, z = 0] = part.at ?? [];
      const holder = new THREE.Group();
      holder.position.set(x, y, z);
      holder.rotation.y = part.ry ?? 0;
      const m = colourCard(part.flat, part.c, part.key ?? `flat|${part.flat.map((p) => p.map((v) => v.toFixed(3)).join(',')).join(';')}`);
      m.rotation.x = -Math.PI / 2 + (part.tilt ?? 0);
      holder.add(m);
      parent.add(holder);
      return holder;
    }
    if (part.panel) {
      const m = drawn(part.panel);
      const [x = 0, y = 0, z = 0] = part.at ?? [];
      m.position.set(x, y, z);
      m.rotation.y = part.ry ?? 0;
      if (part.sx) m.scale.x *= part.sx;
      parent.add(m);
      return m;
    }
    if (part.quad) {
      const V = part.quad.map((c) => new THREE.Vector3(...c));
      const u = V[1].clone().sub(V[0]).normalize();
      const n = u.clone().cross(V[V.length - 1].clone().sub(V[0])).normalize();
      const v = n.clone().cross(u);
      const pts = V.map((q) => { const d = q.clone().sub(V[0]); return [d.dot(u), d.dot(v)]; });
      // every face of one colour is cut from one print, big enough for any face
      const m = colourCard(pts, part.c, 'face', { printPts: rect(7, 7, -3.5) });
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, v, n));
      m.position.copy(V[0]);
      parent.add(m);
      return m;
    }
    if (part.tube) {
      const g = new THREE.Group();
      const ring = ([z, w, h, y = 0]) => Array.from({ length: 8 }, (_, k) => { const a = ((k + 0.5) / 8) * 2 * Math.PI; return [Math.cos(a) * w, y + Math.sin(a) * h, z]; });
      const rings = part.tube;
      const base = typeof part.c === 'object' ? part.c.c : part.c;
      for (let r = 0; r < rings.length - 1; r++) {
        const [A, B] = [ring(rings[r]), ring(rings[r + 1])];
        for (let k = 0; k < 8; k++) {
          const k1 = (k + 1) % 8;
          const lower = (A[k][1] + A[k1][1]) / 2 < (rings[r][3] ?? 0); // the underside a shade darker
          add(g, { quad: [A[k], A[k1], B[k1], B[k]], c: lower ? P2.shade(base, part.shade ?? -0.1) : base });
        }
      }
      if (part.cap) { const F = ring(rings[rings.length - 1]); add(g, { quad: [F[0], F[2], F[4], F[6]], c: P2.shade(base, -0.2) }); }
      parent.add(g);
      return g;
    }
    if (part.wheel) {
      const r = part.wheel;
      const at = new THREE.Group();
      at.position.set(...part.at);
      const spin = new THREE.Group();
      const disc = drawn(part.art);
      disc.position.y = -r * 1.025; // the card's origin is its bottom edge: centre it on the axle
      const face = new THREE.Group();
      face.rotation.y = Math.PI / 2;
      face.add(disc);
      spin.add(face);
      at.add(spin);
      parent.add(at);
      at.userData = { spin, r };
      (info[part.list ?? 'wheels'] ??= []).push(at);
      return at;
    }
    if (part.group) {
      const g = new THREE.Group();
      if (part.at) g.position.set(...part.at);
      if (part.rotate) g.rotation.set(...part.rotate);
      if (part.scale) g.scale.setScalar(part.scale);
      for (const p of part.group) add(g, p);
      parent.add(g);
      return g;
    }
    throw new Error(`model: unknown part ${JSON.stringify(Object.keys(part))}`);
  }

  const root = new THREE.Group();
  for (const p of spec.parts) add(root, p);
  if (!pf.merge) { root.userData = { ...spec.info, ...info }; return root; }
  const t = mergeByMaterial(root);
  t.traverse((o) => { if (o.geometry) o.geometry.userData.shared = true; }); // copies share it: never dispose it
  t.userData = { ...spec.info };
  return t;
}
