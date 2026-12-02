/**
 * Buildings folded up on their real footprints, in convex parts: prism folds with printed facades (render or brick, rows of
 * windows with a few lit, a ground floor of shopfronts, sometimes an awning) and a flat tiled or slate lid.
 * Nørrebro colours: ochre, red brick, cream and grey render. Facades are generic, not likenesses.
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';
import { mergeByMaterial } from './merge.js';
import { convexHull, signedArea, inPolygon } from '../../../core/map/math.js';
import { simplifyRing } from '../../../core/map/convex.js';
import { TOY } from '../../../config.js';
import { snowy } from '../settings.js';
import { letter, textWidth } from './lettering.js';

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
/** Facades are printed coarser than small pieces: they are big and usually a little out of focus. */
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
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
const ROOF_PAINTS = ROOFS.map((col) => snowy(roofPaint(col))); // snow on them in winter (settings.js)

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
 * Schools: Copenhagen's municipal schools of the 1880s-1900s (Jagtvejens Skole, now Nørrebro Park Skole, 1888, and
 * the two Blågård Skole buildings, 1890 and 1903, by the city architect's office): red brick, tall paired windows in
 * white frames, light brick bands at every floor, a dark plinth, a slate roof; the longest wall carries the school's
 * name. Kindergartens: low, light render, big windows, a red tile roof. Generic for the type, not likenesses.
 */
const SCHOOL_STOREY = STOREY * 1.25; // classrooms are taller than flats (3.75 m)
const SCHOOL_BRICK = '#a6513b';
const SCHOOL_BAND = '#e2c88c';
function schoolPaint(levels, name) {
  return (P) => {
    const { box } = P;
    P.gradient(P2.shade(SCHOOL_BRICK, 0.08), P2.shade(SCHOOL_BRICK, -0.1), 0.4);
    P.marks('brick', { color: P2.shade(SCHOOL_BRICK, -0.45), alpha: 0.3, size: 0.1, units: true });
    P.draw((g) => {
      const plinth = box.h * 0.05;
      const storey = (box.h - plinth) / levels;
      g.fillStyle = '#4b4440'; // the plinth
      g.fillRect(box.x0 - 1, box.y0, box.w + 2, plinth);
      const bays = Math.max(1, Math.round(box.w / 0.9));
      for (let s = 0; s < levels; s++) {
        const y = box.y0 + plinth + s * storey;
        g.fillStyle = SCHOOL_BAND; // the floor band
        g.fillRect(box.x0 - 1, y + storey * 0.92, box.w + 2, storey * 0.06);
        for (let i = 0; i < bays; i++) { // a pair of tall windows per bay, white frames
          const cx = box.x0 + (i + 0.5) * (box.w / bays);
          for (const dx of [-0.13, 0.13]) {
            const w = 0.2;
            g.fillStyle = '#f1ece2';
            g.fillRect(cx + dx - w / 2 - 0.025, y + storey * 0.2 - 0.025, w + 0.05, storey * 0.6 + 0.05);
            g.fillStyle = '#34404c';
            g.fillRect(cx + dx - w / 2, y + storey * 0.2, w, storey * 0.6);
            g.fillStyle = '#f1ece2'; // the transom
            g.fillRect(cx + dx - w / 2, y + storey * 0.62, w, 0.025);
          }
        }
      }
      g.fillStyle = P2.shade(SCHOOL_BRICK, -0.3); // the cornice
      g.fillRect(box.x0 - 1, box.y1 - box.h * 0.03, box.w + 2, box.h * 0.03);
      if (name) { // the school's name on a light board over the ground floor
        const size = Math.min(0.42, storey * 0.42);
        const tw = textWidth(name.toUpperCase(), size) + 0.5;
        if (tw < box.w * 0.95) {
          const cx = (box.x0 + box.x1) / 2;
          const y = box.y0 + plinth + storey * 0.96;
          g.fillStyle = '#efe4c8';
          g.fillRect(cx - tw / 2, y - size * 0.15, tw, size * 1.3);
          letter(g, name.toUpperCase(), cx, y + size * 0.5, size, '#2e3a2a');
        }
      }
    });
    P.innerShade(P2.shade(SCHOOL_BRICK, -0.6), { alpha: 0.22, blurPx: 8 });
  };
}
function kindergartenPaint(levels) {
  const wall = '#ece0c4';
  return (P) => {
    const { box } = P;
    P.gradient(P2.shade(wall, 0.05), P2.shade(wall, -0.1), 0.4);
    P.draw((g) => {
      const storey = box.h / levels;
      const bays = Math.max(1, Math.round(box.w / 1.1));
      const colours = ['#d6452f', '#3f7ab8', '#e8b230', '#4f8a3a'];
      for (let s = 0; s < levels; s++) {
        const y = box.y0 + s * storey;
        for (let i = 0; i < bays; i++) {
          const cx = box.x0 + (i + 0.5) * (box.w / bays);
          g.fillStyle = colours[(i + s) % colours.length]; // a coloured frame round a big window
          g.fillRect(cx - 0.3, y + storey * 0.18, 0.6, storey * 0.62);
          g.fillStyle = '#34404c';
          g.fillRect(cx - 0.25, y + storey * 0.22, 0.5, storey * 0.54);
        }
      }
    });
    P.innerShade(P2.shade(wall, -0.5), { alpha: 0.2, blurPx: 8 });
  };
}
const schoolPaints = new Map();
const schoolPaintFor = (use, levels, name) => {
  const key = `${use}|${levels}|${name ?? ''}`;
  if (!schoolPaints.has(key)) schoolPaints.set(key, use === 'school' ? schoolPaint(levels, name) : kindergartenPaint(levels));
  return schoolPaints.get(key);
};

/** Facade prints shared between buildings: by paint, wall length (rounded up to a unit) and height. */
const wallPrints = new Map();
const WALL_STEP = 1; // walls are cut from a print up to a unit longer (the end of the row of windows is trimmed)
const roofPrints = new Map();
const ROOF_STEP = 2;

/**
 * One building on its real outline (tidied: core/map/convex.js simplifyRing), so an L, a U or a courtyard block has
 * its true shape: a wall card along every edge of the outline, facing out, and a flat roof card of the outline's shape
 * on top. Walls of the same length and look share one print across every building (a street of blocks prints a few
 * dozen walls, not hundreds), and only outside walls exist. It rises and sinks by growing (its hinge's grow).
 * @param b a block thing's building: { id, pts, levels (storeys), low }
 * @returns its hinge, or null when the footprint is degenerate
 */
export function apartmentBlock(H, popup, b) {
  let ring = simplifyRing(b.pts);
  if (ring.length < 3 || Math.abs(signedArea(ring)) < 0.05) return null;
  if (signedArea(ring) > 0) ring = ring.slice().reverse();
  const school = b.use === 'school' || b.use === 'kindergarten';
  const levels = school ? Math.max(1, Math.min(b.levels || 1, 6)) : (b.levels || 5);
  const h = school ? levels * SCHOOL_STOREY * (b.use === 'school' ? 1.05 : 1) : b.low ? LOW_HEIGHT : GROUND_FLOOR + levels * STOREY;
  const paintKey = school ? `${b.use}:${levels}` : b.low ? `low${Math.floor(hash(b.id + 'l') * FACADES.length)}` : `f${Math.floor(hash(b.id + 'f') * FACADES.length)}:${levels}`;
  const wall = school ? schoolPaintFor(b.use, levels, null) : b.low ? lowPaintFor(b.id) : facadePaintFor(b.id, levels);
  // a school's name goes on its longest wall
  const lengths = ring.map((p, i) => { const q = ring[(i + 1) % ring.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); });
  const named = b.use === 'school' && b.name && levels >= 2 ? lengths.indexOf(Math.max(...lengths)) : -1;
  const n = ring.length;
  const [cx, cz] = ring.reduce(([sx, sz], [x, z]) => [sx + x / n, sz + z / n], [0, 0]);
  const node = new H.THREE.Group();
  const card = { paper: H.paper, thickness: 0.06, edgeWidth: 0.05, folds: ['bottom'] };
  for (let i = 0; i < n; i++) {
    let [a, c] = [ring[i], ring[(i + 1) % n]];
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < 0.05) continue;
    // a card's front faces its local +z: run the edge the way that puts the front outside the building
    const [mx, mz] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    if (inPolygon(mx + (-(c[1] - a[1]) / L) * 0.05, mz + ((c[0] - a[0]) / L) * 0.05, ring)) [a, c] = [c, a];
    const Lr = Math.max(WALL_STEP, Math.ceil(L / WALL_STEP) * WALL_STEP);
    const withName = i === named;
    const key = `${paintKey}|${Lr}|${h.toFixed(2)}${withName ? `|${b.name}` : ''}`;
    if (!wallPrints.has(key)) wallPrints.set(key, H.printed(rect(0, 0, withName ? L : Lr, h), withName ? schoolPaintFor(b.use, levels, b.name) : wall, { res: FACADE_RES }));
    const m = makeCard(rect(0, 0, L, h), { ...card, materials: wallPrints.get(key) });
    m.position.set(a[0] - cx, 0, a[1] - cz);
    m.rotation.y = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
    node.add(m);
  }
  // the roof: the outline as a card, lying flat on top
  // (cut from one square print per roof colour and size, shared by every roof that fits in it)
  const roofPts = ring.map(([x, z]) => [x - cx, -(z - cz)]);
  const R = Math.ceil(Math.max(...roofPts.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))) / ROOF_STEP) * ROOF_STEP;
  const roofPaint = school ? ROOF_PAINTS[b.use === 'school' ? 1 : 0] : pick(ROOF_PAINTS, b.id + 'r');
  const roofKey = `${ROOF_PAINTS.indexOf(roofPaint)}|${R}`;
  if (!roofPrints.has(roofKey)) roofPrints.set(roofKey, H.printed(rect(-R, -R, R, R), roofPaint, { res: 0.3 }));
  const roof = makeCard(roofPts, { ...card, folds: [], materials: roofPrints.get(roofKey) });
  roof.rotation.x = -Math.PI / 2;
  roof.position.y = h;
  node.add(roof);
  const merged = new H.THREE.Group();
  merged.add(mergeByMaterial(node)); // walls of the same print, and the roof, draw together
  const hinge = popup(null, null, { node: merged, height: h, x: cx, z: cz, yaw: 0, level: true });
  hinge.grow = true;
  return [hinge];
}
