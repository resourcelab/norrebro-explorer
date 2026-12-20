/**
 * A printed paper cut-out from an optional image slot: the alpha silhouette is the cut, the image is the print.
 * Used when assets/img/ holds a walker, bench, grave or critter; otherwise the caller keeps its procedural drawing.
 * The card keeps the procedural piece's width and height so BASE (settings.js) still fits TOY.heights.
 */
import * as P2 from '../../../engine/print.js';
import { getImage, drawImageUp, imageSize } from '../../../assets/images.js';

/**
 * Fit the image inside w x h, standing on y = 0, centred across x, keeping the image's own aspect (letterboxed in
 * the procedural box so BASE stays the card's height).
 */
function fitted(img, w, h) {
  const { w: iw, h: ih } = imageSize(img);
  if (!(iw > 0 && ih > 0)) return { x: -w / 2, y: 0, w, h };
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  return { x: -dw / 2, y: 0, w: dw, h: dh };
}

/**
 * [pts, paint] for popup / printOnce, or null when the slot has no image or the silhouette is empty.
 * @param {string} slot
 * @param {{ w: number, h: number, res?: number, name?: string }} box  the procedural piece's drawing box
 */
export function imageCutout(slot, { w, h, res = 80, name = slot } = {}) {
  const img = getImage(slot);
  if (!img) return null;
  const fit = fitted(img, w, h);
  const pts = P2.fromDrawing((g) => drawImageUp(g, img, fit.x, fit.y, fit.w, fit.h), { w, h, res, name });
  if (!pts.length) return null;
  const paint = (P) => {
    P.draw((g) => drawImageUp(g, img, fit.x, fit.y, fit.w, fit.h));
  };
  return [pts, paint];
}
