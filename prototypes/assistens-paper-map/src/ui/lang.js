/**
 * The game's language: Danish first (the default), English at the press of a button. Text is written either as two
 * arguments, t('Gade', 'Street'), or as one "dansk · English" string from the data (say('Bageri · bakery')): only a
 * string with exactly one " · " is treated as two languages. The choice is kept on this device; onLang(fn) is told when
 * it changes, so a screen can draw itself again. The page title and <html lang> follow it.
 */
const KEY = 'norrebro-explorer.lang';
const listeners = new Set();
let lang = (() => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'da'; } catch { return 'da'; } })();

export const getLang = () => lang;
export const t = (da, en) => (lang === 'en' ? en ?? da : da);
export function say(text) {
  if (typeof text !== 'string') return text;
  const parts = text.split(' · ');
  return parts.length === 2 ? t(parts[0], parts[1].charAt(0).toUpperCase() + parts[1].slice(1)) : text;
}
export function onLang(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'da';
  try { localStorage.setItem(KEY, lang); } catch { /* not remembered */ }
  applyPage();
  for (const fn of listeners) fn(lang);
}
/** The page's own language and title: the product is Find vej hjem · Find Your Way Home. */
export function applyPage() {
  document.documentElement.lang = lang;
  document.title = `${t('Find vej hjem', 'Find Your Way Home')} · Nørrebro`;
}
