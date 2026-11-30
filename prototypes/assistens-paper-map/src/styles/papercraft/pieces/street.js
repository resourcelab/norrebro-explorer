/**
 * Street life: a bike rack with three parked bikes, and cyclists on Copenhagen city bikes (printed facing right; the
 * style flips them to ride left).
 * Each returns [pts, paint] for H.printed / popup.
 */
import * as P2 from 'papercraft/lib/paperkit-2d.js';

const D = P2.draw2;
const TYRE = '#2b2b2b';
const FRAME = '#3a3a36';
const BIKE_COLOURS = ['#c4523a', '#2c3a5a', '#e8b93a', '#5f9a48', '#7a4a8a'];

/**
 * A Copenhagen bike rack: a galvanised steel rack, a long rail on low hoops, with four city bikes parked in it in a
 * staggered row, each its own colour, some with a basket or a pannier (drawBike, at rack scale). Standing on y = 0,
 * about 0.85 tall (BASE.bikeRack in settings.js).
 */
export const bikeRack = () => P2.drawnPiece((g, ink) => {
  const r = P2.rng(4417);
  const STEEL = '#a9adae';
  const looks = [
    { colour: '#2c3a5a', stepThrough: true, front: 'basket', back: 'rack' },
    { colour: '#c4523a', stepThrough: false, front: 'none', back: 'bag' },
    { colour: '#e6dcc4', stepThrough: true, front: 'none', back: 'rack' },
    { colour: '#5f9a48', stepThrough: true, front: 'basket', back: 'bag' },
  ];
  // the rack: a ground strip, hoops for the front wheels, the rail along the top
  g.fillStyle = ink('#8a8a86');
  D.rect(g, -1.95, 0, 3.9, 0.05);
  g.fillStyle = ink(STEEL);
  for (let k = 0; k < 4; k++) {
    const x = -1.25 + k * 0.84;
    D.rect(g, x - 0.025, 0, 0.05, 0.3);
  }
  D.rect(g, -1.75, 0.27, 3.5, 0.045, 0.02);
  // the bikes, back to front, each a little lower and further right: a row parked nose into the rack
  looks.forEach((look, k) => {
    g.save();
    g.translate(-1.3 + k * 0.86, 0.02);
    g.scale(0.6, 0.6);
    drawBike(g, ink, { ...look, r, bold: 1.7 });
    g.restore();
  });
  g.fillStyle = ink(P2.shade(STEEL, 0.25), 'print'); // the rail's shine, in front of the wheels
  D.rect(g, -1.75, 0.3, 3.5, 0.012);
}, { w: 4.0, h: 0.95, res: 140, name: 'bike rack' });

/** A thick straight stroke from (x0, y0) to (x1, y1), as a polygon (so it cuts and prints like any other part). */
function bar(g, x0, y0, x1, y1, w) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1;
  const [nx, ny] = [(-(y1 - y0) / L) * (w / 2), ((x1 - x0) / L) * (w / 2)];
  D.poly(g, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]);
}

/**
 * A Copenhagen city bike, side on, front to the right, standing on y = 0 (wheels of radius 0.34; about 1.3 tall at the
 * bars): spoked wheels, mudguards, a step-through or crossbar frame, chain guard, rear rack, leather saddle, upright
 * bars, a dynamo lamp, the crank with both pedals, and what it carries (front: 'basket' | 'none'; back: 'rack' | 'bag'
 * | 'child'). r: a random stream for the small choices. Returns where a rider sits and reaches: { seat, headTube, pA,
 * pB } (pA the front pedal, pB the back one). bold thickens the frame and mudguards for a bike drawn small.
 */
export function drawBike(g, ink, { colour, stepThrough = true, front = 'none', back = 'rack', r = Math.random, bold = 1 }) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const R = [-0.56, 0.36]; // rear and front hubs, and the wheels' radius
  const F = [0.6, 0.36];
  const WR = 0.34;
  const crank = [0.02, 0.34];
  const seat = [-0.2, 0.98];
  const headTube = [0.42, 0.86];

  // the wheels: tyre, the silver rim, the light between the spokes, spokes, hub
  for (const [x, y] of [R, F]) {
    g.fillStyle = ink(TYRE);
    D.ell(g, x, y, WR, WR);
    g.fillStyle = ink('#c9c4ba', 'print');
    D.ell(g, x, y, WR - 0.045, WR - 0.045);
    g.fillStyle = ink('#ede4d0', 'print');
    D.ell(g, x, y, WR - 0.07, WR - 0.07);
    g.fillStyle = ink('#9a948a', 'print');
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI; bar(g, x - Math.cos(a) * (WR - 0.07), y - Math.sin(a) * (WR - 0.07), x + Math.cos(a) * (WR - 0.07), y + Math.sin(a) * (WR - 0.07), 0.011); }
    g.fillStyle = ink('#6f6a62', 'print');
    D.ell(g, x, y, 0.035, 0.035);
  }
  // mudguards over both wheels
  g.fillStyle = ink(colour);
  for (const [x, y] of [R, F]) {
    const arc = [];
    for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.05 + 0.75 * (k / 10)) + (x > 0 ? -0.15 : 0.15); arc.push([x + Math.cos(a) * (WR + 0.035), y + Math.sin(a) * (WR + 0.035)]); }
    for (let k = 10; k >= 0; k--) { const a = Math.PI * (0.05 + 0.75 * (k / 10)) + (x > 0 ? -0.15 : 0.15); arc.push([x + Math.cos(a) * (WR + 0.035 + 0.04 * bold), y + Math.sin(a) * (WR + 0.035 + 0.04 * bold)]); }
    D.poly(g, arc);
  }
  // the frame: down tube (low on a step-through), seat tube, stays, fork, and the crossbar on a gents' bike
  const fw = 0.055 * bold;
  bar(g, headTube[0], headTube[1], crank[0], crank[1] + (stepThrough ? 0.08 : 0), fw);
  if (stepThrough) bar(g, crank[0], crank[1] + 0.08, crank[0] + 0.02, crank[1], fw);
  else bar(g, headTube[0] - 0.02, headTube[1] - 0.02, seat[0] + 0.05, seat[1] - 0.16, fw);
  bar(g, seat[0] + 0.04, seat[1] - 0.12, crank[0], crank[1], fw); // seat tube
  bar(g, crank[0], crank[1], R[0], R[1], fw * 0.8); // chain stay
  bar(g, seat[0] + 0.03, seat[1] - 0.16, R[0], R[1], fw * 0.8); // seat stay
  bar(g, headTube[0], headTube[1] + 0.06, F[0], F[1], fw); // fork
  // chain guard
  g.fillStyle = ink(stepThrough ? colour : '#2f3236');
  D.poly(g, [[crank[0] + 0.06, crank[1] + 0.07], [R[0] + 0.02, R[1] + 0.06], [R[0] - 0.02, R[1] - 0.02], [crank[0] + 0.03, crank[1] - 0.07]]);
  // the rack over the rear wheel, the saddle on its post, the stem and the upright bars
  g.fillStyle = ink(FRAME);
  bar(g, R[0] - 0.24, R[1] + 0.42, R[0] + 0.2, R[1] + 0.42, 0.035);
  bar(g, R[0] - 0.2, R[1] + 0.42, R[0], R[1], 0.025);
  bar(g, seat[0] + 0.02, seat[1] - 0.12, seat[0], seat[1] + 0.04, 0.035);
  bar(g, headTube[0], headTube[1], headTube[0] - 0.03, headTube[1] + 0.3, 0.04);
  D.poly(g, [[headTube[0] - 0.05, headTube[1] + 0.3], [headTube[0] - 0.24, headTube[1] + 0.36], [headTube[0] - 0.26, headTube[1] + 0.32], [headTube[0] - 0.05, headTube[1] + 0.26]]);
  g.fillStyle = ink('#6b4a2e'); // the leather saddle
  D.poly(g, [[seat[0] - 0.14, seat[1] + 0.07], [seat[0] + 0.12, seat[1] + 0.05], [seat[0] + 0.1, seat[1] + 0.01], [seat[0] - 0.13, seat[1] + 0.0]]);
  g.fillStyle = ink('#e6dcc4'); // the dynamo lamp
  D.rect(g, headTube[0] + 0.03, headTube[1] + 0.02, 0.08, 0.07, 0.02);
  g.fillStyle = ink('#f3e2a0', 'print');
  D.rect(g, headTube[0] + 0.09, headTube[1] + 0.035, 0.02, 0.04);
  // the crank and both pedals: one foot forward and down, the other back and up
  g.fillStyle = ink('#2f3236');
  D.ell(g, crank[0], crank[1], 0.075, 0.075);
  const pA = [crank[0] + 0.13, crank[1] - 0.08];
  const pB = [crank[0] - 0.13, crank[1] + 0.08];
  bar(g, pB[0], pB[1], pA[0], pA[1], 0.03);
  if (front === 'basket') { // a wicker basket on the front carrier
    g.fillStyle = ink('#a8783e');
    D.rect(g, headTube[0] + 0.08, headTube[1] + 0.02, 0.3, 0.24, 0.03);
    g.fillStyle = ink('#7a5228', 'print');
    for (let k = 1; k < 4; k++) D.rect(g, headTube[0] + 0.08, headTube[1] + 0.02 + k * 0.06, 0.3, 0.012);
    for (let k = 1; k < 5; k++) D.rect(g, headTube[0] + 0.08 + k * 0.06, headTube[1] + 0.02, 0.012, 0.24);
    if (r() < 0.5) { g.fillStyle = ink('#d9a33a'); D.ell(g, headTube[0] + 0.2, headTube[1] + 0.3, 0.07, 0.05); } // a loaf, a bag of shopping
  }
  if (back === 'bag') { // a pannier on the rack
    g.fillStyle = ink(pick(['#2f4f7a', '#3f5a44', '#2f3236', '#8a3b22']));
    D.rect(g, R[0] - 0.22, R[1] + 0.1, 0.32, 0.3, 0.05);
    g.fillStyle = ink('#1e1a16', 'print');
    D.rect(g, R[0] - 0.22, R[1] + 0.32, 0.32, 0.03);
  } else if (back === 'child') { // a child seat with a small passenger in a helmet
    g.fillStyle = ink('#2f3236');
    D.rect(g, R[0] - 0.26, R[1] + 0.44, 0.3, 0.32, 0.06);
    g.fillStyle = ink(pick(COATS));
    D.ell(g, R[0] - 0.1, R[1] + 0.7, 0.11, 0.12);
    g.fillStyle = ink(pick(SKIN));
    D.ell(g, R[0] - 0.08, R[1] + 0.9, 0.09, 0.09);
    g.fillStyle = ink(pick(['#c4523a', '#e8b93a', '#5f9a48']));
    D.ell(g, R[0] - 0.09, R[1] + 0.96, 0.1, 0.06);
  }

  return { seat, headTube, pA, pB };
}

const COATS = ['#2c3a5a', '#b4432f', '#4f6b4c', '#d9a33a', '#6b3f6e', '#2f3236', '#8fb3c9', '#c98a5a'];
const TROUSERS = ['#2b2a2e', '#3a4a66', '#5a4a3c', '#24303a'];
const SKIN = ['#f1d9b8', '#e2bb94', '#b98a64', '#8a5e40'];
const HAIR = ['#5a3a26', '#2a1f18', '#c9a05a', '#8a4a2a', '#d8d0c4'];

/**
 * A Copenhagen cyclist, sitting upright on a city bike (printed facing right; it is flipped to ride left). The seed
 * picks the look: the bike's colour and frame (step-through or crossbar), a front basket or a child seat on the
 * rack, the coat, a scarf, a helmet, a knitted hat or bare hair. The bike has mudguards, spoked wheels, a chain guard,
 * a dynamo lamp, upright bars and a sprung leather saddle; the rider has two legs on the pedals and a hand on the bars.
 */
export const cyclist = (seed) => P2.drawnPiece((g, ink) => {
  const r = P2.rng(seed * 7919 + 13);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const bike = pick(BIKE_COLOURS.concat(['#2f3236', '#e6dcc4']));
  const coat = pick(COATS);
  const trousers = pick(TROUSERS);
  const skin = pick(SKIN);
  const hair = pick(HAIR);
  const stepThrough = r() < 0.5;
  const front = r() < 0.45 ? 'basket' : 'none';
  const back = r() < 0.25 ? 'child' : r() < 0.5 ? 'bag' : 'rack';
  const head = r() < 0.4 ? 'helmet' : r() < 0.6 ? 'hat' : 'hair';
  const scarf = r() < 0.5 ? pick(['#b4432f', '#d9a33a', '#e6dcc4', '#4f6b4c']) : null;
  const helmet = pick(['#2f3236', '#c4523a', '#e6dcc4', '#2c4a6e']);

  const { seat, headTube, pA, pB } = drawBike(g, ink, { colour: bike, stepThrough, front, back, r });

  // the rider: the far leg (back pedal) a little darker, the body, the near leg, the arm to the bars, the head
  g.fillStyle = ink(P2.shade(trousers, -0.2));
  bar(g, seat[0] + 0.02, seat[1] + 0.06, pB[0] + 0.16, pB[1] + 0.42, 0.13); // thigh
  bar(g, pB[0] + 0.16, pB[1] + 0.42, pB[0], pB[1] + 0.04, 0.11); // shin
  g.fillStyle = ink('#2a2420');
  D.rect(g, pB[0] - 0.06, pB[1], 0.16, 0.06, 0.02);
  g.fillStyle = ink(coat); // the coat, hem over the saddle, leaning a little forward
  D.poly(g, [[seat[0] - 0.16, seat[1] + 0.02], [seat[0] + 0.22, seat[1] + 0.0], [seat[0] + 0.28, seat[1] + 0.64], [seat[0] + 0.14, seat[1] + 0.76], [seat[0] - 0.06, seat[1] + 0.74], [seat[0] - 0.14, seat[1] + 0.4]]);
  g.fillStyle = ink(P2.shade(coat, -0.25), 'print');
  D.rect(g, seat[0] + 0.12, seat[1] + 0.06, 0.012, 0.6); // the coat's front edge
  g.fillStyle = ink(trousers);
  bar(g, seat[0] + 0.06, seat[1] + 0.06, pA[0] + 0.12, pA[1] + 0.5, 0.14);
  bar(g, pA[0] + 0.12, pA[1] + 0.5, pA[0], pA[1] + 0.05, 0.12);
  g.fillStyle = ink('#2a2420');
  D.rect(g, pA[0] - 0.06, pA[1] + 0.0, 0.17, 0.07, 0.02);
  g.fillStyle = ink(P2.shade(coat, -0.12)); // the arm, shoulder to the grip
  bar(g, seat[0] + 0.16, seat[1] + 0.66, headTube[0] - 0.12, headTube[1] + 0.34, 0.11);
  g.fillStyle = ink(skin);
  D.ell(g, headTube[0] - 0.14, headTube[1] + 0.34, 0.05, 0.045);
  if (scarf) { g.fillStyle = ink(scarf); D.rect(g, seat[0] - 0.02, seat[1] + 0.7, 0.24, 0.09, 0.03); D.poly(g, [[seat[0] - 0.02, seat[1] + 0.74], [seat[0] - 0.14, seat[1] + 0.56], [seat[0] - 0.06, seat[1] + 0.55], [seat[0] + 0.04, seat[1] + 0.72]]); }
  const hx = seat[0] + 0.16;
  const hy = seat[1] + 0.9;
  g.fillStyle = ink(hair);
  D.ell(g, hx - 0.04, hy + 0.02, 0.17, 0.17);
  g.fillStyle = ink(skin);
  D.ell(g, hx + 0.02, hy, 0.15, 0.16);
  D.ell(g, hx + 0.15, hy - 0.02, 0.03, 0.03); // the nose
  g.fillStyle = ink('#2a1f18', 'print');
  D.ell(g, hx + 0.08, hy + 0.03, 0.018, 0.022); // an eye
  if (head === 'helmet') {
    g.fillStyle = ink(helmet);
    D.poly(g, [[hx - 0.2, hy + 0.06], [hx - 0.12, hy + 0.2], [hx + 0.04, hy + 0.24], [hx + 0.17, hy + 0.14], [hx + 0.18, hy + 0.08], [hx - 0.2, hy + 0.02]]);
    g.fillStyle = ink(P2.shade(helmet, 0.3), 'print');
    for (let k = 0; k < 3; k++) D.rect(g, hx - 0.1 + k * 0.08, hy + 0.12, 0.04, 0.05, 0.01); // its vents
  } else if (head === 'hat') {
    const hat = pick(['#d9a33a', '#b4432f', '#2c3a5a', '#4f6b4c']);
    g.fillStyle = ink(hat);
    D.poly(g, [[hx - 0.17, hy + 0.06], [hx - 0.12, hy + 0.22], [hx + 0.06, hy + 0.24], [hx + 0.15, hy + 0.1], [hx + 0.15, hy + 0.05]]);
    D.ell(g, hx - 0.03, hy + 0.27, 0.05, 0.05); // the bobble
    g.fillStyle = ink(P2.shade(hat, -0.25), 'print');
    D.rect(g, hx - 0.17, hy + 0.05, 0.32, 0.04);
  } else {
    g.fillStyle = ink(hair);
    D.ell(g, hx - 0.18, hy + 0.06, 0.07, 0.07); // a bun
  }
}, { w: 2.2, h: 2.3, res: 120, name: 'cyclist' });
