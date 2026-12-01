/**
 * How a walk home is played, said once and short: how you win, what the stars are for, that you can't lose, and what
 * Stop does. In the chosen language (ui/lang.js).
 */
import { el } from './dom.js';
import { t } from '../lang.js';

export const RULES = [
  ['🏠', 'Gå hjem til 🏠. Så har du vundet.', 'Walk home to 🏠 to win.'],
  ['★', 'Du har 3 stjerner. Et kig på kortet eller en pil koster én.', 'You have 3 stars. A peek at the map or an arrow costs one.'],
  ['🦓', 'Gå over ved fodgængerovergangen: mærket Sikker fodgænger.', 'Cross at the zebra crossings: the Safe walker badge.'],
  ['⏱', 'Ingen tidsgrænse. Du kan ikke tabe.', "No time limit. You can't lose."],
  ['■', 'Stop afslutter turen uden stjerner.', 'Stop ends the walk without stars.'],
];

/** The rules as a short list, for a card. */
export function rulesList() {
  const list = el('ul', 'round-rules');
  for (const [icon, da, en] of RULES) {
    const li = el('li');
    li.append(el('span', 'icon', icon), el('span', null, t(da, en)));
    list.appendChild(li);
  }
  return list;
}
