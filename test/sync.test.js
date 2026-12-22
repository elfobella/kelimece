const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../game.js');
const S = require('../sync.js');

const answerOf = () => 'kalem';
const TODAY = 5;
const guest = (extra = {}) => ({ uid: null, guestId: 'g1', pending: [], daily: null, stats: S.blank().stats, ...extra });
const wonDaily = (day, tries = 2) => ({ day, guesses: [...Array(tries - 1).fill('deniz'), 'kalem'], hard: false });
const merge = (c, l) => S.merge(c, l, TODAY, answerOf);

test('misafir istatistikleri hesaba bir kez eklenir', () => {
  const local = guest({ daily: wonDaily(5), stats: { daily: K.addResult(K.emptyStats(), true, 2, 5), free: K.addResult(K.emptyStats(), false, 6) } });
  const once = merge(null, local);
  assert.deepEqual([once.stats.daily.played, once.stats.free.played, once.stats.daily.streak], [1, 1, 1]);
  assert.deepEqual(merge(once, local), once);
});

test('aynı gün hesapta oynanmışsa misafir sonucu ikinci kez sayılmaz', () => {
  const local = (id) => guest({ guestId: id, daily: wonDaily(5), stats: { daily: K.addResult(K.emptyStats(), true, 2, 5), free: K.emptyStats() } });
  const both = merge(merge(null, local('g1')), local('g2'));
  assert.deepEqual(both.stats.daily, K.addResult(K.emptyStats(), true, 2, 5));
});

test('bekleyen sonuçlar bir kez işlenir, iki cihazda aynı gün tek sayılır', () => {
  const r = { id: S.resultId('daily', 5), mode: 'daily', won: true, tries: 3, day: 5 };
  const a = merge(null, guest({ uid: 'u', pending: [r], daily: wonDaily(5, 3) }));
  const b = merge(a, guest({ uid: 'u', pending: [{ ...r, tries: 6, won: false }] }));
  assert.equal(b.stats.daily.played, 1);
  assert.equal(b.stats.daily.streak, 1);
  const f = { id: S.resultId('free'), mode: 'free', won: true, tries: 1, day: null };
  const c = merge(b, guest({ uid: 'u', pending: [f, f] }));
  assert.equal(c.stats.free.played, 1);
});

test('geç gelen eski gün seriyi bozmaz', () => {
  const day = (d) => ({ id: `d${d}`, mode: 'daily', won: true, tries: 3, day: d });
  const c = merge(null, guest({ uid: 'u', pending: [day(4), day(5), day(1)] }));
  assert.deepEqual([c.stats.daily.played, c.stats.daily.streak, c.stats.daily.last], [3, 2, 5]);
});

test('günlük oyunda biten, sonra ilerlemiş olan kazanır; gelecekteki gün yok sayılır', () => {
  const pick = (a, b) => S.pickDaily(a, b, TODAY, answerOf);
  const going = (n, day = 5) => ({ day, guesses: Array(n).fill('deniz') });
  assert.equal(pick(going(1), going(2)).guesses.length, 2);
  assert.equal(pick(going(4), wonDaily(5)).guesses.length, 2);
  assert.equal(pick(wonDaily(5), going(4)).guesses.length, 2);
  assert.equal(pick(going(1, 4), going(0)).day, 5);
  assert.equal(pick(going(1, 99), going(2)).day, 5);
  assert.equal(pick(null, null), null);
});

test('sıralama puanı güne, haftaya ve toplama göre hesaplanır', () => {
  assert.deepEqual([1, 6, 0].map(S.points), [6, 1, 0]);
  assert.equal(S.weekOf(-1), S.weekOf(5)); // 21 ve 27 Aralık 2026: pazartesi ve pazar
  assert.notEqual(S.weekOf(5), S.weekOf(6));
  const day = (d, tries) => ({ id: `d${d}`, mode: 'daily', won: tries > 0, tries: tries || 6, day: d });
  const c = { ...merge(null, guest({ uid: 'u', pending: [day(3, 1), day(4, 0), day(5, 4)] })), name: 'Ece' };
  assert.deepEqual(c.history, { 3: 1, 4: 0, 5: 4 });
  assert.deepEqual(S.standing(c, 5), { name: 'Ece', lv: 4, all: 9, d: { d5: 3 }, w: { w0: 9 } });
  assert.deepEqual(S.standing(c, 6), { name: 'Ece', lv: 4, all: 9, d: {}, w: {} });
});

test('geçmişi olmayan eski hesap kaydı bugünün oyunundan tamamlanır', () => {
  const { history, ...old } = merge(null, guest({ uid: 'u', pending: [{ id: 'd5', mode: 'daily', won: true, tries: 2, day: 5 }], daily: wonDaily(5) }));
  assert.deepEqual(merge(old, guest({ uid: 'u' })).history, { 5: 2 });
});

// Kutu durumları (correct, present, absent) genel sınıf adlarıdır; tek başına yazılan bir kural kutuları da bozar.
test('stil dosyasında kutu durumlarını etkileyen genel kural yok', () => {
  const css = require('node:fs').readFileSync(`${__dirname}/../style.css`, 'utf8');
  assert.doesNotMatch(css, /(^|[\s,}])\.(correct|present|absent)\s*[{,]/m);
});
