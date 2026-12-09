/**
 * Small pure helpers for writing asset data (src/assets/): outlines and colours. No three.js, no canvas: an asset
 * module stays plain data that any style can read.
 */

/** A w × h rectangle standing on y0, centred on x = 0: [[x, y], ...]. */
export const rect = (w, h, y0 = 0) => [[-w / 2, y0], [w / 2, y0], [w / 2, y0 + h], [-w / 2, y0 + h]];

/** A circle (n corners) of radius r round the origin. */
export const circle = (r, n = 18) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * Math.PI) * r, Math.sin((i / n) * 2 * Math.PI) * r]);

/** An ellipse (n corners), rx across and rz deep. */
export const ellipse = (rx, rz, n = 22) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 2 * Math.PI) * rx, Math.sin((i / n) * 2 * Math.PI) * rz]);

const toRGB = (hex) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** Mix two hex colours. */
export const mix = (a, b, t) => { const A = toRGB(a); const B = toRGB(b); return toHex(A.map((v, i) => v + (B[i] - v) * t)); };
/** A shade of a colour: k < 0 toward warm umber, k > 0 toward warm white (as the paper prints shade). */
export const shade = (c, k) => (k < 0 ? mix(c, '#2b1a0e', Math.min(1, -k)) : mix(c, '#fff7e8', Math.min(1, k)));
