/**
 * All the trees at once, as real 3D trees drawn as instances: each species is grown in a few variants
 * (pieces/tree3d.js, from src/assets/tree-forms.js), at three levels of detail, and every tree of a variant is an
 * instance of it, placed where it stands, turned by its seed, as tall as its species and age make it (core/trees.js).
 * Near the walker the full tree; further off a lighter one; in the distance a trunk, its limbs and a few big clumps.
 * They sway in the wind, each on its own rhythm (the shader reads its place). A tree between the camera and the walker
 * drops its leaves from view while he is behind it (cutAway), so he is always seen through the branches.
 *
 * Templates are grown when first needed, a few per frame (the distant ones first, so the street fills quickly).
 */
import * as THREE from 'three';
import { treeTemplate } from '../pieces/tree3d.js';
import { SPECIES } from '../../../core/trees.js';
import { SCALE } from '../../../config.js';
import { SEASON } from '../settings.js';

const UPDATE = 0.3; // seconds between choosing which trees stand, and how near
const REACH = { close: 28, street: 34, neighbourhood: 48, map: 80 }; // units: further than this, no tree is drawn
const NEAR = { close: 8, street: 7, neighbourhood: 5, map: 0 }; // units: the full tree within this
const FAR = { close: 20, street: 18, neighbourhood: 16, map: 10 }; // the lighter one within this, distant beyond
const VARIANTS = 3; // trees grown per species
const BUILD_MS = 14; // ms a frame may spend growing templates
const ORDER = ['distant', 'far', 'near'];

export function createTreeLayer(H, game) {
  const all = game.things.filter((t) => t.kind === 'tree');
  const variantOf = (t) => t.seed % VARIANTS;
  const countOf = new Map();
  for (const t of all) {
    const k = `${t.species}|${variantOf(t)}`;
    countOf.set(k, (countOf.get(k) ?? 0) + 1);
  }
  const heightOf = (t) => (SPECIES[t.species] ?? SPECIES.linden).height * SCALE * t.size;

  // a layer per species, variant and detail: an instanced mesh for the bark and one for the leaves
  const layers = new Map();
  const waiting = [];
  const queued = new Set();
  function layerFor(species, v, detail) {
    const key = `${species}|${v}|${detail}`;
    const L = layers.get(key);
    if (L) return L;
    if (!queued.has(key)) { queued.add(key); waiting.push(key); }
    return null;
  }
  function grow(key) {
    const [species, v, detail] = key.split('|');
    const tpl = treeTemplate({ species, seed: 101 + Number(v) * 37, season: SEASON, detail });
    const cap = (countOf.get(`${species}|${v}`) ?? 1) + 4;
    const meshes = [];
    for (const [name, part] of [['bark', tpl.bark], ['leaves', tpl.leaves]]) {
      if (!part) continue;
      const m = new THREE.InstancedMesh(part.geometry, part.material, cap);
      m.customDepthMaterial = part.depth;
      m.count = 0;
      m.castShadow = detail !== 'distant'; // the distant ones' shadows are lost in the haze anyway
      m.receiveShadow = detail === 'near';
      m.frustumCulled = false;
      m.onBeforeRender = tpl.tick;
      m.userData.part = name;
      m.userData.detail = detail;
      H.scene.add(m);
      meshes.push(m);
    }
    layers.set(key, { meshes, n: 0, cap });
  }
  function growSome() {
    if (!waiting.length) return;
    waiting.sort((a, b) => ORDER.indexOf(a.split('|')[2]) - ORDER.indexOf(b.split('|')[2]));
    const start = performance.now();
    while (waiting.length && performance.now() - start < BUILD_MS) grow(waiting.shift());
  }

  let standing = []; // [{ t, detail }]
  const hidden = new Set(); // the trees in the way now (cutaway.js): their leaves are not drawn
  function choose() {
    const hero = game.state.hero;
    const zoom = game.state.zoom;
    const reach = REACH[zoom] ?? REACH.street;
    standing = [];
    for (const t of all) {
      if (Math.abs(t.x - hero.x) > reach || Math.abs(t.z - hero.z) > reach) continue;
      const d = Math.hypot(t.x - hero.x, t.z - hero.z);
      if (d > reach) continue;
      const want = d < (NEAR[zoom] ?? 0) ? 'near' : d < (FAR[zoom] ?? 0) ? 'far' : 'distant';
      // until the detail it wants is grown, a lighter one stands in
      let detail = null;
      for (const k of ORDER.slice(0, ORDER.indexOf(want) + 1).reverse()) { // the wanted one first, then lighter
        if (layerFor(t.species, variantOf(t), k) && !detail) detail = k;
      }
      if (detail) standing.push({ t, detail });
    }
  }

  const M = new THREE.Matrix4();
  const Q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const GONE = new THREE.Matrix4().makeScale(0, 0, 0); // a crown not drawn
  function write() {
    for (const L of layers.values()) L.n = 0;
    for (const { t, detail } of standing) {
      const L = layers.get(`${t.species}|${variantOf(t)}|${detail}`);
      if (!L || L.n >= L.cap) continue;
      const h = heightOf(t);
      const spread = 0.92 + ((t.seed >> 3) % 17) / 100; // a little wider or narrower than its sisters
      P.set(t.x, 0.01, t.z);
      Q.setFromAxisAngle(UP, ((t.seed >> 5) % 628) / 100);
      S.set(h * spread, h, h * spread);
      M.compose(P, Q, S);
      for (const m of L.meshes) {
        m.setMatrixAt(L.n, m.userData.part === 'leaves' && hidden.has(t.id) ? GONE : M);
      }
      L.n++;
    }
    for (const L of layers.values()) {
      for (const m of L.meshes) {
        m.count = L.n;
        m.visible = L.n > 0;
        if (L.n) m.instanceMatrix.needsUpdate = true;
      }
    }
  }

  let since = UPDATE;
  H.onStep(() => {
    growSome();
    since += 1 / 60;
    if (since >= UPDATE) { since = 0; choose(); write(); }
  });
  game.onZoom(() => { since = UPDATE; });
  return {
    /** The trees between the camera and the walker (cutaway.js): their leaves go while he is behind them. */
    cutAway(ids) {
      const before = [...hidden].join();
      hidden.clear();
      for (const id of ids) hidden.add(id);
      if ([...hidden].join() !== before) write();
    },
    /** What stands now, by detail (for the console: __style.trees()). */
    stats() {
      const by = { near: 0, far: 0, distant: 0 };
      for (const s of standing) by[s.detail]++;
      return { ...by, templates: layers.size, waiting: waiting.length };
    },
  };
}
