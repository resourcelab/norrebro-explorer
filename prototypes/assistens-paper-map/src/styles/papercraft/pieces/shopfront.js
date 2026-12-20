/**
 * Shopfronts: a card on a block's ground floor, as wide as the shop and as tall as the shop floor (TOY.groundFloor),
 * with a lit shop window full of what the shop sells, a door, an awning in its group's colour and the shop's name on
 * the fascia above; every shop looks a little different (shopfront below). Returns
 * [pts, paint] for popup; build.js stands it on the block's folded facade, facing the street.
 */
import * as P2 from '../../../engine/print.js';
import { letter, textWidth } from './lettering.js';
import { segmentDistance, signedArea } from '../../../core/map/math.js';
import { simplifyRing } from '../../../core/map/convex.js';
import { getImage, drawImageUp } from '../../../assets/images.js';
import { shopSlot } from '../../../assets/image-slots.js';

const D = P2.draw2;
/** Awning and fascia colours by group: food warm, shops teal, everyday blue, culture plum, schools green. */
const GROUP = {
  food: { awning: '#b8432f', stripe: '#f3e2c4', fascia: '#3a2a22' },
  shop: { awning: '#2f6b62', stripe: '#e9efe2', fascia: '#1f2f33' },
  everyday: { awning: '#2f4f7a', stripe: '#e6ecf4', fascia: '#1e2a3a' },
  culture: { awning: '#6b3f6e', stripe: '#f0e4ef', fascia: '#2a1f2c' },
  school: { awning: '#4f7a3a', stripe: '#eef2df', fascia: '#24331e' },
};
/** Window and door frames: black, bottle green, cream, oiled wood, oxblood. */
const FRAMES = ['#26221f', '#24402f', '#e8dfc8', '#7a5232', '#5a2a24'];
const LETTERS = ['#f7efdc', '#f1d48a', '#ffffff'];
const MAX_TEXT = 0.24; // letter height on the fascia (units, 1.2 m: big, like a real shop's lettering)

/** A steady number in 0..1 from a name and a salt, so a shop looks the same every time. */
function noise(name, salt) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

/** What shows in the window, by group, drawn inside the window rect (x0, y0, w, h). */
function display(g, ink, group, x0, y0, w, h, r) {
  const shelf = (y) => { g.fillStyle = ink('#6b4a2e', 'print'); D.rect(g, x0, y, w, 0.018); };
  if (group === 'food') { // loaves and cakes on two shelves
    for (const y of [y0 + h * 0.18, y0 + h * 0.55]) {
      shelf(y);
      for (let x = x0 + 0.06; x < x0 + w - 0.08; x += 0.13) { g.fillStyle = ink(r() < 0.5 ? '#c98a3a' : '#e3b46a', 'print'); D.ell(g, x + 0.04, y + 0.045, 0.05, 0.035); }
    }
  } else if (group === 'culture') { // rows of book spines
    for (const y of [y0 + h * 0.08, y0 + h * 0.5]) {
      shelf(y);
      for (let x = x0 + 0.03; x < x0 + w - 0.04; x += 0.035) { g.fillStyle = ink(['#8a3b22', '#2c4a6e', '#4f6b4c', '#d9a33a', '#6b3f6e'][Math.floor(r() * 5)], 'print'); D.rect(g, x, y + 0.02, 0.026, h * 0.22 + r() * 0.05); }
    }
  } else if (group === 'school') { // children's drawings taped to the glass
    for (let x = x0 + 0.05; x < x0 + w - 0.15; x += 0.2) for (const y of [y0 + h * 0.2, y0 + h * 0.58]) {
      g.fillStyle = ink('#f7f2e4', 'print'); D.rect(g, x, y, 0.14, 0.12);
      g.fillStyle = ink(['#c4523a', '#e8b93a', '#5f9a48', '#2c4a6e'][Math.floor(r() * 4)], 'print'); D.ell(g, x + 0.07, y + 0.06, 0.035, 0.035);
    }
  } else if (group === 'everyday') { // shelves of goods
    for (let k = 0; k < 3; k++) {
      const y = y0 + h * (0.08 + k * 0.3);
      shelf(y);
      for (let x = x0 + 0.03; x < x0 + w - 0.06; x += 0.07) { g.fillStyle = ink(['#c4523a', '#e8dfc8', '#2f6b62', '#e8b93a'][Math.floor(r() * 4)], 'print'); D.rect(g, x, y + 0.02, 0.05, 0.08 + r() * 0.04); }
    }
  } else { // a shop: a few things on show, a figure in a coat
    g.fillStyle = ink('#3a3a36', 'print'); D.rect(g, x0 + w * 0.3, y0, 0.012, h * 0.6);
    g.fillStyle = ink(['#2c3a5a', '#b4432f', '#4f6b4c'][Math.floor(r() * 3)], 'print');
    D.poly(g, [[x0 + w * 0.3 - 0.09, y0 + h * 0.25], [x0 + w * 0.3 + 0.09, y0 + h * 0.25], [x0 + w * 0.3 + 0.06, y0 + h * 0.62], [x0 + w * 0.3 - 0.06, y0 + h * 0.62]]);
    for (let x = x0 + w * 0.5; x < x0 + w - 0.1; x += 0.16) { g.fillStyle = ink(['#e8dfc8', '#d9a33a', '#8fb3c9'][Math.floor(r() * 3)], 'print'); D.rect(g, x, y0 + 0.02, 0.12, 0.1 + r() * 0.12, 0.02); }
  }
}

/**
 * @param f a shopfront thing (core/world.js): name, group, a, b, height
 * Each shop gets its own look from its name: the frame colour, one to three window panes, the door on the left or
 * the right with a fanlight and a house number, a striped or plain scalloped awning or none (a hanging sign instead),
 * goods in the window by what the shop is (bread, books, children's drawings, shelves, clothes), and sometimes an
 * A-board or a plant pot on the pavement.
 */
export function shopfront(f) {
  const w = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const h = f.height;
  const name = f.name ?? '';
  const c = GROUP[f.group] ?? GROUP.shop;
  const r = P2.rng(Math.floor(noise(name, 1) * 1e6) + 1);
  const frame = FRAMES[Math.floor(noise(name, 2) * FRAMES.length)];
  const awning = ['stripes', 'stripes', 'plain', 'none'][Math.floor(noise(name, 3) * 4)];
  const doorLeft = noise(name, 4) < 0.4;
  const panes = 1 + Math.floor(noise(name, 5) * 3);
  const extra = noise(name, 6); // < 0.3 an A-board, < 0.5 a plant pot
  const lettering = LETTERS[Math.floor(noise(name, 7) * LETTERS.length)];
  const text = Math.min(MAX_TEXT, (w * 0.9) / Math.max(0.01, textWidth(name, 1)));
  const fasciaH = Math.max(0.24, text * 1.35);
  return P2.drawnPiece((g, ink) => {
    const x0 = -w / 2;
    const sill = 0.08;
    const top = h - fasciaH - (awning === 'none' ? 0.04 : 0.14);
    const doorW = Math.min(0.26, w * 0.2);
    const doorX = doorLeft ? x0 + 0.06 : x0 + w - 0.06 - doorW;
    const winX = doorLeft ? doorX + doorW + 0.06 : x0 + 0.06;
    const winW = w - doorW - 0.18;
    // the frame round it all, the window with its goods and its warm light, the panes' glazing bars
    g.fillStyle = ink(frame);
    D.rect(g, x0, 0, w, top + 0.04);
    g.fillStyle = ink('#f1c87a', 'print');
    D.rect(g, winX, sill, winW, top - sill - 0.04);
    g.fillStyle = ink('#e9b765', 'print');
    D.rect(g, winX, sill, winW, (top - sill) * 0.22);
    display(g, ink, f.group, winX, sill, winW, top - sill - 0.04, r);
    g.fillStyle = ink(frame, 'print');
    for (let k = 1; k < panes; k++) D.rect(g, winX + (winW * k) / panes - 0.012, sill, 0.024, top - sill - 0.04);
    D.rect(g, winX, sill + (top - sill) * 0.78, winW, 0.02); // the transom bar
    g.fillStyle = ink('#fff8e6', 'print');
    D.rect(g, winX + 0.03, sill + (top - sill) * 0.45, 0.02, (top - sill) * 0.3); // a reflection on the glass
    // the door: a glass panel, a fanlight above it, the handle, the house number
    g.fillStyle = ink(P2.shade(frame, frame === '#e8dfc8' ? -0.3 : 0.15), 'print');
    D.rect(g, doorX, 0, doorW, top - 0.02);
    g.fillStyle = ink('#c9b07a', 'print');
    D.rect(g, doorX + 0.04, top * 0.32, doorW - 0.08, top * 0.42);
    D.rect(g, doorX + 0.02, top * 0.8, doorW - 0.04, top * 0.12);
    g.fillStyle = ink('#d8b26a', 'print');
    D.rect(g, doorLeft ? doorX + doorW - 0.05 : doorX + 0.03, top * 0.45, 0.025, 0.06);
    letter(g, String(1 + Math.floor(noise(name, 8) * 120)), doorX + doorW / 2, top * 0.86, 0.06, ink('#f7efdc', 'print'));
    // the awning, or a hanging sign instead
    if (awning !== 'none') {
      const stripes = Math.max(4, Math.round(w / 0.18));
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = ink(awning === 'plain' || i % 2 === 0 ? c.awning : c.stripe);
        D.rect(g, x0 + (i * w) / stripes, top, w / stripes + 0.005, 0.14);
      }
      g.fillStyle = ink(awning === 'plain' ? P2.shade(c.awning, -0.2) : c.awning); // the scalloped valance
      for (let i = 0; i < stripes; i++) D.ell(g, x0 + ((i + 0.5) * w) / stripes, top, w / stripes / 2, 0.035);
    }
    // a custom overlay sits on the shop card; the fascia and the OSM name are drawn after it so the lettering stays crisp
    const overlay = getImage(shopSlot(f.group));
    if (overlay) drawImageUp(g, overlay, x0, 0, w, h);
    // the fascia with the name
    g.fillStyle = ink(c.fascia);
    D.rect(g, x0, h - fasciaH, w, fasciaH, 0.02);
    g.fillStyle = ink(P2.shade(c.fascia, 0.25), 'print');
    D.rect(g, x0 + 0.02, h - fasciaH + 0.02, w - 0.04, 0.012);
    letter(g, name, 0, h - fasciaH / 2, text, ink(lettering, 'print'));
    if (awning === 'none' && w > 0.9) { // a round hanging sign at the corner, on a bracket
      const sx = doorLeft ? x0 + w - 0.14 : x0 + 0.14;
      g.fillStyle = ink('#26221f');
      D.rect(g, sx - 0.12, top - 0.02, 0.24, 0.025);
      g.fillStyle = ink(c.awning);
      D.ell(g, sx, top - 0.13, 0.1, 0.1);
      g.fillStyle = ink(c.stripe, 'print');
      D.ell(g, sx, top - 0.13, 0.06, 0.06);
    }
    // on the pavement: an A-board or a plant pot
    if (extra < 0.3 && winW > 0.5) {
      const bx = winX + winW * 0.7;
      g.fillStyle = ink('#26221f');
      D.poly(g, [[bx - 0.1, 0], [bx - 0.06, 0.3], [bx + 0.06, 0.3], [bx + 0.1, 0]]);
      g.fillStyle = ink('#f3eee2', 'print');
      D.rect(g, bx - 0.06, 0.06, 0.12, 0.18);
      g.fillStyle = ink(c.awning, 'print');
      D.rect(g, bx - 0.04, 0.17, 0.08, 0.02);
      D.rect(g, bx - 0.04, 0.12, 0.06, 0.015);
    } else if (extra < 0.5) {
      const px = doorLeft ? doorX + doorW + 0.06 : doorX - 0.1;
      g.fillStyle = ink('#a8583a');
      D.poly(g, [[px - 0.06, 0], [px - 0.08, 0.12], [px + 0.08, 0.12], [px + 0.06, 0]]);
      g.fillStyle = ink('#4f6b4c');
      D.ell(g, px, 0.22, 0.1, 0.12);
    }
  }, { w: w + 0.04, h: h + 0.04, res: 220, name: 'shopfront' }); // fine enough for the lettering
}

/**
 * Where a shopfront stands on a block as papercraft folds it: blocks fold on their tidied outline (pieces/buildings.js
 * apartmentBlock), so the front goes onto the nearest wall of that outline that faces the same way, a hair proud of it.
 * Returns { x, z, yaw }.
 */
export function onFoldedFacade(f) {
  if (!f.footprint) return { x: f.x, z: f.z, yaw: f.yaw };
  const hull = simplifyRing(f.footprint);
  const n = [Math.sin(f.yaw), Math.cos(f.yaw)];
  const turn = signedArea(hull);
  let best = null;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) continue;
    const e = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const m = [e[1], -e[0]];
    const out = turn < 0 ? [-m[0], -m[1]] : m; // the outline's outward side here (it is wound either way)
    if (out[0] * n[0] + out[1] * n[1] < 0.7) continue; // not the same way round
    const d = segmentDistance(f.x, f.z, a, b);
    if (best && d >= best.d) continue;
    const t = Math.max(0, Math.min(L, (f.x - a[0]) * e[0] + (f.z - a[1]) * e[1]));
    best = { d, x: a[0] + e[0] * t + out[0] * 0.03, z: a[1] + e[1] * t + out[1] * 0.03, yaw: Math.atan2(out[0], out[1]) };
  }
  return best ?? { x: f.x, z: f.z, yaw: f.yaw };
}
