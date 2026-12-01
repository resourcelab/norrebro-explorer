/**
 * "Hvem er du? · Who are you?": a row of the characters (src/data/characters.js) as the style's paper portraits.
 * Choosing one swaps the walker at once (style.setCharacter) and keeps the choice on this device.
 */
import { CHARACTERS, saveCharacter } from '../../data/characters.js';
import { el, button } from './dom.js';
import { t } from '../lang.js';

const portraits = new Map(); // drawn once: the style's print of each character

/** @returns an element to put on a card */
export function characterPicker(game, style) {
  const box = el('div', 'round-characters');
  box.appendChild(el('h3', null, t('Hvem er du?', 'Who are you?')));
  const row = el('div', 'row');
  const buttons = CHARACTERS.map((c) => {
    const b = button('', '', () => {
      game.character = c.id;
      saveCharacter(c.id);
      style?.setCharacter?.(c.id);
      mark();
    });
    b.title = t(c.da, c.en);
    if (!portraits.has(c.id)) portraits.set(c.id, style?.portrait?.(c.id) ?? null);
    const face = portraits.get(c.id)?.cloneNode?.(false);
    if (face) { face.className = 'face'; face.getContext('2d').drawImage(portraits.get(c.id), 0, 0); }
    b.append(face ?? el('span', 'face', c.emoji), el('span', 'name', t(c.da, c.en)));
    row.appendChild(b);
    return [c.id, b];
  });
  const mark = () => { for (const [id, b] of buttons) b.classList.toggle('chosen', id === game.character); };
  mark();
  box.appendChild(row);
  return box;
}
