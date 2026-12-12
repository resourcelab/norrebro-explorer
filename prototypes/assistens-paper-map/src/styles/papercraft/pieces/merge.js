/**
 * Merge a model built from many paper cards into one mesh per material, so it draws in a handful of calls instead of
 * three per card (front, back, edge). For models that stand still as a whole (playground equipment): the cards keep
 * their places and prints, they just stop being separate objects.
 */
import * as THREE from 'three';

/** @param root a Group of card meshes (any depth); @returns a Group of merged meshes, one per material */
export function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const parts = new Map(); // material -> [{ geo, start, count }]
  const local = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh) return;
    local.multiplyMatrices(inv, o.matrixWorld);
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(local);
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const groups = g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const grp of groups) {
      const m = Array.isArray(o.material) ? mats[grp.materialIndex ?? 0] : o.material; // one material: every group (an extrusion's caps and sides)
      if (!parts.has(m)) parts.set(m, []);
      parts.get(m).push({ geo: g, start: grp.start, count: grp.count });
    }
  });
  const out = new THREE.Group();
  for (const [material, list] of parts) {
    const names = Object.keys(list[0].geo.attributes).filter((n) => list.every((p) => p.geo.attributes[n]));
    const total = list.reduce((s, p) => s + p.count, 0);
    const merged = new THREE.BufferGeometry();
    for (const n of names) {
      const size = list[0].geo.attributes[n].itemSize;
      const arr = new Float32Array(total * size);
      let at = 0;
      for (const p of list) {
        const src = p.geo.attributes[n].array;
        arr.set(src.subarray(p.start * size, (p.start + p.count) * size), at);
        at += p.count * size;
      }
      merged.setAttribute(n, new THREE.BufferAttribute(arr, size));
    }
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out;
}
