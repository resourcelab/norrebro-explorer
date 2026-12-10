/**
 * The people you walk as, as data: how each character is dressed (LOOKS, for every style) and the figure the 3D
 * people are built on (FIGURE). Who they are (name, size, colour) is src/data/characters.js.
 *
 *   LOOKS[id]
 *     coat, trousers, shoes, skin, hair  colours
 *     hairStyle  short | long | pigtails | bun | none (a bald crown under a cap)
 *     hat        beanie | bobble | cap | flatcap | beret | none, in hatColour
 *     scarf      a colour, or null
 *     coatLong   how far below the hips the coat reaches (0 a jacket, 0.3 to the knee)
 *     beard, glasses
 *     carry      tote | backpack | handbag | stick | none, in carryColour
 *
 *     figure     which body (FIGURES): adult (the default) or child
 *     coatStyle  coat (wool, buttoned) | puffer (quilted, zipped, a rolled hood); shoeStyle shoes | boots (rubber)
 *     mittens, reflectors, bobble (the pompom's colour), pocket (the backpack's), cheeks (a child's flush)
 *
 *   FIGURE  a grown-up's body in model units (3.1 tall with a hat: the papercraft walker's height), foot at 0, facing +z:
 *     joints (heights and half-widths), limbs (lengths and radii at each end), head (centre and radii), and how a
 *     child differs (head: a child's head is bigger for its body)
 */
export const SKIN = { light: '#f1d9b8', warm: '#e2bb94', tan: '#c99a70', brown: '#8a5e40' };

export const LOOKS = {
  // the kid: a Danish school kid in December. A quilted puffer with reflector strips, a bobble beanie, mittens,
  // rubber boots and a school backpack (figure: the child's body, FIGURES.child)
  kid: {
    figure: 'child', coat: '#2f7f86', coatStyle: 'puffer', trousers: '#2c3550', shoes: '#e8b93a', shoeStyle: 'boots',
    skin: SKIN.light, hair: '#8a5a32', hairStyle: 'fringe', hat: 'bobble', hatColour: '#e6a733', bobble: '#f2ead8',
    scarf: null, coatLong: 0, mittens: '#d9572e', reflectors: true, carry: 'backpack', carryColour: '#d9572e',
    pocket: '#2c3550', cheeks: '#e8927c',
  },
  local: { coat: '#2c3a5a', trousers: '#2b2a2e', skin: SKIN.light, hair: '#5a3a26', hairStyle: 'short', hat: 'beanie', hatColour: '#d9a33a', scarf: '#b4432f', coatLong: 0.1, carry: 'tote', carryColour: '#e6dcc4' },
  girl: { coat: '#e8b93a', trousers: '#c96a8a', shoes: '#c4523a', skin: SKIN.warm, hair: '#6a3a1e', hairStyle: 'pigtails', hat: 'none', scarf: null, coatLong: 0.15, carry: 'backpack', carryColour: '#6b3f6e' },
  boy: { coat: '#c4523a', trousers: '#2c3a5a', skin: SKIN.light, hair: '#c9a05a', hairStyle: 'short', hat: 'bobble', hatColour: '#2f6b9a', scarf: null, coatLong: 0, carry: 'backpack', carryColour: '#e8b93a' },
  mum: { coat: '#b98a5a', trousers: '#2b2a2e', skin: SKIN.tan, hair: '#3a2216', hairStyle: 'long', hat: 'none', scarf: '#2f6b62', coatLong: 0.3, carry: 'handbag', carryColour: '#6b3a24' },
  dad: { coat: '#4f6b4c', trousers: '#3a4a66', skin: SKIN.brown, hair: '#1e1612', hairStyle: 'short', hat: 'none', scarf: null, coatLong: 0.12, beard: true, carry: 'backpack', carryColour: '#2f3236' },
  grandma: { coat: '#8a7a9a', trousers: '#4a4448', skin: SKIN.light, hair: '#ddd6cc', hairStyle: 'bun', hat: 'beret', hatColour: '#8a2f3a', scarf: '#e6dcc4', coatLong: 0.34, glasses: true, carry: 'handbag', carryColour: '#2f2a2a' },
  granddad: { coat: '#7a5a3a', trousers: '#5a5650', skin: SKIN.warm, hair: '#e8e2d8', hairStyle: 'none', hat: 'flatcap', hatColour: '#6a6a62', scarf: null, coatLong: 0.22, beard: true, glasses: true, carry: 'stick', carryColour: '#5a3a22' },
};

export const FIGURE = {
  hip: { y: 1.56, x: 0.13 }, // the hip joints
  shoulder: { y: 2.42, x: 0.33, out: 0.06 }, // out: how far the arms hang away from the body (radians)
  neck: { y: 2.56, r: 0.066, length: 0.14 },
  head: { y: 2.82, z: 0.01, r: [0.165, 0.2, 0.18] }, // centre, radii (x, y, z)
  thigh: { length: 0.7, r: [0.125, 0.095] },
  shin: { length: 0.76, r: [0.092, 0.07] },
  upperArm: { length: 0.53, r: [0.095, 0.078] },
  forearm: { length: 0.48, r: [0.074, 0.062] },
  // the coat's outline from the hem up, [radius, height]; it is oval in section (wide across, shallow front to back)
  coat: { outline: [[0.29, 1.56], [0.275, 1.88], [0.3, 2.2], [0.31, 2.36], [0.275, 2.46], [0.17, 2.55], [0.1, 2.6]], across: 1.18, deep: 0.72, hem: 1.42, longer: 1.9 },
  stepLength: 1.1, // a stride's step, in model units (a grown-up's; a child's is shorter with its size)
  swing: { thigh: 0.4, knee: 0.7, arm: 0.36, bob: 0.03 }, // how big the walk is
  child: { head: 1.2 }, // a child drawn on this body (size under 0.85): the head this much bigger
};

/**
 * A child of about seven, drawn as a child rather than a small grown-up: 2.3 units tall with a hat (the paper boy's
 * height), about five and a half heads tall, so the head is big for the body; short legs, a round tummy, a short neck;
 * a quick, bouncy walk with short steps and a big arm swing.
 */
export const CHILD = {
  hip: { y: 1.0, x: 0.1 },
  shoulder: { y: 1.62, x: 0.25, out: 0.1 },
  neck: { y: 1.66, r: 0.06, length: 0.1 },
  head: { y: 1.97, z: 0.015, r: [0.19, 0.21, 0.2] },
  thigh: { length: 0.47, r: [0.105, 0.082] },
  shin: { length: 0.47, r: [0.082, 0.066] },
  upperArm: { length: 0.34, r: [0.088, 0.078] },
  forearm: { length: 0.31, r: [0.078, 0.07] },
  coat: { outline: [[0.25, 1.0], [0.255, 1.2], [0.258, 1.38], [0.25, 1.52], [0.225, 1.62], [0.15, 1.68], [0.11, 1.71]], across: 1.14, deep: 0.86, hem: 0.9, longer: 1.2 },
  stepLength: 0.72,
  swing: { thigh: 0.46, knee: 0.85, arm: 0.5, bob: 0.045 },
  child: { head: 1 },
};

export const FIGURES = { adult: FIGURE, child: CHILD };
