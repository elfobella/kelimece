// Alfabe Turu kuralları (arayüzden bağımsız): soru seçimi, cevap denetimi, sıradaki harf.
(function (root) {
  const K = typeof module !== 'undefined' ? require('./game.js') : root.Kelimece;
  if (typeof module !== 'undefined') require('./words/alfabe.js');
  const LETTERS = [...'abcçdefghıijklmnoöprsştuüvyz']; // Ğ yok: hiçbir kelime Ğ ile başlamaz
  const TIME = 5 * 60e3;

  const CLUES = new Map(root.KELIMECE_CLUES.trim().split(/\n+/).map((line) => line.split('|')));
  const POOL = LETTERS.map((c) => [...CLUES.keys()].filter((w) => w[0] === c));

  // Aynı tohum her cihazda aynı sırayı verir.
  function shuffled(list, seed) {
    let s = seed >>> 0;
    const random = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), s | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // Günün turu: bir harfin bütün soruları çıkmadan hiçbiri yinelenmez, her devirde sıra değişir.
  function dailyWords(day) {
    return POOL.map((words, i) => {
      const n = words.length;
      const order = (cycle) => shuffled(words, (cycle + 1000) * 7919 + i * 104729);
      const cycle = Math.floor(day / n);
      const now = order(cycle);
      if (now[0] === order(cycle - 1).at(-1)) [now[0], now[1]] = [now[1], now[0]]; // art arda iki gün aynı soru gelmesin
      return now[day - cycle * n];
    });
  }

  const freeWords = (recent = [], random = Math.random) => POOL.map((words) => {
    const fresh = words.filter((w) => !recent.includes(w));
    const from = fresh.length ? fresh : words;
    return from[Math.floor(random() * from.length)];
  });

  const round = (kind, words, day = null) => ({ kind, day, words, marks: words.map(() => ''), at: 0, left: TIME, done: false });
  const valid = (r) => !!r && r.words.length === LETTERS.length && r.words.every((w) => CLUES.has(w));

  // Nokta ve çengel farkı bağışlanır (sarimsak → sarımsak). İlk harf yazılmasa da olur.
  const PLAIN = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };
  const plain = (s) => K.lower(s).replace(/[çğıöşü]/g, (c) => PLAIN[c]);
  const isRight = (typed, word) => [typed, word[0] + typed].some((t) => plain(t) === plain(word));

  // Sonraki açık harf ('' ya da 'pass'); kalmadıysa -1. Tek harf kaldıysa aynısı döner.
  function next(marks, at) {
    for (let k = 1; k <= marks.length; k++) {
      const i = (at + k) % marks.length;
      if (!marks[i] || marks[i] === 'pass') return i;
    }
    return -1;
  }

  // Geri dönüp bakılabilen komşu harf: geçilmiş olanlar ve sıradaki. dir: -1 | 1; yoksa -1 döner.
  function neighbor(r, from, dir) {
    for (let i = from + dir; i >= 0 && i < r.marks.length; i += dir) if (r.done || r.marks[i] || i === r.at) return i;
    return -1;
  }

  // İşareti koyar: 'right' | 'wrong' | 'pass'. Sıradaki harfse ilerler, geri dönülen harfse sıra bozulmaz.
  function mark(r, value, at = r.at) {
    r.marks[at] = value;
    if (at !== r.at) return;
    const i = next(r.marks, r.at);
    if (i < 0) r.done = true;
    else r.at = i;
  }

  const score = (r) => r.marks.filter((m) => m === 'right').length;
  const clock = (ms) => {
    const s = Math.ceil(Math.max(0, ms) / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  function shareText(r, contrast) {
    const icon = contrast ? { right: '🟧', wrong: '⬛' } : { right: '🟩', wrong: '🟥' };
    const cells = r.marks.map((m) => icon[m] || '⬜');
    const rows = [0, 7, 14, 21].map((i) => cells.slice(i, i + 7).join(''));
    return `Kelimece Alfabe ${r.kind === 'daily' ? `#${r.day + 1}` : 'Antrenman'} ${score(r)}/${LETTERS.length}\n\n${rows.join('\n')}`;
  }

  const api = { LETTERS, TIME, CLUES, POOL, dailyWords, freeWords, round, valid, isRight, next, neighbor, mark, score, clock, shareText };
  if (typeof module !== 'undefined') module.exports = api;
  else root.KelimeceAlfabe = api;
})(globalThis);
