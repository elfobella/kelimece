// Sıralama ve hediyeli kampanya arayüzü. Veriyi Firebase'den ya da örnek veriden alır.
import { cloud, config, load } from './cloud.js';
import { sample } from './sample.js';

const Game = globalThis.KelimeceGame;
const Sync = globalThis.KelimeceSync;
const K = globalThis.Kelimece;
const Crest = globalThis.KelimeceCrest;
const demo = globalThis.KELIMECE_DEMO === true || /[?&]ornek\b/.test(location.search);
const $ = (id) => document.getElementById(id);
const el = (tag, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.textContent = text;
  return e;
};
const TOP = 50;
const PLACES = 3;
const MARK = { c: 'correct', p: 'present', a: 'absent' };
const fail = (message) => { throw new Error(message); };

/* ---------- Firebase kaynağı ---------- */
const live = {
  user: () => cloud.auth?.currentUser ?? null,
  name: () => Game.save.name,
  field(period) {
    const today = Game.today();
    return period === 'day' ? `d.d${today}` : period === 'week' ? `w.w${Sync.weekOf(today)}` : 'all';
  },
  async board(period) {
    const { fb, db } = await load();
    const field = this.field(period);
    const value = (d) => field.split('.').reduce((o, k) => o?.[k], d.data()) ?? 0;
    const players = fb.collection(db, 'players');
    const uid = this.user()?.uid;
    const top = await fb.getDocs(fb.query(players, fb.where(field, '>', 0), fb.orderBy(field, 'desc'), fb.limit(TOP)));
    const rows = top.docs.map((d) => ({ name: d.data().name, lv: d.data().lv, plus: d.data().plus === true, points: value(d), me: d.id === uid }));
    let mine = null;
    if (uid && this.name() && !rows.some((r) => r.me)) {
      const own = await fb.getDoc(fb.doc(db, 'players', uid));
      const points = own.exists() ? value(own) : 0;
      const above = points && (await fb.getCount(fb.query(players, fb.where(field, '>', points)))).data().count;
      mine = { name: this.name(), lv: own.data()?.lv, plus: own.data()?.plus === true, points, rank: points ? above + 1 : null, me: true };
    }
    return { rows, mine };
  },
  // En yakın bitişli açık ya da yaklaşan kampanya; yoksa son üç gün içinde biten.
  async campaign() {
    const { fb, db } = await load();
    const recent = fb.Timestamp.fromMillis(Date.now() - 3 * 864e5);
    const found = await fb.getDocs(fb.query(fb.collection(db, 'campaigns'), fb.where('end', '>', recent), fb.orderBy('end'), fb.limit(5)));
    const list = found.docs.map((d) => ({ id: d.id, ...d.data(), start: d.data().start.toMillis(), end: d.data().end.toMillis() }));
    return list.find((c) => c.end > Date.now()) || list.at(-1) || null;
  },
  async winners(c) {
    const { fb, db } = await load();
    const found = await fb.getDocs(fb.query(fb.collection(db, 'campaigns', c.id, 'winners'), fb.orderBy('at'), fb.limit(PLACES)));
    return found.docs.map((d) => ({ ...d.data(), at: d.data().at.toMillis(), me: d.id === this.user()?.uid }));
  },
  refs(c) {
    const { fb, db } = cloud;
    const { uid, email } = this.user();
    return { attempt: fb.doc(db, 'campaigns', c.id, 'attempts', email), win: fb.doc(db, 'campaigns', c.id, 'winners', uid) };
  },
  async marks(c, word) {
    const { fb, db } = cloud;
    const d = await fb.getDoc(fb.doc(db, 'campaigns', c.id, 'marks', word));
    return [...d.data().m].map((m) => MARK[m]);
  },
  async attempt(c) {
    const { fb } = cloud;
    const d = await fb.getDoc(this.refs(c).attempt);
    if (!d.exists()) return { guesses: [], marks: [] };
    if (d.data().uid !== this.user().uid) fail('Bu e-postayla kampanyaya daha önce katılmışsın.');
    const { guesses } = d.data();
    return { guesses, marks: await Promise.all(guesses.map((g) => this.marks(c, g))) };
  },
  async guess(c, word) {
    const { fb } = cloud;
    const ref = this.refs(c).attempt;
    try {
      const old = await fb.getDoc(ref);
      const at = fb.serverTimestamp();
      // Yanıtı kaybolmuş önceki gönderim: tahmin zaten yazılmışsa yeniden yazma.
      if (!old.exists()) await fb.setDoc(ref, { guesses: [word], uid: this.user().uid, name: this.name(), at });
      else if (old.data().guesses.at(-1) !== word) await fb.updateDoc(ref, { guesses: [...old.data().guesses, word], at });
      return await this.marks(c, word);
    } catch (e) {
      if (e.code !== 'permission-denied') fail('Bağlantı kurulamadı, yeniden dene');
      fail(Date.now() < c.start + 5000 ? 'Henüz başlamadı' : Date.now() >= c.end - 5000 ? 'Kampanya sona erdi' : 'Bu tahmin kabul edilmedi. Sayfayı yenileyip dene');
    }
  },
  async claim(c) {
    const { fb, db } = cloud;
    const { attempt, win } = this.refs(c);
    const a = (await fb.getDoc(attempt)).data();
    if (!(await fb.getDoc(win)).exists()) await fb.setDoc(win, { name: a.name, tries: a.guesses.length, at: a.at });
    const before = fb.query(fb.collection(db, 'campaigns', c.id, 'winners'), fb.where('at', '<', a.at));
    return (await fb.getCount(before)).data().count + 1;
  },
  async answer(c) {
    const { fb, db } = await load();
    return (await fb.getDoc(fb.doc(db, 'campaigns', c.id, 'private', 'answer'))).data()?.word;
  },
};

const source = demo ? sample : config ? live : null;

if (source) {
  document.documentElement.classList.add('league');

  /* ---------- Sıralama ---------- */
  let period = 'day';
  let asked = 0;
  const TITLES = { day: 'bugün', week: 'bu hafta', all: 'henüz' };

  const rankOf = (rows, r) => rows.findIndex((x) => x.points === r.points) + 1; // eşit puan, eşit sıra
  // Seviyesi bilinmeyen eski satırlar ilk armayla görünür.
  function crestEl(r) {
    const e = el('span', 'face');
    e.innerHTML = Crest.crest(Number.isInteger(r.lv) && r.lv > 0 ? r.lv : 1);
    return e;
  }
  // Artı üyelerinin adının yanında küçük lale.
  function whoEl(r, name) {
    const e = el('span', 'who', name);
    if (r.plus) e.insertAdjacentHTML('beforeend', '<svg class="tulip" viewBox="0 0 32 32" role="img" aria-label="Kelimece Artı"><path d="M16 3c5 5 6.5 10 5 18H11C9.5 13 11 8 16 3Z"/><path d="M5 7c6 1 10 6 11 15C9 22 4 17 5 7ZM27 7c-6 1-10 6-11 15 7 0 12-5 11-15Z"/><path class="stalk" d="M16 21v9"/></svg>');
    return e;
  }
  function rowEl(rank, r) {
    const li = el('li', r.me ? 'me' : '');
    li.append(el('span', 'rank', rank ?? '–'), crestEl(r), whoEl(r, r.me ? `${r.name} (sen)` : r.name), el('b', '', `${r.points} puan`));
    return li;
  }

  async function drawBoard() {
    const turn = ++asked;
    for (const b of $('periods').children) b.setAttribute('aria-pressed', b.dataset.period === period);
    $('podium').replaceChildren();
    $('ranks').replaceChildren();
    $('my-rank').replaceChildren();
    $('board-note').textContent = 'Yükleniyor…';
    try {
      const { rows, mine } = await source.board(period);
      if (turn !== asked) return; // bu sırada başka sekme seçildi
      $('board-note').textContent = rows.length ? '' : `Sıralamada ${TITLES[period]} kimse yok. İlk sen ol!`;
      $('podium').append(...[1, 0, 2].filter((i) => rows[i]).map((i) => {
        const r = rows[i];
        const place = rankOf(rows, r);
        const d = el('div', `step s${i + 1} r${place}${r.me ? ' me' : ''}`);
        const block = el('span', 'block', place);
        d.append(crestEl(r), whoEl(r, r.me ? 'Sen' : r.name), el('b', '', `${r.points} puan`), block);
        d.setAttribute('role', 'listitem');
        d.setAttribute('aria-label', `${place}. ${r.name}, ${r.points} puan`);
        return d;
      }));
      $('ranks').append(...rows.slice(3).map((r) => rowEl(rankOf(rows, r), r)));
      if (mine) $('my-rank').append(rowEl(mine.rank, mine));
    } catch (e) {
      console.warn(e);
      if (turn === asked) $('board-note').textContent = 'Sıralama yüklenemedi. Bağlantını kontrol edip yeniden dene.';
    }
  }

  function drawJoin() {
    const user = source.user();
    const name = source.name();
    $('join').hidden = demo || (!!user && !!name);
    $('rename').hidden = demo || !user || !name;
    $('join').textContent = user ? 'Ad seç ve sıralamaya katıl' : 'Giriş yap ve sıralamaya katıl';
  }

  function openLeague() {
    drawJoin();
    if (!$('league').open) { $('league').showModal(); Game.olay('league'); }
    drawBoard();
  }
  $('open-league').hidden = false;
  $('league-sample').hidden = !demo;
  $('open-league').addEventListener('click', openLeague);
  $('periods').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { period = b.dataset.period; drawBoard(); }
  });

  /* ---------- Görünen ad ---------- */
  let afterName = null;
  const login = () => globalThis.KelimeceAccount?.open();
  function askName(then) {
    afterName = then;
    $('nick').value = source.name() || (source.user()?.displayName || '').split(' ')[0].slice(0, 20);
    $('nick-message').textContent = '';
    $('leave').hidden = !source.name();
    $('name').showModal();
  }
  async function saveName(value) {
    const buttons = $('name').querySelectorAll('button');
    buttons.forEach((b) => { b.disabled = true; });
    try {
      await globalThis.KelimeceAccount.setName(value);
      $('name').close();
      (afterName || (() => {}))();
    } catch (e) {
      console.warn(e);
      $('nick-message').textContent = 'Kaydedilemedi. Bağlantını kontrol edip yeniden dene.';
    } finally {
      buttons.forEach((b) => { b.disabled = false; });
    }
  }
  $('name-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const value = $('nick').value.normalize('NFC').trim().replace(/\s+/g, ' ');
    if (!/^[\p{L}\p{N} ._-]{2,20}$/u.test(value)) {
      $('nick-message').textContent = '2 ile 20 karakter arasında olsun; harf, rakam, boşluk, nokta ve çizgi kullanabilirsin.';
      return;
    }
    saveName(value);
  });
  $('leave').addEventListener('click', () => { afterName = openLeague; saveName(''); });
  $('rename').addEventListener('click', () => { $('league').close(); askName(openLeague); });
  $('join').addEventListener('click', () => {
    $('league').close();
    if (source.user()) askName(openLeague);
    else login();
  });

  /* ---------- Kampanya ---------- */
  let gift = null;      // kampanya
  let winners = [];
  let playing = false;

  const phase = () => (Date.now() < gift.start ? 'soon' : Date.now() >= gift.end ? 'ended' : winners.length >= PLACES ? 'full' : 'open');
  const pad = (n) => String(Math.floor(n)).padStart(2, '0');
  const parts = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
  };
  const short = (ms) => {
    const t = parts(ms);
    return t.d ? `${t.d} gün ${t.h} saat` : `${pad(t.h)}:${pad(t.m)}:${pad(t.s)}`;
  };

  let lastPhase = '';
  function drawStrip() {
    if (!gift) return;
    const p = phase();
    const left = PLACES - winners.length;
    $('strip-title').textContent = p === 'open' || p === 'soon' ? gift.title : 'Kazananlar belli oldu';
    $('strip-text').textContent = {
      soon: `Başlamasına ${short(gift.start - Date.now())}`,
      open: `${left === PLACES ? 'İlk 3 bilene' : `Son ${left} hediye`} · ${short(gift.end - Date.now())}`,
      full: 'Üç hediye de sahibini buldu',
      ended: winners.length ? 'Kampanya sona erdi' : 'Bu kez bilen çıkmadı',
    }[p];
    $('strip-go').textContent = p === 'open' ? (playing ? 'Detay' : 'Katıl') : p === 'soon' ? 'İncele' : 'Gör';
    if (p !== lastPhase) {
      const first = !lastPhase;
      lastPhase = p;
      if (!first && $('gift').open) drawGift();
      if (!first && p === 'open') Game.petals();
    }
    if ($('gift').open) drawClock();
  }

  function drawClock() {
    const p = phase();
    $('clock').hidden = p === 'full' || p === 'ended';
    if ($('clock').hidden) return;
    const t = parts((p === 'soon' ? gift.start : gift.end) - Date.now());
    $('clock-label').textContent = p === 'soon' ? 'Başlamasına' : 'Bitmesine';
    for (const k of ['d', 'h', 'm', 's']) $(`c-${k}`).textContent = pad(t[k]);
  }

  async function drawGift() {
    const p = phase();
    $('gift-title').textContent = gift.title;
    $('gift-lead').textContent = {
      soon: 'Süre başlayınca gizli kelimeyi bilen ilk üç kişi hediyeyi kazanır.',
      open: 'Gizli kelimeyi bilen ilk üç kişi hediyeyi kazanır. Altı hakkın var.',
      full: 'Üç hediye de sahibini buldu. Katılan herkese teşekkürler!',
      ended: 'Kampanya sona erdi. Katılan herkese teşekkürler!',
    }[p];
    $('prizes').replaceChildren(...gift.prizes.map((prize, i) => {
      const w = winners[i];
      const li = el('li', w ? (w.me ? 'taken me' : 'taken') : '');
      const text = el('div');
      text.append(el('b', '', prize), el('small', '', w ? `${w.me ? `${w.name} (sen)` : w.name}, ${w.tries}. denemede bildi` : p === 'soon' || p === 'open' ? 'Sahibini bekliyor' : 'Sahibi çıkmadı'));
      li.append(el('span', `medal m${i + 1}`, i + 1), text);
      return li;
    }));
    $('gift-answer').textContent = '';
    $('gift-play').hidden = p !== 'open';
    $('gift-terms').hidden = p === 'full' || p === 'ended';
    $('gift-play').textContent = !source.user() ? 'Giriş yap ve katıl' : playing ? 'Oyuna dön' : 'Hemen oyna';
    drawClock();
    if (p === 'ended') {
      const word = await source.answer(gift).catch(() => null);
      if (word) $('gift-answer').textContent = `Kelime: ${K.upper(word)}`;
    }
  }

  async function refreshWinners() {
    if (!gift || Date.now() < gift.start) return;
    winners = await source.winners(gift).catch(() => winners);
    drawStrip();
    if ($('gift').open) drawGift();
  }

  function openGift() {
    $('gift-message').textContent = '';
    drawGift();
    if (!$('gift').open) $('gift').showModal();
    refreshWinners();
  }

  const verifyNeeded = () => source.user()?.emailVerified === false;
  $('gift-play').addEventListener('click', async () => {
    const user = source.user();
    $('gift-message').textContent = '';
    $('verify').hidden = true;
    if (!user) { $('gift').close(); return login(); }
    if (verifyNeeded()) {
      await user.reload().catch(() => {});
      if (verifyNeeded()) {
        $('gift-message').textContent = 'Hediye için e-postanı doğrulaman gerekiyor. Sana gelen bağlantıya dokun, sonra yeniden dene.';
        $('verify').hidden = false;
        return;
      }
      await user.getIdToken(true).catch(() => {}); // doğrulama yeni kimlikte görünür
    }
    if (/\+/.test(user.email || '')) { $('gift-message').textContent = 'Kampanyaya “+” içeren e-posta adresleriyle katılınamıyor.'; return; }
    if (!source.name()) { $('gift').close(); return askName(openGift); }
    if (Game.isBusy()) return;
    $('gift-play').disabled = true;
    try {
      await play();
      $('gift').close();
    } catch (e) {
      $('gift-message').textContent = e.code ? 'Bağlantı kurulamadı, yeniden dene.' : e.message;
    } finally {
      $('gift-play').disabled = false;
    }
  });
  $('verify').addEventListener('click', async () => {
    const sent = await cloud.fb.sendEmailVerification(source.user()).then(() => true, () => false);
    $('gift-message').textContent = sent ? 'Bağlantı gönderildi. Gereksiz klasörüne de bak.' : 'Şu an gönderilemedi. Biraz sonra yeniden dene.';
  });

  async function play() {
    const c = gift;
    const past = await source.attempt(c);
    let place = null;
    const right = (marks) => !!marks && marks.every((m) => m === 'correct');
    const settle = async () => {
      place = await source.claim(c);
      await refreshWinners();
    };
    if (right(past.marks.at(-1))) await settle();
    Game.start('gift', {
      gift: true,
      ...past,
      async send(word) {
        if (Date.now() >= c.end) fail('Kampanya sona erdi');
        const marks = await source.guess(c, word);
        if (right(marks)) await settle().catch((e) => console.warn(e)); // tahmin anı kayıtlı; yeniden girince tamamlanır
        return marks;
      },
      result: (won) => (!won
        ? { title: 'Hakların bitti', word: 'Bu kez olmadı', note: 'Kelime, kampanya bitince burada açıklanacak' }
        : !place ? { title: 'Doğru bildin!', word: 'Kaydediliyor', note: 'Sıran görünmüyorsa kazananlara bak' }
          : place <= PLACES ? { title: `${place}. sırada bildin!`, word: 'Kazandın!', note: c.prizes[place - 1] }
            : { title: `${place}. sırada bildin`, word: 'Çok yaklaştın', note: 'İlk üç senden önce davrandı' }),
      after: openGift,
    });
  }
  addEventListener('kelimece:mode', (e) => { playing = e.detail === 'gift'; drawStrip(); });

  $('strip-go').addEventListener('click', openGift);
  $('gift-sample').hidden = !demo;
  $('strip-sample').hidden = !demo;
  $('strip').classList.toggle('sample', demo);

  // Şeritte sürekli, hafif bir konfeti.
  $('confetti').append(...Array.from({ length: 26 }, (_, i) => {
    const p = el('i', `p${i % 4}`);
    p.style.cssText = `left:${(i * 37 + 5) % 100}%;top:${(i * 53) % 90}%;--r:${(i * 67) % 360}deg;animation-duration:${3 + (i % 5) * 0.7}s;animation-delay:-${(i * 0.61) % 5}s`;
    return p;
  }));

  // Son görülen kampanya hatırlanır: şerit sayfayla birlikte gelir, sonradan açılıp
  // düğmeleri parmağın altından kaydırmaz.
  const LAST = 'kelimece:kampanya';
  function recall() {
    try {
      const last = JSON.parse(localStorage.getItem(LAST));
      if (last?.gift?.end > Date.now()) ({ gift, winners } = last);
    } catch { /* kayıt yoksa ya da bozuksa sunucu beklenir */ }
  }
  function remember() {
    if (demo) return;
    try {
      if (gift) localStorage.setItem(LAST, JSON.stringify({ gift, winners: winners.map((w) => ({ ...w, me: false })) }));
      else localStorage.removeItem(LAST);
    } catch { /* depolama kapalı */ }
  }
  function showStrip() {
    $('strip').hidden = !gift;
    Game.layout();
    drawStrip();
  }

  async function findGift() {
    const found = await source.campaign();
    const now = found && Date.now() >= found.start ? await source.winners(found) : [];
    gift = found;
    winners = now;
    remember();
    showStrip();
    if (!gift) return $('gift').close();
    // Tam ekran konfeti her kampanyada bir kez ve yalnızca boş tahtada: harfleri kapatmasın.
    const seen = `kelimece:konfeti:${gift.id}`;
    if (phase() === 'open' && !sessionStorage.getItem(seen) && !document.querySelector('dialog[open], .tile.correct, .tile.present, .tile.absent')) {
      sessionStorage.setItem(seen, '1');
      Game.petals();
    }
    setInterval(drawStrip, 1000);
    // Kazanan durumu, sayfa görünürken ve kampanya açıkken tazelenir.
    setInterval(() => { if (!document.hidden && phase() === 'open') refreshWinners(); }, 90e3);
  }
  if (!demo) recall();
  if (gift) showStrip();
  findGift().catch((e) => console.warn('Kampanya yüklenemedi:', e.code || e.message));

  addEventListener('kelimece:account', () => {
    if ($('gift').open && gift) drawGift();
    if (!source.user() && playing && !demo) Game.start('daily'); // çıkış yapıldı
  });
  addEventListener('kelimece:synced', () => { if ($('league').open) { drawJoin(); drawBoard(); } });

  // Hesap silinirken biten kampanyadaki kayıtlar da silinir; süren kampanyadakiler bitince silinebilir.
  globalThis.KelimeceLeague = {
    rename: () => askName(null), // profilden
    async forget() {
      if (demo || !gift) return;
      const { attempt, win } = live.refs(gift);
      await cloud.fb.deleteDoc(win).catch(() => {});
      await cloud.fb.deleteDoc(attempt).catch(() => {});
    },
  };
}
