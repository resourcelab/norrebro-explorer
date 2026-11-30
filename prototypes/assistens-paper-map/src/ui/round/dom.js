/** Small DOM and formatting helpers for the find-your-way-home screens. */
import { SCALE } from '../../config.js';

/** An element with a class and text. */
export const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
/** A button that runs `onClick`. */
export const button = (cls, text, onClick) => { const b = el('button', cls, text); b.onclick = onClick; return b; };
/** Seconds as m:ss. */
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** Units as metres, to the nearest 10. */
export const metres = (u) => `${Math.round(u / SCALE / 10) * 10} m`;
/** Stars as ★★☆. */
export const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
