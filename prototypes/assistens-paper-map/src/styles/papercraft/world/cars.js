/**
 * All the parked cars at once, as instances: one instanced mesh per car look (kind and colour) and card (the two side views, the top,
 * the roof: pieces/cars.js), so a street lined with 150 cars costs a few dozen draw calls instead of thousands, and
 * no per-car piece is built, risen or folded. Every UPDATE seconds the cars within reach of the walker are written into
 * the instances (their real spot, angle and length); the ones further off are left to the printed street.
 */
import * as THREE from 'three';
import { createCarTemplates } from '../pieces/cars.js';

const UPDATE = 0.4; // seconds
const REACH = { close: 26, street: 30, neighbourhood: 42, map: 70 }; // units: further than this, the printed street shows them
const CAPACITY = 240; // cars of one look standing at once (well over a busy view)

export function createCarLayer(H, game) {
  const templates = createCarTemplates(H);
  // per look (kind and colour), made the first time one stands: one instanced mesh per card in its template
  const layers = new Array(templates.count).fill(null);
  const layerOf = (i) => (layers[i] ??= templates.get(i).children.map((card) => {
    card.updateMatrix();
    const mesh = new THREE.InstancedMesh(card.geometry, card.material, CAPACITY);
    mesh.count = 0;
    mesh.castShadow = false; // the shadow is printed on the street under each car
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // instances spread far beyond the card's own bounds
    mesh.matrixAutoUpdate = false; // the instances move, the mesh never does
    H.scene.add(mesh);
    return { mesh, local: card.matrix.clone() };
  }));
  const car = new THREE.Matrix4();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const size = new THREE.Vector3();

  function update() {
    const hero = game.state.hero;
    const r = REACH[game.state.zoom] ?? REACH.street;
    const counts = layers.map(() => 0);
    for (const t of game.things) {
      if (t.kind !== 'car' || Math.abs(t.x - hero.x) > r || Math.abs(t.z - hero.z) > r) continue;
      const c = templates.lookOf(t);
      const cards = layerOf(c);
      counts[c] ??= 0;
      if (counts[c] >= CAPACITY) continue;
      car.compose(pos.set(t.x, 0.02, t.z), q.setFromAxisAngle(up, -t.yaw), size.setScalar(t.len));
      for (const L of cards) L.mesh.setMatrixAt(counts[c], m.multiplyMatrices(car, L.local));
      counts[c]++;
    }
    layers.forEach((cards, c) => { if (cards) for (const L of cards) { const n = counts[c] ?? 0; L.mesh.count = n; L.mesh.visible = n > 0; L.mesh.instanceMatrix.needsUpdate = true; } });
  }

  let since = UPDATE;
  H.onStep((t, dt) => { since += dt; if (since >= UPDATE) { since = 0; update(); } });
  game.onZoom(() => { since = UPDATE; });
  return { update };
}
