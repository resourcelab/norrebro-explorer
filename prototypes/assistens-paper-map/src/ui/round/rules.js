/**
 * How a walk home is played, said once, the same on the intro and the setup card: how you win, what the stars are for,
 * that you can't lose, and what Stop does. Danish first, English second.
 */
import { el } from './dom.js';

export const RULES = [
  ['🚶', 'Du starter et andet sted i Nørrebro og går hjem.', 'You start somewhere else in Nørrebro and walk home.'],
  ['🏠', 'Du har vundet, når du når hjem til 🏠.', 'You win when you reach home 🏠.'],
  ['★', 'Du får 3 stjerner. Hvert kig på kortet eller hver pil koster én (du får altid mindst én).', 'You get 3 stars. Each peek at the map or arrow costs one (you always keep at least one).'],
  ['🦓', 'Gå over ved fodgængerovergangen, så får du mærket Sikker fodgænger.', 'Cross at the zebra crossings to earn the Safe walker badge.'],
  ['⏱', 'Der er ingen tidsgrænse, og du kan ikke tabe.', "There's no time limit, and you can't lose."],
  ['■', 'Stop afslutter turen uden stjerner, så du kan gå rundt eller prøve igen.', 'Stop ends the walk without stars, so you can explore or try again.'],
];

/** The rules as a short list, for a card. */
export function rulesList() {
  const list = el('ul', 'round-rules');
  for (const [icon, da, en] of RULES) {
    const li = el('li');
    li.append(el('span', 'icon', icon), el('span', null, da), el('span', 'en', en));
    list.appendChild(li);
  }
  return list;
}
