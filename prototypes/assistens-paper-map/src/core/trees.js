/**
 * Trees as they really are: the species and size Copenhagen's street register gives each tree (tools/import-kk.mjs),
 * turned into what a style needs to draw it so a child can tell the chestnut on the corner from the birches by the
 * school: its shape group, a grown height, and how big this one is.
 *
 *   SPECIES[species]  { height (m, grown), crown (crown width / height), pace (years to grow most of the way: a
 *                     poplar shoots up, a yew takes a lifetime), shape, label (da · en) }
 *     shape: 'round' (linden, maple...), 'broad' (chestnut, oak, plane), 'column' (poplar), 'slender' (birch),
 *            'small' (fruit, cherry, rowan: low and round), 'cone' (pine, spruce), 'narrow-cone' (thuja, yew)
 *   treeSize(species, crown, planted, r)  this tree's size against the grown height (1 = SPECIES height)
 *   guessSpecies(where, r)                 for trees the register has without a species
 */

export const SPECIES = {
  linden: { height: 18, crown: 0.62, pace: 22, shape: 'round', label: 'Lind · Linden' },
  maple: { height: 15, crown: 0.7, pace: 18, shape: 'round', label: 'Løn · Maple' },
  chestnut: { height: 18, crown: 0.78, pace: 22, shape: 'broad', label: 'Hestekastanje · Horse chestnut' },
  oak: { height: 18, crown: 0.8, pace: 35, shape: 'broad', label: 'Eg · Oak' },
  plane: { height: 22, crown: 0.75, pace: 25, shape: 'broad', label: 'Platan · Plane' },
  beech: { height: 20, crown: 0.75, pace: 35, shape: 'broad', label: 'Bøg · Beech' },
  elm: { height: 18, crown: 0.72, pace: 22, shape: 'round', label: 'Elm · Elm' },
  ash: { height: 20, crown: 0.62, pace: 20, shape: 'round', label: 'Ask · Ash' },
  hornbeam: { height: 12, crown: 0.66, pace: 25, shape: 'round', label: 'Avnbøg · Hornbeam' },
  robinia: { height: 15, crown: 0.6, pace: 15, shape: 'round', label: 'Robinie · Robinia' },
  walnut: { height: 15, crown: 0.8, pace: 25, shape: 'broad', label: 'Valnød · Walnut' },
  willow: { height: 12, crown: 0.9, pace: 10, shape: 'broad', label: 'Pil · Willow' },
  ginkgo: { height: 14, crown: 0.45, pace: 30, shape: 'slender', label: 'Ginkgo · Ginkgo' },
  poplar: { height: 25, crown: 0.28, pace: 12, shape: 'column', label: 'Poppel · Poplar' },
  birch: { height: 15, crown: 0.45, pace: 12, shape: 'slender', label: 'Birk · Birch' },
  fruit: { height: 6, crown: 0.95, pace: 12, shape: 'small', label: 'Frugttræ · Fruit tree' },
  cherry: { height: 7, crown: 0.95, pace: 12, shape: 'small', label: 'Kirsebær · Cherry' },
  rowan: { height: 8, crown: 0.75, pace: 12, shape: 'small', label: 'Røn · Rowan' },
  pine: { height: 14, crown: 0.5, pace: 22, shape: 'cone', label: 'Fyr · Pine' },
  spruce: { height: 16, crown: 0.42, pace: 20, shape: 'cone', label: 'Gran · Spruce' },
  thuja: { height: 8, crown: 0.34, pace: 18, shape: 'narrow-cone', label: 'Thuja · Thuja' },
  yew: { height: 7, crown: 0.6, pace: 40, shape: 'narrow-cone', label: 'Taks · Yew' },
};

/** What the trees the register leaves unnamed most likely are, by where they stand (its own counts round here). */
const LIKELY = {
  street: ['linden', 'linden', 'linden', 'maple', 'chestnut', 'cherry', 'robinia'],
  park: ['linden', 'linden', 'maple', 'chestnut', 'birch', 'oak', 'poplar', 'fruit'],
  cemetery: ['linden', 'linden', 'linden', 'maple', 'chestnut', 'elm', 'ash', 'beech', 'yew', 'thuja'],
};
export const guessSpecies = (where, r) => { const list = LIKELY[where] ?? LIKELY.park; return list[Math.floor(r() * list.length)]; };

/** Now (the register's planting years count from it). */
const THIS_YEAR = 2026;

/**
 * How big this tree is against its species' grown height (1 = SPECIES height):
 *   - from the register's crown width (m) when it has one;
 *   - else from its planting year: trees grow fast while young and slow down as they near their grown height
 *     (1 - e^(-age / pace)), so a 25-year-old linden on the street is about two thirds grown, 12 m;
 *   - else the size of a typical tree in the register (most were planted round 2000), give or take.
 * Kept between a sapling and a big old tree.
 */
export function treeSize(species, crown, planted, r) {
  const S = SPECIES[species] ?? SPECIES.linden;
  let size;
  if (crown) size = crown / (S.height * S.crown);
  else if (planted) size = 1.08 * (1 - Math.exp(-Math.max(0, THIS_YEAR - planted + 2) / S.pace)) ** 1.2; // planted at ~2 years
  else size = 0.55 + r() * 0.35;
  return Math.max(0.25, Math.min(1.35, size));
}
