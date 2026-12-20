/**
 * Optional custom art: decode the images listed in img/manifest.json (written by scripts/build.mjs from
 * assets/img/) and hand them to the papercraft pieces. Missing slots, a missing manifest (dev, the offline file,
 * file://) and decode failures all return null, so the procedural drawing stays in charge. Only files named in the
 * manifest are fetched: empty slots never 404.
 *
 *   await preloadImages()   once, before the papercraft world builds its textures
 *   getImage(slot)          ImageBitmap or HTMLImageElement, or null
 */
import { IMAGE_SLOTS, SLOT_SET } from './image-slots.js';

export { IMAGE_SLOTS };

const cache = new Map(); // slot -> image | null
let pending = null;
const FETCH_MS = 4000; // a stalled manifest or image must not hold the game's first frame

/** Fetch `url`, aborting after `timeoutMs`. Throws on abort, network error, or timeout. */
async function fetchWithTimeout(fetchFn, url, timeoutMs) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      ctrl?.abort();
      reject(new Error('timeout'));
    }, timeoutMs);
  });
  try {
    return await Promise.race([fetchFn(url, ctrl ? { signal: ctrl.signal } : {}), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch img/manifest.json; {} when it is missing, unreachable, timed out, or not an object. */
async function readManifest(fetchFn, href, timeoutMs) {
  try {
    const res = await fetchWithTimeout(fetchFn, new URL('img/manifest.json', href), timeoutMs);
    if (!res.ok) return {};
    const data = await res.json();
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

/** Decode a blob with createImageBitmap, falling back to HTMLImageElement. */
async function decode(blob, url) {
  if (typeof createImageBitmap === 'function') {
    try { return await createImageBitmap(blob); } catch { /* Safari / odd encodings: Image below */ }
  }
  if (typeof Image !== 'function') return null;
  const src = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(blob) : url;
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('decode'));
      img.src = src;
    });
  } finally {
    if (src !== url && typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(src);
  }
}

async function loadSlot(slot, path, fetchFn, href, timeoutMs) {
  try {
    const url = new URL(path, href).href;
    const res = await fetchWithTimeout(fetchFn, url, timeoutMs);
    if (!res.ok) { cache.set(slot, null); return; }
    const image = await decode(await res.blob(), url);
    cache.set(slot, image ?? null);
  } catch {
    cache.set(slot, null);
  }
}

/**
 * Load every image the manifest lists. Safe to call more than once: later calls wait on the first.
 * fetchFn / href / timeoutMs are for tests; the game uses the page's fetch and location, and a 4 s cap.
 */
export function preloadImages({ fetch: fetchFn = globalThis.fetch, href = globalThis.location?.href ?? 'http://localhost/', timeoutMs = FETCH_MS } = {}) {
  if (pending) return pending;
  pending = (async () => {
    if (typeof fetchFn !== 'function') return;
    const manifest = await readManifest(fetchFn, href, timeoutMs);
    const jobs = [];
    for (const [slot, path] of Object.entries(manifest)) {
      if (!SLOT_SET.has(slot) || typeof path !== 'string' || !path) continue;
      jobs.push(loadSlot(slot, path, fetchFn, href, timeoutMs));
    }
    await Promise.all(jobs);
  })();
  return pending;
}

/** The decoded image for a slot, or null when it was not in the manifest or failed to load. */
export function getImage(slot) {
  return cache.get(slot) ?? null;
}

/** Drop the cache so a test can load a different manifest. Not used by the game. */
export function resetImages() {
  cache.clear();
  pending = null;
}

/** Width and height of a decoded image (ImageBitmap or HTMLImageElement). */
export function imageSize(img) {
  return { w: img.width ?? img.naturalWidth ?? 0, h: img.height ?? img.naturalHeight ?? 0 };
}

/**
 * Draw an image into a y-up canvas context (printCard / fromDrawing flip y). x, y is the lower-left corner in
 * shape units, matching fillRect under that transform.
 */
export function drawImageUp(g, img, x, y, w, h) {
  g.save();
  g.translate(x, y + h);
  g.scale(1, -1);
  g.drawImage(img, 0, 0, w, h);
  g.restore();
}

/**
 * Tile an image across a y-up box, one tile spanning the box height (repeat along x, clamp along y): the same
 * mapping as wrapS RepeatWrapping and wrapT ClampToEdgeWrapping on a wall print.
 */
export function tileImageUp(g, img, box) {
  const { w: iw, h: ih } = imageSize(img);
  if (!(iw > 0 && ih > 0 && box.w > 0 && box.h > 0)) return;
  const tileH = box.h;
  const tileW = tileH * (iw / ih);
  for (let x = box.x0; x < box.x1 - 1e-6; x += tileW) drawImageUp(g, img, x, box.y0, tileW, tileH);
}

/** Copy an image onto a new canvas of `w` x `h` pixels (y-down, as CanvasPattern and CanvasTexture expect). */
export function imageCanvas(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  return c;
}
