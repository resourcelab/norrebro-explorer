/**
 * Helpers shared by the building pipeline (tools/buildings/*.mjs; docs/building-data.md): the world projection (the
 * same as tools/import-osm.mjs and tools/import-kk-streets.mjs: equirectangular round the map's middle latitude, metres
 * from its north-west corner, x east and z south) and small polygon sums.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
export function writeJson(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data));
}

/** The world projection of the map in `worldDir` (its manifest's box). */
export function projection(worldDir = 'data/world') {
  const manifest = readJson(join(worldDir, 'manifest.json'));
  const [W, S, , N] = manifest.bboxLonLat ?? manifest.bbox;
  const KX = 111320 * Math.cos((((S + N) / 2) * Math.PI) / 180);
  const KZ = 110574;
  const cm = (v) => Math.round(v * 100) / 100;
  return {
    toMetres: ([lon, lat]) => [cm((lon - W) * KX), cm((N - lat) * KZ)],
    toLonLat: ([x, z]) => [W + x / KX, N - z / KZ],
  };
}

/** Signed area of a ring of [x, z] (positive: counter-clockwise with z down, i.e. clockwise on the map). */
export const signedArea = (ring) => ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
export const area = (ring) => Math.abs(signedArea(ring));

export function inside(ring, x, z) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) hit = !hit;
  }
  return hit;
}

export const boxOf = (ring) => {
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
};

/** The main axis of a ring: [angle (radians, atan2(dz, dx) of the longest run of near-parallel edges), length, width]. */
export function mainAxis(ring) {
  const bins = new Map(); // edge direction (mod 180°, 5° bins) -> total length
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L < 0.3) return;
    let a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    if (a < 0) a += Math.PI;
    const k = Math.round(a / (Math.PI / 36)) % 36;
    bins.set(k, (bins.get(k) ?? 0) + L);
  });
  let best = 0;
  let bestL = -1;
  for (const [k, L] of bins) if (L > bestL) { best = k; bestL = L; }
  const angle = (best * Math.PI) / 36;
  // extent along the axis and across it
  const [ux, uz] = [Math.cos(angle), Math.sin(angle)];
  const us = ring.map(([x, z]) => x * ux + z * uz);
  const vs = ring.map(([x, z]) => -x * uz + z * ux);
  const len = Math.max(...us) - Math.min(...us);
  const wid = Math.max(...vs) - Math.min(...vs);
  return len >= wid ? [angle, len, wid] : [angle + Math.PI / 2, wid, len];
}

export const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
export const round = (v, d = 1) => ((v ?? null) === null ? null : Math.round(v * 10 ** d) / 10 ** d);
