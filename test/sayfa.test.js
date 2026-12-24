const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('5 harfli kelimeler sayfası kelime listesiyle güncel (node araclar/kelimeler.js)', () => {
  assert.equal(fs.readFileSync(path.join(root, '5-harfli-kelimeler.html'), 'utf8'), require('../araclar/kelimeler.js').build());
});

test('site haritasındaki her sayfa var ve kendi adresini gösteriyor', () => {
  for (const [, url] of fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)) {
    const file = url.split('/kelimece/')[1] || 'index.html';
    assert.ok(fs.readFileSync(path.join(root, file), 'utf8').includes(`<link rel="canonical" href="${url}">`), file);
  }
});
