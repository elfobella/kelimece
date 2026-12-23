const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../game.js');
const words = require('../words/tr.js');

const marks = (g, a) => K.score(g, a).map((m) => m[0]).join('');

test('harfleri işaretler', () => {
  assert.equal(marks('kalem', 'kalem'), 'ccccc');
  assert.equal(marks('melek', 'kalem'), 'paccp');
});

test('tekrarlanan harfleri fazladan işaretlemez', () => {
  assert.equal(marks('araba', 'kalem'), 'paaaa');
  assert.equal(marks('salsa', 'kasap'), 'pcaap');
  assert.equal(marks('babam', 'araba'), 'ppapa');
});

test('ı ile i ayrı harflerdir', () => {
  assert.equal(marks('kısır', 'kisir'), 'cacac');
  assert.equal(K.upper('ıi'), 'Iİ');
  assert.equal(K.lower('Iİ'), 'ıi');
  assert.equal(K.lower('KÂĞIT'), 'kağıt');
});

test('zor mod ipuçlarını zorunlu tutar', () => {
  assert.equal(K.hardModeError('deniz', [], 'kalem'), null);
  assert.match(K.hardModeError('deniz', ['kabak'], 'kalem'), /1\. harf K/);
  assert.match(K.hardModeError('kadın', ['kemik'], 'kalem'), /E olmalı/);
  assert.equal(K.hardModeError('kalem', ['kemik'], 'kalem'), null);
});

test('günün kelimesi yerel güne göre ilerler ve listeyi aşınca başa döner', () => {
  assert.equal(K.dayIndex(new Date(2026, 11, 22, 0, 1)), 0);
  assert.equal(K.dayIndex(new Date(2026, 11, 22, 23, 59)), 0);
  assert.equal(K.dayIndex(new Date(2027, 0, 1)), 10);
  assert.equal(K.dailyAnswer(3, ['a', 'b', 'c']), 'a');
  assert.equal(K.dailyAnswer(-1, ['a', 'b', 'c']), 'c');
});

test('seri gün atlayınca sıfırlanır', () => {
  let s = K.addResult(K.emptyStats(), true, 3, 5);
  s = K.addResult(s, true, 4, 6);
  assert.equal(s.streak, 2);
  assert.equal(K.currentStreak(s, 7), 2);
  assert.equal(K.currentStreak(s, 8), 0);
  s = K.addResult(s, true, 1, 9);
  assert.deepEqual([s.streak, s.best, s.wins], [1, 2, 3]);
  s = K.addResult(s, false, 6, 10);
  assert.deepEqual([s.streak, s.played, s.wins], [0, 4, 3]);
});

test('paylaşım metni', () => {
  assert.equal(
    K.shareText({ title: '#1', guesses: ['melek', 'kalem'], answer: 'kalem', hard: true }),
    'Kelimece #1 2/6*\n\n🟨⬛🟩🟩🟨\n🟩🟩🟩🟩🟩',
  );
});

test('kelime listeleri 5 küçük Türkçe harften oluşur ve tekrar içermez', () => {
  const all = [...words.answers, ...words.guesses];
  assert.deepEqual(all.filter((w) => !/^[abcçdefgğhıijklmnoöprsştuüvyz]{5}$/.test(w)), []);
  assert.equal(new Set(all).size, all.length);
  assert.ok(words.answers.length > 1000);
});

test('uzun kelime listeleri doğru uzunlukta ve tekrarsız', () => {
  for (const [n, file] of [[6, 'alti'], [7, 'yedi']]) {
    const w = require(`../words/${file}.js`);
    const all = [...w.answers, ...w.guesses];
    assert.ok(w.answers.length > 400);
    assert.equal(new Set(all).size, all.length);
    assert.ok(all.every((x) => x.length === n && /^[abcçdefgğhıijklmnoöprsştuüvyz]+$/.test(x)));
  }
});
