/**
 * Sound on and off (only for a style that makes sound: style.setSound). Remembered on this device. Text is Danish
 * first, English second, like the rest of the game.
 */
import { createOverlay, isCaptureMode } from './overlay.js';

const SAVED = 'norrebro-explorer.sound';
const load = () => { try { return localStorage.getItem(SAVED) !== 'off'; } catch { return true; } };
const save = (on) => { try { localStorage.setItem(SAVED, on ? 'on' : 'off'); } catch { /* not remembered */ } };

export function attachSoundButton(style) {
  if (!style.setSound || isCaptureMode()) return;
  let on = load();
  const button = createOverlay('sound-button');
  button.setAttribute('role', 'button');
  const show = () => { button.textContent = on ? '🔊 Lyd · Sound' : '🔇 Lyd · Sound'; button.title = on ? 'Slå lyden fra · Sound off' : 'Slå lyden til · Sound on'; };
  style.setSound(on);
  show();
  button.addEventListener('pointerdown', (e) => e.stopPropagation()); // not a click on the scene
  button.addEventListener('click', (e) => { e.stopPropagation(); on = !on; save(on); style.setSound(on); show(); });
}
