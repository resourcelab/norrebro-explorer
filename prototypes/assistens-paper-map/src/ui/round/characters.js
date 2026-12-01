/**
 * "Hvem vil du gå som? · Who do you want to be?": a row of the characters (src/data/characters.js). Choosing one
 * swaps the walker at once (style.setCharacter) and keeps the choice on this device.
 */
import { CHARACTERS, saveCharacter } from '../../data/characters.js';
import { el, button } from './dom.js';

/** @returns an element to put on a card */
export function characterPicker(game, style) {
  const box = el('div', 'round-characters');
  box.appendChild(el('h3', null, 'Hvem går du som? · Who are you?'));
  const row = el('div', 'row');
  const buttons = CHARACTERS.map((c) => {
    const b = button('', '', () => {
      game.character = c.id;
      saveCharacter(c.id);
      style?.setCharacter?.(c.id);
      mark();
    });
    b.title = `${c.da} · ${c.en}`;
    b.style.setProperty('--who', c.colour);
    const face = style?.portrait?.(c.id); // the style's own drawing of them, else an emoji
    if (face) face.className = 'face';
    b.append(face ?? el('span', 'face', c.emoji), el('span', 'name', c.da), el('small', null, c.en));
    row.appendChild(b);
    return [c.id, b];
  });
  const mark = () => { for (const [id, b] of buttons) b.classList.toggle('chosen', id === game.character); };
  mark();
  box.appendChild(row);
  return box;
}
