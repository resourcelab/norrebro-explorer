// Optional image slots: the build writes dist/img/manifest.json from assets/img/, the loader fetches only listed
// files, and missing slots stay null so the procedural drawing is unchanged.
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scanImages, writeImageManifest } from '../scripts/image-manifest.mjs';
import { IMAGE_SLOTS, facadeSlot, shopSlot, leafSlot, walkerSlot, groundSlot } from '../src/assets/image-slots.js';
import { preloadImages, getImage, resetImages } from '../src/assets/images.js';

const tmp = () => mkdtempSync(join(tmpdir(), 'img-slots-'));

test('IMAGE_SLOTS lists every documented slot once', () => {
  const readme = readFileSync(new URL('../assets/img/README.md', import.meta.url), 'utf8');
  assert.equal(new Set(IMAGE_SLOTS).size, IMAGE_SLOTS.length);
  for (const slot of IMAGE_SLOTS) assert.match(readme, new RegExp(`\`${slot}\``), slot);
});

test('an empty or missing image folder scans to {}', () => {
  const dir = tmp();
  try {
    assert.deepEqual(scanImages(dir), {});
    assert.deepEqual(scanImages(join(dir, 'no-such')), {});
    const dest = join(dir, 'out');
    assert.deepEqual(writeImageManifest(dir, dest), {});
    assert.equal(readFileSync(join(dest, 'manifest.json'), 'utf8'), '{}\n');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the manifest prefers .webp over .png, ignores unknown files, and accepts valid slots', () => {
  const dir = tmp();
  try {
    writeFileSync(join(dir, 'facade-brick.png'), 'png');
    writeFileSync(join(dir, 'facade-brick.webp'), 'webp');
    writeFileSync(join(dir, 'ground-cobbles.png'), 'png');
    writeFileSync(join(dir, 'not-a-slot.png'), 'nope');
    writeFileSync(join(dir, 'README.md'), 'doc');
    writeFileSync(join(dir, 'facade-brick.jpg'), 'jpg');
    assert.deepEqual(scanImages(dir), { 'facade-brick': 'facade-brick.webp', 'ground-cobbles': 'ground-cobbles.png' });
    const dest = join(dir, 'dist-img');
    const manifest = writeImageManifest(dir, dest);
    assert.deepEqual(manifest, { 'facade-brick': 'img/facade-brick.webp', 'ground-cobbles': 'img/ground-cobbles.png' });
    assert.equal(readFileSync(join(dest, 'facade-brick.webp'), 'utf8'), 'webp');
    assert.equal(existsSync(join(dest, 'facade-brick.png')), false);
    assert.equal(existsSync(join(dest, 'not-a-slot.png')), false);
    assert.deepEqual(JSON.parse(readFileSync(join(dest, 'manifest.json'), 'utf8')), manifest);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('getImage is null before load, for unknown slots, and when the manifest is missing', async () => {
  resetImages();
  assert.equal(getImage('facade-brick'), null);
  const fetched = [];
  await preloadImages({
    href: 'http://localhost/index.html',
    fetch: async (url) => {
      fetched.push(String(url));
      return { ok: false, status: 404, json: async () => ({}), blob: async () => new Blob() };
    },
  });
  assert.deepEqual(fetched, ['http://localhost/img/manifest.json']);
  assert.equal(getImage('facade-brick'), null);
  assert.equal(getImage('nope'), null);
});

test('preloadImages fetches only manifest files and caches decoded slots', async () => {
  resetImages();
  const fetched = [];
  const blob = new Blob(['x']);
  globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
  await preloadImages({
    href: 'http://localhost/index.html',
    fetch: async (url) => {
      const href = String(url);
      fetched.push(href);
      if (href.endsWith('manifest.json')) {
        return { ok: true, json: async () => ({ 'facade-brick': 'img/facade-brick.webp', 'not-a-slot': 'img/x.png' }) };
      }
      if (href.endsWith('facade-brick.webp')) return { ok: true, blob: async () => blob };
      return { ok: false, status: 404, blob: async () => blob };
    },
  });
  assert.deepEqual(fetched, ['http://localhost/img/manifest.json', 'http://localhost/img/facade-brick.webp']);
  assert.equal(getImage('facade-brick').width, 4);
  assert.equal(getImage('ground-cobbles'), null);
  resetImages();
  delete globalThis.createImageBitmap;
});

test('a stalled manifest or image fetch times out and leaves slots null', async () => {
  resetImages();
  const hang = () => new Promise(() => {});
  const t0 = Date.now();
  await preloadImages({
    href: 'http://localhost/index.html',
    timeoutMs: 40,
    fetch: hang,
  });
  assert.ok(Date.now() - t0 < 1000, 'manifest timeout does not hang startup');
  assert.equal(getImage('facade-brick'), null);

  resetImages();
  globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
  await preloadImages({
    href: 'http://localhost/index.html',
    timeoutMs: 40,
    fetch: async (url) => {
      if (String(url).endsWith('manifest.json')) {
        return { ok: true, json: async () => ({ bark: 'img/bark.png' }) };
      }
      return hang();
    },
  });
  assert.equal(getImage('bark'), null);
  resetImages();
  delete globalThis.createImageBitmap;
});

test('a failed image decode leaves that slot null', async () => {
  resetImages();
  globalThis.createImageBitmap = async () => { throw new Error('bad'); };
  await preloadImages({
    href: 'http://localhost/index.html',
    fetch: async (url) => {
      if (String(url).endsWith('manifest.json')) return { ok: true, json: async () => ({ bark: 'img/bark.png' }) };
      return { ok: true, blob: async () => new Blob(['x']) };
    },
  });
  assert.equal(getImage('bark'), null);
  resetImages();
  delete globalThis.createImageBitmap;
});

test('slot wiring: facades, shops, leaves, walkers and ground map onto IMAGE_SLOTS', () => {
  assert.equal(facadeSlot({ brick: true }), 'facade-brick');
  assert.equal(facadeSlot({ brick: false }), 'facade-plaster');
  assert.equal(facadeSlot({}), 'facade-plaster');
  for (const g of ['food', 'shop', 'everyday', 'culture', 'school']) assert.equal(shopSlot(g), `shop-${g}`);
  assert.equal(shopSlot('unknown'), 'shop-shop');
  for (const s of ['linden', 'chestnut', 'beech', 'maple', 'poplar', 'yew']) assert.equal(leafSlot(s), `leaf-${s}`);
  assert.equal(leafSlot('oak'), null);
  assert.equal(walkerSlot('local'), 'walker-1');
  assert.equal(walkerSlot('girl'), 'walker-2');
  assert.equal(walkerSlot('boy'), 'walker-3');
  assert.equal(walkerSlot('kid'), 'walker-4');
  assert.equal(walkerSlot('mum'), 'walker-5');
  assert.equal(walkerSlot('dad'), 'walker-6');
  assert.equal(walkerSlot('grandma'), 'walker-7');
  assert.equal(walkerSlot('granddad'), 'walker-7');
  for (const n of [1, 2, 3, 4, 5, 6, 7]) assert.ok(IMAGE_SLOTS.includes(`walker-${n}`), `walker-${n}`);
  for (const k of ['asphalt', 'pavers', 'cobbles', 'lawn', 'grit']) assert.equal(groundSlot(k), `ground-${k}`);
  for (const slot of ['facade-brick', 'facade-plaster', 'shop-food', 'church-brick', 'church-copper', 'bark', 'walker-1', 'bench', 'grave', 'notable-grave', 'critter-crow', 'critter-squirrel', 'ground-cobbles']) {
    assert.ok(IMAGE_SLOTS.includes(slot), slot);
  }
  assert.equal(IMAGE_SLOTS.includes('critter'), false);
});

test('papercraft pieces check getImage / image slots and keep a procedural fallback', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const files = {
    townhouses: read('../src/styles/papercraft/pieces/townhouses.js'),
    shopfront: read('../src/styles/papercraft/pieces/shopfront.js'),
    landmarks: read('../src/styles/papercraft/pieces/landmarks.js'),
    tree3d: read('../src/styles/papercraft/pieces/tree3d.js'),
    walker: read('../src/styles/papercraft/pieces/walker.js'),
    props: read('../src/styles/papercraft/pieces/props.js'),
    graves: read('../src/styles/papercraft/pieces/graves.js'),
    critters: read('../src/styles/papercraft/pieces/critters.js'),
    ground: read('../src/styles/papercraft/world/ground-detail.js'),
    main: read('../src/main.js'),
    build: read('../scripts/build.mjs'),
  };
  assert.match(files.townhouses, /facadeSlot/);
  assert.match(files.townhouses, /RepeatWrapping/);
  assert.match(files.townhouses, /ClampToEdgeWrapping/);
  assert.match(files.shopfront, /shopSlot/);
  assert.match(files.shopfront, /letter\(g, name/);
  assert.match(files.landmarks, /church-brick/);
  assert.match(files.landmarks, /church-copper/);
  assert.match(files.tree3d, /leafSlot/);
  assert.match(files.tree3d, /getImage\('bark'\)/);
  assert.match(files.tree3d, /alphaTest: 0\.42/);
  assert.match(files.walker, /walkerSlot/);
  assert.match(files.props, /imageCutout\('bench'/);
  assert.match(files.graves, /imageCutout\('grave'/);
  assert.match(files.graves, /imageCutout\('notable-grave'/);
  assert.match(files.critters, /imageCutout\('critter-crow'/);
  assert.match(files.critters, /imageCutout\('critter-squirrel'/);
  assert.doesNotMatch(files.critters, /imageCutout\('critter'/);
  assert.match(files.ground, /groundTile/);
  assert.match(files.ground, /multiply/);
  assert.match(files.main, /preloadImages/);
  assert.match(files.build, /writeImageManifest/);
});
