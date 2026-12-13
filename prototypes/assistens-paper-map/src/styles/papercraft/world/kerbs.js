/**
 * The kerbs, standing up: every surveyed kerb line in the loaded tiles (Copenhagen's register, core/world/features.js
 * surveyedStreet) as a low granite strip, the step between the carriageway and the cycle track and between the track
 * and the pavement. A child sees where the road ends. One merged mesh per tile, made when the tile loads and dropped
 * when it goes; a kerb line in two tiles is built by the first.
 *
 *   createKerbLayer(H, game)  -> { stats() }
 */
import * as THREE from 'three';

const HEIGHT = { road: 0.045, track: 0.032, path: 0.02, drive: 0.02 }; // units (a 12 cm kerb is 0.024: raised to read at the toy scale)
const WIDTH = { road: 0.05, track: 0.042, path: 0.03, drive: 0.03 }; // units (15 cm granite, widened like the height)
const CHECK_EVERY = 0.5; // seconds between looks at which tiles are loaded

function graniteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#b9b6ae';
  g.fillRect(0, 0, 64, 64);
  let s = 7;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 900; i++) { const v = r() < 0.2 ? 70 + r() * 50 : 160 + r() * 80; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(r() * 64, r() * 64, 1.4, 1.4); }
  g.fillStyle = 'rgba(60,58,54,0.5)'; // the joint between two stones
  g.fillRect(0, 0, 1.5, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createKerbLayer(H, game) {
  const material = new THREE.MeshLambertMaterial({ color: '#d8d4ca', map: graniteTexture() });
  const meshes = new Map(); // tile key -> mesh
  const built = new Set(); // kerb lines already standing (a line in two tiles is built once)
  const owned = new Map(); // tile key -> the line keys it built
  let since = Infinity;
  const keyOf = (kb) => `${kb.pts[0][0].toFixed(2)},${kb.pts[0][1].toFixed(2)},${kb.pts.length}`;

  function build(tile) {
    const pos = [];
    const uv = [];
    const idx = [];
    const mine = [];
    for (const kb of tile.street?.kerbs ?? []) {
      const key = keyOf(kb);
      if (built.has(key)) continue;
      built.add(key);
      mine.push(key);
      const [h, w] = [HEIGHT[kb.k] ?? 0.02, (WIDTH[kb.k] ?? 0.026) / 2];
      let along = 0;
      for (let i = 0; i < kb.pts.length - 1; i++) {
        const [a, b] = [kb.pts[i], kb.pts[i + 1]];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 1e-4) continue;
        const [nx, nz] = [(-(b[1] - a[1]) / L) * w, ((b[0] - a[0]) / L) * w];
        // a box along the segment: its top and its two long faces (the ends are hidden in the next stone)
        const faces = [
          [[a[0] - nx, h, a[1] - nz], [a[0] + nx, h, a[1] + nz], [b[0] + nx, h, b[1] + nz], [b[0] - nx, h, b[1] - nz]], // top
          [[a[0] + nx, 0, a[1] + nz], [b[0] + nx, 0, b[1] + nz], [b[0] + nx, h, b[1] + nz], [a[0] + nx, h, a[1] + nz]], // one side
          [[b[0] - nx, 0, b[1] - nz], [a[0] - nx, 0, a[1] - nz], [a[0] - nx, h, a[1] - nz], [b[0] - nx, h, b[1] - nz]], // the other
        ];
        for (const f of faces) {
          const base = pos.length / 3;
          for (const p of f) pos.push(...p);
          const [u0, u1] = [along / 0.2, (along + L) / 0.2]; // a stone every 0.2 units (1 m)
          uv.push(u0, 0, u0, 1, u1, 1, u1, 0);
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
        along += L;
      }
    }
    owned.set(tile.key, mine);
    if (!idx.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    H.scene.add(mesh);
    meshes.set(tile.key, mesh);
  }

  function drop(key) {
    const mesh = meshes.get(key);
    if (mesh) { H.scene.remove(mesh); mesh.geometry.dispose(); meshes.delete(key); }
    for (const k of owned.get(key) ?? []) built.delete(k);
    owned.delete(key);
  }

  H.onStep((time, dt) => {
    since += dt;
    if (since < CHECK_EVERY) return;
    since = 0;
    const loaded = new Map(game.map.tiles().map((t) => [t.key, t]));
    for (const key of [...owned.keys()]) if (!loaded.has(key)) drop(key);
    for (const [key, tile] of loaded) if (!owned.has(key)) build(tile);
  });

  return { stats: () => ({ kerbTiles: meshes.size }) };
}
