/**
 * The setup card: "Hvor bor du? · Where do you live?". Picking a place you know comes first (a school, a church, a
 * park); typing your own address is the other way, a click away (suggestions as you type, from the map's own address
 * list: core/address.js). Then how hard, the rules, and Start. The choice is kept on this device only (saved.js).
 */
import { el, button } from './dom.js';
import { rulesList } from './rules.js';
import { loadChoice, saveChoice, forgetChoice } from './saved.js';
import { parse } from '../../core/address.js';
import { characterPicker } from './characters.js';

const ICON = { school: '🏫', church: '⛪', park: '🌳', bakery: '🥐', playground: '🛝' };

/**
 * @param ctx { card, show, round, book, game, style }
 * @param onStart (home, level) once a home is settled
 * @param onExplore the "just explore" button
 */
export function showSetup({ card, show, round, book, game, style }, { onStart, onExplore }) {
  const saved = loadChoice() ?? {};
  const choice = { placeId: saved.placeId ?? (saved.address ? null : round.places[0].id), address: saved.address ?? '', level: saved.level ?? 'small' };
  let typing = Boolean(choice.address); // the address way is open
  let found = null; // the typed address, once looked up

  card.replaceChildren();
  card.append(el('h2', null, 'Find vej hjem'), el('p', 'en', 'Find your way home'));

  // where home is: a place you know, or your address
  card.append(el('h3', null, 'Hvor bor du? Vælg et sted du kender · Where do you live? Pick a place you know'));
  const places = el('div', 'round-places');
  const placeButtons = round.places.map((p) => {
    const b = button('', '', () => { choice.placeId = p.id; choice.address = ''; input.value = ''; found = null; setTyping(false); mark(); });
    b.append(el('span', 'icon', ICON[p.kind] ?? '📍'), el('span', null, p.name));
    places.appendChild(b);
    return [p.id, b];
  });
  card.appendChild(places);

  const toggle = button('quiet', '', () => { setTyping(!typing); if (typing) input.focus(); });
  const field = el('div', 'round-address');
  const input = el('input');
  Object.assign(input, { type: 'text', placeholder: 'Din adresse, fx Blågårdsgade 12 · Your address', autocomplete: 'off', spellcheck: false, value: choice.address });
  const list = el('div', 'round-suggest');
  const status = el('div', 'round-status');
  field.append(input, list, status);
  card.append(toggle, field);
  const setTyping = (on) => {
    typing = on;
    field.hidden = !on;
    toggle.textContent = on ? '← Vælg hellere et sted · Pick a place instead' : '…eller skriv din egen adresse · …or type your own address';
    if (!on) { choice.address = ''; found = null; } else choice.placeId = null;
    mark();
  };

  card.appendChild(characterPicker(game, style));

  // how hard
  card.append(el('h3', null, 'Hvor svært? · How hard?'));
  const levels = el('div', 'round-levels');
  const levelButtons = Object.values(round.levels).map((L) => {
    const what = `${L.minimap ? 'kort i hjørnet · map in the corner' : 'intet kort · no map'}, ${L.peeks} kig · peeks, ${L.arrows} pile · arrows`;
    const b = button('', '', () => { choice.level = L.id; mark(); });
    b.append(el('b', null, `${L.label} · ${L.en}`), el('small', null, what));
    levels.appendChild(b);
    return [L.id, b];
  });
  card.appendChild(levels);

  const rules = el('details', 'round-how');
  rules.append(el('summary', null, 'Sådan spiller du · How to play'), rulesList());
  card.appendChild(rules);

  const row = el('div', 'round-row');
  const left = el('div');
  left.appendChild(button('quiet', 'Bare gå rundt · Just explore', () => { show(false); onExplore(); }));
  if (loadChoice()) left.appendChild(button('quiet', 'Glem mit valg · Forget my choice', () => { forgetChoice(); showSetup({ card, show, round, book, game, style }, { onStart, onExplore }); }));
  const go = button('go', 'Start ▸', start);
  row.append(left, go);
  card.append(row, el('p', 'small', 'Dit valg bliver kun gemt på denne enhed · Your choice stays on this device'));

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
      : best && !best.outside && noNumber ? 'Skriv dit husnummer · Add your house number'
        : best?.outside ? 'Den gade er uden for kortet endnu · That street is outside the map for now'
          : 'Kan ikke finde adressen · Can\'t find that address (try the street name)';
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
        status.textContent = 'Adressen ligger lige ved kanten af kortet · That address is just at the edge of the map: try another';
        go.textContent = 'Start ▸';
        go.disabled = false;
        return;
      }
      saveChoice({ address: found?.label ?? choice.address, level: choice.level });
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
