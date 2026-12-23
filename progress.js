// Puan (XP), seviye ve başarımlar. Hepsi istatistiklerden hesaplanır, ayrıca saklanmaz:
// iki cihaz eşitlenince hiçbir şey iki kez sayılmaz ve eski oyunlar da puana dönüşür.
(function (root) {
  const XP = {
    daily: [200, 180, 150, 120, 100, 80], // 1., 2., … 6. denemede bilme
    free: [40, 36, 30, 24, 20, 16],
    lost: { daily: 20, free: 4 },
    hard: { daily: 20, free: 5 },
    abc: { daily: 5, free: 1 }, // Alfabe Turu'nda bilinen harf başına
    streak: (days) => Math.min(Math.max(days - 1, 0), 10) * 5, // en çok +50
  };

  // L. seviyenin başladığı toplam: 0, 100, 300, 600, 1000… İlkler çabuk, sonrakiler giderek uzar.
  const levelStart = (level) => 50 * level * (level - 1);
  const levelOf = (xp) => Math.floor((1 + Math.sqrt(1 + (4 * xp) / 50)) / 2);
  const TITLES = [[1, 'Çırak'], [3, 'Kalfa'], [6, 'Kelime Avcısı'], [10, 'Söz Ustası'], [15, 'Dil Kurdu'], [22, 'Sözlük Bilgesi'], [35, 'Üstat'], [50, 'Efsane']];
  const titleOf = (level) => TITLES.filter(([from]) => level >= from).at(-1)[1];

  const sum = (list) => list.reduce((a, b) => a + b, 0);
  const upTo = (n) => (s) => sum(s.daily.dist.slice(0, n)) + sum(s.free.dist.slice(0, n));
  const extra = (key) => (s) => s.extra?.[key] || 0;

  const abc = (key) => (s) => s.abc?.[key] || 0;

  // text: hedef, why: neden kazanıldığı. goals: [hedef, XP]. Değerler yalnızca artar; kazanılan başarım geri alınmaz.
  const ACHIEVEMENTS = [
    { id: 'wins', name: 'Kelime Hazinesi', text: (n) => `${n} kelime bil`, why: (n) => `${n} kelime bildin`, value: (s) => s.daily.wins + s.free.wins, goals: [[1, 20], [10, 50], [50, 100], [100, 200], [250, 400], [500, 800]] },
    { id: 'daily', name: 'Günün Takipçisi', text: (n) => `Günün kelimesini ${n} kez bil`, why: (n) => `Günün kelimesini ${n} kez bildin`, value: (s) => s.daily.wins, goals: [[1, 30], [7, 70], [30, 200], [100, 500], [365, 1500]] },
    { id: 'streak', name: 'Seri', text: (n) => `Günün kelimesinde ${n} günlük seri yap`, why: (n) => `Günün kelimesini ${n} gün üst üste bildin`, value: (s) => s.daily.best, goals: [[3, 50], [7, 100], [14, 200], [30, 400], [60, 700], [100, 1000], [365, 3000]] },
    { id: 'sharp', name: 'Keskin Nişancı', text: (n) => `${n} kelimeyi en çok 3 denemede bil`, why: (n) => `${n} kelimeyi en çok 3 denemede bildin`, value: upTo(3), goals: [[1, 30], [10, 100], [50, 300], [150, 800]] },
    { id: 'flash', name: 'Şimşek', text: (n) => `${n} kelimeyi en çok 2 denemede bil`, why: (n) => `${n} kelimeyi en çok 2 denemede bildin`, value: upTo(2), goals: [[1, 80], [5, 250], [20, 700]] },
    { id: 'oracle', name: 'Kâhin', text: () => 'Bir kelimeyi ilk denemede bil', why: () => 'Bir kelimeyi ilk denemede bildin', value: upTo(1), goals: [[1, 200]] },
    { id: 'last', name: 'Son Nefes', text: (n) => `${n} kelimeyi son denemede bil`, why: (n) => `${n} kelimeyi altıncı, yani son denemede bildin`, value: (s) => s.daily.dist[5] + s.free.dist[5], goals: [[1, 30], [10, 100], [30, 250]] },
    { id: 'hard', name: 'Zor Yol', text: (n) => `Zor modda ${n} kelime bil`, why: (n) => `Zor mod açıkken ${n} kelime bildin`, value: extra('hard'), goals: [[1, 40], [10, 150], [50, 400], [100, 800]] },
    { id: 'clean', name: 'Net Görüş', text: (n) => `${n} kelimeyi hiç sarı kutu çıkmadan bil`, why: (n) => `${n} kelimeyi hiç sarı kutu çıkmadan bildin`, value: extra('clean'), goals: [[1, 50], [5, 150], [20, 400]] },
    { id: 'free', name: 'Durdurulamaz', text: (n) => `Sınırsız modda üst üste ${n} kelime bil`, why: (n) => `Sınırsız modda üst üste ${n} kelime bildin`, value: (s) => s.free.best, goals: [[5, 50], [10, 100], [25, 300], [50, 700]] },
    { id: 'tr', name: 'Türkçenin Tadı', text: (n) => `İçinde Ç, Ğ, I, Ö, Ş ya da Ü olan ${n} kelime bil`, why: (n) => `İçinde Ç, Ğ, I, Ö, Ş ya da Ü olan ${n} kelime bildin`, value: extra('tr'), goals: [[5, 50], [25, 150], [100, 400]] },
    { id: 'set', name: 'Tam Takım', text: () => '2, 3, 4, 5 ve 6. denemelerin hepsinde kelime bil', why: () => '2, 3, 4, 5 ve 6. denemelerin hepsinde kelime bildin', value: (s) => [1, 2, 3, 4, 5].filter((i) => s.daily.dist[i] + s.free.dist[i]).length, goals: [[5, 150]] },
    { id: 'early', name: 'Erkenci Kuş', text: (n) => `Günün kelimesini sabah 9’dan önce ${n} kez bil`, why: (n) => `Günün kelimesini sabah 9’dan önce ${n} kez bildin`, value: extra('early'), goals: [[1, 20], [10, 100], [30, 250]] },
    { id: 'night', name: 'Gece Kuşu', text: (n) => `Günün kelimesini 00.00 ile 05.00 arasında ${n} kez bil`, why: (n) => `Günün kelimesini 00.00 ile 05.00 arasında ${n} kez bildin`, value: extra('night'), goals: [[1, 20], [10, 100], [30, 250]] },
    { id: 'abc', name: 'Alfabe Gezgini', text: (n) => `Alfabe turlarında toplam ${n} harf bil`, why: (n) => `Alfabe turlarında toplam ${n} harf bildin`, value: (s) => abc('daily')(s) + abc('free')(s), goals: [[10, 20], [100, 100], [500, 300], [2000, 800]] },
    { id: 'abcbest', name: 'Bilgi Küpü', text: (n) => `Bir alfabe turunda ${n} harf bil`, why: (n) => `Bir alfabe turunda ${n} harf bildin`, value: abc('best'), goals: [[10, 30], [15, 80], [20, 200], [25, 500]] },
    { id: 'abcfull', name: "A'dan Z'ye", text: () => 'Bir alfabe turunda 28 harfin hepsini bil', why: () => 'Bir alfabe turunda 28 harfin hepsini bildin', value: abc('full'), goals: [[1, 1000]] },
  ];

  const gameXp = (s, mode) => sum(s.dist.map((n, i) => n * XP[mode][i])) + (s.played - s.wins) * XP.lost[mode];

  // Bir oyunun başarımlarda sayılan özellikleri; yalnızca kazanılınca işlenir.
  function tagsOf({ mode, guesses, marks, hard, hour }) {
    const answer = guesses[guesses.length - 1];
    return [
      hard && 'hard',
      guesses.length > 1 && !marks.flat().includes('present') && 'clean',
      /[çğıöşü]/.test(answer) && 'tr',
      mode === 'daily' && hour < 5 && 'night',
      mode === 'daily' && hour >= 5 && hour < 9 && 'early',
    ].filter(Boolean);
  }

  function summary(stats) {
    const achievements = ACHIEVEMENTS.map((a) => {
      const value = a.value(stats);
      const tier = a.goals.filter(([goal]) => value >= goal).length;
      const [goal, reward] = a.goals[Math.min(tier, a.goals.length - 1)];
      const done = tier === a.goals.length;
      return { id: a.id, name: a.name, text: a.text(goal), why: tier ? a.why(a.goals[tier - 1][0]) : null, steps: a.goals.map(([g, x]) => ({ text: a.text(g), xp: x })), value, tier, tiers: a.goals.length, goal, reward, done, xp: sum(a.goals.slice(0, tier).map(([, x]) => x)) };
    });
    const xp = gameXp(stats.daily, 'daily') + gameXp(stats.free, 'free') + abc('daily')(stats) * XP.abc.daily + abc('free')(stats) * XP.abc.free + (stats.extra?.xp || 0) + sum(achievements.map((a) => a.xp));
    const level = levelOf(xp);
    const from = levelStart(level);
    const to = levelStart(level + 1);
    return {
      xp, level, from, to, title: titleOf(level), achievements,
      unlocked: sum(achievements.map((a) => a.tier)),
      total: sum(achievements.map((a) => a.tiers)),
      // Orana göre en yakın hedef; hiç başlanmamışlar arasında listedeki ilk.
      nearest: achievements.filter((a) => !a.done).sort((a, b) => b.value / b.goal - a.value / a.goal)[0] || null,
    };
  }

  // İki özet arasında kazanılanlar: başarımlar ve seviye.
  function gained(before, after) {
    const badges = [];
    after.achievements.forEach((a, i) => {
      for (let t = before.achievements[i].tier; t < a.tier; t++) {
        const [goal, xp] = ACHIEVEMENTS[i].goals[t];
        badges.push({ id: a.id, name: a.name, text: ACHIEVEMENTS[i].text(goal), tier: t + 1, tiers: a.tiers, xp });
      }
    });
    return { xp: after.xp - before.xp, badges, level: after.level > before.level ? after.level : null, title: after.title !== before.title ? after.title : null };
  }

  const api = { XP, ACHIEVEMENTS, TITLES, levelStart, levelOf, titleOf, tagsOf, summary, gained };
  if (typeof module !== 'undefined') module.exports = api;
  else root.KelimeceProgress = api;
})(globalThis);
