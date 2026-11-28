/**
 * All the trees at once, as instances: each species' printed variants (pieces/trees.js) become slotted cross cards
 * once, and every tree of that variant is an instance of them, so a park of 200 trees costs a few dozen draw calls
 * instead of thousands. The trees within reach of the walker stand where they are, at their size, swaying in the wind
 * about their foot; one between the camera and the walker is left out while he is behind it (cutAway).
 */
import * as THREE from 'three';
import { crossCard } from 'papercraft/lib/paperkit-3d.js';
import { windSway } from 'papercraft/lib/paper-motion.js';
import { createTreePrints, VARIANTS_PER_KIND } from '../pieces/trees.js';
import { scaleOf } from '../settings.js';

const UPDATE = 0.3; // seconds between choosing which trees stand
const REACH = { street: 34, neighbourhood: 48, map: 80 }; // units
const CONIFERS = new Set(['yew', 'thuja', 'pine', 'spruce']);
const S_TREE = scaleOf('tree');

export function createTreeLayer(H, game) {
  const treeVariant = createTreePrints(H);
  const all = game.things.filter((t) => t.kind === 'tree');
  const keyOf = (t) => `${t.species}|${t.seed % VARIANTS_PER_KIND}`;
  const counts = new Map();
  for (const t of all) counts.set(keyOf(t), (counts.get(keyOf(t)) ?? 0) + 1);
  // a template per variant, made the first time a tree of it stands: its cards and where each sits in the tree
  const layers = new Map();
  function layerFor(t) {
    const key = keyOf(t);
    if (layers.has(key)) return layers.get(key);
    const v = treeVariant(t.species, t.seed % VARIANTS_PER_KIND);
    const node = crossCard(v.pts, { paper: H.paper, thickness: 0.08, edgeWidth: 0.08, pxPerUnit: 40, effects: 1, materials: v.mat, seed: 7 });
    node.updateMatrixWorld(true);
    const cap = (counts.get(key) ?? 1) + 20;
    const cards = [];
    node.traverse((m) => {
      if (!m.isMesh) return;
      const mesh = new THREE.InstancedMesh(m.geometry, m.material, cap);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      H.scene.add(mesh);
      cards.push({ mesh, local: m.matrixWorld.clone() });
    });
    const layer = { cards, cap, n: 0 };
    layers.set(key, layer);
    return layer;
  }

  // a tree's own turn: crosses stand ~24 degrees off the view (as the harness turns them), left or right by its seed
  const phi = Math.atan2(H.camera.position.x - game.state.hero.x, H.camera.position.z - game.state.hero.z);
  const yawOf = (t) => phi + ((t.seed % 2) ? -1 : 1) * (0.42 + ((t.seed % 97) / 97 - 0.5) * 0.28);
  let standing = [];
  const hidden = new Set();
  const T = new THREE.Matrix4();
  const R = new THREE.Matrix4();
  const SW = new THREE.Matrix4();
  const S = new THREE.Matrix4();
  const M = new THREE.Matrix4();

  function choose() {
    const hero = game.state.hero;
    const r = REACH[game.state.zoom] ?? REACH.street;
    standing = all.filter((t) => Math.abs(t.x - hero.x) < r && Math.abs(t.z - hero.z) < r && Math.hypot(t.x - hero.x, t.z - hero.z) < r && !hidden.has(t.id));
    for (const t of standing) layerFor(t);
  }
  function write(time) {
    for (const L of layers.values()) L.n = 0;
    for (const t of standing) {
      const L = layers.get(keyOf(t));
      if (L.n >= L.cap) continue;
      const sway = windSway(time, t.x, t.z, { amp: 1.6 * (CONIFERS.has(t.species) ? 0.2 : 0.5), heroHeight: H.heroHeight });
      T.makeTranslation(t.x, 0.02, t.z);
      R.makeRotationY(yawOf(t));
      SW.makeRotationX(-sway);
      S.makeScale(S_TREE * t.size, S_TREE * t.size, S_TREE * t.size);
      M.multiplyMatrices(T, R).multiply(SW).multiply(S);
      for (const c of L.cards) c.mesh.setMatrixAt(L.n, R.multiplyMatrices(M, c.local));
      L.n++;
    }
    for (const L of layers.values()) for (const c of L.cards) { c.mesh.count = L.n; c.mesh.visible = L.n > 0; if (L.n) c.mesh.instanceMatrix.needsUpdate = true; }
  }

  let since = UPDATE;
  let clock = 0;
  H.onStep((t, dt) => {
    clock = t;
    since += dt;
    if (since >= UPDATE) { since = 0; choose(); }
    write(clock);
  });
  game.onZoom(() => { since = UPDATE; });
  return {
    /** The trees between the camera and the walker (cutaway.js): left out while he is behind them. */
    cutAway(ids) {
      const changed = [...ids].some((id) => !hidden.has(id)) || [...hidden].some((id) => !ids.has(id));
      if (!changed) return;
      hidden.clear();
      for (const id of ids) hidden.add(id);
      choose();
    },
  };
}
