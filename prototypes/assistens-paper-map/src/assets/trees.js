/**
 * How each tree looks, as data: the colour of its leaves (and bark, berries, blossom) through the seasons, and the
 * silhouette of its shape group. What a tree IS (species, grown height, crown width, shape group) is the game's
 * (core/trees.js, from Copenhagen's register); this is only how it is drawn, so a style (or the next tree design)
 * reads it from here.
 *
 *   TREE_LOOK[species]            the late-autumn look: { leaf, trunk?, berry?, conifer?, tiers? }
 *   TREE_SEASONS[season][species] what a season changes: { leaf, trunk?, berry?, bloom? (blossom dots) }
 *   TREE_SHAPES[shape]            a shape group's silhouette: canopy (crown share of the height), lobes [min, max],
 *                                 trunk (width share), branches and leaves (how many the print draws)
 *   TRUNK                         the bark, where a species doesn't say
 */

export const TRUNK = '#4e3b2e';

/** Leaves in late November (and the bark where it tells): the colour a child sees on the street now. */
export const TREE_LOOK = {
  linden: { leaf: '#dcae3c' },
  maple: { leaf: '#e0a03a' },
  chestnut: { leaf: '#c9772f' },
  oak: { leaf: '#a8642e' },
  plane: { leaf: '#c99a4e', trunk: '#8f8a6e' }, // the plane's patchy pale bark
  beech: { leaf: '#b5612f' },
  elm: { leaf: '#d1b04a' },
  ash: { leaf: '#c6c070' },
  hornbeam: { leaf: '#c99c45' },
  robinia: { leaf: '#d8c46a' },
  walnut: { leaf: '#9a7a3e' },
  willow: { leaf: '#bfc06a' },
  ginkgo: { leaf: '#f0c531' },
  poplar: { leaf: '#cdb44e' },
  birch: { leaf: '#e6c54e', trunk: '#ece6da' }, // the white trunk is how you know a birch
  fruit: { leaf: '#b08a3e' },
  cherry: { leaf: '#c4532f' },
  rowan: { leaf: '#d0632c', berry: '#c8261b' },
  plum: { leaf: '#a33c4e', berry: '#5a2232' }, // the blood plum's leaves are red-purple from spring to fall
  redmaple: { leaf: '#b0452f' },
  copperbeech: { leaf: '#b8592e' },
  pine: { leaf: '#4e6b52', conifer: true, tiers: 5 },
  spruce: { leaf: '#3f5b45', conifer: true, tiers: 6 },
  thuja: { leaf: '#5f7646', conifer: true, tiers: 6 },
  yew: { leaf: '#4f6a4a', conifer: true, tiers: 4 },
};

const SPRING_GREEN = { leaf: '#9cc25a' };
const SUMMER = (leaf) => ({ leaf });
/** What each season changes (autumn is TREE_LOOK itself; in winter the broadleaf trees stand bare). */
export const TREE_SEASONS = {
  spring: {
    linden: { leaf: '#a6c95e' }, maple: { leaf: '#b3cc5c' }, chestnut: { leaf: '#8fbb52', berry: '#f6efe0', bloom: 9 },
    oak: { leaf: '#b9c96a' }, plane: { leaf: '#a4c463', trunk: '#8f8a6e' }, beech: { leaf: '#a9cf5c' }, elm: SPRING_GREEN,
    ash: { leaf: '#b4cc70' }, hornbeam: SPRING_GREEN, robinia: { leaf: '#b6d07a' }, walnut: { leaf: '#a7b866' },
    willow: { leaf: '#c2d77e' }, ginkgo: { leaf: '#b9d46a' }, poplar: { leaf: '#9fc25c' },
    birch: { leaf: '#b8d46c', trunk: '#ece6da' }, fruit: { leaf: '#f4efe8', berry: '#ffffff', bloom: 14 },
    cherry: { leaf: '#f2bfcd', berry: '#fbe3ea', bloom: 16 }, rowan: { leaf: '#9cc25a', berry: '#f6efe0', bloom: 8 },
    plum: { leaf: '#93405a', berry: '#f3c6d3', bloom: 14 }, redmaple: { leaf: '#9a3446' }, copperbeech: { leaf: '#a04a4e' },
  },
  summer: {
    linden: SUMMER('#6f9445'), maple: SUMMER('#5f8a3e'), chestnut: SUMMER('#567f37'), oak: SUMMER('#5d7f3a'),
    plane: { leaf: '#6a8f44', trunk: '#8f8a6e' }, beech: SUMMER('#55783a'), elm: SUMMER('#678c42'), ash: SUMMER('#7a9a4a'),
    hornbeam: SUMMER('#5e8540'), robinia: SUMMER('#86a552'), walnut: SUMMER('#62843f'), willow: SUMMER('#8aa660'),
    ginkgo: SUMMER('#7ea04a'), poplar: SUMMER('#6b9046'), birch: { leaf: '#7fa24e', trunk: '#ece6da' },
    fruit: { leaf: '#5f8a3e', berry: '#d8482c' }, cherry: { leaf: '#5b8640', berry: '#b3161b' }, rowan: { leaf: '#62893f', berry: '#e0662a' },
    plum: { leaf: '#86354d', berry: '#4a1a2c' }, redmaple: { leaf: '#87303f' }, copperbeech: { leaf: '#8a4040' },
  },
  autumn: {},
  winter: { yew: { leaf: '#46604a' } }, // the yew a shade darker against the snow
};

/** Silhouette by shape group: crown width / height comes from the species (core/trees.js); these set the rest. */
export const TREE_SHAPES = {
  round: { canopy: 0.74, lobes: [7, 9], trunk: 0.24, branches: 5, leaves: 16 },
  broad: { canopy: 0.7, lobes: [8, 10], trunk: 0.26, branches: 6, leaves: 18 },
  column: { canopy: 0.86, lobes: [9, 9], trunk: 0.3, branches: 3, leaves: 12 },
  slender: { canopy: 0.66, lobes: [6, 8], trunk: 0.16, branches: 4, leaves: 11 },
  small: { canopy: 0.62, lobes: [6, 8], trunk: 0.2, branches: 4, leaves: 12 },
};
