/**
 * Who you walk as: the characters a player can choose (the first screen and the Find vej hjem card). Plain data for
 * every style: id, the name (Danish · English), an emoji for buttons, how tall (1 = a grown-up), and a colour a style
 * can mark them with. Each style draws them its own way (papercraft: styles/papercraft/pieces/walker.js LOOKS; the kid is a
 * real 3D model on a child's body, pieces/person3d.js).
 */
export const CHARACTERS = [
  { id: 'kid', da: 'Skolebarnet', en: 'The school kid', emoji: '🎒', size: 0.74, colour: '#2f7f86' },
  { id: 'local', da: 'Nørrebro-boen', en: 'The local', emoji: '🧑', size: 1, colour: '#2c3a5a' },
  { id: 'girl', da: 'Pige', en: 'Girl', emoji: '👧', size: 0.72, colour: '#e8b93a' },
  { id: 'boy', da: 'Dreng', en: 'Boy', emoji: '👦', size: 0.74, colour: '#c4523a' },
  { id: 'mum', da: 'Mor', en: 'Mum', emoji: '👩', size: 0.97, colour: '#b98a5a' },
  { id: 'dad', da: 'Far', en: 'Dad', emoji: '👨', size: 1.03, colour: '#4f6b4c' },
  { id: 'grandma', da: 'Bedstemor', en: 'Grandma', emoji: '👵', size: 0.92, colour: '#8a7a9a' },
  { id: 'granddad', da: 'Bedstefar', en: 'Granddad', emoji: '👴', size: 0.96, colour: '#7a5a3a' },
];

/** Who you walk as until you choose: the local (the kid is first in the row, to be seen, not the default). */
export const DEFAULT_CHARACTER = 'local';
export const characterById = (id) => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS.find((c) => c.id === DEFAULT_CHARACTER);

const KEY = 'norrebro-explorer.character';
/** The chosen character, kept on this device only. */
export function savedCharacter() {
  try { return characterById(localStorage.getItem(KEY)); } catch { return characterById(DEFAULT_CHARACTER); }
}
export function saveCharacter(id) {
  try { localStorage.setItem(KEY, id); } catch { /* private mode: not remembered */ }
}
