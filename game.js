// Oyunun arayüzden bağımsız kuralları.
(function (root) {
  const LENGTH = 5;
  const TRIES = 6;
  const EPOCH = Date.UTC(2026, 11, 22); // 1 numaralı günün kelimesi

  // Türkçede i→İ ve ı→I olduğu için her dönüşüm 'tr' yereliyle yapılır.
  const upper = (s) => s.toLocaleUpperCase('tr');
  const HATS = { â: 'a', î: 'i', û: 'u' };
  const lower = (s) => s.toLocaleLowerCase('tr').replace(/[âîû]/g, (c) => HATS[c]);

  // Her harf için 'correct' | 'present' | 'absent'. Tekrarlanan harfler,
  // cevapta kaç kez geçiyorsa en çok o kadar işaretlenir; önce yeşiller sayılır.
  function score(guess, answer) {
    const g = [...guess];
    const left = {};
    const out = g.map((c, i) => {
      if (c === answer[i]) return 'correct';
      left[answer[i]] = (left[answer[i]] || 0) + 1;
      return 'absent';
    });
    g.forEach((c, i) => {
      if (out[i] === 'absent' && left[c] > 0) {
        out[i] = 'present';
        left[c]--;
      }
    });
    return out;
  }

  // Zor mod: açılan ipuçları kullanılmak zorunda. Sorun yoksa null, varsa mesaj döner.
  function hardModeError(guess, guesses, answer) {
    for (const prev of guesses) {
      const marks = score(prev, answer);
      for (let i = 0; i < guess.length; i++) {
        if (marks[i] === 'correct' && guess[i] !== prev[i]) {
          return `Zor mod: ${i + 1}. harf ${upper(prev[i])} olmalı`;
        }
      }
      const need = {};
      marks.forEach((m, i) => {
        if (m !== 'absent') need[prev[i]] = (need[prev[i]] || 0) + 1;
      });
      for (const c in need) {
        if (guess.split(c).length - 1 < need[c]) {
          return need[c] > 1
            ? `Zor mod: tahminde ${need[c]} tane ${upper(c)} olmalı`
            : `Zor mod: tahminde ${upper(c)} olmalı`;
        }
      }
    }
    return null;
  }

  // Oyuncunun yerel takvim gününe göre sıra numarası (ilk gün 0).
  function dayIndex(date) {
    return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH) / 864e5);
  }

  function dailyAnswer(day, answers) {
    const n = answers.length;
    return answers[((day % n) + n) % n];
  }

  const emptyStats = () => ({ played: 0, wins: 0, streak: 0, best: 0, last: null, dist: [0, 0, 0, 0, 0, 0] });

  // Seri kalkanı: her 7 günlük seride bir tane kazanılır, en çok 2 birikir. Kaçırılan her gün için
  // kendiliğinden bir tane harcanır; yetmezse seri sıfırlanır.
  const SHIELD_EVERY = 7;
  const SHIELD_MAX = 2;
  const missed = (s, day) => (s.last === null ? Infinity : day - s.last - 1);
  const survives = (s, day) => missed(s, day) >= 0 && missed(s, day) <= (s.shield || 0);

  // day verilirse (günlük mod) araya boş gün girdiğinde seri kalkanla korunur ya da sıfırlanır.
  function addResult(stats, won, tries, day = null) {
    const s = { ...stats, dist: [...stats.dist] };
    s.played++;
    if (won) {
      const continues = day === null || survives(s, day);
      if (day !== null) {
        const left = continues && s.streak ? (s.shield || 0) - missed(s, day) : s.shield || 0;
        const won7 = (continues ? s.streak + 1 : 1) % SHIELD_EVERY === 0;
        const shield = Math.min(SHIELD_MAX, left + (won7 ? 1 : 0));
        if (shield || s.shield) s.shield = shield;
      }
      s.streak = continues ? s.streak + 1 : 1;
      s.best = Math.max(s.best, s.streak);
      s.wins++;
      s.dist[tries - 1]++;
      s.last = day;
    } else {
      s.streak = 0;
    }
    return s;
  }

  const currentStreak = (s, day = null) => (day !== null && s.last !== null && s.last < day && !survives(s, day) ? 0 : s.streak);

  function shareText({ title, guesses, answer, hard, contrast }) {
    const won = guesses[guesses.length - 1] === answer;
    const icon = contrast
      ? { correct: '🟧', present: '🟦', absent: '⬛' }
      : { correct: '🟩', present: '🟨', absent: '⬛' };
    const rows = guesses.map((g) => score(g, answer).map((m) => icon[m]).join(''));
    return `Kelimece ${title} ${won ? guesses.length : 'X'}/${TRIES}${hard ? '*' : ''}\n\n${rows.join('\n')}`;
  }

  const api = { LENGTH, TRIES, upper, lower, score, hardModeError, dayIndex, dailyAnswer, emptyStats, addResult, currentStreak, shareText };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Kelimece = api;
})(globalThis);
