/**
 * The "have a go" button: by a swing or a slide (game.state.canPlay) it offers it, "🛝 Gyng! (E)"; click it, or press
 * E or Space, and the walker has a go (game.play(), core/activities.js). Hidden while he is on it.
 */
import { isCaptureMode, createOverlay, detacher, NOTHING_TO_DETACH } from './overlay.js';
import { t, onLang } from './lang.js';

export function attachHaveAGo(game) {
  if (isCaptureMode()) return NOTHING_TO_DETACH;
  const button = createOverlay('have-a-go');
  button.setAttribute('role', 'button');
  button.addEventListener('pointerdown', (e) => e.stopPropagation());
  button.addEventListener('click', (e) => { e.stopPropagation(); game.play(); });
  let shown;
  const keys = !globalThis.matchMedia?.('(pointer: coarse)').matches; // a phone or tablet has no E key to name
  const draw = () => {
    const c = game.state.canPlay;
    if (c) button.textContent = `${c.icon} ${t(...c.verb)}${keys ? ' (E)' : ''}`;
  };
  const offLang = onLang(draw);
  const off = game.onFrame((state) => {
    const key = state.canPlay?.kind ?? null;
    if (key === shown) return;
    shown = key;
    draw();
    button.classList.toggle('visible', !!key);
  });
  return detacher([button], [off, offLang]);
}
