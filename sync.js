// Cihazdaki kayıt ile hesaptaki kaydı birleştiren kurallar (ağdan bağımsız).
(function (root) {
  const K = typeof module !== 'undefined' ? require('./game.js') : root.Kelimece;
  const P = typeof module !== 'undefined' ? require('./progress.js') : root.KelimeceProgress;
  const SEEN_LIMIT = 200;

  const blank = () => ({ stats: { daily: K.emptyStats(), free: K.emptyStats() }, daily: null, seen: [], history: {} });
  const finished = (d, answer) => !!d && (d.guesses.length === K.TRIES || d.guesses[d.guesses.length - 1] === answer);

  // Günlük sonuçların kimliği gündür: aynı gün iki cihazda oynansa da bir kez sayılır.
  const resultId = (mode, day) => (mode === 'daily' ? `d${day}` : mode === 'abc' && day !== null ? `a${day}` : mode === 'past' ? `p${day}` : `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`);

  // Sıralama puanı: ilk denemede bilen 6, altıncıda bilen 1, bilemeyen 0 alır.
  const points = (tries) => (tries ? K.TRIES + 1 - tries : 0);
  const weekOf = (day) => Math.floor((day + 1) / 7); // haftalar pazartesi başlar
  const HISTORY_DAYS = 14;
  // Artı rozeti sıralama satırında bittiği günle durur; süresi dolunca herkeste kaybolur.
  const plusDay = (until) => Math.floor((until - Date.UTC(2026, 11, 22)) / 864e5);

  // Hesap kaydından herkese açık sıralama satırı.
  function standing(cloud, today) {
    const history = cloud.history || {};
    const week = Object.keys(history).reduce((sum, d) => sum + (weekOf(+d) === weekOf(today) ? points(history[d]) : 0), 0);
    const day = points(history[today]);
    return {
      name: cloud.name,
      lv: P.summary(cloud.stats).level, // arması için
      all: cloud.stats.daily.dist.reduce((sum, n, i) => sum + n * points(i + 1), 0),
      d: day ? { [`d${today}`]: day } : {},
      w: week ? { [`w${weekOf(today)}`]: week } : {},
    };
  }

  const addUp = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (a[k] || 0) + (b[k] || 0)]));

  // Alfabe Turu sayaçları. last/score: son günün turu, öteki cihazda yeniden sayılmasın diye.
  const emptyAbc = () => ({ played: 0, daily: 0, free: 0, best: 0, full: 0, last: null, score: 0 });
  function applyAbc(stats, r) {
    const old = { ...emptyAbc(), ...stats.abc };
    const daily = r.day !== null;
    return { ...stats, abc: {
      ...old,
      played: old.played + 1,
      [daily ? 'daily' : 'free']: old[daily ? 'daily' : 'free'] + r.known,
      best: Math.max(old.best, r.known),
      full: old.full + (r.full ? 1 : 0),
      ...(daily && r.day >= (old.last ?? r.day) ? { last: r.day, score: r.known } : {}),
    } };
  }

  // Aynı günün turu iki yanda da varsa hesaptaki sayılır.
  function combineAbc(a, b) {
    if (!a || !b) return a || b;
    const twice = a.last !== null && a.last === b.last;
    const later = (b.last ?? -1) > (a.last ?? -1) ? b : a;
    return {
      played: a.played + b.played - (twice ? 1 : 0),
      daily: a.daily + b.daily - (twice ? b.score : 0),
      free: a.free + b.free,
      best: Math.max(a.best, b.best),
      full: a.full + b.full,
      last: later.last,
      score: later.score,
    };
  }

  // Kelimece Artı oyunları: l6 ve l7 uzun kelimeler, can Üç Can, past geçmiş günler.
  // Kendi rekorlarını tutar; XP'ye ve sıralamaya girmez.
  function applyPlus(stats, r) {
    if (r.mode === 'can') return { ...stats, can: { played: (stats.can?.played || 0) + 1, best: Math.max(stats.can?.best || 0, r.known) } };
    if (r.mode === 'past') return { ...stats, past: { [`d${r.day}`]: r.won ? r.tries : 0, ...stats.past } }; // ilk sonuç kalır
    return { ...stats, [r.mode]: K.addResult(stats[r.mode] || K.emptyStats(), r.won, r.tries) };
  }
  function combinePlus(a, b) {
    const out = {};
    for (const k of ['l6', 'l7']) if (a[k] || b[k]) out[k] = a[k] && b[k] ? combine(a[k], b[k]) : a[k] || b[k];
    if (a.can || b.can) out.can = { played: (a.can?.played || 0) + (b.can?.played || 0), best: Math.max(a.can?.best || 0, b.can?.best || 0) };
    if (a.past || b.past) out.past = { ...b.past, ...a.past };
    return out;
  }

  function applyResult(stats, r) {
    if (r.mode === 'abc') return applyAbc(stats, r);
    if (['l6', 'l7', 'can', 'past'].includes(r.mode)) return applyPlus(stats, r);
    const mode = r.mode;
    const old = stats[mode];
    let next = K.addResult(old, r.won, r.tries, r.day);
    // Geç gelen eski bir gün sayılara eklenir ama güncel seriyi bozmaz.
    const late = mode === 'daily' && old.last !== null && r.day < old.last;
    if (late) next = { ...next, streak: old.streak, last: old.last, best: old.best, ...(next.shield === undefined ? {} : { shield: old.shield || 0 }) };
    const all = { ...stats, [mode]: next };
    // Oyun sayılarından çıkarılamayanlar: zor mod ve seri puanı, başarım sayaçları.
    const tags = r.won ? r.tags || [] : [];
    const xp = (tags.includes('hard') ? P.XP.hard[mode] : 0) + (r.won && mode === 'daily' && !late ? P.XP.streak(next.streak) : 0);
    if (tags.length || xp) all.extra = addUp(stats.extra, { xp, ...Object.fromEntries(tags.map((t) => [t, 1])) });
    return all;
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
      ...(a.shield || b.shield ? { shield: Math.max(a.shield || 0, b.shield || 0) } : {}),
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
    const history = { ...next.history };
    const remember = (d) => {
      const answer = d && answerOf(d.day);
      if (d && finished(d, answer) && !(d.day in history)) history[d.day] = d.guesses[d.guesses.length - 1] === answer ? d.guesses.length : 0;
    };
    remember(next.daily);
    if (!local.uid) remember(local.daily);
    if (!local.uid && !seen.has(local.guestId)) {
      let daily = local.stats.daily;
      const d = local.daily;
      if (d && finished(d, answerOf(d.day))) {
        const id = resultId('daily', d.day);
        if (seen.has(id) && daily.played) daily = removeResult(daily, d.guesses[d.guesses.length - 1] === answerOf(d.day), d.guesses.length);
        seen.add(id);
      }
      const extra = next.stats.extra || local.stats.extra ? { extra: addUp(next.stats.extra, local.stats.extra) } : {};
      next.stats = { daily: combine(next.stats.daily, daily), free: combine(next.stats.free, local.stats.free), ...extra, ...combinePlus(next.stats, local.stats) };
      const abc = combineAbc(cloud?.stats.abc, local.stats.abc);
      if (abc) next.stats.abc = abc;
      if (local.stats.abc?.last != null) seen.add(resultId('abc', local.stats.abc.last));
      seen.add(local.guestId);
    }
    for (const r of local.uid ? local.pending : []) {
      if (seen.has(r.id)) continue;
      next.stats = applyResult(next.stats, r);
      seen.add(r.id);
      if (r.mode === 'daily' && !(r.day in history)) history[r.day] = r.won ? r.tries : 0;
    }
    const d = pickDaily(next.daily, local.daily, today, answerOf);
    next.daily = d && { day: d.day, guesses: [...d.guesses], hard: !!d.hard };
    next.history = Object.fromEntries(Object.entries(history).filter(([d]) => +d > today - HISTORY_DAYS && +d <= today + 1));
    next.seen = [...seen].slice(-SEEN_LIMIT);
    return next;
  }

  const api = { blank, emptyAbc, resultId, applyResult, pickDaily, merge, points, weekOf, plusDay, standing };
  if (typeof module !== 'undefined') module.exports = api;
  else root.KelimeceSync = api;
})(globalThis);
