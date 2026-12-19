/**
 * The game: everything that happens, with no graphics. It opens the world, loads the tiles round the walker as he
 * walks (and drops the far ones), plans each tile into things, moves the walker (input, walking, collision), keeps the
 * cyclists riding, decides what is near, and knows where you are. A style (src/styles/) is handed the game, draws it,
 * and runs the frame loop; the overlays (src/ui/) read game.state and game.map.
 *
 *   const game = await createGame({ loader });        // loader: where the packed world comes from (main.js)
 *   await game.attach(createSomeStyle(game));          // loads the first tiles, builds the style, starts the loop
 *
 * game.state, updated every step:
 *   hero    { x, z, y, heading, speed, maxSpeed, mode }  heading: radians, 0 faces south (+z), π/2 faces east;
 *                                              y: his feet off the ground (on a swing); mode: walk (MOVE_MODES)
 *   riders  [{ id, x, z, dx, dz }]             the cyclists
 *   zoom    'close' | 'street' | 'neighbourhood' | 'map' (config.js ZOOMS)
 *   view    { yaw }                            the style's camera turn (degrees), for the compass
 *   place   { name, about, kind } | null        where you are (a notable grave, a landmark)
 *   playPlace  the play place you are at (game.map.play), or null: a playground, a ball court, a library...
 *   canPlay  { kind, name, verb, icon } when he stands by a swing or a slide he can have a go on, or a bike he can
 *           get on (kind 'bike' | 'christiania'), or rides one ('get-off'): game.play() does it
 *   riding   { bike } while he rides a bike ('bike' | 'christiania'; hero.mode is the same), else null (core/rides.js)
 *   activity { kind, name } while he is on one (core/activities.js), else null
 *   street  string | null                      the street you are on
 *   time    seconds since the start
 *   round   the find-your-way-home round, or null (core/round.js)
 *   others  other players' walkers, [{ id, x, z, y, heading, speed, mode, activity, character, name }]: empty until a
 *           shared game feeds them in (game.applyOther; core/players.js)
 *
 * game.things is every thing present now (it changes as tiles load and unload); game.map is the map for drawing
 * (see the end of this file); game.query answers a game mode's questions about the world (blocked, on a road, near a
 * crossing...). Hooks (onFrame, onZoom, map.onTiles) return a function that unsubscribes.
 */
import { WALK, MOVE_MODES, NEARBY, ZOOMS, ZOOM_ORDER, START_ZOOM, TILES, areaOf, inPlayArea } from '../config.js';
import { ACTIVITIES, activityNear, startActivity, activityPose, activityExit } from './activities.js';
import { openWorld } from './world/store.js';
import { createSpatialIndex } from './world/index.js';
import { boundsOf } from './map/math.js';
import { createLandmarks, LANDMARK_BUILDINGS } from './map/landmarks.js';
import { createWalkRules } from './map/walk.js';
import { SITES, insideSite } from './sites/index.js';
import { keepWayClear } from './plan/walkway.js';
import { createKeepOut } from './plan/keep-out.js';
import { createWayfinding } from './plan/wayfinding.js';
import { describeTile, describeSite, describeLandmarks, describePlayPins } from './world.js';
import { createPlayPlaces } from './map/play-places.js';
import { onRoad, onCarriageway, onStreetSpace, roadAt, trackBeside } from './plan/street.js';
import { rng } from './random.js';
import { createColliders } from './colliders.js';
import { createMover } from './movement.js';
import { createNearby } from './nearby.js';
import { createTraffic } from './traffic.js';
import { createPlaces } from './places.js';
import { createKeyboard } from './input.js';
import { snapshotOf, createOthers } from './players.js';
import { RIDES, GET_OFF, bikeNear } from './rides.js';

const PLACES_EVERY = 0.2; // seconds between "where am I?" lookups
// a crossing mapped at both kerbs, each end in its own tile, gets a light from each: the second within this is left out
const LIGHT_TWIN = 1.2;

/** Add fn to a hook list; returns the unsubscribe. Hooks are called from a copy, so one may unsubscribe while called. */
function subscribe(list, fn) {
  list.push(fn);
  return () => { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); };
}

/**
 * @param loader { manifest(), overview(), tile(key) }: async, each returns parsed JSON (see core/world/store.js)
 * @param input an input source with read() and clear(); default: the keyboard
 * @param area the neighbourhood (config.js areaOf: { region, start, home }); default: the default neighbourhood
 */
export async function createGame({ loader, input = null, area = areaOf() } = {}) {
  const { region: REGION, start: START } = area;
  const inRegion = (x, z) => inPlayArea(REGION, x, z);
  const store = await openWorld(loader, { landmarkIds: LANDMARK_BUILDINGS, insideSite });
  const { overview } = store;

  // the overview's own index: for plans that span the map (fingerposts) and for landmarks
  const overviewIndex = createSpatialIndex();
  for (const s of overview.streets) overviewIndex.add(s);
  for (const a of overview.areas) if (a.kind === 'water') overviewIndex.add(a);
  // (play places look up their street, and keep their markers off roofs and water: core/map/play-places.js)
  for (const pts of overview.buildings) { const b = boundsOf(pts); overviewIndex.add({ type: 'building', pts, box: [b.x0, b.z0, b.x1, b.z1] }); }

  const landmarks = createLandmarks(overview, overviewIndex);
  const wayfinding = createWayfinding({ overview, overviewIndex, inRegion });

  // sites are planned once (seeded); their things wait for their tiles
  const keep = createKeepOut();
  keep.add(START[0], START[1], 2.6); // nothing may crowd the walker's start
  const sitePlans = {};
  const waiting = new Map(); // tile key -> site things on it
  for (const site of SITES) {
    const { plan, things } = describeSite(site, keep, store.keyAt);
    sitePlans[site.id] = plan;
    for (const t of things) { if (!waiting.has(t.tile)) waiting.set(t.tile, []); waiting.get(t.tile).push(t); }
  }
  const always = describeLandmarks(landmarks, wayfinding.planFingerposts(landmarks.far, START));
  const play = createPlayPlaces(overview, overviewIndex, inRegion);
  const playPins = describePlayPins(play.list); // added with the landmarks, but near and far like any thing
  const notable = Object.values(sitePlans).flatMap((p) => p.notable ?? []);

  const mapBlocks = createWalkRules(store, inRegion);
  const colliders = createColliders(mapBlocks, WALK.radius, Math.max(...Object.values(MOVE_MODES).map((m) => m.radius)));
  const mover = createMover(WALK, START);
  const nearby = createNearby(NEARBY);
  const traffic = createTraffic(wayfinding.planCycleRoutes(), rng(5));
  const places = createPlaces(notable, landmarks.named, store.index);
  const state = { hero: mover.state, riders: traffic.riders, zoom: START_ZOOM, view: { yaw: 0 }, place: null, playPlace: null, canPlay: null, activity: null, riding: null, street: null, time: 0, round: null, route: null, others: [] };
  const taken = new Set(); // parked bikes he rode away on: not put back when their tile loads again
  let leftBikes = 0; // bikes he got off and left, numbered
  const others = createOthers();
  let doing = null; // the running activity (core/activities.js): state.activity is what overlays and styles see
  const frameHooks = [];
  const zoomHooks = [];
  const tileHooks = [];
  const live = new Map(); // id -> thing: everything present now
  const pinned = new Set(); // tile keys a style asked to keep
  let thingsList = null;
  let style = null;
  let sincePlaces = Infinity;
  let sinceTiles = Infinity;
  let loading = null;

  function addThings(list) {
    for (const t of list) live.set(t.id, t);
    colliders.add(list);
    nearby.add(list);
    places.add(list);
    thingsList = null;
  }
  function removeThings(list) {
    for (const t of list) live.delete(t.id);
    colliders.remove(list);
    nearby.remove(list);
    places.remove(list);
    thingsList = null;
  }

  /**
   * Who gives way when a tile arrives. A site's plan doesn't know the streets, so its loose things (trees, graves,
   * benches) give way to the roads and buildings the tile has; and every solid thing gives way to the fingerposts and
   * other things that are always there.
   */
  const SITE_FIXED = new Set(['wall', 'chapel', 'shed']);
  /** Within 6 units of a tile's edge (inside or out: a tile's thing can stand a little past it, a kerbside rack or a
   * playground's piece where its playground runs on). */
  const EDGE = 6;
  const edgeNear = (tile, t) => { const r = tile.rect; return t.x > r.x0 - EDGE && t.x < r.x1 + EDGE && t.z > r.z0 - EDGE && t.z < r.z1 + EDGE && (t.x < r.x0 + EDGE || t.x > r.x1 - EDGE || t.z < r.z0 + EDGE || t.z > r.z1 - EDGE); };
  function givesWay(t, tile) {
    if (t.solid && always.some((a) => a.solid && Math.hypot(a.x - t.x, a.z - t.z) < (a.solid + t.solid) * 0.85)) return true;
    if (t.tile === tile.key && !t.id.includes(`-${tile.key}-`) && !SITE_FIXED.has(t.kind)) {
      // a square's railing that the register has along a footway leaves the path open, as a mapped fence does
      if (t.kind === 'fence' && onStreetSpace({ tile }, t.x, t.z)) return true;
      return onRoad(tile.index, t.x, t.z) || tile.index.buildingAt(t.x, t.z, 0) !== null;
    }
    return false;
  }

  /**
   * A tile's own solid thing near its edge also gives way to a solid thing already standing just across it (a
   * neighbouring tile's, or a site's): each tile plans alone, so two trees mapped a metre apart on either side of a
   * tile line would otherwise both stand.
   */
  /**
   * The last word on where a tile's own thing may stand: never in a building or in water, and on a road only if it is
   * a parked car, a rack the city stands in a parking lane, or a bollard; built things (blocks, walls, crossings,
   * shopfronts, fences) are what they are. Each planner keeps to this, but at the joins between tiles and where the
   * map's outlines overlap (a court drawn over a street) one can slip through.
   */
  const BUILT = new Set(['block', 'church', 'chapel', 'shed', 'wall', 'shopfront', 'crossing', 'fence']);
  const misplaced = (t, tile) => {
    if (BUILT.has(t.kind) || t.signature) return false;
    if (tile.index.buildingAt(t.x, t.z, 0) || tile.index.inWater(t.x, t.z)) return true;
    if (t.kind !== 'bollard' && onRoad(tile.index, t.x, t.z) !== (t.kind === 'car' || Boolean(t.lane))) return true;
    // nor anything solid on a cycle track (bar a parked car at the carriageway's edge)
    if (!t.solid || t.kind === 'car') return false;
    const road = roadAt({ tile }, t.x, t.z, 2);
    return Boolean(road && road.d < 0 && road.d >= -trackBeside(road, t.x, t.z));
  };
  /** A shopfront another tile already put on the same facade, overlapping it (a block that spans two tiles). */
  const frontsOn = new Map(); // buildingId -> shopfronts standing
  const widthOf = (f) => Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]);
  const clashes = (t) => t.kind === 'shopfront' && (frontsOn.get(t.buildingId) ?? []).some((o) => o !== t && Math.abs(o.yaw - t.yaw) < 1e-6
    && Math.hypot(o.x - t.x, o.z - t.z) <= Math.min(widthOf(o), widthOf(t)) * 0.85);
  const crowds = (t, others) => t.solid && others.some((o) => o !== t && o.solid && Math.abs(o.x - t.x) < 3 && Math.abs(o.z - t.z) < 3 && Math.hypot(o.x - t.x, o.z - t.z) < (o.solid + t.solid) * 0.85);

  /** New tiles: plan them, add their things (and the site things waiting for them), tell the style. */
  function attachTiles(tiles) {
    const added = [];
    for (const tile of tiles) {
      const { plan, things } = describeTile(tile, inRegion);
      tile.plan = plan;
      const site = (waiting.get(tile.key) ?? []).filter((t) => !givesWay(t, tile));
      // what already stands round it: the site's things, the tiles attached just before, live things across its edge
      const near = [...site, ...added, ...[...live.values()].filter((o) => o.solid && edgeNear(tile, o))];
      const checkCrowding = site.length > 0;
      // (a piece of one of the neighbourhood's own playgrounds stands where its photo puts it: it never gives way)
      const kept = things.filter((t) => !taken.has(t.id) && !givesWay(t, tile) && !misplaced(t, tile) && !(!t.signature && (checkCrowding || edgeNear(tile, t)) && crowds(t, near))
        && !(t.kind === 'traffic-light' && near.some((o) => o.kind === 'traffic-light' && Math.hypot(o.x - t.x, o.z - t.z) < LIGHT_TWIN)));
      // ...and the sidewalks stay open where its things meet a neighbour's or a site's (core/plan/walkway.js)
      const fronts = kept.filter((t) => t.kind === 'shopfront');
      const clashing = new Set(fronts.filter(clashes));
      for (const f of fronts) if (!clashing.has(f)) (frontsOn.get(f.buildingId) ?? frontsOn.set(f.buildingId, []).get(f.buildingId)).push(f);
      const standing = [...near, ...always.filter((a) => a.solid && edgeNear(tile, a) || (a.solid && a.x >= tile.rect.x0 && a.x < tile.rect.x1 && a.z >= tile.rect.z0 && a.z < tile.rect.z1))];
      const own = keepWayClear({ tile, inRegion }, kept.filter((t) => !clashing.has(t)), standing.filter((o) => o.solid));
      tile.things = [...own.filter((t) => !misplaced(t, tile) && (t.signature || !crowds(t, standing))), ...site]; // (keepWayClear may have moved some)
      added.push(...tile.things);
    }
    addThings(added);
    if (added.length) style?.add?.(added);
    for (const fn of [...tileHooks]) fn({ added: tiles, removed: [] });
  }
  function detachTiles(keys) {
    const gone = store.unload(keys);
    const removed = gone.flatMap((t) => t.things);
    for (const f of removed) if (f.kind === 'shopfront') frontsOn.set(f.buildingId, (frontsOn.get(f.buildingId) ?? []).filter((o) => o !== f));
    removeThings(removed);
    if (removed.length) style?.remove?.(removed.map((t) => t.id));
    for (const fn of [...tileHooks]) fn({ added: [], removed: gone });
  }

  /** Load what is wanted round (x, z) and drop what is far. Resolves when the loads are done. */
  let streamedAt = null; // where the last stream asked from: a load that lands after he moved on keeps only what is near it
  function stream(x, z) {
    streamedAt = [x, z];
    const far = [...store.tiles.keys()].filter((k) => !pinned.has(k) && !store.keysWithin(x, z, TILES.keep).includes(k));
    if (far.length) detachTiles(far);
    const wanted = store.keysWithin(x, z, TILES.load).filter((k) => !store.has(k));
    if (!wanted.length || loading) return loading ?? Promise.resolve();
    loading = store.load(wanted).then((tiles) => {
      const keep = new Set(store.keysWithin(...streamedAt, TILES.keep));
      const stale = tiles.filter((t) => !pinned.has(t.key) && !keep.has(t.key)).map((t) => t.key);
      if (stale.length) store.unload(stale);
      attachTiles(tiles.filter((t) => !stale.includes(t.key)));
    }).finally(() => { loading = null; });
    return loading;
  }

  /** One step on a swing or a slide: the pose comes from the activity; an arrow key walks him off a swing. */
  let offered = null; // the kit he was last offered: { kind, thing }
  function stepActivity(dt, intent) {
    doing.t += dt;
    const walkOff = doing.kind === 'swing' && doing.t > 0.6 && (intent.x || intent.z);
    const p = activityPose(doing);
    if (!p.done && !walkOff) { mover.pose(p, dt); return; }
    const [ex, ez] = activityExit(doing);
    const [fx, fz] = doing.from;
    if (colliders.blocked(ex, ez)) mover.place(fx, fz, p.heading); else mover.place(ex, ez, p.heading);
    doing = null;
    state.activity = null;
    sincePlaces = Infinity;
  }

  /**
   * Get on a parked bike: it leaves the street (and stays gone when its tile loads again), he sits where it stood,
   * facing its way, and goes by its numbers. Returns false if there's no room for him on it there.
   */
  function getOn(bike) {
    const mode = MOVE_MODES[bike.bike];
    colliders.setRadius(mode.radius);
    let at = [bike.x, bike.z];
    if (colliders.blocked(...at)) at = colliders.pushOut(...at);
    if (colliders.blocked(...at)) at = [state.hero.x, state.hero.z];
    if (colliders.blocked(...at)) { colliders.setRadius(WALK.radius); return false; }
    taken.add(bike.id);
    removeThings([bike]);
    style?.remove?.([bike.id]);
    mover.place(at[0], at[1], bike.heading);
    mover.setMode(bike.bike, mode);
    state.riding = { bike: bike.bike, seed: bike.seed };
    offered = null;
    state.canPlay = { kind: 'get-off', ...GET_OFF };
    return true;
  }

  /** Get off: the bike stays parked where he stopped, and he steps off to its side. */
  function getOff() {
    const h = state.hero;
    const { bike, seed } = state.riding;
    const left = { id: `bike-left-${++leftBikes}`, kind: 'bike', category: 'vehicle', tile: 'world', x: h.x, z: h.z, heading: h.heading, bike, seed };
    mover.setMode('walk', WALK);
    colliders.setRadius(WALK.radius);
    // beside the bike (either side), else where he is
    const [sx, sz] = [Math.cos(h.heading), -Math.sin(h.heading)];
    const spot = [0.42, -0.42].map((k) => [h.x + sx * k, h.z + sz * k]).find(([x, z]) => !colliders.blocked(x, z)) ?? [h.x, h.z];
    mover.place(spot[0], spot[1], h.heading);
    state.riding = null;
    addThings([left]);
    style?.add?.([left]);
    sincePlaces = Infinity;
    return true;
  }

  /**
   * Never inside a solid thing: one can appear round him (its tile loads as he walks onto the spot, a car parks), and
   * inside one every step is blocked. He is moved the shortest way out, or failing that (wedged between several) to the
   * nearest free spot round him. The map's own walls and edges are left to the mover: while tiles load, the edge of
   * what is loaded can stand where he is for a moment.
   */
  function unstick() {
    const h = state.hero;
    if (colliders.solidAt(h.x, h.z) === null || colliders.mapBlocks(h.x, h.z)) return;
    let at = colliders.pushOut(h.x, h.z);
    for (let r = 0.1; colliders.blocked(...at) && r <= 3; r += 0.1) {
      const n = Math.ceil((2 * Math.PI * r) / 0.1);
      for (let k = 0; k < n; k++) {
        const spot = [h.x + Math.cos((k / n) * 2 * Math.PI) * r, h.z + Math.sin((k / n) * 2 * Math.PI) * r];
        if (!colliders.blocked(...spot)) { at = spot; break; }
      }
    }
    if (!colliders.blocked(...at)) mover.place(at[0], at[1], h.heading);
  }

  /** The loaded tile under (x, z), or undefined. */
  const tileAt = (x, z) => [...store.tiles.values()].find((tl) => x >= tl.rect.x0 && x < tl.rect.x1 && z >= tl.rect.z0 && z < tl.rect.z1);

  /**
   * What a game mode (the round: core/round.js) may ask about the world: questions, no handles on the game's insides,
   * so the collision, the index and the tiles can change without a mode noticing. Coordinates in units.
   */
  const query = {
    /** True if the walker can't stand at (x, z): a wall, a building, water, a solid thing, outside the play area. */
    blocked: (x, z) => colliders.blocked(x, z),
    /** True inside the play area. */
    inRegion,
    /** True on a street's space (carriageway, cycle track or pavement strip of a road), from the map alone. */
    onRoad: (x, z) => onRoad(store.index, x, z),
    /** True on a carriageway (a cycle track at its side is no road to cross); the loaded tile's detail where there is one. */
    onCarriageway: (x, z) => { const tile = tileAt(x, z); return tile ? onCarriageway({ tile }, x, z) : onRoad(store.index, x, z); },
    /** True within `reach` units of a zebra crossing's ends (on the crossing, or about to step onto it). */
    nearCrossing: (x, z, reach) => game.things.some((t) => t.kind === 'crossing' && Math.hypot(t.x - x, t.z - z) < reach + t.length / 2),
    /** The streets with this name, from the overview: [{ name, pts, half }]. */
    streetsNamed: (name) => overview.streets.filter((s) => s.name === name),
  };

  const game = {
    /** Tests and tools only: the collision (colliders.js). Game modes use game.query. */
    colliders,
    state, query,
    get things() { return (thingsList ??= [...live.values()]); },
    settings: { walk: WALK, nearby: NEARBY, zooms: ZOOMS, zoomOrder: ZOOM_ORDER, startZoom: START_ZOOM, start: START, home: area.home, area: area.id, tiles: TILES },
    /** Set by a round (core/round.js): asked before a zoom the player wants; false keeps the zoom where it is. */
    zoomGuard: null,
    input: input ?? createKeyboard({ onZoom: () => game.toggleZoom(), onAction: () => game.play(), onJump: () => game.jump(), yaw: () => state.view.yaw }),

    /** One step of the game (the style's loop calls it every frame, before drawing). */
    step(dt) {
      state.time += dt;
      const intent = game.input.read();
      if (doing) stepActivity(dt, intent);
      else { unstick(); mover.step(dt, intent, colliders.blocked, colliders); }
      traffic.step(dt);
      sinceTiles += dt;
      if (sinceTiles >= TILES.checkEvery) { sinceTiles = 0; stream(state.hero.x, state.hero.z); }
      const changes = nearby.update(dt, state.hero.x, state.hero.z);
      if (changes && (changes.came.length || changes.went.length)) style?.near(changes);
      sincePlaces += dt;
      if (sincePlaces >= PLACES_EVERY) {
        sincePlaces = 0;
        state.place = places.placeAt(state.hero.x, state.hero.z);
        state.street = places.streetAt(state.hero.x, state.hero.z);
        state.playPlace = play.at(state.hero.x, state.hero.z);
        const kit = doing || state.riding ? null : activityNear(game.things, state.hero.x, state.hero.z);
        const bike = doing || state.riding || kit ? null : bikeNear(game.things, state.hero.x, state.hero.z);
        offered = kit ?? (bike ? { kind: 'ride', thing: bike } : null);
        if (kit) state.canPlay = { kind: kit.kind, name: ACTIVITIES[kit.kind].name, verb: ACTIVITIES[kit.kind].verb, icon: ACTIVITIES[kit.kind].icon };
        else if (bike) state.canPlay = { kind: bike.bike, ...RIDES[bike.bike] };
        else if (state.riding) state.canPlay = { kind: 'get-off', ...GET_OFF };
        else state.canPlay = null;
      }
      state.others = others.list(state.time);
      for (const fn of [...frameHooks]) fn(state, dt);
    },

    /** Your walker's pose, for a shared game to send to the others (plain JSON: core/players.js). */
    snapshot: (name = null) => snapshotOf(state, game.character ?? 'local', name),
    /** Another player's pose, from a shared game: they appear in state.others. Returns false if it isn't a snapshot. */
    applyOther: (id, snapshot) => others.apply(id, snapshot, state.time),
    /** Another player left. */
    removeOther: (id) => others.remove(id),

    /** Jump (Space): on foot, or a hop on a bike that can (config.js MOVE_MODES jump). Returns true if he left the ground. */
    jump() {
      if (doing) return false;
      return mover.jump();
    },

    /** Have a go on the swing or slide he stands by (state.canPlay). Returns true if he started. */
    play() {
      if (state.riding) return getOff();
      if (offered?.kind === 'ride') return getOn(offered.thing);
      if (doing || !offered) return false;
      doing = startActivity(offered.kind, offered.thing, state.hero, WALK.heroHeight);
      state.activity = { kind: doing.kind, name: ACTIVITIES[doing.kind].name };
      state.canPlay = null;
      offered = null;
      return true;
    },

    /** Get about another way: an id in config.js MOVE_MODES. Returns true if known. (A bike you ride is got on with play().) */
    setMode(id) {
      if (!MOVE_MODES[id]) return false;
      mover.setMode(id, MOVE_MODES[id]);
      colliders.setRadius(MOVE_MODES[id].radius);
      return true;
    },

    /** Put the walker at (x, z) if he may stand there (tiles there must be loaded: see goTo). Returns true if he moved. */
    place(x, z) {
      if (colliders.blocked(x, z)) return false;
      doing = null;
      state.activity = null;
      mover.place(x, z);
      nearby.poke();
      sincePlaces = Infinity;
      sinceTiles = Infinity;
      return true;
    },

    /** Load the tiles round (x, z) without moving the walker (to look at a spot before going there). */
    async load(x, z) {
      await stream(x, z);
      await stream(x, z);
    },

    /** Load the tiles round (x, z), then put the walker there. Resolves to true if he moved. */
    async goTo(x, z) {
      await stream(x, z);
      await stream(x, z); // a load already running when we asked covered the old spot
      if (!game.place(x, z)) return false;
      style?.jumped?.(x, z); // a long jump: the style's camera snaps there rather than gliding across the map
      return true;
    },

    /** Back to the start. */
    reset() {
      if (state.riding) { mover.setMode('walk', WALK); colliders.setRadius(WALK.radius); state.riding = null; }
      doing = null;
      state.activity = null;
      mover.place(START[0], START[1], 0);
      game.input.clear();
      nearby.poke();
      sincePlaces = Infinity;
      sinceTiles = Infinity;
    },

    /**
     * Step to the next zoom (street → neighbourhood → map → street), or to the one given. A round may say no
     * (zoomGuard); opts.force skips it (the round's own peeks).
     */
    toggleZoom(to = ZOOM_ORDER[(ZOOM_ORDER.indexOf(state.zoom) + 1) % ZOOM_ORDER.length], opts = {}) {
      if (!opts.force && game.zoomGuard && game.zoomGuard(to) === false) return;
      state.zoom = to;
      style?.zoom(to, opts);
      for (const fn of [...zoomHooks]) fn(to);
    },

    /** fn(state, dt) after every step. Returns a function that unsubscribes. */
    onFrame: (fn) => subscribe(frameHooks, fn),
    /** fn(zoom) on every zoom change. Returns a function that unsubscribes. */
    onZoom: (fn) => subscribe(zoomHooks, fn),

    /** Wait for any tile loads in flight (tests, captures). */
    settle: () => loading ?? Promise.resolve(),

    /**
     * Hand the game to a style: load the tiles round the start (and any the style pins), then it builds the world and
     * runs the loop. A style pins tiles with `pins: { x0, z0, x1, z1 }` (units): they are loaded first and never dropped.
     */
    async attach(s) {
      style = s;
      for (const k of s.pins ? store.keysIn(s.pins) : []) pinned.add(k);
      const first = [...new Set([...pinned, ...store.keysWithin(START[0], START[1], TILES.load)])];
      attachTiles(await store.load(first));
      addThings([...always, ...playPins]);
      const { came } = nearby.check(state.hero.x, state.hero.z);
      style.build(new Set(came));
      style.start((dt) => game.step(dt));
      return style;
    },

    /**
     * The map, for drawing (styles, the minimap). Flat data in world units; read it, don't change it.
     *   region          the play area { x0, z0, x1, z1 }
     *   bounds          the whole imported area (the overview's extent)
     *   overview        { streets, areas, buildings: pts[] } for the whole area, simplified: far views and minimaps
     *   features(kind)  every loaded 'buildings' | 'streets' | 'areas' feature, each once (core/world/features.js)
     *   tiles()         the loaded tiles: { key, rect, plan, ... }
     *   onTiles(fn)     fn({ added, removed }) whenever tiles load or unload; returns a function that unsubscribes
     *   covered(rect)   whether every tile under the rectangle { x0, z0, x1, z1 } is loaded (no tile there: true), so
     *                   what is drawn of it is complete (styles print the ground a piece at a time as tiles arrive)
     *   sites           [{ id, name, ground: { outline, paths, chapel, chapelCentre } }]
     *   sitePlans       site id -> its plan (positions of plots, trees...: for decorating the ground)
     *   landmarks       { churches, flags, far, named }
     *   play            the play places: [{ id, kind, name: [da, en], note, x, z, pin, pts, range }] (core/map/play-places.js)
     *   blocks(x, z)    the map's own "can't stand here" (no things): for critters and the like
     */
    map: {
      region: REGION,
      bounds: overview.bounds,
      overview,
      features: (kind) => store.features(kind),
      tiles: () => [...store.tiles.values()],
      onTiles: (fn) => subscribe(tileHooks, fn),
      covered: (rect) => store.keysIn(rect).every((k) => store.has(k) || !store.available(k)),
      sites: SITES,
      sitePlans,
      landmarks,
      play: play.list,
      blocks: mapBlocks,
      /** Tests and tools only: the tile store and its index (core/world/store.js). Game modes use game.query. */
      store,
    },
  };
  return game;
}
