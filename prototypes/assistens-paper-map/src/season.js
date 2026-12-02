/**
 * The season the world is drawn in: spring, summer, autumn or winter. Only the look changes (leaves, lawns, snow, what
 * falls from the sky, the light); the game is the same. Chosen once when the page loads, so a style can read it while
 * its modules load: ?season=<id>, else the one picked on this device (the main menu's season buttons, kept in
 * localStorage), else the season it is now in Copenhagen. Picking another reloads the page (setSeason).
 */
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

/** Names for the menu, Danish first. */
export const SEASON_NAMES = {
  spring: { da: 'Forår', en: 'Spring', icon: '🌸' },
  summer: { da: 'Sommer', en: 'Summer', icon: '☀️' },
  autumn: { da: 'Efterår', en: 'Autumn', icon: '🍂' },
  winter: { da: 'Vinter', en: 'Winter', icon: '❄️' },
};

const KEY = 'findvejhjem.season';

/** The season on a date: Danish meteorological seasons (March-May spring, June-August summer, ...). */
export function seasonOn(date = new Date()) {
  const m = date.getMonth();
  return m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
}

function choose() {
  if (typeof location === 'undefined') return 'autumn'; // Node (tests, tools): the look the art was first made in
  const asked = new URLSearchParams(location.search).get('season');
  if (SEASONS.includes(asked)) return asked;
  try {
    const kept = localStorage.getItem(KEY);
    if (SEASONS.includes(kept)) return kept;
  } catch { /* storage off: the real season */ }
  return seasonOn();
}

/** The season this page is drawn in. */
export const SEASON = choose();

/** Draw the world in another season: kept on this device, then the page reloads (without a ?season= that would win). */
export function setSeason(id) {
  if (!SEASONS.includes(id) || id === SEASON) return;
  try { localStorage.setItem(KEY, id); } catch { /* not kept: still shown this time */ }
  const url = new URL(location.href);
  url.searchParams.delete('season');
  if (url.href !== location.href) location.replace(url.href);
  else location.reload();
}
