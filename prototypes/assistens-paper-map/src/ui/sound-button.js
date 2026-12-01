/**
 * Sound on and off (only for a style that makes sound: style.setSound). Remembered on this device.
 */
import { createOverlay, isCaptureMode, detacher, NOTHING_TO_DETACH } from './overlay.js';
import { t, onLang } from './lang.js';

const SAVED = 'norrebro-explorer.sound';
const load = () => { try { return localStorage.getItem(SAVED) !== 'off'; } catch { return true; } };
const save = (on) => { try { localStorage.setItem(SAVED, on ? 'on' : 'off'); } catch { /* not remembered */ } };

export function attachSoundButton(style) {
  if (!style.setSound || isCaptureMode()) return NOTHING_TO_DETACH;
  let on = load();
  const button = createOverlay('sound-button');
  button.setAttribute('role', 'button');
  const show = () => { button.textContent = `${on ? '🔊' : '🔇'} ${t('Lyd', 'Sound')}`; button.title = on ? t('Slå lyden fra', 'Sound off') : t('Slå lyden til', 'Sound on'); };
  const offLang = onLang(show);
  style.setSound(on);
  show();
  button.addEventListener('pointerdown', (e) => e.stopPropagation()); // not a click on the scene
  button.addEventListener('click', (e) => { e.stopPropagation(); on = !on; save(on); style.setSound(on); show(); });
  return detacher([button], [offLang]);
}
