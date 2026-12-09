/**
 * The drawing kit for a ground print that is one piece of a bigger page: the same tools the harness's printGround
 * hands the whole sheet (world/ground.js: torn, bandOf, line, washes, drifts...), for a square of the world printed on
 * its own canvas at any resolution. Everything a neighbouring piece also draws comes out the same in both (a torn edge
 * wobbles by where it is, not by a random stream; washes and drifts are laid by the world's own grid), so pieces meet
 * without a seam. Used by the detail prints round the walker (world/ground-detail.js).
 *
 *   const k = groundKit(canvas, rect, { ppu, basePpu, sheetArea, seed });
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';

/** A hash of a point to [0, 1): the same everywhere for the same point. */
export function hash2(x, z, salt = 0) {
  const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth value noise in [0, 1] over the world, cells `size` units across. */
export function noise2(x, z, size, salt = 0) {
  const u = x / size;
  const v = z / size;
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fu = u - i;
  const fv = v - j;
  const su = fu * fu * (3 - 2 * fu);
  const sv = fv * fv * (3 - 2 * fv);
  const h = (a, b) => hash2(a, b, salt);
  return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
}

/**
 * @param c the canvas (its size is the rect at ppu)
 * @param rect { x0, z0, x1, z1 } the world square it prints (units)
 * @param o { ppu, basePpu (the whole sheet's: washes are sized in its pixels), sheetArea (units², to share the sheet's
 *   washes and drifts out by area), seed }
 */
export function groundKit(c, rect, { ppu, basePpu, sheetArea, seed = 1 }) {
  const g = c.getContext('2d');
  const W = c.width;
  const H = c.height;
  const X = (x) => (x - rect.x0) * ppu;
  const Z = (z) => (z - rect.z0) * ppu;
  const rnd = P2.rng(seed);
  const area = (rect.x1 - rect.x0) * (rect.z1 - rect.z0);

  // a torn-paper region: the edge wobbles by where it is, so a piece next door tears it the same way
  const torn = (pts, fill, fringe = 'rgba(255,248,230,0.7)') => {
    g.beginPath();
    let first = true;
    for (let i = 0; i < pts.length; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[(i + 1) % pts.length];
      const L = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.ceil(L / 0.18));
      for (let k = 0; k < n; k++) {
        const t = k / n;
        const [x, z] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t];
        const j = (hash2(Math.round(x * 50) / 50, Math.round(z * 50) / 50) - 0.5) * 0.12 + Math.sin((x0 + z0 + t * L) * 1.7) * 0.05;
        if (first) { g.moveTo(X(x + j), Z(z + j)); first = false; } else g.lineTo(X(x + j), Z(z + j));
      }
    }
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = fringe;
    g.lineWidth = 0.15 * ppu;
    g.stroke();
  };
  const bandOf = (pts, half) => {
    const Lf = [];
    const Rt = [];
    pts.forEach(([x, z], i) => {
      const [ax, az] = pts[Math.max(0, i - 1)];
      const [bx, bz] = pts[Math.min(pts.length - 1, i + 1)];
      const tx = bx - ax;
      const tz = bz - az;
      const n = Math.hypot(tx, tz) || 1;
      const w = typeof half === 'function' ? half(i / Math.max(1, pts.length - 1)) : half;
      Lf.push([x - (tz / n) * w, z + (tx / n) * w]);
      Rt.push([x + (tz / n) * w, z - (tx / n) * w]);
    });
    return [...Lf, ...Rt.reverse()];
  };
  const line = (pts, w, col) => {
    g.strokeStyle = col;
    g.lineWidth = w * ppu;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.stroke();
  };
  // watercolour washes: the sheet's three scales of blotches, one to a cell of the world's own grid, so a blotch over
  // the edge of this piece is the same blotch in the next
  const washes = (cols, { scales = [[60, 180, 460, 0.3], [200, 50, 150, 0.2], [700, 10, 34, 0.12]] } = {}) => {
    scales.forEach(([n, r0, r1, a], s) => {
      const cell = Math.sqrt(sheetArea / n);
      const R = r1 / basePpu;
      for (let i = Math.floor((rect.x0 - R) / cell); i <= Math.floor((rect.x1 + R) / cell); i++) {
        for (let j = Math.floor((rect.z0 - R) / cell); j <= Math.floor((rect.z1 + R) / cell); j++) {
          const x = (i + hash2(i, j, 11 + s)) * cell;
          const z = (j + hash2(i, j, 23 + s)) * cell;
          const r = (r0 + hash2(i, j, 37 + s) * (r1 - r0)) / basePpu;
          if (x + r < rect.x0 || x - r > rect.x1 || z + r < rect.z0 || z - r > rect.z1) continue;
          const col = cols[Math.floor(hash2(i, j, 41 + s) * cols.length)];
          const [px, py, pr] = [X(x), Z(z), r * ppu];
          const gr = g.createRadialGradient(px, py, 0, px, py, pr);
          gr.addColorStop(0, P2.rgba(col, a * 0.6));
          gr.addColorStop(0.78, P2.rgba(col, a));
          gr.addColorStop(0.9, P2.rgba(P2.shade(col, -0.15), a * 1.2));
          gr.addColorStop(1, P2.rgba(col, 0));
          g.fillStyle = gr;
          g.fillRect(px - pr, py - pr, 2 * pr, 2 * pr);
        }
      }
    });
  };
  // marks gathered in drifts (leaves, blades): as many to a square unit as the sheet has, where the world's noise is high
  const drifts = (fn, { n = 9000, inside = 0.5, outside = 0.005, threshold = 0.68 } = {}) => {
    const count = Math.round((n * area) / sheetArea);
    for (let k = 0; k < count; k++) {
      const px = rnd() * W;
      const py = rnd() * H;
      const m = noise2(rect.x0 + px / ppu, rect.z0 + py / ppu, 6, 3);
      if (rnd() > (m > threshold - 0.18 ? inside : outside)) continue; // value noise is smoother than the sheet's: a lower bar
      fn(px, py);
    }
  };
  const water = (pts, { colors = ['#8fa7ad'] } = {}) => { torn(pts, colors[0]); return () => false; };
  return { g, W, H, ppu, X, Z, rnd, torn, bandOf, line, washes, drifts, water, rect };
}
