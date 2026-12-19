/**
 * The asset catalogue: every paper piece the papercraft style draws, each made exactly as the game makes it, with
 * where its code lives. The workbench (workbench.js) lays them out in rows; the asset guide (docs/assets.md) explains
 * how each kind is made.
 *
 * Each entry: { group, name, src, make(ctx, x, z) -> hinge | hinge[] | null, print?() -> [pts, paint] }; print, for a
 * piece drawn as one card, gives its artwork for the flat print sheet (?prints). ctx = { H, popup, piece(thing), tree,
 * tree3d, car, cyclist, bike }: piece(thing) runs the game's own maker (world/build.js) for a made-up thing at (x, z).
 */
import { SPECIES } from '../core/trees.js';
import { placedShape } from '../core/map/shapes.js';
import { CHARACTERS } from '../data/characters.js';
import { KIT_3D } from '../styles/papercraft/pieces/playground3d.js';
import { SPORT } from '../styles/papercraft/pieces/kids.js';
import { SHAPES, CAR_COLOURS, carSide } from '../styles/papercraft/pieces/cars.js';
import { cyclist, bikeRack } from '../styles/papercraft/pieces/street.js';
import { parkBench } from '../styles/papercraft/pieces/props.js';
import { shopfront } from '../styles/papercraft/pieces/shopfront.js';
import { busStop, trafficLight, bin, picnicTable } from '../styles/papercraft/pieces/kids.js';

const P = 'src/styles/papercraft/pieces/';

/** A square-ish footprint (units) with its front edge first, centred on x, its front at z. */
const footprint = (x, z, w, d) => [[x - w / 2, z], [x + w / 2, z], [x + w / 2, z - d], [x - w / 2, z - d]];

export const GROUPS = [
  { id: 'restyle', title: 'Restyle: a car, a bike, the bench and a crow in the look of the 3D trees, beside the paper ones' },
  { id: 'restyle-ground', title: 'Restyle: a strip of street (verge, pavement, kerbs, cycle track, road) in the new look' },
  { id: 'tree-lab', title: 'Tree lab: the new 3D kid, local and linden, beside today\'s paper ones' },
  { id: 'species-autumn', title: 'Every species in 3D, grown: autumn' },
  { id: 'species-summer', title: 'Every species in 3D: summer' },
  { id: 'species-winter', title: 'Every species in 3D: winter' },
  { id: 'people', title: 'Who you walk as' },
  { id: 'walker', title: 'The cyclists' },
  { id: 'bikes', title: 'Bikes to ride: walk up to one and press E' },
  { id: 'trees', title: 'Trees (one per species; the game prints five variants of each)' },
  { id: 'street', title: 'Street furniture' },
  { id: 'signs', title: 'Signs' },
  { id: 'cars', title: 'Parked cars (each kind in two of its colours)' },
  { id: 'play', title: 'Playgrounds and sport' },
  { id: 'cemetery', title: 'Assistens Kirkegård' },
  { id: 'walls', title: 'Walls, fences and hedges' },
  { id: 'squares', title: "The squares' own pieces, from the city's register (core/sites/squares/)" },
  { id: 'buildings', title: 'Buildings and shopfronts' },
  { id: 'landmarks', title: 'Churches and the cemetery\'s buildings, from their shapes (src/data/building-shapes.js)' },
  { id: 'critters', title: 'Critters' },
];

export const CATALOGUE = [
  ...CHARACTERS.map((ch) => ({ group: 'people', id: ch.id, name: ch.en.toLowerCase(), src: `${P}walker.js (LOOKS.${ch.id}) + data/characters.js`, make: (c, x, z) => c.person(ch.id, x, z) })),
  // the walker (the chosen character) stands at the start (bench3d.js): he is the hero, so he can walk among the pieces
  ...[3, 4, 5, 6, 7, 8, 9, 10].map((k) => ({ group: 'walker', name: `cyclist ${k - 2}`, src: `${P}street.js (cyclist)`, make: (c, x, z) => c.cyclist(k, x, z), print: () => cyclist(k) })),

  { group: 'bikes', name: 'bicycle', src: `${P}bikes3d.js (MODELS.bike) + workbench/ride.js`, gap: 1.6, make: (c, x, z) => c.bike('bike', x, z) },
  { group: 'bikes', name: 'Christiania bike', src: `${P}bikes3d.js (MODELS.christiania) + workbench/ride.js`, gap: 2.4, make: (c, x, z) => c.bike('christiania', x, z) },
  { group: 'bikes', name: 'long john', src: 'src/assets/bikes.js (BIKES.longjohn) + workbench/ride.js', gap: 2.8, make: (c, x, z) => c.bike('longjohn', x, z) },
  { group: 'bikes', name: 'short john', src: 'src/assets/bikes.js (BIKES.shortjohn) + workbench/ride.js', gap: 2, make: (c, x, z) => c.bike('shortjohn', x, z) },
  { group: 'bikes', name: 'e-bike', src: 'src/assets/bikes.js (BIKES.ebike) + workbench/ride.js', gap: 1.6, make: (c, x, z) => c.bike('ebike', x, z) },

  // the restyle: one realistic sample of each group beside its paper version, to judge before the rest follow
  { group: 'restyle', name: 'hatchback 3D', src: `${P}real/car.js`, gap: 1.4, make: (c, x, z) => c.realCar('hatchback', 5, x, z) },
  { group: 'restyle', name: 'estate 3D', src: `${P}real/car.js`, gap: 1.4, make: (c, x, z) => c.realCar('estate', 1, x, z) },
  { group: 'restyle', name: 'hatchback (paper, today)', src: `${P}cars.js`, gap: 1.4, make: (c, x, z) => c.car('hatchback', 5, x, z) },
  { group: 'restyle', name: 'bicycle 3D', src: `${P}real/model.js + src/assets/bikes.js`, gap: 1.6, make: (c, x, z) => c.realBike('bike', x, z) },
  { group: 'restyle', name: 'bicycle (paper, today)', src: `${P}model.js`, gap: 1.6, make: (c, x, z) => c.bike('bike', x, z) },
  { group: 'restyle', name: 'Copenhagen bench 3D', src: `${P}real/model.js + src/assets/bench.js`, gap: 1.4, make: (c, x, z) => c.realBench(x, z) },
  { group: 'restyle', name: 'bench (paper, today)', src: `${P}bench3d.js`, gap: 1.4, make: (c, x, z) => c.piece({ kind: 'bench', x, z, yaw: 0, facing: 0.35 }) },
  { group: 'restyle', name: 'hooded crow 3D', src: `${P}real/critters.js`, gap: 0.9, make: (c, x, z) => c.realCrow(x, z) },
  { group: 'restyle', name: 'hooded crow 3D, big', src: `${P}real/critters.js`, gap: 1.6, make: (c, x, z) => c.realCrowBig(x, z) },
  { group: 'restyle', name: 'crow (paper, today)', src: `${P}critters.js`, gap: 0.9, make: (c, x, z) => c.piece({ kind: 'critter', x, z, species: 'crow' }) },
  { group: 'restyle-ground', name: 'street swatch 3D', src: `${P}real/ground-swatch.js`, gap: 9, make: (c, x, z) => c.swatch(x, z) },
  { group: 'tree-lab', name: 'the kid 3D', src: `${P}person3d.js + src/assets/people.js (LOOKS.kid, CHILD)`, gap: 1.2, make: (c, x, z) => c.person3d('kid', x, z) },
  { group: 'tree-lab', name: 'the kid 3D · walking', src: `${P}person3d.js`, gap: 1.2, make: (c, x, z) => c.person3d('kid', x, z, 0.3) },
  { group: 'tree-lab', name: 'the boy (paper, today)', src: `${P}walker.js`, gap: 1.2, make: (c, x, z) => c.person('boy', x, z) },
  { group: 'tree-lab', name: 'the local 3D', src: `${P}person3d.js + src/assets/people.js`, gap: 1.2, make: (c, x, z) => c.person3d('local', x, z) },
  { group: 'tree-lab', name: 'the local 3D · walking', src: `${P}person3d.js`, gap: 1.2, make: (c, x, z) => c.person3d('local', x, z, 0.55) },
  { group: 'tree-lab', name: 'the local (paper, today)', src: `${P}walker.js`, gap: 1.2, make: (c, x, z) => c.person('local', x, z) },
  ...['autumn', 'summer', 'spring', 'winter'].map((season) => ({ group: 'tree-lab', name: `linden 3D · ${season}`, src: `${P}tree3d.js + src/assets/tree-forms.js`, gap: 2.6, make: (c, x, z) => c.tree3d('linden', season, 3, x, z) })),
  ...[2016, 2001, 1980].map((planted, i) => ({ group: 'tree-lab', name: `linden 3D · planted ${planted}`, src: 'core/trees.js (treeSize: its age)', gap: 2.2 + i * 0.6, make: (c, x, z) => c.tree3d('linden', 'autumn', 20 + i, x, z, planted) })),
  { group: 'tree-lab', name: 'linden 3D · another seed', src: `${P}tree3d.js`, gap: 2.6, make: (c, x, z) => c.tree3d('linden', 'autumn', 11, x, z) },
  { group: 'tree-lab', name: 'linden (paper, today)', src: `${P}trees.js`, gap: 1.6, make: (c, x, z) => c.tree('linden', x, z) },
  { group: 'tree-lab', name: 'lamp (5.5 m)', src: `${P}props.js`, make: (c, x, z) => c.piece({ kind: 'lamp', x, z }) },
  ...['autumn', 'summer', 'winter'].flatMap((season) => Object.keys(SPECIES).map((s, i) => ({
    group: `species-${season}`, name: `${s} 3D · ${season}`, src: `${P}tree3d.js + src/assets/tree-forms.js (${s})`,
    gap: Math.max(1.2, SPECIES[s].height * SPECIES[s].crown * 0.2 * 0.85), make: (c, x, z) => c.tree3d(s, season, 5 + i, x, z),
  }))),
  ...Object.keys(SPECIES).map((s) => ({ group: 'trees', name: s, src: `${P}trees.js (LOOK, SHAPE) + core/trees.js`, gap: 1.6, make: (c, x, z) => c.tree(s, x, z) })),

  { group: 'street', name: 'Copenhagen bench (Københavnerbænk)', src: `${P}bench3d.js`, gap: 1.4, make: (c, x, z) => c.piece({ kind: 'bench', x, z, yaw: 0, facing: 0.35 }) },
  { group: 'street', name: 'bench card (no facing known)', src: `${P}props.js (parkBench)`, print: parkBench, make: (c, x, z) => c.piece({ kind: 'bench', x, z, yaw: 0 }) },
  { group: 'street', name: 'lamp', src: `${P}props.js`, make: (c, x, z) => c.piece({ kind: 'lamp', x, z }) },
  { group: 'street', name: 'tap', src: `${P}props.js`, make: (c, x, z) => c.piece({ kind: 'tap', x, z }) },
  { group: 'street', name: 'bin', src: `${P}kids.js (bin)`, print: bin, make: (c, x, z) => c.piece({ kind: 'bin', x, z }) },
  { group: 'street', name: 'bike rack', src: `${P}street.js (bikeRack)`, print: bikeRack, make: (c, x, z) => c.piece({ kind: 'bike-rack', x, z, yaw: 0 }) },
  { group: 'street', name: 'picnic table', src: `${P}kids.js (picnicTable)`, print: picnicTable, make: (c, x, z) => c.piece({ kind: 'picnic-table', x, z, yaw: 0 }) },
  { group: 'street', name: 'bus stop', src: `${P}kids.js (busStop)`, gap: 1.6, print: busStop, make: (c, x, z) => c.piece({ kind: 'bus-stop', x, z, yaw: 0 }) },
  { group: 'street', name: 'traffic light', src: `${P}kids.js (trafficLight)`, print: trafficLight, make: (c, x, z) => c.piece({ kind: 'traffic-light', x, z }) },
  { group: 'street', name: 'flagpole', src: `${P}kids.js (flagpole)`, make: (c, x, z) => c.piece({ kind: 'flagpole', x, z }) },

  { group: 'signs', name: 'corner sign', src: `${P}signs.js`, gap: 1.4, make: (c, x, z) => c.piece({ kind: 'corner-sign', x, z, names: ['Kapelvej', 'Jagtvej'] }) },
  { group: 'signs', name: 'crossing sign', src: `${P}kids.js (crossingSign)`, make: (c, x, z) => c.piece({ kind: 'crossing', x: x - 1.5, z, angle: 0, length: 2.4, signals: false }) },
  { group: 'signs', name: 'fingerpost', src: `${P}landmarks.js (fingerpost)`, gap: 2, make: (c, x, z) => c.piece({ kind: 'fingerpost', x, z, arms: [{ name: 'Søerne', dx: 1, metres: 600 }, { name: 'Superkilen', dx: -1, metres: 1300 }] }) },
  { group: 'signs', name: 'landmark flag', src: `${P}landmarks.js (flag)`, make: (c, x, z) => c.piece({ kind: 'flag', x, z, color: '#c4523a' }) },

  ...Object.keys(SHAPES).flatMap((shape, k) => (SHAPES[shape].van ? [0, 4] : [k + 2, (k * 3 + 5) % 9]).map((ci, n) => ({
    group: 'cars', name: `${shape}${n ? ' ' : ''}${n ? '2' : ''}`, src: `${P}cars.js (SHAPES) + world/cars.js`, make: (c, x, z) => c.car(shape, ci, x, z), print: () => carSide(CAR_COLOURS[ci], SHAPES[shape], ci) }))),

  ...KIT_3D.map((k) => ({ group: 'play', name: k, src: `${P}playground3d.js (MODELS.${k})`, gap: ({ galleon: 4.6, 'plane-nose': 3, 'plane-wing': 2.8, 'plane-tail': 2.2, hill: 2.8, tent: 2.2 })[k] ?? 1.4, make: (c, x, z) => c.piece({ kind: 'playground', x, z, equipment: k, yaw: 0 }) })),
  ...Object.keys(SPORT).map((k) => ({ group: 'play', name: k, src: `${P}kids.js (SPORT)`, gap: 1.4, make: (c, x, z) => c.piece({ kind: 'sport-kit', x, z, equipment: k, yaw: 0 }) })),

  ...[0, 1, 2, 3, 4, 5].map((v) => ({ group: 'cemetery', name: `grave ${v + 1}`, src: `${P}graves.js (createPlotPrints)`, make: (c, x, z) => c.piece({ kind: 'grave', x, z, variant: v, size: 1 }) })),
  { group: 'cemetery', name: 'notable grave', src: `${P}graves.js (notableGrave)`, make: (c, x, z) => c.piece({ kind: 'notable-grave', x, z, index: 3, tall: false }) },
  { group: 'cemetery', name: 'notable, tall', src: `${P}graves.js (notableGrave)`, make: (c, x, z) => c.piece({ kind: 'notable-grave', x, z, index: 5, tall: true }) },
  { group: 'cemetery', name: 'chapel', src: `${P}chapel.js`, gap: 5, make: (c, x, z) => c.piece({ kind: 'chapel', x, z, yaw: 0 }) },
  { group: 'cemetery', name: 'shed', src: `${P}props.js (shed)`, gap: 3, make: (c, x, z) => c.piece({ kind: 'shed', x, z, pts: footprint(x, z, 3, 2) }) },

  { group: 'squares', name: 'grill'.replace(/'/g, '’'), src: `${P}real/fixtures.js (grill)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'grill', x, z, yaw: 0 }) },
  { group: 'squares', name: 'drinking fountain'.replace(/'/g, '’'), src: `${P}real/fixtures.js (drinking)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'drinking', x, z, yaw: 0 }) },
  { group: 'squares', name: 'lifebuoy post'.replace(/'/g, '’'), src: `${P}real/fixtures.js (lifebuoy)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'lifebuoy', x, z, yaw: 0 }) },
  { group: 'squares', name: 'trellis'.replace(/'/g, '’'), src: `${P}real/fixtures.js (trellis)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'trellis', x, z, yaw: 0 }) },
  { group: 'squares', name: 'boulder'.replace(/'/g, '’'), src: `${P}real/fixtures.js (stone)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'stone', x, z, yaw: 0 }) },
  { group: 'squares', name: 'plinth seat'.replace(/'/g, '’'), src: `${P}real/fixtures.js (plinth)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'plinth', x, z, yaw: 0 }) },
  { group: 'squares', name: 'public toilet'.replace(/'/g, '’'), src: `${P}real/fixtures.js (toilet)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'toilet', x, z, yaw: 0 }) },
  { group: 'squares', name: 'recycling bins'.replace(/'/g, '’'), src: `${P}real/fixtures.js (recycling)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'recycling', x, z, yaw: 0 }) },
  { group: 'squares', name: 'charging post'.replace(/'/g, '’'), src: `${P}real/fixtures.js (charge)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'charge', x, z, yaw: 0 }) },
  { group: 'squares', name: 'palm (Den Sorte Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (palm)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'palm', x, z, yaw: 0 }) },
  { group: 'squares', name: 'fountain'.replace(/'/g, '’'), src: `${P}real/fixtures.js (fountain)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'fountain', x, z, yaw: 0 }) },
  { group: 'squares', name: 'star fountain (Den Sorte Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (star-fountain)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'star-fountain', x, z, yaw: 0 }) },
  { group: 'squares', name: 'Huset, der regner (Sankt Hans Torv)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (rain-house)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'rain-house', x, z, yaw: 0 }) },
  { group: 'squares', name: 'statue'.replace(/'/g, '’'), src: `${P}real/fixtures.js (statue)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'statue', x, z, yaw: 0 }) },
  { group: 'squares', name: 'bust (Lyngsies Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (bust)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'bust', x, z, yaw: 0 }) },
  { group: 'squares', name: 'Nilen / Tiberen (Søtorvet)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (reclining)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'reclining', x, z, yaw: 0 }) },
  { group: 'squares', name: 'Buksetrold (Balders Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (troll)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'troll', x, z, yaw: 0 }) },
  { group: 'squares', name: 'Stort blad (Lyngsies Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (leaf)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'leaf', x, z, yaw: 0 }) },
  { group: 'squares', name: 'figure (Blågårds Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (figure-pillar)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'figure-pillar', x, z, yaw: 0 }) },
  { group: 'squares', name: 'Farvel til våbnene (Aksel Larsens Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (abstract)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'abstract', x, z, yaw: 0 }) },
  { group: 'squares', name: 'plaque (Mimers Plads)'.replace(/'/g, '’'), src: `${P}real/fixtures.js (plaque)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'plaque', x, z, yaw: 0 }) },
  { group: 'squares', name: 'shelter'.replace(/'/g, '’'), src: `${P}real/fixtures.js (shelter)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'shelter', x, z, yaw: 0, w: 2.4, d: 1.6 }) },
  { group: 'squares', name: 'pergola'.replace(/'/g, '’'), src: `${P}real/fixtures.js (pergola)`, gap: 3.4, make: (c, x, z) => c.piece({ kind: 'fixture', model: 'pergola', x, z, yaw: 0, w: 2.4, d: 1.6 }) },
  { group: 'walls', name: 'cemetery wall', src: `${P}real/walls.js (realWall)`, gap: 3, make: (c, x, z) => c.piece({ kind: 'wall', wall: 'wall', x, z, a: [x - 2.5, z], b: [x + 2.5, z] }) },
  { group: 'walls', name: 'gate post', src: `${P}real/walls.js (realGatePost)`, make: (c, x, z) => c.piece({ kind: 'gate-post', x, z }) },
  { group: 'walls', name: 'hedge', src: `${P}real/walls.js (realHedge)`, gap: 3, make: (c, x, z) => c.piece({ kind: 'wall', wall: 'hedge', x, z, a: [x - 2.5, z], b: [x + 2.5, z] }) },
  ...['fence', 'hedge', 'wall'].map((s) => ({ group: 'walls', name: `yard ${s}`, src: `${P}real/walls.js`, gap: 3, make: (c, x, z) => c.piece({ kind: 'fence', style: s, x, z, a: [x - 2.5, z], b: [x + 2.5, z] }) })),

  ...[2, 5].map((levels) => ({ group: 'buildings', name: `block, ${levels} storeys`, src: `${P}buildings.js (apartmentBlock)`, gap: 6, make: (c, x, z) => c.piece({ kind: 'block', x, z, buildingId: `bench-${levels}`, levels, pts: footprint(x, z, 9, 6) }) })),
  ...[['food', 'Bageri'], ['food', 'Café Nørre'], ['shop', 'Cykler'], ['shop', 'Genbrug'], ['school', 'Skole'], ['culture', 'Bibliotek'], ['culture', 'Boghandel'], ['everyday', 'Netto'], ['everyday', 'Kiosk']].map(([g, name], k) => ({
    group: 'buildings', name: `shopfront: ${name}`, src: `${P}shopfront.js`, gap: 1.4 + (k % 3) * 0.5,
    make: (c, x, z) => { const w = 1.6 + (k % 3) * 0.5; return c.piece({ kind: 'shopfront', x, z, yaw: 0, a: [x - w / 2, z], b: [x + w / 2, z], height: 1, name, group: g }); },
    print: () => { const w = 1.6 + (k % 3) * 0.5; return shopfront({ a: [0, 0], b: [w, 0], height: 1, name, group: g }); } })),
  ...['school', 'kindergarten'].map((use) => ({ group: 'buildings', name: use, src: `${P}buildings.js (apartmentBlock, school look)`, gap: 7, make: (c, x, z) => c.piece({ kind: 'block', x, z, buildingId: `bench-${use}`, levels: use === 'school' ? 4 : 1, use, useName: use === 'school' ? 'Nørrebro Park Skole' : null, pts: footprint(x, z, 12, 5) }) })),
  // the landmark buildings from their hand-kept shapes (data/building-shapes.js), each turned to face the bench
  ...['hellig-kors', 'brorsons', 'simeons', 'anna'].map((id) => ({
    group: 'landmarks', name: placedShape(id).name, src: `${P}architecture.js + src/data/building-shapes.js`, gap: 13,
    make: (c, x, z) => c.piece({ kind: 'church', x, z, landmarkId: id, name: placedShape(id).name, shape: { ...placedShape(id), x, z: z - 5, angle: 0 } }),
  })),
  ...['assistens-chapel', 'assistens-office', 'von-scholten'].map((id) => ({
    group: 'landmarks', name: placedShape(id).name, src: `${P}architecture.js + src/data/building-shapes.js`, gap: 8,
    make: (c, x, z) => c.piece({ kind: id === 'assistens-chapel' ? 'chapel' : 'shed', x, z, shape: { ...placedShape(id), x, z: z - 3, angle: 0 }, pts: footprint(x, z, 3, 2) }),
  })),
  { group: 'buildings', name: 'church (no shape: the fallback)', src: `${P}landmarks.js (church)`, gap: 8, make: (c, x, z) => c.piece({ kind: 'church', x, z, landmarkId: 'bench', name: 'Kirke', pts: footprint(x + 1, z, 7, 4), tower: [x - 3.4, z - 2] }) },

  { group: 'critters', name: 'crow', src: `${P}critters.js`, make: (c, x, z) => c.piece({ kind: 'critter', x, z, species: 'crow' }) },
  { group: 'critters', name: 'squirrel', src: `${P}critters.js`, make: (c, x, z) => c.piece({ kind: 'critter', x, z, species: 'squirrel' }) },
];
