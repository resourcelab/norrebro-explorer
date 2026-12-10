/**
 * Which catalogue entries the workbench shows (?only=) and where each stands: a row per group, left to right, the rows
 * going back (−z) from the front, where the walker starts.
 */
import { CATALOGUE, GROUPS } from './catalogue.js';

const SPACING = 2.4; // units between neighbouring pieces in a row (plus each piece's own gap)
const ROW = 9; // units between rows
const MARGIN = 6; // units of plain sheet round the rows

/** @param only a group id or a piece's name, or null for everything */
export function layout(only) {
  const list = only ? only.split(',') : null; // one group or piece, or several groups (the tree lab)
  const shown = list ? CATALOGUE.filter((e) => list.includes(e.group) || list.includes(e.name)) : CATALOGUE;
  const groups = GROUPS.filter((g) => shown.some((e) => e.group === g.id)).map((g, r) => ({ ...g, z: -r * ROW }));
  const spots = [];
  let width = 0;
  for (const g of groups) {
    let x = 0;
    for (const e of shown.filter((s) => s.group === g.id)) {
      const half = (SPACING + (e.gap ?? 0)) / 2;
      x += half;
      spots.push({ e, x, z: g.z });
      x += half;
    }
    width = Math.max(width, x);
  }
  const depth = Math.max(1, groups.length) * ROW;
  const bounds = { x0: -MARGIN, x1: Math.max(width, 12) + MARGIN, z0: -depth - MARGIN, z1: MARGIN + 4 };
  return { shown, groups, spots, bounds };
}
