const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../game.js');
const A = require('../alfabe.js');
const P = require('../progress.js');
const S = require('../sync.js');

test('sorular: her harfte yeterli, yazılabilir, ipucu cevabı ele vermiyor', () => {
  const lines = globalThis.KELIMECE_CLUES.trim().split(/\n+/);
  assert.equal(A.CLUES.size, lines.length, 'yinelenen cevap var');
  assert.equal(A.POOL.flat().length, lines.length);
  A.POOL.forEach((words, i) => assert.ok(words.length >= 12, A.LETTERS[i]));
  for (const [word, clue] of A.CLUES) {
    assert.match(K.lower(word), /^[a-zçğıöşü]{2,11}$/, word);
    assert.ok(clue.length >= 8 && clue.length <= 75, `${word}: ${clue.length}`);
    const stem = K.lower(word).slice(0, Math.max(3, word.length - 2));
    assert.ok(!K.lower(clue).split(/[^a-zçğıöşü]+/).some((w) => w.startsWith(stem)), `${word}: ${clue}`);
  }
});

test('günün turu herkeste aynı, sorular havuz bitmeden yinelenmiyor', () => {
  assert.deepEqual(A.dailyWords(40), A.dailyWords(40));
  A.POOL.forEach((words, i) => {
    const run = Array.from({ length: words.length }, (_, d) => A.dailyWords(d)[i]);
    assert.equal(new Set(run).size, words.length);
  });
  for (let d = 0; d < 900; d++) A.dailyWords(d).forEach((w, i) => assert.ok(w[0] === A.LETTERS[i] && w !== A.dailyWords(d + 1)[i], `${d} ${w}`));
});

test('antrenman son çıkan soruları kullanmaz, hepsi çıktıysa yine de soru bulur', () => {
  const first = A.freeWords();
  assert.ok(A.freeWords(first).every((w) => !first.includes(w)));
  assert.ok(A.freeWords(A.POOL.flat()).every(Boolean));
});

test('cevap: ilk harfsiz ve noktasız yazım kabul, başka kelime değil', () => {
  for (const t of ['sarımsak', 'sarimsak', 'arımsak']) assert.ok(A.isRight(t, 'sarımsak'), t);
  assert.ok(A.isRight('rüzgar', 'rüzgâr'));
  assert.ok(!A.isRight('sarmısak', 'sarımsak'));
  assert.ok(!A.isRight('', 'un'));
});

test('pas geçilen harf tur dönünce gelir, yanlış harf kapanır', () => {
  const r = A.round('free', A.freeWords());
  A.mark(r, 'pass');
  A.mark(r, 'wrong');
  while (r.at !== 0) A.mark(r, 'right');
  assert.deepEqual([r.done, A.score(r), r.marks[1]], [false, 26, 'wrong']);
  A.mark(r, 'pass');
  assert.equal(r.at, 0, 'tek harf kaldı, aynı harf yeniden sorulur');
  A.mark(r, 'right');
  assert.deepEqual([r.done, A.score(r)], [true, 27]);
});

test('geçilen harflere dönülür, ileridekilere bakılamaz', () => {
  const r = A.round('free', A.freeWords());
  assert.deepEqual([A.neighbor(r, 0, -1), A.neighbor(r, 0, 1)], [-1, -1]);
  for (const v of ['pass', 'wrong', 'right']) A.mark(r, v);
  assert.deepEqual([A.neighbor(r, 3, -1), A.neighbor(r, 1, -1), A.neighbor(r, 2, 1), A.neighbor(r, 3, 1)], [2, 0, 3, -1]);
  A.mark(r, 'right', 0);
  assert.deepEqual([r.at, A.score(r), r.done], [3, 2, false], 'geri dönülen harf sırayı bozmaz');
  while (!r.done) A.mark(r, 'right');
  assert.deepEqual([A.neighbor(r, 27, 1), A.neighbor(r, 26, 1)], [-1, 27]);
});

test('süre ve paylaşım metni cevap içermez', () => {
  assert.deepEqual([300e3, 59001, 1, -5].map(A.clock), ['5:00', '1:00', '0:01', '0:00']);
  const r = A.round('daily', A.dailyWords(3), 3);
  A.mark(r, 'right');
  A.mark(r, 'wrong');
  assert.equal(A.shareText(r), `Kelimece Alfabe #4 1/28\n\n🟩🟥${'⬜'.repeat(5)}\n${Array(3).fill('⬜'.repeat(7)).join('\n')}`);
});

const daily = (day, known) => ({ id: S.resultId('abc', day), mode: 'abc', day, known, full: known === 28 });
const free = (known) => ({ id: S.resultId('abc', null), mode: 'abc', day: null, known, full: known === 28 });
const answerOf = () => 'kalem';

test('XP: günlükte harf başına 5, antrenmanda 1; başarımlar işlenir', () => {
  const start = S.blank().stats;
  const one = S.applyResult(start, daily(3, 9));
  assert.equal(P.summary(one).xp, 45);
  assert.equal(P.summary(S.applyResult(one, free(5))).xp, 50 + 20);
  const all = P.gained(P.summary(start), P.summary(S.applyResult(start, daily(3, 28))));
  assert.deepEqual(all.badges.map((b) => b.id), ['abc', 'abcbest', 'abcbest', 'abcbest', 'abcbest', 'abcfull']);
});

test('eşitleme: aynı günün turu iki cihazda bir kez sayılır', () => {
  const guest = (id, results) => ({ uid: null, guestId: id, pending: [], daily: null, stats: results.reduce(S.applyResult, S.blank().stats) });
  let cloud = S.merge(null, guest('g1', [daily(3, 10), free(4)]), 3, answerOf);
  cloud = S.merge(cloud, guest('g2', [daily(3, 12), free(6)]), 3, answerOf);
  assert.deepEqual(cloud.stats.abc, { played: 3, daily: 10, free: 10, best: 12, full: 0, last: 3, score: 10 });
  const member = { uid: 'u', guestId: 'g3', daily: null, stats: S.blank().stats, pending: [daily(3, 15), daily(4, 7)] };
  cloud = S.merge(S.merge(cloud, member, 4, answerOf), member, 4, answerOf);
  assert.deepEqual([cloud.stats.abc.played, cloud.stats.abc.daily, cloud.stats.abc.last, cloud.stats.abc.score], [4, 17, 4, 7]);
  assert.equal(S.standing({ ...cloud, name: 'A' }, 4).all, 0, 'sıralama puanına karışmaz');
});

test('alfabe oynamamış kayıt değişmeden kalır', () => {
  const cloud = S.merge(null, { uid: null, guestId: 'g', pending: [], daily: null, stats: S.blank().stats }, 1, answerOf);
  assert.ok(!('abc' in cloud.stats));
});

test('kombo: doğrular sayılır, pas bozmaz, yanlış sıfırlar', () => {
  const r = A.round('free', A.freeWords());
  for (const m of ['right', 'right', 'pass', 'right', 'wrong', 'right']) A.mark(r, m);
  assert.equal(r.combo, 1);
  assert.equal(r.top, 3);
});

test('Üç Can: üç yanlışta biter, pas can götürür, alfabe bitince sürer', () => {
  const r = A.round('can', A.freeWords());
  A.mark(r, 'pass');
  assert.equal(r.marks[0], 'wrong');
  assert.equal(r.lives, 2);
  for (let i = 1; i < 28; i++) A.mark(r, 'right');
  assert.equal(A.lapped(r), true);
  A.lap(r, A.freeWords());
  assert.equal(A.score(r), 27);
  assert.equal(r.done, false);
  A.mark(r, 'right');
  assert.equal(A.score(r), 28);
  A.mark(r, 'wrong');
  A.mark(r, 'wrong');
  assert.equal(r.done, true);
  assert.equal(A.lapped(r), false);
  assert.match(A.shareText(r), /28 harf/);
});
