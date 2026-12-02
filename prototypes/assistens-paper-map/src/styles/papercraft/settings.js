/**
 * Papercraft style settings: palette, camera and lens per zoom, how many pieces to build per frame.
 *
 * Paper spec (the papercraft skill's planning sheet):
 *   BRIEF    Assistens Kirkegård, Copenhagen, a still November afternoon, low golden sun. A cemetery that is also the
 *            neighbourhood's park: tree avenues, gravel paths, the yellow wall, the chapel, old and new graves.
 *   PALETTE  lawn straw ground, gravel paths, ochre-gold leaves (linden, chestnut, beech), Danish red and cream
 *            accents, grey and sandstone gravestones, an ochre wall.
 *   LIGHT    the harness's "golden" mood: warm low key from the left, warm brown shadow tint.
 *   LIFE     falling leaves, crows that peck and scatter, squirrels that bound away, cloud shadows.
 *   SEASONS  the above is autumn; spring, summer and winter override it (SEASON_LOOKS below).
 *   TYPES    crosses (trees), single cards (grave plots, benches, lamps, critters), prism folds (walls, hedges, gate
 *            posts, sheds), a box fold (the chapel).
 */
import { ZOOMS, TOY, SCALE } from '../../config.js';
import { SEASON } from '../../season.js';
import * as P2 from 'papercraft/lib/paperkit-2d.js';

export const PALETTE = {
  ground: '#cfc8b2',
  street: '#aaa596',
  lawn: '#c3bd97',
  wash: '#b0b089',
  washB: '#c4ba92',
  path: '#efe4c8',
  asphalt: '#ddd7c8',
  linden: '#dcae3c',
  chestnut: '#c9772f',
  beech: '#b5612f',
  maple: '#e0a03a',
  poplar: '#cdb44e',
  yew: '#4f6a4a',
  trunk: '#4e3b2e',
  red: '#b4432f',
  cream: '#f3ead6',
  ink: '#2e241c',
  wall: '#dcb253',
  coping: '#9a5a35',
  hedge: '#5d7348',
  bench: '#3f5a44',
  stones: ['#a3a19a', '#cdb48a', '#6a6763', '#e3dccb', '#a77462', '#8e9188'],
  moss: '#71804c',
  soil: '#9b8a6c',
};

/**
 * The four seasons (src/season.js picks one when the page loads; the game is the same in each). The autumn above is
 * the look the art was made in; a season overrides the palette, the leaves of each tree species, what lies on the
 * ground and falls from the sky, the light and the paper.
 *   palette   overrides of PALETTE
 *   areas     overrides of the neighbourhood's area fills (world/ground-neighbourhood.js)
 *   leaves    { species: { leaf, berry? } } overrides of the trees' autumn leaves (pieces/trees.js); bloom: blossom dots
 *   greenAccents  the crowns' accent leaves in shades of their own green
 *   bare      broadleaf trees stand bare (trunk and branches), conifers keep their needles
 *   snow      snow on roofs, on the ground and dusted on the conifers
 *   litter    under the cemetery's trees and over its lawns: 'leaves' | 'petals' | 'flowers' | 'snow'
 *   fallers   paper-life fallers (leaves, petals, snowflakes), or null
 *   mood      the harness light (MOODS below), stock the paper colour
 */
const SPRING_GREEN = { leaf: '#9cc25a' };
const SUMMER = (leaf) => ({ leaf });
export const SEASON_LOOKS = {
  spring: {
    palette: { lawn: '#aec27c', wash: '#9db36c', washB: '#b9c98c', hedge: '#6c8f4c', moss: '#7d9a4e' },
    areas: { park: '#b0c37f', grass: '#b4c584', garden: '#a9bf7a', pitch: '#a2bb72', flowerbed: '#dfb7c2' },
    leaves: {
      linden: { leaf: '#a6c95e' }, maple: { leaf: '#b3cc5c' }, chestnut: { leaf: '#8fbb52', berry: '#f6efe0', bloom: 9 },
      oak: { leaf: '#b9c96a' }, plane: { leaf: '#a4c463', trunk: '#8f8a6e' }, beech: { leaf: '#a9cf5c' }, elm: SPRING_GREEN,
      ash: { leaf: '#b4cc70' }, hornbeam: SPRING_GREEN, robinia: { leaf: '#b6d07a' }, walnut: { leaf: '#a7b866' },
      willow: { leaf: '#c2d77e' }, ginkgo: { leaf: '#b9d46a' }, poplar: { leaf: '#9fc25c' },
      birch: { leaf: '#b8d46c', trunk: '#ece6da' }, fruit: { leaf: '#f4efe8', berry: '#ffffff', bloom: 14 },
      cherry: { leaf: '#f2bfcd', berry: '#fbe3ea', bloom: 16 }, rowan: { leaf: '#9cc25a', berry: '#f6efe0', bloom: 8 },
    },
    litter: 'petals', greenAccents: true,
    fallers: { count: 45, cut: 'petal', colors: ['#f6cbd6', '#fbe6ec', '#ffffff'], size: [0.12, 0.18], land: 9 },
    mood: 'spring', stock: '#f8f3e8',
  },
  summer: {
    palette: { lawn: '#9bb468', wash: '#8aa65a', washB: '#a8bd74', hedge: '#4f7240', moss: '#6b8a44' },
    areas: { park: '#9fb76a', grass: '#a4ba6f', garden: '#98b264', pitch: '#8fae5e', flowerbed: '#d89a8a' },
    leaves: {
      linden: SUMMER('#6f9445'), maple: SUMMER('#5f8a3e'), chestnut: SUMMER('#567f37'), oak: SUMMER('#5d7f3a'),
      plane: { leaf: '#6a8f44', trunk: '#8f8a6e' }, beech: SUMMER('#55783a'), elm: SUMMER('#678c42'), ash: SUMMER('#7a9a4a'),
      hornbeam: SUMMER('#5e8540'), robinia: SUMMER('#86a552'), walnut: SUMMER('#62843f'), willow: SUMMER('#8aa660'),
      ginkgo: SUMMER('#7ea04a'), poplar: SUMMER('#6b9046'), birch: { leaf: '#7fa24e', trunk: '#ece6da' },
      fruit: { leaf: '#5f8a3e', berry: '#d8482c' }, cherry: { leaf: '#5b8640', berry: '#b3161b' }, rowan: { leaf: '#62893f', berry: '#e0662a' },
    },
    litter: 'flowers', greenAccents: true,
    fallers: null,
    mood: 'summer', stock: '#f8f2e4',
  },
  autumn: { palette: {}, areas: {}, leaves: {}, litter: 'leaves', mood: 'golden', stock: '#f7f0e2',
    fallers: { count: 70, cut: 'leaf', colors: [PALETTE.linden, PALETTE.chestnut, PALETTE.beech, '#e2bd5a'], size: [0.2, 0.3], land: 9 } },
  winter: {
    palette: {
      ground: '#e2e3e0', street: '#a3a39f', lawn: '#eef0ef', wash: '#dfe5ea', washB: '#f4f5f3', path: '#f1efe9',
      asphalt: '#d9d9d6', hedge: '#5b6c55', moss: '#cfd5d2', soil: '#d8d6d0', yew: '#46604a',
    },
    areas: {
      park: '#eceeed', grass: '#edefee', garden: '#e8ebea', pitch: '#e6eae8', playground: '#ebe7de', flowerbed: '#e8e5e1',
      schoolyard: '#e3e1db', square: '#e1dfd9',
    },
    leaves: {}, bare: true, snow: true,
    litter: 'snow',
    fallers: { count: 120, cut: 'flake', colors: ['#ffffff', '#f1f5fa', '#e6edf5'], size: [0.1, 0.17], land: 9 },
    mood: 'winter', stock: '#f2f3f4',
  },
};
/** The season this page is drawn in, and its look. */
export { SEASON };
export const LOOK = SEASON_LOOKS[SEASON];
Object.assign(PALETTE, LOOK.palette);

/** The light of the seasons that aren't one of the kit's moods (autumn is its 'golden'). */
export const SEASON_MOODS = {
  spring: { key: '#fff0d6', ki: 3.2, dir: [-0.8, 0.6, 0.5], fill: '#bcc8e0', fi: 0.9, sky: '#eef0ff', skyG: '#7e8a70', si: 0.5, leak: '#6f5a48',
    post: { exposure: 0.9, tint: [1.0, 1.0, 0.99], saturation: 1.04, haze: '#dfe6e6', greenDesat: 0.12 } },
  summer: { key: '#fff3da', ki: 3.6, dir: [-0.6, 0.75, 0.4], fill: '#b7c6e6', fi: 0.9, sky: '#f4f6ff', skyG: '#7a8a62', si: 0.5, leak: '#5e5040',
    post: { exposure: 0.9, tint: [1.0, 1.0, 0.99], saturation: 1.06, haze: '#e6e4d2', greenDesat: 0.06 } },
  winter: { key: '#eef1ff', ki: 2.7, dir: [-0.9, 0.36, 0.4], fill: '#c4cde6', fi: 1.1, sky: '#eef2fb', skyG: '#8a8f9a', si: 0.7, leak: '#4e5874',
    post: { exposure: 0.94, tint: [0.98, 0.99, 1.03], saturation: 0.86, haze: '#dde3ec', greenDesat: 0.25 } },
};

/**
 * A roof print with snow on it in winter (the season's paint over the roof's own, the eave's edge left showing);
 * unchanged in the other seasons. Use it on every roof and lid that faces the sky.
 */
export function snowy(paint) {
  if (!LOOK.snow) return paint;
  return (P) => {
    paint(P);
    const { box } = P;
    P.layer((g) => g.fillRect(box.x0 - 1, box.y0 + box.h * 0.06, box.w + 2, box.h * 1.1), '#f6f8fa', { lip: 0.4 });
    P.draw((g) => {
      const r = P2.rng(Math.round(box.w * 97 + box.h * 13));
      for (let i = 0; i < 40; i++) { // a few blue-grey hollows and a sparkle
        g.fillStyle = P2.rgba(i % 5 ? '#d9e2ec' : '#ffffff', 0.6);
        g.beginPath();
        g.ellipse(box.x0 + r() * box.w, box.y0 + box.h * (0.1 + r() * 0.9), 0.06 + r() * 0.1, 0.03, 0, 0, 7);
        g.fill();
      }
    });
  };
}

/**
 * The camera and lens for each zoom. dist is the camera's distance from the walker: at 26° field of view a 16:9 frame
 * shows ~0.8 × dist across, so dist follows the game's ZOOMS[..].across. Haze and blur ease off in the map view so the
 * whole map reads.
 */
export const LENS = {
  street: { dist: ZOOMS.street.across / 0.8, pitch: 46, pitchMin: 36, pitchMax: 60, haze: [22, 70], blur: { focusBand: 0.5, ramp: 0.45, maxBlur: 4 } }, // shop names must read
  neighbourhood: { dist: ZOOMS.neighbourhood.across / 0.8, pitch: 55, pitchMin: 44, pitchMax: 64, haze: [34, 95], blur: { focusBand: 0.3, ramp: 0.3, maxBlur: 14 } },
  map: { dist: ZOOMS.map.across / 0.8, pitch: 72, pitchMin: 62, pitchMax: 80, haze: [140, 260], blur: { focusBand: 0.7, ramp: 0.5, maxBlur: 5 } },
};

/** Pieces not built yet are built a few per frame: at most buildPerStep, within budgetMs. */
export const BUILD = { buildPerStep: 4, budgetMs: 5, startShare: 0.5 };

/**
 * Toy scale in paper. Each piece's card is drawn at some height at scale 1 (BASE, units, measured with
 * window.__style.heights() in the browser); scaleOf(kind) is the scale that makes it TOY.heights[kind] metres tall
 * (config.js), so all the proportions live in one place for every style. Re-measure a BASE when its art changes.
 */
const BASE = {
  walker: 3.1, cyclist: 3.3, bench: 1.12, bikeRack: 0.8, tap: 1.2, lamp: 3.0, sign: 2.3, fingerpost: 2.8,
  grave: 1.6, notableGrave: 2.2, playground: 2.4, critter: 0.85, tree: 8.0, shed: 2.6, chapel: 6.2,
  goal: 1.4, hoop: 3.1, table: 1.05, ramp: 1.4, flagpole: 4.4, trafficLight: 2.6, busStop: 2.4, crossingSign: 2.2,
  bin: 1.05, picnic: 0.9,
};
export const scaleOf = (kind) => (TOY.heights[kind] * SCALE) / BASE[kind];
/** Walls and hedges are folded to a height (units), not scaled; gate posts stand a little above the wall. */
export const WALL_HEIGHT = TOY.heights.wall * SCALE;
export const HEDGE_HEIGHT = TOY.heights.hedge * SCALE;
export const GATE_POST_SCALE = (WALL_HEIGHT * 1.2) / 2.4;
