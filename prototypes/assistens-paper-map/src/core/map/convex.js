/**
 * Footprints in convex pieces: a building's outline is tidied (simplifyRing) and cut into a few convex parts
 * (convexParts), so a style can fold an L, a U or a courtyard block as the shape it really is, part by part, instead of
 * as its convex hull (which would cover the courtyard, and things the walker can reach inside it).
 *
 * Triangulation by ear clipping, then Hertel–Mehlhorn: neighbouring triangles are merged for as long as the merged
 * piece stays convex. At most four times the minimum number of parts, and plenty for building outlines.
 */
import { signedArea } from './math.js';

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/**
 * The outline without what doesn't show at toy scale: corners closer than `minEdge` to the next are dropped, and
 * corners within `tolerance` of the line through their neighbours (straight runs mapped as many points). Keeps the
 * outline's winding. Returns at least a triangle, or the input if it can't.
 */
export function simplifyRing(pts, { tolerance = 0.08, minEdge = 0.2 } = {}) {
  let ring = pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > minEdge; });
  let changed = true;
  while (changed && ring.length > 3) {
    changed = false;
    for (let i = 0; i < ring.length && ring.length > 3; i++) {
      const a = ring[(i + ring.length - 1) % ring.length];
      const b = ring[i];
      const c = ring[(i + 1) % ring.length];
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      if (Math.abs(cross(a, c, b)) / L < tolerance) { ring = ring.filter((_, k) => k !== i); changed = true; }
    }
  }
  return ring.length >= 3 ? ring : pts;
}

/** Whether a polygon (in either winding) is convex, allowing straight corners. */
export function isConvex(poly, eps = 1e-9) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const c = cross(poly[i], poly[(i + 1) % poly.length], poly[(i + 2) % poly.length]);
    if (Math.abs(c) < eps) continue;
    if (sign && Math.sign(c) !== sign) return false;
    sign = Math.sign(c);
  }
  return true;
}

/** Triangles of a simple polygon as index triples, wound like the polygon (ear clipping). */
function triangulate(pts) {
  const turn = Math.sign(signedArea(pts)) || 1;
  const idx = pts.map((_, i) => i);
  const tris = [];
  const inside = (p, a, b, c) => cross(a, b, p) * turn >= 0 && cross(b, c, p) * turn >= 0 && cross(c, a, p) * turn >= 0;
  let guard = idx.length * idx.length;
  while (idx.length > 3 && guard-- > 0) {
    let clipped = false;
    for (let k = 0; k < idx.length; k++) {
      const [i0, i1, i2] = [idx[(k + idx.length - 1) % idx.length], idx[k], idx[(k + 1) % idx.length]];
      const [a, b, c] = [pts[i0], pts[i1], pts[i2]];
      if (cross(a, b, c) * turn <= 0) continue; // a reflex corner: not an ear
      if (idx.some((j) => j !== i0 && j !== i1 && j !== i2 && inside(pts[j], a, b, c))) continue;
      tris.push([i0, i1, i2]);
      idx.splice(k, 1);
      clipped = true;
      break;
    }
    if (!clipped) break; // a self-touching outline: give up on the rest
  }
  if (idx.length === 3) tris.push([...idx]);
  return tris;
}

/** Two index rings sharing the edge (u, v), merged into one ring, or null if they don't share it. */
function merge(p, q) {
  for (let i = 0; i < p.length; i++) {
    const [u, v] = [p[i], p[(i + 1) % p.length]];
    const j = q.findIndex((w, k) => w === v && q[(k + 1) % q.length] === u);
    if (j < 0) continue;
    const out = [];
    for (let k = 0; k < p.length; k++) out.push(p[(i + 1 + k) % p.length]); // from v round p to u
    for (let k = 2; k < q.length; k++) out.push(q[(j + k) % q.length]); // then q's corners between u and v
    return out;
  }
  return null;
}

/**
 * A simple polygon cut into convex parts (each a list of points, wound like the input). A convex polygon comes back
 * whole. Parts smaller than `minArea` (slivers of a ragged outline) are left out.
 */
export function convexParts(pts, { minArea = 0.02 } = {}) {
  if (pts.length < 3) return [];
  if (isConvex(pts)) return [pts];
  let parts = triangulate(pts);
  let merged = true;
  while (merged) {
    merged = false;
    for (let a = 0; a < parts.length && !merged; a++) {
      for (let b = a + 1; b < parts.length && !merged; b++) {
        const m = merge(parts[a], parts[b]);
        if (!m || !isConvex(m.map((i) => pts[i]))) continue;
        parts = parts.filter((_, k) => k !== a && k !== b).concat([m]);
        merged = true;
      }
    }
  }
  return parts.map((ring) => ring.map((i) => pts[i])).filter((p) => Math.abs(signedArea(p)) >= minArea);
}
