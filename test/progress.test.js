const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../game.js');
const P = require('../progress.js');
const S = require('../sync.js');

const blank = () => S.blank().stats;
const daily = (day, tries = 3, tags = []) => ({ id: `d${day}`, mode: 'daily', won: tries > 0, tries: tries || 6, day, tags });
const play = (results, stats = blank()) => results.reduce(S.applyResult, stats);
const tier = (stats, id) => P.summary(stats).achievements.find((a) => a.id === id).tier;

test('seviye eşikleri ile seviye hesabı birbirini tutar', () => {
  for (let l = 1; l < 200; l++) {
    assert.equal(P.levelOf(P.levelStart(l)), l);
    assert.equal(P.levelOf(P.levelStart(l + 1) - 1), l);
  }
  assert.equal(P.titleOf(1), 'Çırak');
  assert.equal(P.titleOf(80), 'Efsane');
});

test('yeni oyuncu 1. seviyede, ilk günlük galibiyet seviye atlatır', () => {
  assert.deepEqual([P.summary(blank()).xp, P.summary(blank()).level], [0, 1]);
  for (let t = 1; t <= 6; t++) assert.ok(P.summary(play([daily(0, t)])).level >= 2);
});

test('kazanç: oyun puanı, seri, zor mod ve başarımlar toplanır', () => {
  const one = play([daily(0, 4)]);
  const two = play([daily(1, 4, ['hard'])], one);
  const g = P.gained(P.summary(one), P.summary(two));
  assert.deepEqual(g.badges.map((b) => b.id), ['hard']);
  assert.equal(g.xp, 120 + 5 + 20 + 40);
});

test('hiçbir sonuç XP, basamak ya da seviye kaybettirmez', () => {
  let s = blank();
  for (let day = 0; day < 400; day++) {
    for (const r of [daily(day, (day * 5) % 7, ['hard', 'tr']), { mode: 'free', won: day % 3 > 0, tries: 1 + (day % 6), day: null, tags: ['clean'] }]) {
      if (day % 11 === 0 && r.mode === 'daily') continue;
      const next = S.applyResult(s, r);
      const [a, b] = [P.summary(s), P.summary(next)];
      assert.ok(b.xp > a.xp && b.level >= a.level);
      b.achievements.forEach((x, i) => assert.ok(x.tier >= a.achievements[i].tier));
      s = next;
    }
  }
});

test('oyun özellikleri doğru saptanır', () => {
  const marks = (gs) => gs.map((g) => K.score(g, gs.at(-1)));
  const tags = (guesses, o = {}) => P.tagsOf({ mode: 'daily', guesses, marks: marks(guesses), hard: false, hour: 12, ...o });
  assert.deepEqual(tags(['bulut', 'kiraz']), ['clean']);
  assert.deepEqual(tags(['zebra', 'kiraz']), []);
  assert.deepEqual(tags(['kiraz']), []);
  assert.deepEqual(tags(['bilet', 'çorap'], { hour: 8, hard: true }), ['hard', 'clean', 'tr', 'early']);
  assert.deepEqual(tags(['zebra', 'kiraz'], { hour: 2 }), ['night']);
  assert.deepEqual(tags(['zebra', 'kiraz'], { hour: 2, mode: 'free' }), []);
});

test('seri kalkanı 7 günde bir kazanılır, kaçırılan günü korur', () => {
  const week = play([0, 1, 2, 3, 4, 5, 6].map((d) => daily(d))).daily;
  assert.deepEqual([week.streak, week.shield], [7, 1]);
  assert.equal(K.currentStreak(week, 8), 7);
  assert.equal(K.currentStreak(week, 9), 0);
  const saved = K.addResult(week, true, 3, 8);
  assert.deepEqual([saved.streak, saved.shield], [8, 0]);
  assert.equal(K.currentStreak(saved, 10), 0);
  assert.equal(K.addResult(saved, true, 3, 10).streak, 1);
  assert.equal(K.addResult(week, false, 6, 7).streak, 0); // yanlış bilmeyi korumaz
  assert.equal(play(Array.from({ length: 28 }, (_, d) => daily(d))).daily.shield, 2);
  assert.equal(K.addResult(K.emptyStats(), true, 3, 0).shield, undefined);
});

test('geç gelen eski gün seriyi, kalkanı ve seri puanını değiştirmez', () => {
  const s = play([1, 2, 3, 4, 5, 6, 7].map((d) => daily(d)));
  const late = S.applyResult(s, daily(0));
  assert.deepEqual([late.daily.streak, late.daily.shield, late.daily.last], [7, 1, 7]);
  assert.equal(late.extra.xp, s.extra.xp);
});

test('eşitlemede XP bir kez sayılır, misafirin sayaçları hesaba geçer', () => {
  const answerOf = () => 'kalem';
  const guest = { uid: null, guestId: 'g', pending: [], daily: null, stats: play([daily(4, 3, ['hard']), daily(5, 3)]) };
  const once = S.merge(null, guest, 5, answerOf);
  assert.equal(P.summary(once.stats).xp, P.summary(guest.stats).xp);
  assert.deepEqual(S.merge(once, guest, 5, answerOf).stats, once.stats);
  const more = { ...guest, uid: 'u', pending: [daily(6, 2, ['tr'])] };
  const twice = S.merge(S.merge(once, more, 6, answerOf), more, 6, answerOf);
  assert.equal(twice.stats.extra.tr, 1);
  assert.equal(tier(twice.stats, 'streak'), 1);
});

test('eski kayıt (ek sayaçlar yok) sorunsuz okunur', () => {
  const s = P.summary({ daily: { ...K.emptyStats(), played: 3, wins: 2, best: 2, dist: [0, 1, 1, 0, 0, 0] }, free: K.emptyStats() });
  assert.ok(s.xp > 0 && Number.isInteger(s.xp));
});

test('başarım basamakları giderek zorlaşır ve daha çok kazandırır', () => {
  for (const a of P.ACHIEVEMENTS) {
    for (let i = 1; i < a.goals.length; i++) assert.ok(a.goals[i][0] > a.goals[i - 1][0] && a.goals[i][1] > a.goals[i - 1][1], a.id);
  }
});

test('kazanılan her basamağın nedeni yazılıdır', () => {
  for (const a of P.ACHIEVEMENTS) for (const [n] of a.goals) assert.match(a.why(n), /(din|dın|dun|dün|tın|tin)$/, a.id);
});
