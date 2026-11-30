/**
 * What the setup card is filled in with next time, kept on this device only (localStorage): the address or the place,
 * and the level; and whether the intro has been seen. Nothing is sent anywhere.
 */
const KEY = 'norrebro-explorer.home';
const SEEN = 'norrebro-explorer.intro-seen';

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)) ?? null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: not remembered */ } };

export const loadChoice = () => read(KEY);
export const saveChoice = (v) => write(KEY, v);
export const forgetChoice = () => { try { localStorage.removeItem(KEY); } catch { /* nothing kept */ } };
export const introSeen = () => Boolean(read(SEEN));
export const markIntroSeen = () => write(SEEN, true);
