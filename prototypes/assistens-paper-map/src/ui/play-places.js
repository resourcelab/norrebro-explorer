/**
 * Play places for the walker to find (game.map.play, game.state.playPlace: core/map/play-places.js):
 *   - a discovery card when you walk into one for the first time: what it is, what you do there, a "did you know"
 *     (Danish first; the language button switches); a short name card when you come back to one you've found
 *   - a badge counting your finds; click it for the list, kind by kind
 * The finds are kept on this device (localStorage), and the minimap marks them (ui/minimap.js reads `finds`).
 * During a round the card is small and goes by itself, so it never stands between a player and the way home.
 */
import { isCaptureMode, createOverlay, detacher, NOTHING_TO_DETACH } from './overlay.js';
import { t, onLang } from './lang.js';
import { createFinds } from '../core/finds.js';
import { PLAY_KINDS, PLAY_KIND_ORDER } from '../data/play-places.js';

const KEY = 'findvejhjem.found';
const NEW_FOR = 14; // seconds a new find's card stays (6 in a round)
const AGAIN_FOR = 4; // seconds a known place's name stays

function load() { try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; } }
function save(ids) { try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* not kept on this device */ } }

/** The finds on this device, shared with the minimap. */
export const finds = createFinds(load());
const findHooks = new Set();
/** fn(place) when a place is found for the first time; returns the unsubscribe. */
export const onFind = (fn) => { findHooks.add(fn); return () => findHooks.delete(fn); };

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== null && text !== undefined) e.textContent = text; return e; };
const kindOf = (p) => PLAY_KINDS[p.kind];

export function attachPlayPlaces(game) {
  if (isCaptureMode()) return NOTHING_TO_DETACH;
  const places = game.map.play;
  const card = createOverlay('play-card');
  const badge = createOverlay('play-badge visible');
  const list = createOverlay('play-list');
  badge.setAttribute('role', 'button');
  for (const e of [card, badge, list]) e.addEventListener('pointerdown', (ev) => ev.stopPropagation());

  let shownId = null; // the place you're at
  let cardPlace = null;
  let cardNew = false;
  let hideAt = 0;

  function drawCard() {
    if (!cardPlace) return;
    const p = cardPlace;
    const k = kindOf(p);
    const head = el('div', 'head');
    head.append(el('span', 'icon', k.icon), el('div', 'title'));
    head.lastChild.append(el('small', null, cardNew ? t(`Nyt fund: ${k.name[0].toLowerCase()}`, `New find: ${k.name[1].toLowerCase()}`) : t(k.name[0], k.name[1])), el('b', null, t(...p.name)));
    const parts = [head];
    if (cardNew) {
      parts.push(el('p', null, t(...k.about)));
      if (p.note) parts.push(el('p', 'note', t(...p.note)));
      const tip = el('p', 'tip');
      tip.append(el('b', null, t('Vidste du? ', 'Did you know? ')), t(...k.tip));
      parts.push(tip);
      const row = el('div', 'row');
      row.append(el('span', 'count', t(`${finds.count(places)} af ${places.length} legesteder fundet`, `${finds.count(places)} of ${places.length} play places found`)));
      const ok = el('button', null, t('Fint!', 'Got it!'));
      ok.addEventListener('click', () => hide());
      row.append(ok);
      parts.push(row);
    }
    card.replaceChildren(...parts);
    card.classList.toggle('small', !cardNew || !!game.state.round);
    card.style.setProperty('--kind', k.color);
  }
  function show(p, isNew) {
    cardPlace = p;
    cardNew = isNew;
    drawCard();
    card.classList.add('visible');
    hideAt = game.state.time + (isNew ? (game.state.round ? 6 : NEW_FOR) : AGAIN_FOR);
  }
  function hide() { card.classList.remove('visible'); cardPlace = null; }

  function drawBadge() {
    badge.textContent = `🏅 ${finds.count(places)} / ${places.length}`;
    badge.title = t('Legesteder du har fundet: klik for listen', 'Play places you have found: click for the list');
  }
  function drawList() {
    const rows = [el('h3', null, t('Legesteder i bydelen', 'Play places in the neighbourhood'))];
    for (const kind of PLAY_KIND_ORDER) {
      const all = places.filter((p) => p.kind === kind);
      if (!all.length) continue;
      const k = PLAY_KINDS[kind];
      const got = all.filter((p) => finds.has(p.id));
      const sec = el('div', 'kind');
      sec.style.setProperty('--kind', k.color);
      sec.append(el('div', 'line'));
      sec.firstChild.append(el('span', 'icon', k.icon), el('b', null, t(k.name[0], k.name[1])), el('span', 'got', `${got.length} / ${all.length}`));
      if (got.length) sec.append(el('div', 'names', got.map((p) => t(...p.name)).join(' · ')));
      rows.push(sec);
    }
    rows.push(el('p', 'more', finds.count(places) ? t('Gå ind på et sted med et rundt skilt for at finde det.', 'Walk into a place with a round sign to find it.')
      : t('Du har ikke fundet nogen endnu. Kig efter de runde skilte!', 'None found yet. Look out for the round signs!')));
    list.replaceChildren(...rows);
  }
  badge.addEventListener('click', () => { const open = !list.classList.contains('visible'); if (open) drawList(); list.classList.toggle('visible', open); });
  list.addEventListener('click', () => list.classList.remove('visible'));

  drawBadge();
  const offLang = onLang(() => { drawCard(); drawBadge(); if (list.classList.contains('visible')) drawList(); });
  const off = game.onFrame((state) => {
    const p = state.playPlace;
    if ((p?.id ?? null) !== shownId) {
      shownId = p?.id ?? null;
      if (p) {
        const isNew = finds.add(p.id);
        if (isNew) { save(finds.ids); drawBadge(); for (const fn of [...findHooks]) fn(p); }
        if (isNew || cardPlace?.id !== p.id) show(p, isNew);
      } else if (cardPlace && !cardNew) hide(); // walked out of a known place: its name goes
    }
    if (cardPlace && state.time > hideAt) hide();
  });
  return detacher([card, badge, list], [off, offLang]);
}
