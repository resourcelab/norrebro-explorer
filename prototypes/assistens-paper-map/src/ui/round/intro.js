/**
 * The first screen, kept short: the name, who you walk as (characters.js), and the two ways to play: Find vej hjem
 * opens the setup card, Gå på opdagelse lets you explore. How to play is folded away (open the first time: saved.js),
 * the keys in one line. Place cards and hints wait until it is closed.
 */
import { el, button } from './dom.js';
import { rulesList } from './rules.js';
import { introSeen, markIntroSeen } from './saved.js';
import { characterPicker } from './characters.js';

/** @param card the round card to fill; show(on) shows it; onPlay / onExplore: what the two buttons do; game and style
 *  for choosing who to walk as */
export function showIntro(card, show, { onPlay, onExplore, game, style }) {
  card.replaceChildren();
  card.classList.add('intro');
  card.append(el('h2', null, 'Nørrebro'), el('p', 'en', 'Lær dit kvarter at kende · Get to know your neighbourhood'));
  card.appendChild(characterPicker(game, style));
  const choices = el('div', 'round-choices');
  const close = () => { markIntroSeen(); card.classList.remove('intro'); };
  const play = button('choice play', '', () => { close(); onPlay(); });
  play.append(el('b', null, '🏠 Find vej hjem'), el('small', null, 'Find your way home'));
  const explore = button('choice', '', () => { close(); document.body.classList.remove('intro-open'); show(false); onExplore(); });
  explore.append(el('b', null, '🚶 Gå på opdagelse'), el('small', null, 'Explore freely'));
  choices.append(play, explore);
  card.appendChild(choices);
  // how to play, folded away (open the first time); the keys in one line
  const how = el('details', 'round-how');
  how.open = !introSeen();
  how.append(el('summary', null, 'Sådan spiller du · How to play'), rulesList());
  card.append(how, el('p', 'keys', 'WASD / piletaster: gå · Shift: løb · Z: zoom'));
  document.body.classList.add('intro-open');
  show(true);
}
