/**
 * The public-room protocol: what a player may send, and how names, room codes and poses are cleaned. The Worker
 * (worker/room.js) and the tests share this; the game client sends the same shapes (src/net/room.js).
 *
 * Privacy: a message may carry a pose (the same fields as game.snapshot()) and, for a shared round, two preset
 * landmark ids from data/home-places.js. A typed address, a home coordinate, or any other field is dropped.
 */
export const CAP = 20; // players in one room
export const NAME_MAX = 24;
export const POSE_MIN_MS = 80; // ~10 Hz: a pose sooner than this is dropped
export const NAME_MIN_MS = 1000; // renames at most once a second
export const ROUND_MIN_MS = 1000; // shared-round broadcasts at most once a second
export const STALE_MS = 20_000; // no pose or heartbeat: the player is gone
export const MSG_MAX = 512; // bytes
export const PUBLIC_PREFIX = 'norrebro-';

/** Landmark ids a shared round may name (data/home-places.js). Addresses are never on this list. */
export const HOME_IDS = new Set([
  'norrebro-park-skole', 'blaagaards-skole', 'stenurten', 'hellig-kors', 'simeons', 'brorsons', 'runddel',
  'folkets-park', 'hans-tavsens', 'lagkagehuset', 'meyers', 'andersen', 'legepladsen', 'blaagaards-plads',
  'sankt-hans-torv', 'dronning-louises-bro', 'blaagaards-bibliotek', 'korsgadehallen', 'wesselsgade', 'kirkegaarden',
]);

const CHARACTERS = new Set(['kid', 'local', 'girl', 'boy', 'mum', 'dad', 'grandma', 'granddad']);
const MODES = new Set(['walk', 'bike', 'christiania', 'longjohn', 'shortjohn', 'ebike']);
const ROOM_OK = /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;
const NUM = ['x', 'z', 'y', 'heading', 'speed'];

function stripControls(s) {
  let out = '';
  for (const ch of s) { const c = ch.charCodeAt(0); if (c >= 32 && c !== 127) out += ch; }
  return out;
}

/** Strip control characters and HTML, collapse space, cap at 24; empty becomes the fallback. */
export function cleanName(raw, fallback = 'Walker') {
  const s = stripControls(String(raw ?? ''))
    .replace(/<[^>]*>/g, '')
    .replace(/[<>&"'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX);
  return s || fallback;
}

/** A room code: lowercase letters, digits, hyphens; 1–32 chars. Invalid → null. */
export function cleanRoom(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  return ROOM_OK.test(s) ? s : null;
}

export const cleanCharacter = (id) => (CHARACTERS.has(id) ? id : 'local');

/** A pose from outside: finite numbers, short known strings; extra fields (an address, a home) are dropped. */
export function cleanPose(s) {
  if (!s || typeof s !== 'object') return null;
  if (NUM.some((k) => typeof s[k] !== 'number' || !Number.isFinite(s[k]))) return null;
  const str = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : null);
  const mode = str(s.mode);
  return {
    x: s.x, z: s.z, y: s.y, heading: s.heading, speed: s.speed,
    mode: MODES.has(mode) ? mode : 'walk',
    activity: str(s.activity),
    character: cleanCharacter(s.character),
  };
}

/** A shared round: only two preset landmark ids. Anything else (an address, coordinates) is refused. */
export function cleanRound(s) {
  if (!s || typeof s !== 'object') return null;
  if (s.address !== undefined && s.address !== null) return null;
  if (s.home !== undefined && s.home !== null) return null;
  if (s.x !== undefined && s.x !== null) return null;
  if (s.z !== undefined && s.z !== null) return null;
  if (!HOME_IDS.has(s.homeId) || !HOME_IDS.has(s.fromId) || s.homeId === s.fromId) return null;
  return { homeId: s.homeId, fromId: s.fromId };
}

/** Parse one WebSocket text frame. Returns { t, ... } or null. */
export function parseMessage(raw) {
  if (typeof raw !== 'string' || raw.length > MSG_MAX) return null;
  let msg;
  try { msg = JSON.parse(raw); } catch { return null; }
  if (!msg || typeof msg !== 'object' || typeof msg.t !== 'string') return null;
  if (msg.t === 'join') return { t: 'join', name: cleanName(msg.name), character: cleanCharacter(msg.character) };
  if (msg.t === 'pose') {
    const pose = cleanPose(msg);
    return pose ? { t: 'pose', ...pose } : null;
  }
  if (msg.t === 'name') return { t: 'name', name: cleanName(msg.name) };
  if (msg.t === 'round') {
    const round = cleanRound(msg);
    return round ? { t: 'round', ...round } : null;
  }
  if (msg.t === 'ping') return { t: 'ping' };
  return null;
}

/** True if this pose should be accepted, given the last accepted time (ms). */
export const poseAllowed = (now, lastPoseAt) => !lastPoseAt || now - lastPoseAt >= POSE_MIN_MS;
export const nameAllowed = (now, lastNameAt) => !lastNameAt || now - lastNameAt >= NAME_MIN_MS;
export const roundAllowed = (now, lastRoundAt) => !lastRoundAt || now - lastRoundAt >= ROUND_MIN_MS;

/** The next public room to try: norrebro-1, norrebro-2, … */
export const publicRoom = (n) => `${PUBLIC_PREFIX}${n}`;
