/**
 * Trees as slotted paper crosses, each species with its own silhouette and late-autumn colour, so the chestnut on the
 * corner, the birches by the school and the poplars of Poppelalléen read as what they are (species from Copenhagen's
 * register: core/trees.js). Shapes by group: round crowns (linden, maple, elm), broad domes (chestnut, oak, plane),
 * a column (poplar), slender white-trunked birches, small low fruit trees, and cones (pine, spruce) and narrow cones
 * (thuja, yew). Printed so that size 1 stands at the species' grown height. Each species is printed in 5 variants
 * that many trees share.
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import * as EX from 'papercraft/examples/countryside.js';
import { PALETTE as C, LOOK as SEASON } from '../settings.js';
import { SPECIES } from '../../../core/trees.js';

/** The print height that stands at a species' grown height (BASE.tree in settings.js is 8 units for 18 m). */
const PRINT_PER_M = 8 / 18;

/** Leaves in late November (and the bark where it tells): the colour a child sees on the street now. */
const LOOK = {
  linden: { leaf: C.linden },
  maple: { leaf: C.maple },
  chestnut: { leaf: C.chestnut },
  oak: { leaf: '#a8642e' },
  plane: { leaf: '#c99a4e', trunk: '#8f8a6e' }, // the plane's patchy pale bark
  beech: { leaf: C.beech },
  elm: { leaf: '#d1b04a' },
  ash: { leaf: '#c6c070' },
  hornbeam: { leaf: '#c99c45' },
  robinia: { leaf: '#d8c46a' },
  walnut: { leaf: '#9a7a3e' },
  willow: { leaf: '#bfc06a' },
  ginkgo: { leaf: '#f0c531' },
  poplar: { leaf: C.poplar },
  birch: { leaf: '#e6c54e', trunk: '#ece6da' }, // the white trunk is how you know a birch
  fruit: { leaf: '#b08a3e' },
  cherry: { leaf: '#c4532f' },
  rowan: { leaf: '#d0632c', berry: '#c8261b' },
  pine: { leaf: '#4e6b52', conifer: true, tiers: 5 },
  spruce: { leaf: '#3f5b45', conifer: true, tiers: 6 },
  thuja: { leaf: '#5f7646', conifer: true, tiers: 6 },
  yew: { leaf: C.yew, conifer: true, tiers: 4 },
};
// the season (settings.js SEASON_LOOKS): new leaves and blossom in spring, deep green in summer, bare in winter
for (const [kind, over] of Object.entries(SEASON.leaves)) LOOK[kind] = { ...LOOK[kind], ...over };

/** Silhouette by shape group: crown width / height comes from SPECIES; these set crown depth, lobes, limbs. */
const SHAPE = {
  round: { canopy: 0.74, lobes: [7, 9], trunk: 0.24, branches: 5, leaves: 16 },
  broad: { canopy: 0.7, lobes: [8, 10], trunk: 0.26, branches: 6, leaves: 18 },
  column: { canopy: 0.86, lobes: [9, 9], trunk: 0.3, branches: 3, leaves: 12 },
  slender: { canopy: 0.66, lobes: [6, 8], trunk: 0.16, branches: 4, leaves: 11 },
  small: { canopy: 0.62, lobes: [6, 8], trunk: 0.2, branches: 4, leaves: 12 },
};
export const VARIANTS_PER_KIND = 5;

export function createTreePrints(H) {
  const cache = {};
  /** { pts, mat } for one variant of a species, printed once. */
  return function treeVariant(species, i) {
    const kind = SPECIES[species] ? species : 'linden';
    const key = kind + i;
    if (cache[key]) return cache[key];
    const S = SPECIES[kind];
    const L = LOOK[kind] ?? LOOK.linden;
    const r = P2.rng(400 + i * 7 + kind.length * 31 + kind.charCodeAt(0));
    const h = S.height * PRINT_PER_M * (0.93 + r() * 0.14);
    let pts;
    let paint;
    if (L.conifer) {
      pts = P2.roughen(EX.shape.pine(r, { w: h * S.crown, h, tiers: L.tiers }), r);
      paint = EX.paintPine({ leaf: L.leaf, trunk: C.trunk, ink: C.ink }, { tiers: L.tiers });
      if (SEASON.snow) paint = dusted(paint, 400 + i);
    } else if (SEASON.bare) {
      const G = SHAPE[S.shape] ?? SHAPE.round;
      const tree = bareTree(r, { w: h * S.crown, h, trunk: G.trunk, column: S.shape === 'column' });
      pts = tree.pts;
      paint = paintBare(tree.limbs, L.trunk ?? C.trunk, SEASON.snow);
    } else {
      const G = SHAPE[S.shape] ?? SHAPE.round;
      const lobes = G.lobes[0] + Math.floor(r() * (G.lobes[1] - G.lobes[0] + 1));
      pts = P2.roughen(EX.shape.tree(r, { w: h * S.crown, h, lobes, canopy: G.canopy, trunk: G.trunk }), r);
      paint = EX.paintTree(
        // in spring and summer the leaves' accents are greens too (the kit's own accents turn a green crown autumnal)
        { leaf: L.leaf, trunk: L.trunk ?? C.trunk, ink: C.ink, ...(L.berry ? { berry: L.berry } : {}), ...(SEASON.greenAccents ? { accents: [P2.shade(L.leaf, 0.14), P2.shade(L.leaf, -0.16)] } : {}) },
        { trunkTop: 1 - G.canopy, leaves: G.leaves, branches: G.branches, berries: L.berry ? (L.bloom ?? 6) : 0 },
      );
    }
    cache[key] = { pts, mat: H.printed(pts, paint, { res: 0.7, cross: true }) };
    return cache[key];
  };
}

/**
 * A bare winter tree's outline: a trunk that forks, and forks again, into limbs and twigs, walked round from the foot
 * of the trunk's left side, round every branch in turn, back down its right side, so the cut is one outline. Children
 * fan out left to right from their parent's tip, so neighbouring branches part and never cross.
 * @returns { pts (outline, base at y = 0), limbs [[x0, y0, x1, y1, width], ...] (for the paint) }
 */
function bareTree(r, { w, h, trunk, column }) {
  const limbs = [];
  const spread = column ? 0.5 : 0.95;
  function branch(x, y, ang, len, w0, w1, depth) {
    const tx = x + Math.sin(ang) * len;
    const ty = y + Math.cos(ang) * len;
    const [nx, ny] = [Math.cos(ang), -Math.sin(ang)]; // to the branch's right
    limbs.push([x, y, tx, ty, (w0 + w1) / 2]);
    const baseL = [x - (nx * w0) / 2, y - (ny * w0) / 2];
    const baseR = [x + (nx * w0) / 2, y + (ny * w0) / 2];
    const tipL = [tx - (nx * w1) / 2, ty - (ny * w1) / 2];
    const tipR = [tx + (nx * w1) / 2, ty + (ny * w1) / 2];
    if (depth === 0) return [baseL, tipL, [tx + Math.sin(ang) * w1 * 0.6, ty + Math.cos(ang) * w1 * 0.6], tipR, baseR];
    const k = r() < 0.3 ? 3 : 2;
    const out = [baseL];
    for (let i = 0; i < k; i++) {
      const f0 = i / k;
      const f1 = (i + 1) / k;
      const cx = tipL[0] + (tipR[0] - tipL[0]) * (f0 + f1) / 2;
      const cy = tipL[1] + (tipR[1] - tipL[1]) * (f0 + f1) / 2;
      const a = ang + spread * (k === 1 ? 0 : i / (k - 1) - 0.5) + (r() - 0.5) * 0.12;
      const cw = (w1 / k) * 0.98;
      out.push(...branch(cx, cy, a * 0.92, len * (0.66 + r() * 0.12), cw, cw * 0.55, depth - 1));
    }
    out.push(baseR);
    return out;
  }
  const T = w * trunk * 0.55;
  let pts = branch(0, 0, (r() - 0.5) * 0.06, h * 0.34, T, T * 0.72, 4);
  // fit the crown to the species' height and width
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const sx = Math.min(1.4, w / Math.max(0.01, Math.max(...xs) - Math.min(...xs)));
  const sy = h / Math.max(0.01, Math.max(...ys));
  pts = pts.map(([x, y]) => [x * sx, y * sy]);
  return { pts, limbs: limbs.map(([x0, y0, x1, y1, lw]) => [x0 * sx, y0 * sy, x1 * sx, y1 * sy, lw * Math.min(sx, sy)]) };
}

/** Bark on the bare tree (birches stay white), with a line of snow along the top of every limb in winter. */
function paintBare(limbs, bark, snow) {
  return (P) => {
    P.gradient(P2.shade(bark, 0.18), P2.shade(bark, -0.12), 0.5);
    P.draw((g) => {
      g.lineCap = 'round';
      for (const [x0, y0, x1, y1, lw] of limbs) { // a darker line down the shaded side of each limb
        g.strokeStyle = P2.rgba(P2.shade(bark, -0.4), 0.5);
        g.lineWidth = lw * 0.25;
        g.beginPath(); g.moveTo(x0 + lw * 0.22, y0); g.lineTo(x1 + lw * 0.22, y1); g.stroke();
      }
      if (!snow) return;
      g.strokeStyle = '#f7f9fb';
      for (const [x0, y0, x1, y1, lw] of limbs) {
        if (Math.abs(x1 - x0) < (y1 - y0) * 0.25) continue; // snow lies on the leaning limbs, not on the upright trunk
        g.lineWidth = lw * 0.45;
        g.beginPath(); g.moveTo(x0, y0 + lw * 0.32); g.lineTo(x1, y1 + lw * 0.32); g.stroke();
      }
    });
  };
}

/** A conifer dusted with snow: soft white dabs over its tiers. */
function dusted(paint, seed) {
  return (P) => {
    paint(P);
    const r = P2.rng(seed);
    P.draw((g) => {
      for (let n = 0; n < 60; n++) {
        g.fillStyle = P2.rgba('#f7f9fb', 0.85);
        g.beginPath();
        g.ellipse(P.box.x0 + r() * P.box.w, P.box.y0 + P.box.h * (0.15 + r() * 0.85), P.box.w * (0.04 + r() * 0.05), P.box.w * 0.018, 0, 0, 7);
        g.fill();
      }
    });
  };
}
