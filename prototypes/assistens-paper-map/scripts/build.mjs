// Build: the game as a small static site, plus one file that works offline.
//   dist/index.html    the page, with the code (three.js and our engine, src/engine/, included) and styles inlined
//   dist/world/        the packed world tiles it loads as you walk (from npm run pack-world)
//   dist/assistens-kirkegaard-paper-walk.html   the same page with every tile baked in: one file, double-click to play
//                      offline (bigger, as it carries the whole area; the hosted game only fetches what is near)
//   dist/workbench.html  the asset workbench (src/workbench/): every paper piece on its own, one file
//   dist/bike-lab.html   the workbench with only the bikes: walk up to one, press E, ride
//   dist/tree-lab.html   the same, opening on the tree lab (the new 3D trees)
//
//   npm install && npm run build      (prebuild packs the world first)
//
// Steps: esbuild bundles src/main.js, then src/index.html is taken
// as the template: the dev import map is dropped, styles.css and the bundle are inlined, and the world is copied beside
// it. Serve dist/ from any static host (GitHub Pages does); index.html fetches its tiles, so it needs a server, while
// the offline file needs nothing.
import * as esbuild from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { writeImageManifest } from './image-manifest.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(root, 'dist');
const OUT = join(DIST, 'index.html');
const OFFLINE = 'assistens-kirkegaard-paper-walk.html';
const WORLD = join(root, 'world');
if (!existsSync(join(WORLD, 'manifest.json'))) throw new Error('build: no packed world; run npm run pack-world first');

const bundle = (entry) => esbuild.build({
  entryPoints: [entry],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: !process.env.NO_MINIFY, // NO_MINIFY=1 for a build to profile (readable names)
  write: false,
  logLevel: 'warning',
});
const result = await bundle(join(root, 'src', 'main.js'));

const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = readFileSync(join(root, 'src', 'styles.css'), 'utf8');
const html = readFileSync(join(root, 'src', 'index.html'), 'utf8')
  .replace(/\s*<!-- dev:[\s\S]*?<\/script>/, '') // drop the dev import map
  .replace('<link rel="stylesheet" href="./styles.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="./main.js"></script>', () => `<script type="module">${js}</script>`)
  .replace('<meta name="world" content="../world/">', '<meta name="world" content="./world/">');

rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST, { recursive: true });
writeFileSync(OUT, html);
cpSync(WORLD, join(DIST, 'world'), { recursive: true });
// optional custom art: copy assets/img/<slot>.webp|.png into dist/img/ and write the manifest the game fetches
writeImageManifest(join(root, 'assets', 'img'), join(DIST, 'img'));

// the offline file: the world as one object the page reads before the game starts (core/world/loaders.js inlineLoader)
const readJson = (path) => JSON.parse(readFileSync(join(WORLD, path), 'utf8'));
const manifest = readJson('manifest.json');
const world = { manifest, overview: readJson('overview.json'), addresses: readJson('addresses.json'), tiles: Object.fromEntries(manifest.tiles.map((k) => [k, readJson(`tiles/${k}.json`)])) };
const offline = html.replace('<script type="module">', () => `<script>window.__WORLD__ = ${JSON.stringify(world).replace(/<\//g, '<\\/')};</script>\n<script type="module">`);
writeFileSync(join(DIST, OFFLINE), offline);
// the workbench: its page with its bundle and the game's styles inlined
const bench = (await bundle(join(root, 'src', 'workbench', 'workbench.js'))).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const benchHtml = readFileSync(join(root, 'src', 'workbench', 'index.html'), 'utf8')
  .replace(/\s*<!-- the same import map[\s\S]*?<\/script>/, '')
  .replace('<link rel="stylesheet" href="../styles.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="./workbench.js"></script>', () => `<script type="module">${bench}</script>`);
writeFileSync(join(DIST, 'workbench.html'), benchHtml);
// the tree lab: the workbench opening on the new 3D trees
writeFileSync(join(DIST, 'tree-lab.html'), benchHtml.replace('<script type="module">', () => '<script>window.__WORKBENCH_ONLY = \'restyle,restyle-ground,tree-lab,species-autumn,species-summer,species-winter\';</script>\n<script type="module">'));
// the bike lab: the workbench with only the bikes, to ride and test them
writeFileSync(join(DIST, 'bike-lab.html'), benchHtml.replace('<script type="module">', () => '<script>window.__WORKBENCH_ONLY = \'bikes\';</script>\n<script type="module">'));
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
console.log(`built dist/index.html (${kb(html.length)}) with dist/world/, and dist/${OFFLINE} (${kb(offline.length)}, offline)`);
