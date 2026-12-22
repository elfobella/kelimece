{
  const K = Kelimece;
  const WORDS = KELIMECE_WORDS;
  const VALID = new Set([...WORDS.answers, ...WORDS.guesses]);
  const ROWS = ['ertyuıopğü', 'asdfghjklşi', 'zcvbnmöç'];
  const LETTERS = new Set(ROWS.join(''));
  const PRAISE = ['İnanılmaz!', 'Muhteşem!', 'Harika!', 'Çok iyi!', 'Güzel!', 'Ucu ucuna!'];
  const MARK_NAME = { correct: 'doğru yerde', present: 'yanlış yerde', absent: 'kelimede yok' };
  const KEY = 'kelimece:tr';
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Durum ---------- */
  const save = {
    mode: 'daily',
    daily: null,
    free: null,
    recent: [],
    stats: { daily: K.emptyStats(), free: K.emptyStats() },
    settings: { hard: false, contrast: false },
    seenHelp: false,
  };
  try {
    Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {});
  } catch { /* depolama kapalıysa oyun yine çalışır, yalnızca hatırlamaz */ }
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* bkz. yukarısı */ }
  };

  let game;          // save.daily ya da save.free
  let typed = '';
  let busy = false;  // kutular dönerken giriş kapalı
  const today = () => K.dayIndex(new Date());
  const won = () => game.guesses.at(-1) === game.answer;
  const over = () => won() || game.guesses.length === K.TRIES;

  function newFree() {
    const pool = WORDS.answers.filter((w) => !save.recent.includes(w));
    const answer = pool[Math.floor(Math.random() * pool.length)];
    save.recent = [...save.recent, answer].slice(-300);
    save.free = { answer, guesses: [], hard: false };
  }

  function start(mode) {
    save.mode = mode;
    if (mode === 'daily' && save.daily?.day !== today()) {
      const day = today();
      save.daily = { day, answer: K.dailyAnswer(day, WORDS.answers), guesses: [], hard: false };
    }
    if (mode === 'free' && !save.free) newFree();
    game = save[mode];
    typed = '';
    persist();
    draw();
  }

  /* ---------- Çizim ---------- */
  const tile = (c = '', mark = '') => {
    const t = document.createElement('div');
    t.className = `tile ${mark || (c ? 'filled' : '')}`;
    t.textContent = K.upper(c);
    if (c) {
      t.setAttribute('role', 'img');
      t.setAttribute('aria-label', K.upper(c) + (mark ? `, ${MARK_NAME[mark]}` : ''));
    }
    return t;
  };
  const line = (word = '', marks = []) => {
    const l = document.createElement('div');
    l.className = 'line';
    for (let i = 0; i < K.LENGTH; i++) {
      const t = tile(word[i], marks[i]);
      t.style.setProperty('--i', i);
      l.append(t);
    }
    return l;
  };

  function draw() {
    const rows = game.guesses.map((g) => line(g, K.score(g, game.answer)));
    if (rows.length < K.TRIES) rows.push(line(typed));
    while (rows.length < K.TRIES) rows.push(line());
    $('board').replaceChildren(...rows);
    for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === save.mode);
    paintKeys();
    drawResult();
  }

  function paintKeys() {
    const rank = { absent: 0, present: 1, correct: 2 };
    const best = {};
    for (const g of game.guesses) {
      K.score(g, game.answer).forEach((m, i) => {
        if (!(g[i] in best) || rank[m] > rank[best[g[i]]]) best[g[i]] = m;
      });
    }
    for (const k of document.querySelectorAll('.key[data-key]')) {
      const c = k.dataset.key;
      if (c.length > 1) continue;
      k.className = `key ${best[c] || ''}`;
      k.setAttribute('aria-label', K.upper(c) + (best[c] ? `, ${MARK_NAME[best[c]]}` : ''));
    }
  }

  function drawResult() {
    $('result').hidden = !over();
    $('keyboard').hidden = over();
    $('keyboard').style.display = over() ? 'none' : '';
    if (!over()) return;
    const a = document.createElement('a');
    a.href = `https://sozluk.gov.tr/?ara=${encodeURIComponent(game.answer)}`;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'TDK’de anlamına bak';
    const b = document.createElement('b');
    b.textContent = K.upper(game.answer);
    $('result-text').replaceChildren(won() ? `${game.guesses.length}. denemede bildin: ` : 'Bu sefer olmadı. Cevap: ', b, ' · ', a);
    $('result-action').textContent = save.mode === 'free' ? 'Yeni kelime' : 'Sonucu paylaş';
  }

  let toastTimer;
  function toast(text, ms = 1800) {
    $('toast').textContent = text;
    $('toast').classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms);
  }

  /* ---------- Oynanış ---------- */
  function animate(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function press(key) {
    if (busy || over()) return;
    if (key === 'enter') return submit();
    if (key === 'back') typed = typed.slice(0, -1);
    else if (typed.length < K.LENGTH) typed += key;
    else return;
    const row = $('board').children[game.guesses.length];
    row.replaceWith(line(typed));
    if (key !== 'back') $('board').children[game.guesses.length].children[typed.length - 1].classList.add('pop');
  }

  function reject(message) {
    toast(message);
    animate($('board').children[game.guesses.length], 'shake');
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function submit() {
    if (typed.length < K.LENGTH) return reject('Harf eksik');
    if (!VALID.has(typed)) return reject('Bu kelime listemizde yok');
    if (game.guesses.includes(typed)) return reject('Bunu zaten denedin');
    if (save.settings.hard) {
      const error = K.hardModeError(typed, game.guesses, game.answer);
      if (error) return reject(error);
    }
    if (!game.guesses.length) game.hard = save.settings.hard;

    const guess = typed;
    const row = $('board').children[game.guesses.length];
    game.guesses.push(guess);
    typed = '';
    if (over()) {
      const day = save.mode === 'daily' ? game.day : null;
      save.stats[save.mode] = K.addResult(save.stats[save.mode], won(), game.guesses.length, day);
    }
    persist(); // animasyondan önce: sayfa kapansa da tahmin kaybolmaz

    busy = true;
    const marks = K.score(guess, game.answer);
    if (!calm.matches) {
      marks.forEach((m, i) => {
        const t = row.children[i];
        setTimeout(() => t.classList.add('flip'), i * 220);
        setTimeout(() => t.classList.add(m), i * 220 + 250);
      });
      await wait(4 * 220 + 520);
    }
    busy = false;
    draw();
    if (!over()) {
      toastForReader(guess, marks);
      return;
    }
    if (won()) {
      $('board').children[game.guesses.length - 1].classList.add('hop');
      toast(PRAISE[game.guesses.length - 1]);
    }
    if (save.mode === 'daily') {
      await wait(1700);
      if (save.mode === 'daily' && over() && !document.querySelector('dialog[open]')) openStats();
    }
  }

  // Ekran okuyucular için sonucu sesli bildirir; görünür mesaj çıkarmaz.
  function toastForReader(guess, marks) {
    if ($('toast').classList.contains('on')) return;
    $('toast').textContent = marks.map((m, i) => `${K.upper(guess[i])} ${MARK_NAME[m]}`).join(', ');
  }

  /* ---------- İstatistik ve paylaşma ---------- */
  function openStats() {
    const daily = save.mode === 'daily';
    const s = save.stats[save.mode];
    const top = Math.max(1, ...s.dist);
    $('stats-title').textContent = daily ? 'Günün kelimesi' : 'Sınırsız mod';
    $('stats-body').innerHTML = `
      <div class="figures">
        <div><b>${s.played}</b><span>Oyun</span></div>
        <div><b>${s.played ? Math.round((100 * s.wins) / s.played) : 0}</b><span>Kazanma %</span></div>
        <div><b>${K.currentStreak(s, daily ? today() : null)}</b><span>Seri</span></div>
        <div><b>${s.best}</b><span>En iyi seri</span></div>
      </div>
      ${s.dist.map((n, i) => `<div class="bar ${over() && won() && game.guesses.length === i + 1 ? 'last' : ''}">
        <i>${i + 1}</i><span><b style="width:${(100 * n) / top}%">${n}</b></span></div>`).join('')}`;
    $('stats-end').innerHTML = over()
      ? `<div class="end">${daily ? '<p>Yeni kelimeye<time id="countdown"></time></p>' : ''}
          <div>${daily ? '<button id="go-free" class="second">Sınırsız oyna</button>' : '<button id="go-new" class="second">Yeni kelime</button>'}
          <button id="share" class="primary">Sonucu paylaş</button></div></div>`
      : '';
    tick();
    $('stats').showModal();
  }

  async function share() {
    const text = K.shareText({
      title: save.mode === 'daily' ? `#${game.day + 1}` : 'Sınırsız',
      guesses: game.guesses,
      answer: game.answer,
      hard: game.hard,
      contrast: save.settings.contrast,
    });
    try {
      await navigator.clipboard.writeText(text);
      $('stats').close();
      toast('Sonuç kopyalandı');
    } catch {
      if (!$('stats').open) openStats();
      if (!$('share-out')) {
        const t = document.createElement('textarea');
        t.id = 'share-out';
        t.readOnly = true;
        t.setAttribute('aria-label', 'Paylaşım metni');
        $('stats-end').append(t);
      }
      $('share-out').value = text;
      $('share-out').select();
    }
  }

  function tick() {
    // Gece yarısı: bitmiş ya da başlanmamış günlük oyun yenilenir, süren oyun kesilmez.
    if (save.mode === 'daily' && game.day !== today() && !busy && (over() || (!game.guesses.length && !typed))) {
      $('stats').close();
      start('daily');
    }
    const el = $('countdown');
    if (!el) return;
    const now = new Date();
    const s = Math.max(0, Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
    el.textContent = [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
  }

  /* ---------- Olaylar ---------- */
  $('keyboard').append(...ROWS.map((r, i) => {
    const row = document.createElement('div');
    const keys = i === 2 ? ['enter', ...r, 'back'] : [...r];
    row.append(...keys.map((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      b.dataset.key = c;
      if (c === 'enter') { b.textContent = 'Gir'; b.className += ' wide'; }
      else if (c === 'back') {
        b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg>';
        b.setAttribute('aria-label', 'Sil');
        b.className += ' wide';
      } else b.textContent = K.upper(c);
      return b;
    }));
    return row;
  }));
  $('keyboard').addEventListener('mousedown', (e) => e.preventDefault()); // odak tuşta kalmasın
  $('keyboard').addEventListener('click', (e) => {
    const b = e.target.closest('.key');
    if (b) press(b.dataset.key);
  });

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Enter') {
      if (e.target.closest?.('button, a')) return; // odaktaki düğme kendi işini yapsın
      if (!e.repeat) press('enter');
    } else if (e.key === 'Backspace') press('back');
    else {
      const c = K.lower(e.key);
      if (LETTERS.has(c)) press(c);
    }
  });

  for (const b of document.querySelectorAll('[data-mode]')) {
    b.addEventListener('click', () => {
      b.blur();
      if (!busy && save.mode !== b.dataset.mode) start(b.dataset.mode);
    });
  }
  const nextFree = () => { newFree(); start('free'); };
  $('result-action').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (save.mode === 'free') nextFree();
    else share();
  });
  $('stats-end').addEventListener('click', (e) => {
    if (e.target.id === 'share') share();
    if (e.target.id === 'go-free') { $('stats').close(); start('free'); }
    if (e.target.id === 'go-new') { $('stats').close(); nextFree(); }
  });

  $('open-help').addEventListener('click', () => $('help').showModal());
  $('open-stats').addEventListener('click', () => { if (!busy) openStats(); });
  $('open-settings').addEventListener('click', () => $('settings').showModal());
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('click', (e) => { if (e.target === d && outside(d, e)) d.close(); });
    // Odak açan düğmeye döner; bırakılmazsa Enter pencereyi yeniden açar.
    d.addEventListener('close', () => document.activeElement?.blur());
  }
  const outside = (d, e) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const applyContrast = () => { document.documentElement.dataset.contrast = save.settings.contrast ? 'on' : 'off'; };
  $('set-hard').checked = save.settings.hard;
  $('set-contrast').checked = save.settings.contrast;
  $('set-hard').addEventListener('change', (e) => {
    if (e.target.checked && game.guesses.length && !over()) {
      e.target.checked = false;
      $('settings').close();
      toast('Zor mod yalnızca oyunun başında açılabilir', 2600);
      return;
    }
    save.settings.hard = e.target.checked;
    if (!e.target.checked && !over()) game.hard = false;
    persist();
  });
  $('set-contrast').addEventListener('change', (e) => {
    save.settings.contrast = e.target.checked;
    applyContrast();
    persist();
  });

  for (const ex of document.querySelectorAll('.example')) {
    const [i, mark] = ex.dataset.mark.split(':');
    const marks = [];
    marks[i] = mark;
    ex.append(line(ex.dataset.word, marks));
  }

  applyContrast();
  start(save.mode === 'free' ? 'free' : 'daily');
  setInterval(tick, 1000);
  if (!save.seenHelp) {
    save.seenHelp = true;
    persist();
    $('help').showModal();
  }
}
