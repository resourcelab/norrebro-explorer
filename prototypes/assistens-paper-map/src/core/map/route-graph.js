/**
 * The way from here to there along the streets: a graph of the overview's streets (every street in the imported area,
 * so no tile has to be loaded) and the sites' own paths (the cemetery's), and the shortest walk on it.
 *
 *   const graph = buildRouteGraph(map, { inRegion });
 *   graph.route([hx, hz], [tx, tz])  // -> { pts: [[x, z], ...], length, to: [x, z] } or null
 *
 * Streets that meet share their corner points in the data; a street that ends on another one's side (a T-junction
 * without a shared point) and a path that ends at a street are joined there. Each kind of way costs a little more or
 * less per unit, so the walk keeps to quiet streets and paths when that is barely longer: a child walks the pavement,
 * not the bus lane. The route starts at the walker and ends on the way nearest the chosen spot (a spot inside a
 * building or a yard ends at the street in front of it).
 */
const COST = { grass: 1.05, pedestrian: 0.85, living_street: 0.9, footway: 0.85, path: 0.9, cycleway: 1, residential: 1, unclassified: 1, tertiary: 1.08, secondary: 1.15, primary: 1.2, service: 1.3, busway: 1.8 };
const MERGE = 0.3; // units: points this close are one crossing
const JOIN = 1.2; // units: a street ending this close to another one's side meets it there
const JOIN_PATH = 4; // units: a site path ending this close to a street meets it (a gate in the wall)
const CELL = 8; // units: the spatial grid's cell
const OPEN_GROUND = new Set(['park', 'square', 'playground']); // overview area kinds walked straight across
const OPEN_EDGE = 1.5; // units: a way point this close to open ground's edge is on it (the street along a park)
const OPEN_MAX = 40; // way points on one area: more, and it is crossed by its own ways

export function buildRouteGraph(map, { inRegion = () => true } = {}) {
  const ways = [];
  for (const s of map.overview.streets) ways.push({ pts: s.pts, cost: COST[s.kind] ?? 1.1, path: false });
  for (const site of map.sites ?? []) for (const p of site.ground.paths) ways.push({ pts: p.pts, cost: COST[p.kind] ?? 0.9, path: true });

  // the segments, each kept only if its middle is in the walkable area
  const segs = [];
  for (const w of ways) {
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i];
      const b = w.pts[i + 1];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-6) continue;
      if (!inRegion((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      segs.push({ a, b, cost: w.cost, path: w.path, cuts: [] });
    }
  }
  const grid = new Map();
  const cellKey = (i, j) => i * 4096 + j;
  segs.forEach((s, n) => {
    const [i0, i1] = [Math.floor(Math.min(s.a[0], s.b[0]) / CELL), Math.floor(Math.max(s.a[0], s.b[0]) / CELL)];
    const [j0, j1] = [Math.floor(Math.min(s.a[1], s.b[1]) / CELL), Math.floor(Math.max(s.a[1], s.b[1]) / CELL)];
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = cellKey(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n); }
  });
  /** The segments near (x, z) within r. */
  const near = (x, z, r) => {
    const out = new Set();
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const n of grid.get(cellKey(i, j)) ?? []) out.add(n);
    }
    return out;
  };
  /** The nearest point to (x, z) on segment s: { t, x, z, d }. */
  const onSeg = (s, x, z) => {
    const [dx, dz] = [s.b[0] - s.a[0], s.b[1] - s.a[1]];
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / (dx * dx + dz * dz)));
    const [px, pz] = [s.a[0] + dx * t, s.a[1] + dz * t];
    return { t, x: px, z: pz, d: Math.hypot(px - x, pz - z) };
  };

  // the nodes: points merged on a fine grid, so streets sharing a corner meet there
  const nodes = []; // [x, z]
  const nodeAt = new Map();
  const node = (x, z) => {
    const k = `${Math.round(x / MERGE)},${Math.round(z / MERGE)}`;
    if (!nodeAt.has(k)) { nodeAt.set(k, nodes.length); nodes.push([x, z]); }
    return nodeAt.get(k);
  };
  // a way's end on another way's side (a T-junction the data doesn't share a point at, even where the end itself is
  // shared with a third way) is joined there; a path's loose end reaches further, to the street past its gate
  const uses = new Map();
  const keyOf = (p) => `${Math.round(p[0] / MERGE)},${Math.round(p[1] / MERGE)}`;
  for (const s of segs) for (const p of [s.a, s.b]) uses.set(keyOf(p), (uses.get(keyOf(p)) ?? 0) + 1);
  const joins = []; // [end, point on the other way], an extra edge each
  segs.forEach((s, n) => {
    for (const p of [s.a, s.b]) {
      const loose = uses.get(keyOf(p)) === 1;
      const reach = s.path && loose ? JOIN_PATH : JOIN;
      let best = null;
      for (const m of near(p[0], p[1], reach)) {
        if (m === n) continue;
        const o = segs[m];
        if (Math.hypot(o.a[0] - p[0], o.a[1] - p[1]) < MERGE * 2 || Math.hypot(o.b[0] - p[0], o.b[1] - p[1]) < MERGE * 2) continue; // already meet
        const hit = onSeg(o, p[0], p[1]);
        const r = s.path && o.path ? JOIN * 1.5 : reach; // a path meets another path's side close by; a street, at its gate
        if (hit.d < r && (!best || hit.d < best.hit.d)) best = { m, hit };
      }
      if (!best) continue;
      segs[best.m].cuts.push([best.hit.t, [best.hit.x, best.hit.z]]);
      joins.push([p, [best.hit.x, best.hit.z]]);
    }
  });
  // where a path crosses a street or another path between their points (the data shares no point there), both are cut
  // at the one crossing point. Streets crossing streets without a shared point are left: a bridge or an underpass.
  segs.forEach((s, n) => {
    if (!s.path) return;
    const [cx, cz] = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2];
    for (const m of near(cx, cz, Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) / 2 + 0.1)) {
      if (m === n || (segs[m].path && m < n)) continue; // each pair of paths once
      const o = segs[m];
      const hit = crossing(s.a, s.b, o.a, o.b);
      if (!hit) continue;
      s.cuts.push([hit.t, hit.p]);
      o.cuts.push([hit.u, hit.p]);
    }
  });

  // the edges: each segment, cut where something joins its side
  const edges = []; // per node: [[to, cost], ...]
  const link = (i, j, c) => {
    if (i === j) return;
    (edges[i] ??= []).push([j, c]);
    (edges[j] ??= []).push([i, c]);
  };
  const lineEdges = []; // [a node, b node, cost per unit] for routing from a point on a segment
  for (const s of segs) {
    const ts = [...s.cuts.sort((a, b) => a[0] - b[0]), [1, s.b]];
    let prev = node(...s.a);
    for (const [, p] of ts) {
      const cur = node(...p);
      const L = Math.hypot(p[0] - nodes[prev][0], p[1] - nodes[prev][1]);
      link(prev, cur, L * s.cost);
      if (prev !== cur) lineEdges.push([prev, cur, s.cost, s.path]);
      prev = cur;
    }
  }
  for (const [p, q] of joins) link(node(...p), node(...q), Math.hypot(q[0] - p[0], q[1] - p[1]) * 1.1);

  // across open ground: a park, a square or a playground has no paths in the data, but a child walks straight over it.
  // Every way point on or in one is joined to every other in it by a straight line that stays inside it.
  const openNodes = new Map(); // area index -> node indices
  const opens = map.overview.areas.filter((a) => OPEN_GROUND.has(a.kind) && a.pts.length > 2);
  const boxes = opens.map((a) => { const xs = a.pts.map((p) => p[0]); const zs = a.pts.map((p) => p[1]); return [Math.min(...xs) - 1, Math.min(...zs) - 1, Math.max(...xs) + 1, Math.max(...zs) + 1]; });
  nodes.forEach(([x, z], i) => {
    opens.forEach((a, k) => {
      const b = boxes[k];
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) return;
      if (!inside(a.pts, x, z) && edgeDistance(a.pts, x, z) > OPEN_EDGE) return;
      if (!openNodes.has(k)) openNodes.set(k, []);
      openNodes.get(k).push(i);
    });
  });
  for (const [k, list] of openNodes) {
    const a = opens[k];
    if (list.length > OPEN_MAX) continue; // a huge area with many ways in it is crossed by them already
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const [p, q] = [nodes[list[i]], nodes[list[j]]];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 1 || !staysIn(a.pts, p, q)) continue;
        link(list[i], list[j], L * COST.grass);
        lineEdges.push([list[i], list[j], COST.grass, false]);
      }
    }
  }

  // which piece of the network each node is in: a route snaps only onto the biggest (scraps at the map's edge, a
  // driveway cut off by the walkable area's edge, lead nowhere)
  const piece = new Int32Array(nodes.length).fill(-1);
  const sizes = [];
  for (let i = 0; i < nodes.length; i++) {
    if (piece[i] >= 0) continue;
    const id = sizes.length;
    const stack = [i];
    piece[i] = id;
    let n = 0;
    while (stack.length) { const k = stack.pop(); n++; for (const [j] of edges[k] ?? []) if (piece[j] < 0) { piece[j] = id; stack.push(j); } }
    sizes.push(n);
  }
  const main = sizes.indexOf(Math.max(...sizes));

  // the cut segments of the main piece, in a grid for snapping a point onto the network
  const snapGrid = new Map();
  lineEdges.forEach(([i, j], n) => {
    if (piece[i] !== main) return;
    const [a, b] = [nodes[i], nodes[j]];
    for (let x = Math.floor(Math.min(a[0], b[0]) / CELL); x <= Math.floor(Math.max(a[0], b[0]) / CELL); x++) {
      for (let z = Math.floor(Math.min(a[1], b[1]) / CELL); z <= Math.floor(Math.max(a[1], b[1]) / CELL); z++) { const k = cellKey(x, z); if (!snapGrid.has(k)) snapGrid.set(k, []); snapGrid.get(k).push(n); }
    }
  });
  // inside a site (the cemetery, behind its wall) a spot snaps onto the site's paths; outside, onto the streets only,
  // so a spot just over the wall isn't reached by a path on the wrong side of it
  const walled = (map.sites ?? []).map((site) => site.inside ?? ((x, z) => site.ground.areas.some((a) => a.kind === 'cemetery' && inside(a.pts, x, z))));
  const inSite = (x, z) => walled.some((f) => f(x, z));
  /** The nearest point on the network to (x, z): { e: line edge index, t, x, z, d } or null. */
  function snap(x, z) {
    const paths = inSite(x, z);
    for (let r = CELL; r <= CELL * 8; r *= 2) {
      let best = null;
      for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
        for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
          for (const n of snapGrid.get(cellKey(i, j)) ?? []) {
            const [a, b, , path] = lineEdges[n];
            if (path && !paths) continue;
            const hit = onSeg({ a: nodes[a], b: nodes[b] }, x, z);
            if (!best || hit.d < best.d) best = { e: n, ...hit };
          }
        }
      }
      if (best && best.d <= r) return best;
    }
    return null;
  }

  /** The shortest way from `from` to the network point nearest `to`, as points; null if there is none. */
  function route(from, to) {
    const s = snap(...from);
    const g = snap(...to);
    if (!s || !g) return null;
    const [sa, sb, sc] = lineEdges[s.e];
    const [ga, gb, gc] = lineEdges[g.e];
    const START = nodes.length;
    const GOAL = nodes.length + 1;
    const extra = new Map(); // edges to and from the two points on their segments
    const add = (i, j, c) => { if (!extra.has(i)) extra.set(i, []); extra.get(i).push([j, c]); };
    const sp = [s.x, s.z];
    const gp = [g.x, g.z];
    add(START, sa, Math.hypot(nodes[sa][0] - s.x, nodes[sa][1] - s.z) * sc);
    add(START, sb, Math.hypot(nodes[sb][0] - s.x, nodes[sb][1] - s.z) * sc);
    add(ga, GOAL, Math.hypot(nodes[ga][0] - g.x, nodes[ga][1] - g.z) * gc);
    add(gb, GOAL, Math.hypot(nodes[gb][0] - g.x, nodes[gb][1] - g.z) * gc);
    if (s.e === g.e) add(START, GOAL, Math.hypot(g.x - s.x, g.z - s.z) * sc); // both on one stretch
    const at = (i) => (i === START ? sp : i === GOAL ? gp : nodes[i]);

    // A*, the straight line (at the cheapest cost) as the estimate
    const dist = new Map([[START, 0]]);
    const back = new Map();
    const h = (i) => Math.hypot(at(i)[0] - gp[0], at(i)[1] - gp[1]) * 0.85;
    const heap = [[h(START), START]];
    const done = new Set();
    while (heap.length) {
      const [, i] = pop(heap);
      if (done.has(i)) continue;
      if (i === GOAL) break;
      done.add(i);
      for (const [j, c] of [...(edges[i] ?? []), ...(extra.get(i) ?? [])]) {
        const d = dist.get(i) + c;
        if (d < (dist.get(j) ?? Infinity)) { dist.set(j, d); back.set(j, i); push(heap, [d + h(j), j]); }
      }
    }
    if (!dist.has(GOAL)) return null;
    const pts = [];
    for (let i = GOAL; i !== undefined; i = back.get(i)) pts.push(at(i));
    pts.reverse();
    if (Math.hypot(from[0] - sp[0], from[1] - sp[1]) > 0.3) pts.unshift([from[0], from[1]]); // from the walker onto the way
    const clean = pts.filter((p, n) => n === 0 || Math.hypot(p[0] - pts[n - 1][0], p[1] - pts[n - 1][1]) > 0.05);
    let length = 0;
    for (let n = 1; n < clean.length; n++) length += Math.hypot(clean[n][0] - clean[n - 1][0], clean[n][1] - clean[n - 1][1]);
    return { pts: clean, length, to: gp };
  }

  /** For tests and tuning: the sizes of the network's separate pieces (in nodes), biggest first. */
  const pieces = () => [...sizes].sort((x, y) => y - x);

  /** For tuning: every stretch of the network as [[x, z], [x, z], in the main piece]. */
  const lines = () => lineEdges.map(([a, b]) => [nodes[a], nodes[b], piece[a] === main]);

  return { route, snap, pieces, lines, nodes: nodes.length, segments: lineEdges.length };
}

/** Where segments ab and cd cross, strictly between their ends: { t (along ab), u (along cd), p } or null. */
function crossing(a, b, c, d) {
  const [rx, rz] = [b[0] - a[0], b[1] - a[1]];
  const [sx, sz] = [d[0] - c[0], d[1] - c[1]];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  if (t <= 0.001 || t >= 0.999 || u <= 0.001 || u >= 0.999) return null;
  return { t, u, p: [a[0] + rx * t, a[1] + rz * t] };
}

/** How far (x, z) is from the polygon's edge. */
function edgeDistance(pts, x, z) {
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[j], pts[i]];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z));
  }
  return best;
}

/** Does the straight line p-q stay inside the polygon (allowing its ends on or just off the edge)? */
function staysIn(pts, p, q) {
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const hit = crossing(p, q, pts[j], pts[i]);
    if (hit && hit.t > 0.03 && hit.t < 0.97) return false;
  }
  for (const f of [0.25, 0.5, 0.75]) if (!inside(pts, p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f)) return false;
  return true;
}

/** Is (x, z) inside the polygon? */
function inside(pts, x, z) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i];
    const [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

function push(heap, item) {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (heap[p][0] <= heap[i][0]) break;
    [heap[p], heap[i]] = [heap[i], heap[p]];
    i = p;
  }
}

function pop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
      if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
      if (m === i) break;
      [heap[m], heap[i]] = [heap[i], heap[m]];
      i = m;
    }
  }
  return top;
}
