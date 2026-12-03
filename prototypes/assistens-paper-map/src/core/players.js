/**
 * Players: the one you steer (game.state.hero) and any others: a classmate's walker in a shared game, later.
 *
 * The world is the same for everyone who opens the same neighbourhood: every tile plans the same things from its key
 * (seeded), and the play places, the landmarks and the start come from the same data. So a shared game sends no world
 * at all, only each player's pose: game.snapshot() is that pose, plain JSON, and game.applyOther(id, snapshot) puts
 * someone else's in game.state.others for the styles and the minimap to draw. How snapshots travel (a WebSocket, a
 * WebRTC room, a teacher's server) is not the game's business: whatever carries them calls these two.
 *
 *   snapshotOf(state, character)   { x, z, y, heading, speed, mode, activity, character, name? }
 *   createOthers()                 { apply(id, snapshot, now), remove(id), list(now) } → [{ id, ...snapshot }]
 *
 * A player not heard from for STALE seconds is dropped (they closed the page, or the line went quiet).
 */
export const STALE = 8; // seconds

const round = (v, k = 100) => Math.round(v * k) / k;

/** The pose others need to draw you: plain, small, rounded to the centimetre (units are 5 m: 0.01 = 5 cm). */
export function snapshotOf(state, character = 'local', name = null) {
  const h = state.hero;
  return {
    x: round(h.x), z: round(h.z), y: round(h.y ?? 0), heading: round(h.heading, 1000), speed: round(h.speed),
    mode: h.mode ?? 'walk', activity: state.activity?.kind ?? null, character, ...(name ? { name } : {}),
  };
}

const NUM = ['x', 'z', 'y', 'heading', 'speed'];
/** A snapshot from outside, checked: numbers are numbers, strings are short; null if it isn't one. */
function clean(s) {
  if (!s || typeof s !== 'object' || NUM.some((k) => typeof s[k] !== 'number' || !Number.isFinite(s[k]))) return null;
  const str = (v, n = 40) => (typeof v === 'string' ? v.slice(0, n) : null);
  return { x: s.x, z: s.z, y: s.y, heading: s.heading, speed: s.speed, mode: str(s.mode) ?? 'walk', activity: str(s.activity), character: str(s.character) ?? 'local', name: str(s.name, 24) };
}

export function createOthers() {
  const seen = new Map(); // id -> { pose, at }
  return {
    /** Someone's latest pose (at time `now`, game seconds). Returns false if it wasn't a snapshot. */
    apply(id, snapshot, now) {
      const pose = clean(snapshot);
      if (!pose || typeof id !== 'string') return false;
      seen.set(id, { pose, at: now });
      return true;
    },
    remove(id) { seen.delete(id); },
    /** Everyone heard from lately: [{ id, ...pose }]. */
    list(now) {
      const out = [];
      for (const [id, { pose, at }] of seen) {
        if (now - at > STALE) seen.delete(id);
        else out.push({ id, ...pose });
      }
      return out;
    },
  };
}
