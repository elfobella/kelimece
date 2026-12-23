// Önizleme için örnek veriler (?ornek). Hiçbiri gerçek kişi, puan ya da hediye değildir.
const Game = globalThis.KelimeceGame;
const Sync = globalThis.KelimeceSync;
const K = globalThis.Kelimece;
const WORD = 'kiraz';
const NAMES = ['Elif', 'Mert', 'Zeynep', 'Kaan', 'Defne', 'Burak', 'Selin', 'Kerem', 'Nil', 'Oğuz', 'Ece', 'Umut'];
const LEVELS = [36, 23, 16, 51, 11, 7, 15, 9, 4, 6, 3, 2];
const POINTS = {
  day: [6, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 1],
  week: [31, 28, 27, 24, 22, 21, 19, 16, 15, 12, 9, 4],
  all: [412, 397, 365, 340, 322, 288, 251, 240, 198, 164, 120, 87],
};
const attempts = [];
const found = [{ name: 'Elif', tries: 4, at: 1, me: false }];
const now = Date.now();

export const sample = {
  user: () => ({ email: 'ornek@example.com' }),
  name: () => 'Misafir',
  async board(period) {
    const own = Sync.standing({ name: 'Misafir', stats: Game.save.stats, history: Sync.merge(null, Game.save, Game.today(), Game.answerOf).history }, Game.today());
    const points = period === 'all' ? own.all : Object.values(period === 'day' ? own.d : own.w)[0] ?? 0;
    const shift = { day: 0, week: 2, all: 5 }[period];
    const rows = POINTS[period].map((p, i) => ({ name: NAMES[(i + shift) % NAMES.length], lv: LEVELS[(i + shift) % NAMES.length], plus: (i + shift) % 5 === 1, points: p, me: false }));
    if (points) rows.push({ name: 'Misafir', lv: own.lv, points, me: true });
    rows.sort((a, b) => b.points - a.points);
    return { rows, mine: points ? null : { name: 'Misafir', lv: own.lv, points: 0, rank: null, me: true } };
  },
  campaign: async () => ({ id: 'ornek', title: 'Yılbaşı hediyeleri', prizes: ['1.000 TL hediye kartı', 'Kablosuz kulaklık', 'Kitap seti'], start: now - 20 * 60e3, end: now + (26 * 60 + 14) * 60e3 }),
  winners: async () => [...found],
  attempt: async () => ({ guesses: [...attempts], marks: attempts.map((g) => K.score(g, WORD)) }),
  async guess(c, word) {
    await new Promise((r) => setTimeout(r, 250));
    attempts.push(word);
    return K.score(word, WORD);
  },
  async claim() {
    if (!found.some((w) => w.me)) found.push({ name: 'Misafir', tries: attempts.length, at: 2, me: true });
    return found.findIndex((w) => w.me) + 1;
  },
  answer: async () => WORD,
};
