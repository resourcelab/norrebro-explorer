// Our assets (src/assets/): plain data a style builds from. Every spec should only use parts, drawing ops and
// colours the builders know, so a typo shows up here and not as a blank model in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { COPENHAGEN_BENCH } from '../src/assets/bench.js';
import { PLAYGROUND, PLAYGROUND_KINDS } from '../src/assets/playground.js';
import { BIKES } from '../src/assets/bikes.js';
import { TREE_LOOK, TREE_SEASONS, TREE_SHAPES, TRUNK } from '../src/assets/trees.js';
import { SPECIES } from '../src/core/trees.js';

const PARTS = ['pole', 'flat', 'panel', 'quad', 'tube', 'wheel', 'group'];
const OPS = ['fill', 'stroke', 'rect', 'ell', 'poly', 'line', 'arc'];
const PROFILE = ['res', 'edge', 'thickness', 'K', 'hi', 'lo', 'poleWiden', 'poleShade', 'poleLength', 'thinPoles', 'merge'];
const isColour = (c) => typeof c === 'string' ? /^#[0-9a-f]{6}$/i.test(c) : !!c && isColour(c.c) && (!c.paint || c.paint === 'planks');
const isPoint = (p, n) => Array.isArray(p) && p.length === n && p.every(Number.isFinite);

function checkArt(art, where) {
  if (art.plain) {
    assert.ok(art.plain.every((p) => isPoint(p, 2)), `${where}: plain outline points`);
    assert.ok(isColour(art.c), `${where}: plain colour`);
    return;
  }
  assert.ok(art.w > 0 && art.h > 0, `${where}: art size`);
  for (const op of art.ops) {
    assert.ok(OPS.includes(op[0]), `${where}: unknown op ${op[0]}`);
    if (op[0] === 'fill' || op[0] === 'stroke') assert.ok(isColour(op[1]), `${where}: ${op[0]} colour ${JSON.stringify(op[1])}`);
  }
}

function checkParts(parts, where) {
  for (const [i, part] of parts.entries()) {
    const kind = PARTS.find((k) => k in part);
    const at = `${where} part ${i}`;
    assert.ok(kind, `${at}: no known part kind (${Object.keys(part)})`);
    if (part.at) assert.ok(isPoint(part.at, 3), `${at}: at`);
    if ('c' in part && kind !== 'panel') assert.ok(isColour(part.c), `${at}: colour ${JSON.stringify(part.c)}`);
    if (kind === 'pole') assert.ok(part.pole.every((p) => isPoint(p, 3)) && part.w > 0, `${at}: pole`);
    if (kind === 'panel' || (kind === 'wheel' && part.art)) checkArt(part.panel ?? part.art, at);
    if (kind === 'wheel') assert.ok(part.wheel > 0, `${at}: wheel radius`);
    if (kind === 'group') checkParts(part.group, `${at} (${part.name ?? 'group'})`);
  }
}

const SPECS = { 'Copenhagen bench': COPENHAGEN_BENCH, ...PLAYGROUND, ...BIKES };

test('every model asset uses only the parts, drawing ops, profile keys and colours the builders know', () => {
  for (const [name, spec] of Object.entries(SPECS)) {
    for (const key of Object.keys(spec.profile ?? {})) assert.ok(PROFILE.includes(key), `${name}: profile ${key}`);
    assert.ok(spec.parts.length > 0, `${name} has parts`);
    checkParts(spec.parts, name);
  }
});

test('the play pieces listed are the play pieces drawn, and the bikes name the parts that move', () => {
  assert.deepEqual([...PLAYGROUND_KINDS].sort(), Object.keys(PLAYGROUND).sort());
  const names = (parts) => parts.flatMap((p) => [p.name, ...(p.group ? names(p.group) : [])]).filter(Boolean);
  for (const [kind, bike] of Object.entries(BIKES)) {
    for (const part of ['crank', 'steer']) assert.ok(names(bike.parts).includes(part), `${kind} names its ${part}`);
  }
});

test('every tree species the game grows has a look, in every season, and every shape group a silhouette', () => {
  assert.ok(isColour(TRUNK));
  for (const kind of Object.keys(SPECIES)) assert.ok(TREE_LOOK[kind], `${kind} has a look`);
  for (const [kind, look] of Object.entries(TREE_LOOK)) {
    assert.ok(SPECIES[kind], `${kind} is a species`);
    for (const c of [look.leaf, look.trunk, look.berry].filter(Boolean)) assert.ok(isColour(c), `${kind}: ${c}`);
  }
  for (const [season, changes] of Object.entries(TREE_SEASONS)) {
    for (const [kind, look] of Object.entries(changes)) {
      assert.ok(SPECIES[kind], `${season}: ${kind} is a species`);
      assert.ok(isColour(look.leaf), `${season}: ${kind} leaf`);
    }
  }
  for (const [kind, S] of Object.entries(SPECIES)) if (S.shape && !TREE_LOOK[kind].conifer) assert.ok(TREE_SHAPES[S.shape], `shape ${S.shape} has a silhouette`);
});

test('assets are plain data: no three.js, no engine, no style', () => {
  const dir = new URL('../src/assets/', import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(new URL(file, dir), 'utf8');
    for (const [, from] of src.matchAll(/from '([^']+)'/g)) assert.match(from, /^\.\/[a-z-]+\.js$/, `${file} imports only other assets (${from})`);
  }
});

test('every tree form has a crown, a trunk, levels of branches, leaves, twigs, wind and bark the grower can use', async () => {
  const { TREE_FORMS } = await import('../src/assets/tree-forms.js');
  for (const kind of Object.keys(SPECIES)) assert.ok(TREE_FORMS[kind], `${kind} has a 3D form`);
  for (const [kind, F] of Object.entries(TREE_FORMS)) {
    assert.ok(SPECIES[kind], `${kind} is a species`);
    assert.ok(F.crown.base > 0 && F.crown.base < 1 && (F.crown.width ?? SPECIES[kind].crown) > 0, `${kind}: crown`);
    assert.ok(F.trunk.radius > 0 && F.trunk.leader > F.crown.base, `${kind}: the stem reaches the crown`);
    assert.ok(F.levels.length >= 2 && F.levels.every((L) => L.count[0] <= L.count[1] && L.from < L.to), `${kind}: levels`);
    assert.ok(F.leaves.size > 0 && F.leaves.per > 0 && (F.twigs || F.evergreen) && F.wind, `${kind}: leaves, twigs (or evergreen), wind`);
    assert.ok(isColour(F.bark.colour), `${kind}: bark`);
  }
});

test('a tree planted longer ago stands taller, and the register\'s planting year reaches the game', async () => {
  const { treeSize } = await import('../src/core/trees.js');
  const r = () => 0.5;
  const sizes = [2024, 2016, 2001, 1980, 1950].map((y) => treeSize('linden', null, y, r));
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] > sizes[i - 1], `older is taller: ${sizes}`);
  assert.ok(sizes[2] > 0.55 && sizes[2] < 0.8, `a 25-year-old linden is about two thirds grown (${sizes[2]})`);
  assert.ok(treeSize('poplar', null, 2001, r) > treeSize('oak', null, 2001, r), 'a poplar grows faster than an oak');
  const { readdirSync: ls } = await import('node:fs');
  const dir = new URL('../world/tiles/', import.meta.url);
  const planted = ls(dir).flatMap((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')).trees).filter((t) => t[5]).length;
  assert.ok(planted > 1000, `tiles carry planting years (${planted} trees)`);
});
