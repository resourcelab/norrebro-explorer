/**
 * The end of a walk: home ("Du er hjemme! · You're home!": stars, what they were for, time, how far, the Safe walker
 * badge, the route walked on a little map), or stopped (no stars; try again or explore).
 */
import { el, button, clock, metres, stars } from './dom.js';

const MAP_W = 420;
const MAP_H = 260;

/** @param actions { again, change, explore } */
export function showHome(card, show, game, r, actions) {
  card.replaceChildren();
  card.append(el('h2', null, 'Du er hjemme!'), el('p', 'en', "You're home!"));
  card.append(el('div', 'stars', stars(r.stars)));
  const used = r.peeksUsed + r.arrowsUsed;
  card.append(el('p', 'why', used === 0 ? 'Helt uden kort og pile! · No map and no arrows!'
    : `${used} kig og pile brugt · ${used} peek${used === 1 ? '' : 's'} and arrows used (each costs a star)`));
  const facts = el('div', 'facts');
  facts.append(
    el('div', null, `⏱ ${clock(r.time)}`),
    el('div', null, `👣 ${metres(r.walked)} gået · walked`),
    el('div', null, `📏 ${metres(r.straight)} i fugleflugt · as the crow flies`),
  );
  card.appendChild(facts);
  if (r.jaywalks === 0) card.appendChild(el('div', 'badge', '🦓 Sikker fodgænger · Safe walker: altid over ved fodgængerovergangen'));
  card.append(routeMap(game, r), el('p', 'en', `Fra · From: ${r.from.name}`));
  card.appendChild(choiceRow(actions, 'Ny tur · New walk ▸'));
  show(true);
}

/** After Stop: nothing won, and the ways on. */
export function showStopped(card, show, actions) {
  card.replaceChildren();
  card.append(el('h2', null, 'Turen er stoppet'), el('p', 'en', 'Walk stopped'));
  card.append(el('p', null, 'Ingen stjerner denne gang. Prøv igen, eller gå rundt og lær gaderne at kende.'),
    el('p', 'en', 'No stars this time. Try again, or explore and get to know the streets.'));
  card.appendChild(choiceRow(actions, 'Prøv igen · Try again ▸'));
  show(true);
}

function choiceRow({ again, change, explore }, againText) {
  const row = el('div', 'round-row');
  const left = el('div');
  left.append(button('quiet', 'Gå rundt · Explore', explore), button('quiet', 'Skift · Change', change));
  row.append(left, button('go', againText, again));
  return row;
}

/** The route walked, drawn over the overview: streets, the path in red, the start and home. */
function routeMap(game, r) {
  const cv = el('canvas', 'route');
  const dpr = window.devicePixelRatio || 1;
  cv.width = MAP_W * dpr;
  cv.height = MAP_H * dpr;
  cv.style.width = `${MAP_W}px`;
  cv.style.height = `${MAP_H}px`;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const xs = [...r.path.map((p) => p[0]), r.home.x];
  const zs = [...r.path.map((p) => p[1]), r.home.z];
  const [x0, x1, z0, z1] = [Math.min(...xs) - 8, Math.max(...xs) + 8, Math.min(...zs) - 8, Math.max(...zs) + 8];
  const s = Math.min(MAP_W / (x1 - x0), MAP_H / (z1 - z0));
  const X = (x) => (x - (x0 + x1) / 2) * s + MAP_W / 2;
  const Z = (z) => (z - (z0 + z1) / 2) * s + MAP_H / 2;
  const line = (pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); };
  g.fillStyle = '#efe6d2';
  g.fillRect(0, 0, MAP_W, MAP_H);
  g.fillStyle = '#ddd0b6';
  for (const pts of game.map.overview.buildings) { line(pts); g.closePath(); g.fill(); }
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#ffffff';
  for (const st of game.map.overview.streets) { g.lineWidth = Math.max(1, st.half * 2 * s); line(st.pts); g.stroke(); }
  g.setLineDash([4, 5]);
  g.strokeStyle = '#8a7a62';
  g.lineWidth = 1.5;
  line([[r.from.x, r.from.z], [r.home.x, r.home.z]]);
  g.stroke();
  g.setLineDash([]);
  g.strokeStyle = '#d6452f';
  g.lineWidth = 3.5;
  line(r.path);
  g.stroke();
  g.fillStyle = '#2e241c';
  g.beginPath();
  g.arc(X(r.from.x), Z(r.from.z), 5, 0, 7);
  g.fill();
  g.font = '18px sans-serif';
  g.textAlign = 'center';
  g.fillText('🏠', X(r.home.x), Z(r.home.z) + 6);
  return cv;
}
