/**
 * Game settings shared by every style: map scale, toy scale, walking, zoom levels, near/far radius, the neighbourhood's
 * play area and start (areaOf).
 * Style-specific settings (colours, camera, lens) live in each style's own settings file.
 */

import { NEIGHBOURHOODS, DEFAULT_NEIGHBOURHOOD } from './data/neighbourhoods.js';

/** Which style draws the game unless ?style=<name> says otherwise (see src/styles/index.js). */
export const DEFAULT_STYLE = 'papercraft';

/** World units per metre: 1 unit = 5 m (the whole cemetery is ~120 x 120 units). */
export const SCALE = 0.2;

/*
 * Toy scale: how big things are drawn, so a child can read the map, find the way, and walk into the bakery.
 *   - the ground plan is TRUE: every street, block and path where it really is, at 1 unit = 5 m, so what you learn here
 *     works outside
 *   - what is BUILT is true height: 3 m storeys over a 5 m shop floor (a tall Nørrebro one), sheds, walls, trees as
 *     tall as real ones.
 *     Streets are drawn a little WIDER than life so they read as the way through
 *   - landmarks are a bit TALLER than life, so you can see them from far and steer by them
 *   - PEOPLE and what people use (benches, bike racks, signs, play kit, graves) are 2 × life: big enough to see from
 *     the street zoom, small enough that the walker (3.5 m) stands under the shop signs, between the doors
 *
 * TOY.person is that one factor. Each style sizes its pieces from these numbers (`heights`, in metres as DRAWN), so
 * every style keeps the same proportions; a style may tune its own art to hit them (papercraft: the scale table in
 * styles/papercraft/settings.js, measured with window.__style.heights()).
 */
const PERSON = 2;
export const TOY = {
  person: PERSON, // people and what they use: drawn size / life size
  storey: 0.6, // units per storey (3 m)
  groundFloor: 1.0, // units for the shop floor (5 m): the walker (3.5 m) stands under the shop sign
  streetWiden: 1.4, // drawn street width / mapped width
  landmark: 1.3, // landmark height / true height
  car: 1.1, // parked cars: a little over life beside the toy-scale walker, still fitting the real spaces (core/plan/parking.js)
  /** Drawn heights in metres: built things at true height, people-sized things at PERSON × life. */
  heights: {
    walker: 1.75 * PERSON, // 3.5 m
    cyclist: 1.9 * PERSON,
    bench: 0.9 * PERSON,
    bikeRack: 0.9 * PERSON,
    tap: 1.0 * PERSON,
    sign: 2.6 * PERSON, // a corner sign: the name plate just above the walker's head
    fingerpost: 2.8 * PERSON,
    grave: 1.1 * PERSON,
    notableGrave: 1.6 * PERSON, // a little taller, so you spot them
    playground: 2.4 * PERSON, // swings and climbing dome (the rest of the kit in proportion to them)
    goal: 2.0 * PERSON, // a football goal
    hoop: 3.2 * PERSON, // a basketball hoop
    table: 0.76 * PERSON, // a table-tennis table
    ramp: 1.5 * PERSON, // a skate ramp
    trafficLight: 2.4 * PERSON, // a pedestrian light: its green man at the walker's eye
    busStop: 2.4 * PERSON,
    crossingSign: 2.2 * PERSON,
    bin: 1.0 * PERSON,
    picnic: 0.8 * PERSON,
    neonSign: 6, // the Red Square's neon signs, high on their poles: built, true height
    flagpole: 10, // a school's flagpole: built, so true height
    fence: 1.2, // fences, hedges and walls round playgrounds and yards: built, true height
    yardHedge: 1.6,
    yardWall: 2,
    critter: 0.45 * PERSON * 1.6, // birds and squirrels a bit bigger again, or they vanish
    lamp: 5.5, // a street lamp: built, so true height
    tree: 18, // a grown linden (each tree varies round this)
    shed: 4,
    chapel: 14,
    wall: 3.5, // the cemetery wall (real ~3 m)
    hedge: 2,
  },
};

/**
 * Walking: 1.25 units/s (6 m/s, a brisk toy pace), so a 300 m chunk takes about 50 s to cross; hold Shift to run 2.2x
 * faster. A bike (MOVE_MODES) is the quick way across: about twice a walk, a Christiania a little less.
 * accel: how quickly he gets up to speed (units/s²); turn: how quickly he turns to face the way he walks (1/s);
 * radius: how close he comes to a tree or a bench (units).
 */
// jump: Space (core/movement.js): how high his feet leave the ground (units) and how long he is in the air (s)
export const WALK = { speed: 1.25, runFactor: 2.2, accel: 30, turn: 13, radius: 0.15, heroHeight: TOY.heights.walker * SCALE, jump: { height: 0.22, time: 0.5 } };

/**
 * The ways of getting about (game.state.hero.mode): the numbers the mover goes by (core/movement.js). On foot: speed,
 * runFactor, accel, turn, radius. On a bike (rides: true), the bike's: top speed and Shift's boost, how fast it gets up
 * to speed (accel) and stops (brake, units/s²), how far the bars turn (maxSteer, radians) and how quickly (steerRate,
 * radians/s), its wheelbase (turnBase, units: longer turns wider), how quickly he walks it round when slow (slowTurn,
 * radians/s), his radius with it, and whether it leans into a turn. A Christiania is slower, steadier, turns wider and
 * never leans. Bikes are parked about the pavements (core/rides.js); E gets on and off. A bike with `jump` hops on Space
 * (a bunny hop; the cargo bikes don't). The long john and short john are cargo bikes with the box low between rider and
 * front wheel: a long john steadier and wider in its turns, a short john nimbler; the e-bike is the fast one.
 */
export const MOVE_MODES = {
  walk: WALK,
  bike: { speed: 2.75, runFactor: 1.3, accel: 2.6, brake: 5, maxSteer: 0.62, steerRate: 2.6, turnBase: 0.9, slowTurn: 2.6, radius: 0.17, rides: true, leans: true, jump: { height: 0.16, time: 0.45 } },
  longjohn: { speed: 2.3, runFactor: 1.2, accel: 1.9, brake: 4.4, maxSteer: 0.55, steerRate: 1.9, turnBase: 1.3, slowTurn: 2, radius: 0.2, rides: true, leans: true },
  shortjohn: { speed: 2.5, runFactor: 1.25, accel: 2.2, brake: 4.8, maxSteer: 0.6, steerRate: 2.2, turnBase: 1.1, slowTurn: 2.3, radius: 0.19, rides: true, leans: true },
  ebike: { speed: 4, runFactor: 1.25, accel: 3.6, brake: 6, maxSteer: 0.55, steerRate: 2.6, turnBase: 0.95, slowTurn: 2.6, radius: 0.17, rides: true, leans: true },
  christiania: { speed: 2, runFactor: 1.2, accel: 1.6, brake: 4, maxSteer: 0.7, steerRate: 1.6, turnBase: 1.25, slowTurn: 1.8, radius: 0.22, rides: true, leans: false },
};

/**
 * Four zooms (Z, the button or a click on the minimap steps through them, in this order, round from the map back to
 * the closest): close, right by the walker, the trees and benches round him at their size; the street, close enough to
 * read the shop signs; the neighbourhood, a few blocks round you; and a map view. `across` is about how much of the
 * world (units) the screen shows across; each style turns that into its own camera. The game starts in the street.
 */
export const ZOOMS = {
  close: { across: 7, label: 'Tæt på · Close' }, // ~35 m: the walker and what is right round him
  street: { across: 14, label: 'Gade · Street' }, // ~70 m: one side of a block, the shop signs readable
  neighbourhood: { across: 37, label: 'Kvarter · Blocks' }, // ~185 m
  map: { across: 95, label: 'Kort · Map' }, // ~475 m
};
export const ZOOM_ORDER = Object.keys(ZOOMS);
export const START_ZOOM = 'street';

/**
 * Near and far: things within `radius` units (60 = 300 m) of the walker are near, further ones far (a thing that is
 * near stays near until it is radius + hysteresis away). Each style decides what near and far look like.
 */
export const NEARBY = { radius: 60, hysteresis: 6, checkEvery: 0.3 };

/*
 * Places are in the world frame (src/core/geo.js): metres from the imported area's north-west corner, x east, z south.
 * The game works in units (metres × SCALE); the unit versions below are what the code uses.
 */

/**
 * The neighbourhood played in (src/data/neighbourhoods.js): its play area (where the walker may go, and the tiles a
 * style may print up front) and its start, in units. The game is handed one (createGame({ area })); ?area=<id> picks
 * it in the browser.
 *   region   { x0, z0, x1, z1, without }   the play area: a rectangle, less the rectangles in without ([] if none)
 *   start    [x, z]               where the walker starts
 *   home     { at, label }        the house on the minimap when no round is on: the start
 */
export function areaOf(id = DEFAULT_NEIGHBOURHOOD) {
  const n = NEIGHBOURHOODS[id] ?? NEIGHBOURHOODS[DEFAULT_NEIGHBOURHOOD];
  const a = n.playArea;
  const start = [n.start[0] * SCALE, n.start[1] * SCALE];
  return {
    id: n.id, name: n.name, en: n.en,
    region: { x0: a.x0 * SCALE, z0: a.z0 * SCALE, x1: a.x1 * SCALE, z1: a.z1 * SCALE, without: (a.without ?? []).map((w) => ({ x0: w.x0 * SCALE, z0: w.z0 * SCALE, x1: w.x1 * SCALE, z1: w.z1 * SCALE })) },
    start,
    home: { at: start, label: 'Start' },
  };
}

/** Whether (x, z) (units) is in a play area (areaOf's region): in its rectangle, at least `margin` in, and in none of
 *  the rectangles it is without. */
export function inPlayArea(region, x, z, margin = 0) {
  return x > region.x0 + margin && x < region.x1 - margin && z > region.z0 + margin && z < region.z1 - margin
    && !(region.without ?? []).some((w) => x > w.x0 - margin && x < w.x1 + margin && z > w.z0 - margin && z < w.z1 + margin);
}

/** The default neighbourhood's play area and start (tools and tests; the game itself reads game.map.region and
 *  game.settings.start, so it plays in whichever neighbourhood it was given). */
const DEFAULT_AREA = areaOf();
export const PLAY_AREA = NEIGHBOURHOODS[DEFAULT_NEIGHBOURHOOD].playArea;
export const REGION = DEFAULT_AREA.region;
export const START = DEFAULT_AREA.start;

/**
 * Tiles load round the walker as he walks (core/world/store.js): every tile within `load` units of him is loaded, and
 * a tile is dropped once it is more than `keep` units away (unless a style has pinned it). `load` must reach beyond
 * NEARBY.radius, so anything near is always on a loaded tile.
 */
export const TILES = { load: 80, keep: 104, checkEvery: 0.5 };
