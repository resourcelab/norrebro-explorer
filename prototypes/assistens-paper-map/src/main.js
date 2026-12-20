/**
 * Nørrebro Explorer, Assistens Kirkegård slice. Entry point.
 *
 *   config.js     game settings shared by every style: scale, toy scale, walking, zooms, near/far, the neighbourhood
 *   data/         hand-kept data and texts: landmarks, the Assistens plan, grave texts (no logic)
 *   core/         the game, with no graphics: the world frame, tiles, the plan, the things, walking, collision,
 *                 near/far, places
 *   ../world/     the packed world tiles the game loads as you walk (npm run pack-world)
 *   styles/       how the game looks: one folder per style, each implementing styles/README.md (?style=<name>)
 *   ui/           overlays that work with every style: place label, street sign, minimap and compass (a button: it opens
 *                 the big map, to pick a spot and be shown the way there: core/route.js), zoom button,
 *                 the play places to find (a card for each new find, a badge and list of finds), the have-a-go button
 *
 * Flow: the game opens the world in the chosen neighbourhood (?area=) → the chosen style is attached (the first tiles load, the style builds and runs the
 * frame loop, calling game.step each frame; more tiles load as you walk) → the overlays read game.state and game.map.
 */
import { createGame } from './core/game.js';
import { fetchLoader, inlineLoader } from './core/world/loaders.js';
import { START_ZOOM, areaOf } from './config.js';
import { STYLES, chooseStyle } from './styles/index.js';
import { attachPlaceLabels } from './ui/place-labels.js';
import { attachStreetSign } from './ui/street-sign.js';
import { attachMinimap } from './ui/minimap.js';
import { attachZoomButton } from './ui/zoom-button.js';
import { isCaptureMode, isDebug } from './ui/overlay.js';
import { createRound } from './core/round.js';
import { attachRound } from './ui/round/index.js';
import { attachSoundButton } from './ui/sound-button.js';
import { savedCharacter } from './data/characters.js';
import { say, t, onLang } from './ui/lang.js';
import { attachLangButton } from './ui/lang-button.js';
import { attachTouchPad } from './ui/touch-pad.js';
import { attachPlayPlaces } from './ui/play-places.js';
import { attachHaveAGo } from './ui/have-a-go.js';
import { attachJumpButton } from './ui/jump-button.js';
import { createGuide } from './core/route.js';
import { attachBigMap } from './ui/big-map.js';
import { connectRoom, savedName, cleanName, roomFromSearch } from './net/room.js';
import { attachMultiplayer } from './ui/multiplayer.js';
import { preloadImages } from './assets/images.js';

// the world: baked into the page (the offline file), or fetched tile by tile from beside it (the hosted game, dev)
const worldUrl = new URL(document.querySelector('meta[name=world]')?.content ?? './world/', location.href);
const loader = window.__WORLD__ ? inlineLoader(window.__WORLD__) : fetchLoader(worldUrl);
// the neighbourhood (src/data/neighbourhoods.js): ?area=<id>, else the default
const area = areaOf(new URLSearchParams(location.search).get('area') ?? undefined);

// optional custom art (assets/img/): decode what the build listed, before the style prints its first textures
await preloadImages();

// the game and its style; if either can't start (no WebGL, the map didn't load), the page's start-failed card says so
let game;
let style;
try {
  game = await createGame({ loader, area });
  game.character = savedCharacter().id; // who you walk as (src/data/characters.js), kept on this device
  style = await game.attach(STYLES[chooseStyle()].create(game));
} catch (err) {
  window.__startFailed?.(err);
  throw err;
}

// the page shell: the style's credit and controls hint
const hint = document.getElementById('hint'); // a style may take the hint over (the papercraft harness fades it out)
const styleCredit = document.getElementById('credit-style');
if (styleCredit && style.credit) styleCredit.textContent = ` · ${style.credit}`;
const shell = () => {
  if (hint && style.hint) hint.textContent = say(style.hint);
  const kk = document.getElementById('credit-kk');
  if (kk) kk.textContent = t('træer, bænke, skraldespande, parkering: Københavns Kommune', 'trees, benches, bins, parking: Københavns Kommune');
  const osm = document.querySelector('#credit a');
  if (osm) osm.textContent = t('© OpenStreetMap-bidragydere', '© OpenStreetMap contributors');
};
shell();
onLang(shell);

// review captures (tools/capture.py), the same for every style
window.__capture = {
  get ready() { return style.capture?.ready() ?? false; },
  style: style.name,
  step: (sec) => style.capture.step(sec),
  restart: () => { game.toggleZoom(START_ZOOM, { instant: true }); style.capture.restart(); }, // each shot from the street zoom
  place: (x, z) => game.place(x, z),
  goTo: (x, z) => game.goTo(x, z),
  zoom: (mode) => game.toggleZoom(mode, { instant: true }),
  hero: () => ({ ...game.state.hero }),
  near: () => game.things.filter((t) => Math.hypot(t.x - game.state.hero.x, t.z - game.state.hero.z) < 20).length,
};

attachPlaceLabels(game);
attachStreetSign(game);
// the round map in the corner is a button: it opens the big map, where a tap picks a spot and the way there is shown
const guide = createGuide(game);
let bigMap = null;
let roundUi = null;
const minimap = attachMinimap(game, { onOpen: () => bigMap?.open() });
attachPlayPlaces(game);
attachHaveAGo(game);
if (!isCaptureMode()) attachZoomButton(game);
attachSoundButton(style);
attachLangButton();
attachTouchPad(game);
attachJumpButton(game);

// public rooms: same-origin Worker WebSocket; GitHub Pages and file:// stay solo. Joining never holds up the walk.
const roomUi = { paint() {} };
connectRoom(game, {
  name: cleanName(savedName(), t('Vandrer', 'Walker')),
  character: game.character ?? 'local',
  room: roomFromSearch(),
  onChange: () => roomUi.paint(),
}).then((net) => {
  attachMultiplayer(net, roomUi);
  game.onFrame(() => net.sendPose());
  setInterval(() => net.sendPose(), 100); // poses keep going even if a frame hitch stalls the loop
}).catch(() => { /* solo: the walk goes on */ });

// find your way home: the first screen offers it (or explore); the corner button starts a round any time
const round = createRound(game);
roundUi = attachRound(game, round, loader, { style });
if (!isCaptureMode()) bigMap = attachBigMap(game, guide, { from: () => minimap.element, onFindHome: () => roundUi.setup?.() });
if (new URLSearchParams(location.search).get('zoom') === 'map') game.toggleZoom('map', { instant: true }); // ?zoom=map

// for reviews and the browser console, only when asked for (?debug, or a capture): the round holds where home is, so
// it isn't left on the page for any script to read
if (isDebug()) Object.assign(window, { __game: game, __style: style, __round: round, __guide: guide, __bigMap: bigMap });

window.__started = true; // from here on an error is the game's, not a failed start
