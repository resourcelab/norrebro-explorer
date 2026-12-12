/**
 * The flat style: the game as a clean top-down map, drawn on a 2D canvas (no three.js). North is always up. It is
 * the second style, and the proof that the game core and the styles are apart: it implements the same interface as
 * papercraft (../README.md), reads the same things and game state, and shares no drawing code with it.
 *
 * Near and far: everything on the map is always drawn; small things (trees, graves, benches, signs...) only when near,
 * so the map view stays readable. Tiles: where a tile is loaded its outlines are drawn; everywhere else the world's
 * overview is. It pins no tiles, so it streams as you walk.
 */
import { ZOOMS } from '../../config.js';
import { COLOURS } from './colours.js';
import { createPainter } from './painter.js';
import { drawGround, drawMarkings } from './ground.js';
import { drawThing } from './things.js';
import { drawStreetNames, streetLabels } from './labels.js';
import { drawRider, drawHero } from './walker.js';
import { characterById } from '../../data/characters.js';

const EASE = 0.5; // seconds to ease between zooms
const FOLLOW = 6; // how quickly the view catches up with the walker (1/s)

export function createFlatStyle(game) {
  let stepByHand = null; // set once the loop starts (captures)
  const p = createPainter();

  const near = new Set();
  const view = Object.assign(p.view, { x: game.state.hero.x, z: game.state.hero.z, across: ZOOMS[game.state.zoom].across, from: ZOOMS[game.state.zoom].across, to: ZOOMS[game.state.zoom].across, t: 1 });
  const map = game.map;
  const REGION = map.region;
  const boxOf = (pts) => { let x0 = Infinity; let z0 = Infinity; let x1 = -Infinity; let z1 = -Infinity; for (const [x, z] of pts) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };
  const withBox = (list, ptsOf) => list.map((f) => ({ f, box: boxOf(ptsOf(f)) }));
  const far = {
    areas: withBox(map.overview.areas, (a) => a.pts),
    streets: withBox([...map.overview.streets].sort((a, b) => a.width - b.width), (s) => s.pts),
    blocks: withBox(map.overview.buildings, (p) => p),
  };
  // sites (Assistens): their ground layers, drawn like any other areas and paths
  const site = {
    areas: withBox(map.sites.flatMap((s) => s.ground.areas), (a) => a.pts),
    paths: withBox(map.sites.flatMap((s) => s.ground.paths), (p) => p.pts),
  };
  let layers = null;
  let labels = [];
  let loadedRects = [];
  /** The loaded tiles' outlines, gathered again whenever tiles load or unload. */
  function gather() {
    layers = {
      areas: withBox(map.features('areas'), (a) => a.pts),
      streets: withBox(map.features('streets').sort((a, b) => a.width - b.width), (s) => s.pts),
      blocks: withBox(map.features('buildings'), (b) => b.pts),
    };
    loadedRects = map.tiles().map((t) => t.rect);
    labels = streetLabels([...map.features('streets'), ...map.overview.streets]);
  }
  map.onTiles(() => { layers = null; });

  function draw() {
    if (!layers) gather();
    const { g, ppu, W, H: Hh, dpr, sx, sz, visible, trace } = p;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = COLOURS.paper;
    g.fillRect(0, 0, W, Hh);
    g.lineJoin = 'round';
    g.lineCap = 'round';

    // the overview where no tile is loaded
    g.save();
    g.beginPath();
    g.rect(0, 0, W, Hh);
    for (const r of loadedRects) g.rect(sx(r.x0), sz(r.z0), (r.x1 - r.x0) * ppu, (r.z1 - r.z0) * ppu); // tiles never overlap
    g.clip('evenodd');
    drawGround(p, far);
    g.fillStyle = COLOURS.far;
    for (const { f, box } of far.blocks) if (visible(box)) { trace(f); g.fill(); }
    g.restore();

    drawGround(p, layers);
    drawMarkings(p, map, layers);
    for (const { f, box } of site.areas.filter((a) => a.f.kind === 'cemetery')) if (visible(box)) { g.fillStyle = COLOURS.lawn; trace(f.pts); g.fill(); }
    for (const { f, box } of site.paths) {
      if (!visible(box)) continue;
      g.strokeStyle = f.surface === 'asphalt' ? COLOURS.footway : COLOURS.path;
      g.lineWidth = Math.max(1, f.half * 2 * ppu);
      trace(f.pts, false);
      g.stroke();
    }
    for (const { f, box } of site.areas.filter((a) => a.f.kind !== 'cemetery')) if (visible(box)) { g.fillStyle = COLOURS[f.kind] ?? COLOURS.square; trace(f.pts); g.fill(); }
    for (const { f, box } of layers.blocks) {
      if (!visible(box) || f.landmark) continue;
      g.fillStyle = 'rgba(80,50,30,0.18)'; // a soft shadow, down and right
      g.save();
      g.translate(0.3 * ppu, 0.4 * ppu);
      trace(f.pts);
      g.fill();
      g.restore();
      g.fillStyle = COLOURS.block;
      g.strokeStyle = COLOURS.blockEdge;
      g.lineWidth = 1;
      trace(f.pts);
      g.fill();
      g.stroke();
    }
    // outside the walkable area: veiled
    g.fillStyle = COLOURS.veil;
    g.beginPath();
    g.rect(0, 0, W, Hh);
    g.rect(sx(REGION.x0), sz(REGION.z0), (REGION.x1 - REGION.x0) * ppu, (REGION.z1 - REGION.z0) * ppu);
    g.fill('evenodd');

    for (const t of game.things) if (near.has(t.id) || t.always) drawThing(p, t);
    drawStreetNames(p, labels);
    // the way to the spot picked on the big map (core/route.js): red dots, a ring at the end
    const route = game.state.route;
    if (route && !route.arrived && route.pts.length > 1) {
      g.save();
      g.strokeStyle = '#d6452f';
      g.lineWidth = Math.max(3, 0.14 * ppu);
      g.setLineDash([0.5, Math.max(6, 0.32 * ppu)]);
      trace(route.pts, false);
      g.stroke();
      g.setLineDash([]);
      g.lineWidth = Math.max(2, 0.08 * ppu);
      g.beginPath();
      g.arc(sx(route.to[0]), sz(route.to[1]), Math.max(6, 0.26 * ppu), 0, 7);
      g.stroke();
      g.restore();
    }
    for (const r of game.state.riders) drawRider(p, r);
    for (const o of game.state.others) drawHero(p, o, characterById(o.character).colour); // other players (core/players.js)
    drawHero(p, game.state.hero, characterById(game.character).colour);
  }

  return {
    name: 'flat',
    setCharacter() {}, // the walker's colour is read every frame
    build(nearIds) { for (const id of nearIds) near.add(id); },
    start(step) {
      let last = performance.now();
      const frame = (now) => {
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        step(dt);
        const h = game.state.hero;
        const k = 1 - Math.exp(-FOLLOW * dt);
        view.x += (h.x - view.x) * k;
        view.z += (h.z - view.z) * k;
        if (view.t < 1) {
          view.t = Math.min(1, view.t + dt / EASE);
          const e = view.t * view.t * (3 - 2 * view.t);
          view.across = view.from + (view.to - view.from) * e;
        }
        p.ppu = p.W / view.across;
        game.state.view.yaw = 0; // north is always up
        draw();
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      // for captures: step the game by hand and draw (no real-time loop needed)
      stepByHand = (sec, fps = 60) => { for (let i = 0; i < Math.round(sec * fps); i++) step(1 / fps); const h = game.state.hero; view.x = h.x; view.z = h.z; view.across = view.to; view.t = 1; p.ppu = p.W / view.across; draw(); };
    },
    credit: '',
    hint: 'Gå med piletaster eller WASD · Walk with the arrow keys or WASD',
    capture: { ready: () => stepByHand !== null, step: (sec) => stepByHand(sec), restart: () => game.reset() },
    add() {}, // things are read from game.things as they are drawn
    remove(ids) { for (const id of ids) near.delete(id); },
    near({ came, went }) {
      for (const id of came) near.add(id);
      for (const id of went) near.delete(id);
    },
    zoom(mode, { instant = false } = {}) {
      view.from = view.across;
      view.to = ZOOMS[mode].across;
      view.t = instant ? 1 : 0;
      if (instant) view.across = view.to;
    },
  };
}

