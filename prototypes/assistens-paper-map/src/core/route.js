/**
 * Go there: the child picks a spot on the big map, and a route along the streets (core/map/route-graph.js) leads
 * from the walker to it.
 *
 *   const guide = createGuide(game);
 *   guide.to(x, z, { name })   // -> the route, or null if there is no way there
 *   guide.clear()
 *
 * game.state.route, while one is on:
 *   pts       [[x, z], ...] from the walker to the end: the part behind him is trimmed as he walks
 *   to        [x, z] where it ends (on the way nearest the chosen spot)
 *   name      what is there, if the map knew (a park, a church, a street)
 *   left      units still to walk
 *   arrived   true for a moment once he is there (then the route goes)
 *   version   bumps whenever pts is made anew (a new route, or he left it and a new one was found): styles redraw then
 *
 * Wandering off the route for a while finds a new one from where he is. No drawing here: styles draw state.route.
 */
import { buildRouteGraph } from './map/route-graph.js';

const ARRIVE = 2.2; // units (11 m): this close to the end counts as there
const OFF = 5; // units: further than this from the route...
const OFF_SECONDS = 1.5; // ...for this long finds a new route
const SHOW_ARRIVED = 3; // seconds the "you're there" shows before the route goes
const TRIM_EVERY = 0.15; // seconds

export function createGuide(game) {
  let graph = null; // built on first use: the whole area's streets
  const graphOf = () => (graph ??= buildRouteGraph(game.map, { inRegion: game.query.inRegion }));
  let off = 0;
  let since = 0;
  let arrivedAt = null;
  let version = 0;

  function make(x, z, name) {
    const h = game.state.hero;
    const r = graphOf().route([h.x, h.z], [x, z]);
    if (!r) return null;
    version++;
    return { pts: r.pts, to: r.to, chosen: [x, z], name, left: r.length, arrived: false, version };
  }

  const guide = {
    /** A route from the walker to (x, z). Returns it (also game.state.route), or null if there is no way there. */
    to(x, z, { name = null } = {}) {
      const r = make(x, z, name);
      game.state.route = r;
      off = 0;
      arrivedAt = null;
      return r;
    },
    clear() { game.state.route = null; arrivedAt = null; },
    /** The route for a spot, without setting it (to show how far before the child says yes). */
    preview(x, z) {
      const h = game.state.hero;
      return graphOf().route([h.x, h.z], [x, z]);
    },
    /** The street graph itself (for tuning and tests). */
    graph: () => graphOf(),
  };

  game.onFrame((state, dt) => {
    const r = state.route;
    if (!r) return;
    if (r.arrived) { if (state.time - arrivedAt > SHOW_ARRIVED) guide.clear(); return; }
    since += dt;
    if (since < TRIM_EVERY) return;
    const step = since;
    since = 0;
    const h = state.hero;
    // the nearest point on the route ahead (look a few stretches on from the start: he walks it in order)
    let best = { d: Infinity, k: 0, p: r.pts[0] };
    const upto = Math.min(r.pts.length - 1, 12);
    for (let k = 0; k < upto; k++) {
      const [a, b] = [r.pts[k], r.pts[k + 1]];
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((h.x - a[0]) * dx + (h.z - a[1]) * dz) / L2));
      const p = [a[0] + dx * t, a[1] + dz * t];
      const d = Math.hypot(p[0] - h.x, p[1] - h.z);
      if (d < best.d) best = { d, k, p };
    }
    if (Math.hypot(r.to[0] - h.x, r.to[1] - h.z) < ARRIVE) {
      r.arrived = true;
      r.pts = [];
      r.left = 0;
      arrivedAt = state.time;
      return;
    }
    if (best.d > OFF) {
      off += step;
      if (off > OFF_SECONDS) { const again = make(...r.chosen, r.name); if (again) state.route = again; off = 0; }
      return;
    }
    off = 0;
    // the walked part goes: the route now starts beside him
    r.pts = [best.p, ...r.pts.slice(best.k + 1)];
    let left = 0;
    for (let n = 1; n < r.pts.length; n++) left += Math.hypot(r.pts[n][0] - r.pts[n - 1][0], r.pts[n][1] - r.pts[n - 1][1]);
    r.left = left;
  });

  return guide;
}
