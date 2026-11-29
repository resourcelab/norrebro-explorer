/**
 * A road's sides as shapes (units): the strip between d0 and d1 out from its middle line, on its left or right
 * (core/world/features.js sidesOf), as a polygon a style can fill, and where things beside it stand.
 *   sideBand(pts, side, d0, d1)  polygon [[x, z], ...]
 *   offsetLine(pts, d)           the middle line moved d sideways (+ = left of the way's direction)
 *   alongEvery(pts, step, fn)    fn(x, z, ux, uz) every `step` units along a line (for symbols: bikes on a track)
 */

/** The polyline moved d to its left (x east, z south: left of east is north), joined with mitres kept short. */
export function offsetLine(pts, d) {
  const n = pts.length;
  const normal = (i) => { const [a, b] = [pts[i], pts[i + 1]]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; };
  const out = [];
  for (let i = 0; i < n; i++) {
    const nA = i > 0 ? normal(i - 1) : normal(0);
    const nB = i < n - 1 ? normal(i) : normal(n - 2);
    let [mx, mz] = [nA[0] + nB[0], nA[1] + nB[1]];
    const L = Math.hypot(mx, mz) || 1;
    [mx, mz] = [mx / L, mz / L];
    const cos = Math.max(0.5, mx * nB[0] + mz * nB[1]); // a sharp corner: the mitre stops at twice the width
    out.push([pts[i][0] + (mx * d) / cos, pts[i][1] + (mz * d) / cos]);
  }
  return out;
}

/** side 0 = left, 1 = right of the way's direction. */
export function sideBand(pts, side, d0, d1) {
  const s = side === 0 ? 1 : -1;
  return [...offsetLine(pts, s * d0), ...offsetLine(pts, s * d1).reverse()];
}

export function alongEvery(pts, step, fn, start = step / 2) {
  let next = start;
  let walked = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (next <= walked + L) {
      const f = (next - walked) / (L || 1);
      fn(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, (b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1));
      next += step;
    }
    walked += L;
  }
}
