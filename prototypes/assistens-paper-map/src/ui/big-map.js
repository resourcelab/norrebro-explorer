/**
 * The big map: the round map in the corner opens into the whole neighbourhood. Tap a spot and a pin drops there, the
 * way to it is drawn, and a card asks "Go here?" with what is there and how far; yes, and the map closes back into
 * the corner and the route (core/route.js) leads there in the street, with a chip at the top saying where to and how
 * far is left (✕ to stop). "Find vej hjem", the game, starts from the map too.
 *
 * Drag to move the map, pinch or wheel (or + and −) to zoom; a tap without dragging picks. On a tall screen it opens
 * zoomed in to fill the panel, round the walker.
 *
 * It reads game.map and game.state, so it works with every style; the styles draw the route in the world.
 */
import { SCALE } from '../config.js';
import { createOverlay, detacher } from './overlay.js';
import { t, onLang } from './lang.js';
import { PLAY_KINDS } from '../data/play-places.js';
import { finds } from './play-places.js';
import { drawBase } from './minimap.js';

const MARGIN = 6; // units round the walkable area
const DRAW_EVERY = 0.1; // seconds, while open
const ROUTE = '#d6452f';
const KID_METRES_PER_MINUTE = 70;
const MAX_ZOOM = 5; // times the whole-map view
const TAP_SLOP = 8; // css px: moved less than this, a press is a tap

/** "350 m" / "1,2 km". */
export function metres(units) {
  const m = units / SCALE;
  return m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
/** "ca. 4 min" for a child walking. */
export const minutes = (units) => `${t('ca.', 'about')} ${Math.max(1, Math.round(units / SCALE / KID_METRES_PER_MINUTE))} min`;

/** Is (x, z) inside the polygon? */
function inside(pts, x, z) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/**
 * @param game
 * @param guide   from core/route.js createGuide(game)
 * @param opts    { from: () => the corner map's element (the big map grows out of it), onFindHome: () start the game }
 * @returns { open(), close(), detach() }
 */
export function attachBigMap(game, guide, { from, onFindHome }) {
  const { map } = game;
  const R = map.region;
  const view = { x0: R.x0 - MARGIN, z0: R.z0 - MARGIN, x1: R.x1 + MARGIN, z1: R.z1 + MARGIN };
  const base = drawBase(map);

  const backdrop = createOverlay('bigmap-backdrop');
  const panel = document.createElement('div');
  panel.className = 'bigmap';
  backdrop.appendChild(panel);
  const canvas = document.createElement('canvas');
  const title = document.createElement('div');
  title.className = 'bigmap-title';
  const closeBtn = document.createElement('button');
  closeBtn.className = 'bigmap-close';
  closeBtn.textContent = '✕';
  const gameBtn = document.createElement('button');
  gameBtn.className = 'bigmap-game';
  const ask = document.createElement('div');
  ask.className = 'bigmap-ask';
  const zoomers = document.createElement('div');
  zoomers.className = 'bigmap-zoom';
  const zoomIn = document.createElement('button');
  zoomIn.textContent = '+';
  const zoomOut = document.createElement('button');
  zoomOut.textContent = '−';
  zoomers.append(zoomIn, zoomOut);
  panel.append(canvas, title, closeBtn, gameBtn, zoomers, ask);

  const chip = createOverlay('route-chip'); // in the street: where to, how far left, ✕
  const chipText = document.createElement('span');
  const chipStop = document.createElement('button');
  chipStop.textContent = '✕';
  chip.append(chipText, chipStop);

  const words = () => {
    title.textContent = t('Hvor vil du hen? Tryk på kortet', 'Where do you want to go? Tap the map');
    closeBtn.title = t('Luk kortet', 'Close the map');
    zoomIn.title = t('Zoom ind', 'Zoom in');
    zoomOut.title = t('Zoom ud', 'Zoom out');
    gameBtn.textContent = `🏠 ${t('Find vej hjem', 'Find your way home')}`;
    chipStop.title = t('Stop vejvisningen', 'Stop showing the way');
    if (picked) showAsk();
  };

  let isOpen = false;
  let picked = null; // { x, z, name, route }
  let since = Infinity;
  let fit = null; // the panel's size, and css px per unit with the whole map in view (k0)
  const cam = { s: 1, x: (view.x0 + view.x1) / 2, z: (view.z0 + view.z1) / 2 }; // zoom (times k0) and the centre

  function layout() {
    const r = panel.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    const k0 = Math.min(r.width / (view.x1 - view.x0), r.height / (view.z1 - view.z0));
    fit = { k0, dpr, w: r.width, h: r.height, cover: Math.max(r.width / (view.x1 - view.x0), r.height / (view.z1 - view.z0)) / k0 };
    clampCam();
  }
  const kNow = () => fit.k0 * cam.s;
  const toScreen = (x, z) => [fit.w / 2 + (x - cam.x) * kNow(), fit.h / 2 + (z - cam.z) * kNow()];
  const toWorld = (sx, sy) => [cam.x + (sx - fit.w / 2) / kNow(), cam.z + (sy - fit.h / 2) / kNow()];
  /** Keep the zoom in range and the map over the panel (centred where it is smaller than the panel). */
  function clampCam() {
    cam.s = Math.max(1, Math.min(MAX_ZOOM, cam.s));
    const k = kNow();
    const [hw, hh] = [fit.w / 2 / k, fit.h / 2 / k];
    cam.x = view.x1 - view.x0 <= 2 * hw ? (view.x0 + view.x1) / 2 : Math.max(view.x0 + hw, Math.min(view.x1 - hw, cam.x));
    cam.z = view.z1 - view.z0 <= 2 * hh ? (view.z0 + view.z1) / 2 : Math.max(view.z0 + hh, Math.min(view.z1 - hh, cam.z));
  }
  /** Zoom by f about the screen point (sx, sy), which stays put. */
  function zoomAt(f, sx, sy) {
    const [wx, wz] = toWorld(sx, sy);
    cam.s *= f;
    clampCam();
    const [nx, nz] = toScreen(wx, wz);
    cam.x += (nx - sx) / kNow();
    cam.z += (nz - sy) / kNow();
    clampCam();
    if (picked) showAsk();
    draw();
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    picked = null;
    ask.classList.remove('visible');
    backdrop.classList.add('visible');
    document.body.classList.add('bigmap-open');
    layout();
    // a tall screen: zoomed in to fill the panel, round the walker; a wide one: the whole map
    cam.s = fit.cover > 1.35 ? fit.cover : 1;
    [cam.x, cam.z] = [game.state.hero.x, game.state.hero.z];
    clampCam();
    // grow out of the corner map: a circle at its place, opening to the whole panel
    const c = from()?.getBoundingClientRect();
    const p = panel.getBoundingClientRect();
    const [cx, cy, cr] = c ? [c.left + c.width / 2 - p.left, c.top + c.height / 2 - p.top, c.width / 2] : [p.width / 2, p.height / 2, 40];
    panel.style.setProperty('--from', `circle(${cr}px at ${cx}px ${cy}px)`);
    panel.style.setProperty('--to', `circle(${Math.hypot(Math.max(cx, p.width - cx), Math.max(cy, p.height - cy)) + 4}px at ${cx}px ${cy}px)`);
    panel.classList.remove('opened');
    void panel.offsetWidth; // start from the circle
    panel.classList.add('opened');
    since = Infinity;
    draw();
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    picked = null;
    ask.classList.remove('visible');
    panel.classList.remove('opened'); // back into the corner
    document.body.classList.remove('bigmap-open');
    backdrop.classList.remove('visible');
  }

  /** What is at (x, z): a play place, a park, a church, the cemetery, else the nearest named street. */
  function nameAt(x, z) {
    for (const pl of map.play ?? []) {
      if (Math.hypot(pl.pin[0] - x, pl.pin[1] - z) < 5 || (pl.pts && inside(pl.pts, x, z))) return Array.isArray(pl.name) ? t(pl.name[0], pl.name[1]) : pl.name ?? t(PLAY_KINDS[pl.kind]?.name ?? '', '');
    }
    for (const l of map.landmarks.named) if (Math.hypot(l.x - x, l.z - z) < 10) return l.name;
    for (const site of map.sites) if (site.ground.areas.some((a) => inside(a.pts, x, z))) return site.name;
    let best = null;
    for (const s of map.overview.streets) {
      if (!s.name) continue;
      for (let i = 0; i < s.pts.length - 1; i++) {
        const [a, b] = [s.pts[i], s.pts[i + 1]];
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z);
        if (d < 12 && (!best || d < best.d)) best = { d, name: s.name };
      }
    }
    return best?.name ?? null;
  }

  function pick(sx, sy) {
    if (!fit) return;
    const [x, z] = toWorld(sx, sy);
    if (!game.query.inRegion(x, z)) { picked = { x, z, outside: true }; showAsk(); draw(); return; }
    const route = guide.preview(x, z);
    picked = route ? { x, z, name: nameAt(x, z), route } : { x, z, outside: true };
    showAsk();
    draw();
  }

  function showAsk() {
    ask.replaceChildren();
    if (!picked) { ask.classList.remove('visible'); return; }
    const h = document.createElement('b');
    const info = document.createElement('div');
    info.className = 'info';
    const row = document.createElement('div');
    row.className = 'row';
    const no = document.createElement('button');
    no.className = 'quiet';
    no.textContent = picked.outside ? 'OK' : t('Nej', 'No');
    no.onclick = (ev) => { ev.stopPropagation(); picked = null; showAsk(); draw(); };
    if (picked.outside) {
      h.textContent = t('Det er uden for kortet', "That's outside the map");
      info.textContent = t('Tryk et sted i det lyse område', 'Tap somewhere in the bright area');
      row.append(no);
    } else {
      h.textContent = picked.name ? `${t('Gå til', 'Go to')} ${picked.name}?` : t('Gå hertil?', 'Go here?');
      info.textContent = `🚶 ${metres(picked.route.length)} · ${minutes(picked.route.length)}`;
      const go = document.createElement('button');
      go.className = 'go';
      go.textContent = `${t('Vis vejen', 'Show the way')} ▸`;
      go.onclick = (ev) => { ev.stopPropagation(); guide.to(picked.x, picked.z, { name: picked.name }); close(); };
      row.append(no, go);
    }
    ask.append(h, info, row);
    // beside the pin, kept inside the panel
    const [sx, sy] = toScreen(picked.x, picked.z);
    ask.classList.add('visible');
    const w = ask.offsetWidth;
    const hgt = ask.offsetHeight;
    const left = Math.min(fit.w - w - 10, Math.max(10, sx - w / 2));
    const top = sy - hgt - 34 > 10 ? sy - hgt - 34 : Math.min(fit.h - hgt - 10, sy + 24);
    ask.style.left = `${left}px`;
    ask.style.top = `${top}px`;
  }

  const g = canvas.getContext('2d');
  function draw() {
    if (!fit) return;
    const { dpr } = fit;
    const k = kNow();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#e6dcc6';
    g.fillRect(0, 0, fit.w, fit.h);
    const [bx, by] = toScreen(map.bounds.x0, map.bounds.z0);
    g.drawImage(base.cv, bx, by, (map.bounds.x1 - map.bounds.x0) * k, (map.bounds.z1 - map.bounds.z0) * k);
    // outside the walkable area: veiled
    g.fillStyle = 'rgba(239,232,214,0.6)';
    g.beginPath();
    g.rect(0, 0, fit.w, fit.h);
    const [rx0, rz0] = toScreen(R.x0, R.z0);
    const [rx1, rz1] = toScreen(R.x1, R.z1);
    g.rect(rx0, rz0, rx1 - rx0, rz1 - rz0);
    g.fill('evenodd');
    for (const w of R.without ?? []) {
      const [a0, b0] = toScreen(Math.max(w.x0, R.x0), Math.max(w.z0, R.z0));
      const [a1, b1] = toScreen(Math.min(w.x1, R.x1), Math.min(w.z1, R.z1));
      g.fillRect(a0, b0, a1 - a0, b1 - b0);
    }

    // landmarks and play places, as on the corner map
    for (const l of map.landmarks.named) {
      const [lx, ly] = toScreen(l.x, l.z);
      if (l.kind === 'church') {
        g.fillStyle = '#6f9a86';
        g.beginPath(); g.moveTo(lx, ly - 9); g.lineTo(lx + 4.5, ly + 4); g.lineTo(lx - 4.5, ly + 4); g.closePath(); g.fill();
      }
      label(l.name, lx, ly + 16, 11);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const pl of map.play ?? []) {
      const [px, py] = toScreen(pl.pin[0], pl.pin[1]);
      const kind = PLAY_KINDS[pl.kind];
      g.fillStyle = finds.has(pl.id) ? '#d9a33a' : '#fbf6ea';
      g.beginPath(); g.arc(px, py, 8.5, 0, 7); g.fill();
      g.fillStyle = kind.color;
      g.beginPath(); g.arc(px, py, 6.8, 0, 7); g.fill();
      g.font = '10px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      g.fillText(kind.icon, px, py + 0.5);
    }
    g.textBaseline = 'alphabetic';

    // the way: the route being shown, or the one for the pin
    const way = picked?.route?.pts ?? game.state.route?.pts;
    if (way?.length > 1) dotted(way, picked ? 0.85 : 1);
    const end = picked && !picked.outside ? [picked.x, picked.z] : game.state.route?.chosen;
    if (end) pin(...toScreen(...end), picked?.outside ? '#8a8478' : ROUTE);
    else if (picked?.outside) pin(...toScreen(picked.x, picked.z), '#8a8478');

    // you are here
    const h = game.state.hero;
    const [hx, hy] = toScreen(h.x, h.z);
    g.fillStyle = 'rgba(196,82,58,0.18)';
    g.beginPath(); g.arc(hx, hy, 16, 0, 7); g.fill();
    g.save();
    g.translate(hx, hy);
    g.rotate(Math.atan2(Math.cos(h.heading), Math.sin(h.heading)));
    g.fillStyle = '#c4523a';
    g.strokeStyle = '#fbfaf6';
    g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, -7); g.lineTo(-3.5, 0); g.lineTo(-7, 7); g.closePath();
    g.stroke(); g.fill();
    g.restore();
    label(t('Dig', 'You'), hx, hy - 18, 11);
  }

  function dotted(pts, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#fbf6ea';
    g.lineWidth = 7;
    poly(pts); g.stroke();
    g.strokeStyle = ROUTE;
    g.lineWidth = 4;
    g.setLineDash([1, 8]);
    g.lineWidth = 5;
    poly(pts); g.stroke();
    g.restore();
  }
  function poly(pts) { g.beginPath(); pts.forEach((p, i) => { const [x, y] = toScreen(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); }

  /** A map pin, its point at (x, y). */
  function pin(x, y, color) {
    g.save();
    g.translate(x, y);
    g.fillStyle = 'rgba(40,25,10,0.25)';
    g.beginPath(); g.ellipse(0, 0, 6, 2.5, 0, 0, 7); g.fill();
    g.fillStyle = color;
    g.strokeStyle = '#fbf6ea';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-4, -8, -10, -12, -10, -19);
    g.arc(0, -19, 10, Math.PI, 0);
    g.bezierCurveTo(10, -12, 4, -8, 0, 0);
    g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#fbf6ea';
    g.beginPath(); g.arc(0, -19, 4, 0, 7); g.fill();
    g.restore();
  }

  function label(text, x, y, size) {
    g.font = `600 ${size}px Georgia, "Times New Roman", serif`;
    g.textAlign = 'center';
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(251,250,246,0.92)';
    g.strokeText(text, x, y);
    g.fillStyle = '#2e241c';
    g.fillText(text, x, y);
  }

  // events: a press that hardly moves is a tap (pick); one finger or the mouse drags; two fingers pinch
  const pointers = new Map(); // id -> [x, y] in panel px
  let pressStart = null; // [x, y, moved]
  let pinch = null; // { d, mid }
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, at(e));
    if (pointers.size === 1) pressStart = [...at(e), false];
    else { pressStart = null; const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const now = at(e);
    pointers.set(e.pointerId, now);
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch.d > 0) zoomAt(d / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pinch.d = d;
      return;
    }
    if (pressStart && !pressStart[2] && Math.hypot(now[0] - pressStart[0], now[1] - pressStart[1]) > TAP_SLOP) pressStart[2] = true;
    if (pressStart?.[2]) {
      cam.x -= (now[0] - prev[0]) / kNow();
      cam.z -= (now[1] - prev[1]) / kNow();
      clampCam();
      if (picked) showAsk();
      draw();
    }
  });
  const release = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (e.type === 'pointerup' && pressStart && !pressStart[2] && pointers.size === 0) pick(pressStart[0], pressStart[1]);
    if (pointers.size === 0) pressStart = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = at(e); zoomAt(Math.exp(-e.deltaY * 0.0015), x, y); }, { passive: false });
  zoomIn.onclick = () => zoomAt(1.5, fit.w / 2, fit.h / 2);
  zoomOut.onclick = () => zoomAt(1 / 1.5, fit.w / 2, fit.h / 2);
  ask.addEventListener('click', (e) => e.stopPropagation());
  closeBtn.onclick = close;
  gameBtn.onclick = () => { close(); onFindHome?.(); };
  backdrop.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === backdrop) close(); });
  chipStop.onclick = (e) => { e.stopPropagation(); guide.clear(); };
  chip.addEventListener('pointerdown', (e) => e.stopPropagation());
  const onKey = (e) => { if (isOpen && e.key === 'Escape') { e.stopPropagation(); close(); } };
  window.addEventListener('keydown', onKey, true);
  const onResize = () => { if (isOpen) { layout(); if (picked) showAsk(); draw(); } };
  window.addEventListener('resize', onResize);
  words();
  const offLang = onLang(() => { words(); if (isOpen) draw(); });

  const off = game.onFrame((state, dt) => {
    const r = state.route;
    if (r && state.round?.status === 'walking') guide.clear(); // a walk home is found by yourself
    chip.classList.toggle('visible', Boolean(state.route) && !isOpen);
    chip.classList.toggle('arrived', Boolean(r?.arrived));
    if (r) chipText.textContent = r.arrived ? `🎉 ${t('Du er fremme!', "You're there!")}` : `➜ ${r.name ?? t('Dit mål', 'Your spot')} · ${metres(r.left)}`;
    if (!isOpen) return;
    since += dt;
    if (since < DRAW_EVERY) return;
    since = 0;
    draw();
  });

  const detach = detacher([backdrop, chip], [off, offLang, () => window.removeEventListener('keydown', onKey, true), () => window.removeEventListener('resize', onResize), () => document.body.classList.remove('bigmap-open')]);
  /** Where (x, z) is on the page now (for tests). */
  const pageAt = (x, z) => { const r = canvas.getBoundingClientRect(); const [sx, sy] = toScreen(x, z); return [r.left + sx, r.top + sy]; };
  return { open, close, detach, pageAt, get isOpen() { return isOpen; } };
}
