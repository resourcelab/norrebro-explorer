/**
 * The papercraft style: the world as a pop-up paper diorama (three.js, via the vendored papercraft kit).
 * Implements the style interface (see ../README.md): build, start, near/far, zoom.
 *
 * The harness runs in "drive" mode: the game core moves the walker and decides what blocks him; the harness only
 * animates his stride and turn, frames him with its camera window and sight assist, and draws.
 */
import { createTreeLayer } from './world/trees.js';
import { createCarLayer } from './world/cars.js';
import { createRouteLayer } from './world/route.js';
import { createKerbLayer } from './world/kerbs.js';
import { createFootsteps } from './world/footsteps.js';
import { createBikeSounds } from './world/bike-sounds.js';
import { createRiding, createSeat } from './world/riding.js';
import { createBikes3d } from './pieces/bikes3d.js';
import { BIKES } from '../../assets/bikes.js';
import { SPECIES } from '../../core/trees.js';
import { createEngine, MOODS } from '../../engine/engine.js';
import { WALK, SCALE, MOVE_MODES } from '../../config.js';
import { PALETTE, LENS, scaleOf, LOOK, SEASON_MOODS } from './settings.js';
import { printBase, printGroundLayers, groundPpu } from './world/ground.js';
import { createGroundDetail } from './world/ground-detail.js';
import { createStreetPostLayer } from './world/street-posts.js';

/**
 * The full ground, a tile-sized chunk at a time (world/ground-detail.js): printed round the walker as far as the tiles
 * load, without the close-up paving, just under the close-up squares. A chunk waits for the tiles beside it too, up to
 * a tile further out: so its reach is the tiles' load radius (config TILES.load: 80 units) less a tile.
 */
const START_GROUND = { chunks: 26, detail: 9 }; // units round him printed before the first frame (the street view: ~14 across)
const GROUND_CHUNKS = { size: 20, reach: { close: 52, street: 56, neighbourhood: 60, map: 60 }, keep: 16, lift: 0.002, closeUp: false, perFrameMs: 8 };
import { createPopup, printOnce } from './world/popup.js';
import { createMakers } from './world/build.js';
import { createPresenter } from './world/presenter.js';
import { createCutaway } from './world/cutaway.js';
import { createCamera } from './world/camera.js';
import { startLife } from './world/life.js';
import * as P2 from '../../engine/print.js';
import { createWalker, portrait } from './pieces/walker.js';
import { personPortrait } from './pieces/person3d.js';
import { LOOKS } from '../../assets/people.js';
import { cyclist } from './pieces/street.js';
import { createNameplate, disposeNameplate } from './world/nameplate.js';

const RIDER_LOOKS = 5;
/** The printed ground sheet: the play area plus this margin (units) of the overview, so the map view never shows bare paper. */
const SHEET_MARGIN = 46;

/** @param game from core/game.js: { things, state, map, place, reset, settings } */
/** The part of a tree that hides the walker behind it, as a small octagon round its trunk (units). */
function treeFootprint(t) {
  const S = SPECIES[t.species] ?? SPECIES.linden;
  const r = Math.max(0.4, Math.min(1.1, (S.height * S.crown * t.size * SCALE) / 3));
  return Array.from({ length: 8 }, (_, k) => [t.x + Math.cos((k / 8) * 2 * Math.PI) * r, t.z + Math.sin((k / 8) * 2 * Math.PI) * r]);
}

/**
 * A walker in mid-jump, air 0..1 through it: the knees come up toward the top and the arms go up, then he reaches down
 * for the landing. A 3D person (pieces/person3d.js) has its own; the paper doll bends its hips and shoulders.
 */
function jumpPose(doll, air) {
  const k = Math.sin(Math.PI * Math.min(1, air)); // 0 at take-off and landing, 1 at the top
  if (doll.userData.jump) { doll.userData.jump(air); return; }
  const L = doll.userData.limbs;
  if (!L) return;
  L.legs[0].rotation.x = -0.55 * k;
  L.legs[1].rotation.x = 0.25 * k;
  L.arms[0].rotation.x = L.arms[1].rotation.x = -2.2 * k;
  if (L.body) L.body.position.y = 0;
}

export function createPapercraftStyle(game) {
  const REGION = game.map.region;
  const START = game.settings.start;
  const B = game.map.bounds;
  const SHEET = {
    x0: Math.max(B.x0, REGION.x0 - SHEET_MARGIN), z0: Math.max(B.z0, REGION.z0 - SHEET_MARGIN),
    x1: Math.min(B.x1, REGION.x1 + SHEET_MARGIN), z1: Math.min(B.z1, REGION.z1 + SHEET_MARGIN),
  };
  const H = createEngine({
    ground: PALETTE.ground,
    // the season's light (settings.js: autumn is the kit's golden); ?mood=dusk or ?mood=night to try the others
    mood: LOOK.mood,
    moods: { ...MOODS, ...SEASON_MOODS },
    stock: LOOK.stock, // the paper: a cooler white in winter
    play: true, // the camera follows the walker from the first step
    drive: true, // ...but the game moves him
    lens: { highlightBoost: 0 }, // no bokeh highlights (they flicker on some GPUs)
    view: { pitch: LENS[game.state.zoom].pitch, dist: LENS[game.state.zoom].dist, target: [START[0], 0.6, START[1]], follow: [0, 0] },
    bounds: { ...SHEET }, // the printed ground: the walkable region and a ring of context round it
    walkArea: { ...REGION },
    heroHeight: WALK.heroHeight,
  });
  // no flaps when pieces rise, and a click doesn't fold the world down (local changes in the harness)
  H.flags.QUIET_FOLDS = true;
  H.flags.NO_CLICK_FOLD = true;
  // behind a tall block the camera swings round (up to 40 deg) and up (22 deg) to find him before the block folds
  H.flags.ASSIST = { yawMax: 40, pitchMax: 22, pitchCap: 72 };
  const popup = createPopup(H);
  const camera = createCamera(H, game.state.zoom, game);
  let presenter = null;
  let makeFor = null;
  const blocks = new Map(); // block id -> footprint, for the cut-away
  const tall = new Set(); // the blocks of three storeys and up: the camera looks round them before they fold
  let riders = [];
  let soundOn = true;
  let setCharacter = () => {}; // set once the walker is built
  let drawOthers = () => {}; // other players: set once the world is built
  let riding = null; // the walker on a bike (world/riding.js): set once he is built
  let detail = null; // the ground printed sharper round him (world/ground-detail.js)
  let trees = null; // the trees (world/trees.js): they come and go with the tiles
  let chunks = null; // the ground at the sheet's sharpness, a tile at a time as the tiles load (world/ground-detail.js)

  return {
    name: 'papercraft',
    harness: H,
    /** Sound on or off (the footsteps): ui/sound-button.js. */
    setSound(on) { soundOn = on; H.sound?.setMuted(!on); },
    /** Walk as someone else (src/data/characters.js): ui/character-picker.js. */
    setCharacter: (id) => setCharacter(id),
    /** A character's paper portrait for the menus (a canvas), drawn like the walker: ui/round/characters.js. */
    portrait(id) {
      if (LOOKS[id]?.figure) return personPortrait(H.renderer, id); // the 3D kid: rendered from the model
      const [pts, paint] = portrait(id);
      return P2.printCard(pts, { paint, pxPerUnit: 70, maxPx: 160 }).canvas;
    },

    build(nearIds) {
      H.walk.block(game.map.blocks); // the harness's own walk field: only paper-life's critters use it, to roam
      // the ground in three layers (world/ground.js): a soft base from the overview, printed at once; the full ground
      // a tile-sized chunk at a time over it as the tiles round him load; and at his feet, sharper and with more on it
      const sheetMesh = printBase(H, game.map);
      const ppu = groundPpu(SHEET);
      chunks = createGroundDetail(H, game, { sheet: SHEET, mesh: sheetMesh, basePpu: ppu, paper: PALETTE.ground, print: printGroundLayers, ...GROUND_CHUNKS, ppu });
      chunks.update(true, START_GROUND.chunks); // what the first view shows; the rest follows a few a frame
      H.onStep(() => chunks.update());
      detail = createGroundDetail(H, game, { sheet: SHEET, mesh: sheetMesh, basePpu: ppu, paper: PALETTE.ground, print: printGroundLayers });
      if (!new URLSearchParams(location.search).has('nodetail')) { // ?nodetail: without the close-up print, to compare
        detail.update(true, START_GROUND.detail);
        H.onStep(() => detail.update());
      }
      const creatures = [];
      const makePieces = createMakers(H, popup, { onCritter: (h, behaviour) => creatures.push([h, behaviour]) });
      makeFor = (things) => {
        for (const t of things) {
          if (t.kind === 'block') { blocks.set(t.id, t.pts); if (!(t.levels < 3)) tall.add(t.id); } // unknown storeys: a block of five
          else if (t.kind === 'tree') blocks.set(t.id, treeFootprint(t)); // a tree in front of him folds away too
        }
        return makePieces(things);
      };
      const makers = makeFor(game.things);

      // the walker: a small 3D paper model of the chosen character; the game moves him, the harness swings his limbs
      // by his stride. The model sits in a holder, so choosing someone else swaps it in place (setCharacter); inside
      // it, a group that leans with a bike he rides (world/riding.js), whose model goes in there under him
      const holder = new H.THREE.Group();
      const inner = new H.THREE.Group();
      holder.add(inner);
      let doll = createWalker(H, game.character ?? 'local');
      inner.add(doll);
      const hero = popup(null, null, { node: holder, height: 3.1, x: START[0], z: START[1], sway: 0.2, scale: scaleOf('walker') });
      let rideStride = null; // on a bike: his legs go round with the pedals instead
      // in the air (Space, core/movement.js) he tucks his knees and throws his arms up; on a bike the seat does the hop
      H.setHero(hero, { stride: (walked, gait) => {
        const air = game.state.hero.air;
        if (air > 0 && !rideStride) jumpPose(doll, air);
        else (rideStride ?? doll.userData.stride)(walked, gait);
      } });
      riding = createRiding(H, game, { inner, doll: () => doll, setStride: (fn) => { rideStride = fn; } });
      setCharacter = (id) => {
        inner.remove(doll);
        doll.traverse((o) => { o.geometry?.dispose(); });
        doll = createWalker(H, id);
        inner.add(doll);
        riding.reseat();
      };

      presenter = createPresenter(H, makers, { zoom: () => game.state.zoom, radius: game.settings.nearby.radius });
      presenter.start(nearIds, game.settings.nearby.radius);
      trees = createTreeLayer(H, game);
      createCutaway(H, [presenter, trees], blocks, tall);
      createCarLayer(H, game);
      createRouteLayer(H, game); // the way to the spot picked on the big map
      createKerbLayer(H, game); // the surveyed kerbs, standing up
      createStreetPostLayer(H, game); // the city's lamp posts, bollards and road signs

      // cyclists: a few printed riders shared by all, moved to where the game says each frame
      const looks = Array.from({ length: RIDER_LOOKS }, (_, k) => printOnce(H, cyclist(k + 3)));
      riders = game.state.riders.map((r) => {
        const { pts, mat } = looks[r.look % RIDER_LOOKS];
        const hinge = popup(pts, null, { x: r.x, z: r.z, materials: mat, scale: scaleOf('cyclist') });
        hinge.moves = true; // moved every frame (below): its outer group stays live when it settles
        return { r, hinge };
      });

      // other players (a shared game: game.state.others, core/players.js): a paper walker each, of their character,
      // eased toward their latest pose every frame, on a bike when they ride one; hidden when they leave
      const othersShown = new Map(); // id -> { hinge, holder, doll, seat, character, walked, last, heading, x, z, y, name, plate }
      let othersBikes = null; // the bike models' maker, made when someone first rides
      const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const clampA = (v, a) => Math.max(-a, Math.min(a, v));
      const FOLLOW = 12; // 1/s: how quickly a walker catches up with the latest snapshot
      /** Take a departed (or swapped) walker out of the scene and free its GPU resources. */
      const disposeOther = (w) => {
        if (!w) return;
        disposeNameplate(w.plate);
        w.hinge.group.removeFromParent();
        const i = H.hinges.indexOf(w.hinge);
        if (i >= 0) H.hinges.splice(i, 1);
        w.hinge.group.traverse((o) => {
          if (o.isSprite) { o.material?.map?.dispose(); o.material?.dispose(); return; }
          if (!o.isMesh) return;
          if (!o.geometry?.userData?.shared) o.geometry?.dispose();
          for (const m of [].concat(o.material ?? [])) {
            if (!m || m.userData?.shared) continue;
            for (const k of ['map', 'emissiveMap']) m[k]?.dispose();
            m.dispose();
          }
        });
      };
      drawOthers = (dt) => {
        const here = new Set();
        const k = 1 - Math.exp(-Math.max(dt, 0) * FOLLOW);
        for (const o of game.state.others) {
          here.add(o.id);
          let w = othersShown.get(o.id);
          if (!w || w.character !== o.character) {
            if (w) disposeOther(w);
            const holder = new H.THREE.Group();
            const inner = new H.THREE.Group(); // leans with a bike
            holder.add(inner);
            const doll = createWalker(H, o.character);
            inner.add(doll);
            const plate = createNameplate(H, o.name);
            if (plate) holder.add(plate);
            const seat = createSeat((kind) => (othersBikes ??= createBikes3d(H))(kind), { inner, doll: () => doll });
            w = { hinge: popup(null, null, { node: holder, height: 3.1, x: o.x, z: o.z, scale: scaleOf('walker') }), holder, doll, seat, plate, character: o.character, name: o.name ?? '', walked: 0, last: [o.x, o.z], heading: o.heading, x: o.x, z: o.z, y: o.y ?? 0 };
            w.hinge.live = true; // walks and turns every frame: never frozen
            w.hinge.set?.(1);
            othersShown.set(o.id, w);
          }
          if ((o.name ?? '') !== w.name) {
            disposeNameplate(w.plate);
            w.plate = createNameplate(H, o.name);
            if (w.plate) w.holder.add(w.plate);
            w.name = o.name ?? '';
          }
          w.x += (o.x - w.x) * k;
          w.z += (o.z - w.z) * k;
          w.y += ((o.y ?? 0) - w.y) * k;
          w.heading += wrapA(o.heading - w.heading) * k;
          const g = w.hinge.group;
          g.visible = true;
          const moved = Math.hypot(w.x - w.last[0], w.z - w.last[1]);
          w.walked += moved;
          w.last = [w.x, w.z];
          g.position.set(w.x, w.y, w.z);
          w.holder.rotation.y = w.heading;
          // on a bike (their mode): the bike under them, its front and lean guessed from how fast they turn
          const bike = BIKES[o.mode] ? o.mode : null;
          w.seat.set(bike);
          const turning = dt > 0 ? wrapA(o.heading - w.heading) / dt : 0;
          if (bike) w.seat.ride({ moved, pedalling: o.speed > 0.3, steer: clampA(turning * 0.3, 0.5), lean: MOVE_MODES[bike]?.leans ? -clampA(turning * o.speed * 0.025, 0.22) : 0, dt });
          else w.doll.userData.stride?.(w.walked, o.speed > 0.05 ? 1 : 0);
        }
        for (const [id, w] of othersShown) if (!here.has(id)) { disposeOther(w); othersShown.delete(id); }
      };

      if (!H.flags.TEST) startLife(H, creatures);
      createFootsteps(H, game, () => soundOn);
      createBikeSounds(H, game, () => soundOn);
      H.placeHook = (x, z) => game.place(x, z); // __papercraft.place (reviews, captures) moves the game's walker
      H.onRestart(() => game.reset());
    },

    start(step) {
      H.beforeStep((t, dt) => {
        step(dt);
        const h = game.state.hero;
        H.drive({ x: h.x, z: h.z, y: h.y, heading: h.heading, maxSpeed: h.maxSpeed });
        riding?.update(dt);
      });
      H.onStep((t, dt) => { drawOthers(dt); });
      H.onStep(() => {
        for (const { r, hinge } of riders) {
          const g = hinge.group;
          g.position.x = r.x;
          g.position.z = r.z;
          g.scale.x = Math.abs(g.scale.x) * (r.dx >= 0 ? 1 : -1); // printed facing right: flip when riding left
        }
        game.state.view.yaw = H.view.yaw; // the compass turns with the camera
      });
      H.start();
    },

    credit: 'engine after xikhar/papercraft (MIT)',
    hint: 'Gå med piletaster eller WASD, hop med mellemrum · Walk with the arrow keys or WASD, jump with Space',
    // the generic capture hooks (tools/capture.py); the harness's own window.__papercraft has more (moods, walks)
    capture: {
      ready: () => Boolean(window.__papercraft?.ready),
      step: (sec) => window.__papercraft.step(sec),
      restart: () => window.__papercraft.restart(),
    },
    near(changes) { presenter?.update(changes); },
    add(things) { if (presenter) presenter.add(makeFor(things)); trees?.add(things); },
    remove(ids) { for (const id of ids) blocks.delete(id); presenter?.remove(ids); trees?.remove(ids); },
    zoom(mode, opts) { camera.set(mode, opts); },
    // the harness's own place() puts the camera on him at once (it calls game.place again through placeHook: same spot)
    jumped(x, z) { window.__papercraft?.place(x, z); },
    stats: () => ({ ...presenter?.stats(), ground: detail?.stats(), chunks: chunks?.stats() }),
    heights: () => presenter?.heights(),
    pieces: () => presenter?.pieces(),
  };
}
