/**
 * The flat style's canvas and its projection: world units to screen pixels around a view that follows the walker.
 * Every drawing function takes this painter `p` and reads what it needs from it (g, ppu, sx, sz...), so the pieces
 * of the style live in their own modules and share no hidden state.
 */
import { COLOURS } from './colours.js';

export function createPainter() {
  const canvas = document.createElement('canvas');
  canvas.className = 'flat-map';
  document.body.appendChild(canvas);
  const p = {
    canvas,
    g: canvas.getContext('2d'),
    W: 0,
    H: 0,
    dpr: 1,
    ppu: 1, // pixels per world unit
    view: { x: 0, z: 0 }, // the world point in the middle of the screen
    sx: (x) => (x - p.view.x) * p.ppu + p.W / 2,
    sz: (z) => (z - p.view.z) * p.ppu + p.H / 2,
    /** Whether a box [x0, z0, x1, z1] (units) is on screen (with a margin). */
    visible: ([x0, z0, x1, z1]) => p.sx(x1) > -50 && p.sx(x0) < p.W + 50 && p.sz(z1) > -50 && p.sz(z0) < p.H + 50,
    /** A path along world points, closed or not (fill or stroke it after). */
    trace: (pts, close = true) => { const { g } = p; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(p.sx(x), p.sz(z)) : g.moveTo(p.sx(x), p.sz(z)))); if (close) g.closePath(); },
    /** A filled circle of radius r (units), at least a pixel. */
    dot: (x, z, r, fill) => { const { g } = p; g.fillStyle = fill; g.beginPath(); g.arc(p.sx(x), p.sz(z), Math.max(1, r * p.ppu), 0, 2 * Math.PI); g.fill(); },
    /** A w × d rectangle (units) centred on (x, z), turned by angle (radians), in the current fill. */
    turnedRect: (x, z, angle, w, d) => {
      const { g, ppu } = p;
      g.save();
      g.translate(p.sx(x), p.sz(z));
      g.rotate(angle);
      g.fillRect((-w / 2) * ppu, (-d / 2) * ppu, w * ppu, d * ppu);
      g.restore();
    },
    /** Text centred on (x, z), size px, on a plate or with a white halo. */
    label: (text, x, z, size, bold = false, plate = null) => {
      const { g } = p;
      g.font = `${bold ? 700 : 600} ${size}px "Helvetica Neue", Arial, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const px = p.sx(x);
      const pz = p.sz(z);
      if (plate) {
        const w = g.measureText(text).width + 8;
        g.fillStyle = plate;
        g.strokeStyle = COLOURS.ink;
        g.lineWidth = 1;
        g.fillRect(px - w / 2, pz - size * 0.75, w, size * 1.5);
        g.strokeRect(px - w / 2, pz - size * 0.75, w, size * 1.5);
      } else {
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(255,255,255,0.85)';
        g.strokeText(text, px, pz);
      }
      g.fillStyle = COLOURS.ink;
      g.fillText(text, px, pz);
    },
    resize() {
      p.dpr = Math.min(2, devicePixelRatio || 1);
      p.W = innerWidth;
      p.H = innerHeight;
      canvas.width = p.W * p.dpr;
      canvas.height = p.H * p.dpr;
    },
  };
  addEventListener('resize', p.resize);
  p.resize();
  return p;
}
