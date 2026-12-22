const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../progress.js');
const C = require('../crest.js');

test('her unvanın kendi arması var ve seviye artınca geri gitmez', () => {
  assert.equal(C.LOOKS.length, P.TITLES.length);
  assert.equal(new Set(P.TITLES.map(([from]) => C.crest(from))).size, P.TITLES.length);
  for (let l = 1; l < 200; l++) assert.ok(C.rankOf(l + 1) >= C.rankOf(l));
});

test('armalarda bozuk sayı yok, noktalar sınırı aşmaz', () => {
  for (let l = 1; l < 200; l++) {
    assert.doesNotMatch(C.crest(l), /NaN|undefined|false/);
    const { all, lit } = C.dots(l, C.rankOf(l));
    assert.ok(lit >= 1 && lit <= all && all <= 15);
  }
});
