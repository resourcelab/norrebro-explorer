/**
 * The paper lid print for a wall or a small roof (props.js uses it). The walls, hedges, fences and gate posts themselves
 * are solid now, in the look of the 3D trees: pieces/real/walls.js.
 */
import * as P2 from '../../../engine/print.js';

export const lidPaint = (col) => (P) => {
  P.gradient(P2.shade(col, 0.1), P2.shade(col, -0.1), 0.5);
  P.marks('tick', { color: P2.shade(col, -0.35), alpha: 0.3, size: 0.06 });
};
