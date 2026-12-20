/**
 * Measured town houses: a block drawn from the building pipeline's record (tools/buildings, docs/building-data.md) and
 * its look (src/data/building-looks.js), in the Copenhagen travel-poster style: walls to the measured gutter, a row of
 * windows for every storey in white frames with glazing bars, white cornices and floor bands, painted front doors or
 * shopfronts on the ground floor; the roof to its measured ridge, pitched (hipped round the real outline) or a mansard
 * with white dormers, under red tiles, slate or felt, with chimneys.
 *
 * Heights are true (metres times SCALE), like the cemetery's buildings: a 5-storey tenement stands about 16 m.
 * The roof is built by insetting the outline: each wall's roof face slopes in to the inset outline, and what is left on
 * top is flat (so an L or a courtyard block gets a sensible roof without a full roof skeleton).
 *
 * Every measured building in the map is drawn so (looks: core/world/facades.js), so the walls share their prints: one
 * print per look and storey count, a strip TILE_BAYS bays wide at a nominal height, repeated along each wall and
 * stretched to its real height (storeys keep their share of it). A plain look (a shed) has no windows.
 */
import * as P2 from '../../../engine/print.js';
import { makeCard } from '../../../engine/cards.js';
import { mergeByMaterial } from './merge.js';
import { builder } from './architecture.js';
import { signedArea, inPolygon } from '../../../core/map/math.js';
import { simplifyRing } from '../../../core/map/convex.js';
import { SCALE } from '../../../config.js';
import { snowy } from '../settings.js';
import { getImage, tileImageUp } from '../../../assets/images.js';
import { facadeSlot } from '../../../assets/image-slots.js';

const TRIM = '#f4efe4';
const GLASS = '#34465a';
const ROOFS = { 'red-tile': '#b65a3c', grey: '#5d6168', slate: '#56595f', 'black-felt': '#45464a', metal: '#6b7178', green: '#6f8a58', glass: '#8fa6b4' };
const BAY = 2.7 * SCALE; // units between window columns (2.7 m)
const TILE_BAYS = 5; // a wall print's width, in bays: repeated along the wall (a door every fifth bay)
const STOREY = 3.1 * SCALE; // a wall print's storey (the wall stretches it to its own)
const MAX_RISE = 6; // m: a roof rises at most this far over the gutter (taller tops are towers and stair houses)
const PITCH = 40; // degrees: a pitched roof's slope (where the ridge allows)
const MANSARD = { inset: 1.0, rise: 3.0, top: 22 }; // metres in and up for the steep part; the upper slope's pitch

// ---- prints ---------------------------------------------------------------------------------------------------------

/** One window: a white frame, dark glass, a mullion and a transom, a sill. Centred on x, from y0 up h. */
function windowAt(g, x, y0, w, h) {
  const f = w * 0.14;
  g.fillStyle = TRIM;
  g.fillRect(x - w / 2 - f, y0 - f, w + 2 * f, h + 2 * f);
  g.fillRect(x - w / 2 - f * 2, y0 - f * 2.2, w + f * 4, f * 1.2); // the sill
  g.fillStyle = GLASS;
  g.fillRect(x - w / 2, y0, w, h);
  g.fillStyle = TRIM;
  g.fillRect(x - f * 0.35, y0, f * 0.7, h); // mullion
  g.fillRect(x - w / 2, y0 + h * 0.66, w, f * 0.7); // transom
}

/** The facade: `levels` storeys of windows on a wall `h` units tall, starting a bay's half in, so prints line up. */
function facadePaint(look, levels) {
  const wall = look.wall;
  return (P) => {
    const { box } = P;
    const art = getImage(facadeSlot(look));
    if (art) P.draw((g) => tileImageUp(g, art, box)); // custom wall tile: one image tall, repeated along the strip
    else {
      P.gradient(P2.shade(wall, 0.07), P2.shade(wall, -0.07), 0.35);
      if (look.brick) P.marks('brick', { color: P2.shade(wall, -0.45), alpha: 0.26, size: 0.1, units: true });
      if (look.plain) P.marks('stripe', { color: P2.shade(wall, -0.3), alpha: 0.2, size: 0.12, units: true, angle: Math.PI / 2 });
    }
    P.draw((g) => {
      if (look.plain) return;
      const plinth = Math.min(0.12, box.h * 0.04);
      const cornice = Math.min(0.16, box.h * 0.05);
      const storey = (box.h - plinth - cornice) / levels;
      const bays = Math.max(1, Math.floor(box.w / BAY));
      const xs = Array.from({ length: bays }, (_, i) => box.x0 + (i + 0.5) * BAY);
      const ww = BAY * 0.42;
      // the plinth and the cornice, and a band over the ground floor
      g.fillStyle = P2.shade(wall, -0.3);
      g.fillRect(box.x0 - 1, box.y0, box.w + 2, plinth);
      g.fillStyle = TRIM;
      g.fillRect(box.x0 - 1, box.y1 - cornice, box.w + 2, cornice);
      g.fillStyle = P2.rgba('#000000', 0.18);
      g.fillRect(box.x0 - 1, box.y1 - cornice * 1.35, box.w + 2, cornice * 0.35);
      if (levels > 1) { g.fillStyle = TRIM; g.fillRect(box.x0 - 1, box.y0 + plinth + storey - 0.025, box.w + 2, 0.05); }
      // the upper floors: a window in every bay
      for (let s = 1; s < levels; s++) {
        const y = box.y0 + plinth + s * storey;
        for (const x of xs) windowAt(g, x, y + storey * 0.24, ww, storey * 0.56);
      }
      // the ground floor: shopfronts, or front doors and windows
      const y = box.y0 + plinth;
      xs.forEach((x, i) => {
        if (look.shop) {
          if (i % 4 === 2) return doorAt(g, x, y, storey, look.door);
          g.fillStyle = TRIM;
          g.fillRect(x - BAY * 0.42, y + storey * 0.08, BAY * 0.84, storey * 0.72);
          g.fillStyle = GLASS;
          g.fillRect(x - BAY * 0.37, y + storey * 0.12, BAY * 0.74, storey * 0.62);
          g.fillStyle = P2.shade(look.door, 0.1); // a fascia board over the shop window
          g.fillRect(x - BAY * 0.42, y + storey * 0.8, BAY * 0.84, storey * 0.1);
        } else if (i % 5 === 2) doorAt(g, x, y, storey, look.door);
        else windowAt(g, x, y + storey * 0.28, ww, storey * 0.5);
      });
    });
    P.innerShade(P2.shade(wall, -0.6), { alpha: 0.18, blurPx: 8 });
  };
}

/** A front door: painted, in a white frame with a fanlight. */
function doorAt(g, x, y, storey, colour) {
  const w = BAY * 0.36;
  const h = storey * 0.74;
  g.fillStyle = TRIM;
  g.fillRect(x - w / 2 - 0.03, y, w + 0.06, h + 0.04);
  g.fillStyle = colour;
  g.fillRect(x - w / 2, y, w, h * 0.78);
  g.fillStyle = GLASS;
  g.fillRect(x - w / 2, y + h * 0.82, w, h * 0.16);
}

/** A roof slope: tiles (red: scallops), slate or felt; on a mansard's steep slope, a row of white dormers. */
function roofPaint(look, dormers) {
  const col = ROOFS[look] ?? ROOFS.grey;
  return (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.12), 0.5);
    if (look === 'red-tile') P.marks('scallop', { color: P2.shade(col, -0.35), alpha: 0.42, size: 0.14, units: true });
    else P.marks('scallop', { color: P2.shade(col, -0.3), alpha: 0.25, size: 0.1, units: true });
    if (!dormers) return;
    P.draw((g) => {
      const n = Math.max(0, Math.floor(box.w / BAY));
      for (let i = 0; i < n; i++) {
        const x = box.x0 + (i + 0.5) * BAY;
        const w = BAY * 0.36;
        const y0 = box.y0 + box.h * 0.22;
        const h = box.h * 0.46;
        g.fillStyle = TRIM; // the dormer's face, with a little pediment
        g.beginPath();
        g.moveTo(x - w / 2 - 0.04, y0); g.lineTo(x - w / 2 - 0.04, y0 + h); g.lineTo(x, y0 + h + w * 0.45); g.lineTo(x + w / 2 + 0.04, y0 + h); g.lineTo(x + w / 2 + 0.04, y0);
        g.closePath(); g.fill();
        g.fillStyle = GLASS;
        g.fillRect(x - w / 2 + 0.03, y0 + 0.04, w - 0.06, h - 0.08);
        g.fillStyle = TRIM;
        g.fillRect(x - 0.012, y0 + 0.04, 0.024, h - 0.08);
      }
    });
  };
}

function chimneyPaint(P) {
  const col = '#9a4a36';
  P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.12), 0.4);
  P.marks('brick', { color: P2.shade(col, -0.45), alpha: 0.3, size: 0.06, units: true });
  P.draw((g) => { g.fillStyle = TRIM; g.fillRect(P.box.x0, P.box.y1 - 0.04, P.box.w, 0.04); });
}

// paints and prints, shared by every measured block
const PAINTS = new Map();
const paint = (key, make) => {
  if (!PAINTS.has(key)) PAINTS.set(key, { key, paint: make() });
  return PAINTS.get(key);
};
const wallPrints = new Map();

/**
 * A look's wall materials: its facade printed once on a strip TILE_BAYS bays wide and h0 high, with no cut edge at
 * the sides (the strip repeats along the wall: the texture wraps), and no back (the walls close round the house).
 */
function wallPrint(H, look, levels, h0) {
  const key = `${look.wall}|${look.brick ? 1 : 0}|${look.shop ? 1 : 0}|${look.plain ? 1 : 0}|${look.door}|${levels}`;
  if (!wallPrints.has(key)) {
    const w = TILE_BAYS * BAY;
    const card = makeCard([[0, 0], [w, 0], [w, h0], [0, h0]], { paint: facadePaint(look, levels), paper: H.paper, thickness: 0.06, edgeWidth: 0.05, pxPerUnit: 24, effects: 1, back: false, folds: ['bottom', 'left', 'right'], seed: wallPrints.size + 7 });
    const mats = card.material;
    for (const m of [mats[0]]) {
      for (const t of [m.map, m.emissiveMap]) if (t) {
        t.wrapS = H.THREE.RepeatWrapping;
        t.wrapT = H.THREE.ClampToEdgeWrapping;
        t.colorSpace = H.THREE.SRGBColorSpace;
        t.needsUpdate = true;
      }
    }
    wallPrints.set(key, mats);
  }
  return wallPrints.get(key);
}

// ---- the roof -------------------------------------------------------------------------------------------------------

/** The ring moved in by d (units), each edge parallel to its own; null where it would turn inside out. */
function inset(ring, d) {
  const n = ring.length;
  const sign = signedArea(ring) > 0 ? 1 : -1; // inward: to the left of each edge for one winding, the right for the other
  const lines = ring.map((p, i) => {
    const q = ring[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [nx, nz] = [(-(q[1] - p[1]) / L) * sign, ((q[0] - p[0]) / L) * sign];
    return { p: [p[0] + nx * d, p[1] + nz * d], u: [(q[0] - p[0]) / L, (q[1] - p[1]) / L] };
  });
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = lines[(i + n - 1) % n];
    const b = lines[i];
    const den = a.u[0] * b.u[1] - a.u[1] * b.u[0];
    if (Math.abs(den) < 1e-6) { out.push(b.p); continue; } // straight on: the offset point
    const t = ((b.p[0] - a.p[0]) * b.u[1] - (b.p[1] - a.p[1]) * b.u[0]) / den;
    out.push([a.p[0] + a.u[0] * t, a.p[1] + a.u[1] * t]);
  }
  // every edge must still run the way it did, and not have shrunk past nothing
  for (let i = 0; i < n; i++) {
    const [p, q] = [out[i], out[(i + 1) % n]];
    const [a, b] = [ring[i], ring[(i + 1) % n]];
    if ((q[0] - p[0]) * (b[0] - a[0]) + (q[1] - p[1]) * (b[1] - a[1]) <= 0) return null;
  }
  return Math.sign(signedArea(out)) === Math.sign(signedArea(ring)) ? out : null;
}

/** The largest inset up to d that still holds (halving down from d). */
function safeInset(ring, d) {
  for (let k = 0; k < 12; k++, d *= 0.7) { const r = inset(ring, d); if (r) return [r, d]; }
  return [ring, 0];
}

/** Roof faces from `ring` at y0 up to its inset at y1 (each wall's slope), returns the inset ring. */
function slope(b, ring, y0, d, rise, look, dormers, below) {
  const [inner, done] = safeInset(ring, d);
  const y1 = y0 + (d > 0 ? rise * (done / d) : 0);
  if (done <= 0) return [ring, y0];
  const p = paint(`roof|${look}|${dormers ? 1 : 0}`, () => snowy(roofPaint(look, dormers)));
  ring.forEach((a, i) => {
    const c = ring[(i + 1) % ring.length];
    const [ai, ci] = [inner[i], inner[(i + 1) % ring.length]];
    if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 0.02) return;
    b.face([[a[0], y0, a[1]], [c[0], y0, c[1]], [ci[0], y1, ci[1]], [ai[0], y1, ai[1]]], p, below);
  });
  return [inner, y1];
}

// ---- the block ------------------------------------------------------------------------------------------------------

/**
 * @param blk a block thing ({ pts (units), buildingId, record: { eaves, ridge (m), roof, roofLook, storeys } })
 * @param look its look (data/building-looks.js, or core/world/facades.js lookOf)
 * @param r its record (blk.record, or a guess: core/world/facades.js recordGuess)
 * @returns [hinge], or null for a degenerate outline
 */
export function townhouse(H, popup, blk, look, r = blk.record) {
  let ring = simplifyRing(blk.pts);
  if (ring.length < 3 || Math.abs(signedArea(ring)) < 0.05) return null;
  if (signedArea(ring) > 0) ring = ring.slice().reverse();
  const h = r.eaves * SCALE;
  // storeys: the register's, unless they would be under 2.7 m each (the register counts a part the outline doesn't hold)
  const levels = Math.max(1, Math.min(r.storeys || 1, Math.floor((r.eaves - 0.5) / 2.7)));
  const n = ring.length;
  const [cx, cz] = ring.reduce(([sx, sz], [x, z]) => [sx + x / n, sz + z / n], [0, 0]);
  const local = ring.map(([x, z]) => [x - cx, z - cz]);

  // the walls: a card along every edge, facing out; its print is the look's strip (wallPrint), repeated along it and
  // stretched to the wall's height
  const node = new H.THREE.Group();
  const H0 = levels * STOREY + 1.0 * SCALE; // the print's height: the storeys, a plinth and a cornice
  const mats = wallPrint(H, look, levels, H0);
  for (let i = 0; i < n; i++) {
    let [a, c] = [local[i], local[(i + 1) % n]];
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L < 0.05) continue;
    const [mx, mz] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    if (inPolygon(mx + (-(c[1] - a[1]) / L) * 0.05, mz + ((c[0] - a[0]) / L) * 0.05, local)) [a, c] = [c, a];
    const m = makeCard([[0, 0], [L, 0], [L, H0], [0, H0]], { thickness: 0.06, materials: mats });
    m.scale.y = h / H0;
    m.position.set(a[0], 0, a[1]);
    m.rotation.y = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
    node.add(m);
  }

  // the roof
  const b = builder(H, 1, 0.5);
  const below = [0, -20, 0];
  const rise = Math.min(MAX_RISE, Math.max(0, r.ridge - r.eaves));
  const roofLook = r.roofLook ?? 'grey';
  let top = local;
  let y = h;
  if (r.roof === 'mansard') {
    const steep = Math.min(MANSARD.rise, rise);
    [top, y] = slope(b, top, y, MANSARD.inset * SCALE, steep * SCALE, roofLook, true, below);
    const rest = rise - steep;
    if (rest > 0.3) [top, y] = slope(b, top, y, (rest / Math.tan((MANSARD.top * Math.PI) / 180)) * SCALE, rest * SCALE, roofLook, false, below);
  } else if (r.roof === 'pitched' && rise > 0.3) {
    [top, y] = slope(b, top, y, (rise / Math.tan((PITCH * Math.PI) / 180)) * SCALE, rise * SCALE, roofLook, false, below);
  }
  b.face(top.map(([x, z]) => [x, y, z]), paint(`flat|${roofLook}`, () => snowy(roofPaint(roofLook, false))), below);
  // chimneys: a pair on the roof's top, along its longest edge
  let longest = 0;
  top.forEach((p, i) => { const q = top[(i + 1) % top.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > Math.hypot(top[(longest + 1) % top.length][0] - top[longest][0], top[(longest + 1) % top.length][1] - top[longest][1])) longest = i; });
  const [tcx, tcz] = top.reduce(([sx, sz], [x, z]) => [sx + x / top.length, sz + z / top.length], [0, 0]);
  const [p0, p1] = [top[longest], top[(longest + 1) % top.length]];
  const s = 0.75 * SCALE;
  const ch = paint('chimney', () => chimneyPaint);
  for (const f of [0.25, 0.75]) {
    const [x, z] = [tcx + (p0[0] + (p1[0] - p0[0]) * f - tcx) * 0.55, tcz + (p0[1] + (p1[1] - p0[1]) * f - tcz) * 0.55];
    const sq = [[x - s / 2, z - s / 2], [x + s / 2, z - s / 2], [x + s / 2, z + s / 2], [x - s / 2, z + s / 2]];
    const [ya, yb] = [y - 0.1, y + 1.4 * SCALE];
    sq.forEach((p, i) => { const q = sq[(i + 1) % 4]; b.face([[p[0], ya, p[1]], [q[0], ya, q[1]], [q[0], yb, q[1]], [p[0], yb, p[1]]], ch, [x, ya, z]); });
  }
  node.add(b.done());

  const merged = new H.THREE.Group();
  merged.add(mergeByMaterial(node));
  const hinge = popup(null, null, { node: merged, height: y + 1.4 * SCALE, x: cx, z: cz, yaw: 0, level: true });
  hinge.grow = true;
  return [hinge];
}
