// Cihazdaki kayıt ile hesaptaki kaydı birleştiren kurallar (ağdan bağımsız).
(function (root) {
  const K = typeof module !== 'undefined' ? require('./game.js') : root.Kelimece;
  const SEEN_LIMIT = 200;

  const blank = () => ({ stats: { daily: K.emptyStats(), free: K.emptyStats() }, daily: null, seen: [] });
  const finished = (d, answer) => !!d && (d.guesses.length === K.TRIES || d.guesses[d.guesses.length - 1] === answer);

  // Günlük sonuçların kimliği gündür: aynı gün iki cihazda oynansa da bir kez sayılır.
  const resultId = (mode, day) => (mode === 'daily' ? `d${day}` : `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

  function applyResult(stats, r) {
    const mode = r.mode;
    const old = stats[mode];
    let next = K.addResult(old, r.won, r.tries, r.day);
    // Geç gelen eski bir gün sayılara eklenir ama güncel seriyi bozmaz.
    if (mode === 'daily' && old.last !== null && r.day < old.last) next = { ...next, streak: old.streak, last: old.last, best: old.best };
    return { ...stats, [mode]: next };
  }

  function removeResult(s, won, tries) {
    const dist = [...s.dist];
    if (won) dist[tries - 1]--;
    return { ...s, played: s.played - 1, wins: s.wins - (won ? 1 : 0), dist };
  }

  function combine(a, b) {
    const later = (a.last ?? -1) === (b.last ?? -1) ? (a.streak >= b.streak ? a : b) : (a.last ?? -1) > (b.last ?? -1) ? a : b;
    return {
      played: a.played + b.played,
      wins: a.wins + b.wins,
      streak: later.streak,
      last: later.last,
      best: Math.max(a.best, b.best),
      dist: a.dist.map((n, i) => n + b.dist[i]),
    };
  }

  // Aynı günün iki kaydından biteni, yoksa ilerlemiş olanı seçer; eşitlikte hesaptaki kalır.
  function pickDaily(cloud, local, today, answerOf) {
    // Saat dilimi farkına bir gün pay; saati ileri alınmış cihazın kaydı yok sayılır.
    const ok = (d) => (d && d.day <= today + 1 ? d : null);
    const a = ok(cloud);
    const b = ok(local);
    if (!a || !b) return a || b;
    if (a.day !== b.day) return a.day > b.day ? a : b;
    const answer = answerOf(a.day);
    if (finished(a, answer)) return a;
    if (finished(b, answer)) return b;
    return b.guesses.length > a.guesses.length ? b : a;
  }

  // Hesaptaki kaydın yeni hali. Aynı girdilerle yeniden çalışırsa hiçbir şey iki kez sayılmaz.
  function merge(cloud, local, today, answerOf) {
    const next = { ...blank(), ...cloud };
    const seen = new Set(next.seen);
    if (!local.uid && !seen.has(local.guestId)) {
      let daily = local.stats.daily;
      const d = local.daily;
      if (d && finished(d, answerOf(d.day))) {
        const id = resultId('daily', d.day);
        if (seen.has(id) && daily.played) daily = removeResult(daily, d.guesses[d.guesses.length - 1] === answerOf(d.day), d.guesses.length);
        seen.add(id);
      }
      next.stats = { daily: combine(next.stats.daily, daily), free: combine(next.stats.free, local.stats.free) };
      seen.add(local.guestId);
    }
    for (const r of local.uid ? local.pending : []) {
      if (seen.has(r.id)) continue;
      next.stats = applyResult(next.stats, r);
      seen.add(r.id);
    }
    const d = pickDaily(next.daily, local.daily, today, answerOf);
    next.daily = d && { day: d.day, guesses: [...d.guesses], hard: !!d.hard };
    next.seen = [...seen].slice(-SEEN_LIMIT);
    return next;
  }

  const api = { blank, resultId, applyResult, pickDaily, merge };
  if (typeof module !== 'undefined') module.exports = api;
  else root.KelimeceSync = api;
})(globalThis);
