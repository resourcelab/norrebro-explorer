/**
 * Trees as they really are: the species and size Copenhagen's street register gives each tree (tools/import-kk.mjs),
 * turned into what a style needs to draw it so a child can tell the chestnut on the corner from the birches by the
 * school: its shape group, a grown height, and how big this one is.
 *
 *   SPECIES[species]  { height (m, grown), crown (crown width / height), shape, label (da · en) }
 *     shape: 'round' (linden, maple...), 'broad' (chestnut, oak, plane), 'column' (poplar), 'slender' (birch),
 *            'small' (fruit, cherry, rowan: low and round), 'cone' (pine, spruce), 'narrow-cone' (thuja, yew)
 *   treeSize(species, crown, planted, r)  this tree's size against the grown height (1 = SPECIES height)
 *   guessSpecies(where, r)                 for trees the register has without a species
 */

export const SPECIES = {
  linden: { height: 18, crown: 0.62, shape: 'round', label: 'Lind · Linden' },
  maple: { height: 15, crown: 0.7, shape: 'round', label: 'Løn · Maple' },
  chestnut: { height: 18, crown: 0.78, shape: 'broad', label: 'Hestekastanje · Horse chestnut' },
  oak: { height: 18, crown: 0.8, shape: 'broad', label: 'Eg · Oak' },
  plane: { height: 22, crown: 0.75, shape: 'broad', label: 'Platan · Plane' },
  beech: { height: 20, crown: 0.75, shape: 'broad', label: 'Bøg · Beech' },
  elm: { height: 18, crown: 0.72, shape: 'round', label: 'Elm · Elm' },
  ash: { height: 20, crown: 0.62, shape: 'round', label: 'Ask · Ash' },
  hornbeam: { height: 12, crown: 0.66, shape: 'round', label: 'Avnbøg · Hornbeam' },
  robinia: { height: 15, crown: 0.6, shape: 'round', label: 'Robinie · Robinia' },
  walnut: { height: 15, crown: 0.8, shape: 'broad', label: 'Valnød · Walnut' },
  willow: { height: 12, crown: 0.9, shape: 'broad', label: 'Pil · Willow' },
  ginkgo: { height: 14, crown: 0.45, shape: 'slender', label: 'Ginkgo · Ginkgo' },
  poplar: { height: 25, crown: 0.28, shape: 'column', label: 'Poppel · Poplar' },
  birch: { height: 15, crown: 0.45, shape: 'slender', label: 'Birk · Birch' },
  fruit: { height: 6, crown: 0.95, shape: 'small', label: 'Frugttræ · Fruit tree' },
  cherry: { height: 7, crown: 0.95, shape: 'small', label: 'Kirsebær · Cherry' },
  rowan: { height: 8, crown: 0.75, shape: 'small', label: 'Røn · Rowan' },
  pine: { height: 14, crown: 0.5, shape: 'cone', label: 'Fyr · Pine' },
  spruce: { height: 16, crown: 0.42, shape: 'cone', label: 'Gran · Spruce' },
  thuja: { height: 8, crown: 0.34, shape: 'narrow-cone', label: 'Thuja · Thuja' },
  yew: { height: 7, crown: 0.6, shape: 'narrow-cone', label: 'Taks · Yew' },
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
 * How big this tree is against its species' grown height: from the register's crown width (m) when it has one, else
 * its planting year (young trees are small), else grown, give or take. Kept between a young tree and a big old one.
 */
export function treeSize(species, crown, planted, r) {
  const S = SPECIES[species] ?? SPECIES.linden;
  let size;
  if (crown) size = crown / (S.height * S.crown);
  else if (planted) size = Math.min(1.1, 0.35 + ((THIS_YEAR - planted) / 40) * 0.65);
  else size = 0.85 + r() * 0.25;
  return Math.max(0.3, Math.min(1.35, size));
}
