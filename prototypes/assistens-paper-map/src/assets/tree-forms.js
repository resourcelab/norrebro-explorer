/**
 * How a tree grows, as data: the form a style grows a real 3D tree from (src/styles/papercraft/pieces/tree3d.js).
 * Lengths are shares of the tree's height; angles are radians. The colours are the trees' looks (trees.js); how wide
 * the crown is against the height is the species' (core/trees.js SPECIES crown), unless the form says.
 *
 *   crown    the envelope the branches grow to fill: base (where the crown starts), widest (how far up it is widest,
 *            0 at the base, 1 at the top), flat (1 = round, more = flatter top), shape (ovoid, or cone: widest at the
 *            foot, to a point, with taper), width (to override the species')
 *   trunk    the stem: radius, flare at the foot, lean, wander (how much it bends), leader (how far up it runs before
 *            it gives way to the limbs: a linden's runs up through the crown, an oak's splits low)
 *   levels   each order of branches, trunk-side first: count [min, max] children, where along the parent they start
 *            [from, to], angle from the parent [min, max], reach (how far toward the crown's edge they grow),
 *            ratio (child radius / parent radius), rise (bends up; negative droops), wander; whorl (conifers: this many
 *            branches round the stem at each whorl); hang (weeping twigs: they hang, length [min, max], not kept in)
 *   leaves   clusters on the outer branches: size (of a cluster), along (how far out on a twig they begin), per
 *            (clusters per unit of twig), cards (crossed leaf cards per cluster), shape (the leaf drawn: heart,
 *            palmate, oval, lobed, compound, pinnate, narrow, small, fan; needles, short, scales, flat), hue (how much
 *            they vary), fall (share already fallen in autumn), litter (fallen leaves round the foot); from (the
 *            order of branch the leaves begin on), inner (how thick on that order), clump (the order a clump is)
 *   evergreen  keeps its needles all year: no autumn colour, no fall, not bare in winter
 *   twigs    the fine twigs on the outer branches, seen when the leaves are gone: count per branch, angle, length
 *   wind     how the tree sways: sway (of the crown, a share of the height), flutter (of the leaves), speed
 *   bark     colour, and pattern: fissured, smooth, birch, plane, cherry, scaly; furrows and plates for the fissures
 */

const TWIGS = { count: [3, 5], angle: [0.45, 0.95], length: [0.035, 0.07] };
const WIND = { sway: 0.012, flutter: 0.006, speed: 0.8 };
const STIFF = { sway: 0.006, flutter: 0.003, speed: 0.7 }; // conifers barely move

/** The common broadleaf habit: limbs off a stem, branches off those, twigs off those. */
const broadleaf = (limbs, branches, twigs) => [
  { count: [9, 12], from: 0.34, to: 0.92, angle: [0.85, 1.15], reach: [0.82, 1], ratio: 0.42, rise: 0.22, wander: 0.08, ...limbs },
  { count: [4, 6], from: 0.2, to: 0.95, angle: [0.5, 0.9], reach: [0.75, 1], ratio: 0.55, rise: 0.06, wander: 0.14, ...branches },
  { count: [3, 4], from: 0.25, to: 0.95, angle: [0.55, 1.0], reach: [0.6, 0.95], ratio: 0.6, rise: -0.06, wander: 0.2, ...twigs },
];

export const TREE_FORMS = {
  // Tilia: the street tree of Copenhagen. A tall oval crown round a stem that runs up through it; heart-shaped leaves
  linden: {
    crown: { base: 0.32, widest: 0.36, flat: 1.35 },
    trunk: { radius: 0.03, flare: 1.5, lean: 0.03, wander: 0.05, leader: 0.82 },
    levels: broadleaf(),
    leaves: { size: 0.06, along: 0.4, per: 105, cards: 3, shape: 'heart', hue: 0.05, fall: 0.55, litter: 320 },
    twigs: TWIGS, wind: WIND,
    bark: { colour: '#9b968e', pattern: 'fissured', furrows: 34, plates: 0.45 }, // grey, finely fissured
  },
  // Norway maple: a dense, round crown; big five-lobed leaves
  maple: {
    crown: { base: 0.28, widest: 0.45, flat: 1.1 },
    trunk: { radius: 0.032, flare: 1.45, lean: 0.04, wander: 0.06, leader: 0.7 },
    levels: broadleaf({ count: [8, 10], angle: [0.7, 1.05] }),
    leaves: { size: 0.065, along: 0.35, per: 95, cards: 3, shape: 'palmate', hue: 0.06, fall: 0.55, litter: 300 },
    twigs: TWIGS, wind: WIND,
    bark: { colour: '#7d7468', pattern: 'fissured', furrows: 40, plates: 0.3 },
  },
  // horse chestnut: a broad dome on low, heavy limbs that dip and turn up at the ends; big seven-fingered leaves
  chestnut: {
    crown: { base: 0.22, widest: 0.4, flat: 1.0 },
    trunk: { radius: 0.036, flare: 1.5, lean: 0.03, wander: 0.05, leader: 0.6 },
    levels: broadleaf({ count: [7, 9], from: 0.32, angle: [1.0, 1.35], rise: 0.38, ratio: 0.48 }, { rise: 0.1 }, { rise: 0.05 }),
    leaves: { size: 0.08, along: 0.5, per: 70, cards: 3, shape: 'compound', hue: 0.05, fall: 0.6, litter: 220 },
    twigs: { ...TWIGS, count: [2, 3] }, wind: WIND,
    bark: { colour: '#7a6e62', pattern: 'scaly', furrows: 22, plates: 0.6 },
  },
  // oak: splits low into great crooked limbs, a broad, uneven crown; lobed leaves; deeply furrowed dark bark
  oak: {
    crown: { base: 0.25, widest: 0.45, flat: 1.25 },
    trunk: { radius: 0.042, flare: 1.6, lean: 0.06, wander: 0.12, leader: 0.45 },
    levels: broadleaf({ count: [5, 7], from: 0.6, to: 1, angle: [0.6, 1.25], wander: 0.2, ratio: 0.55, rise: 0.1 }, { wander: 0.24, angle: [0.6, 1.2] }, { wander: 0.3 }),
    leaves: { size: 0.06, along: 0.45, per: 90, cards: 3, shape: 'lobed', hue: 0.05, fall: 0.35, litter: 220 },
    twigs: { ...TWIGS, angle: [0.7, 1.3] }, wind: WIND,
    bark: { colour: '#5f564d', pattern: 'fissured', furrows: 18, plates: 0.8 },
  },
  // London plane: tall and broad, bark peeling in patches of cream, olive and grey; big maple-like leaves
  plane: {
    crown: { base: 0.3, widest: 0.5, flat: 1.15 },
    trunk: { radius: 0.03, flare: 1.4, lean: 0.03, wander: 0.07, leader: 0.6 },
    levels: broadleaf({ count: [7, 9], angle: [0.6, 1.0], ratio: 0.45 }, { wander: 0.18 }),
    leaves: { size: 0.07, along: 0.45, per: 80, cards: 3, shape: 'palmate', hue: 0.05, fall: 0.45, litter: 260 },
    twigs: TWIGS, wind: WIND,
    bark: { colour: '#a5a083', pattern: 'plane' },
  },
  // beech: a broad, dense dome, branches reaching out level; smooth grey bark; neat oval leaves that turn copper
  beech: {
    crown: { base: 0.2, widest: 0.42, flat: 1.0 },
    trunk: { radius: 0.03, flare: 1.4, lean: 0.02, wander: 0.04, leader: 0.65 },
    levels: broadleaf({ count: [10, 13], angle: [0.95, 1.3], rise: 0.15 }, { angle: [0.6, 1.0] }, { rise: -0.12 }),
    leaves: { size: 0.055, along: 0.3, per: 115, cards: 3, shape: 'oval', hue: 0.04, fall: 0.4, litter: 300 },
    twigs: TWIGS, wind: WIND,
    bark: { colour: '#a3a49f', pattern: 'smooth' },
  },
  // elm: a vase, limbs climbing steeply then spreading, widest high up
  elm: {
    crown: { base: 0.3, widest: 0.68, flat: 1.4 },
    trunk: { radius: 0.03, flare: 1.4, lean: 0.03, wander: 0.05, leader: 0.45 },
    levels: broadleaf({ count: [6, 8], from: 0.7, to: 1, angle: [0.35, 0.65], ratio: 0.55, rise: 0.05 }, { angle: [0.5, 0.9] }, { rise: -0.15 }),
    leaves: { size: 0.055, along: 0.35, per: 100, cards: 3, shape: 'oval', hue: 0.05, fall: 0.5, litter: 260 },
    twigs: TWIGS, wind: WIND,
    bark: { colour: '#776c60', pattern: 'fissured', furrows: 30, plates: 0.6 },
  },
  // ash: an open, airy crown of upswept branches; long feathery leaves of paired leaflets
  ash: {
    crown: { base: 0.35, widest: 0.5, flat: 1.2 },
    trunk: { radius: 0.028, flare: 1.4, lean: 0.03, wander: 0.05, leader: 0.75 },
    levels: broadleaf({ count: [7, 9], angle: [0.55, 0.9], rise: 0.3 }, { count: [3, 5], rise: 0.12 }, { count: [2, 3], rise: 0.05 }),
    leaves: { size: 0.07, along: 0.5, per: 60, cards: 3, shape: 'pinnate', hue: 0.04, fall: 0.6, litter: 200 },
    twigs: { ...TWIGS, count: [2, 3] }, wind: WIND,
    bark: { colour: '#8e8a80', pattern: 'fissured', furrows: 44, plates: 0.2 },
  },
  // hornbeam: a neat oval crown, a fluted grey trunk; small toothed oval leaves
  hornbeam: {
    crown: { base: 0.22, widest: 0.42, flat: 1.1 },
    trunk: { radius: 0.03, flare: 1.35, lean: 0.03, wander: 0.07, leader: 0.6 },
    levels: broadleaf({ count: [9, 12], angle: [0.65, 1.0] }),
    leaves: { size: 0.055, along: 0.3, per: 115, cards: 3, shape: 'oval', hue: 0.04, fall: 0.45, litter: 260 },
    twigs: TWIGS, wind: WIND,
    bark: { colour: '#8f918c', pattern: 'smooth' },
  },
  // robinia (false acacia): an open, irregular crown on twisting limbs; small leaflets; deeply furrowed bark
  robinia: {
    crown: { base: 0.38, widest: 0.5, flat: 1.4 },
    trunk: { radius: 0.03, flare: 1.4, lean: 0.07, wander: 0.12, leader: 0.6 },
    levels: broadleaf({ count: [6, 8], angle: [0.5, 1.0], wander: 0.18 }, { wander: 0.22 }, { count: [2, 3], wander: 0.26 }),
    leaves: { size: 0.065, along: 0.45, per: 65, cards: 3, shape: 'pinnate', hue: 0.05, fall: 0.6, litter: 200 },
    twigs: TWIGS, wind: WIND,
    bark: { colour: '#7b6e60', pattern: 'fissured', furrows: 16, plates: 0.9 },
  },
  // walnut: a broad, rounded crown of few, stout branches; big leaves of paired leaflets; pale silvery bark
  walnut: {
    crown: { base: 0.3, widest: 0.45, flat: 1.0 },
    trunk: { radius: 0.035, flare: 1.4, lean: 0.04, wander: 0.08, leader: 0.5 },
    levels: broadleaf({ count: [5, 7], from: 0.6, to: 1, angle: [0.7, 1.15], ratio: 0.52 }, { count: [3, 5] }, { count: [2, 3] }),
    leaves: { size: 0.08, along: 0.5, per: 60, cards: 3, shape: 'pinnate', hue: 0.04, fall: 0.6, litter: 180 },
    twigs: { ...TWIGS, count: [2, 3] }, wind: WIND,
    bark: { colour: '#a7a39a', pattern: 'fissured', furrows: 22, plates: 0.4 },
  },
  // weeping willow: a broad crown whose long thin twigs hang down like curtains; narrow leaves
  willow: {
    crown: { base: 0.28, widest: 0.55, flat: 1.0 },
    trunk: { radius: 0.04, flare: 1.5, lean: 0.06, wander: 0.08, leader: 0.45 },
    levels: [
      { count: [6, 8], from: 0.7, to: 1, angle: [0.5, 0.95], reach: [0.75, 1], ratio: 0.55, rise: 0.25, wander: 0.12 },
      { count: [5, 7], from: 0.25, to: 1, angle: [0.6, 1.1], reach: [0.6, 0.9], ratio: 0.5, rise: -0.1, wander: 0.14 },
      { count: [5, 7], from: 0.15, to: 1, angle: [2.0, 2.6], reach: [0.8, 1], length: [0.3, 0.55], ratio: 0.4, rise: -0.1, wander: 0.03, hang: true },
    ],
    leaves: { size: 0.04, along: 0.05, per: 60, cards: 2, shape: 'narrow', hue: 0.04, fall: 0.35, litter: 220, inner: 0.2 },
    twigs: { ...TWIGS, count: [1, 2] }, wind: { sway: 0.02, flutter: 0.009, speed: 0.75 },
    bark: { colour: '#7a7062', pattern: 'fissured', furrows: 24, plates: 0.7 },
  },
  // ginkgo: slender and irregular when young, a few branches standing out; fan-shaped leaves that turn butter-yellow
  ginkgo: {
    crown: { base: 0.25, widest: 0.4, flat: 1.4 },
    trunk: { radius: 0.026, flare: 1.3, lean: 0.03, wander: 0.05, leader: 0.9 },
    levels: broadleaf({ count: [7, 10], angle: [0.7, 1.2], rise: 0.1, ratio: 0.36 }, { count: [3, 4], angle: [0.4, 0.8] }, { count: [2, 3] }),
    leaves: { size: 0.06, along: 0.25, per: 90, cards: 3, shape: 'fan', hue: 0.03, fall: 0.3, litter: 260 },
    twigs: { ...TWIGS, count: [2, 3] }, wind: WIND,
    bark: { colour: '#8a8278', pattern: 'fissured', furrows: 28, plates: 0.4 },
  },
  // Lombardy poplar: a tall, narrow column of branches swept steeply up along the stem
  poplar: {
    crown: { base: 0.08, widest: 0.35, flat: 1.6 },
    trunk: { radius: 0.022, flare: 1.4, lean: 0.01, wander: 0.03, leader: 0.97 },
    levels: broadleaf({ count: [18, 24], from: 0.1, to: 0.95, angle: [0.25, 0.5], reach: [0.85, 1], ratio: 0.35, rise: 0.35 }, { count: [3, 4], angle: [0.3, 0.6], rise: 0.2 }, { count: [2, 3], angle: [0.35, 0.7] }),
    leaves: { size: 0.035, along: 0.3, per: 160, cards: 3, shape: 'heart', hue: 0.05, fall: 0.5, litter: 160 },
    twigs: { ...TWIGS, length: [0.02, 0.04] }, wind: { sway: 0.01, flutter: 0.009, speed: 0.9 },
    bark: { colour: '#8d8a7e', pattern: 'fissured', furrows: 30, plates: 0.4 },
  },
  // birch: slender, a white trunk marked black, fine branches whose tips hang; small leaves that flicker
  birch: {
    crown: { base: 0.3, widest: 0.45, flat: 1.4 },
    trunk: { radius: 0.02, flare: 1.2, lean: 0.05, wander: 0.06, leader: 0.92 },
    levels: broadleaf({ count: [10, 13], angle: [0.6, 1.0], ratio: 0.36, rise: 0.12 }, { count: [3, 5], angle: [0.6, 1.1], rise: -0.12, wander: 0.16 }, { count: [3, 4], rise: -0.35, wander: 0.18 }),
    leaves: { size: 0.045, along: 0.3, per: 120, cards: 3, shape: 'small', hue: 0.04, fall: 0.5, litter: 260 },
    twigs: { count: [4, 6], angle: [1.6, 2.4], length: [0.03, 0.06] }, wind: { sway: 0.016, flutter: 0.01, speed: 0.9 },
    bark: { colour: '#ece6da', pattern: 'birch' },
  },
  // a fruit tree (apple, pear): small, a short trunk that splits into a broad, open, crooked crown
  fruit: {
    crown: { base: 0.3, widest: 0.5, flat: 1.15 },
    trunk: { radius: 0.05, flare: 1.35, lean: 0.08, wander: 0.12, leader: 0.4 },
    levels: broadleaf({ count: [4, 6], from: 0.7, to: 1, angle: [0.6, 1.1], wander: 0.2, ratio: 0.6 }, { wander: 0.22 }, { count: [2, 4], wander: 0.26 }),
    leaves: { size: 0.09, along: 0.3, per: 60, cards: 3, shape: 'oval', hue: 0.05, fall: 0.5, litter: 160 },
    twigs: { ...TWIGS, length: [0.05, 0.1] }, wind: WIND,
    bark: { colour: '#6e6256', pattern: 'scaly', furrows: 24, plates: 0.6 },
  },
  // cherry: small and spreading, a glossy red-brown bark banded across; oval leaves, pink blossom in spring
  cherry: {
    crown: { base: 0.3, widest: 0.5, flat: 1.1 },
    trunk: { radius: 0.045, flare: 1.3, lean: 0.05, wander: 0.08, leader: 0.45 },
    levels: broadleaf({ count: [5, 7], from: 0.65, to: 1, angle: [0.6, 1.0], ratio: 0.58 }, { wander: 0.16 }, { count: [2, 4] }),
    leaves: { size: 0.09, along: 0.3, per: 65, cards: 3, shape: 'oval', hue: 0.05, fall: 0.45, litter: 170 },
    twigs: { ...TWIGS, length: [0.05, 0.1] }, wind: WIND,
    bark: { colour: '#7d4a3a', pattern: 'cherry' },
  },
  // rowan: small and oval, upswept branches, feathery leaves, red berries in autumn
  rowan: {
    crown: { base: 0.3, widest: 0.45, flat: 1.2 },
    trunk: { radius: 0.035, flare: 1.3, lean: 0.04, wander: 0.07, leader: 0.6 },
    levels: broadleaf({ count: [6, 8], angle: [0.5, 0.85], rise: 0.25 }, { count: [3, 4] }, { count: [2, 3] }),
    leaves: { size: 0.085, along: 0.4, per: 55, cards: 3, shape: 'pinnate', hue: 0.05, fall: 0.45, litter: 150 },
    twigs: { ...TWIGS, length: [0.05, 0.09] }, wind: WIND,
    bark: { colour: '#8a8278', pattern: 'smooth' },
  },
  // Scots pine: a tall bare stem, orange-red higher up, under a high, flat-topped, uneven crown of needle tufts
  pine: {
    evergreen: true,
    crown: { base: 0.58, widest: 0.4, flat: 0.7 },
    trunk: { radius: 0.025, flare: 1.3, lean: 0.06, wander: 0.08, leader: 0.9 },
    levels: [
      { count: [5, 8], from: 0.66, to: 1, angle: [0.9, 1.5], reach: [0.75, 1], ratio: 0.5, rise: 0.3, wander: 0.22 },
      { count: [3, 4], from: 0.4, to: 0.95, angle: [0.7, 1.2], reach: [0.5, 0.85], ratio: 0.6, rise: 0.25, wander: 0.22 },
    ],
    leaves: { size: 0.05, along: 0.6, per: 170, cards: 3, shape: 'needles', hue: 0.03, fall: 0, litter: 0, from: 1, inner: 0.35, alongInner: 0.7, clump: 1 },
    wind: STIFF,
    bark: { colour: '#8a5a3e', pattern: 'scaly', furrows: 20, plates: 0.9 },
  },
  // Norway spruce: a narrow cone from near the ground to a pointed top, whorls of branches drooping and curving up
  spruce: {
    evergreen: true,
    crown: { base: 0.06, shape: 'cone', taper: 1.3, width: 0.48 },
    trunk: { radius: 0.022, flare: 1.4, lean: 0.01, wander: 0.02, leader: 1.0 },
    levels: [
      { count: [52, 64], whorl: 4, from: 0.06, to: 0.97, angle: [1.45, 1.75], reach: [0.9, 1], ratio: 0.32, rise: 0.1, wander: 0.03 },
      { count: [4, 6], from: 0.2, to: 0.95, angle: [0.8, 1.3], reach: [0.35, 0.6], ratio: 0.55, rise: -0.15, wander: 0.08 },
    ],
    leaves: { size: 0.034, along: 0.1, per: 170, cards: 2, shape: 'short', hue: 0.02, fall: 0, litter: 0, from: 1, inner: 0.7, alongInner: 0.25, clump: 1 },
    wind: STIFF,
    bark: { colour: '#6e5444', pattern: 'scaly', furrows: 26, plates: 0.8 },
  },
  // thuja: a narrow, dense cone of upright flat sprays, right to the ground
  thuja: {
    evergreen: true,
    crown: { base: 0.03, shape: 'cone', taper: 0.8 },
    trunk: { radius: 0.03, flare: 1.3, lean: 0.01, wander: 0.02, leader: 0.95 },
    levels: [
      { count: [30, 38], whorl: 3, from: 0.04, to: 0.96, angle: [0.55, 0.9], reach: [0.85, 1], ratio: 0.4, rise: 0.25, wander: 0.06 },
      { count: [3, 5], from: 0.2, to: 0.95, angle: [0.4, 0.8], reach: [0.5, 0.8], ratio: 0.55, rise: 0.15, wander: 0.08 },
    ],
    leaves: { size: 0.04, along: 0.1, per: 190, cards: 2, shape: 'scales', hue: 0.03, fall: 0, litter: 0, from: 1, inner: 0.9, alongInner: 0.2, clump: 1 },
    wind: STIFF,
    bark: { colour: '#7a5240', pattern: 'fissured', furrows: 40, plates: 0.2 },
  },
  // yew: a broad, dense, dark cone on a short, fluted, red-brown trunk
  yew: {
    evergreen: true,
    crown: { base: 0.08, shape: 'cone', taper: 0.75, width: 0.72 },
    trunk: { radius: 0.05, flare: 1.4, lean: 0.04, wander: 0.06, leader: 0.75 },
    levels: [
      { count: [22, 28], whorl: 3, from: 0.1, to: 1, angle: [0.85, 1.3], reach: [0.85, 1], ratio: 0.4, rise: 0.2, wander: 0.1 },
      { count: [4, 6], from: 0.2, to: 0.95, angle: [0.6, 1.1], reach: [0.5, 0.8], ratio: 0.55, rise: 0.05, wander: 0.12 },
    ],
    leaves: { size: 0.045, along: 0.1, per: 160, cards: 2, shape: 'flat', hue: 0.02, fall: 0, litter: 0, from: 1, inner: 0.8, alongInner: 0.2, clump: 1 },
    wind: STIFF,
    bark: { colour: '#8a5440', pattern: 'scaly', furrows: 28, plates: 0.5 },
  },
};
// the red-leaved trees of Superkilen's Red Square grow as their green cousins do: a purple-leaf plum as a cherry, the
// Crimson King as a Norway maple, the copper beech as a beech (only their leaves differ: assets/trees.js)
TREE_FORMS.plum = { ...TREE_FORMS.cherry, bark: { colour: '#5a3a36', pattern: 'cherry' } };
TREE_FORMS.redmaple = TREE_FORMS.maple;
TREE_FORMS.copperbeech = TREE_FORMS.beech;
