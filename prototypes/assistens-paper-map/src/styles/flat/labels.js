/** Street names along the streets (where each named street has a stretch long enough for its name). */

export function drawStreetNames(p, labels) {
  const { g, ppu, W, H: Hh, sx, sz } = p;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const l of labels) {
    const size = Math.min(16, l.half * 1.9 * ppu);
    if (size < 7 || sx(l.x) < -100 || sx(l.x) > W + 100 || sz(l.z) < -100 || sz(l.z) > Hh + 100) continue;
    g.font = `600 ${size}px Georgia, serif`;
    if (g.measureText(l.text).width > l.length * ppu * 0.9) continue;
    g.save();
    g.translate(sx(l.x), sz(l.z));
    g.rotate(l.angle);
    g.fillStyle = '#7c6f5c';
    g.fillText(l.text, 0, 0);
    g.restore();
  }
}

export /** Where to print street names: the middle of each named street's straight stretches long enough for the name. */
function streetLabels(streets) {
  const out = [];
  const seen = new Map();
  for (const s of streets) {
    if (!s.name || s.width < 5) continue;
    for (let i = 0; i < s.pts.length - 1; i++) {
      const a = s.pts[i];
      const b = s.pts[i + 1];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 12) continue;
      const x = (a[0] + b[0]) / 2;
      const z = (a[1] + b[1]) / 2;
      const others = seen.get(s.name) ?? [];
      if (others.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 30)) continue;
      others.push([x, z]);
      seen.set(s.name, others);
      let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (angle > Math.PI / 2) angle -= Math.PI;
      if (angle < -Math.PI / 2) angle += Math.PI;
      out.push({ text: s.name, x, z, angle, length, half: s.half });
    }
  }
  return out;
}
