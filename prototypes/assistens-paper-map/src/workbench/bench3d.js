/**
 * The workbench in 3D: the shown pieces standing on a small printed sheet, made by the game's own code, under the
 * game's light and lens, with the walker among them for scale (WASD walks him; Z steps through the game's zooms; E gets
 * him on and off a bike: ride.js).
 */
import { createEngine } from '../engine/engine.js';
import { PALETTE, LENS, scaleOf } from '../styles/papercraft/settings.js';
import { createPopup, printOnce } from '../styles/papercraft/world/popup.js';
import { createMakers } from '../styles/papercraft/world/build.js';
import { createCamera } from '../styles/papercraft/world/camera.js';
import { createTreePrints } from '../styles/papercraft/pieces/trees.js';
import { buildTree3d } from '../styles/papercraft/pieces/tree3d.js';
import { SPECIES, treeSize } from '../core/trees.js';
import { createCarTemplates } from '../styles/papercraft/pieces/cars.js';
import { createWalker } from '../styles/papercraft/pieces/walker.js';
import { createPerson3d } from '../styles/papercraft/pieces/person3d.js';
import { cyclist } from '../styles/papercraft/pieces/street.js';
import { createBikes3d } from '../styles/papercraft/pieces/bikes3d.js';
import { attachRide } from './ride.js';
import { createRealBuilder } from '../styles/papercraft/pieces/real/model.js';
import { createRealCarTemplates } from '../styles/papercraft/pieces/real/car.js';
import { crow3d } from '../styles/papercraft/pieces/real/critters.js';
import { groundSwatch } from '../styles/papercraft/pieces/real/ground-swatch.js';
import { BIKES } from '../assets/bikes.js';
import { COPENHAGEN_BENCH } from '../assets/bench.js';
import { BENCH_SCALE } from '../styles/papercraft/pieces/bench3d.js';
import { WALK, ZOOM_ORDER, SCALE } from '../config.js';

const LABEL_FONT = 'Georgia, serif';
const CAR_TURN = 0.35; // radians: parked cars stand a little turned, so their side and top both show

/** @param view from layout(): { shown, groups, spots, bounds }; whole: everything is shown (start further out) */
export function showBench({ groups, spots, bounds: shownBounds }, { whole }) {
  let bounds = shownBounds;
  const first = spots[0] ?? { x: 4, z: 0, e: {} };
  // one piece alone: a close look, nearer and lower than the game's street zoom (further back for a building)
  const single = spots.length === 1;
  const big = (first.e.gap ?? 0) >= 3;
  if (single) LENS.piece = { dist: big ? 16 : (first.e.group === 'trees' || first.e.group === 'tree-lab') ? 11 : 6, pitch: big ? 32 : 24, pitchMin: 8, pitchMax: 60, haze: [60, 160], blur: { focusBand: 1.5, ramp: 1, maxBlur: 1.5 } };
  // the bike lab (only the bikes): room to ride round them, and he starts beside the first bike, ready to get on
  const bikeLab = spots.length > 0 && spots.every((s) => s.e.group === 'bikes');
  if (bikeLab) bounds = { x0: bounds.x0 - 14, x1: bounds.x1 + 14, z0: bounds.z0 - 12, z1: bounds.z1 + 12 };
  const zoom0 = single ? 'piece' : whole ? 'neighbourhood' : bikeLab ? 'close' : 'street';
  const start = bikeLab ? [first.x - 0.4, first.z + 0.7] : [first.x - 0.9 - (first.e.gap ?? 0) / 2, first.z + 1.3]; // the walker: just in front of the first piece

  const H = createEngine({
    ground: PALETTE.ground,
    mood: 'golden',
    play: true,
    lens: { highlightBoost: 0 },
    view: { pitch: LENS[zoom0].pitch, dist: LENS[zoom0].dist, target: [first.x, 0.6, first.z], follow: [0, 0] },
    bounds,
    walkArea: { ...bounds },
    focus: [first.x, 0.5, first.z],
    walkSpeed: WALK.speed,
    runFactor: WALK.runFactor,
    heroHeight: WALK.heroHeight,
  });
  H.flags.QUIET_FOLDS = true;
  H.flags.NO_CLICK_FOLD = true;
  const camera = createCamera(H, zoom0);
  let zoom = zoom0;
  addEventListener('keydown', (e) => {
    if (e.key !== 'z' && e.key !== 'Z') return;
    const order = single ? ['piece', ...ZOOM_ORDER] : ZOOM_ORDER;
    zoom = order[(order.indexOf(zoom) + 1) % order.length];
    camera.set(zoom);
  });

  printSheet(H, groups, spots, bounds);
  const ctx = makeContext(H);
  const person = single && first.e.group === 'people' ? first.e.id : null;
  const lab = ['tree-lab', 'restyle', 'restyle-ground'].includes(first.e.group) || first.e.group?.startsWith('species-'); // the tree lab: walk as the new 3D person among the 3D trees
  const doll = lab || bikeLab ? createPerson3d('kid') : createWalker(H, person ?? 'local');
  const at = person ? [first.x, first.z] : start;
  // his popup holds a rig (the harness turns and tips it) with an inner group that leans with a bike he rides
  const rig = new H.THREE.Group();
  const inner = new H.THREE.Group();
  rig.add(inner);
  inner.add(doll);
  H.setHero(ctx.popup(null, null, { node: rig, height: 3.1, x: at[0], z: at[1], sway: 0.2, scale: scaleOf('walker') }), { stride: doll.userData.stride });
  if (person) doll.rotation.y = 0; // facing +z: toward the camera

  spots.forEach((s, i) => {
    if (person) return; // the walker is the piece
    try {
      for (const h of [].concat(s.e.make(ctx, s.x, s.z) ?? [])) h.set?.(1, 0.3 + (i % 40) * 0.03); // rise, in a wave
    } catch (err) {
      console.error(`workbench: ${s.e.name} could not be made`, err);
    }
  });
  if (!person) attachRide(H, { rig, inner, doll, scale: scaleOf('walker') }, ctx.bikes);
  H.start();
  return H;
}

/** The sheet: a pale strip under each row, the group's title and every piece's name. */
function printSheet(H, groups, spots, bounds) {
  H.printGround(({ g, X, Z, ppu }) => {
    for (const grp of groups) {
      g.fillStyle = 'rgba(255, 250, 238, 0.35)';
      g.fillRect(X(bounds.x0 + 2), Z(grp.z - 2.2), (bounds.x1 - bounds.x0 - 4) * ppu, 4.4 * ppu);
      g.fillStyle = '#4a3f33';
      g.font = `bold ${0.9 * ppu}px ${LABEL_FONT}`;
      g.fillText(grp.title, X(bounds.x0 + 2.4), Z(grp.z - 2.6));
    }
    g.font = `${0.42 * ppu}px ${LABEL_FONT}`;
    g.textAlign = 'center';
    g.fillStyle = '#3a3128';
    for (const s of spots) g.fillText(s.e.name, X(s.x), Z(s.z + 1.6));
  }, { ppu: 24 });
}

/** What catalogue entries build with (catalogue.js): the game's makers, and the pieces the game draws as instances. */
function makeContext(H) {
  const popup = createPopup(H);
  const makers = createMakers(H, popup, { onCritter: () => {} });
  const treeVariant = createTreePrints(H);
  const cars = createCarTemplates(H);
  const riders = new Map();
  const bikeModels = createBikes3d(H);
  const bikes = [];
  const real = createRealBuilder();
  const realCars = createRealCarTemplates();
  let n = 0;
  return {
    H,
    popup,
    piece(thing) {
      const t = { id: `workbench-${n++}`, category: 'prop', ...thing };
      return makers([t]).get(t.id).make();
    },
    tree(species, x, z) { // world/trees.js instances these same crosses
      const v = treeVariant(species, 0);
      return popup(v.pts, null, { x, z, materials: v.mat, cross: true, scale: scaleOf('tree') });
    },
    tree3d(species, season, seed, x, z, planted = null) { // the new 3D tree (pieces/tree3d.js): grown, or at its age
      const size = planted ? treeSize(species, null, planted, Math.random) : 1;
      const tree = buildTree3d({ species, seed, season, height: SPECIES[species].height * size * SCALE });
      tree.position.set(x, 0, z);
      tree.rotation.y = seed;
      H.scene.add(tree);
      return null;
    },
    car(shape, ci, x, z) { // as world/cars.js places its templates
      const car = cars.get(cars.looks.findIndex((l) => l.shape === shape && l.ci === ci)).clone();
      car.position.set(x, 0.02, z);
      car.rotation.y = CAR_TURN;
      car.scale.setScalar(0.93);
      H.scene.add(car);
      return null;
    },
    person3d(id, x, z, walked = null) { // the new 3D person (pieces/person3d.js): standing, or caught mid-stride
      const doll = createPerson3d(id);
      doll.rotation.y = 0.5;
      if (walked !== null) doll.userData.stride(walked, 1);
      return popup(null, null, { node: doll, height: 3.1, x, z, scale: scaleOf('walker') });
    },
    person(id, x, z) { // a character standing still, as the game builds the walker
      const doll = createWalker(H, id);
      doll.rotation.y = 0.5;
      return popup(null, null, { node: doll, height: 3.1, x, z, scale: scaleOf('walker') });
    },
    bikes,
    bike(kind, x, z) { // a bike to ride (ride.js): its model in a popup at the walker's scale, parked a little turned
      const model = bikeModels(kind);
      const hinge = popup(null, null, { node: model, height: 3.1, x, z, yaw: 1.1, scale: scaleOf('walker') });
      bikes.push({ kind, hinge, model });
      return hinge;
    },
    // the realistic pieces (pieces/real/), beside their paper versions: the restyle to the look of the 3D trees
    realCar(shape, ci, x, z) {
      const car = realCars.get(realCars.looks.findIndex((l) => l.shape === shape && l.ci === ci)).clone();
      car.position.set(x, 0.02, z);
      car.rotation.y = CAR_TURN;
      car.scale.setScalar(0.93);
      H.scene.add(car);
      return null;
    },
    realBike(kind, x, z) {
      const model = real(BIKES[kind]);
      const hinge = popup(null, null, { node: model, height: 3.1, x, z, yaw: 1.1, scale: scaleOf('walker') });
      bikes.push({ kind, hinge, model });
      return hinge;
    },
    realBench(x, z) { return popup(null, null, { node: real(COPENHAGEN_BENCH), height: 0.9, x, z, yaw: 0.35, level: true, scale: BENCH_SCALE }); },
    realCrow(x, z) { return popup(null, null, { node: crow3d(), height: 1, x, z, yaw: 0.6, scale: scaleOf('critter') }); },
    realCrowBig(x, z) { const c = crow3d(); c.scale.setScalar(2.5); c.position.set(x, 0, z); c.rotation.y = -0.9; H.scene.add(c); return null; },
    swatch(x, z) { const g = groundSwatch(8); g.position.set(x, 0.002, z); H.scene.add(g); return null; },
    cyclist(look, x, z) {
      if (!riders.has(look)) riders.set(look, printOnce(H, cyclist(look)));
      const p = riders.get(look);
      return popup(p.pts, null, { x, z, materials: p.mat, scale: scaleOf('cyclist') });
    },
  };
}
