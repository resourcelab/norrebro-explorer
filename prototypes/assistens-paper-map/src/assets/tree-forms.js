/**
 * How a tree grows, as data: the form a style grows a real 3D tree from (src/styles/papercraft/pieces/tree3d.js).
 * Lengths are shares of the tree's height; angles are radians. The colours are the trees' looks (trees.js).
 *
 *   crown    the envelope the branches grow to fill: base (where the crown starts), width (its widest, across),
 *            widest (how far up it is widest, 0 at the base, 1 at the top), flat (1 = round, less = flatter top)
 *   trunk    the stem: radius, flare at the foot, lean, wander (how much it bends), leader (it runs on up through the
 *            crown, as a linden's does, rather than splitting)
 *   levels   each order of branches, trunk-side first: count [min, max] children, where along the parent they start
 *            [from, to], angle from the parent [min, max], reach (how far toward the crown's edge they grow),
 *            ratio (child radius / parent radius), rise (bends up; negative droops), wander
 *   leaves   clusters on the outer branches: size (of a cluster), along (how far out on a twig they begin), per
 *            (clusters per unit of twig), cards (crossed leaf cards per cluster), shape (the leaf drawn), hue
 *            (how much the leaves vary), fall (share already fallen in autumn), litter (fallen leaves round the foot)
 *   twigs    the fine twigs on the outer branches, seen when the leaves are gone (autumn, winter): count per branch,
 *            angle, length (share of the height)
 *   wind     how the tree sways: sway (of the crown, a share of the height), flutter (of the leaves), speed
 *   bark     the bark's colour and its pattern: furrows (vertical fissures), plates
 */
export const TREE_FORMS = {
  linden: {
    crown: { base: 0.32, width: 0.62, widest: 0.36, flat: 1.35 },
    trunk: { radius: 0.03, flare: 1.5, lean: 0.03, wander: 0.05, leader: 0.82 },
    levels: [
      { count: [9, 12], from: 0.34, to: 0.92, angle: [0.85, 1.15], reach: [0.82, 1], ratio: 0.42, rise: 0.22, wander: 0.08 },
      { count: [4, 6], from: 0.2, to: 0.95, angle: [0.5, 0.9], reach: [0.75, 1], ratio: 0.55, rise: 0.06, wander: 0.14 },
      { count: [3, 4], from: 0.25, to: 0.95, angle: [0.55, 1.0], reach: [0.6, 0.95], ratio: 0.6, rise: -0.06, wander: 0.2 },
    ],
    leaves: { size: 0.06, along: 0.4, per: 105, cards: 3, shape: 'heart', hue: 0.05, fall: 0.55, litter: 320 },
    twigs: { count: [3, 5], angle: [0.45, 0.95], length: [0.035, 0.07] },
    wind: { sway: 0.012, flutter: 0.006, speed: 0.8 },
    bark: { colour: '#9b968e', furrows: 34, plates: 0.45 }, // grey, finely fissured
  },
};
