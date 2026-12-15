/**
 * Which colour each town house is painted (data/building-palette.js), decided once for the whole map when the world
 * is packed (scripts/pack-world.mjs), so neighbours can differ:
 *
 *   1. its kind of wall, from the building pipeline's record (tools/buildings: BBR's wall material and year) where
 *      there is one: concrete, wood, metal as recorded; brick or unknown by its age, as Nørrebro was built: before the
 *      1890s mostly plastered and painted, 1895-1950 mostly bare red or yellow brick, after that brick and concrete.
 *      A building without a record (Frederiksberg, outside the city's data) by a guess from its id alike.
 *   2. its slot in that kind's colours: its own pick (from its id), unless a building it touches already has that
 *      colour, then the next free one.
 *
 * And, at play, its look (lookOf) and, for a building the pipeline hasn't measured, a record to build it by
 * (recordGuess): its storeys' height to the gutter, a pitched roof.
 */
import { KINDS, PALETTE, DOORS, ROOF_LOOKS } from '../../data/building-palette.js';

/** 0..1 from a string, the same every time. */
export function hashOf(s) {
  let h = 2166136261;
  for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return (h % 100003) / 100003;
}

/** The kind of wall: record { wall, year } (either may be missing), h a 0..1 pick. */
export function kindOf(record, h) {
  const wall = record?.wall ?? null;
  const year = record?.year ?? null;
  if (wall === 'concrete') return 'concrete';
  if (wall === 'wood' || wall === 'timber-frame') return 'wood';
  if (wall === 'metal' || wall === 'glass') return 'metal';
  if (year === null) return h < 0.45 ? 'plaster' : h < 0.85 ? 'brick' : 'yellowBrick';
  if (year < 1895) return h < 0.7 ? 'plaster' : 'brick';
  if (year < 1950) return h < 0.35 ? 'plaster' : h < 0.8 ? 'brick' : 'yellowBrick';
  if (year < 1990) return h < 0.55 ? 'brick' : h < 0.8 ? 'yellowBrick' : 'concrete';
  return h < 0.4 ? 'concrete' : h < 0.7 ? 'brick' : 'plaster';
}

/**
 * Colour every building: [{ id, pts (metres), record? }] -> Map id -> [kind code, slot]. Buildings touch when an
 * outline point lies within `touch` metres of the other's outline (a shared party wall).
 */
export function colourBuildings(buildings, touch = 1.5) {
  const cell = 20;
  const grid = new Map();
  const boxes = buildings.map((b) => {
    const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
    return [Math.min(...xs) - touch, Math.min(...zs) - touch, Math.max(...xs) + touch, Math.max(...zs) + touch];
  });
  boxes.forEach((bx, i) => {
    for (let gx = Math.floor(bx[0] / cell); gx <= Math.floor(bx[2] / cell); gx++) {
      for (let gz = Math.floor(bx[1] / cell); gz <= Math.floor(bx[3] / cell); gz++) {
        const k = `${gx},${gz}`;
        (grid.get(k) ?? grid.set(k, []).get(k)).push(i);
      }
    }
  });
  const near = (a, b) => {
    const [A, B] = [buildings[a].pts, buildings[b].pts];
    for (const p of A) for (let j = 0; j < B.length; j++) if (segDist(p, B[j], B[(j + 1) % B.length]) <= touch) return true;
    return false;
  };
  const out = new Map();
  const colour = new Array(buildings.length);
  buildings.forEach((b, i) => {
    const h = hashOf(b.id);
    const kind = kindOf(b.record, h);
    const list = PALETTE[kind];
    // the neighbours already coloured: their colours are taken
    const taken = new Set();
    const bx = boxes[i];
    const seen = new Set();
    for (let gx = Math.floor(bx[0] / cell); gx <= Math.floor(bx[2] / cell); gx++) {
      for (let gz = Math.floor(bx[1] / cell); gz <= Math.floor(bx[3] / cell); gz++) {
        for (const j of grid.get(`${gx},${gz}`) ?? []) {
          if (j === i || seen.has(j) || colour[j] === undefined) continue;
          seen.add(j);
          const o = boxes[j];
          if (o[0] > bx[2] || o[2] < bx[0] || o[1] > bx[3] || o[3] < bx[1]) continue;
          if (near(i, j) || near(j, i)) taken.add(colour[j]);
        }
      }
    }
    let slot = Math.floor(hashOf(`${b.id}/slot`) * list.length);
    for (let k = 0; k < list.length && taken.has(list[slot]); k++) slot = (slot + 1) % list.length;
    colour[i] = list[slot];
    out.set(b.id, [KINDS.indexOf(kind), slot]);
  });
  return out;
}

function segDist([px, pz], [ax, az], [bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

/**
 * A town house's look ({ wall, brick, door, shop, plain }) from its packed [kind code, slot]: shop when shopfronts
 * stand on it (core/plan/shops.js); plain (no windows) for a small wooden shed or a one-storey outbuilding.
 */
export function lookOf(lk, { shop = false, small = false, id = '' } = {}) {
  const [code, slot] = lk ?? [KINDS.indexOf(kindOf(null, hashOf(id))), Math.floor(hashOf(`${id}/slot`) * 4)];
  const kind = KINDS[code] ?? 'plaster';
  const list = PALETTE[kind];
  return {
    wall: list[slot % list.length],
    brick: kind === 'brick' || kind === 'yellowBrick',
    door: DOORS[slot % DOORS.length],
    shop,
    plain: small && (kind === 'wood' || kind === 'metal' || kind === 'concrete'),
  };
}

/**
 * A record for a building the pipeline hasn't measured (outside the city's data, or unmatched): to the gutter its
 * storeys at 3.1 m and a plinth, then a pitched roof, its look picked from its id. Metres, like a record.
 */
export function recordGuess({ id, storeys }) {
  const s = Math.max(1, storeys || 1);
  const eaves = s * 3.1 + 0.6;
  const rise = s >= 3 ? 3.5 : s === 2 ? 2.6 : 1.6;
  return { eaves, ridge: eaves + rise, roof: s >= 2 ? 'pitched' : 'flat', roofLook: ROOF_LOOKS[Math.floor(hashOf(`${id}/roof`) * ROOF_LOOKS.length)], storeys: s, guessed: true };
}
