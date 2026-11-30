/**
 * The cut-away: a block (or a tree) standing between the camera and the walker folds down, away from him, while he is
 * behind it, and rises again once he walks out. Behind a tall block the camera swings round first (the harness's sight
 * assist, widened in index.js); the block folds only if he is still hidden after PATIENCE seconds, so the walker (3.5 m, under the shop signs) is never lost behind a five-storey
 * block. Every CHECK seconds it looks along the line from the walker toward the camera, as far as the tallest block
 * could hide him, a little wider than he is, and tells the presenter which blocks are in the way.
 */
import { inPolygon } from '../../../core/map/math.js';

const CHECK = 0.2; // seconds
const REACH = 12; // units toward the camera: a tall block this far off can still hide him at the street zoom
const SIDES = [-0.45, 0, 0.45]; // units either side of the line (his width, and a little room)
const PATIENCE = 1.4; // seconds a tall block may hide him while the camera swings round, before it folds

/**
 * @param targets what to tell: [{ cutAway(ids) }] (the presenter for blocks, the tree layer for trees)
 * @param blocks Map id -> footprint pts (units) of the blocks and trees that may hide him
 * @param tall the ids of the blocks the camera looks round before they fold (three storeys and up)
 */
export function createCutaway(H, targets, blocks, tall = new Set()) {
  let since = 0;
  const hiding = new Map(); // tall id -> seconds it has hidden him so far
  H.onStep((t, dt) => {
    since += dt;
    if (since < CHECK) return;
    since = 0;
    const hero = H.hero.group.position;
    const cam = H.camera.position;
    const [dx, dz] = [cam.x - hero.x, cam.z - hero.z];
    const L = Math.hypot(dx, dz) || 1;
    const [ux, uz] = [dx / L, dz / L];
    const reach = Math.min(REACH, L);
    const inWay = new Set();
    for (const [id, pts] of blocks) {
      const [bx, bz] = pts[0];
      if (Math.hypot(bx - hero.x, bz - hero.z) > reach + 12) continue; // far off: skip the closer look
      for (const side of SIDES) {
        let hit = false;
        for (let s = 0.4; s <= reach && !hit; s += 0.3) hit = inPolygon(hero.x + ux * s - uz * side, hero.z + uz * s + ux * side, pts);
        if (hit) { inWay.add(id); break; }
      }
    }
    // a tall block waits while the camera swings round; if it still hides him after that, it folds
    for (const id of [...hiding.keys()]) if (!inWay.has(id)) hiding.delete(id);
    for (const id of [...inWay]) {
      if (!tall.has(id)) continue;
      const t = (hiding.get(id) ?? 0) + CHECK;
      hiding.set(id, t);
      if (t < PATIENCE) inWay.delete(id);
    }
    for (const t of targets) t.cutAway(inWay);
  });
}
