/**
 * The print sheet (?prints): the artwork of every piece drawn as one card, exactly as the paper kit prints it, flat
 * and sharp on a plain page, for working on the drawing itself.
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';

const PX_PER_UNIT = 160;
const MAX_PX = 900;

/** @param shown catalogue entries; those with a print() are drawn */
export function showPrints(shown) {
  document.body.classList.add('prints');
  const sheet = document.createElement('main');
  sheet.className = 'sheet';
  for (const e of shown.filter((x) => x.print)) {
    const [pts, paint] = e.print();
    const { canvas } = P2.printCard(pts, { paint, pxPerUnit: PX_PER_UNIT, maxPx: MAX_PX });
    const fig = document.createElement('figure');
    const caption = document.createElement('figcaption');
    caption.textContent = e.name;
    fig.append(canvas, caption);
    sheet.append(fig);
  }
  if (!sheet.children.length) sheet.textContent = 'None of these pieces is drawn as a single card.';
  document.body.prepend(sheet);
}
