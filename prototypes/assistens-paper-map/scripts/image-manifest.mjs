/**
 * Scan assets/img/ for optional slot art and copy it into dist/img/, with a manifest the game fetches at startup.
 * Prefer .webp when both .webp and .png exist for the same slot. Unknown names are ignored. An empty (or missing)
 * folder writes {}.
 */
import { readdirSync, mkdirSync, copyFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { SLOT_SET } from '../src/assets/image-slots.js';

const EXT = /\.(webp|png)$/i;

/**
 * slot -> filename for every supported image in `dir`. .webp wins over .png; other files are skipped.
 * @param {string} dir
 * @returns {Record<string, string>}
 */
export function scanImages(dir) {
  const found = {}; // slot -> { webp?, png? }
  if (!existsSync(dir)) return {};
  for (const name of readdirSync(dir)) {
    const m = EXT.exec(name);
    if (!m) continue;
    const slot = name.slice(0, -m[0].length);
    if (!SLOT_SET.has(slot)) continue;
    const ext = m[1].toLowerCase();
    (found[slot] ??= {})[ext] = name;
  }
  const out = {};
  for (const [slot, files] of Object.entries(found)) out[slot] = files.webp ?? files.png;
  return out;
}

/**
 * Copy present slot images into `destDir` and write destDir/manifest.json mapping slot -> "img/<file>".
 * Always writes the manifest, even when it is {}.
 * @returns {Record<string, string>} the manifest
 */
export function writeImageManifest(srcDir, destDir) {
  mkdirSync(destDir, { recursive: true });
  const files = scanImages(srcDir);
  const manifest = {};
  for (const [slot, name] of Object.entries(files)) {
    copyFileSync(join(srcDir, name), join(destDir, name));
    manifest[slot] = `img/${name}`;
  }
  writeFileSync(join(destDir, 'manifest.json'), `${JSON.stringify(manifest)}\n`);
  return manifest;
}
