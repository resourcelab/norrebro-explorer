/** The walker (an arrow in a red disc, turned the way he walks) and the cyclists. */
import { COLOURS } from './colours.js';

export function drawRider(p, r) {
  const { W, H: Hh, sx, sz, dot } = p;
  if (sx(r.x) < -20 || sx(r.x) > W + 20 || sz(r.z) < -20 || sz(r.z) > Hh + 20) return;
  dot(r.x, r.z, 0.3, '#2c3a5a');
}

export function drawHero(p, h, colour = COLOURS.hero) {
  const { g, ppu, sx, sz } = p;
  const R = Math.max(7, 0.45 * ppu); // about the walker's own size (2 × life, config.js TOY): he fits under a shop sign
  g.save();
  g.translate(sx(h.x), sz(h.z));
  g.fillStyle = 'rgba(0,0,0,0.2)';
  g.beginPath();
  g.arc(2, 3, R, 0, 2 * Math.PI);
  g.fill();
  g.rotate(Math.atan2(Math.cos(h.heading), Math.sin(h.heading))); // heading 0 faces south (down the screen)
  g.fillStyle = colour;
  g.strokeStyle = '#fff';
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(0, 0, R, 0, 2 * Math.PI);
  g.fill();
  g.stroke();
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(R * 0.75, 0);
  g.lineTo(-R * 0.35, -R * 0.45);
  g.lineTo(-R * 0.35, R * 0.45);
  g.closePath();
  g.fill();
  g.restore();
}
