/**
 * Paper pieces for the game's things (core/world.js). createMakers gives, for every thing, a maker: a function that
 * builds its paper piece(s) when the presenter first needs them. Prints shared by many pieces (tree variants, grave
 * plots, benches, lamps, playground kit) are made once, up front.
 */
import { TOY, SCALE } from '../../../config.js';
import { scaleOf, WALL_HEIGHT, HEDGE_HEIGHT, GATE_POST_SCALE } from '../settings.js';
import { createPlotPrints, notableGrave } from '../pieces/graves.js';
import { realWall, realHedge, realFence, realGatePost } from '../pieces/real/walls.js';
import { createFixtures } from '../pieces/real/fixtures.js';
import { chapelFold } from '../pieces/chapel.js';
import { townhouse } from '../pieces/townhouses.js';
import { BUILDING_LOOKS } from '../../../data/building-looks.js';
import { createPropPrints, shed } from '../pieces/props.js';
import { crow, squirrel } from '../pieces/critters.js';
import { apartmentBlock } from '../pieces/buildings.js';
import { createKit3d } from '../pieces/playground3d.js';
import { createBikes3d } from '../pieces/bikes3d.js';
import { mergeByMaterial } from '../pieces/merge.js';
import { createBench3d, BENCH_SCALE } from '../pieces/bench3d.js';
import { DRAWS } from '../kinds.js';
import { bikeRack } from '../pieces/street.js';
import { church, flag, fingerpost } from '../pieces/landmarks.js';
import { shapedBuilding } from '../pieces/architecture.js';
import { cornerSign } from '../pieces/signs.js';
import { playPin } from '../pieces/play-pin.js';
import { shopfront, onFoldedFacade } from '../pieces/shopfront.js';
import { neonSign } from '../pieces/neon.js';
import { SPORT, flagpole, trafficLight, busStop, crossingSign, bin, picnicTable } from '../pieces/kids.js';
import { printOnce } from './popup.js';
import { getImage } from '../../../assets/images.js';


const WALL = { h: WALL_HEIGHT, t: 0.5 };
const HEDGE = { h: HEDGE_HEIGHT, t: 0.6 };
const S = Object.fromEntries(['bench', 'bikeRack', 'tap', 'lamp', 'sign', 'fingerpost', 'grave', 'notableGrave', 'playground', 'critter', 'tree', 'shed', 'chapel',
  'goal', 'hoop', 'table', 'ramp', 'flagpole', 'trafficLight', 'busStop', 'crossingSign', 'bin', 'picnic', 'neonSign'].map((k) => [k, scaleOf(k)]));
/** Fences, hedges and walls round playgrounds and yards: true height (units) and thickness. */
const YARD = { fence: { h: TOY.heights.fence * SCALE, t: 0.08 }, hedge: { h: TOY.heights.yardHedge * SCALE, t: 0.3 }, wall: { h: TOY.heights.yardWall * SCALE, t: 0.2 } };
/** Kinds that are constructions (folds): hidden at once when far, not folded flat. */
const CONSTRUCTIONS = new Set(['chapel', 'shed', 'wall', 'gate-post', 'block', 'church']);

/**
 * @param onCritter (hinge, behaviour) for each crow or squirrel built (paper-life animates them)
 * @returns makersFor(things) -> Map id -> { x, z, node, eager, make }: call it for the things at the start, and again
 *          for the things of every tile that loads later
 */
export function createMakers(H, popup, { onCritter }) {
  const props = createPropPrints(H);
  const plotPrints = createPlotPrints(H);
  const kit3d = createKit3d(H);
  const bikes3d = createBikes3d(H);
  const bench3d = createBench3d(H);
  const sport = Object.fromEntries(Object.entries(SPORT).map(([kind, make]) => [kind, printOnce(H, make())]));
  const shared = Object.fromEntries(Object.entries({ flagpole, trafficLight, busStop, crossingSign, bin, picnicTable }).map(([k, make]) => [k, printOnce(H, make())]));
  const stand = (p, t, scale, yaw = t.yaw ?? 0) => popup(p.pts, null, { x: t.x, z: t.z, materials: p.mat, scale, yaw });
  const rack = printOnce(H, bikeRack());
  const pins = {}; // play-pin prints by kind, made when first needed
  const neons = {}; // neon sign prints by sign, made when first needed
  const fixture = createFixtures(H, popup); // the squares' own things (pieces/real/fixtures.js)

  const piece = {
    // the chapel, the cemetery office and the mausoleum from their hand-kept shapes (data/building-shapes.js), true height
    chapel: (t) => (t.shape ? shapedBuilding(H, popup, t.shape, { k: 1 })
      : popup(null, null, { node: chapelFold(H), height: 6.2, x: t.x, z: t.z, yaw: t.yaw, level: true, solid: 3.2, scale: S.chapel })),
    shed: (t) => (t.shape ? shapedBuilding(H, popup, t.shape, { k: 1 }) : shed(H, popup, t.pts, S.shed)),
    // walls, hedges and gate posts, solid in the look of the 3D trees (pieces/real/walls.js)
    wall: (t) => (t.wall === 'hedge'
      ? realHedge(H, popup, [t.a, t.b], { h: HEDGE.h, t: HEDGE.t })
      : realWall(H, popup, [t.a, t.b], { h: WALL.h, t: WALL.t })),
    'gate-post': (t) => realGatePost(H, popup, t.x, t.z, GATE_POST_SCALE),
    tree: () => null, // all the trees are drawn together, as instances (world/trees.js)
    grave: (t) => {
      const v = plotPrints[t.variant % plotPrints.length];
      return popup(v.pts, null, { x: t.x, z: t.z, materials: v.mat, scale: S.grave * t.size, solid: 0.45 });
    },
    'notable-grave': (t) => popup(...notableGrave(t.index, t.tall), { x: t.x, z: t.z, scale: S.notableGrave, solid: 0.7 }),
    // the Copenhagen bench, in 3D, facing the way it really faces (core/plan/benches.js); a card where no facing is known
    bench: (t) => (t.facing === undefined || getImage('bench')
      ? popup(props.bench.pts, null, { x: t.x, z: t.z, materials: props.bench.mat, scale: S.bench, yaw: t.facing ?? t.yaw ?? 0, solid: 0.5 })
      : popup(null, null, { node: bench3d(), height: 0.9, x: t.x, z: t.z, yaw: t.facing, level: true, scale: BENCH_SCALE })),
    lamp: (t) => popup(props.lamp.pts, null, { x: t.x, z: t.z, materials: props.lamp.mat, scale: S.lamp, solid: 0.2 }),
    tap: (t) => popup(...props.tap, { x: t.x, z: t.z, scale: S.tap, solid: 0.3 }),
    critter: (t) => {
      const squirrelling = t.species === 'squirrel';
      const h = popup(...(squirrelling ? squirrel() : crow()), { x: t.x, z: t.z, scale: S.critter * (squirrelling ? 1.1 : 1) });
      h.live = true; // it roams and pecks (paper life): never frozen
      onCritter(h, squirrelling ? 'shy' : 'peck');
      return h;
    },
    // a block is a town house in the poster style (pieces/townhouses.js): at its measured height, roof and storeys
    // where the building pipeline has it (else the game's guess from its storeys: record.guessed), painted its look
    // (a hand-kept one, data/building-looks.js, or the game's: t.look); schools and kindergartens keep their own
    block: (t) => {
      const school = () => apartmentBlock(H, popup, { id: t.buildingId, pts: t.pts, levels: t.levels, use: t.use, name: t.useName });
      if (t.use && (!t.record || t.record.guessed)) return school();
      return townhouse(H, popup, t, BUILDING_LOOKS[t.buildingId] ?? t.look, t.record) ?? school();
    },
    // playground equipment: small 3D paper models (pieces/playground3d.js), so a child knows a slide from any side
    playground: (t) => popup(null, null, { node: kit3d(t.equipment), height: 1, x: t.x, z: t.z, yaw: t.yaw ?? 0, level: true }),
    'sport-kit': (t) => stand(sport[t.equipment], t, S[t.equipment]),
    flagpole: (t) => stand(shared.flagpole, t, S.flagpole, 0.3),
    'traffic-light': (t) => stand(shared.trafficLight, t, S.trafficLight, 0),
    'bus-stop': (t) => stand(shared.busStop, t, S.busStop),
    bin: (t) => stand(shared.bin, t, S.bin, 0),
    // a neon sign high on its pole (the Red Square's): one print per sign, turned to face the camera a little
    // a square's own thing: a fountain, a statue, a grill, a palm... (core/sites/squares/)
    fixture: (t) => fixture(t),
    'neon-sign': (t) => stand((neons[t.sign] ??= printOnce(H, neonSign(t.sign))), t, S.neonSign, t.yaw ?? 0),
    'picnic-table': (t) => stand(shared.picnicTable, t, S.picnic),
    // a crossing is paint, printed on the ground (ground-neighbourhood.js); without lights it gets a blue sign at the kerb
    crossing: (t) => (t.signals ? null : stand(shared.crossingSign, {
      x: t.x + Math.cos(t.angle) * (t.length / 2 + 0.3), z: t.z + Math.sin(t.angle) * (t.length / 2 + 0.3),
    }, S.crossingSign, 0)),
    fence: (t) => {
      const y = YARD[t.style] ?? YARD.fence;
      if (t.style === 'hedge') return realHedge(H, popup, [t.a, t.b], { h: y.h, t: y.t });
      if (t.style === 'wall') return realWall(H, popup, [t.a, t.b], { h: y.h, t: y.t, colour: '#b0603f', coping: '#8a8580', kind: 'brick' });
      return realFence(H, popup, [t.a, t.b], { h: y.h });
    },
    // a parked car: a little paper car copied from its colour's template (from afar it is printed on the street too)
    car: () => null, // all the cars are drawn together, as instances (world/cars.js)
    // the city's lamp posts, bollards and road signs: drawn together, as instances (world/street-posts.js)
    'street-lamp': () => null,
    bollard: () => null,
    'road-sign': () => null,
    // a bike to ride (core/rides.js): the 3D paper model the walker rides (pieces/bikes3d.js), parked on its stand
    // parked, it stands still: its cards merged by material (the one he rides is its own model, with moving parts)
    bike: (t) => popup(null, null, { node: mergeByMaterial(bikes3d(t.bike)), height: 3.1, x: t.x, z: t.z, yaw: t.heading, scale: scaleOf('walker') }),
    'bike-rack': (t) => popup(rack.pts, null, { x: t.x, z: t.z, materials: rack.mat, scale: S.bikeRack, yaw: t.yaw ?? 0, solid: 0.6 }),
    // a church from its shape (nave, transepts, chancel, tower and spire fitted to its footprint), taller than life
    church: (t) => (t.shape ? shapedBuilding(H, popup, t.shape, { k: TOY.landmark })
      : church(H, popup, { id: t.landmarkId, pts: t.pts, tower: t.tower, name: t.name })),
    flag: (t) => popup(...flag(t.color), { x: t.x, z: t.z, scale: TOY.landmark * 0.8, yaw: 0.05, sway: 0.15 }),
    // a play place's marker: one print per kind, shared; it sways a little, like a sign in the wind
    'play-pin': (t) => { const p = (pins[t.playKind] ??= printOnce(H, playPin(t.playKind))); return popup(p.pts, null, { x: t.x, z: t.z, yaw: 0, scale: S.sign * 1.15, materials: p.mat, sway: 0.08 }); },
    'corner-sign': (t) => popup(...cornerSign(t.names), { x: t.x, z: t.z, yaw: 0, scale: S.sign, solid: 0.15 }),
    shopfront: (t) => {
      const at = onFoldedFacade(t);
      return popup(...shopfront(t), { x: at.x, z: at.z, yaw: at.yaw });
    },
    fingerpost: (t) => popup(...fingerpost(t.arms.map((a) => ({ label: `${a.name} ${a.metres} m`, dx: a.dx }))), { x: t.x, z: t.z, yaw: 0, scale: S.fingerpost, solid: 0.2 }),
  };

  // a kind with no piece of its own is drawn by its category (core/kinds.js): a block if it has a footprint, a tree,
  // or a small coloured flag on a post for everything else
  const MARKER = { landmark: '#c4523a', barrier: '#d9a94a', monument: '#8c877d', prop: '#5a6470', animal: '#2f2d2e', sign: '#2e241c', place: '#d6452f', building: '#c9a283' };
  const byCategory = (t) => {
    if (t.category === 'building' && t.pts) return piece.block({ ...t, buildingId: t.id });
    return popup(...flag(MARKER[t.category] ?? '#2e241c'), { x: t.x, z: t.z, scale: S.sign * 0.5, yaw: 0.05 });
  };
  for (const k of Object.keys(piece)) if (!DRAWS.has(k)) console.warn(`papercraft: piece "${k}" is missing from kinds.js`);

  return (things) => {
    const makers = new Map();
    for (const t of things) {
      const make = piece[t.kind] ?? byCategory;
      makers.set(t.id, { kind: t.kind, category: t.category, x: t.x, z: t.z, node: CONSTRUCTIONS.has(t.kind), eager: t.kind === 'critter', make: () => make(t) });
    }
    return makers;
  };
}
