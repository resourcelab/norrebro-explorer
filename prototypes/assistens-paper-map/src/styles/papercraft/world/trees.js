/**
 * All the trees at once, as real 3D trees drawn as instances: each species is grown in a few variants
 * (pieces/tree3d.js, from src/assets/tree-forms.js), at three levels of detail, and every tree of a variant is an
 * instance of it, placed where it stands, turned by its seed, as tall as its species and age make it (core/trees.js).
 * Near the walker the full tree; further off a lighter one; in the distance a trunk, its limbs and a few big clumps.
 * They sway in the wind, each on its own rhythm (the shader reads its place).
 *
 * Nothing pops. Every change is a short fade by a fine dither (each instance carries how far in it is):
 *   - a tree coming into reach fades in, one leaving fades out;
 *   - a tree changing detail crossfades, the two versions sharing out the pixels between them, and it changes only
 *     once it is well past the distance where it would (so walking along that distance it does not flicker);
 *   - a tree between the camera and the walker fades its crown out while he is behind it, and back after (cutAway).
 * Templates are grown when first needed, a few milliseconds a frame, the lightest first; until the detail a tree wants
 * is grown a lighter one stands in, and it crossfades when it comes.
 */
import * as THREE from 'three';
import { treeTemplate } from '../pieces/tree3d.js';
import { SPECIES } from '../../../core/trees.js';
import { SCALE } from '../../../config.js';
import { SEASON } from '../settings.js';

const UPDATE = 0.25; // seconds between choosing which trees stand, and in what detail
const REACH = { close: 28, street: 34, neighbourhood: 48, map: 80 }; // units: further than this, no tree is drawn
const NEAR = { close: 8, street: 7, neighbourhood: 5, map: 0 }; // units: the full tree within this
const FAR = { close: 20, street: 18, neighbourhood: 16, map: 10 }; // the lighter one within this, distant beyond
const HYSTERESIS = 1.2; // a tree goes back to a lighter detail only this much further out than it came in
const FADE = 0.35; // seconds a fade takes
const VARIANTS = 3; // trees grown per species
const BUILD_MS = 6; // ms a frame may spend growing templates
const ORDER = ['distant', 'far', 'near'];

export function createTreeLayer(H, game) {
  // the trees of the loaded tiles: more arrive and leave as the tiles stream (add, remove below)
  const all = new Map();
  const variantOf = (t) => t.seed % VARIANTS;
  const countOf = new Map();
  function addTrees(things) {
    for (const t of things) {
      if (t.kind !== 'tree' || all.has(t.id)) continue;
      all.set(t.id, t);
      const k = `${t.species}|${variantOf(t)}`;
      countOf.set(k, (countOf.get(k) ?? 0) + 1);
    }
  }
  addTrees(game.things);

  // a layer per species, variant and detail: an instanced mesh for the bark and one for the leaves, each instance
  // with its matrix and its fade (aFade: how far in, and whether it is the one going out)
  const layers = new Map();
  const full = new Set(); // layers that ran out of room: grown again, bigger
  const waiting = [];
  const queued = new Set();
  const keyOf = (t, detail) => `${t.species}|${variantOf(t)}|${detail}`;
  function ready(t, detail) {
    const key = keyOf(t, detail);
    if (layers.has(key)) return true;
    if (!queued.has(key)) { queued.add(key); waiting.push(key); }
    return false;
  }
  function grow(key) {
    const [species, v, detail] = key.split('|');
    const tpl = treeTemplate({ species, seed: 101 + Number(v) * 37, season: SEASON, detail, fade: true });
    // room for every tree of its kind loaded now, in this detail and fading out of it (more arriving: grown again, bigger)
    const old = layers.get(key);
    const cap = Math.max(2 * (countOf.get(`${species}|${v}`) ?? 1) + 4, old ? old.cap * 2 : 0);
    if (old) for (const m of old.meshes) { H.scene.remove(m); m.dispose(); }
    const meshes = [];
    for (const [name, part] of [['bark', tpl.bark], ['leaves', tpl.leaves]]) {
      if (!part) continue;
      const geometry = part.geometry;
      const fade = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
      fade.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aFade', fade);
      const m = new THREE.InstancedMesh(geometry, part.material, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.customDepthMaterial = part.depth;
      m.count = 0;
      m.visible = false;
      m.castShadow = detail !== 'distant'; // the distant ones' shadows are lost in the haze anyway
      m.receiveShadow = detail === 'near';
      m.frustumCulled = false;
      m.onBeforeRender = tpl.tick;
      m.userData = { part: name, detail, fade };
      m.matrixAutoUpdate = false; // the instances are placed; the mesh itself never moves
      H.scene.add(m);
      meshes.push(m);
    }
    layers.set(key, { meshes, n: 0, cap });
    full.delete(key);
    dirty = true;
  }
  function growSome() {
    if (!waiting.length) return false;
    waiting.sort((a, b) => ORDER.indexOf(a.split('|')[2]) - ORDER.indexOf(b.split('|')[2]));
    const start = performance.now();
    do grow(waiting.shift()); while (waiting.length && performance.now() - start < BUILD_MS);
    return true;
  }

  // each tree's state: what detail it shows and how far in (a), what it is fading out of (from), whether it stands
  // (in reach: shown 0..1), and its crown (1, or fading to 0 while it is in the way)
  const state = new Map();
  const P = new THREE.Vector3();
  const Q = new THREE.Quaternion();
  const S = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  function stateOf(t) {
    let s = state.get(t.id);
    if (!s) {
      const h = (SPECIES[t.species] ?? SPECIES.linden).height * SCALE * t.size;
      const spread = 0.92 + ((t.seed >> 3) % 17) / 100; // a little wider or narrower than its sisters
      P.set(t.x, 0.01, t.z);
      Q.setFromAxisAngle(UP, ((t.seed >> 5) % 628) / 100);
      S.set(h * spread, h, h * spread);
      s = { t, matrix: new THREE.Matrix4().compose(P, Q, S), detail: null, from: null, a: 1, shown: 0, stands: false, crown: 1 };
      state.set(t.id, s);
    }
    return s;
  }

  let dirty = true;
  const live = new Set(); // the states that stand or are still fading out
  const hidden = new Set(); // the trees in the way now (cutaway.js)
  function choose() {
    const hero = game.state.hero;
    const zoom = game.state.zoom;
    const reach = REACH[zoom] ?? REACH.street;
    const near = NEAR[zoom] ?? 0;
    const far = FAR[zoom] ?? 0;
    for (const s of live) s.stands = false;
    for (const t of all.values()) {
      if (Math.abs(t.x - hero.x) > reach || Math.abs(t.z - hero.z) > reach) continue;
      const d = Math.hypot(t.x - hero.x, t.z - hero.z);
      if (d > reach) continue;
      const s = stateOf(t);
      // the detail it wants, kept a little longer on the way out (no flicker at the line)
      const was = ORDER.indexOf(s.detail ?? 'distant');
      let want = d < near ? 'near' : d < far ? 'far' : 'distant';
      if (ORDER.indexOf(want) < was) {
        const keep = ORDER[was] === 'near' ? d < near * HYSTERESIS : ORDER[was] === 'far' ? d < far * HYSTERESIS : false;
        if (keep) want = ORDER[was];
      }
      // until the detail it wants is grown, the best one that is stands in
      let show = null;
      for (const k of ORDER.slice(0, ORDER.indexOf(want) + 1).reverse()) if (ready(t, k) && !show) show = k;
      if (!show) continue;
      s.stands = true;
      live.add(s);
      if (s.detail === null) { s.detail = show; s.a = 1; s.shown = 0; } // a new tree: fades in as a whole
      else if (show !== s.detail && s.a >= 1) { s.from = s.detail; s.detail = show; s.a = 0; } // crossfade
    }
  }

  function advance(dt) {
    const k = dt / FADE;
    for (const s of live) {
      const shown = Math.max(0, Math.min(1, s.shown + (s.stands ? k : -k)));
      const a = Math.min(1, s.a + k);
      const crown = Math.max(0, Math.min(1, s.crown + (hidden.has(s.t.id) ? -k : k)));
      if (shown !== s.shown || a !== s.a || crown !== s.crown) dirty = true;
      s.shown = shown;
      s.a = a;
      s.crown = crown;
      if (s.a >= 1) s.from = null;
      if (!s.stands && s.shown <= 0) { live.delete(s); s.detail = null; s.from = null; dirty = true; if (!all.has(s.t.id)) state.delete(s.t.id); }
    }
  }
  function put(L, s, fade, out, key) {
    if (L.n >= L.cap) { if (!full.has(key)) { full.add(key); waiting.push(key); } return; }
    for (const m of L.meshes) {
      m.setMatrixAt(L.n, s.matrix);
      const f = m.userData.part === 'leaves' ? fade * s.crown : fade;
      m.userData.fade.setXY(L.n, f, out ? 1 : 0);
    }
    L.n++;
  }
  function write() {
    for (const L of layers.values()) L.n = 0;
    for (const s of live) {
      if (s.shown <= 0) continue;
      const key = keyOf(s.t, s.detail);
      const L = layers.get(key);
      if (L) put(L, s, s.shown * s.a, false, key);
      if (s.from && s.a < 1) { // the version it is leaving keeps the pixels the new one has not taken yet
        const fromKey = keyOf(s.t, s.from);
        const F = layers.get(fromKey);
        if (F) put(F, s, s.shown * (1 - s.a), true, fromKey);
      }
    }
    for (const L of layers.values()) {
      for (const m of L.meshes) {
        m.count = L.n;
        m.visible = L.n > 0;
        if (L.n) { m.instanceMatrix.needsUpdate = true; m.userData.fade.needsUpdate = true; }
      }
    }
    dirty = false;
  }

  let since = UPDATE;
  H.onStep((time, dt) => { // the engine's fixed step: the fades run on its clock (so a capture sees them done)
    if (growSome()) since = Math.max(since, UPDATE * 0.8); // newly grown templates: let the trees waiting on them in
    since += dt;
    if (since >= UPDATE) { since = 0; choose(); dirty = true; }
    advance(dt);
    if (dirty) write();
  });
  game.onZoom(() => { since = UPDATE; });
  return {
    /** The trees between the camera and the walker (cutaway.js): their crowns fade out while he is behind them. */
    cutAway(ids) {
      hidden.clear();
      for (const id of ids) hidden.add(id);
    },
    /** Tiles loaded or dropped (index.js add/remove): their trees come and go. A tree still fading out finishes. */
    add: addTrees,
    remove(ids) {
      for (const id of ids) {
        const t = all.get(id);
        if (!t) continue;
        all.delete(id);
        const k = `${t.species}|${variantOf(t)}`;
        countOf.set(k, countOf.get(k) - 1);
        const s = state.get(id);
        if (s && !live.has(s)) state.delete(id);
      }
    },
    /** What stands now, by detail (for the console). */
    stats() {
      const by = { near: 0, far: 0, distant: 0 };
      for (const s of live) by[s.detail]++;
      return { ...by, templates: layers.size, waiting: waiting.length };
    },
  };
}
