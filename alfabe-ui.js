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
  const CHEER = 800;   // doğruda kısa kutlama; tuşa basınca hemen geçilir
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const ses = globalThis.KelimeceSes;
  const Tema = globalThis.KelimeceTema;

  let phase = 'menu'; // 'menu' | 'play' | 'paused' | 'done'
  let r = null;       // ekrandaki tur
  let typed = '';
  let holding = '';    // cevabın sonucu gösteriliyor: 'right' | 'wrong'
  let holdTimer = 0;
  let shown = -1;      // geri dönülüp bakılan harf; -1: sıradaki (tur bittiyse liste)
  let last = 0;
  let sureTimer = 0;
  const active = () => Game.mode() === 'abc';
  const current = () => (shown >= 0 ? shown : phase === 'play' ? r.at : -1);
  const closed = (i) => r.marks[i] === 'right' || r.marks[i] === 'wrong';
  const store = () => (save.abc ??= { daily: null, free: null, recent: [] });
  const endless = () => r?.kind === 'can'; // Üç Can
  // Satış açıkken üye olmayanlar günde bir antrenman yapar; günün turu hep açıktır.
  const limited = () => Tema.selling() && !save.plus && save.practice === Game.today();
  const game = () => ({ daily: 'abcd', free: 'abcf', can: 'plus' }[r.kind]);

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
    $('abc-time').classList.toggle('low', phase === 'play' && r.left <= (endless() ? 6e3 : 30e3));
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
    const total = endless() ? '' : `/${TOTAL}`;
    $('abc').dataset.phase = phase;
    bars.forEach((b, i) => { b.className = `${(r && phase !== 'menu' && r.marks[i]) || ''} ${playing && i === at ? 'now' : ''}`; });
    $('abc-bar').hidden = !word;
    $('abc-top').hidden = !word;
    $('abc-time').hidden = !playing;
    $('abc-score').textContent = r ? `${A.score(r)}${total}` : '';
    $('abc-score').setAttribute('aria-label', r ? `${A.score(r)} harf bildin${endless() ? `, ${r.lives} can` : ''}` : '');
    if (endless()) $('abc-score').append(...Array.from({ length: A.LIVES }, (_, i) => Object.assign(document.createElement('i'), { className: i < r.lives ? 'life' : 'life gone' })));
    drawCombo();
    if (!sureTimer) $('abc-end').textContent = playing ? 'Bitir' : 'Tüm harfler';

    $('abc-letter').hidden = !word;
    if (word) {
      const m = r.marks[at];
      $('abc-big').textContent = K.upper(word[0]);
      $('abc-big').className = m;
      $('abc-big').setAttribute('aria-label', `${K.upper(word[0])} harfi, ${MARK_NAME[m]}`);
      for (const [id, dir] of [['abc-prev', -1], ['abc-next', 1]]) $(id).classList.toggle('none', !!holding || endless() && playing || A.neighbor(r, at, dir) < 0);
    }
    $('abc-title').hidden = !!word;
    $('abc-title').textContent = { menu: 'A’dan Z’ye', paused: 'Duraklatıldı', done: `${r ? A.score(r) : 0}${total}` }[phase] || '';
    const best = save.stats.abc?.best;
    $('abc-clue').textContent = word ? A.CLUES.get(word)
      : list ? (endless() ? 'Son turun harfleri. Dokun, cevabını gör' : 'Harflere dokun, cevaplarını gör')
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
    $('abc-start-title').textContent = paused ? { daily: 'Günün turu yarım kaldı', free: 'Antrenman yarım kaldı', can: 'Üç Can yarım kaldı' }[r.kind] : done ? `Günün turu tamam: ${save.stats.abc.score}/${TOTAL}` : 'Alfabe Turu';
    $('abc-start-text').textContent = paused ? 'Kaldığın harften devam edersin.'
      : done && limited() ? 'Bugünkü ücretsiz antrenmanını da yaptın. Yeni tur gece yarısı gelir, Artı ile antrenman sınırsız.'
      : done ? `Yeni tur gece yarısı gelir. O zamana kadar ${Tema.selling() && !save.plus ? 'bir ücretsiz antrenman hakkın var' : 'antrenman yapabilirsin'}.`
        : 'Her harf için ipucunu okuyup o harfle başlayan kelimeyi yaz. Pas geçtiğin harf tur dönünce yine gelir, yanlış cevap harfi kapatır.';
    $('abc-go').textContent = paused ? 'Devam et' : done ? practiceLabel() : 'Günün turu';
    $('abc-other').textContent = paused ? 'Turu bitir' : limited() ? practiceLabel() : 'Antrenman';
    $('abc-other').hidden = !paused && done;
  }

  const practiceLabel = () => (limited() ? 'Sınırsız antrenman' : 'Antrenman yap');

  // Kombo rozeti büyük harfin köşesinde durur, 5 ve 10'da renk değiştirir.
  function drawCombo() {
    const n = phase === 'play' ? r.combo || 0 : 0;
    $('abc-combo').hidden = n < 2 || (shown >= 0 && !holding);
    $('abc-combo').textContent = `${n} kombo`;
    $('abc-combo').className = n >= 10 ? 'c3' : n >= 5 ? 'c2' : '';
  }

  // Doğru cevapta harfin çevresine saçılan parçalar.
  function burst(n) {
    if (calm.matches) return;
    const box = document.createElement('div');
    box.className = 'burst';
    const count = n >= 10 ? 22 : n >= 5 ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('i');
      const a = (2 * Math.PI * (i + Math.random() * 0.5)) / count;
      const d = 62 + Math.random() * (n >= 5 ? 70 : 34);
      p.className = `p${i % 3}`;
      box.append(p);
      p.animate([{ transform: 'translate(0, 0) scale(.4)', opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) rotate(${a * 200}deg) scale(1)`, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.1, .7, .3, 1)', fill: 'forwards' });
    }
    $('abc-letter').append(box);
    setTimeout(() => box.remove(), 700);
  }

  function drawEndless() {
    const n = A.score(r);
    const best = save.stats.can?.best || 0;
    $('result-text').textContent = r.record ? 'Yeni rekor!' : 'Canların bitti';
    $('result-word').textContent = `${n} harf`;
    $('result-note').textContent = `Rekorun ${best}. En uzun kombo ${r.top || 0}`;
    $('result-xp').hidden = true;
    $('share').hidden = !n;
    $('again').textContent = globalThis.KelimeceArti.again({ kind: 'can' });
  }

  function drawResult() {
    if (endless()) return drawEndless();
    const n = A.score(r);
    const combo = r.top > 1 ? ` En uzun kombo ${r.top}.` : '';
    const missed = r.marks.filter((m) => m === 'wrong').length;
    $('result-text').textContent = n === TOTAL ? 'Kusursuz tur!' : n >= 20 ? 'Muhteşem tur!' : n >= 12 ? 'Güzel tur!' : 'Tur bitti';
    $('result-word').textContent = `${n} harf`;
    if (r.kind === 'daily') $('result-note').innerHTML = `${missed} yanlış, ${TOTAL - n - missed} boş.${combo}<br>Yeni tura <time id="countdown"></time>`;
    else $('result-note').textContent = `${missed} yanlış, ${TOTAL - n - missed} boş.${combo}`;
    $('gain').textContent = r.gain ? `+${r.gain} XP` : '';
    $('result-xp').hidden = false;
    $('share').hidden = false;
    $('again').textContent = dailyDone() ? practiceLabel() : 'Günün turu';
    Game.tick();
  }

  /* ---------- Akış ---------- */
  // Bu moda girince: yarım tur varsa ona, günün turu bittiyse sonucuna, yoksa girişe.
  function enter() {
    const s = store();
    if (!A.valid(s.daily) || (s.daily.day !== Game.today() && phase !== 'play')) s.daily = null;
    if (!A.valid(s.free) || s.free.done) s.free = null;
    if (!A.valid(s.can) || !(s.can.lives > 0)) s.can = null;
    release();
    r = s.daily && !s.daily.done ? s.daily : s.free || s.can || s.daily;
    if (r) roll();
    phase = !r ? 'menu' : r.done ? 'done' : 'paused';
    draw();
  }

  // Gösterimi bitirir; bekleyen geçiş varsa iptal eder.
  function release() {
    clearTimeout(holdTimer);
    holding = '';
    $('abc-slots').classList.remove('cheer', 'shake'); // kalırsa her tuşta kutular yeniden zıplar
    shown = -1;
    typed = '';
  }
  // Üç Can: alfabe bitince yeni kelimelerle sürer.
  function roll() {
    if (!A.lapped(r)) return;
    const s = store();
    A.lap(r, A.freeWords(s.recent));
    s.recent = [...s.recent, ...r.words].slice(-TOTAL * 8);
  }

  function begin(kind) {
    const s = store();
    if (kind === 'free') {
      if (limited()) return dispatchEvent(new CustomEvent('kelimece:arti', { detail: 'abc' }));
      save.practice = Game.today();
    }
    const day = kind === 'daily' ? Game.today() : null;
    r = A.round(kind, kind === 'daily' ? A.dailyWords(day) : A.freeWords(s.recent), day);
    s[kind] = r;
    Game.olay('start', { game: game() });
    s.recent = [...s.recent, ...r.words].slice(-TOTAL * 8);
    play();
  }

  function play() {
    phase = 'play';
    release();
    last = performance.now();
    Game.persist();
    draw();
  }

  function pause() {
    if (phase !== 'play') return;
    phase = 'paused';
    release();
    roll();
    Game.persist();
    if (r.done) finish(); // son harfin doğrusu gösterilirken ayrıldı
    else draw();
  }

  function finish() {
    r.done = true;
    phase = 'done';
    release();
    const known = A.score(r);
    Game.olay('end', { game: game(), known });
    let award = null;
    if (endless()) {
      r.record = known > (save.stats.can?.best || 0);
      if (known) Game.record({ id: globalThis.KelimeceSync.resultId('can'), mode: 'can', known });
    }
    // Hiç cevap verilmeden bitirilen antrenman sayılmaz.
    else if (r.kind === 'daily' || r.marks.some((m) => m === 'right' || m === 'wrong')) {
      award = Game.record({ id: globalThis.KelimeceSync.resultId('abc', r.day), mode: 'abc', day: r.day, known, full: known === TOTAL });
      r.gain = award.xp;
    }
    Game.persist();
    dispatchEvent(new Event('kelimece:progress')); // hesaba eşitlensin
    if (!active()) return;
    draw();
    dispatchEvent(new Event('kelimece:stats'));
    if (endless() ? r.record && known >= 5 : known >= 15) { Game.petals(); ses('win'); } else ses('lose');
    if (award) dispatchEvent(new CustomEvent('kelimece:award', { detail: award }));
  }

  // Geçilen harflere bakma. Süre işler; pas geçilen harf oradan da cevaplanabilir.
  function look(dir) {
    if (holding || (endless() && phase === 'play') || (phase !== 'play' && phase !== 'done') || current() < 0) return;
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
    if (value === 'pass' && !endless()) {
      ses('pass');
      return advance();
    }
    // Sonucu göster, sonra sıradaki harfe geç.
    shown = at;
    holding = r.marks[at];
    draw();
    if (holding === 'right') {
      ses('right', r.combo);
      navigator.vibrate?.(18);
      Game.animate($('abc-big'), 'bump');
      Game.animate($('abc-slots'), 'cheer');
      if (r.combo > 1) Game.animate($('abc-combo'), 'pump');
      burst(r.combo);
      Game.say(`Doğru${r.combo > 1 ? `, ${r.combo} kombo` : ''}`);
    } else {
      ses('wrong');
      $('abc-slots').classList.remove('cheer');
      navigator.vibrate?.([30, 50, 30]);
      Game.animate($('abc-big'), 'shake');
      Game.say(`Doğrusu ${r.words[at]}`);
    }
    holdTimer = setTimeout(advance, holding === 'right' ? CHEER : REVEAL);
  }
  function advance() {
    release();
    if (phase !== 'play') return;
    last = performance.now();
    roll();
    if (r.done) return finish();
    draw();
    slide(1);
  }

  function press(key) {
    if (phase !== 'play') return;
    if (holding === 'right' && key !== 'enter' && key !== 'pass') advance(); // hızlı yazan beklemesin
    if (holding || phase !== 'play') return;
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
        ses('back');
        Game.animate($('abc-slots'), 'shake');
        return Game.toast(typed ? 'Harf eksik' : 'Bilmiyorsan pas geç');
      }
      return settle(A.isRight(typed, word) ? 'right' : 'wrong');
    }
    if (key === 'clear') typed = '';
    else if (key === 'back') typed = typed.slice(0, -1);
    else if (typed.length < word.length) typed += key;
    else return;
    ses(key.length === 1 ? 'key' : 'back');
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
    const before = Math.ceil(r.left / 1000);
    if (!holding) r.left -= t - last;
    last = t;
    if (r.left <= 0 && !holding) {
      r.left = 0;
      if (!endless()) return finish();
      shown = -1;
      return settle('wrong');
    }
    const now = Math.ceil(r.left / 1000);
    if (!holding && now !== before && now <= (endless() ? 5 : 10)) ses('tick');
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
  addEventListener('kelimece:home', pause);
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
    if (endless() && phase === 'play') return;
    if (Math.abs(x) > 45 && Math.abs(x) > 2 * Math.abs(y)) look(x > 0 ? -1 : 1);
    from = null;
  });
  addEventListener('keydown', (e) => {
    if (!active() || Game.atHome() || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') look(-1);
    else if (e.key === 'ArrowRight') look(1);
  });
  // Yanlışlıkla bitirmeye karşı iki dokunuş.
  $('abc-end').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (holding === 'right') {
      advance();
      if (phase === 'done') return;
    }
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
  $('again').addEventListener('click', () => {
    if (!active()) return;
    if (endless()) globalThis.KelimeceArti.next({ kind: 'can' });
    else begin(dailyDone() ? 'free' : 'daily');
  });
  // Artı penceresinden: yarım Üç Can varsa sürer.
  Game.startEndless = () => {
    if (Game.mode() !== 'abc') Game.start('abc');
    const { can } = store();
    if (A.valid(can) && can.lives > 0) { r = can; roll(); play(); } else begin('can');
  };
  $('share').addEventListener('click', () => { if (active()) Game.send(A.shareText(r, save.settings.contrast)); });

  if (save.mode === 'abc') Game.start('abc');
})();
