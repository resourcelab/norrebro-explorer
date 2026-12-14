/**
 * Landmark buildings folded from their hand-kept shapes (src/data/building-shapes.js, placed by core/map/shapes.js):
 * halls with gabled, hipped or stepped-gable roofs, three-sided chancels, towers with corner buttresses, pointed gables,
 * eight-sided spires, curved pyramid roofs, baroque onions and lanterns, flèches and roof turrets. Every face is a card
 * cut from a print shared by every face of the same look and size (a church prints a few dozen faces, the rest are
 * stamped), and the whole building is merged into a few draws per print, then rises from the page on one hinge.
 *
 * Plans are in metres in the building's frame (u, v); heights are true metres times the landmark's height factor
 * (TOY.landmark for churches: taller than life so you can steer by them; true height for the cemetery's buildings).
 */
import * as P2 from '../../../engine/print.js';
import { makeCard } from '../../../engine/cards.js';
import { mergeByMaterial } from './merge.js';
import { SCALE } from '../../../config.js';
import { snowy } from '../settings.js';

// ---- looks ----------------------------------------------------------------------------------------------------------

const WALLS = { 'red-brick': '#a9503a', yellow: '#dcb253', white: '#e9e3d6' };
const ROOFS = { 'red-tile': '#b04f39', slate: '#5d5a58', copper: '#6f9a86', 'black-felt': '#45464a' };
const STONE = '#ddd3bf'; // sandstone: crosses, sills
const GLASS = '#2f3a44';
const CREAM = '#f3ead6';
const BAY = 1.0; // units (5 m) between windows

/**
 * Pointed (gothic), round-arched, round (oculus) or no windows, one per bay, on brick or render.
 * opts: bays (a count, else one per BAY), band [from, to] (shares of the wall's height the windows sit in), frieze (a
 * corbelled brick band under the eaves), niche (round windows set in round-arched recesses)
 */
function wallPaint(look, windows, opts = {}) {
  const col = WALLS[look] ?? WALLS['red-brick'];
  return (P) => {
    const { box } = P;
    if (opts.bays || opts.band || opts.frieze || windows === 'oculus') return detailedWall(P, col, look, windows, opts);
    P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.12), 0.4);
    if (look === 'red-brick') P.marks('brick', { color: P2.shade(col, -0.45), alpha: 0.3, size: 0.1, units: true });
    if (look === 'yellow') { // cream pilasters between the bays, a cornice and a plinth (the chapel's render)
      P.layer((g) => {
        const n = Math.max(1, Math.round(box.w / BAY));
        for (let i = 0; i <= n; i++) g.fillRect(box.x0 + (i / n) * box.w - 0.06, box.y0, 0.12, box.h);
        g.fillRect(box.x0, box.y1 - 0.18, box.w, 0.18);
        g.fillRect(box.x0, box.y0, box.w, 0.12);
      }, CREAM, { lip: 0.6 });
    }
    if (windows === 'none' || box.h < 0.5) return P.innerShade(P2.shade(col, -0.6), { alpha: 0.25, blurPx: 8 });
    P.draw((g) => {
      const n = Math.max(1, Math.round(box.w / BAY));
      g.fillStyle = GLASS;
      for (let i = 0; i < n; i++) {
        const x = box.x0 + (i + 0.5) * (box.w / n);
        const w = Math.min(0.34, (box.w / n) * 0.42);
        const y0 = box.y0 + box.h * 0.2;
        const y1 = box.y0 + box.h * 0.74 - w / 2;
        g.beginPath();
        g.moveTo(x - w / 2, y0);
        g.lineTo(x - w / 2, y1);
        if (windows === 'pointed') { g.quadraticCurveTo(x - w / 2, y1 + w * 0.7, x, y1 + w * 1.05); g.quadraticCurveTo(x + w / 2, y1 + w * 0.7, x + w / 2, y1); }
        else g.arc(x, y1, w / 2, Math.PI, 0, true);
        g.lineTo(x + w / 2, y0);
        g.closePath();
        g.fill();
      }
      // a light string course under the eaves
      g.fillStyle = P2.rgba(look === 'red-brick' ? '#e7cfa8' : CREAM, 0.55);
      g.fillRect(box.x0, box.y1 - box.h * 0.08, box.w, box.h * 0.03);
    });
    P.innerShade(P2.shade(col, -0.6), { alpha: 0.25, blurPx: 8 });
  };
}

/** A corbelled brick frieze: a lighter band of small blocks hanging under the eaves (y: the band's top). */
function frieze(g, box, y, col, unit = 0.11) {
  g.fillStyle = P2.shade(col, 0.22);
  g.fillRect(box.x0, y - unit * 0.55, box.w, unit * 0.55);
  g.fillStyle = P2.shade(col, -0.3);
  for (let x = box.x0 + unit * 0.3; x < box.x1; x += unit * 1.4) g.fillRect(x, y - unit * 1.3, unit * 0.7, unit * 0.75);
}

/** A round window: a dark glass disc in a light brick ring, with glazing bars. */
function oculus(g, x, y, r, col) {
  g.fillStyle = P2.shade(col, 0.25);
  g.beginPath(); g.arc(x, y, r * 1.28, 0, 7); g.fill();
  g.fillStyle = GLASS;
  g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.strokeStyle = P2.rgba(CREAM, 0.55); g.lineWidth = r * 0.1;
  g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
}

/** A round-arched shape (a window, a door, a recess) standing on y0, w wide, its springing at y1. */
function arched(g, x, y0, y1, w) {
  g.beginPath();
  g.moveTo(x - w / 2, y0); g.lineTo(x - w / 2, y1);
  g.arc(x, y1, w / 2, Math.PI, 0, true);
  g.lineTo(x + w / 2, y0); g.closePath(); g.fill();
}

/** A wall with its windows placed from data (wallPaint's opts). */
function detailedWall(P, col, look, windows, { bays, band = [0.2, 0.8], frieze: hasFrieze, niche }) {
  const { box } = P;
  P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.12), 0.4);
  if (look === 'red-brick') P.marks('brick', { color: P2.shade(col, -0.45), alpha: 0.3, size: 0.1, units: true });
  P.draw((g) => {
    const n = bays ?? Math.max(1, Math.round(box.w / BAY));
    const y0 = box.y0 + box.h * band[0];
    const y1 = box.y0 + box.h * band[1];
    for (let i = 0; i < n && windows !== 'none'; i++) {
      const x = box.x0 + (i + 0.5) * (box.w / n);
      if (windows === 'oculus') {
        const r = Math.min((box.w / n) * 0.3, (y1 - y0) * 0.36, 0.16);
        if (niche) { g.fillStyle = P2.shade(col, -0.22); arched(g, x, y0, y1 - r * 1.6, r * 3); }
        oculus(g, x, niche ? y1 - r * 2.6 : (y0 + y1) / 2, r, col);
      } else {
        const w = Math.min(0.34, (box.w / n) * 0.42);
        g.fillStyle = GLASS;
        arched(g, x, y0, y1 - w / 2, w);
      }
    }
    if (hasFrieze) frieze(g, box, box.y1, col);
    g.fillStyle = P2.shade(col, -0.2); // a plinth
    g.fillRect(box.x0, box.y0, box.w, Math.min(0.1, box.h * 0.06));
  });
  P.innerShade(P2.shade(col, -0.6), { alpha: 0.25, blurPx: 8 });
}

/**
 * A church front: the end wall and its gable as one face (the face's box: wall below `eaveShare`, gable above). A tall
 * round-arched recess holds a rose window; under it a round-arched portal in stepped brick rings; small round windows in
 * the side bays; a frieze along the eaves line and the rakes. opts: portal, rose, side (round windows either side).
 */
function frontPaint(look, { eaveShare, portal, rose, side }) {
  const col = WALLS[look] ?? WALLS['red-brick'];
  return (P) => {
    const { box } = P;
    const cx = (box.x0 + box.x1) / 2;
    const eave = box.y0 + box.h * eaveShare;
    P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.1), 0.4);
    if (look === 'red-brick') P.marks('brick', { color: P2.shade(col, -0.45), alpha: 0.3, size: 0.1, units: true });
    P.layer((g) => { // the great recess, from above the portal to into the gable
      g.beginPath();
      const w = box.w * 0.56;
      g.moveTo(cx - w / 2, box.y0 + box.h * 0.3); g.lineTo(cx - w / 2, eave - w * 0.05);
      g.arc(cx, eave - w * 0.05, w / 2, Math.PI, 0, true);
      g.lineTo(cx + w / 2, box.y0 + box.h * 0.3); g.closePath(); g.fill();
    }, P2.shade(col, -0.18), { lip: 0.7 });
    P.draw((g) => {
      if (rose) oculus(g, cx, eave - box.w * 0.02, box.w * 0.15, col);
      if (portal) { // stepped rings round a dark door
        const w = box.w * 0.24;
        const top = box.y0 + box.h * 0.26;
        for (const [k, c] of [[1.45, P2.shade(col, -0.28)], [1.22, P2.shade(col, 0.18)], [1, '#3a2a22']]) {
          g.fillStyle = c; arched(g, cx, box.y0, top - (w * k) / 2 + w / 2, w * k);
        }
      }
      if (side) for (const f of [0.16, 0.84]) oculus(g, box.x0 + box.w * f, box.y0 + box.h * 0.3, box.w * 0.05, col);
      frieze(g, box, eave, col);
      // the rakes: a corbelled band along both slopes of the gable
      g.strokeStyle = P2.shade(col, 0.2); g.lineWidth = 0.07;
      g.beginPath(); g.moveTo(box.x0, eave); g.lineTo(cx, box.y1); g.lineTo(box.x1, eave); g.stroke();
      g.fillStyle = P2.shade(col, -0.2);
      g.fillRect(box.x0, box.y0, box.w, Math.min(0.1, box.h * 0.04));
    });
    P.innerShade(P2.shade(col, -0.6), { alpha: 0.25, blurPx: 8 });
  };
}

/** Sandstone (a gable's cross). */
function stonePaint(P) {
  P.gradient(P2.shade(STONE, 0.08), P2.shade(STONE, -0.12), 0.4);
  P.marks('dot', { color: P2.shade(STONE, -0.4), alpha: 0.2, size: 0.03, density: 0.5 });
}

/** A gable: the wall's colour, with a round rose window (or a round blind panel) in the middle. */
function gablePaint(look, rose) {
  const col = WALLS[look] ?? WALLS['red-brick'];
  return (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.1), 0.4);
    if (look === 'red-brick') P.marks('brick', { color: P2.shade(col, -0.45), alpha: 0.3, size: 0.1, units: true });
    const r = Math.min(box.w * 0.14, box.h * 0.22);
    const cx = (box.x0 + box.x1) / 2;
    const cy = box.y0 + box.h * 0.38;
    P.layer((g) => { g.beginPath(); g.arc(cx, cy, r * 1.25, 0, 7); g.fill(); }, P2.shade(col, -0.25), { lip: 0.5 });
    P.draw((g) => {
      g.fillStyle = rose ? GLASS : P2.shade(col, -0.35);
      g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      if (rose) { // the tracery: spokes
        g.strokeStyle = P2.rgba(CREAM, 0.7); g.lineWidth = r * 0.12;
        for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos((k * Math.PI) / 4) * r, cy + Math.sin((k * Math.PI) / 4) * r); g.stroke(); }
      }
    });
  };
}

/** A tower's masonry: patterned brick bands, tall louvred openings near the top, a deep portal at the foot. */
function towerPaint(look, door) {
  const col = WALLS[look] ?? WALLS['red-brick'];
  return (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.06), P2.shade(col, -0.14), 0.4);
    P.marks('brick', { color: P2.shade(col, -0.45), alpha: 0.3, size: 0.1, units: true });
    P.draw((g) => {
      g.fillStyle = P2.rgba('#e7cfa8', 0.5); // patterned bands
      for (const f of [0.34, 0.62, 0.9]) g.fillRect(box.x0, box.y0 + box.h * f, box.w, box.h * 0.012);
      g.fillStyle = GLASS; // a pair of tall louvred openings in the belfry
      const w = Math.min(0.16, box.w * 0.14);
      for (const fx of [0.36, 0.64]) {
        const x = box.x0 + box.w * fx;
        g.fillRect(x - w / 2, box.y0 + box.h * 0.7, w, box.h * 0.15);
        g.beginPath(); g.arc(x, box.y0 + box.h * 0.85, w / 2, Math.PI, 0, true); g.fill();
      }
      g.fillRect(box.x0 + box.w * 0.47, box.y0 + box.h * 0.42, box.w * 0.06, box.h * 0.1); // a slit window
      if (door) { // the entrance portal
        const dw = Math.min(box.w * 0.34, 0.7);
        const cx = (box.x0 + box.x1) / 2;
        g.fillStyle = P2.shade(col, -0.3);
        g.fillRect(cx - dw * 0.7, box.y0, dw * 1.4, box.h * 0.16);
        g.fillStyle = '#4a2f22';
        g.fillRect(cx - dw / 2, box.y0, dw, box.h * 0.13);
        g.beginPath(); g.arc(cx, box.y0 + box.h * 0.13, dw / 2, Math.PI, 0, true); g.fill();
      }
    });
    P.innerShade(P2.shade(col, -0.6), { alpha: 0.25, blurPx: 8 });
  };
}

/** Roofs: tiles (scallops), slate, or copper turned green with standing seams. */
function roofPaint(look) {
  const col = ROOFS[look] ?? ROOFS['red-tile'];
  return (P) => {
    P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.14), 0.5);
    if (look === 'black-felt') { // roofing felt: smooth, with the laps running along the slope
      P.draw((g) => {
        g.strokeStyle = P2.rgba(P2.shade(col, 0.3), 0.45);
        g.lineWidth = 0.015;
        for (let x = P.box.x0; x < P.box.x1; x += 0.2) { g.beginPath(); g.moveTo(x, P.box.y0); g.lineTo(x, P.box.y1); g.stroke(); }
      });
      return;
    }
    if (look === 'copper') {
      P.draw((g) => {
        g.strokeStyle = P2.rgba(P2.shade(col, 0.35), 0.6);
        g.lineWidth = 0.025;
        for (let x = P.box.x0; x < P.box.x1; x += 0.18) { g.beginPath(); g.moveTo(x, P.box.y0); g.lineTo(x, P.box.y1); g.stroke(); }
      });
    } else P.marks('scallop', { color: P2.shade(col, -0.35), alpha: 0.4, size: look === 'slate' ? 0.12 : 0.16, units: true });
  };
}

/** A lantern drum: copper with dark open arches. */
function lanternPaint(P) {
  P.gradient(P2.shade(ROOFS.copper, 0.1), P2.shade(ROOFS.copper, -0.1), 0.5);
  P.draw((g) => {
    g.fillStyle = GLASS;
    const w = P.box.w * 0.5;
    const cx = (P.box.x0 + P.box.x1) / 2;
    g.fillRect(cx - w / 2, P.box.y0 + P.box.h * 0.15, w, P.box.h * 0.5);
    g.beginPath(); g.arc(cx, P.box.y0 + P.box.h * 0.65, w / 2, Math.PI, 0, true); g.fill();
  });
}

/** Paints by role and look, made once, so the print cache can key on them. */
const PAINTS = new Map();
function paintOf(role, shape, extra = '', opts = null) {
  const key = `${role}|${shape.walls}|${shape.windows}|${shape.roof}|${shape.rose ? 1 : 0}|${extra}|${opts ? JSON.stringify(opts) : ''}`;
  if (!PAINTS.has(key)) {
    PAINTS.set(key, {
      wall: () => wallPaint(shape.walls, opts?.windows ?? shape.windows, opts ?? {}),
      front: () => frontPaint(shape.walls, opts),
      stone: () => stonePaint,
      gable: () => gablePaint(shape.walls, shape.rose),
      blind: () => gablePaint(shape.walls, false),
      tower: () => towerPaint(shape.walls, extra === 'door'),
      plain: () => wallPaint(shape.walls, 'none'),
      roof: () => snowy(roofPaint(shape.roof)), // snow in winter (settings.js)
      copper: () => roofPaint('copper'),
      lantern: () => lanternPaint,
    }[role]());
  }
  return { key, paint: PAINTS.get(key) };
}

// ---- faces ----------------------------------------------------------------------------------------------------------

const PRINTS = new Map(); // `${paint key}|${w}|${h}` -> materials: shared by every building
const STEP = 0.25;

/**
 * Builds one building's cards in its own frame (x = u, z = v, y up, all in units) and merges them.
 * @param k height factor (drawn height / true height)
 */
export function builder(H, k, res) {
  const { THREE } = H;
  const group = new THREE.Group();
  const card = { paper: H.paper, thickness: 0.04, edgeWidth: 0.035, folds: [] };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /** A flat card through 3D points (a planar polygon), its printed side facing away from `inside`. */
  function face(pts, { key, paint }, inside) {
    if (pts.length < 3) return;
    let n = [0, 0, 0]; // Newell's normal
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); });
    n = norm(n);
    const c = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length, s[2] + p[2] / pts.length], [0, 0, 0]);
    if (dot(n, sub(c, inside)) < 0) n = [-n[0], -n[1], -n[2]];
    const e1 = Math.abs(n[1]) < 0.97 ? norm(cross([0, 1, 0], n)) : [1, 0, 0]; // level along the face, so prints stand up
    const e2 = cross(n, e1);
    const flat = pts.map((p) => [dot(sub(p, pts[0]), e1), dot(sub(p, pts[0]), e2)]);
    const x0 = Math.min(...flat.map((q) => q[0]));
    const y0 = Math.min(...flat.map((q) => q[1]));
    const local = flat.map(([x, y]) => [x - x0, y - y0]);
    const w = Math.max(STEP, Math.ceil(Math.max(...local.map((q) => q[0])) / STEP) * STEP);
    const h = Math.max(STEP, Math.ceil(Math.max(...local.map((q) => q[1])) / STEP) * STEP);
    const pk = `${key}|${w}|${h}`;
    if (!PRINTS.has(pk)) PRINTS.set(pk, H.printed([[0, 0], [w, 0], [w, h], [0, h]], paint, { res }));
    const m = makeCard(local, { ...card, materials: PRINTS.get(pk) });
    const o = [pts[0][0] + e1[0] * x0 + e2[0] * y0, pts[0][1] + e1[1] * x0 + e2[1] * y0, pts[0][2] + e1[2] * x0 + e2[2] * y0];
    m.position.set(...o);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...e1), new THREE.Vector3(...e2), new THREE.Vector3(...n)));
    group.add(m);
  }

  const U = (m) => m * SCALE; // plan metres -> units
  const Y = (m) => m * SCALE * k; // heights
  return { face, U, Y, done: () => mergeByMaterial(group) };
}

// ---- volumes --------------------------------------------------------------------------------------------------------

/** Walls round a ring of [u, v] (units) from y0 to y1, each painted; returns nothing. */
function walls(b, ring, y0, y1, paintFor, inside) {
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.02) return;
    b.face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], paintFor(i), inside);
  });
}

/** A rectangular hall: walls, and a gabled, hipped or stepped-gable roof along u or v. */
function hall(b, s, v) {
  const [u0, u1, v0, v1] = v.rect.map(b.U);
  const base = b.Y(v.from ?? 0);
  const eave = base + b.Y(v.wall);
  const ridge = eave + b.Y(v.roof?.h ?? 0);
  const inside = [(u0 + u1) / 2, (base + ridge) / 2, (v0 + v1) / 2];
  const along = v.roof?.along ?? 'u';
  const ends = v.roof?.ends ?? 'plain';
  // the long sides' and the ends' windows, from the volume's own data where it has it (a measured building)
  const sideOpts = v.sides ? { ...v.sides, band: v.sides.band && bandOf(v.sides.band, v, v.sideFrom ?? 0) } : null;
  const wall = paintOf('wall', s, '', sideOpts);
  const endWall = v.endSides ? paintOf('wall', s, '', { ...v.endSides, band: v.endSides.band && bandOf(v.endSides.band, v) }) : wall;
  // the long walls may start higher (a nave's clerestory over its aisles' roofs: the rest is hidden), its ends with a
  // front (v.fronts: { u0, u1 }) are drawn with their gable as one face below
  const sideBase = v.sideFrom !== undefined ? base + b.Y(v.sideFrom) : base;
  const ring = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4];
    const isEnd = i === 1 || i === 3;
    if (isEnd && v.fronts?.[i === 1 ? 'u1' : 'u0'] && along === 'u') return;
    const y0 = isEnd ? base : sideBase;
    b.face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], eave, q[1]], [p[0], eave, p[1]]], isEnd ? endWall : wall, inside);
  });
  if (v.roof?.lean) { // a lean-to: one slope, high on the `lean` side (an aisle against its nave)
    const roof = paintOf('roof', s);
    const hiV = v.roof.lean === 'v+' ? v1 : v0;
    const loV = v.roof.lean === 'v+' ? v0 : v1;
    b.face([[u0, eave, loV], [u1, eave, loV], [u1, ridge, hiV], [u0, ridge, hiV]], roof, inside);
    for (const u of [u0, u1]) b.face([[u, eave, loV], [u, eave, hiV], [u, ridge, hiV]], endWall, inside);
    return;
  }
  if (!v.roof || !v.roof.h) { b.face([[u0, eave, v0], [u1, eave, v0], [u1, eave, v1], [u0, eave, v1]], paintOf('roof', s), [inside[0], base, inside[2]]); return; }
  const roof = paintOf('roof', s);
  // frame the roof as running along x: corners [a0, a1] along, [c0, c1] across
  const P = along === 'u' ? (a, y, c) => [a, y, c] : (a, y, c) => [c, y, a];
  const [a0, a1, c0, c1] = along === 'u' ? [u0, u1, v0, v1] : [v0, v1, u0, u1];
  const cm = (c0 + c1) / 2;
  const hipIn = ends === 'hip' ? Math.min((c1 - c0) / 2, (a1 - a0) / 2) : 0;
  const r0 = a0 + hipIn;
  const r1 = a1 - hipIn;
  b.face([P(a0, eave, c0), P(a1, eave, c0), P(r1, ridge, cm), P(r0, ridge, cm)], roof, inside);
  b.face([P(a0, eave, c1), P(a1, eave, c1), P(r1, ridge, cm), P(r0, ridge, cm)], roof, inside);
  if (ends === 'hip') {
    b.face([P(a0, eave, c0), P(a0, eave, c1), P(r0, ridge, cm)], roof, inside);
    b.face([P(a1, eave, c0), P(a1, eave, c1), P(r1, ridge, cm)], roof, inside);
    return;
  }
  const gable = paintOf(ends === 'stepped' ? 'blind' : 'gable', s);
  for (const a of [a0, a1]) {
    const front = along === 'u' && v.fronts?.[a === a1 ? 'u1' : 'u0'];
    if (front) { // the end wall and its gable as one face, and a cross on the apex
      const eaveShare = (eave - base) / (ridge - base);
      b.face([P(a, base, c0), P(a, base, c1), P(a, eave, c1), P(a, ridge, cm), P(a, eave, c0)], paintOf('front', s, '', { ...front, cross: undefined, eaveShare: Math.round(eaveShare * 100) / 100 }), inside);
      if (front.cross) {
        const h = b.Y(front.cross);
        const w = h * 0.62;
        const t = h * 0.16; // the bars' thickness
        const out = a === a1 ? 0.01 : -0.01; // a hair proud of the gable
        const at = (c, y) => P(a + out, y, c);
        const y0 = ridge - h * 0.1;
        const armY = y0 + h * 0.62;
        b.face([at(cm - t / 2, y0), at(cm + t / 2, y0), at(cm + t / 2, armY - t / 2), at(cm + w / 2, armY - t / 2), at(cm + w / 2, armY + t / 2), at(cm + t / 2, armY + t / 2), at(cm + t / 2, y0 + h), at(cm - t / 2, y0 + h), at(cm - t / 2, armY + t / 2), at(cm - w / 2, armY + t / 2), at(cm - w / 2, armY - t / 2), at(cm - t / 2, armY - t / 2)], paintOf('stone', s), inside);
      }
      continue;
    }
    if (ends === 'stepped') { // stepped gables (kamtakker): five steps each side, standing a little proud of the roof
      const steps = 5;
      const rise = (ridge - eave) * 1.12;
      const pts = [P(a, eave, c0)];
      for (let i = 0; i < steps; i++) {
        const c = c0 + ((cm - c0) * i) / steps;
        const y = eave + (rise * (i + 1)) / (steps + 0.4);
        pts.push(P(a, y, c), P(a, y, c + (cm - c0) / steps));
      }
      for (let i = steps - 1; i >= 0; i--) {
        const c = c1 - ((c1 - cm) * i) / steps;
        const y = eave + (rise * (i + 1)) / (steps + 0.4);
        pts.push(P(a, y, c - (c1 - cm) / steps), P(a, y, c));
      }
      pts.push(P(a, eave, c1));
      b.face(pts, gable, inside);
    } else b.face([P(a, eave, c0), P(a, eave, c1), P(a, ridge, cm)], gable, inside);
  }
}

/** A band [from, to] in metres above the volume's base, as shares of a wall from `from` up to the eaves. */
const bandOf = ([a, c], v, from = 0) => [(a - from) / (v.wall - from), (c - from) / (v.wall - from)].map((x) => Math.round(x * 100) / 100);

/** A three-sided chancel: walls along the polyline, roof triangles up to the ridge's end. */
function apse(b, s, v) {
  const pts = v.pts.map(([u, w]) => [b.U(u), b.U(w)]);
  const eave = b.Y(v.wall);
  const top = [b.U(v.ridge[0]), b.Y(v.ridge[2]), b.U(v.ridge[1])];
  const inside = [top[0], eave / 2, top[2]];
  const wall = paintOf('wall', s);
  const roof = paintOf('roof', s);
  for (let i = 0; i < pts.length - 1; i++) {
    const [p, q] = [pts[i], pts[i + 1]];
    b.face([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], eave, q[1]], [p[0], eave, p[1]]], wall, inside);
    b.face([[p[0], eave, p[1]], [q[0], eave, q[1]], top], roof, [top[0], 0, top[2]]);
  }
}

/** A ring of n-gon bands round (x, z) through a profile of [y, r] (units), each band a ring of flat trapezoids. */
function lathe(b, x, z, profile, sides, look, inside) {
  for (let i = 0; i < profile.length - 1; i++) {
    const [ya, ra] = profile[i];
    const [yb, rb] = profile[i + 1];
    for (let j = 0; j < sides; j++) {
      const t0 = ((j + 0.5) / sides) * 2 * Math.PI;
      const t1 = ((j + 1.5) / sides) * 2 * Math.PI;
      const pa0 = [x + Math.cos(t0) * ra, ya, z + Math.sin(t0) * ra];
      const pa1 = [x + Math.cos(t1) * ra, ya, z + Math.sin(t1) * ra];
      const pb0 = [x + Math.cos(t0) * rb, yb, z + Math.sin(t0) * rb];
      const pb1 = [x + Math.cos(t1) * rb, yb, z + Math.sin(t1) * rb];
      const pts = rb < 1e-4 ? [pa0, pa1, pb0] : ra < 1e-4 ? [pa0, pb0, pb1] : [pa0, pa1, pb1, pb0];
      b.face(pts, look, inside ?? [x, (ya + yb) / 2, z]);
    }
  }
}

/** A square tower: corner buttresses, masonry with a portal on its outer face, and its top stacked up. */
function tower(b, s, v, centre) {
  const [u0, u1, v0, v1] = v.rect.map(b.U);
  const [cx, cz] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const top = b.Y(v.wall);
  const inside = [cx, top / 2, cz];
  // the portal goes on the face that looks away from the rest of the church
  const faces = [[[u0, v0], [u1, v0]], [[u1, v0], [u1, v1]], [[u1, v1], [u0, v1]], [[u0, v1], [u0, v0]]];
  const away = faces.map(([p, q]) => Math.hypot((p[0] + q[0]) / 2 - centre[0], (p[1] + q[1]) / 2 - centre[1]));
  const door = away.indexOf(Math.max(...away));
  walls(b, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], 0, top, (i) => paintOf('tower', s, i === door ? 'door' : ''), inside);
  if (v.buttresses) { // stepped corner piers: a broad lower stage, a slimmer upper one
    const plain = paintOf('plain', s);
    const d = b.U(1.1);
    for (const [px, pz] of [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]) {
      for (const [h0, h1, k] of [[0, b.Y(v.buttresses) * 0.55, 1], [b.Y(v.buttresses) * 0.55, b.Y(v.buttresses), 0.65]]) {
        const r = d * k;
        const ring = [[px - r, pz - r], [px + r, pz - r], [px + r, pz + r], [px - r, pz + r]];
        walls(b, ring, h0, h1, () => plain, [px, (h0 + h1) / 2, pz]);
        b.face(ring.map(([x, z]) => [x, h1, z]), paintOf('roof', s), [px, h0, pz]);
      }
    }
  }
  let y = top;
  const half = Math.min(u1 - u0, v1 - v0) / 2;
  const copper = paintOf('copper', s);
  for (const t of v.top ?? []) {
    const h = b.Y(t.h);
    if (t.kind === 'gables') { // a pointed gable over each face; the spire rises from behind them
      const blind = paintOf('blind', s);
      for (const [p, q] of faces) b.face([[p[0], y, p[1]], [q[0], y, q[1]], [(p[0] + q[0]) / 2, y + h, (p[1] + q[1]) / 2]], blind, [cx, y, cz]);
      continue; // the gables stand round the spire's foot: the spire starts at the same height
    }
    if (t.kind === 'spire') { lathe(b, cx, cz, [[y, half * 0.96], [y + h, 0]], t.sides ?? 8, copper); y += h; continue; }
    if (t.kind === 'bell') { // a curved (bell-cast) pyramid: flared at the eaves, steep at the top
      const prof = [[0, 1.08], [0.18, 0.86], [0.5, 0.52], [0.82, 0.18], [1, 0]];
      for (let i = 0; i < prof.length - 1; i++) {
        const [fa, ka] = prof[i];
        const [fb, kb] = prof[i + 1];
        const sqA = [[cx - (u1 - u0) / 2 * ka, cz - (v1 - v0) / 2 * ka], [cx + (u1 - u0) / 2 * ka, cz - (v1 - v0) / 2 * ka], [cx + (u1 - u0) / 2 * ka, cz + (v1 - v0) / 2 * ka], [cx - (u1 - u0) / 2 * ka, cz + (v1 - v0) / 2 * ka]];
        const sqB = [[cx - (u1 - u0) / 2 * kb, cz - (v1 - v0) / 2 * kb], [cx + (u1 - u0) / 2 * kb, cz - (v1 - v0) / 2 * kb], [cx + (u1 - u0) / 2 * kb, cz + (v1 - v0) / 2 * kb], [cx - (u1 - u0) / 2 * kb, cz + (v1 - v0) / 2 * kb]];
        for (let j = 0; j < 4; j++) {
          const a0 = sqA[j], a1 = sqA[(j + 1) % 4], b0 = sqB[j], b1 = sqB[(j + 1) % 4];
          const ya = y + h * fa;
          const yb = y + h * fb;
          const pts = kb < 1e-4 ? [[a0[0], ya, a0[1]], [a1[0], ya, a1[1]], [cx, yb, cz]] : [[a0[0], ya, a0[1]], [a1[0], ya, a1[1]], [b1[0], yb, b1[1]], [b0[0], yb, b0[1]]];
          b.face(pts, copper, [cx, y, cz]);
        }
      }
      y += h;
      continue;
    }
    if (y === top) b.face([[u0, top, v0], [u1, top, v0], [u1, top, v1], [u0, top, v1]], copper, [cx, 0, cz]); // a lid under the onions
    const r = b.U(t.r ?? 0.3);
    if (t.kind === 'onion') lathe(b, cx, cz, [[y, r * 0.7], [y + h * 0.35, r], [y + h * 0.62, r * 0.82], [y + h * 0.88, r * 0.25], [y + h, r * 0.12]], 8, copper);
    else if (t.kind === 'lantern') lathe(b, cx, cz, [[y, r], [y + h, r]], 8, paintOf('lantern', s));
    else if (t.kind === 'needle') lathe(b, cx, cz, [[y, b.U(0.25)], [y + h, 0]], 6, copper);
    y += h;
  }
  return y;
}

/** A building from its shape: returns [hinge]. k: drawn height over true height. */
export function shapedBuilding(H, popup, shape, { k = 1, res = 0.7 } = {}) {
  const b = builder(H, k, res);
  const halls = shape.volumes.filter((v) => v.type === 'hall');
  const centre = halls.length ? [b.U(halls.reduce((s, v) => s + (v.rect[0] + v.rect[1]) / 2, 0) / halls.length), b.U(halls.reduce((s, v) => s + (v.rect[2] + v.rect[3]) / 2, 0) / halls.length)] : [0, 0];
  let height = 0;
  for (const v of shape.volumes) {
    if (v.type === 'hall') { hall(b, shape, v); height = Math.max(height, b.Y((v.from ?? 0) + v.wall + (v.roof?.h ?? 0))); }
    else if (v.type === 'apse') apse(b, shape, v);
    else if (v.type === 'tower') height = Math.max(height, tower(b, shape, v, centre));
    else if (v.type === 'fleche') {
      const [x, z] = v.at.map(b.U);
      const r = b.U(v.r);
      const y0 = b.Y(v.base);
      const h = b.Y(v.h);
      lathe(b, x, z, [[y0, r], [y0 + h * 0.3, r], [y0 + h, 0]], 8, paintOf('copper', shape));
      height = Math.max(height, y0 + h);
    } else if (v.type === 'turret') {
      const [x, z] = v.at.map(b.U);
      const r = b.U(v.size) / 2;
      const y0 = b.Y(v.base);
      const y1 = y0 + b.Y(v.h) * 0.45;
      const ring = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
      walls(b, ring, y0, y1, () => paintOf('lantern', shape), [x, (y0 + y1) / 2, z]);
      for (let i = 0; i < 4; i++) { const [p, q] = [ring[i], ring[(i + 1) % 4]]; b.face([[p[0], y1, p[1]], [q[0], y1, q[1]], [x, y0 + b.Y(v.h), z]], paintOf('copper', shape), [x, y0, z]); }
    } else if (v.type === 'poly') {
      const ring = v.pts.map(([u, w]) => [b.U(u), b.U(w)]);
      const [cx, cz] = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
      const eave = b.Y(v.wall);
      const apex = eave + b.Y(v.roof?.h ?? 0);
      walls(b, ring, 0, eave, () => paintOf('wall', shape), [cx, eave / 2, cz]);
      ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; b.face([[p[0], eave, p[1]], [q[0], eave, q[1]], [cx, apex, cz]], paintOf('roof', shape), [cx, 0, cz]); });
      height = Math.max(height, apex);
    }
  }
  const inner = new H.THREE.Group();
  inner.add(b.done());
  inner.rotation.y = -shape.angle; // the frame's u axis along the shape's bearing
  const node = new H.THREE.Group();
  node.add(inner);
  const hinge = popup(null, null, { node, height, x: shape.x, z: shape.z, yaw: 0, level: true });
  hinge.grow = true; // rises and sinks straight up and down, like the blocks
  return [hinge];
}
