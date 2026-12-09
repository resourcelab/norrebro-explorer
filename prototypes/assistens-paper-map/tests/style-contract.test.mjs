// The style contract (src/styles/README.md), checked without a browser: a style is the look only, so the game can
// change its look (papercraft today, something else tomorrow) without touching the game. Every style:
//   - returns the interface the game calls (build, add, remove, start, near, zoom, capture)
//   - imports from outside its folder only what every style may use: settings and data, pure geometry helpers, its own
//     libraries; never another style, the game's insides (tiles, collision, the plan) or the overlays
//   - writes nothing in game.state but view.yaw (its camera's turn, for the compass)
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const STYLES = new URL('../src/styles/', import.meta.url);
const styles = readdirSync(STYLES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const filesOf = (name) => readdirSync(new URL(`${name}/`, STYLES), { recursive: true }).filter((f) => f.endsWith('.js'))
  .map((f) => ({ f, src: readFileSync(new URL(`${name}/${f}`, STYLES), 'utf8') }));

/** What a style may import from the rest of the game (paths from src/). */
const MAY_IMPORT = [/^engine\//, /^assets\//, /^config\.js$/, /^season\.js$/, /^data\//, /^core\/map\/(math|convex|sides)\.js$/, /^core\/trees\.js$/, /^core\/surface\.js$/];
/** Its libraries (bare specifiers): three.js. The engine (src/engine/) and the assets (src/assets/) are ours. */
const LIBRARIES = [/^three$/];

for (const name of styles) {
  test(`the ${name} style returns the interface the game calls`, () => {
    const index = readFileSync(new URL(`${name}/index.js`, STYLES), 'utf8');
    assert.match(index, /export (async )?function create\w*Style\(game\)/, 'a factory create<Name>Style(game)');
    for (const m of ['build', 'add', 'remove', 'start', 'near', 'zoom']) assert.match(index, new RegExp(`\\b${m}\\s*\\(`), m);
    assert.match(index, /capture\s*:/, 'capture hooks for review shots');
  });

  test(`the ${name} style imports only what every style may use`, () => {
    for (const { f, src } of filesOf(name)) {
      for (const [, spec] of src.matchAll(/^import[^'"]*['"]([^'"]+)['"]/gm)) {
        if (!spec.startsWith('.')) { assert.ok(LIBRARIES.some((r) => r.test(spec)), `${name}/${f}: ${spec}`); continue; }
        const url = new URL(spec, new URL(`${name}/${f}`, STYLES)).href;
        const own = new URL(`${name}/`, STYLES).href;
        if (url.startsWith(own)) continue;
        const fromSrc = url.slice(new URL('../src/', import.meta.url).href.length);
        assert.ok(!fromSrc.startsWith('styles/'), `${name}/${f} imports another style: ${spec}`);
        assert.ok(MAY_IMPORT.some((r) => r.test(fromSrc)), `${name}/${f} reaches into the game: ${fromSrc} (use game.map, game.things, game.state)`);
      }
    }
  });

  test(`the ${name} style changes nothing in game.state but view.yaw`, () => {
    for (const { f, src } of filesOf(name)) {
      for (const [m] of src.matchAll(/game\.state\.[\w.]+\s*=[^=]/g)) assert.match(m, /^game\.state\.view\.yaw\s*=/, `${name}/${f}: ${m}`);
    }
  });
}
