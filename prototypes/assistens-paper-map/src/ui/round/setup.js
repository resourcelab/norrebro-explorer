/**
 * The setup card, short: where home is (six places you know first, the rest one tap away, or your own address with
 * suggestions as you type: core/address.js), how hard, and Start. The choice is kept on this device only (saved.js); a
 * typed address is not: next time the address field opens empty.
 * In the chosen language; drawn again when it changes.
 */
import { el, button } from './dom.js';
import { loadChoice, saveChoice, forgetChoice } from './saved.js';
import { parse } from '../../core/address.js';
import { t } from '../lang.js';

const ICON = { school: '🏫', church: '⛪', park: '🌳', bakery: '🥐', playground: '🛝' };
const FIRST_PLACES = 6; // shown at once; the rest behind "more"

/**
 * @param ctx { card, show, round, book }
 * @param onStart (home, level) once a home is settled
 * @param onExplore the "just explore" button
 */
export function showSetup(ctx, { onStart, onExplore }) {
  const { card, show, round, book } = ctx;
  const saved = loadChoice() ?? {};
  const choice = { placeId: saved.placeId ?? (saved.typed ? null : round.places[0].id), address: '', level: saved.level ?? 'small' };
  let typing = Boolean(saved.typed); // the address way is open (empty: the address is never kept)
  let found = null; // the typed address, once looked up
  const chosenIndex = round.places.findIndex((p) => p.id === choice.placeId);
  let allPlaces = chosenIndex >= FIRST_PLACES;

  card.replaceChildren();
  card.append(el('h2', null, t('Hvor bor du?', 'Where do you live?')));

  // where home is: a place you know, or your address
  const places = el('div', 'round-places');
  const placeButtons = round.places.map((p, i) => {
    const b = button('', '', () => { choice.placeId = p.id; choice.address = ''; input.value = ''; found = null; setTyping(false); mark(); });
    b.append(el('span', 'icon', ICON[p.kind] ?? '📍'), el('span', null, p.name.replace(/^Ved (.)/, (_, c) => c.toUpperCase())));
    b.hidden = i >= FIRST_PLACES && !allPlaces;
    places.appendChild(b);
    return [p.id, b];
  });
  const more = button('quiet', t('Flere steder…', 'More places…'), () => { allPlaces = true; for (const [, b] of placeButtons) b.hidden = false; more.hidden = true; });
  more.hidden = allPlaces || round.places.length <= FIRST_PLACES;
  card.append(places, more);

  const toggle = button('quiet', '', () => { setTyping(!typing); if (typing) input.focus(); });
  const field = el('div', 'round-address');
  const input = el('input');
  Object.assign(input, { type: 'text', placeholder: t('Fx Blågårdsgade 12', 'E.g. Blågårdsgade 12'), autocomplete: 'off', spellcheck: false, value: choice.address });
  const list = el('div', 'round-suggest');
  const status = el('div', 'round-status');
  field.append(input, list, status);
  card.append(toggle, field);
  const setTyping = (on) => {
    typing = on;
    field.hidden = !on;
    toggle.textContent = on ? t('← Vælg et sted', '← Pick a place') : t('…eller skriv din adresse', '…or type your address');
    if (!on) { choice.address = ''; found = null; } else choice.placeId = null;
    mark();
  };

  // how hard: three buttons, what each gives as icons
  card.append(el('h3', null, t('Hvor svært?', 'How hard?')));
  const levels = el('div', 'round-levels');
  const levelButtons = Object.values(round.levels).map((L) => {
    const b = button('', '', () => { choice.level = L.id; mark(); });
    b.title = `${L.minimap ? t('Kort i hjørnet', 'Map in the corner') : t('Intet kort', 'No map')}, ${L.peeks} ${t('kig', 'peeks')}, ${L.arrows} ${t('pile', 'arrows')}`;
    b.append(el('b', null, t(L.label, L.en)), el('small', null, `${L.minimap ? '🗺 ' : ''}👀 ${L.peeks}  ➜ ${L.arrows}`));
    levels.appendChild(b);
    return [L.id, b];
  });
  card.appendChild(levels);

  const row = el('div', 'round-row');
  const left = el('div');
  left.appendChild(button('quiet', t('Bare gå rundt', 'Just explore'), () => { show(false); onExplore(); }));
  if (loadChoice()) left.appendChild(button('quiet', t('Glem mit valg', 'Forget my choice'), () => { forgetChoice(); showSetup(ctx, { onStart, onExplore }); }));
  const go = button('go', 'Start ▸', start);
  row.append(left, go);
  card.appendChild(row);

  function mark() {
    for (const [id, b] of placeButtons) b.classList.toggle('chosen', !typing && id === choice.placeId);
    for (const [id, b] of levelButtons) b.classList.toggle('chosen', id === choice.level);
    go.disabled = typing ? !found : !choice.placeId;
  }

  let asked = 0;
  async function lookUp() {
    const text = input.value.trim();
    choice.address = text;
    const mine = ++asked;
    if (!text) { found = null; list.replaceChildren(); status.textContent = ''; mark(); return; }
    const [hits, best] = await Promise.all([book.suggest(text), book.find(text)]);
    if (mine !== asked) return; // typed on meanwhile
    const noNumber = !parse(text).number;
    found = best && !best.outside && !noNumber ? best : null;
    list.replaceChildren();
    for (const h of hits) {
      if (h.label === found?.label && hits.length === 1) break;
      list.appendChild(button(null, h.label, () => { input.value = h.label; lookUp(); input.focus(); }));
    }
    status.className = `round-status ${found ? 'ok' : noNumber && best && !best.outside ? '' : 'no'}`;
    status.textContent = found ? `🏠 ${found.label}`
      : best && !best.outside && noNumber ? t('Skriv dit husnummer', 'Add your house number')
        : best?.outside ? t('Den gade er uden for kortet endnu', 'That street is outside the map for now')
          : t('Kan ikke finde adressen', "Can't find that address");
    mark();
  }
  input.addEventListener('input', lookUp);
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !go.disabled) start(); }); // typing doesn't walk
  input.addEventListener('keyup', (e) => e.stopPropagation());

  async function start() {
    go.disabled = true;
    go.textContent = '…';
    let home;
    if (typing) {
      home = await round.homeAt(found ?? await book.find(choice.address));
      if (!home) {
        status.className = 'round-status no';
        status.textContent = t('Adressen ligger ved kanten af kortet: prøv en anden', 'That address is at the edge of the map: try another');
        go.textContent = 'Start ▸';
        go.disabled = false;
        return;
      }
      saveChoice({ typed: true, level: choice.level }); // the address way next time, never the address itself
    } else {
      home = round.places.find((p) => p.id === choice.placeId);
      saveChoice({ placeId: choice.placeId, level: choice.level });
    }
    onStart(home, choice.level);
  }

  setTyping(typing);
  if (typing && choice.address) lookUp();
  show(true);
}
