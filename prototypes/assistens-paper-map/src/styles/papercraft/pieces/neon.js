/**
 * The neon signs of Superkilen's Red Square (core/sites/red-square/): signs from shops round the world, high on poles.
 * Drawn as cards: a grey pole, a dark sign board, and a glowing tube shape on it (no words, so it reads at any size and
 * in any language): the Qatari dentist's tooth, a star, a cup, a heart, a sun.
 *
 *   neonSign(sign)  -> a drawn piece (P2.drawnPiece), 1.6 wide, 3.4 tall at scale 1
 */
import * as P2 from '../../../engine/print.js';

const D = P2.draw2;
const POLE = '#6d7277';
const BOARD = '#2a2530';
const TUBE = { tooth: '#7fe3ff', star: '#ff4a5a', cup: '#ffd24a', heart: '#ff6fc8', sun: '#ffb04a' };

/** Each sign's tube as a path, in the board's frame: centre (0, 2.7), about ±0.45 across. */
const SHAPES = {
  tooth: (g) => { // a molar: a rounded crown and two roots
    g.moveTo(-0.4, 3.0); g.quadraticCurveTo(-0.42, 3.2, -0.2, 3.18); g.quadraticCurveTo(0, 3.1, 0.2, 3.18);
    g.quadraticCurveTo(0.42, 3.2, 0.4, 3.0); g.quadraticCurveTo(0.38, 2.7, 0.28, 2.25); g.lineTo(0.12, 2.25);
    g.lineTo(0.05, 2.6); g.lineTo(-0.05, 2.6); g.lineTo(-0.12, 2.25); g.lineTo(-0.28, 2.25);
    g.quadraticCurveTo(-0.38, 2.7, -0.4, 3.0);
  },
  star: (g) => { for (let k = 0; k <= 10; k++) { const r = k % 2 ? 0.2 : 0.46; const a = Math.PI / 2 + (k * Math.PI) / 5; const [x, y] = [Math.cos(a) * r, 2.7 + Math.sin(a) * r]; if (k) g.lineTo(x, y); else g.moveTo(x, y); } },
  cup: (g) => { g.moveTo(-0.32, 3.0); g.lineTo(-0.24, 2.35); g.lineTo(0.2, 2.35); g.lineTo(0.28, 3.0); g.closePath(); g.moveTo(0.26, 2.85); g.quadraticCurveTo(0.5, 2.8, 0.24, 2.55); g.moveTo(-0.1, 3.1); g.quadraticCurveTo(-0.02, 3.2, -0.1, 3.3); g.moveTo(0.06, 3.1); g.quadraticCurveTo(0.14, 3.2, 0.06, 3.3); },
  heart: (g) => { g.moveTo(0, 2.3); g.bezierCurveTo(-0.5, 2.65, -0.42, 3.15, 0, 2.95); g.bezierCurveTo(0.42, 3.15, 0.5, 2.65, 0, 2.3); },
  sun: (g) => { g.moveTo(0.22, 2.7); g.arc(0, 2.7, 0.22, 0, Math.PI * 2); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.moveTo(Math.cos(a) * 0.3, 2.7 + Math.sin(a) * 0.3); g.lineTo(Math.cos(a) * 0.46, 2.7 + Math.sin(a) * 0.46); } },
};

export const neonSign = (sign) => P2.drawnPiece((g, ink) => {
  g.fillStyle = ink(POLE);
  D.rect(g, -0.05, 0, 0.1, 2.15);
  g.fillStyle = ink(BOARD);
  D.rect(g, -0.62, 2.1, 1.24, 1.24, 0.08);
  const colour = TUBE[sign] ?? TUBE.star;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  for (const [w, c] of [[0.14, P2.shade(colour, -0.35)], [0.07, colour], [0.025, '#ffffff']]) { // a glow, the tube, its bright core
    g.strokeStyle = ink(c, 'print');
    g.lineWidth = w;
    g.beginPath();
    (SHAPES[sign] ?? SHAPES.star)(g);
    g.stroke();
  }
}, { w: 1.6, h: 3.4, name: `neon ${sign}` });

export const NEON_SIGNS = Object.keys(SHAPES);
