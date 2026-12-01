/**
 * The first screen: what the game is and the two ways to play it, before the walk around the cemetery starts. Find
 * vej hjem opens the setup card; Gå på opdagelse lets you explore freely. A first-time player sees the rules and the
 * keys; after that the intro is shorter (saved.js). Who you walk as is chosen here too (characters.js). The place cards and hints wait until it is closed.
 */
import { el, button } from './dom.js';
import { rulesList } from './rules.js';
import { introSeen, markIntroSeen } from './saved.js';
import { characterPicker } from './characters.js';

/** @param card the round card to fill; show(on) shows it; onPlay / onExplore: what the two buttons do; game and style
 *  for choosing who to walk as */
export function showIntro(card, show, { onPlay, onExplore, game, style }) {
  const first = !introSeen();
  card.replaceChildren();
  card.append(el('h2', null, 'Velkommen til Nørrebro'), el('p', 'en', 'Welcome to Nørrebro'));
  card.append(el('p', 'lead', 'Lær dit kvarter at kende: gå rundt i de rigtige gader, eller find vej hjem.'),
    el('p', 'en', 'Get to know your neighbourhood: walk its real streets, or find your way home.'));
  card.appendChild(characterPicker(game, style));
  const choices = el('div', 'round-choices');
  const play = button('choice play', '', () => { markIntroSeen(); onPlay(); });
  play.append(el('span', 'icon', '🏠'), el('b', null, 'Find vej hjem'), el('small', null, 'Find your way home: start somewhere else and walk home'));
  const explore = button('choice', '', () => { markIntroSeen(); document.body.classList.remove('intro-open'); show(false); onExplore(); });
  explore.append(el('span', 'icon', '🚶'), el('b', null, 'Gå på opdagelse'), el('small', null, 'Explore: walk anywhere, meet the graves, shops and parks'));
  choices.append(play, explore);
  card.appendChild(choices);
  if (first) {
    card.append(el('h3', null, 'Sådan spiller du Find vej hjem · How to play'), rulesList());
  }
  card.append(el('p', 'keys', '⌨ Piletaster eller WASD for at gå · Shift for at løbe · Z for at zoome · Arrow keys or WASD to walk, Shift to run, Z to zoom'));
  document.body.classList.add('intro-open');
  show(true);
}
