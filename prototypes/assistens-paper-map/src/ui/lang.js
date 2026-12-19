/**
 * The game's language: Danish first (the default), English at the press of a button. Text is written either as two
 * arguments, t('Gade', 'Street'), or as one "dansk · English" string from the data (say('Bageri · bakery')): only a
 * string with exactly one " · " is treated as two languages. The choice is kept on this device; onLang(fn) is told when
 * it changes, so a screen can draw itself again. The page title and <html lang> follow it.
 *
 * Initial language, in order: ?lang=en|da (staging), a saved preference, the hostname (findvejhjem → da,
 * findyourwayhome → en), else Danish.
 */
const KEY = 'norrebro-explorer.lang';
const listeners = new Set();

/** Pick da or en from the query, the saved choice, then the hostname. Pure: tests pass the pieces in. */
export function resolveLang({ search = '', stored = null, hostname = '' } = {}) {
  const q = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('lang');
  if (q === 'en' || q === 'da') return q;
  if (stored === 'en' || stored === 'da') return stored;
  const host = String(hostname).toLowerCase();
  if (host.includes('findvejhjem')) return 'da';
  if (host.includes('findyourwayhome')) return 'en';
  return 'da';
}

function readStored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

let lang = resolveLang({
  search: typeof location !== 'undefined' ? location.search : '',
  stored: readStored(),
  hostname: typeof location !== 'undefined' ? location.hostname : '',
});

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
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang;
  document.title = `${t('Find vej hjem', 'Find Your Way Home')} · Nørrebro`;
}

applyPage();
