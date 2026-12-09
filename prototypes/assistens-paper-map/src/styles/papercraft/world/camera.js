/**
 * The papercraft camera for the game's zooms (LENS in settings.js): it eases the harness camera's distance and pitch
 * over, and retunes the lens (haze, tilt-shift blur) so each zoom reads.
 *
 * Down a street it turns to look along it: the blocks then stand either side of the walker, not between him and you
 * (on Nørrebrogade, which runs north-west, the camera swings round 45°). Up to FOLLOW.max degrees either way, since
 * the printed cards are made to be seen from the south; a street running east-west gets the most it allows. It eases
 * round slowly and only changes its mind for a turn of a few degrees, so it never swims; in parks and squares, away
 * from any street, it eases back to north. Not at the map view. The keys and the pad turn with it (up: away from you).
 */
import { LENS } from '../settings.js';
import { segmentDistance } from '../../../core/map/math.js';

const EASE = 0.6; // seconds to settle into the other zoom
const FOLLOW = { max: 45, reach: 2.6, every: 0.4, change: 7, ease: 1.2 }; // degrees, units, seconds, degrees, 1/s

export function createCamera(H, start, game = null) {
  let mode = start;
  let from = { dist: LENS[start].dist, pitch: LENS[start].pitch };
  let t = 1;
  let lensDone = false;

  // the lens exists once the harness has started: retune it on the next step after a switch
  function tuneLens() {
    if (lensDone || !H.post) return;
    const z = LENS[mode];
    H.post.o.hazeStart = z.haze[0];
    H.post.o.hazeEnd = z.haze[1];
    Object.assign(H.post.o, z.blur);
    H.post.apply();
    lensDone = true;
  }

  // along the street: the road (a street with sides: kerbs, pavements) under or right by the walker, its direction as a camera turn (degrees, + = the
  // camera swings round to the west of south: harness view.yaw)
  let along = 0;
  let since = Infinity;
  function streetYaw() {
    const h = game.state.hero;
    let best = null;
    for (const s of game.map.features('streets')) {
      if (!s.sides || s.width < 5 || s.box[0] > h.x + 4 || s.box[2] < h.x - 4 || s.box[1] > h.z + 4 || s.box[3] < h.z - 4) continue;
      for (let i = 0; i < s.pts.length - 1; i++) {
        const d = segmentDistance(h.x, h.z, s.pts[i], s.pts[i + 1]) - s.half;
        if (d < FOLLOW.reach && (!best || d < best.d)) best = { d, a: s.pts[i], b: s.pts[i + 1] };
      }
    }
    if (!best) return 0;
    let [dx, dz] = [best.b[0] - best.a[0], best.b[1] - best.a[1]];
    if (dz > 0) [dx, dz] = [-dx, -dz]; // the way along it that looks north-ish, away from the camera's side
    const yaw = (Math.atan2(-dx, -dz) * 180) / Math.PI; // the camera looks along (-sin yaw, -cos yaw)
    return Math.max(-FOLLOW.max, Math.min(FOLLOW.max, yaw));
  }
  if (game) {
    H.onStep((time, dt) => {
      since += dt;
      if (since >= FOLLOW.every) {
        since = 0;
        const want = mode === 'map' ? 0 : streetYaw();
        if (Math.abs(want - along) > FOLLOW.change || (want === 0 && along !== 0)) along = want;
      }
      H.view.tyaw += (along - H.view.tyaw) * Math.min(1, dt * FOLLOW.ease);
    });
  }

  H.onStep((time, dt) => {
    tuneLens();
    if (t >= 1) return;
    t = Math.min(1, t + dt / EASE);
    const e = t * t * (3 - 2 * t);
    H.view.dist = from.dist + (LENS[mode].dist - from.dist) * e;
    H.view.tpitch = from.pitch + (LENS[mode].pitch - from.pitch) * e;
  });
  // restart() puts the camera back to its first distance: keep the zoom the player chose
  H.onRestart(() => {
    H.view.dist = LENS[mode].dist;
    H.view.tpitch = H.view.pitch = LENS[mode].pitch;
  });
  H.view.pitchMin = LENS[start].pitchMin;
  H.view.pitchMax = LENS[start].pitchMax;

  return {
    /** Switch zoom (a key of LENS); instant: no easing (for the first frame). */
    set(to, { instant = false } = {}) {
      from = { dist: H.view.dist, pitch: H.view.tpitch };
      mode = to;
      t = instant ? 0.999 : 0;
      H.view.pitchMin = LENS[mode].pitchMin;
      H.view.pitchMax = LENS[mode].pitchMax;
      lensDone = false;
    },
  };
}
