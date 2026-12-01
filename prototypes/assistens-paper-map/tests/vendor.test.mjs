// The vendored papercraft kit: its local changes are all on the patch list (vendor/papercraft/PATCHES.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const V = new URL('../vendor/papercraft/', import.meta.url);
const read = (p) => readFileSync(new URL(p, V), 'utf8');

test('the patched vendor files are the ones the patches describe (edit one: regenerate patches/, update PATCHES.md)', () => {
  for (const line of read('patches/SHA256SUMS').trim().split('\n')) {
    const [sum, file] = line.split(/\s+/);
    const now = createHash('sha256').update(readFileSync(new URL(file, V))).digest('hex');
    assert.equal(now, sum, `${file} changed since its patch was made: regenerate patches/${file.split('/').pop()}.diff and SHA256SUMS`);
  }
});

test('every line a patch adds is in its file', () => {
  for (const [diff, file] of [['patches/harness.js.diff', 'harness.js'], ['patches/paperkit-3d.js.diff', 'lib/paperkit-3d.js']]) {
    const text = read(file);
    const added = read(diff).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
    assert.ok(added.length > 0);
    for (const l of added) assert.ok(text.includes(l), `${file}: ${l.slice(0, 60)}`);
  }
});
