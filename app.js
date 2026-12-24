{
  const K = Kelimece;
  const WORDS = KELIMECE_WORDS;
  const VALID = new Set([...WORDS.answers, ...WORDS.guesses]);
  const ROWS = ['qwertyuıopğü', 'asdfghjklşi', 'zxcvbnmöç'];
  const answerOf = (day) => K.dailyAnswer(day, WORDS.answers);
  const dateOf = (day) => new Date(2026, 11, 22 + day).toLocaleDateString('tr', { day: 'numeric', month: 'long' });
  const FOREIGN = new Set('qwx'); // Q klavyede yerleri var ama hiçbir kelimede geçmezler
  const LETTERS = new Set(ROWS.join(''));
  const PRAISE = ['İnanılmaz!', 'Muhteşem!', 'Harika!', 'Çok iyi!', 'Güzel!', 'Ucu ucuna!'];
  const MARK_NAME = { correct: 'doğru yerde', present: 'yanlış yerde', absent: 'kelimede yok' };
  const KEY = 'kelimece:tr';
  const LINK = 'https://elfobella.github.io/kelimece/?k=p';
  const Progress = KelimeceProgress;
  const $ = (id) => document.getElementById(id);
  // Animasyonlar kapalı mı? Ayarlar’da seçilmemişse cihazın ayarı geçerlidir.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const calm = { get matches() { const { motion } = document.documentElement.dataset; return motion ? motion === 'off' : reduced.matches; } };

  /* ---------- Durum ---------- */
  const save = {
    mode: 'daily',
    daily: null,
    free: null,
    recent: [],
    stats: { daily: K.emptyStats(), free: K.emptyStats() },
    settings: { hard: false, contrast: false },
    seenHelp: false,
    name: '',      // sıralamada görünen ad
    plus: false,   // Kelimece Artı (tema.js); hak sunucudan doğrulanır
    plusUntil: null, // üyeliğin bittiği an
    admin: false,  // yönetici hesabı; Artı'yı kendine açıp kapatabilir (arti.js)
    adminPlus: null, // yöneticinin seçimi: true | false, null: gerçek üyelik
    uid: null,     // giriş yapıldıysa bu kaydın sahibi
    guestId: KelimeceSync.resultId('guest'), // misafir kaydı hesaba yalnızca bir kez eklensin diye
    pending: [],   // hesaba henüz işlenmemiş sonuçlar
  };
  try {
    Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {});
  } catch { /* depolama kapalıysa oyun yine çalışır, yalnızca hatırlamaz */ }
  const persist = () => {
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* bkz. yukarısı */ }
  };

  let mode;          // 'daily' | 'free' | 'abc' (alfabe-ui.js) | 'gift' (kampanya) | 'plus' (Artı oyunları)
  let game;          // save.daily, save.free, kampanya ya da Artı oyunu
  let typed = '';
  let busy = false;  // kutular dönerken yeni tahmin gönderilemez ama harf yazılabilir
  const today = () => K.dayIndex(new Date());
  const ses = globalThis.KelimeceSes;
  const size = () => game?.length ?? K.LENGTH; // Artı'da 6 ve 7 harfli kelimeler de var
  const LISTS = { 5: VALID };
  const COUNT = { 5: 'Beş', 6: 'Altı', 7: 'Yedi' };
  // Kampanyada cevap bilinmez: renkler sunucudan gelir.
  const marksOf = (i) => game.marks?.[i] ?? K.score(game.guesses[i], game.answer);
  const won = () => !!game.guesses.length && marksOf(game.guesses.length - 1).every((m) => m === 'correct');
  const over = () => won() || game.guesses.length === K.TRIES;

  // Oynanış olayları; anonim sayımı olcum-gonder.js yapar.
  const olay = (type, more) => dispatchEvent(new CustomEvent('kelimece:olay', { detail: { type, ...more } }));

  function newFree() {
    const pool = WORDS.answers.filter((w) => !save.recent.includes(w));
    const answer = pool[Math.floor(Math.random() * pool.length)];
    save.recent = [...save.recent, answer].slice(-300);
    save.free = { answer, guesses: [], hard: false };
  }

  // Uzun kelime listesi ilk kez gerekince indirilir.
  async function loadLong(n) {
    if (LISTS[n]) return;
    const src = { 6: 'words/alti.js', 7: 'words/yedi.js' }[n];
    if (!globalThis.KELIMECE_LONG?.[n]) {
      await new Promise((done, fail) => {
        const s = Object.assign(document.createElement('script'), { src, onload: done, onerror: () => { s.remove(); fail(new Error(src)); } });
        document.head.append(s);
      });
    }
    const { answers, guesses } = globalThis.KELIMECE_LONG[n];
    LISTS[n] = new Set([...answers, ...guesses]);
  }

  // Artı oyunu açar: kind 6 | 7 | 'past'. Yarım kalan uzun kelime kaldığı yerden sürer.
  async function startPlus(kind, day) {
    const long = (save.long ??= { recent: [] });
    if (kind !== 'past') {
      await loadLong(kind);
      if (!long[kind] || ended(long[kind])) {
        const { answers } = globalThis.KELIMECE_LONG[kind];
        const pool = answers.filter((w) => !long.recent.includes(w));
        const answer = pool[Math.floor(Math.random() * pool.length)];
        long.recent = [...long.recent, answer].slice(-500);
        long[kind] = { kind: `l${kind}`, length: kind, answer, guesses: [], hard: false };
      }
    } else if (long.past?.day !== day || ended(long.past)) {
      long.past = { kind: 'past', day, answer: answerOf(day), guesses: [], hard: false };
    }
    start('plus', long[kind]);
  }
  const ended = (g) => g.guesses.length === K.TRIES || g.guesses.at(-1) === g.answer;

  // Ana sayfa ile oyun ekranı. Telefonun geri tuşu oyundan ana sayfaya döner.
  const atHome = () => !document.documentElement.classList.contains('playing');
  function view(playing) {
    document.documentElement.classList.toggle('playing', playing);
    if (!playing) dispatchEvent(new Event('kelimece:home'));
    drawHome();
  }
  function goHome() {
    if (history.state?.oyun) history.back(); // popstate ana sayfayı açar
    else view(false);
  }
  addEventListener('popstate', (e) => {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    const next = e.state?.oyun;
    if (next === mode || ['daily', 'free', 'abc'].includes(next)) mode === next ? view(true) : start(next);
    else view(false);
  });

  // quiet: ekran değişmeden arka planda hazırlanır.
  function start(next, given, quiet) {
    mode = next;
    if (mode !== 'gift' && mode !== 'plus') save.mode = mode;
    if (mode === 'daily' && save.daily?.day !== today()) {
      const day = today();
      save.daily = { day, answer: K.dailyAnswer(day, WORDS.answers), guesses: [], hard: false };
    }
    if (mode === 'free' && !save.free) newFree();
    game = mode === 'gift' || mode === 'plus' ? given : mode === 'abc' ? { answer: '', guesses: [] } : save[mode];
    typed = '';
    persist();
    draw();
    if (!quiet) {
      try { history[history.state?.oyun ? 'replaceState' : 'pushState']({ oyun: mode }, ''); } catch { /* gömülü sayfada geçmiş kapalı olabilir */ }
      view(true);
    }
    dispatchEvent(new CustomEvent('kelimece:mode', { detail: mode }));
    if (!quiet && (mode === 'daily' || mode === 'free')) firstHelp();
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
  const line = (word = '', marks = [], n = size()) => {
    const l = document.createElement('div');
    l.className = 'line';
    for (let i = 0; i < n; i++) {
      const t = tile(word[i], marks[i]);
      t.style.setProperty('--i', i);
      l.append(t);
    }
    return l;
  };

  // Yazılan satır; sıradaki boş kutu belirgindir.
  const activeLine = () => {
    const l = line(typed);
    l.children[typed.length]?.classList.add('next');
    return l;
  };

  function draw() {
    const rows = game.guesses.map((g, i) => line(g, marksOf(i)));
    if (rows.length < K.TRIES) rows.push(over() ? line() : activeLine());
    while (rows.length < K.TRIES) rows.push(line());
    $('board').style.setProperty('--n', size());
    $('board').replaceChildren(...rows);
    $('mode-name').textContent = { daily: 'Günün kelimesi', free: 'Sınırsız', abc: 'Alfabe', gift: 'Hediyeli kelime' }[mode] ?? PLUS_NAME[game.kind];
    $('go-home').setAttribute('aria-label', `${$('mode-name').textContent}, ana sayfaya dön`);
    paintKeys();
    paintSubmit();
    drawResult();
    dispatchEvent(new Event('kelimece:stats'));
  }

  const PLUS_NAME = { l6: '6 harf', l7: '7 harf', can: 'Üç Can', past: 'Geçmiş gün' };

  function drawHome() {
    const d = save.daily?.day === today() ? save.daily : null;
    const tries = d?.guesses.length ?? 0;
    const known = tries > 0 && d.guesses.at(-1) === d.answer;
    const done = known || tries === K.TRIES;
    const last = tries ? d.guesses.at(-1) : '';
    const marks = tries ? K.score(last, d.answer) : [];
    $('home-tiles').replaceChildren(...line(last, marks, K.LENGTH).children);
    $('home-daily').innerHTML = done ? `${known ? `${tries}. denemede bildin.` : 'Bugün olmadı.'} Yeni kelimeye <time id="home-countdown"></time>` : tries ? `${tries} tahmin yaptın, ${K.TRIES - tries} hakkın var.` : 'Bugün herkes aynı kelimeyi arıyor.';
    $('home-go').textContent = done ? 'Sonucuna bak' : tries ? 'Devam et' : 'Oyna';
    $('home-free').textContent = save.free?.guesses.length && !ended(save.free) ? 'Yarım oyunun var' : 'Bitince yenisi gelir';
    const abc = save.abc?.daily?.day === today() ? save.abc.daily : null;
    $('home-abc').textContent = !abc ? 'Her harfe bir kelime' : abc.done ? `Bugün ${abc.marks.filter((m) => m === 'right').length} harf bildin` : 'Turun yarım kaldı';
    $('home-plus').textContent = save.plus && save.adminPlus ? 'Yönetici olarak açtın' : save.plus && save.plusUntil ? `${new Date(save.plusUntil).toLocaleDateString('tr', { day: 'numeric', month: 'long', year: 'numeric' })} gününe kadar üyesin` : '6 ve 7 harf, Üç Can, geçmiş günler';
    tick();
  }
  addEventListener('kelimece:stats', () => { if (atHome()) drawHome(); });

  function paintKeys() {
    const rank = { absent: 0, present: 1, correct: 2 };
    const best = {};
    game.guesses.forEach((g, n) => {
      marksOf(n).forEach((m, i) => {
        if (!(g[i] in best) || rank[m] > rank[best[g[i]]]) best[g[i]] = m;
      });
    });
    for (const k of document.querySelectorAll('.key[data-key]')) {
      const c = k.dataset.key;
      if (c.length > 1) continue;
      k.classList.remove('correct', 'present', 'absent');
      const mark = FOREIGN.has(c) ? 'absent' : best[c];
      if (mark) k.classList.add(mark);
      k.setAttribute('aria-label', K.upper(c) + (mark ? `, ${MARK_NAME[mark]}` : ''));
    }
  }

  // Gönder düğmesi ne beklediğini kendisi söyler.
  function paintSubmit() {
    const left = size() - typed.length;
    const known = LISTS[size()].has(typed);
    $('submit').textContent = left ? (typed ? `${left} harf daha` : `${COUNT[size()]} harf yaz`) : known ? 'Tahmin et' : 'Listemizde yok';
    $('submit').classList.toggle('ready', !left && known);
  }

  function drawResult() {
    const done = over();
    $('result').hidden = !done;
    $('keyboard').classList.toggle('off', done);
    $('keyboard').inert = done;
    if (!done) return;
    $('share').hidden = mode === 'gift' && !won();
    $('result-xp').hidden = mode === 'gift' || mode === 'plus';
    $('gain').textContent = game.gain ? `+${game.gain} XP` : '';
    if (mode === 'gift') {
      const { title, word, note } = game.result(won());
      $('result-text').textContent = title;
      $('result-word').textContent = word;
      $('result-note').textContent = note;
      $('again').textContent = 'Kazananlara bak';
      return;
    }
    const daily = mode === 'daily';
    const word = document.createElement('a');
    word.href = `https://sozluk.gov.tr/?ara=${encodeURIComponent(game.answer)}`;
    word.target = '_blank';
    word.rel = 'noopener';
    word.textContent = K.upper(game.answer);
    word.setAttribute('aria-label', `${K.upper(game.answer)}, TDK’de anlamına bak`);
    $('result-text').textContent = won() ? `${PRAISE[game.guesses.length - 1]} ${game.guesses.length}. denemede bildin` : 'Bu sefer olmadı, cevap şuydu';
    $('result-word').replaceChildren(word);
    if (daily) $('result-note').innerHTML = 'Yeni kelimeye <time id="countdown"></time>';
    else $('result-note').textContent = game.kind === 'past' ? `${dateOf(game.day)} gününün kelimesi` : 'Anlamı için kelimeye dokun';
    $('again').textContent = daily ? 'Sınırsız oyna' : mode === 'free' ? 'Yeni kelime' : globalThis.KelimeceArti?.again(game) ?? 'Yeni kelime';
    tick();
  }

  let toastTimer;
  function toast(text, ms = 1800) {
    ([...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body).append($('toast')); // pencerenin arkasında kalmasın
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
    if (mode === 'abc' && !FOREIGN.has(key)) return globalThis.KelimeceGame.abcPress(key);
    if (over() || game.sending) return;
    if (key === 'enter') return busy ? undefined : submit();
    if (FOREIGN.has(key)) return toast(`Kelimelerde ${K.upper(key)} harfi yok`);
    if (key === 'clear') typed = '';
    else if (key === 'back') typed = typed.slice(0, -1);
    else if (typed.length < size()) typed += key;
    else return;
    ses(key.length === 1 ? 'key' : 'back');
    const row = $('board').children[game.guesses.length];
    row.replaceWith(activeLine());
    if (key.length === 1) $('board').children[game.guesses.length].children[typed.length - 1].classList.add('pop');
    paintSubmit();
  }

  function reject(message) {
    ses('wrong');
    toast(message);
    animate($('board').children[game.guesses.length], 'shake');
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  async function submit() {
    if (typed.length < size()) return reject('Harf eksik');
    if (!LISTS[size()].has(typed)) return reject('Bu kelime listemizde yok');
    if (game.guesses.includes(typed)) return reject('Bunu zaten denedin');
    if (game.gift) return submitGift();
    if (save.settings.hard) {
      const error = K.hardModeError(typed, game.guesses, game.answer);
      if (error) return reject(error);
    }
    if (!game.guesses.length) game.hard = save.settings.hard;

    const guess = typed;
    const row = $('board').children[game.guesses.length];
    let award = null;
    game.guesses.push(guess);
    typed = '';
    paintSubmit();
    if (over()) {
      const day = game.day ?? null;
      const kind = mode === 'plus' ? game.kind : mode;
      const tags = mode === 'plus' ? [] : Progress.tagsOf({ mode, guesses: game.guesses, marks: game.guesses.map((g, i) => marksOf(i)), hard: game.hard, hour: new Date().getHours() });
      const result = { id: KelimeceSync.resultId(kind, day), mode: kind, won: won(), tries: game.guesses.length, day, tags };
      award = record(result);
      game.gain = award.xp; // sayfa yenilenince de görünsün
    }
    if (game.guesses.length === 1) olay('start', { game: mode });
    if (over()) olay('end', { game: mode, won: won(), tries: game.guesses.length, hard: game.hard });
    persist(); // animasyondan önce: sayfa kapansa da tahmin kaybolmaz
    dispatchEvent(new Event('kelimece:progress'));

    await reveal(row, guess, K.score(guess, game.answer));
    if (award) dispatchEvent(new CustomEvent('kelimece:award', { detail: award }));
  }

  // Biten oyunu istatistiklere işler, kazanılanları döndürür.
  function record(result) {
    const before = Progress.summary(save.stats);
    save.stats = KelimeceSync.applyResult(save.stats, result);
    if (save.uid) save.pending.push(result);
    return Progress.gained(before, Progress.summary(save.stats));
  }

  // Kampanya tahmini sunucuya yazılır, renkler oradan gelir.
  async function submitGift() {
    const guess = typed;
    const row = $('board').children[game.guesses.length];
    busy = game.sending = true;
    $('submit').textContent = 'Kontrol ediliyor…';
    try {
      const marks = await game.send(guess);
      game.guesses.push(guess);
      game.marks.push(marks);
      typed = '';
      game.sending = false;
      if (game.guesses.length === 1) olay('start', { game: 'gift' });
      if (over()) olay('end', { game: 'gift', won: won() });
      await reveal(row, guess, marks);
    } catch (e) {
      busy = game.sending = false;
      paintSubmit();
      reject(e.message);
    }
  }

  async function reveal(row, guess, marks) {
    busy = true;
    paintSubmit();
    if (!calm.matches) {
      marks.forEach((m, i) => {
        const t = row.children[i];
        setTimeout(() => t.classList.add('flip'), i * 160);
        setTimeout(() => { t.classList.add(m); ses(m); }, i * 160 + 200);
      });
      await wait((marks.length - 1) * 160 + 420);
    }
    busy = false;
    draw();
    if (!over()) {
      toastForReader(guess, marks);
      return;
    }
    if (won()) {
      $('board').children[game.guesses.length - 1].classList.add('hop');
      petals();
      ses('win');
    } else ses('lose');
  }

  // Kazanınca lale yaprakları dökülür.
  function petals() {
    if (calm.matches) return;
    const box = document.createElement('div');
    box.id = 'petals';
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 28; i++) {
      const p = document.createElement('i');
      const r = Math.random;
      p.style.cssText = `left:${r() * 100}%;--x:${r() * 120 - 60}px;--r:${r() * 720 - 360}deg;animation-delay:${r() * 0.7}s;animation-duration:${1.8 + r() * 1.4}s`;
      p.className = `p${i % 3}`;
      box.append(p);
    }
    document.body.append(box);
    setTimeout(() => box.remove(), 4200);
  }

  // Ekran okuyucular için sonucu sesli bildirir; görünür mesaj çıkarmaz.
  function toastForReader(guess, marks) {
    if ($('toast').classList.contains('on')) return;
    $('toast').textContent = marks.map((m, i) => `${K.upper(guess[i])} ${MARK_NAME[m]}`).join(', ');
  }

  /* ---------- İstatistik ve paylaşma ---------- */
  // Profil penceresindeki istatistik sekmesi (pencereyi profile.js açar).
  function statsHtml(shown) {
    if (shown === 'abc') {
      const a = save.stats.abc || KelimeceSync.emptyAbc();
      const known = a.daily + a.free;
      return `<div class="figures">
        <div><b>${a.played}</b><span>Tur</span></div>
        <div><b>${a.best}</b><span>En iyi tur</span></div>
        <div><b>${a.played ? Math.round(known / a.played) : 0}</b><span>Ortalama</span></div>
        <div><b>${known}</b><span>Bilinen harf</span></div>
      </div>`;
    }
    const s = save.stats[shown];
    const top = Math.max(1, ...s.dist);
    return `
      <div class="figures">
        <div><b>${s.played}</b><span>Oyun</span></div>
        <div><b>${s.played ? Math.round((100 * s.wins) / s.played) : 0}</b><span>Kazanma %</span></div>
        <div><b>${K.currentStreak(s, shown === 'daily' ? today() : null)}</b><span>Seri</span></div>
        <div><b>${s.best}</b><span>En iyi seri</span></div>
      </div>
      ${s.dist.map((n, i) => `<div class="bar ${mode === shown && over() && won() && game.guesses.length === i + 1 ? 'last' : ''}">
        <i>${i + 1}</i><span><b style="width:${(100 * n) / top}%">${n}</b></span></div>`).join('')}`;
  }

  const share = () => send(K.shareText({
      title: mode === 'daily' ? `#${game.day + 1}` : mode === 'gift' ? 'Hediyeli kelime' : mode === 'free' ? 'Sınırsız' : game.kind === 'past' ? `#${game.day + 1}` : `${size()} harf`,
      guesses: game.guesses,
      answer: mode === 'gift' ? game.guesses.at(-1) : game.answer,
      hard: game.hard,
      contrast: save.settings.contrast,
    }));

  // Telefonda paylaşma menüsünü açar, bilgisayarda kopyalar. ?k=p paylaşımdan gelenleri saydırır.
  async function send(result) {
    const text = `${result}\n\n${LINK}`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text });
        return olay('share');
      } catch (e) {
        if (e.name === 'AbortError') return; // vazgeçti
      }
    }
    olay('share');
    await copy(text);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Sonuç kopyalandı');
    } catch {
      $('copy-text').value = text;
      $('copy').showModal();
      $('copy-text').select();
    }
  }

  function tick() {
    // Gece yarısı: bitmiş ya da başlanmamış günlük oyun yenilenir, süren oyun kesilmez.
    if (mode === 'daily' && game.day !== today() && !busy && (over() || (!game.guesses.length && !typed))) {
      start('daily');
    }
    const el = $(atHome() ? 'home-countdown' : 'countdown');
    if (!el) return;
    const now = new Date();
    const s = Math.max(0, Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now) / 1000));
    el.textContent = [s / 3600, (s / 60) % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
  }

  /* ---------- Olaylar ---------- */
  $('submit').before(...ROWS.map((r, i) => {
    const row = document.createElement('div');
    row.className = 'keys';
    row.append(...(i === 2 ? [...r, 'back'] : [...r]).map((c) => {
      const b = document.createElement('button');
      const face = document.createElement('span');
      b.type = 'button';
      b.className = 'key';
      b.dataset.key = c;
      if (c === 'back') {
        face.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg>';
        b.setAttribute('aria-label', 'Sil');
        b.classList.add('wide');
      } else face.textContent = b.dataset.label = K.upper(c);
      b.append(face);
      return b;
    }));
    return row;
  }));

  // Harfler parmak değer değmez yazılır: iki başparmakla hızlı yazarken harf düşmez.
  // Tahmin et ise parmak kalkınca çalışır, yanlışlıkla gönderilmez.
  let handled = null;
  let holdTimer;
  const release = () => {
    clearTimeout(holdTimer);
    for (const k of document.querySelectorAll('.key.down')) k.classList.remove('down');
  };
  $('keyboard').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.key');
    if (!b || e.button) return;
    release();
    handled = b;
    b.classList.add('down');
    if (e.pointerType === 'touch') navigator.vibrate?.(8);
    press(b.dataset.key);
    if (b.dataset.key === 'back') holdTimer = setTimeout(() => press('clear'), 450);
  });
  addEventListener('pointerup', release);
  addEventListener('pointercancel', () => { release(); handled = null; });
  $('keyboard').addEventListener('click', (e) => {
    const b = e.target.closest('.key');
    if (b && b !== handled) press(b.dataset.key); // klavye ya da ekran okuyucuyla basıldı
    handled = null;
  });
  $('keyboard').addEventListener('mousedown', (e) => e.preventDefault()); // odak tuşta kalmasın
  $('keyboard').addEventListener('contextmenu', (e) => e.preventDefault());
  $('submit').addEventListener('click', () => press('enter'));

  addEventListener('keydown', (e) => {
    if (atHome() || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Enter') {
      if (e.target.closest?.('button, a')) return; // odaktaki düğme kendi işini yapsın
      if (!e.repeat) press('enter');
    } else if (e.key === 'Backspace') press('back');
    else if (e.key === ' ' && mode === 'abc' && !e.repeat && !e.target.closest?.('button, a')) press('pass');
    else {
      const c = K.lower(e.key);
      if (LETTERS.has(c)) press(c);
    }
  });

  for (const b of document.querySelectorAll('[data-mode]')) {
    b.addEventListener('click', async () => {
      b.blur();
      while (busy) await wait(50); // önceki oyunun kutuları dönüyorsa dokunuş kaybolmasın
      start(b.dataset.mode);
    });
  }
  $('go-home').addEventListener('click', (e) => { e.currentTarget.blur(); goHome(); });
  // Artı penceresi ayrı dosyada; o inmeden dokunulursa istek beklesin.
  $('open-plus').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (globalThis.KelimeceArti) KelimeceArti.open();
    else globalThis.KELIMECE_ARTI_ISTENDI = true;
  });
  const nextFree = () => { newFree(); start('free'); };
  $('share').addEventListener('click', () => { if (mode !== 'abc') share(); });
  $('again').addEventListener('click', (e) => {
    e.currentTarget.blur();
    if (mode === 'abc') return;
    if (mode === 'gift') game.after();
    else if (mode === 'plus') globalThis.KelimeceArti.next(game);
    else if (mode === 'free') nextFree();
    else start('free');
  });

  $('open-help').addEventListener('click', () => { $('settings').close(); $('help').showModal(); });
  $('open-how').addEventListener('click', () => $('help').showModal());
  function firstHelp() {
    if (save.seenHelp) return;
    save.seenHelp = true;
    persist();
    $('help').showModal();
  }
  $('open-settings').addEventListener('click', () => $('settings').showModal());
  for (const d of document.querySelectorAll('dialog')) {
    d.addEventListener('click', (e) => { if (e.target === d && outside(d, e)) d.close(); });
    // Odak açan düğmeye döner; bırakılmazsa Enter pencereyi yeniden açar.
    d.addEventListener('close', () => {
      document.activeElement?.blur();
      if (d.contains($('toast'))) document.body.append($('toast'));
    });
  }
  const outside = (d, e) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const applyContrast = () => { document.documentElement.dataset.contrast = save.settings.contrast ? 'on' : 'off'; };
  $('set-hard').checked = save.settings.hard;
  $('set-contrast').checked = save.settings.contrast;
  $('set-sound').checked = ses.on = save.settings.sound !== false;
  $('set-sound').addEventListener('change', (e) => {
    ses.on = save.settings.sound = e.target.checked;
    ses('right', 3); // açılınca örnek
    persist();
  });
  $('set-motion').checked = !calm.matches;
  $('set-motion').addEventListener('change', (e) => {
    save.settings.motion = e.target.checked;
    document.documentElement.dataset.motion = e.target.checked ? 'on' : 'off';
    persist();
  });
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

  // Az yer varsa (kısa ekran ya da kampanya şeridi) başlık tek satıra iner.
  function layout() {
    const strip = $('strip').hidden ? 0 : 56;
    document.documentElement.classList.toggle('compact', innerHeight - strip < 620);
  }
  addEventListener('resize', layout);

  /* ---------- Diğer dosyaların kullandıkları ---------- */
  globalThis.KelimeceGame = {
    calm,
    KEY, save, today, answerOf, toast, petals, start, layout, persist, statsHtml, record, send, olay, animate, tick,
    say: (text) => { if (!$('toast').classList.contains('on')) $('toast').textContent = text; }, // yalnızca ekran okuyucuya
    startPlus, dateOf, ended, atHome,
    abcPress: () => {}, // alfabe-ui.js doldurur
    mode: () => mode,
    isBusy: () => busy,
    // Eşitlemeden dönen kaydı alır. sent: gönderilen kopya; o sırada eklenen sonuçlar korunur.
    async adopt(uid, cloud, sent) {
      while (busy) await wait(100);
      const done = new Set(sent.pending.map((r) => r.id));
      save.pending = save.pending.filter((r) => !done.has(r.id));
      save.uid = uid;
      save.stats = save.pending.reduce(KelimeceSync.applyResult, cloud.stats);
      const best = KelimeceSync.pickDaily(cloud.daily, save.daily, today(), answerOf);
      const changed = best && best.day === today() && best.guesses.join() !== (save.daily?.guesses.join() ?? '');
      if (changed) save.daily = { ...best, answer: answerOf(best.day) };
      save.name = cloud.name || '';
      if (changed && mode === 'daily') start('daily', null, true);
      else persist();
      dispatchEvent(new Event('kelimece:stats'));
    },
    // Cihazdaki kaydı yeni bir misafir için temizler; ayarlar kalır.
    reset() {
      Object.assign(save, {
        uid: null, name: '', plus: false, plusUntil: null, plusEnded: false, admin: false, adminPlus: null, guestId: KelimeceSync.resultId('guest'), pending: [], daily: null, free: null, abc: null, long: null, recent: [],
        stats: { daily: K.emptyStats(), free: K.emptyStats() },
      });
      start(save.mode, null, true);
    },
  };

  applyContrast();
  layout();
  // Ana sayfayla açılır; kısayol ya da sayfa yenilemesi doğrudan oyuna girer.
  const GAMES = ['daily', 'free', 'abc'];
  const linked = new URLSearchParams(location.search).get('oyun');
  const asked = history.state?.oyun ?? linked;
  if (!GAMES.includes(asked)) {
    if (history.state?.oyun) history.replaceState(null, '');
    start('daily', null, true);
    view(false);
  } else if (asked === 'abc') save.mode = 'abc'; // alfabeyi kendi dosyası başlatır
  else start(asked);
  setInterval(tick, 1000);
}
