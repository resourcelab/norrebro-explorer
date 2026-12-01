/** The language switch, top right, over everything (also the menus): DA / EN. */
import { createOverlay, isCaptureMode } from './overlay.js';
import { getLang, setLang, onLang, applyPage } from './lang.js';

export function attachLangButton() {
  applyPage();
  if (isCaptureMode()) return;
  const button = createOverlay('lang-button visible');
  button.setAttribute('role', 'button');
  const show = () => {
    const other = getLang() === 'da' ? 'en' : 'da';
    button.textContent = other === 'en' ? 'English' : 'Dansk';
    button.title = other === 'en' ? 'Switch to English' : 'Skift til dansk';
    button.lang = other;
  };
  button.addEventListener('pointerdown', (e) => e.stopPropagation());
  button.addEventListener('click', (e) => { e.stopPropagation(); setLang(getLang() === 'da' ? 'en' : 'da'); });
  onLang(show);
  show();
}
