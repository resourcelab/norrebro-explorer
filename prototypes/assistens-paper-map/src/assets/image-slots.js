/**
 * Canonical names of the optional image slots (assets/img/<slot>.webp or .png). The build copies whichever files
 * are present into dist/img/ and lists them in dist/img/manifest.json; the runtime loader (images.js) fetches only
 * those files. A missing slot keeps the procedural drawing.
 */

export const IMAGE_SLOTS = [
  'facade-brick', 'facade-plaster',
  'shop-food', 'shop-shop', 'shop-everyday', 'shop-culture', 'shop-school',
  'church-brick', 'church-copper',
  'leaf-linden', 'leaf-chestnut', 'leaf-beech', 'leaf-maple', 'leaf-poplar', 'leaf-yew',
  'bark',
  'walker-1', 'walker-2', 'walker-3',
  'bench', 'grave', 'notable-grave', 'critter',
  'ground-asphalt', 'ground-pavers', 'ground-cobbles', 'ground-lawn', 'ground-grit',
];

export const SLOT_SET = new Set(IMAGE_SLOTS);

/** Town-house walls: bare brick (red or yellow) vs painted plaster and the other non-brick kinds. */
export const facadeSlot = (look) => (look?.brick ? 'facade-brick' : 'facade-plaster');

/** Shopfront overlay for a shop group (core/plan/shops.js); unknown groups use the generic shop overlay. */
export const shopSlot = (group) => (SLOT_SET.has(`shop-${group}`) ? `shop-${group}` : 'shop-shop');

/** Leaf cluster for a named species, or null when that species has no slot (procedural leaf of its shape). */
export const leafSlot = (species) => (SLOT_SET.has(`leaf-${species}`) ? `leaf-${species}` : null);

/** Ground close-up tile: asphalt, pavers, cobbles, lawn, grit. */
export const groundSlot = (kind) => (SLOT_SET.has(`ground-${kind}`) ? `ground-${kind}` : null);

/**
 * Printed walker cut-out for a character. walker-1 is the default; walker-2 / walker-3, when present, dress the
 * girl/grandma and the boy/kid/granddad. Missing variants fall back to walker-1, then to the 3D paper model.
 */
const WALKER_SLOT = {
  local: 'walker-1', mum: 'walker-1', dad: 'walker-1',
  girl: 'walker-2', grandma: 'walker-2',
  boy: 'walker-3', kid: 'walker-3', granddad: 'walker-3',
};
export const walkerSlot = (id) => WALKER_SLOT[id] ?? 'walker-1';
