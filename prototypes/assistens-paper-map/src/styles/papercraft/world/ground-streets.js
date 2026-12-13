/**
 * Ground layer: the streets as they are built (part of the neighbourhood ground, ground-neighbourhood.js): sidewalks,
 * kerbs and asphalt, cycle tracks and painted lanes with their white bikes, footways and cycleways, the dashed centre
 * line, grit. See world/ground.js for the drawing context `k`.
 */
import { sideBand, offsetLine, alongEvery } from '../../../core/map/sides.js';
import { PALETTE as C, LOOK } from '../settings.js';
import { besideSegment } from '../../../core/map/math.js';

const PAVEMENT = LOOK.snow ? '#e9e9e5' : '#e2d9c4'; // in winter: swept, with snow at the edges
const FOOTWAY = LOOK.snow ? '#eeeeea' : '#e9dfc7';
const CYCLE_TRACK = '#9a9588'; // the cycle tracks: asphalt like the road, as they are built, a shade apart so they read
const KERB = '#efe6d0'; // a pale kerbstone edge, so the track and the sidewalk read apart
const LANE = 0.32; // units: a painted cycle lane's width
const BIKE_EVERY = 9; // units between the white bikes painted on a track
const PEDESTRIAN_STREET = '#d9cfb8';
const NONE = 'rgba(0,0,0,0)';

/**
 * Streets as they are built: the sidewalks; the road with its kerb, and where OpenStreetMap says so (core/world/
 * features.js sidesOf) its outer strip is a raised cycle track in its own colour, kerbed off, with a white bike now
 * and then; painted cycle lanes on the carriageway's edge; separate cycleways with bikes on them, and footways.
 */
export function printStreets(k, roads, footways, { surveyed = false } = {}) {
  const { g, ppu, X, Z, torn, bandOf, line } = k;
  // narrow strips (a cycle track, its kerb, a painted lane) are cut clean: a torn edge would wobble across them
  const clean = (pts, fill) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); g.fillStyle = fill; g.fill(); };
  const sided = (s, fn) => (s.sides ?? []).forEach((side, i) => fn(side, i));
  const out = (i) => (i === 0 ? 1 : -1); // which way a side lies from the middle line
  // sidewalks first (outside the road's drawn width), then the footways and cycleways, then the roads
  for (const s of roads) {
    if (!s.sides) { torn(bandOf(s.pts, s.half + 0.7), PAVEMENT, NONE); continue; } // the context beyond the play area
    sided(s, (side, i) => { if (side.sidewalk) torn(sideBand(s.pts, i, s.half - 0.02, s.half + side.sidewalk), PAVEMENT, NONE); });
  }
  for (const s of footways) torn(bandOf(s.pts, Math.max(0.3, s.half)), s.kind === 'cycleway' ? CYCLE_TRACK : FOOTWAY, NONE);
  for (const s of roads) torn(bandOf(s.pts, s.half + 0.06), KERB, NONE); // the kerb
  for (const s of roads) torn(bandOf(s.pts, s.half), s.kind === 'pedestrian' ? PEDESTRIAN_STREET : C.street, NONE);
  // the cycle tracks: the road's outer strip on each side that has one, kerbed off from the carriageway
  for (const s of roads) sided(s, (side, i) => {
    if (!side.track) return;
    clean(sideBand(s.pts, i, s.half - side.track - 0.05, s.half), KERB);
    clean(sideBand(s.pts, i, s.half - side.track, s.half - 0.02), CYCLE_TRACK);
  });
  if (surveyed) { grit(k, roads); return; } // the markings are painted as surveyed (printSurveyed, below)
  // painted cycle lanes: a strip along the carriageway's edge behind a white line
  for (const s of roads) sided(s, (side, i) => {
    if (!side.lane) return;
    const edge = s.half - side.track;
    clean(sideBand(s.pts, i, edge - LANE, edge), CYCLE_TRACK);
    line(offsetLine(s.pts, out(i) * (edge - LANE)), 0.04, 'rgba(250,246,236,0.9)');
  });
  // a white bike every few metres on the tracks, the lanes and the cycleways
  const bikes = (pts, every) => alongEvery(pts, every, (x, z, ux, uz) => bike(k, x, z, Math.atan2(uz, ux)));
  for (const s of roads) sided(s, (side, i) => {
    if (side.track) bikes(offsetLine(s.pts, out(i) * (s.half - side.track / 2)), BIKE_EVERY);
    else if (side.lane) bikes(offsetLine(s.pts, out(i) * (s.half - LANE / 2)), BIKE_EVERY);
  });
  for (const s of footways) if (s.kind === 'cycleway') bikes(s.pts, BIKE_EVERY);

  // dashed centre line on the wide streets
  g.setLineDash([0.9 * ppu, 0.9 * ppu]);
  for (const s of roads) if (s.width >= 10) line(s.pts, 0.1, 'rgba(250,244,230,0.75)');
  g.setLineDash([]);

  grit(k, roads);
}

/** Grit: six specks per unit of street length, dark and light. */
function grit({ g, X, Z, rnd }, roads) {
  for (const s of roads) {
    for (let i = 0; i < s.pts.length - 1; i++) {
      const a = s.pts[i];
      const b = s.pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let n = 0; n < L * 6; n++) {
        const [x, z] = besideSegment(a, b, rnd(), (rnd() - 0.5) * 2 * s.half);
        g.fillStyle = rnd() < 0.5 ? 'rgba(60,55,50,0.25)' : 'rgba(240,235,225,0.3)';
        g.fillRect(X(x), Z(z), 2, 2);
      }
    }
  }
}

/** A small white bike painted on a cycle track, facing along it (the way Copenhagen marks them). */
function bike({ g, X, Z, ppu }, x, z, angle) {
  g.save();
  g.translate(X(x), Z(z));
  g.rotate(angle);
  g.scale(ppu * 1.6, ppu * 1.6);
  g.strokeStyle = 'rgba(250,248,240,0.95)';
  g.lineWidth = 0.035;
  for (const u of [-0.11, 0.11]) { g.beginPath(); g.arc(u, 0, 0.065, 0, Math.PI * 2); g.stroke(); }
  g.beginPath(); g.moveTo(-0.11, 0); g.lineTo(-0.02, -0.0); g.lineTo(0.05, -0.09); g.lineTo(0.11, 0); g.moveTo(-0.02, 0); g.lineTo(-0.05, -0.09); g.lineTo(0.05, -0.09); g.stroke();
  g.restore();
}

/** Painted on the road, by the register's kinds (tools/import-kk-streets.mjs). */
const MARK_PAINT = {
  white: 'rgba(246,244,236,0.94)', symbol: 'rgba(246,244,236,0.94)', arrow: 'rgba(246,244,236,0.94)', crossing: 'rgba(246,244,236,0.95)',
  parking: 'rgba(240,238,230,0.8)', service: 'rgba(240,238,230,0.85)', bump: 'rgba(246,244,236,0.9)', ramp: 'rgba(246,244,236,0.9)',
  yellow: 'rgba(236,196,72,0.95)', blue: 'rgba(52,112,186,0.92)', red: 'rgba(170,74,56,0.9)',
};
const KERBSTONE = LOOK.snow ? '#f2f2ef' : '#dcd8ce'; // granite, pale
const KERB_PRINT = { road: 0.055, track: 0.045, path: 0.03, drive: 0.03 }; // units wide: the kerbstone and its shadow, as the standing kerb (world/kerbs.js)

/**
 * The streets as surveyed (Copenhagen's register): every kerbstone line printed where it runs, then every painted
 * marking where it is painted (blue only where a cycle crossing is blue; the white bikes where the city painted them).
 * A feature in several tiles is printed once.
 */
export function printSurveyed(k, tiles) {
  const { g, X, Z, ppu } = k;
  const seen = new Set();
  const once = (f) => { const key = `${f.pts[0][0]},${f.pts[0][1]},${f.pts.length}`; if (seen.has(key)) return false; seen.add(key); return true; };
  const trace = (pts, close) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); if (close) g.closePath(); };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const t of tiles) for (const kb of t.street?.kerbs ?? []) {
    if (!once(kb)) continue;
    g.strokeStyle = KERBSTONE;
    g.lineWidth = Math.max(1, (KERB_PRINT[kb.k] ?? 0.025) * ppu);
    trace(kb.pts, false);
    g.stroke();
  }
  for (const t of tiles) for (const m of t.street?.marks ?? []) {
    if (!once(m)) continue;
    g.fillStyle = MARK_PAINT[m.k] ?? MARK_PAINT.white;
    trace(m.pts, true);
    g.fill();
  }
  g.restore();
}
