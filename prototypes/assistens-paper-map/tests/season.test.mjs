// The season the world is drawn in (src/season.js): the look only, chosen once per page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SEASONS, SEASON, SEASON_NAMES, seasonOn } from '../src/season.js';
import { TREE_LOOK, TREE_SEASONS } from '../src/assets/trees.js';
import { SPECIES } from '../src/core/trees.js';

test('the season on a date follows the Danish meteorological seasons', () => {
  const on = (m) => seasonOn(new Date(2026, m, 15));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(on), [
    'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter',
  ]);
});

test('outside a browser the world is drawn in autumn (the look the art was made in), and every season has a name', () => {
  assert.equal(SEASON, 'autumn');
  for (const s of SEASONS) assert.ok(SEASON_NAMES[s].da && SEASON_NAMES[s].en && SEASON_NAMES[s].icon);
});

test("every season in the papercraft style has a look, and the tree looks (src/assets/trees.js) are for species the game knows", () => {
  const src = readFileSync(new URL('../src/styles/papercraft/settings.js', import.meta.url), 'utf8');
  const looks = src.slice(src.indexOf('export const SEASON_LOOKS'), src.indexOf('/** The season this page is drawn in'));
  for (const s of SEASONS) assert.match(looks, new RegExp(`\\n  ${s}: \\{`), `${s} has a look`);
  const named = [...Object.keys(TREE_LOOK), ...Object.values(TREE_SEASONS).flatMap((changes) => Object.keys(changes))];
  assert.ok(named.length > 30);
  for (const s of SEASONS) assert.ok(TREE_SEASONS[s], `${s} says how the trees change`);
  for (const kind of named) assert.ok(SPECIES[kind], `${kind} is a species`);
});
