/**
 * The find-your-way-home screens (the round itself is core/round.js):
 *   intro.js   the first screen: Find vej hjem or explore, and how to play
 *   setup.js   where home is (a place you know first, or your address), how hard, the rules, Start
 *   hud.js     during the walk: home, stars to win, time, Peek, Arrow, Stop (asks first); the arrow; nudges
 *   finish.js  home (stars and why, the route), or stopped
 * The "Find vej hjem" button in the corner opens the setup card at any time. Nothing here runs in capture mode.
 * Text is Danish by default, English with the language button (ui/lang.js); a card on screen is drawn again when it changes.
 */
import { isCaptureMode, createOverlay, detacher, NOTHING_TO_DETACH } from '../overlay.js';
import { createAddressBook } from '../../core/address.js';
import { el } from './dom.js';
import { t, onLang } from '../lang.js';
import { showIntro } from './intro.js';
import { showSetup } from './setup.js';
import { attachHud } from './hud.js';
import { showHome, showStopped } from './finish.js';

/**
 * @param round  from core/round.js createRound(game)
 * @param loader the world's loader (its addresses())
 * @param opts   { intro: show the first screen (default true), style: the running style (to swap the walker) }
 * @returns detach(): its screens off the page, its hooks unsubscribed
 */
export function attachRound(game, round, loader, { intro = true, style = null } = {}) {
  if (isCaptureMode()) return NOTHING_TO_DETACH;
  const book = createAddressBook(loader, game.map.region);
  const backdrop = createOverlay('round-backdrop');
  const card = el('div', 'round-card');
  backdrop.appendChild(card);
  backdrop.addEventListener('pointerdown', (e) => { if (e.target === backdrop) close(); });
  const opener = createOverlay('round-open');
  const openerText = () => { opener.textContent = `🏠 ${t('Find vej hjem', 'Find your way home')}`; };
  openerText();
  opener.onclick = () => setup();

  let home = null; // the home of the last walk (a new walk goes to the same one)
  let level = 'small';
  const show = (on) => {
    backdrop.classList.toggle('visible', on);
    document.body.classList.toggle('round-card-open', on);
    if (!on) document.body.classList.remove('intro-open');
  };
  const close = () => { if (!round.current || round.current.status !== 'walking') show(false); };
  const explore = () => { round.stop(); show(false); };
  let redraw = null; // the card on screen, to draw again in the other language
  const offLang = onLang(() => { openerText(); if (backdrop.classList.contains('visible')) redraw?.(); });
  const setup = () => { redraw = setup; round.stop(); showSetup({ card, show, round, book, game, style }, { onStart: (h, l) => { home = h; level = l; walk(); }, onExplore: explore }); };
  const actions = { again: () => walk(), change: setup, explore };

  async function walk() {
    show(false);
    await round.start({ home, level });
  }

  const detachHud = attachHud(game, round, { onStopped: () => { redraw = () => showStopped(card, show, actions); redraw(); } });
  const offFinish = round.onFinish((r) => { redraw = () => showHome(card, show, game, r, actions); redraw(); });
  const off = game.onFrame((state) => opener.classList.toggle('visible', !state.round));
  if (intro) { redraw = () => showIntro(card, show, { onPlay: setup, onExplore: () => {}, game, style }); redraw(); }
  return detacher([backdrop, opener], [off, offFinish, offLang, detachHud, () => document.body.classList.remove('round-card-open', 'intro-open')]);
}
