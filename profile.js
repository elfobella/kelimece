// Seviye, başarımlar ve kazanınca çıkan bildirimler.
(function () {
  const Game = globalThis.KelimeceGame;
  const Progress = globalThis.KelimeceProgress;
  const Crest = globalThis.KelimeceCrest;
  const K = globalThis.Kelimece;
  if (!Game) return;
  const { save } = Game;
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const el = (tag, cls = '', text = '') => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.textContent = text;
    return e;
  };
  const num = (n) => n.toLocaleString('tr');

  const ICONS = {
    wins: 'M12 7c-2-2-5-2-8-2v13c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2zM12 7v13',
    daily: 'M5 6h14v13H5zM5 10.5h14M9 3.5V8M15 3.5V8',
    streak: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-4 2.5-5 .5 2 1.5 2.5 2 2.500C11.5 8.5 10.5 6 12 3z',
    sharp: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
    flash: 'M13 3L6 13.500h5L10 21l8-11h-5.500z',
    oracle: 'M3 12c3-4.5 6-6 9-6s6 1.5 9 6c-3 4.5-6 6-9 6s-6-1.5-9-6zM12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    last: 'M7 4h10M7 20h10M8 4c0 6 8 9 8 16M16 4c0 6-8 9-8 16',
    hard: 'M3 19l6.5-12 4 7 2-3L21 19z',
    clean: 'M5 12.500l4.5 4.500L19 7.5',
    free: 'M12 12c-1.5-2-2.7-3.2-4.7-3.200a3.2 3.2 0 0 0 0 6.400c2 0 3.2-1.2 4.7-3.200s2.7-3.2 4.7-3.200a3.2 3.2 0 0 1 0 6.400c-2 0-3.2-1.2-4.7-3.200z',
    tr: 'M17 10a5 5 0 1 0 0 7v-3h-3.500M9.5 3.500c.8 2 5 2 5.8 0',
    set: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    early: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.5 12h2M19.5 12h2M5.3 5.300l1.4 1.400M17.3 17.300l1.4 1.400M18.7 5.300l-1.4 1.400M6.7 17.300l-1.4 1.4',
    night: 'M19.5 14.500A8 8 0 1 1 9.5 4.500a6.5 6.5 0 0 0 10 10z',
    abc: 'M4 18L8.500 6h1L14 18M5.500 14h7M16 11h4.500L16 18h4.500',
    abcbest: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9',
    abcfull: 'M5 12a7 7 0 1 0 2.500-5.400M5 4.500v3.500h3.500M9 12l2.200 2.200L15.500 10',
    shield: 'M12 3l7 2.500V11c0 5-3 8-7 10-4-2-7-5-7-10V5.500z',
  };
  const icon = (id) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', ICONS[id]);
    svg.append(path);
    return svg;
  };
  // Madalya rengi basamağa göre: gri, bronz, gümüş, altın; bütün basamaklar bitince mavi.
  const medal = (id, tier, tiers) => {
    const m = el('span', `badge ${!tier ? 't0' : tier === tiers ? 'full' : `t${Math.min(3, tier)}`}`);
    m.append(icon(id));
    return m;
  };

  /* ---------- Her zaman görünen rozet ve çubuk ---------- */
  let now;
  function paint() {
    now = Progress.summary(save.stats);
    for (const e of document.querySelectorAll('#open-stats .level, #result-xp .level')) Crest.paintLevel(e, now.level);
    for (const e of document.querySelectorAll('#result-xp .meter i')) e.style.width = `${(100 * (now.xp - now.from)) / (now.to - now.from)}%`;
    $('open-stats').setAttribute('aria-label', `Seviye ${now.level}. Profilin ve başarımların`);
    $('result-xp').setAttribute('aria-label', `${$('gain').textContent} Seviye ${now.level}. Profilini aç`);
    if ($('stats').open) drawProfile();
  }

  /* ---------- Profil ---------- */
  let view = 'badges';
  let shown = 'daily';

  function badgeRow(a) {
    const li = el('li');
    const body = el('div');
    body.append(el('b', '', a.name), el('small', '', a.text));
    if (a.done) body.append(el('small', 'done', 'Tamamlandı'));
    else {
      const progress = el('div', 'progress');
      const meter = el('span', 'meter');
      const fill = el('i');
      fill.style.width = `${(100 * a.value) / a.goal}%`;
      meter.append(fill);
      progress.append(meter, el('small', '', `${num(a.value)}/${num(a.goal)}`));
      body.append(progress);
    }
    const side = el('div', 'side');
    if (!a.done) side.append(el('small', 'reward', `+${num(a.reward)} XP`));
    if (a.tiers > 1) side.append(el('small', '', `${a.tier}/${a.tiers}`));
    li.append(medal(a.id, a.tier, a.tiers), body, side);
    return li;
  }

  // Başlık: kendi arman ya da Armalar sekmesinde dokunulan armanın önizlemesi.
  let preview = null; // önizlenen unvanın sırası
  function drawRank() {
    const mine = Crest.rankOf(now.level);
    const rank = preview ?? mine;
    const own = rank === mine;
    const [from, title] = Progress.TITLES[rank];
    const look = Crest.LOOKS[rank];
    const locked = rank > mine;
    $('rank').style.setProperty('--banner', look.banner);
    $('rank').style.setProperty('--on', look.on);
    $('rank').style.setProperty('--dot', look.dot);
    $('rank').dataset.rank = rank;
    $('rank-crest').innerHTML = Crest.crest(from);
    $('stats-title').textContent = title;
    $('rank-level').textContent = own ? [save.name, `Seviye ${now.level}`].filter(Boolean).join(' · ') : locked ? `Seviye ${from} olunca açılır` : `Seviye ${from} ile kazandın`;
    const { all, lit } = Crest.dots(now.level, mine);
    $('rank-dots').replaceChildren(...(own ? Array.from({ length: all }, (_, i) => el('i', i < lit ? 'lit' : '')) : []));
    const goal = locked ? Progress.levelStart(from) : now.to;
    const start = locked ? 0 : now.from;
    document.querySelector('#rank .meter').hidden = !own && !locked;
    document.querySelector('#rank .meter i').style.width = `${(100 * (now.xp - start)) / (goal - start)}%`;
    $('rank-left').textContent = own ? `Sonraki seviyeye ${num(goal - now.xp)} XP` : locked ? `${num(goal - now.xp)} XP kaldı` : '';
  }

  function drawLooks() {
    const mine = Crest.rankOf(now.level);
    $('look-count').textContent = mine === Progress.TITLES.length - 1 ? 'Bütün armaları topladın' : `Sıradaki arma: ${Progress.TITLES[mine + 1][1]}, seviye ${Progress.TITLES[mine + 1][0]}`;
    $('looks').replaceChildren(...Progress.TITLES.map(([from, title], i) => {
      const b = el('button', i > mine ? 'locked' : '');
      b.type = 'button';
      b.innerHTML = Crest.crest(from);
      b.append(el('b', '', title), el('small', '', i > mine ? `Seviye ${from}` : i === mine ? 'Şimdiki' : 'Kazandın'));
      b.setAttribute('aria-pressed', i === (preview ?? mine));
      b.addEventListener('click', () => {
        preview = i === mine ? null : i;
        drawRank();
        for (const [n, x] of [...$('looks').children].entries()) x.setAttribute('aria-pressed', n === i);
        $('stats').scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
      });
      return b;
    }));
  }

  function drawProfile() {
    drawRank();
    drawLooks();
    const s = save.stats.daily;
    const days = K.currentStreak(s, Game.today());
    const shields = s.shield || 0;
    const playedToday = days > 0 && s.last === Game.today();
    const text = el('span');
    text.append(el('b', '', days ? `${days} günlük seri` : 'Seri bugün başlayabilir'), el('small', '',
      shields ? `${shields} kalkanın var. Kaçırdığın günde serini korur.`
        : days && !playedToday ? 'Bugünün kelimesiyle seriyi uzat.'
          : 'Her 7 günlük seri bir kalkan kazandırır, kaçırdığın günde serini korur.'));
    $('streak').replaceChildren(icon('streak'), text, ...Array.from({ length: shields }, () => icon('shield')));

    for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.view === view);
    $('view-badges').hidden = view !== 'badges';
    $('view-looks').hidden = view !== 'looks';
    $('view-numbers').hidden = view !== 'numbers';
    $('badge-count').textContent = `${now.total} başarımdan ${now.unlocked} tanesi açıldı`;
    // En yakın hedef başta, bitenler sonda.
    const rest = now.achievements.filter((a) => a !== now.nearest).sort((a, b) => a.done - b.done);
    $('badges').replaceChildren(...[now.nearest, ...rest].filter(Boolean).map(badgeRow));
    if (now.nearest) {
      $('badges').firstChild.classList.add('nearest');
      $('badges').firstChild.prepend(el('span', 'tag', 'En yakın hedefin'));
    }
    for (const b of $('stat-modes').children) b.setAttribute('aria-pressed', b.dataset.stat === shown);
    $('stats-body').innerHTML = Game.statsHtml(shown);
    $('stats-guest').hidden = !!save.uid || !document.documentElement.classList.contains('accounts');
  }

  function open() {
    if (Game.isBusy()) return;
    hideAward();
    preview = null;
    shown = ['free', 'abc'].includes(Game.mode()) ? Game.mode() : 'daily';
    drawProfile();
    $('stats').showModal();
    $('stats').scrollTop = 0;
  }
  $('open-stats').addEventListener('click', open);
  $('result-xp').addEventListener('click', open);
  $('views').addEventListener('click', (e) => { view = e.target.closest('button')?.dataset.view ?? view; preview = null; drawProfile(); });
  $('stat-modes').addEventListener('click', (e) => { shown = e.target.closest('button')?.dataset.stat ?? shown; drawProfile(); });

  const { XP } = Progress;
  $('xp-table').append(...[
    ['', 'Günlük', 'Sınırsız'],
    ...XP.daily.map((n, i) => [`${i + 1}. denemede`, n, XP.free[i]]),
    ['Bilemezsen', XP.lost.daily, XP.lost.free],
    ['Zor mod', `+${XP.hard.daily}`, `+${XP.hard.free}`],
    ['Seri günü', '+5–50', '–'],
    ['Alfabe, harf başına', XP.abc.daily, `${XP.abc.free}*`],
  ].map((cells, r) => {
    const tr = el('tr');
    tr.append(...cells.map((c, i) => el(r && i ? 'td' : 'th', '', c)));
    return tr;
  }));

  /* ---------- Bildirimler ---------- */
  let queue = [];
  let timer;
  function hideAward() {
    clearTimeout(timer);
    queue = [];
    $('award').hidden = true;
  }
  function nextAward() {
    clearTimeout(timer);
    const a = queue.shift();
    $('award').hidden = true;
    if (!a) return;
    const text = el('span');
    text.append(el('small', '', a.kicker), el('b', '', a.title), el('small', '', a.text));
    $('award').replaceChildren(a.face, text);
    void $('award').offsetWidth; // giriş hareketi her bildirimde yeniden oynasın
    $('award').hidden = false;
    timer = setTimeout(nextAward, 2800);
  }
  const levelFace = (level) => {
    const e = el('span', 'level');
    Crest.paintLevel(e, level);
    return e;
  };
  const crestFace = (level) => {
    const e = el('span', 'face');
    e.innerHTML = Crest.crest(level);
    return e;
  };

  addEventListener('kelimece:award', ({ detail }) => {
    const { badges, level, title } = detail;
    const items = [];
    if (title) items.push({ face: crestFace(level), kicker: `Seviye ${level}, yeni arman açıldı`, title, text: 'Profilini görmek için dokun' });
    else if (level) items.push({ face: levelFace(level), kicker: 'Seviye atladın', title: `Seviye ${level}`, text: now.title });
    // En değerlisi tek, kalanı toplu: oyuncu bekletilmesin.
    const best = [...badges].sort((a, b) => b.xp - a.xp);
    for (const b of best.slice(0, best.length > 2 ? 1 : 2)) items.push({ face: medal(b.id, b.tier, b.tiers), kicker: `Başarım açıldı, +${num(b.xp)} XP`, title: b.name, text: b.text });
    if (best.length > 2) items.push({ face: medal(best[1].id, best[1].tier, best[1].tiers), kicker: 'Başarım açıldı', title: `${best.length - 1} başarım daha`, text: 'Görmek için dokun' });
    if (!items.length) return;
    queue = items;
    nextAward();
    if (level && !calm.matches) document.querySelector('#open-stats .level').animate([{ scale: 1 }, { scale: 1.35 }, { scale: 1 }], { duration: 500 });
  });
  $('award').addEventListener('click', open);
  addEventListener('kelimece:mode', hideAward);
  addEventListener('kelimece:stats', paint);
  paint();

  // Özellik gelmeden önce oynayanlara bir kez: eski oyunlar sayıldı, arman hazır.
  if (save.seenLevel !== 2) {
    save.seenLevel = 2;
    Game.persist();
    if (now.xp && !document.querySelector('dialog[open]')) {
      queue = [{ face: crestFace(now.level), kicker: 'Profil arman hazır', title: `${now.title}, seviye ${now.level}`, text: 'Görmek için dokun' }];
      nextAward();
    }
  }
})();
