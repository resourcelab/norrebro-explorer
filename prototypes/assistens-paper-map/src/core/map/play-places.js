/**
 * Play places: where children can play and learn (playgrounds, ball courts, skate parks, sports halls, pools, sledding
 * hills, outdoor gyms, table tennis, libraries, culture houses, parks), in the play area. They come from the map (the
 * overview's `play`: areas with outlines, points) and data/play-places.js (kinds, notes, places the map lacks).
 *
 *   const play = createPlayPlaces(overview, overviewIndex, inRegion);
 *   play.list      [{ id, kind, name: [da, en], note: [da, en] | null, x, z, pin: [x, z], pts | null, range }]
 *   play.at(x, z)  the place you are in (inside its outline, or within range of it), the smallest first, or null
 *
 * A mapped point inside a mapped area of the same kind is that area (it lends the area its name); places of a kind
 * standing almost on top of each other (two courts side by side) are one. An unnamed place is named after its street,
 * "Legeplads ved Wesselsgade", so finding it teaches the street too. `pin` is where a marker stands: just inside an
 * area's edge on its street side, like a sign at the gate (clear of the kit in the middle); a point's marker out of any
 * building (a sports hall's at its door, not on its roof). A park's stands in its middle.
 *
 * Nothing here draws or remembers what was found: styles draw the pins (things of kind 'play-pin', core/world.js), the
 * overlays show the card and keep the finds (ui/play-places.js).
 */
import { PLAY_KINDS, PLAY_NOTES, EXTRA_PLAY_PLACES } from '../../data/play-places.js';
import { lonLatToUnits, toUnits } from '../geo.js';
import { SIGNATURE_PLAYGROUNDS } from '../../data/signature-playgrounds.js';
import { inPolygon, centroid, boundsOf, polylineDistance, signedArea, segmentDistance } from './math.js';
import { ROADS } from '../plan/street.js';

const POINT_RANGE = 4; // units (~20 m): near enough to a mapped point to have found it
const EDGE_RANGE = 1.2; // units beyond an outline that still count as there (standing at the playground's fence)
const SAME = 6; // units (~30 m): places of one kind closer than this are one
const STREET_NAMING = 16; // units: an unnamed place takes the name of a street within this
const PIN_SEARCH = 8; // units: how far a marker may move to get out of a building
const GATE_IN = 0.7; // units: how far inside an area's edge its marker stands

/** A point well inside the outline: its centroid if that is inside, else the inside grid point nearest to it. */
function insidePoint(pts) {
  const [cx, cz] = centroid(pts);
  if (inPolygon(cx, cz, pts)) return [cx, cz];
  const b = boundsOf(pts);
  const step = Math.max(0.5, Math.min(b.x1 - b.x0, b.z1 - b.z0) / 8);
  let best = null;
  let bestD = Infinity;
  for (let x = b.x0 + step / 2; x < b.x1; x += step) {
    for (let z = b.z0 + step / 2; z < b.z1; z += step) {
      if (!inPolygon(x, z, pts) || polylineDistance(x, z, [...pts, pts[0]]) < step / 2) continue;
      const d = Math.hypot(x - cx, z - cz);
      if (d < bestD) { bestD = d; best = [x, z]; }
    }
  }
  return best ?? pts[0];
}

/**
 * Where an area's marker stands: like a sign at its gate, just inside its edge on the side nearest a street (so it
 * stands clear of the swings and slides in the middle, and you see it from the pavement). Falls back on (x, z).
 */
function gateSpot(index, pts, x, z) {
  let best = null;
  let bestD = Infinity;
  const ring = [...pts, pts[0]];
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let f = 0; f <= 1; f += Math.min(1, 1 / Math.max(1, len))) {
      const ex = ax + (bx - ax) * f;
      const ez = az + (bz - az) * f;
      const d = index.nearestStreet(ex, ez, STREET_NAMING)?.d ?? Infinity;
      if (d >= bestD) continue;
      // step in from the edge, toward the middle
      const L = Math.hypot(x - ex, z - ez) || 1;
      const step = Math.min(GATE_IN, L / 2);
      const gx = ex + ((x - ex) / L) * step;
      const gz = ez + ((z - ez) / L) * step;
      if (!inPolygon(gx, gz, pts) || index.buildingAt(gx, gz, 0.4) || nearRoad(index, gx, gz)) continue;
      bestD = d;
      best = [gx, gz];
    }
  }
  return best ?? pinSpot(index, x, z, pts);
}

/**
 * On a road, or within half a unit of one: the overview's streets are the mapped widths, the tiles' fitted to the
 * surveyed kerbs a little wider, so a marker keeps that much further off.
 */
function nearRoad(index, x, z) {
  if (!index.streetsIn) return false;
  for (const s of index.streetsIn(x - 4, z - 4, x + 4, z + 4)) {
    if (!ROADS.has(s.kind)) continue;
    for (let i = 0; i < s.pts.length - 1; i++) if (segmentDistance(x, z, s.pts[i], s.pts[i + 1]) - s.half < 0.5) return true;
  }
  return false;
}

/**
 * Where a marker stands: (x, z), or the nearest spot round it in no building, no water and on no road, inside the
 * place's outline if it has one (a playground on a roof or a court in the street: just outside it, on the ground).
 */
function pinSpot(index, x, z, pts) {
  const ground = (px, pz) => !index.buildingAt(px, pz, 0.4) && !index.inWater(px, pz) && !nearRoad(index, px, pz);
  for (const inside of pts ? [true, false] : [false]) {
    const free = (px, pz) => ground(px, pz) && (!inside || inPolygon(px, pz, pts));
    if (free(x, z)) return [x, z];
    for (let r = 0.5; r <= PIN_SEARCH; r += 0.5) {
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (free(px, pz)) return [px, pz];
      }
    }
  }
  return [x, z];
}

/**
 * @param overview the prepared overview (core/world/features.js): its `play`, in units
 * @param index a spatial index over the overview's streets, buildings and water (game.js overviewIndex)
 * @param inRegion (x, z) → true inside the play area
 * @param extra places the map doesn't have ({ id, kind, name, lonLat }); default data/play-places.js
 */
export function createPlayPlaces(overview, index, inRegion, extra = EXTRA_PLAY_PLACES) {
  const raw = [
    ...(overview.play ?? []),
    ...extra.map((e) => { const [x, z] = lonLatToUnits(...e.lonLat); return { id: e.id, kind: e.kind, name: e.name ?? null, x, z }; }),
  ].filter((p) => PLAY_KINDS[p.kind]);

  // areas first; a point inside an area of its kind is that area
  const areas = raw.filter((p) => p.pts).map((p) => {
    const pts = signedArea(p.pts) > 0 ? p.pts.slice().reverse() : p.pts;
    const [x, z] = insidePoint(pts);
    return { id: `play-${p.id}`, kind: p.kind, mappedName: p.name, x, z, pts, size: Math.abs(signedArea(pts)) };
  });
  const places = areas.filter((a) => inRegion(a.x, a.z));
  for (const p of raw.filter((r) => !r.pts)) {
    if (!inRegion(p.x, p.z)) continue;
    const host = places.find((a) => a.pts && a.kind === p.kind && inPolygon(p.x, p.z, a.pts));
    if (host) { host.mappedName ??= p.name; continue; }
    places.push({ id: `play-${p.id}`, kind: p.kind, mappedName: p.name, x: p.x, z: p.z, pts: null, size: 0 });
  }

  // one of a kind where several stand together: the biggest stays, and takes a name if it has none
  places.sort((a, b) => b.size - a.size);
  let kept = [];
  for (const p of places) {
    const twin = kept.find((k) => k.kind === p.kind && k.kind !== 'park' && Math.hypot(k.x - p.x, k.z - p.z) < SAME);
    if (twin) { twin.mappedName ??= p.mappedName; continue; }
    if (kept.some((k) => k.id === p.id)) continue; // one outline tagged two ways (a skate park that is a pitch): the first
    kept.push(p);
  }

  // where each marker stands; a place whose marker can't stand inside it on the ground (a playground on a
  // kindergarten's roof) can't be walked to, and is left out
  const pinOf = (p) => (p.pts && p.kind !== 'park' ? gateSpot(index, p.pts, p.x, p.z) : pinSpot(index, p.x, p.z, p.pts));
  const pins = new Map(kept.map((p) => [p, pinOf(p)]));
  kept = kept.filter((p) => { const [x, z] = pins.get(p); return !p.pts || p.kind === 'park' || (inPolygon(x, z, p.pts) && !index.buildingAt(x, z, 0)); });
  const list = kept.map((p) => {
    const kind = PLAY_KINDS[p.kind];
    let name;
    // one of the neighbourhood's own playgrounds is called what people call it (data/signature-playgrounds.js)
    const own = p.kind === 'playground' && p.pts && SIGNATURE_PLAYGROUNDS.find((s) => inPolygon(...toUnits(s.near), p.pts));
    if (own) name = own.name;
    else if (p.mappedName) name = [p.mappedName, p.mappedName];
    else {
      const street = index.nearestStreet(p.x, p.z, STREET_NAMING, true)?.street.name;
      name = street ? [`${kind.name[0]} ved ${street}`, `${kind.name[1]} on ${street}`] : kind.name;
    }
    const range = p.pts ? EDGE_RANGE : POINT_RANGE;
    return { id: p.id, kind: p.kind, name, note: PLAY_NOTES[p.mappedName] ?? null, x: p.x, z: p.z, pin: pins.get(p), pts: p.pts, range };
  });

  // the smallest first: a playground inside a park is where you are, not the park
  const lookup = list.map((p, i) => ({ p, size: kept[i].size, box: p.pts ? boundsOf(p.pts) : null, ring: p.pts ? [...p.pts, p.pts[0]] : null }))
    .sort((a, b) => a.size - b.size);
  return {
    list,
    at(x, z) {
      for (const { p, box, ring } of lookup) {
        if (!box) { if (Math.hypot(p.x - x, p.z - z) < p.range) return p; continue; }
        if (x < box.x0 - p.range || x > box.x1 + p.range || z < box.z0 - p.range || z > box.z1 + p.range) continue;
        if (inPolygon(x, z, p.pts) || polylineDistance(x, z, ring) < p.range) return p;
      }
      return null;
    },
  };
}
