// Alfabe Turu ekranı: harf pisti, ipucu, süre. Kurallar alfabe.js'te.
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
  let shown = -1;      // bitince dokunulan harf
  let last = 0;
  let sureTimer = 0;
  const active = () => Game.mode() === 'abc';
  const store = () => (save.abc ??= { daily: null, free: null, recent: [] });

  /* ---------- Harf pisti ---------- */
  const cells = A.LETTERS.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = K.upper(c);
    b.addEventListener('click', () => { shown = i; draw(); });
    return b;
  });
  $('abc').prepend(...cells);

  // 28 harf dikdörtgenin kenarına dizilir; alana en büyük sığan ölçü seçilir.
  function fit() {
    const box = $('stage').getBoundingClientRect();
    if (!active() || !box.width) return;
    const size = (cols) => Math.min((Math.min(box.width, 620) - 12) / cols, box.height / (16 - cols), 58);
    const cols = [8, 9, 10, 11].reduce((a, b) => (size(b) > size(a) ? b : a));
    const rows = 16 - cols;
    const cell = Math.floor(size(cols));
    $('abc').style.cssText = `--cell:${cell}px;--cols:${cols};--rows:${rows}`;
    cells.forEach((b, i) => {
      const [x, y] = i < cols ? [i, 0]
        : i < cols + rows - 1 ? [cols - 1, i - cols + 1]
          : i < 2 * cols + rows - 2 ? [2 * cols + rows - 3 - i, rows - 1]
            : [0, TOTAL - i];
      b.style.gridArea = `${y + 1} / ${x + 1}`;
    });
    $('abc-center').style.gridArea = `2 / 2 / ${rows} / ${cols}`;
    $('abc').classList.toggle('tight', cell * (rows - 2) < 150);
    $('abc').classList.toggle('roomy', cell >= 46);
  }
  new ResizeObserver(fit).observe($('stage'));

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

  function paintAnswer() {
    const word = r?.words[r.at];
    $('answer').classList.toggle('ready', !!word && typed.length >= word.length - 1 && typed.length > 0);
  }

  function draw() {
    if (!active()) return;
    const playing = phase === 'play';
    const at = playing ? r.at : phase === 'done' ? shown : -1;
    cells.forEach((b, i) => {
      const m = phase === 'menu' ? '' : r.marks[i];
      b.className = [m || 'open', i === at ? 'now' : ''].join(' ');
      b.disabled = phase !== 'done';
      b.setAttribute('aria-label', `${b.textContent}, ${MARK_NAME[m]}`);
    });
    $('abc-top').hidden = !playing;
    $('abc-score').textContent = r ? `${A.score(r)}/${TOTAL}` : '';
    $('abc-score').setAttribute('aria-label', r ? `${A.score(r)} harf bildin` : '');
    if (!sureTimer) $('abc-end').textContent = 'Bitir';
    const word = at >= 0 ? r.words[at] : null;
    $('abc-title').textContent = word ? `${K.upper(word[0])} harfi` : { menu: 'A’dan Z’ye', paused: 'Duraklatıldı', done: `${r ? A.score(r) : 0}/${TOTAL}` }[phase];
    $('abc-title').classList.toggle('big', !word);
    const best = save.stats.abc?.best;
    $('abc-clue').textContent = word ? A.CLUES.get(word)
      : phase === 'done' ? 'Harflere dokun, cevaplarını gör'
        : phase === 'paused' ? `Kalan süre ${A.clock(r.left)}`
          : best ? `En iyi turun ${best}/${TOTAL}` : '28 harf, 5 dakika';
    $('abc-slots').hidden = !word;
    if (word) slots(word, playing && !holding ? '' : r.marks[at] === 'right' ? 'right' : 'wrong');
    drawTime();
    paintAnswer();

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
    fit();
    draw();
  }

  function begin(kind) {
    const s = store();
    const day = kind === 'daily' ? Game.today() : null;
    r = A.round(kind, kind === 'daily' ? A.dailyWords(day) : A.freeWords(s.recent), day);
    s[kind] = r;
    s.recent = [...s.recent, ...r.words].slice(-TOTAL * 8);
    play();
  }

  function play() {
    phase = 'play';
    typed = '';
    holding = false;
    last = performance.now();
    Game.persist();
    draw();
  }

  function pause() {
    if (phase !== 'play') return;
    phase = 'paused';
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

  function settle(value) {
    const at = r.at;
    A.mark(r, value);
    typed = '';
    Game.persist();
    if (value !== 'wrong') {
      if (r.done) return finish();
      draw();
      if (value === 'right') cells[at].classList.add('pop');
      return;
    }
    // Doğrusunu göster, sonra sıradaki harfe geç.
    const after = r.at;
    const round = r;
    r.at = at;
    holding = true;
    draw();
    Game.say(`Doğrusu ${r.words[at]}`);
    r.at = after;
    setTimeout(() => {
      if (!holding || r !== round || phase !== 'play') return;
      holding = false;
      last = performance.now();
      if (r.done) finish();
      else draw();
    }, REVEAL);
  }

  function press(key) {
    if (phase !== 'play' || holding) return;
    const word = r.words[r.at];
    if (key === 'pass') return settle('pass');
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
    paintAnswer();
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
  // Yanlışlıkla bitirmeye karşı iki dokunuş.
  $('abc-end').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (holding) return;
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
  $('share').addEventListener('click', () => { if (active()) Game.copy(A.shareText(r, save.settings.contrast)); });

  if (save.mode === 'abc') Game.start('abc');
})();
