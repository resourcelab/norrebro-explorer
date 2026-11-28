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
import { PALETTE as C } from '../settings.js';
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
    } else {
      const G = SHAPE[S.shape] ?? SHAPE.round;
      const lobes = G.lobes[0] + Math.floor(r() * (G.lobes[1] - G.lobes[0] + 1));
      pts = P2.roughen(EX.shape.tree(r, { w: h * S.crown, h, lobes, canopy: G.canopy, trunk: G.trunk }), r);
      paint = EX.paintTree(
        { leaf: L.leaf, trunk: L.trunk ?? C.trunk, ink: C.ink, ...(L.berry ? { berry: L.berry } : {}) },
        { trunkTop: 1 - G.canopy, leaves: G.leaves, branches: G.branches, berries: L.berry ? 6 : 0 },
      );
    }
    cache[key] = { pts, mat: H.printed(pts, paint, { res: 0.7, cross: true }) };
    return cache[key];
  };
}
