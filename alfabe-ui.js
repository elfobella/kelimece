// Alfabe Turu ekranı: tek harf, ipucu, süre; geçilen harflere dönülebilir. Kurallar alfabe.js'te.
(function () {
  const Game = globalThis.KelimeceGame;
  const A = globalThis.KelimeceAlfabe;
  const K = globalThis.Kelimece;
  if (!Game) return;
  const { save } = Game;
  const $ = (id) => document.getElementById(id);
  const MARK_NAME = { right: 'doğru', wrong: 'yanlış', pass: 'pas geçildi', '': 'açık' };
  const TOTAL = A.LETTERS.length;
  const REVEAL = 1700; // yanlışta doğrusunu okuma payı; bu sırada süre durur

  let phase = 'menu'; // 'menu' | 'play' | 'paused' | 'done'
  let r = null;       // ekrandaki tur
  let typed = '';
  let holding = false; // yanlış cevabın doğrusu gösteriliyor
  let shown = -1;      // geri dönülüp bakılan harf; -1: sıradaki (tur bittiyse liste)
  let last = 0;
  let sureTimer = 0;
  const active = () => Game.mode() === 'abc';
  const current = () => (shown >= 0 ? shown : phase === 'play' ? r.at : -1);
  const closed = (i) => r.marks[i] === 'right' || r.marks[i] === 'wrong';
  const store = () => (save.abc ??= { daily: null, free: null, recent: [] });

  // Tur boyunca ince ilerleme çizgisi, bitince dokunulabilen harf listesi.
  const bars = A.LETTERS.map(() => document.createElement('i'));
  $('abc-bar').append(...bars);
  const cells = A.LETTERS.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = K.upper(c);
    b.addEventListener('click', () => { shown = i; draw(); });
    return b;
  });
  $('abc-all').append(...cells);

  /* ---------- Çizim ---------- */
  function slots(word, cls) {
    $('abc-slots').style.setProperty('--n', word.length);
    $('abc-slots').replaceChildren(...[...word].map((c, i) => {
      const s = document.createElement('span');
      const mine = typed[i];
      s.textContent = K.upper(cls ? c : mine ?? (i ? '' : c));
      s.className = cls || (mine ? 'in' : i === typed.length ? 'next' : '');
      return s;
    }));
    $('abc-slots').setAttribute('aria-label', cls ? `Cevap: ${word}` : `${word.length} harfli. ${typed ? `Yazdığın: ${typed}` : ''}`);
  }

  function drawTime() {
    $('abc-time').textContent = A.clock(r ? r.left : A.TIME);
    $('abc-time').classList.toggle('low', phase === 'play' && r.left <= 30e3);
  }

  function paintActions() {
    if (phase !== 'play') return;
    const at = current();
    const back = shown >= 0 && !holding;
    const word = r.words[at];
    $('pass').textContent = !back ? 'Pas' : closed(at) ? 'Sıradaki harfe dön' : 'Geri dön';
    $('pass').classList.toggle('back', back);
    $('answer').hidden = back && closed(at);
    $('answer').classList.toggle('ready', typed.length >= word.length - 1 && typed.length > 0);
  }

  function draw() {
    if (!active()) return;
    const playing = phase === 'play';
    const at = current();
    const word = at >= 0 ? r.words[at] : null;
    const list = phase === 'done' && !word;
    $('abc').dataset.phase = phase;
    bars.forEach((b, i) => { b.className = `${(r && phase !== 'menu' && r.marks[i]) || ''} ${playing && i === at ? 'now' : ''}`; });
    $('abc-bar').hidden = !word;
    $('abc-top').hidden = !word;
    $('abc-time').hidden = !playing;
    $('abc-score').textContent = r ? `${A.score(r)}/${TOTAL}` : '';
    $('abc-score').setAttribute('aria-label', r ? `${A.score(r)} harf bildin` : '');
    if (!sureTimer) $('abc-end').textContent = playing ? 'Bitir' : 'Tüm harfler';

    $('abc-letter').hidden = !word;
    if (word) {
      const m = r.marks[at];
      $('abc-big').textContent = K.upper(word[0]);
      $('abc-big').className = m;
      $('abc-big').setAttribute('aria-label', `${K.upper(word[0])} harfi, ${MARK_NAME[m]}`);
      for (const [id, dir] of [['abc-prev', -1], ['abc-next', 1]]) $(id).classList.toggle('none', holding || A.neighbor(r, at, dir) < 0);
    }
    $('abc-title').hidden = !!word;
    $('abc-title').textContent = { menu: 'A’dan Z’ye', paused: 'Duraklatıldı', done: `${r ? A.score(r) : 0}/${TOTAL}` }[phase] || '';
    const best = save.stats.abc?.best;
    $('abc-clue').textContent = word ? A.CLUES.get(word)
      : list ? 'Harflere dokun, cevaplarını gör'
        : phase === 'paused' ? `Kalan süre ${A.clock(r.left)}`
          : best ? `En iyi turun ${best}/${TOTAL}` : '28 harf, 5 dakika';
    $('abc-slots').hidden = !word;
    if (word) slots(word, playing && !closed(at) ? '' : r.marks[at] === 'right' ? 'right' : 'wrong');
    $('abc-all').hidden = !list;
    if (list) {
      cells.forEach((b, i) => {
        b.className = r.marks[i];
        b.setAttribute('aria-label', `${b.textContent}, ${MARK_NAME[r.marks[i]]}`);
      });
    }
    drawTime();
    paintActions();

    $('keyboard').classList.toggle('off', !playing);
    $('keyboard').inert = !playing;
    $('abc-start').hidden = phase !== 'menu' && phase !== 'paused';
    $('result').hidden = phase !== 'done';
    if (phase === 'done') drawResult();
    if (phase === 'menu' || phase === 'paused') drawStart();
  }

  const dailyDone = () => store().daily?.day === Game.today() ? store().daily.done : save.stats.abc?.last === Game.today();

  function drawStart() {
    const done = dailyDone();
    const paused = phase === 'paused';
    $('abc-start-title').textContent = paused ? (r.kind === 'daily' ? 'Günün turu yarım kaldı' : 'Antrenman yarım kaldı') : done ? `Günün turu tamam: ${save.stats.abc.score}/${TOTAL}` : 'Alfabe Turu';
    $('abc-start-text').textContent = paused ? 'Kaldığın harften devam edersin.'
      : done ? 'Yeni tur gece yarısı gelir. O zamana kadar antrenman yapabilirsin.'
        : 'Her harf için ipucunu okuyup o harfle başlayan kelimeyi yaz. Pas geçtiğin harf tur dönünce yine gelir, yanlış cevap harfi kapatır.';
    $('abc-go').textContent = paused ? 'Devam et' : done ? 'Antrenman yap' : 'Günün turu';
    $('abc-other').textContent = paused ? 'Turu bitir' : 'Antrenman';
    $('abc-other').hidden = !paused && done;
  }

  function drawResult() {
    const n = A.score(r);
    const missed = r.marks.filter((m) => m === 'wrong').length;
    $('result-text').textContent = n === TOTAL ? 'Kusursuz tur!' : n >= 20 ? 'Muhteşem tur!' : n >= 12 ? 'Güzel tur!' : 'Tur bitti';
    $('result-word').textContent = `${n} harf`;
    if (r.kind === 'daily') $('result-note').innerHTML = `${missed} yanlış, ${TOTAL - n - missed} boş. Yeni tura <time id="countdown"></time>`;
    else $('result-note').textContent = `${missed} yanlış, ${TOTAL - n - missed} boş. Antrenman turu`;
    $('gain').textContent = r.gain ? `+${r.gain} XP` : '';
    $('result-xp').hidden = false;
    $('share').hidden = false;
    $('again').textContent = dailyDone() ? 'Antrenman yap' : 'Günün turu';
    Game.tick();
  }

  /* ---------- Akış ---------- */
  // Bu moda girince: yarım tur varsa ona, günün turu bittiyse sonucuna, yoksa girişe.
  function enter() {
    const s = store();
    if (!A.valid(s.daily) || (s.daily.day !== Game.today() && phase !== 'play')) s.daily = null;
    if (!A.valid(s.free) || s.free.done) s.free = null;
    typed = '';
    shown = -1;
    holding = false;
    r = s.daily && !s.daily.done ? s.daily : s.free || s.daily;
    phase = !r ? 'menu' : r.done ? 'done' : 'paused';
    draw();
  }

  function begin(kind) {
    const s = store();
    const day = kind === 'daily' ? Game.today() : null;
    r = A.round(kind, kind === 'daily' ? A.dailyWords(day) : A.freeWords(s.recent), day);
    s[kind] = r;
    Game.olay('start', { game: kind === 'daily' ? 'abcd' : 'abcf' });
    s.recent = [...s.recent, ...r.words].slice(-TOTAL * 8);
    play();
  }

  function play() {
    phase = 'play';
    shown = -1;
    typed = '';
    holding = false;
    last = performance.now();
    Game.persist();
    draw();
  }

  function pause() {
    if (phase !== 'play') return;
    phase = 'paused';
    shown = -1;
    typed = '';
    holding = false;
    Game.persist();
    if (r.done) finish(); // son harfin doğrusu gösterilirken ayrıldı
    else draw();
  }

  function finish() {
    r.done = true;
    phase = 'done';
    shown = -1;
    typed = '';
    holding = false;
    const known = A.score(r);
    Game.olay('end', { game: r.kind === 'daily' ? 'abcd' : 'abcf', known });
    let award = null;
    // Hiç cevap verilmeden bitirilen antrenman sayılmaz.
    if (r.kind === 'daily' || r.marks.some((m) => m === 'right' || m === 'wrong')) {
      award = Game.record({ id: globalThis.KelimeceSync.resultId('abc', r.day), mode: 'abc', day: r.day, known, full: known === TOTAL });
      r.gain = award.xp;
    }
    Game.persist();
    dispatchEvent(new Event('kelimece:progress')); // hesaba eşitlensin
    if (!active()) return;
    draw();
    dispatchEvent(new Event('kelimece:stats'));
    if (known >= 15) Game.petals();
    if (award) dispatchEvent(new CustomEvent('kelimece:award', { detail: award }));
  }

  // Geçilen harflere bakma. Süre işler; pas geçilen harf oradan da cevaplanabilir.
  function look(dir) {
    if (holding || (phase !== 'play' && phase !== 'done') || current() < 0) return;
    const i = A.neighbor(r, current(), dir);
    if (i < 0) return;
    shown = phase === 'play' && i === r.at ? -1 : i;
    typed = '';
    draw();
    slide(dir);
  }
  const slide = (dir) => Game.animate($('abc-letter'), dir > 0 ? 'from-right' : 'from-left');

  function settle(value) {
    const at = current();
    A.mark(r, value, at);
    typed = '';
    Game.persist();
    if (value !== 'wrong') {
      shown = -1;
      if (r.done) return finish();
      draw();
      slide(1);
      return;
    }
    // Doğrusunu göster, sonra sıradaki harfe geç.
    const round = r;
    shown = at;
    holding = true;
    draw();
    Game.say(`Doğrusu ${r.words[at]}`);
    setTimeout(() => {
      if (!holding || r !== round || phase !== 'play') return;
      holding = false;
      shown = -1;
      last = performance.now();
      if (r.done) return finish();
      draw();
      slide(1);
    }, REVEAL);
  }

  function press(key) {
    if (phase !== 'play' || holding) return;
    const at = current();
    const word = r.words[at];
    if (key === 'pass') {
      if (shown < 0) return settle('pass');
      shown = -1; // geri dön
      typed = '';
      draw();
      return slide(1);
    }
    if (closed(at)) return key === 'enter' ? press('pass') : undefined;
    if (key === 'enter') {
      if (typed.length < word.length - 1 || !typed) {
        Game.animate($('abc-slots'), 'shake');
        return Game.toast(typed ? 'Harf eksik' : 'Bilmiyorsan pas geç');
      }
      return settle(A.isRight(typed, word) ? 'right' : 'wrong');
    }
    if (key === 'clear') typed = '';
    else if (key === 'back') typed = typed.slice(0, -1);
    else if (typed.length < word.length) typed += key;
    else return;
    slots(word, '');
    paintActions();
  }
  Game.abcPress = press;

  let saved = 0;
  setInterval(() => {
    if (phase !== 'play') {
      if (active() && phase !== 'paused' && r?.kind === 'daily' && r.day !== Game.today()) enter(); // gece yarısı
      return;
    }
    if (document.querySelector('dialog[open]')) return pause();
    const t = performance.now();
    if (!holding) r.left -= t - last;
    last = t;
    if (r.left <= 0 && !holding) { r.left = 0; return finish(); }
    if (t - saved > 3000) { saved = t; Game.persist(); }
    drawTime();
  }, 200);

  /* ---------- Olaylar ---------- */
  addEventListener('kelimece:mode', () => {
    document.documentElement.classList.toggle('abc', active());
    $('abc').hidden = !active();
    $('board').hidden = active();
    if (!active()) {
      pause();
      $('abc-start').hidden = true;
      return;
    }
    enter();
  });
  addEventListener('kelimece:stats', () => { if (active() && phase === 'menu') draw(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('pagehide', pause);

  $('pass').addEventListener('click', () => press('pass'));
  $('answer').addEventListener('click', () => press('enter'));
  $('abc-prev').addEventListener('click', (e) => { e.currentTarget.blur(); look(-1); });
  $('abc-next').addEventListener('click', (e) => { e.currentTarget.blur(); look(1); });
  let from = null;
  $('stage').addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  $('stage').addEventListener('touchend', (e) => {
    if (!from || !active()) return;
    const x = e.changedTouches[0].clientX - from.clientX;
    const y = e.changedTouches[0].clientY - from.clientY;
    if (Math.abs(x) > 45 && Math.abs(x) > 2 * Math.abs(y)) look(x > 0 ? -1 : 1);
    from = null;
  });
  addEventListener('keydown', (e) => {
    if (!active() || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') look(-1);
    else if (e.key === 'ArrowRight') look(1);
  });
  // Yanlışlıkla bitirmeye karşı iki dokunuş.
  $('abc-end').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (holding) return;
    if (phase === 'done') { shown = -1; return draw(); }
    if (sureTimer) {
      clearTimeout(sureTimer);
      sureTimer = 0;
      return finish();
    }
    $('abc-end').textContent = 'Emin misin?';
    sureTimer = setTimeout(() => { sureTimer = 0; $('abc-end').textContent = 'Bitir'; }, 2500);
  });
  $('abc-go').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (phase === 'paused') play();
    else begin(dailyDone() ? 'free' : 'daily');
  });
  $('abc-other').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (phase === 'paused') finish();
    else begin('free');
  });
  $('again').addEventListener('click', () => { if (active()) begin(dailyDone() ? 'free' : 'daily'); });
  $('share').addEventListener('click', () => { if (active()) Game.send(A.shareText(r, save.settings.contrast)); });

  if (save.mode === 'abc') Game.start('abc');
})();
