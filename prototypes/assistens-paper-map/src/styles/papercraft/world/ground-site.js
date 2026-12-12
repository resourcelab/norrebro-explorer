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
const AREA_FILL = { cemetery: C.lawn, park: C.lawn, forecourt: '#ddd2b8' };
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

  printPaths(k, paths, leaf);

  // the other areas (the chapel's cobbled forecourt) on top of the paths
  for (const area of areas.filter((a) => !LAWNS.has(a.kind))) torn(area.pts, AREA_FILL[area.kind] ?? C.path);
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
  for (const p of PATHS) torn(bandOf(p.pts, p.half + 0.12), P2.rgba(P2.shade(C.lawn, -0.12), 0.5), 'rgba(0,0,0,0)');
  for (const p of PATHS) torn(bandOf(p.pts, p.half), p.surface === 'asphalt' ? C.asphalt : C.path);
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
