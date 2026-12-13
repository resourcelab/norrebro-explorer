/**
 * What near and far look like in paper. The game core says which things are near (core/nearby.js); here a near thing
 * stands up and a far one lies flat:
 *   - cards fold flat and are then hidden; constructions (blocks, walls, sheds) are hidden at once (a folding house
 *     looks wrong); the printed ground shows what lies flat (roofs, streets, parks)
 *   - a thing's paper pieces are only built the first time it comes near, nearest first, a few per frame within a
 *     small time budget, so the load stays quick and walking into a new street never stutters
 *   - things arrive and leave with their tiles (add, remove); a removed thing's pieces leave the scene
 *   - small things stand only nearer than the game's "near" (REACH below, by kind, wider at the higher zooms): a parked
 *     car 150 m off is a speck the printed street already shows, and every standing piece costs a frame
 *   - a piece that has been out of reach for a while is taken apart (its geometry and prints freed) and built again if
 *     the walker comes back, so a long walk doesn't pile up thousands of hidden pieces
 */
import { Box3, Vector3 } from 'three';
import { BUILD } from '../settings.js';

const UP = 1;
const DOWN = 0;
const FOLDING = 2;
const CUT = 3; // out of the way of the camera (cutaway.js): folded down while he is behind it

const FOLD_BACK = -Math.PI / 2 + 0.01; // the harness's own fold: the card lies back, away from the camera
const FOLD_FORWARD = Math.PI / 2 - 0.01; // ...or forward, toward it
const AT = new Vector3();
/** Kinds that sink into their footprint when in the way, rather than folding over: a tall piece would cover the street. */
const SINKS = new Set(['block', 'church', 'chapel', 'shed']);

/** How near (units, at the street zoom) a thing must be to stand, by kind; anything else: the game's near radius. */
const REACH = {
  car: 18, bench: 26, bin: 24, 'bike-rack': 26, 'picnic-table': 28, lamp: 28, tap: 24, critter: 26, 'traffic-light': 28,
  'corner-sign': 32, 'bus-stop': 32, grave: 32, 'notable-grave': 40, playground: 36, 'sport-kit': 36, flagpole: 40,
  fence: 36, shopfront: 34, tree: 32,
};
/** The higher zooms see further, so things stand from further away. */
const ZOOM_REACH = { close: 0.85, street: 1, neighbourhood: 1.35, map: 2.2 };
/** ...but small street furniture is a speck from up there: it stands little further than at the street, or the map view
 *  draws thousands of benches' and racks' cards nobody can make out (benches alone were 2,000 draws at the map). */
const SMALL = new Set(['bench', 'bin', 'bike-rack', 'picnic-table', 'tap', 'critter', 'traffic-light', 'corner-sign', 'bus-stop', 'grave', 'lamp', 'bike']);
const SMALL_ZOOM_REACH = { close: 0.85, street: 1, neighbourhood: 1.1, map: 0.8 };
const FREE_AFTER = 6; // seconds out of reach before a piece is taken apart
const FREE_MARGIN = 12; // ...and only once it is this much further than its reach

/**
 * @param makers Map id -> { x, z, node, make: () => hinge | hinge[] | null }
 */
export function createPresenter(H, makers, { buildPerStep = BUILD.buildPerStep, budgetMs = BUILD.budgetMs, zoom = () => 'street', radius = 60 } = {}) {
  const items = new Map(); // id -> { ...maker, hinges, state, wanted (the game says near), inReach (near enough to stand) }
  const take = (list) => { for (const [id, m] of list) if (!items.has(id)) items.set(id, { ...m, id, maker: m.make, hinges: null, state: DOWN, wanted: false, inReach: true, away: 0 }); };
  const reachOf = (it) => Math.min(radius, (REACH[it.kind] ?? radius) * ((SMALL.has(it.kind) ? SMALL_ZOOM_REACH : ZOOM_REACH)[zoom()] ?? 1));
  take(makers);
  const queue = [];
  let started = false;

  const heroAt = () => H.hero.group.position;
  const dist = (it, p) => Math.hypot(it.x - p.x, it.z - p.z);

  // each piece's own fixed jitter (popup's h.jit, 0..0.035) staggers the folds, so a row rises like a wave
  function raise(it) {
    for (const h of it.hinges) {
      if (!h.group.visible) { h.flat = FOLD_BACK; h.group.visible = true; h.reset(0); } // from flat: rise from the page
      h.set(1, h.jit * 7);
    }
    it.state = UP;
  }
  function lower(it) {
    for (const h of it.hinges) {
      if (it.node) { h.group.visible = false; h.reset(0); } else h.set(0, h.jit * 5);
    }
    it.state = it.node ? DOWN : FOLDING;
  }
  function build(it) {
    const made = it.make();
    it.make = null;
    it.hinges = made ? [].concat(made) : [];
    for (const h of it.hinges) h.group.userData.thing = it.id; // which thing a piece is (the console, the profiler)
  }

  function buildSome() {
    if (!queue.length) return;
    const p = heroAt();
    queue.sort((a, b) => dist(b, p) - dist(a, p)); // nearest last: pop()
    const t0 = performance.now();
    for (let n = 0; n < buildPerStep && queue.length && (n === 0 || performance.now() - t0 < budgetMs); n++) {
      const it = queue.pop();
      it.queued = false;
      if (!it.wanted || !it.inReach || it.hinges) continue; // went far again before its turn
      build(it);
      it.state = DOWN;
      if (it.wanted) raise(it);
    }
  }

  // finish folds: a card that has folded flat is hidden
  function tidy() {
    for (const it of items.values()) {
      if (it.state === FOLDING && it.hinges.every((h) => h.p < 0.03)) {
        for (const h of it.hinges) h.group.visible = false;
        it.state = DOWN;
      }
    }
  }

  /** Stand it up, or lay it down, by whether it is both near (the game) and within its reach (here). */
  function apply(it) {
    const want = it.wanted && it.inReach;
    if (want) {
      if (it.hinges) { if (it.state !== UP && it.state !== CUT) raise(it); } else if (!it.queued) { it.queued = true; queue.push(it); }
    } else if (it.hinges && (it.state === UP || it.state === CUT) && started) lower(it);
  }

  /** Every so often: who is within reach now (the walker moved, the zoom changed), and what can be taken apart. */
  const dead = new Set();
  function reach(dt) {
    const p = heroAt();
    for (const it of items.values()) {
      const r = reachOf(it);
      const d = dist(it, p);
      const inReach = d <= r;
      if (inReach !== it.inReach) { it.inReach = inReach; apply(it); }
      if (it.hinges && it.state === DOWN && (!it.wanted || !inReach) && d > r + FREE_MARGIN) {
        it.away += dt;
        if (it.away > FREE_AFTER) takeApart(it);
      } else it.away = 0;
    }
    if (dead.size) {
      const kept = H.hinges.filter((h) => !dead.has(h)); // the harness animates every hinge in this list
      H.hinges.length = 0;
      H.hinges.push(...kept);
      dead.clear();
    }
  }
  /** Free a piece's geometry and its own prints (shared prints and geometries stay); it is built again if wanted. */
  function takeApart(it) {
    for (const h of it.hinges) {
      h.group.removeFromParent();
      h.group.traverse((o) => {
        if (!o.isMesh) return;
        if (!o.geometry.userData.shared && it.kind !== 'car') o.geometry.dispose();
        if (o.userData.ownMaterials) for (const m of [].concat(o.material)) { for (const k of ['map', 'emissiveMap']) m[k]?.dispose(); m.dispose(); }
      });
      dead.add(h);
    }
    it.hinges = null;
    it.make = it.maker;
    it.state = DOWN;
    it.away = 0;
  }

  return {
    /**
     * Before H.start(): build what is near now and close to the walker (so the opening frame is complete); the rest
     * of what is near follows over the first seconds.
     */
    start(nearIds, radius) {
      const p = heroAt();
      for (const id of nearIds) {
        const it = items.get(id);
        if (!it) continue;
        it.wanted = true;
        it.inReach = dist(it, p) <= reachOf(it);
        if (!it.inReach && !it.eager) continue;
        const share = it.category === 'building' || it.category === 'landmark' ? BUILD.startShare : BUILD.startShareSmall;
        if (dist(it, p) < radius * share || it.eager) { build(it); it.state = UP; } else { it.queued = true; queue.push(it); }
      }
      // pieces built for other reasons (eager critters) that are far: hidden
      for (const it of items.values()) {
        if (!it.wanted && it.eager) { build(it); for (const h of it.hinges) h.group.visible = false; }
      }
      let since = 0;
      H.onStep((t, dt) => {
        buildSome();
        since += dt;
        if (since > 0.3) { reach(since); since = 0; tidy(); }
      });
      started = true;
    },
    /** The game's near/far changes: { came: ids, went: ids }. */
    update({ came, went }) {
      const p = heroAt();
      for (const id of came) {
        const it = items.get(id);
        if (!it) continue;
        it.wanted = true;
        it.inReach = dist(it, p) <= reachOf(it);
        apply(it);
      }
      for (const id of went) {
        const it = items.get(id);
        if (!it) continue;
        it.wanted = false;
        apply(it);
      }
    },
    /**
     * The pieces standing between the camera and the walker (cutaway.js) fold down while he is behind them: a building
     * sinks into its own footprint (it would cover the street lying down), anything else folds away from him (forward
     * or back, whichever side he isn't on); they rise again once he walks out.
     */
    cutAway(ids) {
      const hero = heroAt();
      for (const id of ids) {
        const it = items.get(id);
        if (!it || !it.hinges || it.state !== UP) continue;
        const sinks = SINKS.has(it.kind); // a building sinks into its own footprint, so it never lies over the street
        for (const h of it.hinges) {
          if (sinks) h.squash = true;
          else if (h.p > 0.9) { // only turn the fold's side while it stands, or it would jump
            AT.set(hero.x, 0, hero.z);
            h.group.worldToLocal(AT);
            h.flat = AT.z < 0 ? FOLD_FORWARD : FOLD_BACK; // he is behind the card: it folds forward, toward the camera
          }
          h.group.visible = true;
          h.set(0, h.jit * 3);
        }
        it.state = CUT;
      }
      for (const it of items.values()) {
        if (it.state !== CUT || ids.has(it.id)) continue;
        it.state = UP;
        if (it.wanted && it.inReach) for (const h of it.hinges) h.set(1, h.jit * 5);
        else lower(it);
      }
    },
    /** Things that arrived with a tile that loaded: their makers. They are built when the game says they are near. */
    add(more) { take(more); },
    /** Things whose tile was dropped: take their pieces out of the scene for good. */
    remove(ids) {
      const dead = new Set();
      for (const id of ids) {
        const it = items.get(id);
        if (!it) continue;
        items.delete(id);
        it.wanted = false;
        for (const h of it.hinges ?? []) { h.group.removeFromParent(); dead.add(h); }
      }
      if (!dead.size) return;
      const kept = H.hinges.filter((h) => !dead.has(h)); // the harness animates every hinge in this list
      H.hinges.length = 0;
      H.hinges.push(...kept);
      for (let i = queue.length - 1; i >= 0; i--) if (!items.has(queue[i].id)) queue.splice(i, 1);
    },
    /** What stands now, by kind: { kind: { pieces, meshes } } (window.__style.pieces() in the console: for tuning). */
    pieces() {
      const out = {};
      for (const it of items.values()) {
        if (!it.hinges || (it.state !== UP && it.state !== FOLDING)) continue;
        const o = (out[it.kind] ??= { pieces: 0, meshes: 0 });
        o.pieces++;
        for (const h of it.hinges) h.group.traverse((m) => { if (m.isMesh) o.meshes++; });
      }
      return out;
    },
    /**
     * How tall the built pieces stand, by kind, in world units: { kind: { n, min, max } }. For tuning toy scale
     * against the buildings (window.__style.heights() in the console, or a capture). Measures risen pieces only.
     */
    heights() {
      const out = {};
      const box = new Box3();
      for (const it of items.values()) {
        if (!it.hinges || it.state !== UP) continue;
        for (const h of it.hinges) {
          box.setFromObject(h.group);
          if (box.isEmpty()) continue;
          const tall = box.max.y - box.min.y;
          const o = (out[it.kind] ??= { n: 0, min: Infinity, max: 0 });
          o.n++;
          o.min = Math.min(o.min, tall);
          o.max = Math.max(o.max, tall);
        }
      }
      return out;
    },
    /** How many pieces exist, are built, and stand (for checks). */
    stats() {
      let built = 0;
      let up = 0;
      for (const it of items.values()) { if (it.hinges) built++; if (it.state === UP) up++; }
      return { things: items.size, built, standing: up, waiting: queue.length };
    },
  };
}
