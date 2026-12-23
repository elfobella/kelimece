// Ziyaret ve oyun sayımının kuralları. Kişi kaydı tutulmaz: yalnızca o günün toplamları artırılır.
// Aynı kişiyi iki kez saymamak için gereken tarihler oyuncunun kendi cihazında durur, sunucuya gitmez.
(function (root) {
  const SOURCES = ['dogrudan', 'arama', 'paylasim', 'whatsapp', 'instagram', 'facebook', 'x', 'tiktok', 'youtube', 'diger'];
  // Bir gönderimde en çok ne kadar artabileceği; firestore.rules aynı sınırları denetler.
  const VISITS = {
    v: 20, u: 1, n: 1, c1: 1, c7: 1, c30: 1, m: 1, tel: 1, pc: 1, app: 1,
    ...Object.fromEntries(SOURCES.map((s) => [`s_${s}`, 1])),
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`h${i}`, 1])),
  };
  const GAMES = ['daily', 'free', 'abcd', 'abcf', 'gift', 'plus'];
  const PLAYS = {
    sec: 7200, any: 1, u_free: 1, u_abcf: 1,
    ...Object.fromEntries(GAMES.flatMap((g) => [[`${g}_s`, 50], [`${g}_e`, 50]])),
    daily_w: 50, free_w: 50, gift_w: 50, abcd_k: 1400, abcf_k: 1400,
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((i) => [`t${i}`, 50])),
    hard: 50, share: 50, profile: 50, league: 50, signup: 5, arti: 50, satinal: 50,
  };

  // Nereden geldi: önce bağlantıdaki ?k= etiketi, yoksa önceki sitenin adı.
  function sourceOf(search, referrer, host = '') {
    const tag = new URLSearchParams(search).get('k');
    if (tag === 'p') return 'paylasim';
    if (SOURCES.includes(tag)) return tag;
    let from = '';
    try { from = new URL(referrer).hostname.toLowerCase(); } catch { /* doğrudan */ }
    if (referrer.startsWith('android-app://')) from = referrer.slice(14).split('/')[0].toLowerCase();
    if (!from || from === host) return 'dogrudan';
    const is = (...names) => names.some((n) => new RegExp(`(^|\\.)${n}(\\.|$)`).test(from));
    if (is('whatsapp')) return 'whatsapp';
    if (is('instagram')) return 'instagram';
    if (is('facebook', 'fb')) return 'facebook';
    if (from === 't.co' || is('twitter') || from === 'x.com') return 'x';
    if (is('tiktok')) return 'tiktok';
    if (is('youtube') || from === 'youtu.be') return 'youtube';
    if (is('google', 'bing', 'yandex', 'duckduckgo', 'yahoo', 'ecosia', 'googlequicksearchbox')) return 'arama';
    return 'diger';
  }

  // Sayfa açılışında artacak ziyaret sayaçları. mine: bu cihazdaki tarihler, yerinde güncellenir.
  function visit(mine, { day, hour, source, phone, app, member }) {
    const add = { v: 1 };
    if (mine.last === day) return add;
    mine.first ??= day;
    const age = day - mine.first;
    Object.assign(add, { u: 1, [phone ? 'tel' : 'pc']: 1, [`s_${source}`]: 1, [`h${Math.floor(hour / 3)}`]: 1 });
    if (!age) add.n = 1;
    if ([1, 7, 30].includes(age)) add[`c${age}`] = 1;
    if (app) add.app = 1;
    if (member) add.m = 1;
    mine.last = day;
    return add;
  }

  // Oyun olayının artıracağı sayaçlar.
  function play(mine, day, e) {
    if (e.type !== 'start' && e.type !== 'end') return e.type in PLAYS ? { [e.type]: e.n ?? 1 } : {};
    const add = { [`${e.game}_${e.type === 'start' ? 's' : 'e'}`]: 1 };
    if (e.type === 'start') {
      if (mine.any !== day) { mine.any = day; add.any = 1; }
      if ((e.game === 'free' || e.game === 'abcf') && mine[e.game] !== day) { mine[e.game] = day; add[`u_${e.game}`] = 1; }
      return add;
    }
    if (e.known !== undefined) add[`${e.game}_k`] = e.known;
    if (e.won) add[`${e.game}_w`] = 1;
    if (e.won && e.game === 'daily') add[`t${e.tries}`] = 1;
    if (e.hard) add.hard = 1;
    return add;
  }

  const merge = (into, add, limits) => {
    for (const [k, n] of Object.entries(add)) if (k in limits && n > 0) into[k] = Math.min(limits[k], (into[k] || 0) + Math.round(n));
    return into;
  };

  /* ---------- Yönetim sayfası için özet ---------- */
  // rows: [{ day, visit, play }] eskiden yeniye. today: bitmemiş gün dönüş oranına katılmaz.
  function report(rows, today) {
    const total = {};
    for (const r of rows) for (const [k, n] of Object.entries({ ...r.visit, ...r.play })) total[k] = (total[k] || 0) + n;
    const t = (k) => total[k] || 0;
    const rate = (a, b) => (b ? a / b : null);
    // Dönüş: X günü ilk kez gelenlerin kaçı X+n günü yeniden geldi.
    const byDay = new Map(rows.map((r) => [r.day, r]));
    const back = (n) => {
      let came = 0;
      let base = 0;
      for (const r of rows) {
        const later = byDay.get(r.day + n);
        if (!later || r.day + n >= today) continue;
        base += r.visit.n || 0;
        came += later.visit[`c${n}`] || 0;
      }
      return { rate: rate(came, base), base };
    };
    const game = (key, name, people) => ({ key, name, people, started: t(`${key}_s`), ended: t(`${key}_e`), finish: rate(t(`${key}_e`), t(`${key}_s`)), win: `${key}_w` in PLAYS ? rate(t(`${key}_w`), t(`${key}_e`)) : null, known: `${key}_k` in PLAYS ? rate(t(`${key}_k`), t(`${key}_e`)) : null });
    return {
      total,
      visitors: t('u'),
      fresh: t('n'),
      visits: t('v'),
      played: rate(t('any'), t('u')),
      minutes: rate(t('sec') / 60, t('u')),
      day1: back(1),
      day7: back(7),
      games: [
        game('daily', 'Günün kelimesi', t('daily_s')),
        game('free', 'Sınırsız', t('u_free')),
        game('abcd', 'Alfabe, günün turu', t('abcd_s')),
        game('abcf', 'Alfabe, antrenman', t('u_abcf')),
        game('gift', 'Hediyeli kelime', t('gift_s')),
        game('plus', 'Kelimece Artı oyunları', t('plus_s')),
      ],
      tries: [1, 2, 3, 4, 5, 6].map((i) => t(`t${i}`)).concat(Math.max(0, t('daily_e') - t('daily_w'))),
      sources: SOURCES.map((s) => [s, t(`s_${s}`)]).filter(([, n]) => n).sort((a, b) => b[1] - a[1]),
      hours: Array.from({ length: 8 }, (_, i) => t(`h${i}`)),
    };
  }

  const pct = (x) => `%${Math.round(100 * x)}`;
  // Sayılardan çıkan kısa yorumlar; az veride hüküm vermez.
  function notes(r) {
    if (r.visitors < 20) return ['Yorum için veri henüz az. En az 20 ziyaretçi olunca burada kısa değerlendirmeler çıkar.'];
    const out = [];
    const [daily, free, abcd] = r.games;
    if (r.played !== null && r.played < 0.6) out.push(`Gelenlerin ${pct(1 - r.played)} kadarı hiç oynamadan çıkmış. İlk ekran ya da ilk yardım penceresi gözden geçirilebilir.`);
    if (daily.finish !== null && daily.started >= 20 && daily.finish < 0.7) out.push(`Günün kelimesine başlayanların ${pct(1 - daily.finish)} kadarı bitirmemiş.`);
    if (daily.win !== null && daily.ended >= 20 && (daily.win < 0.6 || daily.win > 0.95)) out.push(daily.win < 0.6 ? `Günün kelimesi zor gelmiş: bitirenlerin ${pct(daily.win)} kadarı bilmiş.` : `Günün kelimesi kolay gelmiş: bitirenlerin ${pct(daily.win)} kadarı bilmiş.`);
    if (abcd.people + r.games[3].people < 0.15 * r.visitors) out.push('Alfabe Turu az oynanıyor. Günün kelimesi bitince önerilebilir.');
    if (abcd.finish !== null && abcd.started >= 20 && abcd.finish < 0.6) out.push(`Alfabe günün turuna başlayanların ${pct(1 - abcd.finish)} kadarı yarıda bırakmış.`);
    if (free.people < 0.15 * r.visitors) out.push('Sınırsız modu az kişi deniyor.');
    if (r.day1.base >= 20 && r.day1.rate !== null) out.push(`İlk kez gelen her 100 kişiden ${Math.round(100 * r.day1.rate)} tanesi ertesi gün geri gelmiş.`);
    const shares = r.total.share || 0;
    if (shares && r.total.s_paylasim) out.push(`${shares.toLocaleString('tr')} paylaşım, bağlantıya dokunan ${r.total.s_paylasim.toLocaleString('tr')} ziyaretçi getirmiş.`);
    else if (daily.ended >= 20 && shares < 0.05 * daily.ended) out.push('Sonucunu paylaşan çok az. Paylaş düğmesi öne çıkarılabilir.');
    return out.length ? out : ['Dikkat çeken bir sorun görünmüyor.'];
  }

  const api = { SOURCES, VISITS, PLAYS, sourceOf, visit, play, merge, report, notes };
  if (typeof module !== 'undefined') module.exports = api;
  else root.KelimeceOlcum = api;
})(globalThis);
