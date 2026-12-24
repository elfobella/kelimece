const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('kelime sayfaları listelerle güncel (node araclar/kelimeler.js)', () => {
  const { build, sizes } = require('../araclar/kelimeler.js');
  for (const s of sizes) assert.equal(fs.readFileSync(path.join(root, `${s}-harfli-kelimeler.html`), 'utf8'), build(s));
});

test('site haritasındaki her sayfa var ve kendi adresini gösteriyor', () => {
  for (const [, url] of fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8').matchAll(/<loc>(.*?)<\/loc>/g)) {
    const file = url.split('/kelimece/')[1] || 'index.html';
    assert.ok(fs.readFileSync(path.join(root, file), 'utf8').includes(`<link rel="canonical" href="${url}">`), file);
  }
});

test('sayfa içi bağlantılar var olan dosyalara gider, başlık ve açıklamalar tekrarsız', () => {
  const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html'));
  const seen = new Set();
  for (const f of pages) {
    const html = fs.readFileSync(path.join(root, f), 'utf8');
    for (const [, href] of html.matchAll(/<a [^>]*href="([\w-]+\.html)[^"]*"/g)) assert.ok(pages.includes(href), `${f}: ${href}`);
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(json);
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    assert.ok(!seen.has(title), title);
    seen.add(title);
  }
});

test('depoda kısayol dosyası yok (GitHub Pages yayını durur)', () => {
  const list = require('node:child_process').execFileSync('git', ['ls-files', '-s'], { cwd: root, encoding: 'utf8' });
  assert.deepEqual(list.split('\n').filter((l) => l.startsWith('120000')), []);
});
