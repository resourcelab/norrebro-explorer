/**
 * The asset workbench: every paper piece of the papercraft style on one small sheet, each made by the game's own code
 * (catalogue.js), in labelled rows, under the game's light and lens. Walk among them with WASD / arrows, as in the
 * game; Z zooms, drag looks round. Edit a piece's file and reload to see the change.
 *
 *   ?only=trees        one group (walker, trees, street, signs, cars, play, cemetery, walls, buildings, critters)
 *   ?only=oak          one piece, alone in the middle of the sheet
 *   ?mood=dusk|night   the game's other lights
 * With ?only it opens close up; Z steps through close, street, neighbourhood and map.
 */
import * as THREE from 'three';
import { createHarness } from 'papercraft/harness.js';
import { PALETTE, LENS, scaleOf } from '../styles/papercraft/settings.js';
import { createPopup, printOnce } from '../styles/papercraft/world/popup.js';
import { createMakers } from '../styles/papercraft/world/build.js';
import { createCamera } from '../styles/papercraft/world/camera.js';
import { createTreePrints } from '../styles/papercraft/pieces/trees.js';
import { createCarTemplates } from '../styles/papercraft/pieces/cars.js';
import { createWalker } from '../styles/papercraft/pieces/walker.js';
import { cyclist } from '../styles/papercraft/pieces/street.js';
import { CATALOGUE, GROUPS } from './catalogue.js';
import { WALK } from '../config.js';

const SPACING = 2.4; // units between neighbouring pieces in a row (plus each piece's own gap)
const ROW = 9; // units between rows
const MARGIN = 6;

const only = new URLSearchParams(location.search).get('only');
const shown = only ? CATALOGUE.filter((e) => e.group === only || e.name === only) : CATALOGUE;
const groups = GROUPS.filter((g) => shown.some((e) => e.group === g.id) || (g.id === 'walker' && !only));

// lay out: a row per group, left to right; rows go back (−z) from the front, where the walker starts
const spots = [];
let width = 0;
groups.forEach((g, r) => {
  let x = 0;
  for (const e of shown.filter((s) => s.group === g.id)) {
    const half = (SPACING + (e.gap ?? 0)) / 2;
    x += half;
    spots.push({ e, x, z: -r * ROW });
    x += half;
  }
  g.z = -r * ROW;
  width = Math.max(width, x);
});
const depth = Math.max(1, groups.length) * ROW;
const bounds = { x0: -MARGIN, x1: Math.max(width, 12) + MARGIN, z0: -depth - MARGIN, z1: MARGIN + 4 };
// a close look, nearer and lower than the game's street zoom, with a soft lens, for working on a piece; then the game's zooms
const big = shown.some((e) => (e.gap ?? 0) >= 3); // a building, a chapel, a wall run: step back to see it whole
const tallest = big ? 16 : shown.some((e) => e.group === 'trees') ? 11 : 6;
LENS.close = { dist: tallest, pitch: big ? 32 : 26, pitchMin: 8, pitchMax: 60, haze: [60, 160], blur: { focusBand: 1.5, ramp: 1, maxBlur: 1.5 } };
const ZOOM = shown.length === 1 ? 'close' : only ? 'street' : 'neighbourhood'; // Z steps through close, street, neighbourhood, map
// the walker stands just in front of the first piece, a little to its left: in frame, for scale
const first = spots[0] ?? { x: 4, z: 0, e: {} };
const start = [first.x - 0.9 - (first.e.gap ?? 0) / 2, first.z + 1.3];

const H = createHarness({
  ground: PALETTE.ground,
  mood: 'golden',
  play: true,
  lens: { highlightBoost: 0 },
  view: { pitch: LENS[ZOOM].pitch, dist: LENS[ZOOM].dist, target: [first.x, 0.6, first.z], follow: [0, 0] },
  bounds,
  walkArea: { ...bounds },
  walkSpeed: WALK.speed,
  runFactor: WALK.runFactor ?? 2,
  heroHeight: WALK.heroHeight,
});
H.flags.QUIET_FOLDS = true;
H.flags.NO_CLICK_FOLD = true;
const camera = createCamera(H, ZOOM); // the game's lens for each zoom: Z steps through them, as in the game
const ZOOMS = ['close', 'street', 'neighbourhood', 'map'];
let zoom = ZOOM;
addEventListener('keydown', (e) => { if (e.key === 'z' || e.key === 'Z') { zoom = ZOOMS[(ZOOMS.indexOf(zoom) + 1) % ZOOMS.length]; camera.set(zoom); } });

// the sheet: plain ground, a strip under each row, the group titles and every piece's name
H.printGround((k) => {
  const { g, X, Z, ppu } = k;
  for (const grp of groups) {
    g.fillStyle = 'rgba(255, 250, 238, 0.35)';
    g.fillRect(X(bounds.x0 + 2), Z(grp.z - 2.2), (bounds.x1 - bounds.x0 - 4) * ppu, 4.4 * ppu);
    g.fillStyle = '#4a3f33';
    g.font = `bold ${0.9 * ppu}px Georgia, serif`;
    g.fillText(grp.title, X(bounds.x0 + 2.4), Z(grp.z - 2.6));
  }
  g.font = `${0.42 * ppu}px Georgia, serif`;
  g.textAlign = 'center';
  for (const s of spots) { g.fillStyle = '#3a3128'; g.fillText(s.e.name, X(s.x), Z(s.z + 1.6)); }
}, { ppu: 24 });

const popup = createPopup(H);
const makers = createMakers(H, popup, { onCritter: () => {} });
const treeVariant = createTreePrints(H);
const carTemplates = createCarTemplates(H);
const riders = new Map();
let n = 0;
const ctx = {
  H,
  popup,
  /** The game's own maker for a made-up thing (world/build.js). */
  piece: (thing) => {
    const t = { id: `bench-${n++}`, category: 'prop', ...thing };
    return makers([t]).get(t.id).make();
  },
  /** One tree as the game draws it (world/trees.js instances these same crosses). */
  tree: (species, x, z) => {
    const v = treeVariant(species, 0);
    return popup(v.pts, null, { x, z, materials: v.mat, cross: true, scale: scaleOf('tree') });
  },
  /** One parked car, as world/cars.js places its templates. */
  car: (i, x, z) => {
    const car = carTemplates[i].clone();
    car.position.set(x, 0.02, z);
    car.rotation.y = 0.35;
    car.scale.setScalar(0.93);
    H.scene.add(car);
    return null;
  },
  cyclist: (look, x, z) => {
    const p = riders.get(look) ?? printOnce(H, cyclist(look));
    riders.set(look, p);
    return popup(p.pts, null, { x, z, materials: p.mat, scale: scaleOf('cyclist') });
  },
};

// the walker is the hero: he stands at the front, and walks
const doll = createWalker(H);
H.setHero(popup(null, null, { node: doll, height: 3.1, x: start[0], z: start[1], sway: 0.2, scale: scaleOf('walker') }), { stride: doll.userData.stride });

let i = 0;
for (const s of spots) {
  try {
    const made = s.e.make(ctx, s.x, s.z);
    for (const h of [].concat(made ?? [])) h.set?.(1, 0.3 + (i++ % 40) * 0.03); // rise, in a wave
  } catch (err) {
    console.error(`workbench: ${s.e.name} failed`, err);
  }
}
H.start();
window.__workbench = { H, spots, THREE };

// the side panel: the groups (click to see one alone) and each piece's source file
const panel = document.getElementById('panel');
const link = (q, text) => `<a href="?${q ? `only=${encodeURIComponent(q)}` : ''}">${text}</a>`;
panel.innerHTML = `<h1>Asset workbench</h1><p>${link('', 'all')} · WASD walk · Shift run · Z zoom · drag to look</p>`
  + GROUPS.map((g) => `<h2>${link(g.id, g.title)}</h2><ul>${CATALOGUE.filter((e) => e.group === g.id)
    .map((e) => `<li>${link(e.name, e.name)} <code>${e.src}</code></li>`).join('')}${g.id === 'walker' ? '<li>walker <code>src/styles/papercraft/pieces/walker.js</code></li>' : ''}</ul>`).join('');
