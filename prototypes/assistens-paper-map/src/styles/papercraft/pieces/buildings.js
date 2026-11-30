/**
 * Buildings folded up on their real footprints, in convex parts: prism folds with printed facades (render or brick, rows of
 * windows with a few lit, a ground floor of shopfronts, sometimes an awning) and a flat tiled or slate lid.
 * Nørrebro colours: ochre, red brick, cream and grey render. Facades are generic, not likenesses.
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { prismFold } from 'papercraft/lib/paperkit-3d.js';
import { convexHull, signedArea } from '../../../core/map/math.js';
import { convexParts, simplifyRing } from '../../../core/map/convex.js';
import { TOY } from '../../../config.js';

const FACADES = [
  { wall: '#d9a85a', brick: false }, { wall: '#c4694a', brick: true }, { wall: '#e7dcc2', brick: false },
  { wall: '#b8b2a4', brick: false }, { wall: '#e2c27c', brick: false }, { wall: '#a9573c', brick: true },
  { wall: '#dcbaa0', brick: false }, { wall: '#cf8a5a', brick: true },
];
const ROOFS = ['#a9493a', '#5f6166', '#8a4a3a', '#6f6a64'];
const AWNINGS = ['#2f5d50', '#8a2f2a', '#c49a3a', '#2c3a5a'];

/** Height: true to life, a shop floor plus a storey per level (core/world/features.js storeysOf guesses unmapped ones);
 *  an outbuilding is one low storey. */
const GROUND_FLOOR = TOY.groundFloor;
const STOREY = TOY.storey;
const LOW_HEIGHT = 0.8; // units (4 m): a shed, a garage, a courtyard workshop
const MAX_PARTS = 12; // convex parts a block is folded in, at most
/** Facades are printed coarser than small pieces: they are big and usually a little out of focus. */
const FACADE_RES = 0.55;

/** A stable 0..1 hash of a string (FNV-1a), so a building gets the same colours and height on every load. */
function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}
const pick = (list, key) => list[Math.floor(hash(key) * list.length)];

/** @param shopShare the shop floor's share of the facade's height (TOY.groundFloor over the block's height) */
function facadePaint({ wall, brick }, k, shopShare) {
  return (P) => {
    const { box } = P;
    const shopHeight = box.h * shopShare;
    P.gradient(P2.shade(wall, 0.08), P2.shade(wall, -0.1), 0.35);
    if (brick) P.marks('brick', { color: P2.shade(wall, -0.45), alpha: 0.3, size: 0.12, units: true });
    // prismFold prints a wall from the ground up: box.y0 is the pavement, box.y0 + box.h the cornice
    // the upper floors: a grid of windows, a few lit
    P.marks('window', {
      region: { ...box, y0: box.y0 + shopHeight }, units: true, size: 0.37, color: '#f3e2b0', dark: '#3b4653', lit: 0.12, alpha: 1,
    });
    P.draw((g) => {
      const base = box.y0;
      // the ground floor: a darker band with shop windows
      g.fillStyle = P2.shade(wall, -0.22);
      g.fillRect(box.x0 - 1, base, box.w + 2, shopHeight);
      g.fillStyle = '#2d3640';
      const shops = Math.max(1, Math.round(box.w / (shopHeight * 1.6))); // a window about 8 m wide
      for (let i = 0; i < shops; i++) {
        g.fillRect(box.x0 + (i + 0.18) * (box.w / shops), base + shopHeight * 0.12, (box.w / shops) * 0.64, shopHeight * 0.62);
      }
      // an awning on every third facade style, along the top of the shop floor
      if (k % 3 === 0) {
        g.fillStyle = AWNINGS[k % AWNINGS.length];
        g.fillRect(box.x0 + box.w * 0.1, base + shopHeight * 0.78, box.w * 0.35, shopHeight * 0.2);
      }
      // the cornice
      g.fillStyle = P2.shade(wall, -0.3);
      g.fillRect(box.x0 - 1, box.y0 + box.h * 0.96, box.w + 2, box.h * 0.04);
    });
    P.innerShade(P2.shade(wall, -0.6), { alpha: 0.22, blurPx: 8 });
  };
}

const roofPaint = (col) => (P) => {
  P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.12), 0.5);
  P.marks('scallop', { color: P2.shade(col, -0.35), alpha: 0.45, size: 0.18, units: true });
};

/** One paint per facade style and storey count (the shop floor's share of the height differs), made when first used. */
const facadePaints = new Map();
function facadePaintFor(id, levels) {
  const k = Math.floor(hash(id + 'f') * FACADES.length);
  const key = `${k}:${levels}`;
  if (!facadePaints.has(key)) facadePaints.set(key, facadePaint(FACADES[k], k, GROUND_FLOOR / (GROUND_FLOOR + levels * STOREY)));
  return facadePaints.get(key);
}
const ROOF_PAINTS = ROOFS.map(roofPaint);

/** A convex outline ready to fold: wound behind its first edge, near-duplicate corners dropped, the longest edge first
 *  (it becomes the front). */
function orientPart(part) {
  let ring = signedArea(part) > 0 ? part.slice().reverse() : part.slice();
  ring = ring.filter((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05; });
  let front = 0;
  let frontLength = 0;
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (L > frontLength) { frontLength = L; front = i; }
  });
  return ring.slice(front).concat(ring.slice(0, front));
}

/** The footprint a convex piece (a church nave, a tower) is folded on: its convex hull, ready to fold. */
export function foldableFootprint(pts) {
  return orientPart(convexHull(pts));
}

/**
 * The convex parts a block is folded in (core/map/convex.js), so an L, a U or a courtyard block stands as its real
 * shape, and the walker's way round it matches what he sees. A very ragged outline is tidied harder until it is at
 * most MAX_PARTS parts.
 */
export function blockParts(pts) {
  let parts = [];
  for (const tolerance of [0.08, 0.2, 0.45]) {
    parts = convexParts(simplifyRing(pts, { tolerance, minEdge: 0.2 + tolerance }));
    if (parts.length <= MAX_PARTS) break;
  }
  return parts.map(orientPart).filter((p) => p.length >= 3);
}

/** An outbuilding's walls (a shed, a garage, a courtyard workshop): brick or render with a door and a small window. */
function lowPaint({ wall, brick }) {
  return (P) => {
    const { box } = P;
    P.gradient(P2.shade(wall, 0.02), P2.shade(wall, -0.16), 0.4);
    if (brick) P.marks('brick', { color: P2.shade(wall, -0.45), alpha: 0.32, size: 0.1, units: true });
    P.draw((g) => {
      const doorW = Math.min(0.3, box.w * 0.3);
      g.fillStyle = '#4a3a2c';
      g.fillRect(box.x0 + box.w * 0.2, box.y0, doorW, box.h * 0.72);
      g.fillStyle = '#3b4653';
      if (box.w > 1) g.fillRect(box.x0 + box.w * 0.6, box.y0 + box.h * 0.4, Math.min(0.35, box.w * 0.2), box.h * 0.3);
      g.fillStyle = P2.shade(wall, -0.35);
      g.fillRect(box.x0 - 1, box.y0 + box.h * 0.93, box.w + 2, box.h * 0.07);
    });
    P.innerShade(P2.shade(wall, -0.6), { alpha: 0.22, blurPx: 6 });
  };
}
const lowPaints = new Map();
const lowPaintFor = (id) => {
  const k = Math.floor(hash(id + 'l') * FACADES.length);
  if (!lowPaints.has(k)) lowPaints.set(k, lowPaint(FACADES[k]));
  return lowPaints.get(k);
};

/**
 * One building standing on its footprint, folded part by part (blockParts), all to the same height: an apartment block
 * with printed facades, or (low) an outbuilding a storey high.
 * @param b a block thing's building: { id, pts, levels (storeys), low }
 * @returns its hinges, or null when the footprint is degenerate
 */
export function apartmentBlock(H, popup, b) {
  const parts = blockParts(b.pts);
  if (!parts.length) return null;
  const levels = b.levels || 5;
  const h = b.low ? LOW_HEIGHT : GROUND_FLOOR + levels * STOREY;
  const wall = b.low ? lowPaintFor(b.id) : facadePaintFor(b.id, levels);
  const roof = pick(ROOF_PAINTS, b.id + 'r');
  return parts.map((pts, i) => {
    // prismFold builds the shape behind its first edge; the part is placed at that edge's midpoint, turned along it
    const [p0, p1] = pts;
    const x = (p0[0] + p1[0]) / 2;
    const z = (p0[1] + p1[1]) / 2;
    const yaw = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
    const node = prismFold(pts, {
      h, roof: 'flat', paints: { wall, roof },
      paper: H.paper, seed: Math.floor(hash(b.id) * 1000) + i, print: H.cardOpts(x, z, 1, null, FACADE_RES),
    });
    return popup(null, null, { node, height: h, x, z, yaw, level: true });
  });
}
