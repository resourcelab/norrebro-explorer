/** The flat style's ground: areas, sidewalks and cycle tracks, footways and roads, and the paint on them. */
import { COLOURS } from './colours.js';
import { sideBand } from '../../core/map/sides.js';

/** Roads, footways and areas of one layer set. */
export function drawGround(p, L) {
  const { g, ppu, visible, trace } = p;
  for (const { f, box } of L.areas) if (visible(box)) { g.fillStyle = COLOURS[f.kind] ?? COLOURS.square; trace(f.pts); g.fill(); }
  // sidewalks and cycle tracks beside the roads (core/world/features.js sidesOf), then footways and cycleways
  for (const { f, box } of L.streets) {
    if (!visible(box) || !f.sides) continue;
    f.sides.forEach((side, i) => {
      if (side.sidewalk) { g.fillStyle = COLOURS.sidewalk; trace(sideBand(f.pts, i, f.half - 0.02, f.half + side.sidewalk)); g.fill(); }
    });
  }
  for (const { f, box } of L.streets) {
    if (!visible(box)) continue;
    const road = f.width >= 5;
    if ((road && f.sides) || f.sidepath) continue; // a sidepath: the road's own sides draw it
    g.strokeStyle = road ? COLOURS.casing : f.kind === 'cycleway' ? COLOURS.cycle : COLOURS.path;
    g.lineWidth = Math.max(1, (f.half * 2 + (road ? 0.5 : 0)) * ppu);
    trace(f.pts, false);
    g.stroke();
  }
  for (const { f, box } of L.streets) {
    if (!visible(box) || !f.sides) continue;
    g.strokeStyle = COLOURS.casing; // the kerb
    g.lineWidth = Math.max(1, (f.half * 2 + 0.12) * ppu);
    trace(f.pts, false);
    g.stroke();
  }
  for (const { f, box } of L.streets) {
    if (!visible(box) || f.width < 5) continue;
    g.strokeStyle = f.kind === 'pedestrian' ? COLOURS.footway : COLOURS.road;
    g.lineWidth = Math.max(1, f.half * 2 * ppu);
    trace(f.pts, false);
    g.stroke();
    (f.sides ?? []).forEach((side, i) => { // the cycle track (the road's outer strip) or a painted lane
      if (!side.track && !side.lane) return;
      g.fillStyle = COLOURS.cycle;
      const edge = f.half - side.track;
      trace(side.track ? sideBand(f.pts, i, edge, f.half) : sideBand(f.pts, i, edge - 0.32, edge));
      g.fill();
      if (side.track) { g.strokeStyle = COLOURS.casing; g.lineWidth = 1; trace(sideBand(f.pts, i, edge, edge + 0.001), false); g.stroke(); }
    });
  }
}

/** Paint on the ground: zebra crossings, pitch lines, hopscotch (the same marks the papercraft ground prints). */
export function drawMarkings(p, map, layers) {
  const { g, ppu, sx, sz, visible } = p;
  const turned = (x, z, angle, fn) => { g.save(); g.translate(sx(x), sz(z)); g.rotate(angle); g.scale(ppu, ppu); fn(); g.restore(); };
  for (const tile of map.tiles()) {
    for (const c of tile.plan?.crossings ?? []) {
      if (!visible([c.x - 3, c.z - 3, c.x + 3, c.z + 3])) continue;
      turned(c.x, c.z, c.along, () => {
        g.fillStyle = '#ffffff';
        const bars = Math.max(3, Math.round(c.length / 0.18));
        for (let k = 0; k < bars; k++) g.fillRect(-0.32, -c.length / 2 + (k + 0.2) * (c.length / bars), 0.64, (c.length / bars) * 0.55);
      });
    }
    for (const h of tile.plan?.schoolyards?.hopscotch ?? []) {
      turned(h.x, h.z, h.angle, () => {
        g.lineWidth = 0.05;
        [[0, 0], [1, 0], [2, -0.5], [2, 0.5], [3, 0], [4, -0.5], [4, 0.5], [5, 0]].forEach(([u, v], n) => { g.strokeStyle = ['#9a8f7a', '#e0a33a', '#5aa0c8', '#d4537e'][n % 4]; g.strokeRect((u - 2.5) * 0.32, (v - 0.5) * 0.32, 0.32, 0.32); });
      });
    }
  }
  for (const { f, box } of layers.areas) {
    if (f.kind !== 'pitch' || !f.axis || !visible(box)) continue;
    const { x, z, angle, length, width } = f.axis;
    turned(x, z, angle, () => {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 0.06;
      g.strokeRect(-(length - 0.2) / 2, -(width - 0.2) / 2, length - 0.2, width - 0.2);
      g.beginPath(); g.moveTo(0, -(width - 0.2) / 2); g.lineTo(0, (width - 0.2) / 2); g.stroke();
      g.beginPath(); g.arc(0, 0, Math.min(width * 0.18, 1), 0, 2 * Math.PI); g.stroke();
    });
  }
}
