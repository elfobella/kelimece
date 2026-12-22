const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const O = require('../olcum.js');

test('kaynak: etiket, arama, uygulamalar ve doğrudan', () => {
  assert.equal(O.sourceOf('?k=p', ''), 'paylasim');
  assert.equal(O.sourceOf('?k=instagram', 'https://www.google.com/'), 'instagram');
  assert.equal(O.sourceOf('?k=uydurma', ''), 'dogrudan');
  assert.equal(O.sourceOf('', 'https://www.google.com.tr/'), 'arama');
  assert.equal(O.sourceOf('', 'android-app://com.google.android.googlequicksearchbox/'), 'arama');
  assert.equal(O.sourceOf('', 'https://t.co/abc'), 'x');
  assert.equal(O.sourceOf('', 'https://l.facebook.com/'), 'facebook');
  assert.equal(O.sourceOf('', 'https://notgoogle.example/'), 'diger');
  assert.equal(O.sourceOf('', 'https://elfobella.github.io/kelimece/', 'elfobella.github.io'), 'dogrudan');
});

test('ziyaret: aynı gün bir kişi bir kez sayılır, dönüşler işlenir', () => {
  const mine = {};
  const at = (day) => O.visit(mine, { day, hour: 23, source: 'arama', phone: true, app: false, member: false });
  assert.deepEqual(at(5), { v: 1, u: 1, tel: 1, s_arama: 1, h7: 1, n: 1 });
  assert.deepEqual(at(5), { v: 1 });
  assert.equal(at(6).c1, 1);
  assert.equal(at(8).n, undefined);
  assert.equal(at(12).c7, 1);
});

test('oyun: başlama, bitiş ve günlük tekil oyuncu', () => {
  const mine = {};
  assert.deepEqual(O.play(mine, 3, { type: 'start', game: 'free' }), { free_s: 1, any: 1, u_free: 1 });
  assert.deepEqual(O.play(mine, 3, { type: 'start', game: 'free' }), { free_s: 1 });
  assert.deepEqual(O.play(mine, 3, { type: 'end', game: 'daily', won: true, tries: 4 }), { daily_e: 1, daily_w: 1, t4: 1 });
  assert.deepEqual(O.play(mine, 3, { type: 'end', game: 'abcd', known: 12 }), { abcd_e: 1, abcd_k: 12 });
  assert.deepEqual(O.play(mine, 3, { type: 'bilinmeyen' }), {});
});

test('birikenler gönderim sınırını aşmaz, bilinmeyen sayaç eklenmez', () => {
  assert.deepEqual(O.merge({ v: 19 }, { v: 5, u: 1, uydurma: 3 }, O.VISITS), { v: 20, u: 1 });
});

test('özet: oranlar ve dönüş, bitmemiş gün dönüşe katılmaz', () => {
  const rows = [
    { day: 0, visit: { u: 10, n: 10, v: 12 }, play: { any: 8, sec: 3000, daily_s: 8, daily_e: 6, daily_w: 3, t3: 3 } },
    { day: 1, visit: { u: 10, n: 5, c1: 4 }, play: { any: 4 } },
    { day: 2, visit: { u: 1, c1: 1 }, play: {} },
  ];
  const r = O.report(rows, 2);
  assert.equal(r.visitors, 21);
  assert.equal(r.played, 12 / 21);
  assert.deepEqual(r.day1, { rate: 0.4, base: 10 });
  assert.equal(r.day7.rate, null);
  assert.equal(r.games[0].win, 0.5);
  assert.deepEqual(r.tries, [0, 0, 3, 0, 0, 0, 3]);
  assert.equal(O.notes(r).length > 0, true);
  assert.match(O.notes(O.report([], 0))[0], /veri henüz az/);
});

test('firestore.rules her sayacı aynı sınırla tanır', () => {
  const rules = fs.readFileSync(`${__dirname}/../firestore.rules`, 'utf8');
  for (const [name, limits] of [['visits', O.VISITS], ['plays', O.PLAYS]]) {
    const part = rules.split(`match /${name}/`)[1].split('\n    match ')[0];
    const listed = part.match(/hasOnly\(\[(.*?)\]\)/)[1].match(/\w+/g);
    assert.deepEqual(listed, Object.keys(limits));
    for (const [k, max] of Object.entries(limits)) {
      const line = max === 1 ? `n.get('${k}', 0) - o.get('${k}', 0) in [0, 1]` : `n.get('${k}', 0) <= o.get('${k}', 0) + ${max}`;
      assert.ok(part.includes(line), `${name}.${k}`);
    }
  }
});
