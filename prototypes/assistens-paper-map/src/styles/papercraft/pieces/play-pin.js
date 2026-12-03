/**
 * A play place's marker (kind play-pin): a round paper sign on a slim post, in the kind's colour, with a pictogram cut
 * in white: a slide for a playground, a ball for a court, a book for a library... Taller than a corner sign, so it
 * shows over the hedges and the parked cars. One card; returns [pts, paint].
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { PLAY_KINDS } from '../../../data/play-places.js';

const D = P2.draw2;
const POST_H = 2.5;
const R = 0.62; // the disc
const CY = POST_H + R * 0.8;

/** The pictograms, centred on (0, 0), about 0.8 units across: (g, light, dark) where light and dark are fills. */
const PICTO = {
  playground: (g, w) => { // a slide with its ladder
    g.fillStyle = w;
    D.rect(g, -0.34, -0.36, 0.08, 0.7); D.rect(g, -0.2, -0.36, 0.08, 0.7);
    for (const y of [-0.2, 0, 0.2]) D.rect(g, -0.34, y, 0.22, 0.05);
    D.poly(g, [[-0.12, 0.34], [0.0, 0.34], [0.38, -0.3], [0.38, -0.38], [0.26, -0.38]]);
  },
  pitch: (g, w, k) => { // a football
    g.fillStyle = w; D.ell(g, 0, 0, 0.34, 0.34);
    g.fillStyle = k; D.poly(g, [[0, 0.12], [0.11, 0.04], [0.07, -0.1], [-0.07, -0.1], [-0.11, 0.04]]);
    for (const a of [0, 1.26, 2.51, 3.77, 5.03]) D.ell(g, Math.sin(a) * 0.27, Math.cos(a) * 0.27, 0.06, 0.06);
  },
  skate: (g, w) => { // a skateboard
    g.fillStyle = w; D.rect(g, -0.38, 0, 0.76, 0.12, 0.06);
    D.ell(g, -0.22, -0.08, 0.08, 0.08); D.ell(g, 0.22, -0.08, 0.08, 0.08);
  },
  'sports-hall': (g, w) => { // a shuttlecock
    g.fillStyle = w; D.poly(g, [[-0.26, 0.34], [0.26, 0.34], [0.1, -0.12], [-0.1, -0.12]]);
    D.ell(g, 0, -0.2, 0.13, 0.13);
  },
  swimming: (g, w) => { // a swimmer's head over two waves
    g.fillStyle = w; D.ell(g, -0.08, 0.2, 0.12, 0.12);
    for (const y of [-0.06, -0.26]) D.poly(g, [[-0.38, y], [-0.2, y + 0.08], [0, y], [0.2, y + 0.08], [0.38, y], [0.38, y - 0.08], [0.2, y], [0, y - 0.08], [-0.2, y], [-0.38, y - 0.08]]);
  },
  sledding: (g, w) => { // a sled
    g.fillStyle = w; D.rect(g, -0.3, 0, 0.56, 0.1, 0.03);
    D.rect(g, -0.22, -0.16, 0.06, 0.18); D.rect(g, 0.12, -0.16, 0.06, 0.18);
    D.poly(g, [[-0.38, -0.2], [0.3, -0.2], [0.38, -0.1], [0.32, -0.1], [0.27, -0.14], [-0.38, -0.14]]);
  },
  fitness: (g, w) => { // a dumbbell
    g.fillStyle = w; D.rect(g, -0.26, -0.04, 0.52, 0.08);
    D.rect(g, -0.36, -0.16, 0.1, 0.32, 0.03); D.rect(g, 0.26, -0.16, 0.1, 0.32, 0.03);
  },
  'table-tennis': (g, w) => { // a bat and a ball
    g.fillStyle = w; D.ell(g, -0.06, 0.08, 0.24, 0.26);
    D.poly(g, [[0.06, -0.14], [0.14, -0.08], [0.3, -0.3], [0.22, -0.36]]);
    D.ell(g, 0.26, 0.26, 0.07, 0.07);
  },
  library: (g, w) => { // an open book
    g.fillStyle = w; D.poly(g, [[-0.38, 0.2], [-0.04, 0.26], [-0.02, -0.2], [-0.38, -0.26]]);
    D.poly(g, [[0.38, 0.2], [0.04, 0.26], [0.02, -0.2], [0.38, -0.26]]);
  },
  culture: (g, w) => { // a star
    g.fillStyle = w;
    const pts = [];
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.15 : 0.36; const a = (i / 10) * Math.PI * 2; pts.push([Math.sin(a) * r, Math.cos(a) * r]); }
    D.poly(g, pts);
  },
  park: (g, w) => { // a tree
    g.fillStyle = w; D.ell(g, 0, 0.1, 0.28, 0.26); D.rect(g, -0.05, -0.36, 0.1, 0.3);
  },
};

const made = new Map();
/** The marker for a kind of play place (made once per kind and shared). */
export function playPin(kind) {
  if (made.has(kind)) return made.get(kind);
  const color = PLAY_KINDS[kind]?.color ?? '#5a6470';
  const picto = PICTO[kind] ?? PICTO.culture;
  const piece = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink('#6f7275'); // the post
    D.rect(g, -0.05, 0, 0.1, POST_H + 0.1);
    g.fillStyle = ink('#fbfaf5'); // a white rim, then the kind's colour
    D.ell(g, 0, CY, R, R);
    g.fillStyle = ink(color);
    D.ell(g, 0, CY, R - 0.07, R - 0.07);
    g.save();
    g.translate(0, CY);
    picto(g, ink('#fbfaf5', 'print'), ink(color, 'print'));
    g.restore();
  }, { w: R * 2 + 0.2, h: CY + R + 0.1, res: 110, name: `play pin (${kind})` });
  made.set(kind, piece);
  return piece;
}
