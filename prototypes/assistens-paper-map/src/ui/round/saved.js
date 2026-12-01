/**
 * What the setup card is filled in with next time, kept on this device only (localStorage): the place you know (or that
 * you typed an address, never the address itself), and the level; and whether the intro has been seen. Nothing is sent
 * anywhere.
 */
const KEY = 'norrebro-explorer.home';
const SEEN = 'norrebro-explorer.intro-seen';

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: not remembered */ } };

/** The kept choice; one kept by an older version with a typed address in it is rewritten without the address. */
export function loadChoice() {
  const v = read(KEY);
  if (v && typeof v === 'object' && 'address' in v) {
    const { address, ...rest } = v;
    const clean = { ...rest, ...(address ? { typed: true } : {}) };
    write(KEY, clean);
    return clean;
  }
  return v;
}
export const saveChoice = (v) => write(KEY, v);
export const forgetChoice = () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } };
export const introSeen = () => Boolean(read(SEEN));
export const markIntroSeen = () => write(SEEN, true);
