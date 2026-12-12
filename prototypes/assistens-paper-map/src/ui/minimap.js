/**
 * The minimap, bottom right: north always up, about 600 m across, centred on the walker.
 *   - you are here: an arrow pointing the way you walk
 *   - home: a little house (the round's home, or the neighbourhood's start: game.settings.home); at the rim with its distance when it is off the map
 *   - landmarks: churches and parks by name; places beyond the map (the lakes, Superkilen) as arrows on the rim
 *   - play places (playgrounds, courts, the library...): a round badge in the kind's colour; a gold ring once found
 *   - other players, in a shared game: blue dots
 *   - the edge of the walkable area as a dashed line
 *   - a compass rose (N Ø S V, Danish first) turned the way the 3D view is turned, so north on screen is easy to find
 *   - the way to the spot picked on the big map (core/route.js), dotted, with a pin at its end
 * It is a button: press it and it opens into the big map of the whole neighbourhood (ui/big-map.js). During a walk
 * home it spends a peek instead (the map view for a few seconds), as Z does.
 *
 * It reads only game.map and game.state, so it works with every style.
 * The streets, parks and roofs come from the world's overview (the whole imported area, so no tile has to be loaded),
 * drawn once into a large off-screen canvas; each update only crops and decorates it.
 */
import { SCALE } from '../config.js';
import { isCaptureMode, createOverlay, detacher, NOTHING_TO_DETACH } from './overlay.js';
import { t, onLang } from './lang.js';
import { finds } from './play-places.js';
import { PLAY_KINDS } from '../data/play-places.js';

const SIZE = 210; // css px
const SPAN = 120; // units across the map (600 m)
const BASE_PPU = 4; // pixels per unit in the off-screen base map
const UPDATE_EVERY = 0.1; // seconds
const PATH = '#efe4c8';

const AREA_FILL = { water: '#9cc3d5', park: '#b9cf95', grass: '#c3d5a2', garden: '#b5cd96', pitch: '#a7c98f', playground: '#e6cf92', cemetery: '#aac58e', square: '#e4ddcb', wood: '#9dbb83', scrub: '#acc290', schoolyard: '#e6dcc4', parking: '#d9d4c8', flowerbed: '#d9b3c0', forecourt: '#ddd2b8' };

/** The static map: the overview and the sites, in a canvas covering the whole imported area. */
export function drawBase(map) {
  const b = map.bounds;
  const { overview } = map;
  const W = Math.ceil((b.x1 - b.x0) * BASE_PPU);
  const H = Math.ceil((b.z1 - b.z0) * BASE_PPU);
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const X = (x) => (x - b.x0) * BASE_PPU;
  const Z = (z) => (z - b.z0) * BASE_PPU;
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); };
  const line = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); };

  g.fillStyle = '#efe7d4';
  g.fillRect(0, 0, W, H);
  for (const a of overview.areas) { g.fillStyle = AREA_FILL[a.kind] ?? '#e2dccb'; poly(a.pts); g.fill(); }
  for (const site of map.sites) for (const a of site.ground.areas) { g.fillStyle = AREA_FILL[a.kind] ?? AREA_FILL.cemetery; poly(a.pts); g.fill(); }
  g.fillStyle = '#d8c3ad';
  for (const pts of overview.buildings) { poly(pts); g.fill(); }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const s of overview.streets) {
    const road = s.width >= 5;
    g.strokeStyle = road ? '#ffffff' : '#f6f0e2';
    g.lineWidth = Math.max(1.2, s.half * 2 * BASE_PPU * (road ? 1 : 0.7));
    line(s.pts);
    g.stroke();
  }
  g.strokeStyle = PATH;
  for (const site of map.sites) for (const p of site.ground.paths) { g.lineWidth = Math.max(1, p.half * 2 * BASE_PPU); line(p.pts); g.stroke(); }
  return { cv, X, Z };
}

/** @param opts { onOpen: () open the big map } @returns detach(), with .element: the round map (the big map grows out of it) */
export function attachMinimap(game, { onOpen = null } = {}) {
  if (isCaptureMode()) return NOTHING_TO_DETACH;
  const wrap = createOverlay('minimap visible');
  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = SIZE * dpr;
  canvas.height = SIZE * dpr;
  canvas.style.width = `${SIZE}px`;
  canvas.style.height = `${SIZE}px`;
  wrap.appendChild(canvas);
  wrap.setAttribute('role', 'button');
  wrap.tabIndex = 0;
  const badge = document.createElement('span'); // the button's sign: a folded map, bottom left on the rim
  badge.className = 'minimap-badge';
  badge.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 6.5 8.5 4l7 2.5L21 4v13.5L15.5 20l-7-2.5L3 20Z" fill="#fbf6ea" stroke="#2e241c" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.5 4v13.5M15.5 6.5V20" stroke="#2e241c" stroke-width="1.6"/><circle cx="15.5" cy="11" r="2.6" fill="#c4523a"/></svg>';
  wrap.appendChild(badge);
  const walkingHome = () => game.state.round?.status === 'walking';
  const title = () => { wrap.title = t('Tryk for at se hele kvarteret og vælge hvor du vil hen', 'Press to see the whole neighbourhood and pick where to go'); };
  title();
  const offLang = onLang(title);
  wrap.addEventListener('pointerdown', (e) => e.stopPropagation());
  const press = () => { if (walkingHome() || !onOpen) game.toggleZoom(); else onOpen(); }; // walking home: a peek
  wrap.addEventListener('click', (e) => { e.stopPropagation(); press(); });
  wrap.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); press(); } });

  const base = drawBase(game.map);
  const REGION = game.map.region;
  const { named: NAMED_PLACES, far: FAR } = game.map.landmarks;
  const PLAY = game.map.play ?? [];
  const g = canvas.getContext('2d');
  const k = SIZE / SPAN; // css px per unit
  let since = Infinity;

  function rimPoint(dx, dz, r) {
    const L = Math.hypot(dx, dz) || 1;
    return [SIZE / 2 + (dx / L) * r, SIZE / 2 + (dz / L) * r];
  }

  function draw() {
    const p = game.state.hero;
    const toScreen = (x, z) => [SIZE / 2 + (x - p.x) * k, SIZE / 2 + (z - p.z) * k];
    const inView = (sx, sy) => Math.hypot(sx - SIZE / 2, sy - SIZE / 2) < SIZE / 2 - 12;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    g.save();
    g.beginPath();
    g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, 2 * Math.PI);
    g.clip();
    // the base map, cropped round the walker
    const sx = base.X(p.x - SPAN / 2);
    const sy = base.Z(p.z - SPAN / 2);
    g.fillStyle = '#e6dcc6';
    g.fillRect(0, 0, SIZE, SIZE);
    g.drawImage(base.cv, sx, sy, SPAN * BASE_PPU, SPAN * BASE_PPU, 0, 0, SIZE, SIZE);
    // outside the walkable area: veiled; its edge dashed
    const [rx0, rz0] = toScreen(REGION.x0, REGION.z0);
    const [rx1, rz1] = toScreen(REGION.x1, REGION.z1);
    g.fillStyle = 'rgba(239,232,214,0.45)';
    g.beginPath();
    g.rect(0, 0, SIZE, SIZE);
    g.rect(rx0, rz0, rx1 - rx0, rz1 - rz0);
    g.fill('evenodd');
    g.setLineDash([4, 3]);
    g.strokeStyle = 'rgba(90,60,40,0.6)';
    g.lineWidth = 1;
    g.strokeRect(rx0, rz0, rx1 - rx0, rz1 - rz0);
    g.setLineDash([]);

    // landmarks
    g.font = '600 10px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center';
    for (const l of NAMED_PLACES) {
      const [lx, ly] = toScreen(l.x, l.z);
      if (!inView(lx, ly)) continue;
      if (l.kind === 'church') {
        g.fillStyle = '#6f9a86'; // a little copper spire
        g.beginPath();
        g.moveTo(lx, ly - 7);
        g.lineTo(lx + 3.5, ly + 3);
        g.lineTo(lx - 3.5, ly + 3);
        g.closePath();
        g.fill();
      } else {
        g.fillStyle = '#c4523a';
        g.beginPath();
        g.arc(lx, ly, 3, 0, 2 * Math.PI);
        g.fill();
      }
      label(l.name, lx, ly + 13);
    }

    // play places: a coloured badge with its emoji; a gold ring once found
    g.font = '8px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    g.textBaseline = 'middle';
    for (const pl of PLAY) {
      const [px, py] = toScreen(pl.pin[0], pl.pin[1]);
      if (!inView(px, py)) continue;
      const kind = PLAY_KINDS[pl.kind];
      const got = finds.has(pl.id);
      g.globalAlpha = got ? 1 : 0.8;
      g.fillStyle = got ? '#d9a33a' : '#fbf6ea';
      g.beginPath(); g.arc(px, py, 6.5, 0, 2 * Math.PI); g.fill();
      g.fillStyle = kind.color;
      g.beginPath(); g.arc(px, py, 5, 0, 2 * Math.PI); g.fill();
      g.fillText(kind.icon, px, py + 0.5);
      g.globalAlpha = 1;
    }
    g.textBaseline = 'alphabetic';
    g.font = '600 10px "Helvetica Neue", Arial, sans-serif';

    // home: a little house, or an arrow on the rim with the distance
    const home = game.state.round ? { at: [game.state.round.home.x, game.state.round.home.z], label: 'Hjem' } : game.settings.home; // the round's home, or the start
    const [hx, hy] = toScreen(home.at[0], home.at[1]);
    if (inView(hx, hy)) house(hx, hy);
    else {
      const [ex, ey] = rimPoint(hx - SIZE / 2, hy - SIZE / 2, SIZE / 2 - 14);
      house(ex, ey);
      label(`${home.label} ${metres(Math.hypot(home.at[0] - p.x, home.at[1] - p.z))}`, ex, ey + 15);
    }

    // places beyond the map: arrows on the rim
    for (const f of FAR) {
      const [tx, tz] = f.pointFrom(p.x, p.z);
      const [fx, fy] = toScreen(tx, tz);
      if (inView(fx, fy)) { label(f.name, fx, fy); continue; }
      const [ax, ay] = rimPoint(fx - SIZE / 2, fy - SIZE / 2, SIZE / 2 - 10);
      const ang = Math.atan2(fy - SIZE / 2, fx - SIZE / 2);
      g.save();
      g.translate(ax, ay);
      g.rotate(ang);
      g.fillStyle = '#2c3a5a';
      g.beginPath();
      g.moveTo(7, 0);
      g.lineTo(-4, -5);
      g.lineTo(-4, 5);
      g.closePath();
      g.fill();
      g.restore();
      const [lx, ly] = rimPoint(fx - SIZE / 2, fy - SIZE / 2, SIZE / 2 - 30);
      label(`${f.name} ${metres(Math.hypot(tx - p.x, tz - p.z))}`, lx, ly + 3);
    }

    // other players (a shared game: core/players.js): a blue dot each, with their name
    for (const o of game.state.others) {
      const [ox, oy] = toScreen(o.x, o.z);
      if (!inView(ox, oy)) continue;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ox, oy, 4.5, 0, 2 * Math.PI); g.fill();
      g.fillStyle = '#2f78b5'; g.beginPath(); g.arc(ox, oy, 3.3, 0, 2 * Math.PI); g.fill();
      if (o.name) label(o.name, ox, oy - 7);
    }

    // the way to the picked spot: dotted, a pin at its end (on the rim with the distance when beyond the map)
    const route = game.state.route;
    if (route && !route.arrived && route.pts.length > 1) {
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const trace = () => { g.beginPath(); route.pts.forEach(([x, z], i) => { const [a, b] = toScreen(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); };
      g.strokeStyle = 'rgba(251,246,234,0.95)';
      g.lineWidth = 6;
      trace(); g.stroke();
      g.strokeStyle = '#d6452f';
      g.lineWidth = 4;
      g.setLineDash([0.5, 6]);
      trace(); g.stroke();
      g.restore();
      const [ex, ey] = toScreen(...route.to);
      if (inView(ex, ey)) flag(ex, ey);
      else {
        const [fx, fy] = rimPoint(ex - SIZE / 2, ey - SIZE / 2, SIZE / 2 - 16);
        flag(fx, fy + 6);
        label(metres(route.left), fx, fy + 18);
      }
    }

    // you are here: an arrow along the walker's heading (he faces +z at heading 0; north is up, so +z is down)
    const h = game.state.hero.heading;
    g.save();
    g.translate(SIZE / 2, SIZE / 2);
    g.rotate(Math.atan2(Math.cos(h), Math.sin(h)));
    g.fillStyle = '#c4523a';
    g.strokeStyle = '#fbfaf6';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(9, 0);
    g.lineTo(-6, -6);
    g.lineTo(-3, 0);
    g.lineTo(-6, 6);
    g.closePath();
    g.stroke();
    g.fill();
    g.restore();
    g.restore();

    // the rim and the compass rose, turned with the 3D view (camera yaw: north is that far round from straight up)
    g.strokeStyle = '#2e241c';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 2, 0, 2 * Math.PI);
    g.stroke();
    compass(24, 24, (game.state.view.yaw * Math.PI) / 180);
  }

  function label(text, x, y) {
    g.font = '600 10px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(251,250,246,0.9)';
    g.strokeText(text, x, y);
    g.fillStyle = '#2e241c';
    g.fillText(text, x, y);
  }

  function flag(x, y) { // a small map pin, its point at (x, y)
    g.save();
    g.translate(x, y);
    g.fillStyle = '#d6452f';
    g.strokeStyle = '#fbf6ea';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-3, -5, -6, -8, -6, -12);
    g.arc(0, -12, 6, Math.PI, 0);
    g.bezierCurveTo(6, -8, 3, -5, 0, 0);
    g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#fbf6ea';
    g.beginPath(); g.arc(0, -12, 2.4, 0, 7); g.fill();
    g.restore();
  }

  function house(x, y) {
    g.fillStyle = '#2f5d50';
    g.strokeStyle = '#fbfaf6';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x, y - 8);
    g.lineTo(x + 7, y - 2);
    g.lineTo(x + 5, y - 2);
    g.lineTo(x + 5, y + 5);
    g.lineTo(x - 5, y + 5);
    g.lineTo(x - 5, y - 2);
    g.lineTo(x - 7, y - 2);
    g.closePath();
    g.stroke();
    g.fill();
  }

  function compass(x, y, yaw) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(251,250,246,0.95)';
    g.strokeStyle = '#2e241c';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, 17, 0, 2 * Math.PI);
    g.fill();
    g.stroke();
    g.rotate(yaw);
    g.fillStyle = '#c4523a'; // the north needle
    g.beginPath();
    g.moveTo(0, -8.5);
    g.lineTo(3, 0);
    g.lineTo(-3, 0);
    g.closePath();
    g.fill();
    g.fillStyle = '#8a8478';
    g.beginPath();
    g.moveTo(0, 8.5);
    g.lineTo(3, 0);
    g.lineTo(-3, 0);
    g.closePath();
    g.fill();
    g.font = '700 8px "Helvetica Neue", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#2e241c';
    for (const [t, a] of [['N', 0], ['Ø', 90], ['S', 180], ['V', 270]]) {
      const r = (a * Math.PI) / 180;
      g.save();
      g.translate(Math.sin(r) * 13.5, -Math.cos(r) * 13.5);
      g.rotate(-yaw);
      g.fillStyle = t === 'N' ? '#c4523a' : '#2e241c';
      g.fillText(t, 0, 0);
      g.restore();
    }
    g.restore();
  }

  const off = game.onFrame((state, dt) => {
    since += dt;
    if (since < UPDATE_EVERY) return;
    since = 0;
    draw();
  });
  const detach = detacher([wrap], [off, offLang]);
  detach.element = wrap;
  return detach;
}

/** "350 m" / "1,2 km" (Danish decimal comma). */
function metres(units) {
  const m = units / SCALE;
  return m < 1000 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
