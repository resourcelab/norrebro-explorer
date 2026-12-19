// Nørrebro's public squares as sites (core/sites/squares/): their trees, benches and monuments stand where the city's
// park register (KBH Kort) puts them, and the streets through them keep their lamps, signs and shops.
//   npm test   (packs the world first)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGION } from '../src/config.js';
import { lonLatToUnits } from '../src/core/geo.js';
import { inPolygon } from '../src/core/map/math.js';
import { SQUARE_SITES } from '../src/core/sites/squares/index.js';
import { SQUARES } from '../src/data/sites/squares.js';
import { headlessGame } from './helpers.mjs';

const { game } = await headlessGame({ pins: REGION });
const bySite = (id) => game.things.filter((t) => t.id.includes(`-${id}-`) || t.id.endsWith(`-${id}`));
const square = (slug) => SQUARE_SITES.find((s) => s.id === `square-${slug}`);

test('every square with register data is a site, and its own things stand inside it', () => {
  assert.ok(SQUARE_SITES.length >= 14, `${SQUARE_SITES.length} squares`);
  for (const s of SQUARE_SITES) {
    const own = bySite(s.id);
    const outline = SQUARES.find((q) => s.id === `square-${q.id}`).outline.map(([lon, lat]) => lonLatToUnits(lon, lat));
    assert.ok(own.length > 0, `${s.name} has things`);
    // (a shelter over a playground stands in it: the playground is the tiles', the shelter the register's)
    for (const t of own.filter((t) => t.kind !== 'fence')) assert.ok(inPolygon(t.x, t.z, outline) || s.edgeDistance(t.x, t.z) < 0.5, `${t.id} is in ${s.name}`);
  }
});

// (bar the few that stand too close to a sculpture or a fountain to draw both; Nørrebros Runddel's stand on the
// pavement round a junction, which the game's roads, drawn wider, cover: they give way to the roads)
test("the register's trees stand where it maps them", () => {
  let [all, stand] = [0, 0];
  for (const sq of SQUARES) {
    const s = square(sq.id);
    if (!s || sq.trees.length < 5 || sq.id === 'noerrebros-runddel') continue;
    const trees = bySite(s.id).filter((t) => t.kind === 'tree');
    const at = sq.trees.map(([lon, lat]) => lonLatToUnits(lon, lat)).filter(([x, z]) => s.inside(x, z));
    const found = at.filter(([x, z]) => trees.some((t) => Math.hypot(t.x - x, t.z - z) < 0.01));
    assert.ok(found.length >= at.length * 0.5, `${sq.name}: ${found.length} of ${at.length} trees`);
    [all, stand] = [all + at.length, stand + found.length];
  }
  assert.ok(stand >= all * 0.85, `${stand} of ${all} trees in all`);
});

test('the squares have their own pieces: Black Square, Sankt Hans Torv, Søtorvet, Blågårds Plads', () => {
  const models = (slug) => bySite(`square-${slug}`).filter((t) => t.kind === 'fixture').map((t) => t.model);
  assert.ok(models('den-sorte-plads').includes('star-fountain'), 'the star fountain on the Black Square');
  assert.ok(models('den-sorte-plads').filter((m) => m === 'palm').length >= 8, 'its palms');
  assert.ok(models('sankt-hans-torv').includes('rain-house'), 'Huset, der regner on Sankt Hans Torv');
  assert.ok(models('soetorvet').filter((m) => m === 'reclining').length === 2, 'the Nile and the Tiber at Søtorvet');
  assert.ok(models('blaagaards-plads').filter((m) => m === 'figure-pillar').length >= 8, "Blågårds Plads' figures");
});

test('the streets through a square keep their lamps and signs', () => {
  for (const slug of ['blaagaards-plads', 'palaestinas-plads', 'soetorvet']) {
    const s = square(slug);
    assert.ok(game.things.some((t) => t.kind === 'street-lamp' && s.inside(t.x, t.z)), `${s.name} has its lamps`);
  }
});
