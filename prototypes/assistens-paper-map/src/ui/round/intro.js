/**
 * The first screen, kept short: the name, who you walk as (characters.js), the season (seasons.js), and the two ways to play: Find vej hjem
 * opens the setup card, Gå på opdagelse lets you explore. How to play is folded away (open the first time: saved.js),
 * the controls in one line. Place cards and hints wait until it is closed. Drawn again when the language changes.
 */
import { el, button } from './dom.js';
import { rulesList } from './rules.js';
import { introSeen, markIntroSeen } from './saved.js';
import { characterPicker } from './characters.js';
import { seasonPicker } from './seasons.js';
import { t } from '../lang.js';

/** @param card the round card to fill; show(on) shows it; onPlay / onExplore: what the two buttons do; game and style
 *  for choosing who to walk as */
export function showIntro(card, show, { onPlay, onExplore, game, style }) {
  card.replaceChildren();
  card.classList.add('intro');
  card.append(el('h2', null, t('Find vej hjem', 'Find Your Way Home')), el('p', 'en', t('Lær Nørrebro at kende', 'Get to know Nørrebro')));
  card.appendChild(characterPicker(game, style));
  card.appendChild(seasonPicker());
  const choices = el('div', 'round-choices');
  const close = () => { markIntroSeen(); card.classList.remove('intro'); };
  const play = button('choice play', '', () => { close(); onPlay(); });
  play.append(el('b', null, `🏠 ${t('Find vej hjem', 'Find your way home')}`));
  const explore = button('choice', '', () => { close(); document.body.classList.remove('intro-open'); show(false); onExplore(); });
  explore.append(el('b', null, `🚶 ${t('Gå på opdagelse', 'Explore')}`));
  choices.append(play, explore);
  card.appendChild(choices);
  const how = el('details', 'round-how');
  how.open = !introSeen();
  how.append(el('summary', null, t('Sådan spiller du', 'How to play')), rulesList());
  const touch = matchMedia('(pointer: coarse)').matches;
  card.append(how, el('p', 'keys', touch
    ? t('Gå med knappen nederst i midten · træk for at se dig om', 'Walk with the pad at the bottom · drag to look around')
    : t('Gå med knappen nederst i midten eller piletaster / WASD · Shift: løb · Z: zoom', 'Walk with the pad at the bottom or arrows / WASD · Shift: run · Z: zoom')));
  document.body.classList.add('intro-open');
  show(true);
}
