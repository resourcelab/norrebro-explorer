/**
 * Who you walk as: the characters a player can choose (the first screen and the Find vej hjem card). Plain data for
 * every style: id, the name (Danish · English), an emoji for buttons, how tall (1 = a grown-up), and a colour a style
 * can mark them with. Each style draws them its own way (papercraft: styles/papercraft/pieces/walker.js LOOKS).
 */
export const CHARACTERS = [
  { id: 'local', da: 'Nørrebro-boen', en: 'The local', emoji: '🧑', size: 1, colour: '#2c3a5a' },
  { id: 'girl', da: 'Pige', en: 'Girl', emoji: '👧', size: 0.72, colour: '#e8b93a' },
  { id: 'boy', da: 'Dreng', en: 'Boy', emoji: '👦', size: 0.74, colour: '#c4523a' },
  { id: 'mum', da: 'Mor', en: 'Mum', emoji: '👩', size: 0.97, colour: '#b98a5a' },
  { id: 'dad', da: 'Far', en: 'Dad', emoji: '👨', size: 1.03, colour: '#4f6b4c' },
  { id: 'grandma', da: 'Bedstemor', en: 'Grandma', emoji: '👵', size: 0.92, colour: '#8a7a9a' },
  { id: 'granddad', da: 'Bedstefar', en: 'Granddad', emoji: '👴', size: 0.96, colour: '#7a5a3a' },
];

export const characterById = (id) => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];

const KEY = 'norrebro-explorer.character';
/** The chosen character, kept on this device only. */
export function savedCharacter() {
  try { return characterById(localStorage.getItem(KEY)); } catch { return CHARACTERS[0]; }
}
export function saveCharacter(id) {
  try { localStorage.setItem(KEY, id); } catch { /* private mode: not remembered */ }
}
