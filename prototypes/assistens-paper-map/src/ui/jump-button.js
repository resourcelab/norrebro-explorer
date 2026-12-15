/**
 * The jump button: a round paper button beside the thumb pad (ui/touch-pad.js), "Hop!", for a finger (Space does the
 * same on a keyboard). Pressed, the walker jumps, or hops the bike (game.jump(); core/movement.js). Greyed while he
 * can't: on a swing or a slide, or on a cargo bike.
 */
import { MOVE_MODES } from '../config.js';
import { isCaptureMode, createOverlay, detacher, NOTHING_TO_DETACH } from './overlay.js';
import { t, onLang } from './lang.js';

export function attachJumpButton(game) {
  if (isCaptureMode()) return NOTHING_TO_DETACH;
  const button = createOverlay('jump-button');
  button.setAttribute('role', 'button');
  const label = () => {
    button.textContent = t('Hop!', 'Jump!');
    button.setAttribute('aria-label', t('Hop (mellemrum)', 'Jump (Space)'));
  };
  label();
  const offLang = onLang(label);
  button.classList.add('visible');
  // pointerdown, not click: a jump should go the moment the thumb lands, and never reach the scene
  button.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); game.jump(); });
  let can;
  const off = game.onFrame((state) => {
    const now = !state.activity && !!MOVE_MODES[state.hero.mode]?.jump;
    if (now === can) return;
    can = now;
    button.classList.toggle('off', !now);
  });
  return detacher([button], [off, offLang]);
}
