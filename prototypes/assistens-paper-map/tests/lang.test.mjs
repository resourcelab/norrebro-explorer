// Language: ?lang=, the saved choice, then the hostname (ui/lang.js).
//   npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveLang } from '../src/ui/lang.js';

test('?lang= wins over a saved choice and the hostname', () => {
  assert.equal(resolveLang({ search: '?lang=en', stored: 'da', hostname: 'findvejhjem.example' }), 'en');
  assert.equal(resolveLang({ search: 'lang=da', stored: 'en', hostname: 'findyourwayhome.example' }), 'da');
});

test('a saved preference wins over the hostname', () => {
  assert.equal(resolveLang({ search: '', stored: 'en', hostname: 'findvejhjem.dk' }), 'en');
  assert.equal(resolveLang({ search: '', stored: 'da', hostname: 'findyourwayhome.com' }), 'da');
});

test('the hostname picks the language when nothing else is set', () => {
  assert.equal(resolveLang({ hostname: 'findvejhjem.dk' }), 'da');
  assert.equal(resolveLang({ hostname: 'www.findyourwayhome.com' }), 'en');
  assert.equal(resolveLang({ hostname: 'localhost' }), 'da');
  assert.equal(resolveLang({ search: '?lang=fr', hostname: 'example.com' }), 'da');
});
