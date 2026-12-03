/**
 * Things to have a go on: the swings and the slides in the playgrounds. Walk up to one and the game offers it
 * (game.state.canPlay); press E, Space or the button and the walker swings, or climbs the ladder and slides down
 * (game.state.activity), then steps off. Walking away (any arrow key) stops a swing.
 *
 * The motion is the game's, not a style's: each activity is a path in the kit's own frame (KIT_ANCHORS: x along the
 * swing's beam or across the slide, y up, z out from it; turned by the thing's yaw), so every style shows the walker
 * in the same place and a multiplayer game can send it as a plain pose. A style draws its kit to these anchors
 * (styles/README.md). Pure functions: game.js keeps the state.
 *
 *   activityNear(things, x, z)              { kind, thing } for the kit within reach, or null
 *   startActivity(kind, thing, hero)        the running activity: { kind, thing, t, seconds, ... }
 *   activityPose(a)                         { x, z, y, heading, done } at a.t seconds in
 *   activityExit(a)                         where he stands when it ends: [x, z]
 */
export const ACTIVITIES = {
  swing: {
    equipment: ['swings', 'basketswing'], icon: '🛝', seconds: 8,
    name: ['Gynge', 'Swing'], verb: ['Gyng!', 'Have a swing!'],
  },
  slide: {
    equipment: ['slide'], icon: '🛝', seconds: 4.2,
    name: ['Rutsjebane', 'Slide'], verb: ['Rutsj ned!', 'Go down the slide!'],
  },
};

/**
 * Where the walker goes on each kit, in its own frame (units; papercraft's pieces/playground3d.js is drawn to these).
 *   swings: the seats (beam along x, swinging along z) and the chain's length; slide: ladder foot → deck → chute end
 *   → a step off, with the seconds each leg takes.
 */
export const KIT_ANCHORS = {
  swings: { seats: [[-0.36, 0.3, 0], [0.36, 0.3, 0]], chain: 0.68 },
  basketswing: { seats: [[0, 0.3, 0]], chain: 0.68 },
  slide: {
    path: [[0, 0, -1.1], [0, 0, -0.85], [0, 0.55, -0.47], [0, 0.55, -0.08], [0, 0, 1.0], [0, 0, 1.4]],
    legs: [0.6, 0.35, 1.3, 0.45, 0.8, 0.5], // to the ladder's foot, onto the first rung, climbing, across the deck, down the chute, stepping off
  },
};
const REACH = 1.7; // units from the kit's middle: close enough to be offered it
const SWING_PERIOD = 1.7; // seconds per swing there and back
const SWING_HIGH = 0.75; // radians: as high as he goes
const SIT = 0.32; // of the walker's height: how far his feet hang below the seat

const kindFor = (equipment) => Object.keys(ACTIVITIES).find((k) => ACTIVITIES[k].equipment.includes(equipment)) ?? null;

/** Kit-frame (lx, lz) → the world, for a thing at (x, z) turned by yaw (as a style turns it: about the up axis). */
function toWorld(t, lx, lz) {
  const c = Math.cos(t.yaw ?? 0);
  const s = Math.sin(t.yaw ?? 0);
  return [t.x + lx * c + lz * s, t.z - lx * s + lz * c];
}
/** The world → kit frame. */
function toKit(t, x, z) {
  const c = Math.cos(t.yaw ?? 0);
  const s = Math.sin(t.yaw ?? 0);
  const dx = x - t.x;
  const dz = z - t.z;
  return [dx * c - dz * s, dx * s + dz * c];
}
/** The heading (0 faces +z, π/2 faces +x) of a kit-frame direction. */
const headingOf = (t, dlx, dlz) => { const [ax, az] = toWorld({ ...t, x: 0, z: 0 }, dlx, dlz); return Math.atan2(ax, az); };

/** The kit within reach that something can be done on, the nearest: { kind, thing } or null. */
export function activityNear(things, x, z) {
  let best = null;
  let bestD = REACH;
  for (const t of things) {
    if (t.kind !== 'playground') continue;
    const kind = kindFor(t.equipment);
    if (!kind) continue;
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < bestD) { bestD = d; best = { kind, thing: t }; }
  }
  return best;
}

/**
 * Start an activity on a thing, from where the walker stands (hero: { x, z, heading }; heroHeight in units).
 * Returns the running activity; the game adds dt to its t each step.
 */
export function startActivity(kind, thing, hero, heroHeight) {
  const a = { kind, thing, t: 0, seconds: ACTIVITIES[kind].seconds, from: [hero.x, hero.z], heroHeight };
  if (kind === 'swing') {
    const { seats, chain } = KIT_ANCHORS[thing.equipment] ?? KIT_ANCHORS.swings;
    const [lx, lz] = toKit(thing, hero.x, hero.z);
    a.seat = seats.reduce((b, s) => (Math.abs(s[0] - lx) < Math.abs(b[0] - lx) ? s : b));
    a.chain = chain;
    a.facing = lz >= 0 ? 1 : -1; // he faces the way he came from
  } else {
    const { path, legs } = KIT_ANCHORS.slide;
    const [lx, lz] = toKit(thing, hero.x, hero.z);
    a.path = [[lx, 0, lz], ...path]; // from where he stands to the ladder's foot, then the slide's own path
    a.legs = legs;
    a.seconds = legs.reduce((s, l) => s + l, 0);
  }
  return a;
}

/** Where he is at a.t: { x, z, y, heading, done }. */
export function activityPose(a) {
  const t = a.thing;
  const done = a.t >= a.seconds;
  if (a.kind === 'swing') {
    // the swing builds up, holds, and dies down as he stops pumping
    const u = Math.min(a.t, a.seconds);
    const grow = Math.min(1, u / 2.2) * Math.min(1, (a.seconds - u) / 1.6);
    const th = SWING_HIGH * grow * Math.sin((2 * Math.PI * u) / SWING_PERIOD);
    const [sx, sy] = a.seat;
    const lz = a.chain * Math.sin(th);
    const y = Math.max(0, sy + a.chain * (1 - Math.cos(th)) - SIT * a.heroHeight);
    const [x, z] = toWorld(t, sx, lz);
    return { x, z, y, heading: headingOf(t, 0, a.facing), done };
  }
  // the slide: leg by leg along the path; down the chute he speeds up
  let u = Math.min(a.t, a.seconds);
  let i = 0;
  while (i < a.legs.length - 1 && u > a.legs[i]) { u -= a.legs[i]; i++; }
  const p = a.path[i];
  const q = a.path[i + 1] ?? p;
  let f = Math.min(1, u / a.legs[i]);
  if (i === 4) f *= f; // gravity
  const lx = p[0] + (q[0] - p[0]) * f;
  const ly = p[1] + (q[1] - p[1]) * f;
  const lz = p[2] + (q[2] - p[2]) * f;
  const [x, z] = toWorld(t, lx, lz);
  const dz = q[2] - p[2];
  const dx = q[0] - p[0];
  return { x, z, y: ly, heading: Math.hypot(dx, dz) > 1e-3 ? headingOf(t, dx, dz) : headingOf(t, 0, 1), done };
}

/** Where he stands when it is over: the end of the slide, or the spot he started from. [x, z] */
export function activityExit(a) {
  if (a.kind === 'slide') { const e = a.path[a.path.length - 1]; return toWorld(a.thing, e[0], e[2]); }
  return a.from;
}
