/**
 * The ground up close. The printed sheet (world/ground.js) is one texture for the whole play area, about 2.5 pixels a
 * metre: fine from the map view, soft at the walker's feet. So round the walker the ground is printed again, a square
 * at a time, about five times sharper, and laid just over the sheet: the same streets, lawns, roofs and paint (drawn by
 * the same layers, with a kit that tears and washes by where things are, so squares meet without a seam: ground-kit.js),
 * plus what only shows up close:
 *   - pavements of granite slabs in rows, a strip of cobbles by the kerb, the kerbstone's grey edge
 *   - grain in the asphalt, a manhole cover now and then, drains at the kerb
 *   - small pavers on footways, squares and pedestrian streets; grit on yards and car parks
 *   - grass in tufts on the lawns (in winter: snow with blue-grey hollows and stalks poking through)
 * Squares are printed nearest first, a few a frame, and dropped when he walks away; none at the map view.
 *
 * The same printer lays the ground at the sheet's own sharpness too, a tile-sized chunk at a time (index.js: the
 * `chunks` options below), so the ground streams with the tiles: a square is printed only once every tile under it
 * (and a margin round it) is loaded, and printed again if one arrives after it was.
 *
 *   const detail = createGroundDetail(H, game, { sheet, mesh, basePpu, paper, print: (k, map) => ..., ...options });
 *   detail.update()   every frame
 *   options: size (units), ppu, reach ({ zoom: units }, none: nothing at that zoom), keep (units past the reach before
 *   a square is dropped), lift (units over what lies under it), closeUp (the paving, grit and tufts: false for chunks),
 *   perFrameMs
 */
import * as THREE from 'three';
import * as P2 from '../../../engine/print.js';
import { groundKit, hash2 } from './ground-kit.js';
import { sideBand, offsetLine, alongEvery } from '../../../core/map/sides.js';
import { LOOK } from '../settings.js';
import { getImage, imageCanvas } from '../../../assets/images.js';
import { groundSlot } from '../../../assets/image-slots.js';

const DETAIL = {
  size: 10, // units: a detail square (50 m)
  ppu: 56, // pixels per unit in a detail square (the sheet: about 12.5)
  reach: { close: 12, street: 17, neighbourhood: 27 }, // units round the walker printed in detail, by zoom (none at the map)
  keep: 8, // units past the reach before a square is dropped
  perFrameMs: 10, // printing budget a frame (at least one square)
  lift: 0.004, // units over the sheet
};
const MARGIN = 3; // units round a square whose tiles must be loaded before it is printed (what crosses into it)
const ROAD_MIN_WIDTH = 5; // as ground-neighbourhood.js: narrower streets are footways
const SNOW = Boolean(LOOK.snow);

/**
 * @param o { sheet: the printed sheet's bounds, mesh: the sheet's mesh (its material is copied, so a square is lit
 *   exactly as the sheet), basePpu: the sheet's pixels per unit, print(k, map): the sheet's own layers, paper: the bare
 *   paper's colour }
 */
export function createGroundDetail(H, game, { sheet, mesh, basePpu, print, paper, size: SIZE = DETAIL.size, ppu: PPU = DETAIL.ppu, reach: REACH = DETAIL.reach, keep: KEEP = DETAIL.keep, lift: LIFT = DETAIL.lift, closeUp = true, perFrameMs: PER_FRAME_MS = DETAIL.perFrameMs }) {
  const squares = new Map(); // "i,j" -> { mesh, texture }
  const timing = { printed: 0, ms: 0, slowest: 0 }; // for stats: how long a square takes to print
  const sheetArea = (sheet.x1 - sheet.x0) * (sheet.z1 - sheet.z0);
  const patterns = makePatterns();
  // the paper's fibres continue from the sheet: one tile of them every 5 units, from the sheet's corner. Squares are
  // whole multiples of 5 units, so one copy of the sheet's normal map, offset once, fits them all
  const fibres = mesh.material.normalMap?.clone() ?? null;
  if (fibres) {
    fibres.repeat.set(SIZE / 5, SIZE / 5);
    fibres.offset.set((((-sheet.x0 / 5) % 1) + 1) % 1, (((sheet.z1 / 5) % 1) + 1) % 1);
    fibres.needsUpdate = true;
  }
  const group = new THREE.Group();
  H.scene.add(group);

  /** The map, cut down to what can touch this square: the layers loop over far fewer features. */
  function mapFor(rect) {
    const m = 3;
    const over = (b) => b && b[0] < rect.x1 + m && b[2] > rect.x0 - m && b[1] < rect.z1 + m && b[3] > rect.z0 - m;
    const map = game.map;
    const ov = map.overview;
    return {
      region: map.region,
      overview: { streets: ov.streets.filter((s) => over(boxOf(s.pts))), areas: ov.areas.filter((a) => over(boxOf(a.pts))), buildings: ov.buildings.filter((p) => over(boxOf(p))) },
      features: (kind) => map.features(kind).filter((f) => over(f.box ?? boxOf(f.pts))),
      allStreets: () => map.features('streets'),
      tiles: () => map.tiles().filter((t) => over([t.rect.x0, t.rect.z0, t.rect.x1, t.rect.z1])),
      sites: map.sites.filter((s) => over(boxOf(s.ground.outline ?? s.ground.areas.flatMap((a) => a.pts)))),
      sitePlans: map.sitePlans,
    };
  }

  function printSquare(i, j) {
    const rect = { x0: i * SIZE, z0: j * SIZE, x1: (i + 1) * SIZE, z1: (j + 1) * SIZE };
    const c = document.createElement('canvas');
    c.width = c.height = SIZE * PPU;
    const k = groundKit(c, rect, { ppu: PPU, basePpu, sheetArea, seed: 1000 + i * 131 + j * 17 });
    k.g.fillStyle = paper;
    k.g.fillRect(0, 0, k.W, k.H);
    const map = mapFor(rect);
    print(k, map);
    if (closeUp) paintDetail(k, map, patterns);
    // the paper, multiplied in as on the sheet: the sheet's own grain, anchored where the sheet's is
    const pat = k.g.createPattern(H.paper.sheet, 'repeat');
    const s = PPU / basePpu;
    pat.setTransform(new DOMMatrix([s, 0, 0, s, k.X(sheet.x0), k.Z(sheet.z0)]));
    k.g.globalCompositeOperation = 'multiply';
    k.g.fillStyle = pat;
    k.g.fillRect(0, 0, k.W, k.H);
    k.g.globalCompositeOperation = 'source-over';

    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = H.renderer.capabilities.getMaxAnisotropy();
    const mat = mesh.material.clone();
    mat.map = texture;
    if (fibres) mat.normalMap = fibres;
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = closeUp ? -2 : -1; // the close-up squares over the chunks over the base
    mat.polygonOffsetUnits = closeUp ? -2 : -1;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(rect.x0 + SIZE / 2, LIFT, rect.z0 + SIZE / 2);
    m.receiveShadow = true;
    m.updateMatrix();
    m.matrixAutoUpdate = false; // laid down once
    group.add(m);
    return { mesh: m, texture };
  }

  function drop(key) {
    const s = squares.get(key);
    group.remove(s.mesh);
    s.texture.dispose();
    s.mesh.material.dispose();
    s.mesh.geometry.dispose();
    squares.delete(key);
  }

  /** Print what is missing round him (nearest first, within the frame's budget) and drop what is far behind. */
  // a tile that arrives after a square over it was printed: the square is printed again, with it
  game.map.onTiles(({ added }) => {
    for (const tile of added) {
      const r = tile.rect;
      for (const key of [...squares.keys()]) {
        const [i, j] = key.split(',').map(Number);
        if (i * SIZE < r.x1 + MARGIN && (i + 1) * SIZE > r.x0 - MARGIN && j * SIZE < r.z1 + MARGIN && (j + 1) * SIZE > r.z0 - MARGIN) drop(key);
      }
    }
  });
  // its own tiles and those beside it (what crosses its edges); not the ones off its corners, so every tile a square in
  // reach waits for is within the tiles' load radius (index.js GROUND_CHUNKS). A tile that comes later reprints it (above)
  // (its far edges pulled in a hair: an edge exactly on a tile line would also take in the tile past it, a corner one)
  const E = 1e-6;
  const covered = (i, j) => game.map.covered({ x0: i * SIZE - MARGIN, z0: j * SIZE, x1: (i + 1) * SIZE + MARGIN - E, z1: (j + 1) * SIZE - E })
    && game.map.covered({ x0: i * SIZE, z0: j * SIZE - MARGIN, x1: (i + 1) * SIZE - E, z1: (j + 1) * SIZE + MARGIN - E });

  let waiting = 0; // squares in reach not printed yet (their tiles still loading, or the frame's budget spent)
  /** @param all print every square wanted now, not only a frame's worth; @param within ...of those, only the ones this
   *  near him (units): the rest follow a few a frame */
  function update(all = false, within = Infinity) {
    const reach = REACH[game.state.zoom];
    const h = game.state.hero;
    const inSheet = (i, j) => i * SIZE < sheet.x1 && (i + 1) * SIZE > sheet.x0 && j * SIZE < sheet.z1 && (j + 1) * SIZE > sheet.z0;
    const dist = (i, j) => Math.hypot(Math.max(i * SIZE - h.x, 0, h.x - (i + 1) * SIZE), Math.max(j * SIZE - h.z, 0, h.z - (j + 1) * SIZE));
    for (const key of [...squares.keys()]) {
      const [i, j] = key.split(',').map(Number);
      if (!reach || dist(i, j) > reach + KEEP) drop(key);
    }
    if (!reach) { waiting = 0; return; }
    const want = [];
    let uncovered = 0;
    for (let i = Math.floor((h.x - reach) / SIZE); i <= Math.floor((h.x + reach) / SIZE); i++) {
      for (let j = Math.floor((h.z - reach) / SIZE); j <= Math.floor((h.z + reach) / SIZE); j++) {
        if (squares.has(i + ',' + j) || !inSheet(i, j) || dist(i, j) > reach) continue;
        if (covered(i, j)) want.push([dist(i, j), i, j]);
        else uncovered++;
      }
    }
    want.sort((a, b) => a[0] - b[0]);
    const t0 = performance.now();
    waiting = want.length + uncovered;
    for (const [d, i, j] of want) {
      // past the budget: stop, unless printing all of them now (and this one is near enough for that)
      if (performance.now() - t0 > PER_FRAME_MS && !(all && d <= within)) break;
      const t = performance.now();
      squares.set(i + ',' + j, printSquare(i, j));
      const ms = performance.now() - t;
      timing.printed++;
      timing.ms += ms;
      timing.slowest = Math.max(timing.slowest, ms);
      waiting--;
    }
  }

  return { update, stats: () => ({ squares: squares.size, waiting, printed: timing.printed, msPerSquare: Math.round(timing.ms / (timing.printed || 1)), slowestMs: Math.round(timing.slowest) }) };
}

const boxOf = (pts) => {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return [x0, z0, x1, z1];
};

// ---- the patterns: small seeded tiles, laid on with the world as their origin so neighbouring squares line up -------

/** A canvas of `px` pixels drawn by fn(g, rnd). */
function tile(px, seed, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  fn(c.getContext('2d'), P2.rng(seed), px);
  return c;
}

/** A custom ground tile from assets/img/, or the procedural canvas. Image tiles multiply onto the ground like a print. */
function groundTile(kind, px, procedural) {
  const slot = groundSlot(kind);
  const art = slot ? getImage(slot) : null;
  if (!art) return { units: procedural.units, canvas: procedural.canvas };
  return { units: procedural.units, canvas: imageCanvas(art, px, px), multiply: true };
}

function makePatterns() {
  const procedural = {
    // asphalt: fine dark and light grit, a little mottled (2 units a tile)
    asphalt: { units: 2, canvas: tile(256, 7, (g, r, n) => {
      for (let k = 0; k < 2600; k++) {
        const s = r() < 0.85 ? 1 : 2;
        g.fillStyle = r() < 0.55 ? `rgba(35,32,30,${0.12 + r() * 0.2})` : `rgba(245,240,230,${0.1 + r() * 0.22})`;
        g.fillRect(Math.floor(r() * n), Math.floor(r() * n), s, s);
      }
    }) },
    // small concrete pavers in a running bond (1 unit a tile: 5 m)
    pavers: { units: 1, canvas: tile(128, 9, (g, r, n) => {
      const rows = 12;
      const h = n / rows;
      for (let y = 0; y < rows; y++) {
        const w = h * 2;
        for (let x = -1; x < n / w + 1; x++) {
          const px = x * w + (y % 2 ? w / 2 : 0);
          g.fillStyle = `rgba(${r() < 0.5 ? '60,50,40' : '255,250,240'},${0.04 + r() * 0.06})`;
          g.fillRect(px + 1, y * h + 1, w - 2, h - 2);
          g.strokeStyle = 'rgba(90,80,65,0.32)';
          g.lineWidth = 1;
          g.strokeRect(px + 0.5, y * h + 0.5, w - 1, h - 1);
        }
      }
    }) },
    // cobbles (the strip by the kerb, the chapel forecourt): round grey stones (0.5 units a tile)
    cobbles: { units: 0.5, canvas: tile(64, 13, (g, r, n) => {
      const rows = 6;
      const h = n / rows;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < rows + 1; x++) {
          const cx = x * h + (y % 2 ? h / 2 : 0);
          const cy = y * h + h / 2;
          g.fillStyle = `rgba(${110 + Math.floor(r() * 40)},${105 + Math.floor(r() * 35)},${100 + Math.floor(r() * 30)},0.55)`;
          g.beginPath();
          g.ellipse(cx % n, cy, h * 0.42, h * 0.38, r(), 0, 7);
          g.fill();
        }
      }
    }) },
    // grass in tufts (2 units a tile); in winter: snow hollows and a few stalks
    lawn: { units: 2, canvas: tile(256, 17, (g, r, n) => {
      if (SNOW) {
        for (let k = 0; k < 70; k++) {
          const [x, y, s] = [r() * n, r() * n, 4 + r() * 10];
          g.fillStyle = `rgba(150,170,195,${0.05 + r() * 0.06})`;
          g.beginPath(); g.ellipse(x, y, s * 1.6, s * 0.7, r() * 3, 0, 7); g.fill();
        }
        g.strokeStyle = 'rgba(120,115,95,0.45)';
        g.lineWidth = 1;
        for (let k = 0; k < 40; k++) { const [x, y] = [r() * n, r() * n]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 3 - r() * 4); g.stroke(); }
        return;
      }
      const greens = ['rgba(72,98,40,0.35)', 'rgba(110,135,62,0.35)', 'rgba(150,165,90,0.3)', 'rgba(60,82,36,0.3)'];
      for (let k = 0; k < 900; k++) {
        const [x, y] = [r() * n, r() * n];
        g.strokeStyle = greens[Math.floor(r() * greens.length)];
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 4); g.stroke();
      }
    }) },
    // gravel and the grit of yards and car parks (1 unit a tile)
    grit: { units: 1, canvas: tile(128, 19, (g, r, n) => {
      for (let k = 0; k < 600; k++) {
        g.fillStyle = r() < 0.5 ? `rgba(90,80,65,${0.1 + r() * 0.2})` : `rgba(255,250,240,${0.15 + r() * 0.2})`;
        g.beginPath(); g.arc(r() * n, r() * n, 0.6 + r() * 1.1, 0, 7); g.fill();
      }
    }) },
  };
  return {
    asphalt: groundTile('asphalt', 256, procedural.asphalt),
    pavers: groundTile('pavers', 128, procedural.pavers),
    cobbles: groundTile('cobbles', 64, procedural.cobbles),
    lawn: groundTile('lawn', 256, procedural.lawn),
    grit: groundTile('grit', 128, procedural.grit),
  };
}

/** Fill the current path with a pattern laid from the world's origin. */
function fillPattern(k, p, alpha = 1) {
  const pat = k.g.createPattern(p.canvas, 'repeat');
  const s = (p.units * k.ppu) / p.canvas.width;
  pat.setTransform(new DOMMatrix([s, 0, 0, s, k.X(0), k.Z(0)]));
  if (p.multiply) k.g.globalCompositeOperation = 'multiply';
  k.g.globalAlpha = alpha;
  k.g.fillStyle = pat;
  k.g.fill();
  k.g.globalAlpha = 1;
  if (p.multiply) k.g.globalCompositeOperation = 'source-over';
}

const trace = (k, pts) => { k.g.beginPath(); pts.forEach(([x, z], i) => (i ? k.g.lineTo(k.X(x), k.Z(z)) : k.g.moveTo(k.X(x), k.Z(z)))); k.g.closePath(); };

/** What only shows up close, over the sheet's layers. */
function paintDetail(k, map, P) {
  const { g, ppu, X, Z } = k;
  const streets = map.features('streets');
  const roads = streets.filter((s) => s.width >= ROAD_MIN_WIDTH && s.sides);
  const ways = streets.filter((s) => s.width < ROAD_MIN_WIDTH && !s.sidepath);
  const areas = map.features('areas');
  const hair = Math.max(1, 0.014 * ppu);

  // lawns, yards, squares
  for (const a of areas) {
    trace(k, a.pts);
    if (['park', 'grass', 'garden', 'pitch'].includes(a.kind)) fillPattern(k, P.lawn, 0.9);
    else if (a.kind === 'square') fillPattern(k, P.pavers, 0.8);
    else if (['schoolyard', 'parking'].includes(a.kind)) fillPattern(k, P.asphalt, 0.7);
    else if (a.kind === 'playground') fillPattern(k, P.grit, 0.6);
  }

  // footways and pedestrian streets: pavers; cycleways: asphalt
  for (const s of ways) {
    trace(k, k.bandOf(s.pts, Math.max(0.3, s.half)));
    if (s.kind === 'cycleway') fillPattern(k, P.asphalt, 0.6); else fillPattern(k, P.pavers, 0.75);
  }

  for (const s of roads) {
    // the carriageway's grain (pedestrian streets: pavers)
    trace(k, k.bandOf(s.pts, s.half));
    if (s.kind === 'pedestrian') fillPattern(k, P.pavers, 0.8); else fillPattern(k, P.asphalt, 0.85);
  }
  // the sidewalks, on a layer of their own: where a sidewalk runs on across a junction, the road wipes it off again
  const layer = document.createElement('canvas');
  layer.width = k.W;
  layer.height = k.H;
  const L = { ...k, g: layer.getContext('2d') };
  L.line = (pts, w, col) => { const lg = L.g; lg.strokeStyle = col; lg.lineWidth = w * ppu; lg.lineCap = 'butt'; lg.beginPath(); pts.forEach(([x, z], i) => (i ? lg.lineTo(X(x), Z(z)) : lg.moveTo(X(x), Z(z)))); lg.stroke(); };
  for (const s of roads) {
    s.sides.forEach((side, i) => {
      if (!side.sidewalk) return;
      const d0 = s.half + 0.06;
      const d1 = s.half + side.sidewalk;
      L.g.save();
      trace(L, sideBand(s.pts, i, d0, d1));
      L.g.clip();
      // a strip of cobbles by the kerb, then rows of granite slabs out to the houses
      trace(L, sideBand(s.pts, i, d0, d0 + 0.12));
      fillPattern(L, P.cobbles, 0.9);
      slabs(L, s.pts, i, d0 + 0.12, d1, hair);
      L.g.restore();
      // the kerbstone's grey edge
      L.line(offsetLine(s.pts, (i === 0 ? 1 : -1) * (s.half + 0.03)), 0.045, 'rgba(120,115,108,0.75)');
    });
  }
  L.g.globalCompositeOperation = 'destination-out';
  for (const s of roads) { trace(L, k.bandOf(s.pts, s.half)); L.g.fill(); }
  g.drawImage(layer, 0, 0);
  for (const s of roads) {
    // drains at the kerb on either side, a manhole cover now and then in the carriageway
    const inner = (i) => s.half - (s.sides[i]?.track ?? 0) - 0.1;
    alongEvery(s.pts, 4.3, (x, z, ux, uz) => {
      const i = hash2(x, z, 5) < 0.5 ? 0 : 1;
      const d = (i === 0 ? 1 : -1) * inner(i);
      drain(k, x + uz * d, z - ux * d, Math.atan2(uz, ux));
    });
    alongEvery(s.pts, 6.7, (x, z, ux, uz) => {
      if (hash2(x, z, 9) < 0.45) return;
      const d = (hash2(x, z, 10) - 0.5) * s.half * 0.9;
      manhole(k, x + uz * d, z - ux * d);
    }, 3.1);
  }
}

/** Granite slabs in rows along a sidewalk (between d0 and d1 out from the middle line, on side i). */
function slabs(k, pts, i, d0, d1, hair) {
  const { g, X, Z, ppu } = k;
  const sgn = i === 0 ? 1 : -1;
  const SLAB = 0.17; // units (85 cm)
  g.strokeStyle = SNOW ? 'rgba(105,112,125,0.32)' : 'rgba(105,92,74,0.42)';
  g.lineWidth = hair;
  for (let n = 0; n < pts.length - 1; n++) {
    const [a, b] = [pts[n], pts[n + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.05) continue;
    const [ux, uz] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const [nx, nz] = [sgn * uz, -sgn * ux]; // out to this side
    g.save();
    g.setTransform(ux * ppu, uz * ppu, nx * ppu, nz * ppu, X(a[0]), Z(a[1])); // x along the street, y out to the houses
    g.lineWidth = hair / ppu;
    const rows = Math.max(1, Math.round((d1 - d0) / SLAB));
    const h = (d1 - d0) / rows;
    g.beginPath();
    for (let r = 0; r <= rows; r++) { g.moveTo(-0.2, d0 + r * h); g.lineTo(L + 0.2, d0 + r * h); }
    for (let r = 0; r < rows; r++) {
      const shift = (r % 2) * SLAB * 0.5;
      for (let x = -shift; x < L + SLAB; x += SLAB) { g.moveTo(x, d0 + r * h); g.lineTo(x, d0 + (r + 1) * h); }
    }
    g.stroke();
    // a slab here and there a shade darker or paler
    for (let r = 0; r < rows; r++) {
      for (let x = 0; x < L; x += SLAB) {
        const hsh = hash2(a[0] + ux * x, a[1] + uz * x, r + 1);
        if (hsh > 0.16) continue;
        g.fillStyle = hsh < 0.08 ? 'rgba(80,70,60,0.07)' : 'rgba(255,252,245,0.12)';
        g.fillRect(x - (r % 2) * SLAB * 0.5, d0 + r * h, SLAB, h);
      }
    }
    g.restore();
  }
}

/** A drain grating at the kerb, turned along the street. */
function drain({ g, X, Z, ppu }, x, z, angle) {
  g.save();
  g.translate(X(x), Z(z));
  g.rotate(angle);
  g.scale(ppu, ppu);
  g.fillStyle = 'rgba(70,68,66,0.85)';
  g.fillRect(-0.08, -0.04, 0.16, 0.08);
  g.fillStyle = 'rgba(25,24,24,0.9)';
  for (let k = 0; k < 5; k++) g.fillRect(-0.065 + k * 0.028, -0.028, 0.014, 0.056);
  g.restore();
}

/** A round manhole cover: an iron rim and a ribbed lid. */
function manhole({ g, X, Z, ppu }, x, z) {
  g.save();
  g.translate(X(x), Z(z));
  g.scale(ppu, ppu);
  g.fillStyle = 'rgba(60,58,56,0.8)';
  g.beginPath(); g.arc(0, 0, 0.13, 0, 7); g.fill();
  g.fillStyle = 'rgba(95,92,88,0.9)';
  g.beginPath(); g.arc(0, 0, 0.11, 0, 7); g.fill();
  g.strokeStyle = 'rgba(50,48,46,0.8)';
  g.lineWidth = 0.012;
  g.beginPath();
  for (let k = -3; k <= 3; k++) { const y = k * 0.028; const w = Math.sqrt(Math.max(0, 0.0095 - y * y)); g.moveTo(-w, y); g.lineTo(w, y); }
  g.stroke();
  g.restore();
}
