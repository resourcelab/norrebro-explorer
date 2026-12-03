/**
 * The walker: a small 3D paper model that reads from every side. Every body part is a front card with a profile card
 * standing behind it; legs and arms swing on hip and shoulder pivots with the distance walked. Faces +z, as the
 * harness expects. There are several people to walk as (src/data/characters.js); LOOKS says how each is dressed:
 *   coat, coatSide, trousers, shoes, skin, hair  colours
 *   hairStyle  short | long | pigtails | bun | none (a bald crown under a cap)
 *   hat        beanie | bobble | cap | flatcap | beret | none, in hatColour
 *   scarf      a colour, or null
 *   coatLong   how far below the hips the coat reaches (0 a jacket, 0.3 to the knee)
 *   beard, glasses
 *   carry      tote | backpack | handbag | stick | none, in carryColour
 * A child is the same model smaller (the character's size).
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';
import { characterById } from '../../../data/characters.js';

const D = P2.draw2;
const PROFILE = -Math.PI / 2; // a profile card: its +x points forward (+z)
const DROP = 0.32; // units the hair cards reach below the chin (long hair, pigtails)
const SKIN = { light: '#f1d9b8', warm: '#e2bb94', tan: '#c99a70', brown: '#8a5e40' };

export const LOOKS = {
  local: { coat: '#2c3a5a', trousers: '#2b2a2e', skin: SKIN.light, hair: '#5a3a26', hairStyle: 'short', hat: 'beanie', hatColour: '#d9a33a', scarf: '#b4432f', coatLong: 0.1, carry: 'tote', carryColour: '#e6dcc4' },
  girl: { coat: '#e8b93a', trousers: '#c96a8a', shoes: '#c4523a', skin: SKIN.warm, hair: '#6a3a1e', hairStyle: 'pigtails', hat: 'none', scarf: null, coatLong: 0.15, carry: 'backpack', carryColour: '#6b3f6e' },
  boy: { coat: '#c4523a', trousers: '#2c3a5a', skin: SKIN.light, hair: '#c9a05a', hairStyle: 'short', hat: 'bobble', hatColour: '#2f6b9a', scarf: null, coatLong: 0, carry: 'backpack', carryColour: '#e8b93a' },
  mum: { coat: '#b98a5a', trousers: '#2b2a2e', skin: SKIN.tan, hair: '#3a2216', hairStyle: 'long', hat: 'none', scarf: '#2f6b62', coatLong: 0.3, carry: 'handbag', carryColour: '#6b3a24' },
  dad: { coat: '#4f6b4c', trousers: '#3a4a66', skin: SKIN.brown, hair: '#1e1612', hairStyle: 'short', hat: 'none', scarf: null, coatLong: 0.12, beard: true, carry: 'backpack', carryColour: '#2f3236' },
  grandma: { coat: '#8a7a9a', trousers: '#4a4448', skin: SKIN.light, hair: '#ddd6cc', hairStyle: 'bun', hat: 'beret', hatColour: '#8a2f3a', scarf: '#e6dcc4', coatLong: 0.34, glasses: true, carry: 'handbag', carryColour: '#2f2a2a' },
  granddad: { coat: '#7a5a3a', trousers: '#5a5650', skin: SKIN.warm, hair: '#e8e2d8', hairStyle: 'none', hat: 'flatcap', hatColour: '#6a6a62', scarf: null, coatLong: 0.22, beard: true, glasses: true, carry: 'stick', carryColour: '#5a3a22' },
};

/**
 * @param id a character id (src/data/characters.js)
 * @returns a THREE.Group standing on y = 0, with userData.stride(walked, gait) to swing its limbs
 */
export function createWalker(H, id = 'local') {
  const who = characterById(id);
  const c = { shoes: '#1e1a18', ...LOOKS[who.id] ?? LOOKS.local };
  c.coatSide = P2.shade(c.coat, -0.1);
  const g = new H.THREE.Group();
  const body = new H.THREE.Group();
  body.scale.setScalar(who.size);
  g.add(body);

  const card = ([pts, paint], seed, { x = 0, y = 0, z = 0, ry = 0, parent = body, back = 'mirror' } = {}) => {
    const m = makeCard(pts, { paint, paper: H.paper, thickness: 0.05, edgeWidth: 0.04, pxPerUnit: 64, seed, back, folds: [] });
    m.position.set(x, y, z);
    m.rotation.y = ry;
    parent.add(m);
    return m;
  };
  const plain = (col) => (P) => {
    P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.1), 0.5);
    P.felt();
    P.innerShade(P2.shade(col, -0.5), { alpha: 0.25, blurPx: 8 });
  };

  // legs: a front + a profile card per leg, hanging from a hip pivot
  const legs = [-0.12, 0.12].map((x, i) => {
    const hip = new H.THREE.Group();
    hip.position.set(x, 0.95, 0);
    body.add(hip);
    const leg = (col, shoe) => P2.drawnPiece((gg, ink) => {
      gg.fillStyle = ink(col);
      D.rect(gg, -0.1, 0.18, 0.2, 0.8, 0.05);
      gg.fillStyle = ink(c.shoes);
      D.rect(gg, -0.12, 0, shoe, c.shoes === '#1e1a18' ? 0.22 : 0.34, 0.07); // coloured shoes: rubber boots
    }, { w: 0.45, h: 1.0, name: 'leg' });
    card(leg(c.trousers, 0.24), 310 + i, { y: -0.97, parent: hip });
    card(leg(P2.shade(c.trousers, -0.08), 0.34), 320 + i, { y: -0.97, z: -0.2, ry: PROFILE, parent: hip });
    return hip;
  });

  // the coat, front (scarf, buttons, a pocket, the straps of what is carried) and side
  const up = c.coatLong; // drawn from the hem up (y = 0); the cards stand this much lower
  const coatH = 1.32 + up;
  card(P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(c.coat);
    D.rect(gg, -0.4 - up * 0.2, 0, 0.8 + up * 0.4, coatH, 0.2);
    gg.fillStyle = ink(P2.shade(c.coat, -0.28), 'print');
    D.rect(gg, -0.015, 0.02, 0.03, coatH - 0.3); // the front edge
    for (const y of [0.4, 0.65, 0.9]) D.ell(gg, -0.09, y + up, 0.03, 0.03); // buttons
    D.rect(gg, -0.3, 0.3 + up, 0.2, 0.05); // a pocket
    if (c.carry === 'backpack') { gg.fillStyle = ink(P2.shade(c.carryColour, -0.15), 'print'); for (const x of [-0.28, 0.2]) D.rect(gg, x, 0.55 + up, 0.08, 0.75); }
    if (c.scarf) {
      gg.fillStyle = ink(c.scarf);
      D.rect(gg, -0.3, 1.08 + up, 0.6, 0.22, 0.08);
      D.rect(gg, 0.06, 0.55 + up, 0.16, 0.6, 0.04);
      gg.fillStyle = ink(P2.shade(c.scarf, 0.35), 'print');
      D.rect(gg, 0.06, 0.62 + up, 0.16, 0.04);
      D.rect(gg, 0.06, 0.74 + up, 0.16, 0.04);
    } else {
      gg.fillStyle = ink(P2.shade(c.coat, -0.2)); // a collar
      D.poly(gg, [[-0.26, 1.3], [0, 1.12], [0.26, 1.3], [0.18, 1.32], [0, 1.2], [-0.18, 1.32]].map(([x, y]) => [x, y + up]));
    }
  }, { w: 0.9 + up * 0.4, h: coatH + 0.05, name: 'coat' }), 301, { y: 0.7 - up, back: plain(P2.shade(c.coat, -0.06)) });
  card(P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(c.coatSide);
    D.rect(gg, -0.24, 0.04, 0.48, coatH - 0.04, 0.18);
    if (c.scarf) { gg.fillStyle = ink(c.scarf); D.rect(gg, -0.2, 1.06 + up, 0.4, 0.2, 0.06); }
    gg.fillStyle = ink(P2.shade(c.coat, -0.35), 'print');
    D.rect(gg, -0.02, 0.05, 0.04, coatH - 0.32);
  }, { w: 0.55, h: coatH + 0.05, name: 'coat side' }), 302, { y: 0.72 - up, z: -0.27, ry: PROFILE });

  // what they carry on their back: a backpack, seen from behind and the side
  if (c.carry === 'backpack') {
    const bag = c.carryColour;
    card(P2.drawnPiece((gg, ink) => {
      gg.fillStyle = ink(bag);
      D.rect(gg, -0.3, 0, 0.6, 0.72, 0.14);
      gg.fillStyle = ink(P2.shade(bag, -0.2));
      D.rect(gg, -0.24, 0.06, 0.48, 0.3, 0.08); // the front pocket
      gg.fillStyle = ink('#e6dcc4', 'print');
      D.rect(gg, -0.12, 0.3, 0.24, 0.03); // its zip
      gg.fillStyle = ink('#f3e2a0', 'print');
      D.rect(gg, 0.12, 0.12, 0.08, 0.08, 0.02); // a reflector
    }, { w: 0.65, h: 0.75, name: 'backpack' }), 360, { y: 1.12, z: -0.56, ry: Math.PI });
    card(P2.drawnPiece((gg, ink) => {
      gg.fillStyle = ink(P2.shade(bag, -0.1));
      D.rect(gg, -0.14, 0, 0.28, 0.7, 0.1);
    }, { w: 0.3, h: 0.72, name: 'backpack side' }), 361, { y: 1.13, z: -0.62, ry: PROFILE });
  }

  // the head: a face in front, a profile behind it; long hair, pigtails or a bun on a card behind the face
  const backHair = c.hairStyle === 'none' ? plain(c.skin) : plain(c.hair);
  if (c.hairStyle === 'long' || c.hairStyle === 'pigtails' || c.hairStyle === 'bun') {
    card(P2.drawnPiece((gg, ink) => {
      gg.translate(0, DROP); // long hair hangs below the chin: drawn DROP higher, the card stands DROP lower
      gg.fillStyle = ink(c.hair);
      if (c.hairStyle === 'long') { D.ell(gg, 0, 0.44, 0.42, 0.36); D.rect(gg, -0.42, -0.28, 0.84, 0.72, 0.18); }
      if (c.hairStyle === 'pigtails') { D.ell(gg, 0, 0.44, 0.38, 0.36); for (const s of [-1, 1]) { D.ell(gg, s * 0.44, 0.22, 0.12, 0.2); D.ell(gg, s * 0.48, 0.0, 0.09, 0.14); } }
      if (c.hairStyle === 'bun') { D.ell(gg, 0, 0.44, 0.38, 0.36); D.ell(gg, 0, 0.86, 0.17, 0.14); }
      if (c.hairStyle === 'pigtails') { gg.fillStyle = ink('#c4523a'); for (const s of [-1, 1]) D.ell(gg, s * 0.42, 0.36, 0.06, 0.05); } // hair ties
    }, { w: 1.2, h: 1.3 + DROP, name: 'hair' }), 303, { y: 1.88 - DROP, z: -0.08, back: plain(c.hair) });
  }
  card(P2.drawnPiece((gg, ink) => {
    gg.fillStyle = ink(c.skin);
    D.ell(gg, 0, 0.38, 0.36, 0.38);
    if (c.hairStyle !== 'none') {
      gg.fillStyle = ink(c.hair, 'print');
      if (c.hairStyle === 'long' || c.hairStyle === 'pigtails') D.poly(gg, [[-0.34, 0.5], [-0.1, 0.66], [0.3, 0.56], [0.34, 0.42], [0.1, 0.52], [-0.2, 0.5], [-0.34, 0.36]]); // a fringe
      else D.rect(gg, -0.32, 0.5, 0.64, 0.12, 0.06);
    }
    gg.fillStyle = ink('#2a1608', 'print');
    D.ell(gg, -0.12, 0.35, 0.04, 0.05);
    D.ell(gg, 0.12, 0.35, 0.04, 0.05);
    gg.fillStyle = ink('#d48a6a', 'print');
    D.ell(gg, -0.2, 0.25, 0.05, 0.03);
    D.ell(gg, 0.2, 0.25, 0.05, 0.03);
    if (c.beard) {
      gg.fillStyle = ink(c.hair, 'print');
      D.poly(gg, [[-0.3, 0.3], [-0.24, 0.1], [-0.1, 0.02], [0.1, 0.02], [0.24, 0.1], [0.3, 0.3], [0.16, 0.2], [-0.16, 0.2]]);
      gg.fillStyle = ink('#8a3a22', 'print');
      D.rect(gg, -0.06, 0.14, 0.12, 0.025, 0.012);
    } else {
      gg.fillStyle = ink('#8a3a22', 'print');
      D.rect(gg, -0.07, 0.17, 0.14, 0.03, 0.015);
    }
    if (c.glasses) {
      gg.fillStyle = ink('#2a2420', 'print');
      for (const x of [-0.12, 0.12]) { D.ell(gg, x, 0.35, 0.1, 0.085); }
      gg.fillStyle = ink('#f4ecdc', 'print');
      for (const x of [-0.12, 0.12]) { D.ell(gg, x, 0.35, 0.075, 0.06); }
      gg.fillStyle = ink('#2a1608', 'print');
      for (const x of [-0.12, 0.12]) D.ell(gg, x, 0.35, 0.035, 0.045);
      gg.fillStyle = ink('#2a2420', 'print');
      D.rect(gg, -0.03, 0.36, 0.06, 0.02);
    }
  }, { w: 0.8, h: 0.8, name: 'face' }), 304, { y: 1.88, back: backHair });
  card(P2.drawnPiece((gg, ink) => {
    gg.translate(0, DROP);
    gg.fillStyle = ink(P2.shade(c.skin, -0.04));
    D.ell(gg, 0, 0.38, 0.34, 0.38);
    if (c.hairStyle !== 'none') {
      gg.fillStyle = ink(c.hair);
      if (c.hairStyle === 'long') { D.ell(gg, -0.12, 0.44, 0.26, 0.34); D.rect(gg, -0.36, -0.26, 0.3, 0.7, 0.12); }
      else D.ell(gg, -0.12, 0.44, 0.24, 0.32);
      if (c.hairStyle === 'bun') D.ell(gg, -0.3, 0.7, 0.14, 0.13);
      if (c.hairStyle === 'pigtails') { D.ell(gg, -0.34, 0.24, 0.1, 0.17); D.ell(gg, -0.38, 0.04, 0.08, 0.12); }
    }
    if (c.beard) { gg.fillStyle = ink(c.hair); D.poly(gg, [[0.0, 0.3], [0.34, 0.24], [0.3, 0.06], [0.12, 0.0], [-0.06, 0.14]]); }
    gg.fillStyle = ink('#2a1608', 'print');
    D.ell(gg, 0.22, 0.35, 0.03, 0.045);
    if (c.glasses) { gg.fillStyle = ink('#2a2420', 'print'); D.rect(gg, -0.04, 0.37, 0.3, 0.02); D.ell(gg, 0.24, 0.35, 0.06, 0.06); }
  }, { w: 0.95, h: 0.95 + DROP, name: 'head side' }), 305, { y: 1.86 - DROP, z: -0.37, ry: PROFILE });

  // what they wear on their head, front and profile
  const HATS = {
    beanie: (gg, ink, col, side) => {
      gg.fillStyle = ink(col);
      D.rect(gg, -0.36, 0, 0.72, 0.38, 0.16);
      gg.fillStyle = ink(P2.shade(col, -0.22));
      D.rect(gg, -0.37, 0, 0.74, 0.12, 0.04);
      gg.fillStyle = ink(P2.shade(col, -0.3), 'print');
      if (!side) for (const x of [-0.2, 0, 0.2]) D.rect(gg, x - 0.02, 0.14, 0.04, 0.22);
    },
    bobble: (gg, ink, col, side) => { HATS.beanie(gg, ink, col, side); gg.fillStyle = ink('#f3eee2'); D.ell(gg, 0, 0.44, 0.11, 0.1); },
    cap: (gg, ink, col, side) => {
      gg.fillStyle = ink(col);
      D.ell(gg, 0, 0.06, 0.37, 0.26); // only the top half shows: the rest is the brim's line
      D.rect(gg, side ? 0 : -0.3, 0, side ? 0.55 : 0.6, 0.07, 0.03); // the peak: forward in profile
    },
    flatcap: (gg, ink, col, side) => {
      gg.fillStyle = ink(col);
      D.poly(gg, side ? [[-0.38, 0], [-0.34, 0.16], [0.1, 0.24], [0.5, 0.08], [0.5, 0]] : [[-0.4, 0], [-0.36, 0.18], [0, 0.24], [0.36, 0.18], [0.4, 0]]);
      gg.fillStyle = ink(P2.shade(col, -0.25), 'print');
      for (let k = 0; k < 4; k++) D.rect(gg, -0.3 + k * 0.17, 0.06, 0.012, 0.12); // the tweed
    },
    beret: (gg, ink, col) => {
      gg.fillStyle = ink(col);
      D.ell(gg, 0.04, 0.14, 0.4, 0.13);
      D.rect(gg, 0.02, 0.24, 0.03, 0.06); // its stalk
    },
  };
  const hatAt = { beanie: 2.42, bobble: 2.42, cap: 2.5, flatcap: 2.5, beret: 2.56 };
  if (HATS[c.hat]) {
    const col = c.hatColour;
    card(P2.drawnPiece((gg, ink) => HATS[c.hat](gg, ink, col, false), { w: 0.95, h: 0.6, name: 'hat' }), 306, { y: hatAt[c.hat], z: 0.02 });
    card(P2.drawnPiece((gg, ink) => HATS[c.hat](gg, ink, P2.shade(col, -0.06), true), { w: 1.15, h: 0.6, name: 'hat side' }), 307, { y: hatAt[c.hat], z: -0.37, ry: PROFILE });
  } else if (c.hairStyle === 'none') { // a bare crown: a little white hair round the sides
    card(P2.drawnPiece((gg, ink) => { gg.fillStyle = ink(c.hair); D.ell(gg, 0, 0, 0.36, 0.12); }, { w: 0.8, h: 0.3, name: 'crown' }), 306, { y: 2.2, z: -0.06 });
  }

  // arms on shoulder pivots; the right hand carries the tote, the handbag or the stick
  const arms = [-0.45, 0.45].map((x, i) => {
    const shoulder = new H.THREE.Group();
    shoulder.position.set(x, 1.92, 0);
    body.add(shoulder);
    const arm = (col) => P2.drawnPiece((gg, ink) => {
      gg.fillStyle = ink(col);
      D.rect(gg, -0.1, 0.14, 0.2, 0.66, 0.09);
      gg.fillStyle = ink(c.skin);
      D.ell(gg, 0, 0.08, 0.09, 0.08);
    }, { w: 0.26, h: 0.82, name: 'arm' });
    card(arm(c.coat), 330 + i, { y: -0.8, parent: shoulder });
    card(arm(c.coatSide), 340 + i, { y: -0.8, z: -0.12, ry: PROFILE, parent: shoulder });
    return shoulder;
  });
  const hand = arms[1];
  if (c.carry === 'tote') {
    card(P2.drawnPiece((gg, ink) => {
      gg.fillStyle = ink(c.carryColour);
      D.rect(gg, -0.26, 0, 0.52, 0.56, 0.04);
      D.rect(gg, -0.18, 0.5, 0.06, 0.5);
      D.rect(gg, 0.12, 0.5, 0.06, 0.5);
      D.rect(gg, -0.18, 0.95, 0.36, 0.06);
      gg.fillStyle = ink(c.scarf ?? '#b4432f', 'print');
      D.ell(gg, 0, 0.28, 0.1, 0.1);
    }, { w: 0.6, h: 1.05, name: 'tote' }), 350, { y: -1.45, z: 0.05, ry: PROFILE, parent: hand });
  } else if (c.carry === 'handbag') {
    card(P2.drawnPiece((gg, ink) => {
      gg.fillStyle = ink(c.carryColour);
      D.rect(gg, -0.22, 0, 0.44, 0.32, 0.08);
      D.poly(gg, [[-0.14, 0.3], [-0.1, 0.5], [0.1, 0.5], [0.14, 0.3], [0.08, 0.3], [0.06, 0.44], [-0.06, 0.44], [-0.08, 0.3]]); // the handle
      gg.fillStyle = ink('#d8b26a', 'print');
      D.rect(gg, -0.04, 0.2, 0.08, 0.05, 0.01); // the clasp
    }, { w: 0.5, h: 0.55, name: 'handbag' }), 351, { y: -1.08, z: 0.05, ry: PROFILE, parent: hand });
  } else if (c.carry === 'stick') {
    card(P2.drawnPiece((gg, ink) => {
      gg.fillStyle = ink(c.carryColour);
      D.rect(gg, -0.025, 0, 0.05, 1.12);
      D.poly(gg, [[-0.025, 1.1], [-0.02, 1.2], [0.08, 1.24], [0.18, 1.18], [0.18, 1.12], [0.13, 1.14], [0.08, 1.18], [0.025, 1.12]]); // the crook
      gg.fillStyle = ink('#2a2420');
      D.rect(gg, -0.035, 0, 0.07, 0.05); // the rubber tip
    }, { w: 0.45, h: 1.3, name: 'stick' }), 352, { y: -1.94, z: 0.12, ry: PROFILE, parent: hand });
  }

  // the stride: phase runs with the distance walked; the planted foot stays put; arms swing opposite the legs.
  // Children take shorter steps (their legs are shorter) and step more often.
  const legLen = 0.97 * 1.25 * who.size;
  const stepLen = 1.2 * who.size;
  const reach = stepLen / (2 * legLen);
  const legAngle = (ph, gait) => {
    const u = (ph / Math.PI) % 2;
    const A = gait * reach;
    if (u >= 1) return A * (3 - 2 * u);
    const e = u * u * (3 - 2 * u);
    return A * (2 * e - 1);
  };
  const carrySwing = c.carry === 'stick' || c.carry === 'tote' ? 0.25 : c.carry === 'handbag' ? 0.4 : 0.7;
  g.userData.limbs = { legs, arms, body, size: who.size }; // for poses other than walking (riding a bike: workbench/ride.js)
  g.userData.stride = (walked, gait) => {
    const ph = (walked / stepLen) * Math.PI;
    const l0 = legAngle(ph, gait);
    const l1 = legAngle(ph + Math.PI, gait);
    legs[0].rotation.x = -l0;
    legs[1].rotation.x = -l1;
    arms[0].rotation.x = l0 * 0.7;
    arms[1].rotation.x = l1 * carrySwing; // a carrying arm swings less
    body.position.y = Math.abs(Math.sin(ph)) * 0.05 * gait * who.size;
  };
  return g;
}

/**
 * A character's portrait for the menus: head and shoulders as one cut-paper print, from the same look as the model
 * (hair, hat, scarf, beard, glasses, coat). Returns [pts, paint] for P2.printCard.
 */
export function portrait(id) {
  const who = characterById(id);
  const c = LOOKS[who.id] ?? LOOKS.local;
  return P2.drawnPiece((gg, ink) => {
    // the shoulders and the coat, a backpack's straps, the scarf
    gg.fillStyle = ink(c.coat);
    D.rect(gg, -0.62, 0, 1.24, 0.62, 0.26);
    gg.fillStyle = ink(P2.shade(c.coat, -0.28), 'print');
    D.rect(gg, -0.015, 0.02, 0.03, 0.42);
    if (c.carry === 'backpack') { gg.fillStyle = ink(P2.shade(c.carryColour, -0.1), 'print'); for (const x of [-0.42, 0.32]) D.rect(gg, x, 0.02, 0.1, 0.56); }
    if (c.scarf) { gg.fillStyle = ink(c.scarf); D.rect(gg, -0.32, 0.46, 0.64, 0.2, 0.08); D.rect(gg, 0.08, 0.1, 0.16, 0.42, 0.04); }
    // long hair, pigtails or a bun behind the head
    gg.fillStyle = ink(c.hair);
    if (c.hairStyle === 'long') { D.ell(gg, 0, 1.0, 0.44, 0.4); D.rect(gg, -0.44, 0.5, 0.88, 0.5, 0.16); }
    if (c.hairStyle === 'pigtails') for (const s of [-1, 1]) { D.ell(gg, s * 0.46, 0.84, 0.12, 0.2); D.ell(gg, s * 0.5, 0.62, 0.09, 0.14); }
    if (c.hairStyle === 'bun') D.ell(gg, 0, 1.44, 0.18, 0.15);
    // the face
    gg.fillStyle = ink(c.skin);
    D.ell(gg, 0, 0.98, 0.38, 0.4);
    if (c.hairStyle !== 'none') {
      gg.fillStyle = ink(c.hair);
      if (c.hairStyle === 'long' || c.hairStyle === 'pigtails') D.poly(gg, [[-0.38, 1.1], [-0.34, 1.3], [-0.1, 1.4], [0.24, 1.36], [0.38, 1.16], [0.36, 1.04], [0.1, 1.16], [-0.24, 1.12]]);
      else D.poly(gg, [[-0.38, 1.04], [-0.3, 1.3], [0, 1.4], [0.3, 1.3], [0.38, 1.04], [0.3, 1.14], [-0.3, 1.14]]);
    }
    gg.fillStyle = ink('#2a1608', 'print');
    D.ell(gg, -0.13, 0.98, 0.04, 0.05);
    D.ell(gg, 0.13, 0.98, 0.04, 0.05);
    gg.fillStyle = ink('#d48a6a', 'print');
    D.ell(gg, -0.22, 0.86, 0.05, 0.03);
    D.ell(gg, 0.22, 0.86, 0.05, 0.03);
    if (c.beard) {
      gg.fillStyle = ink(c.hair);
      D.poly(gg, [[-0.34, 0.94], [-0.26, 0.7], [-0.1, 0.6], [0.1, 0.6], [0.26, 0.7], [0.34, 0.94], [0.18, 0.82], [-0.18, 0.82]]);
    }
    gg.fillStyle = ink('#8a3a22', 'print');
    D.rect(gg, -0.07, c.beard ? 0.76 : 0.78, 0.14, 0.03, 0.015);
    if (c.glasses) {
      gg.fillStyle = ink('#2a2420', 'print');
      for (const x of [-0.13, 0.13]) D.ell(gg, x, 0.98, 0.1, 0.085);
      gg.fillStyle = ink('#f4ecdc', 'print');
      for (const x of [-0.13, 0.13]) D.ell(gg, x, 0.98, 0.075, 0.06);
      gg.fillStyle = ink('#2a1608', 'print');
      for (const x of [-0.13, 0.13]) D.ell(gg, x, 0.98, 0.035, 0.045);
    }
    // the hat
    const hc = c.hatColour;
    if (c.hat === 'beanie' || c.hat === 'bobble') {
      gg.fillStyle = ink(hc);
      D.rect(gg, -0.4, 1.16, 0.8, 0.36, 0.16);
      gg.fillStyle = ink(P2.shade(hc, -0.22));
      D.rect(gg, -0.41, 1.14, 0.82, 0.12, 0.04);
      if (c.hat === 'bobble') { gg.fillStyle = ink('#f3eee2'); D.ell(gg, 0, 1.56, 0.11, 0.1); }
    } else if (c.hat === 'flatcap') {
      gg.fillStyle = ink(hc);
      D.poly(gg, [[-0.44, 1.18], [-0.38, 1.36], [0, 1.44], [0.38, 1.36], [0.46, 1.18]]);
    } else if (c.hat === 'beret') {
      gg.fillStyle = ink(hc);
      D.ell(gg, 0.06, 1.36, 0.42, 0.13);
    } else if (c.hat === 'cap') {
      gg.fillStyle = ink(hc);
      D.ell(gg, 0, 1.24, 0.38, 0.22);
      D.rect(gg, -0.3, 1.16, 0.6, 0.07, 0.03);
    }
  }, { w: 1.4, h: 1.7, name: 'portrait' });
}
