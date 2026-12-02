/**
 * The season picker on the first screen: four small paper chips (Forår, Sommer, Efterår, Vinter), the one the world is
 * drawn in pressed. Picking another keeps it on this device and reloads the world in it (src/season.js); the game is
 * the same in every season, only the look changes.
 */
import { el, button } from './dom.js';
import { SEASONS, SEASON_NAMES, SEASON, setSeason } from '../../season.js';
import { t } from '../lang.js';

export function seasonPicker() {
  const row = el('div', 'season-row');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', t('Årstid', 'Season'));
  for (const id of SEASONS) {
    const n = SEASON_NAMES[id];
    const chip = button(`season${id === SEASON ? ' on' : ''}`, '', () => setSeason(id));
    chip.setAttribute('role', 'radio');
    chip.setAttribute('aria-checked', String(id === SEASON));
    chip.title = id === SEASON ? t('Verden er tegnet i denne årstid', 'The world is drawn in this season') : t('Tegn verden i denne årstid', 'Draw the world in this season');
    chip.append(el('span', 'icon', n.icon), el('span', null, t(n.da, n.en)));
    row.appendChild(chip);
  }
  return row;
}
