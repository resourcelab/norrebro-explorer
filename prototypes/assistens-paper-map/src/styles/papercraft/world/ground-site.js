/**
 * Ground layer: a site (core/sites/), from its plain ground layers. Each area a torn sheet (a lawn gets watercolour
 * washes, and inside it plot beds under every grave and fallen leaves under the trees, when the site's plan has them);
 * then the gravel and asphalt paths with grit. Works for any site: nothing here knows it is Assistens.
 *
 * Printed for a square of the world (ground-detail.js, k.rect), only what reaches the square is drawn: the graves, trees
 * and path stretches round it. Each tree's leaves and each stretch's grit come from their own seeded stream, so a
 * square draws exactly what the next square (and the whole sheet) draws where they meet.
 * See world/ground.js for the drawing context `k`.
 */
import * as P2 from '../../../engine/print.js';
import { PALETTE as C, LOOK } from '../settings.js';
import { besideSegment } from '../../../core/map/math.js';

/**
 * What lies under the trees and over the lawns, by season (settings.js LOOK.litter): autumn leaves; spring petals
 * under the trees and daisies in the grass; summer daisies and clover; winter snow, with blue-grey hollows and a few
 * stalks through it.
 */
const LITTER = {
  leaves: { under: ['#dcae3c', '#c9772f', '#b5612f', '#e2bd5a', '#a8562c'], perTree: 70, blades: ['#7b8452', '#969a62'], share: 0.6 },
  petals: { under: ['#f6cbd6', '#fbe6ec', '#ffffff', '#f2b8c6'], perTree: 26, blades: ['#6f9445', '#86a552'], share: 0.25, flowers: true },
  flowers: { under: [], perTree: 0, blades: ['#5f8a3e', '#76984a'], share: 0.2, flowers: true },
  snow: { under: ['#dbe3ec', '#e6ecf2', '#ffffff'], perTree: 18, blades: ['#9a9a88', '#b2ae98'], share: 0.5 },
}[LOOK.litter] ?? null;
const LEAF_COLOURS = LITTER.under.length ? LITTER.under : ['#ffffff'];
const LEAVES_PER_TREE = LITTER.perTree;
const COARSE_PPU = 40; // below this many pixels per unit, leaves thin out (the detail squares print at 56)
const LAWN_DRIFT_MARKS = 26000;
/** Fill for each kind of site area; lawns (cemetery, park) also get washes, plot beds and leaves. */
const AREA_FILL = {
  cemetery: C.lawn, park: C.lawn, forecourt: '#ddd2b8',
  // Superkilen's Red Square (core/sites/red-square/): its surfaces, all shades of red but the concrete and the green
  clinker: '#7e2e28', // the grout between the bricks; the bricks themselves are printed over it (printHerringbone)
  'red-asphalt': '#9a3a32', concrete: '#c8c2b6', pavers: '#b4a89a', rubber: '#b4463b', ramp: '#bdb8ae',
  grass: C.lawn, bed: '#5a7440', 'bench-deck': '#8d6a48',
  // the squares (core/sites/squares/): the city register's surfaces
  asphalt: '#6b6a68', setts: '#9a958c', gravel: '#d2c3a0', woodchip: '#8a6a48', grate: '#4a4a48', steps: '#b8b0a2',
  pool: '#6fa4c0', shrubs: '#4d6a3a', 'black-asphalt': '#2a2a2c',
};
/** The red clinker's four shades (the 2018 renovation mixed four, at random). */
const CLINKER = ['#b8473b', '#a63c33', '#c65a4b', '#94352e'];
const BRICK = 0.09; // units: a brick's width (its length twice that), larger than life so the pattern reads
const HERRINGBONE_PPU = 26; // below this many pixels per unit, the bricks are a speckle of their shades
/** Grit scattered on a surface: [colours, marks per square unit]. */
const GRIT = { asphalt: [['#585755', '#807e7a'], 24], setts: [['#7f7a72', '#b2ada3'], 70], gravel: [['#b8a682', '#e4d8bc', '#9c8b68'], 90], woodchip: [['#6a4c30', '#a8845a'], 80], shrubs: [['#3a5530', '#5f8048', '#6f9050'], 70], steps: [['#9a9284'], 20], 'red-asphalt': [['#7d2c26', '#b65046'], 30], rubber: [['#8e3029', '#d0604f', '#3a2a28'], 60], concrete: [['#aaa498', '#e2ddd2'], 12], bed: [['#3f5a2e', '#7a9650', '#6f8c4a'], 40] };
/** A path's colour by its surface. */
const PATH_FILL = { asphalt: C.asphalt, 'red-asphalt': '#8a3229' };
const LAWNS = new Set(['cemetery', 'park']);

/** Whether a point (with a margin, units) reaches the square being printed: always, for the whole sheet. */
const reaches = (k, x, z, m) => !k.rect || (x > k.rect.x0 - m && x < k.rect.x1 + m && z > k.rect.z0 - m && z < k.rect.z1 + m);
/** A seeded stream of its own for something at (x, z). */
const streamAt = (x, z, salt = 0) => P2.rng((Math.round(x * 97) * 73856093) ^ (Math.round(z * 97) * 19349663) ^ (salt * 83492791));

/** @param site a site from game.map.sites (its ground layers); @param plan its plan (plots and trees, if it has them) */
export function printSiteGround(k, site, plan = {}) {
  const { areas, paths } = site.ground;
  const leaf = leafStamp(k);
  const { g, X, Z, torn, washes } = k;

  for (const area of areas.filter((a) => LAWNS.has(a.kind))) {
    // the lawn, and everything clipped to it
    torn(area.pts, AREA_FILL[area.kind]);
    g.save();
    g.beginPath();
    area.pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
    g.closePath();
    g.clip();
    washes([C.wash, C.wash, C.washB, C.washB, LOOK.snow ? '#e4e9ee' : '#a9a77d']);
    if (plan.plots) printPlotBeds(k, plan.plots.filter((p) => reaches(k, p.x, p.z + 0.55, 1.6)));
    if (plan.trees) printLeaves(k, plan.trees.filter((t) => reaches(k, t.x, t.z, 3.6)), leaf);
    g.restore();
  }

  // surfaces that lie under the paths (a square's paving), then the paths, then the other areas over them (the chapel's
  // cobbled forecourt, a square's grass and beds)
  const surface = (area) => {
    if (!reachesArea(k, area.pts)) return;
    torn(area.pts, AREA_FILL[area.kind] ?? C.path);
    if (area.kind === 'clinker') printHerringbone(k, area.pts);
    else if (area.kind === 'black-asphalt') printBlackLines(k, area.pts);
    else if (GRIT[area.kind]) printGrit(k, area.pts, ...GRIT[area.kind]);
  };
  for (const area of areas.filter((a) => !LAWNS.has(a.kind) && a.layer === 'under')) surface(area);
  printPaths(k, paths, leaf);
  for (const area of areas.filter((a) => !LAWNS.has(a.kind) && a.layer !== 'under')) surface(area);
}

/** Whether any of an area's bounding box reaches the square being printed. */
function reachesArea(k, pts) {
  if (!k.rect) return true;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return x1 > k.rect.x0 && x0 < k.rect.x1 && z1 > k.rect.z0 && z0 < k.rect.z1;
}

/** Clip to an area, run draw(x0, z0, x1, z1) over the part of it in the square being printed, unclip. */
function inArea({ g, X, Z, rect }, pts, draw) {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  if (rect) [x0, z0, x1, z1] = [Math.max(x0, rect.x0), Math.max(z0, rect.z0), Math.min(x1, rect.x1), Math.min(z1, rect.z1)];
  if (x1 <= x0 || z1 <= z0) return;
  g.save();
  g.beginPath();
  pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
  g.closePath();
  g.clip();
  draw(x0, z0, x1, z1);
  g.restore();
}

/**
 * Clinker in herringbone: bricks twice as long as wide, in staircases of one lying and one standing brick, each brick
 * one of the four shades. Every brick's place and shade come from its world position, so squares printed apart meet.
 * The lattice: staircase s, step k: a lying brick at (k + 2s, k - 2s) and a standing one just below it, in brick widths.
 */
function printHerringbone(k, pts) {
  const { g, ppu, X, Z } = k;
  inArea(k, pts, (x0, z0, x1, z1) => {
    if (ppu < HERRINGBONE_PPU) { // far off: a speckle of the four shades
      const r = streamAt(x0, z0, 7);
      const n = Math.min(40000, (x1 - x0) * (z1 - z0) * ppu * ppu * 0.02);
      for (let i = 0; i < n; i++) {
        g.fillStyle = CLINKER[Math.floor(r() * 4)];
        const [x, z] = [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)];
        g.fillRect(X(x), Z(z), BRICK * 2 * ppu, BRICK * ppu);
      }
      return;
    }
    const [a0, a1, b0, b1] = [Math.floor(x0 / BRICK) - 2, Math.ceil(x1 / BRICK) + 2, Math.floor(z0 / BRICK) - 3, Math.ceil(z1 / BRICK) + 2];
    const gap = Math.max(0.6, BRICK * ppu * 0.08); // the grout, in pixels
    const w = BRICK * ppu;
    const brick = (a, b, wide, long) => {
      if (a > a1 || a + 2 < a0 || b > b1 || b + 2 < b0) return;
      const h = ((a * 73856093) ^ (b * 19349663) ^ (long ? 83492791 : 0)) >>> 0;
      g.fillStyle = CLINKER[h % 4];
      g.fillRect(X(a * BRICK) + gap / 2, Z(b * BRICK) + gap / 2, wide * w - gap, (long ? 2 : 1) * w - gap);
    };
    for (let s = Math.floor((a0 - b1) / 4) - 1; s <= Math.ceil((a1 - b0) / 4) + 1; s++) {
      for (let kk = Math.floor((a0 + b0) / 2) - 2; kk <= Math.ceil((a1 + b1) / 2) + 2; kk++) {
        const [a, b] = [kk + 2 * s, kk - 2 * s];
        brick(a, b, 2, false); // lying: two widths across, one down
        brick(a, b + 1, 1, true); // standing: one across, two down
      }
    }
  });
}

/** Superkilen's Black Square: white lines curving across the black asphalt, the same line wherever it is printed. */
function printBlackLines(k, pts) {
  const { g, ppu, X, Z } = k;
  inArea(k, pts, (x0, z0, x1, z1) => {
    g.strokeStyle = '#f2f0ea';
    g.lineWidth = Math.max(1, 0.06 * ppu);
    const STEP = 0.55; // units between the lines
    for (let c = Math.floor((x0 + z0) / STEP) - 4; c <= Math.ceil((x1 + z1) / STEP) + 4; c++) {
      g.beginPath();
      for (let s = -2; s <= 2 + (x1 - x0) + (z1 - z0); s += 0.25) {
        const u = x0 + s;
        const x = u;
        const z = c * STEP - u + Math.sin(u * 0.35 + c * 0.2) * 0.9; // diagonal bands that wave
        if (s === -2) g.moveTo(X(x), Z(z)); else g.lineTo(X(x), Z(z));
      }
      g.stroke();
    }
  });
}

/** Grit on a surface: small marks of its colours, seeded by where the area starts. */
function printGrit(k, pts, colours, perUnit) {
  const { g, ppu, X, Z } = k;
  inArea(k, pts, (x0, z0, x1, z1) => {
    const r = streamAt(x0, z0, 11);
    const n = Math.min(30000, (x1 - x0) * (z1 - z0) * perUnit * Math.min(1, ppu / COARSE_PPU));
    for (let i = 0; i < n; i++) {
      g.fillStyle = P2.rgba(colours[Math.floor(r() * colours.length)], 0.7);
      g.beginPath();
      g.arc(X(x0 + r() * (x1 - x0)), Z(z0 + r() * (z1 - z0)), (0.02 + r() * 0.03) * ppu, 0, 2 * Math.PI);
      g.fill();
    }
  });
}

/** leaf(px, py, size): a leaf, petal or snow hollow of the season (a tilted ellipse) at canvas pixels. */
function leafStamp({ g, rnd: own }) {
  return (x, y, s, rnd = own) => {
    g.fillStyle = P2.rgba(LEAF_COLOURS[Math.floor(rnd() * LEAF_COLOURS.length)], 0.85);
    g.beginPath();
    g.ellipse(x, y, s, s * 0.5, rnd() * Math.PI, 0, 2 * Math.PI);
    g.fill();
  };
}

/** Under each grave: soil with a pale kerb, or (one in four) a clipped box-hedge frame. Size and tilt from its variant. */
function printPlotBeds({ g, ppu, X, Z }, plots) {
  for (const p of plots) {
    const w = 2.0 + (p.variant % 7) * 0.12;
    const d = 1.2 + (p.variant % 5) * 0.08;
    const hedge = p.variant % 4 === 0;
    g.save();
    g.translate(X(p.x), Z(p.z + 0.55)); // the bed lies in front of the stone
    g.rotate(((p.variant % 9) - 4) * 0.02);
    g.fillStyle = P2.rgba(hedge ? C.hedge : C.soil, hedge ? 0.75 : 0.5);
    g.fillRect((-w / 2) * ppu, (-d / 2) * ppu, w * ppu, d * ppu);
    g.fillStyle = P2.rgba(hedge ? '#8a6e4e' : P2.shade(C.soil, 0.12), 0.6);
    g.fillRect((-w / 2 + 0.16) * ppu, (-d / 2 + 0.16) * ppu, (w - 0.32) * ppu, (d - 0.32) * ppu);
    if (!hedge) {
      g.strokeStyle = P2.rgba('#ece4d0', 0.8);
      g.lineWidth = 0.08 * ppu;
      g.strokeRect((-w / 2) * ppu, (-d / 2) * ppu, w * ppu, d * ppu);
    }
    g.restore();
  }
}

/** Leaves under every broadleaf tree (thinning outward), then drifts of leaves and grass blades over the lawns. */
function printLeaves({ g, ppu, X, Z, rnd, drifts }, trees, leaf) {
  // on the coarse sheet (seen from far, under the detail squares near the walker) a leaf is a pixel or two: fewer,
  // larger leaves cover the same share of the lawn for a fraction of the drawing
  const share = Math.min(1, ppu / COARSE_PPU);
  const count = LEAVES_PER_TREE && Math.max(1, Math.round(LEAVES_PER_TREE * share));
  const grow = count ? Math.sqrt(LEAVES_PER_TREE / count) : 1;
  for (const t of trees) {
    if (t.kind === 'yew') continue; // evergreen
    const r = streamAt(t.x, t.z);
    for (let n = 0; n < count; n++) {
      const a = r() * 2 * Math.PI;
      const d = Math.pow(r(), 0.7) * 3.4;
      leaf(X(t.x + Math.cos(a) * d), Z(t.z + Math.sin(a) * d * 0.8), (0.1 + r() * 0.08) * ppu * grow, r);
    }
  }
  drifts((x, y) => {
    if (rnd() < LITTER.share) {
      if (LITTER.flowers) { // a daisy: white petals round a yellow eye
        g.fillStyle = P2.rgba('#ffffff', 0.9);
        g.beginPath(); g.arc(x, y, 0.05 * ppu, 0, 7); g.fill();
        g.fillStyle = '#e8b830';
        g.beginPath(); g.arc(x, y, 0.02 * ppu, 0, 7); g.fill();
      } else leaf(x, y, (0.08 + rnd() * 0.07) * ppu);
      return;
    }
    g.strokeStyle = P2.rgba(LITTER.blades[rnd() < 0.5 ? 0 : 1], 0.7); // a grass blade (a stalk through the snow)
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 3, y - 4 - rnd() * 4);
    g.stroke();
  }, { n: LAWN_DRIFT_MARKS });
}

/** Paths: a darker verge, the torn gravel or asphalt strip, a worn pale centre, then grit and a few leaves. */
function printPaths(k, PATHS, leaf) {
  const { g, ppu, X, Z, torn, bandOf, line } = k;
  for (const p of PATHS) torn(bandOf(p.pts, p.half + 0.12), P2.rgba(P2.shade(p.surface === 'red-asphalt' ? '#7e2e28' : C.lawn, -0.12), 0.5), 'rgba(0,0,0,0)');
  for (const p of PATHS) torn(bandOf(p.pts, p.half), PATH_FILL[p.surface] ?? C.path);
  for (const p of PATHS) line(p.pts, p.half * 0.7, P2.rgba('#fbf3df', 0.35));
  for (const p of PATHS) {
    for (let i = 0; i < p.pts.length - 1; i++) {
      const a = p.pts[i];
      const b = p.pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // a stretch that cannot reach the square is skipped; its grit is its own stream, so skipping changes nothing else
      if (!reaches(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2 + p.half + 0.5)) continue;
      const r = streamAt(a[0], a[1], i + 1);
      for (let n = 0; n < L * 9; n++) {
        const [x, z] = besideSegment(a, b, r(), (r() - 0.5) * 2 * p.half * 0.9);
        if (r() < (LEAVES_PER_TREE ? 0.12 : 0)) {
          leaf(X(x), Z(z), (0.09 + r() * 0.05) * ppu, r);
        } else {
          g.fillStyle = r() < 0.6 ? P2.rgba(P2.shade(C.path, -0.3), 0.5) : P2.rgba('#fff6e2', 0.7);
          g.beginPath();
          g.arc(X(x), Z(z), (0.04 + r() * 0.05) * ppu, 0, 2 * Math.PI);
          g.fill();
        }
      }
    }
  }
}
