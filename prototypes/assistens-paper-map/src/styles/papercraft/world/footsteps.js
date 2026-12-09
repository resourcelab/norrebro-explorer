/**
 * Footsteps: a soft paper step at each footfall while the walker moves, through the harness's own sound engine
 * (H.sound, the papercraft PaperSound). Quiet and dry by design, a little lower on grass, crisper on gravel; running
 * steps come quicker (the stride stays). Nothing plays while he stands or rides a bike (world/bike-sounds.js), and no
 * sound comes from pieces rising.
 */
import { surfaceAt } from '../../../core/surface.js';

const STRIDE = 1.1; // units walked between footfalls (the walker's toy legs: about two steps a second at a walk)
const SURFACE = { grass: 'grass', gravel: 'path', paving: 'wood' }; // PaperSound's voices: wood is the dullest, a soft pavement

/** @param on () -> whether sound is on (the sound button) */
export function createFootsteps(H, game, on = () => true) {
  let last = null;
  let walked = 0;
  let foot = 0;
  H.onStep(() => {
    const p = game.state.hero; // the game moves him (drive mode)
    if (!p || !H.sound || !on()) return;
    if (p.mode !== 'walk') { last = null; walked = 0; return; } // on a bike: the bike's own sounds
    if (last) {
      const d = Math.hypot(p.x - last.x, p.z - last.z);
      walked += d < 2 ? d : 0; // a jump (a new walk home) is not a step
    }
    last = { x: p.x, z: p.z };
    if (walked < STRIDE) return;
    walked = 0;
    foot = 1 - foot;
    H.sound.step({ surface: SURFACE[surfaceAt(game, p.x, p.z)], foot });
  });
}
