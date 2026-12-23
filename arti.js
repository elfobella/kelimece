// Kelimece Artı penceresi: temaları deneme, satın alma bağlantısı ve kod kullanma.
// Kodun geçerliliğini firestore.rules denetler; bu dosya yalnızca arayüzdür.
import { cloud, config } from './cloud.js';

const Game = globalThis.KelimeceGame;
const Tema = globalThis.KelimeceTema;
const { save } = Game;
const shop = globalThis.KELIMECE_ARTI ?? {};
const { demo } = Tema;
const $ = (id) => document.getElementById(id);
const say = (text, bad = false) => { $('arti-message').textContent = text; $('arti-message').className = bad ? 'bad' : ''; };
const user = () => globalThis.KelimeceAccount?.user() ?? null;
const clean = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

// ?arti=KOD bağlantısı pencereyi kod yazılı olarak açar.
const params = new URLSearchParams(location.search);
const invited = params.get('arti');
if (invited !== null) {
  params.delete('arti');
  history.replaceState(history.state, '', location.pathname + (params.size ? `?${params}` : '') + location.hash);
}

/* ---------- Oyunlar ---------- */
const tiles = (marks) => `<span class="mini">${[...marks].map((m) => `<i class="${m}"></i>`).join('')}</span>`;
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 6.500a4.500 4.500 0 0 1 9 2c0 3-2 6.500-9 11.500z"/></svg>';
const GAMES = [
  { kind: 6, name: '6 harf', text: 'Daha uzun, daha zor', art: tiles('c  p  '), best: () => record(save.stats.l6) },
  { kind: 7, name: '7 harf', text: 'Asıl ustalık burada', art: tiles('p c   c'), best: () => record(save.stats.l7) },
  { kind: 'can', name: 'Üç Can', text: 'Bitmeyen alfabe, harf başına 20 saniye', art: `<span class="hearts">${HEART.repeat(3)}</span>`, best: () => (save.stats.can ? `Rekorun ${save.stats.can.best}` : '') },
  { kind: 'past', name: 'Geçmiş günler', text: 'Kaçırdığın günün kelimesini oyna', art: '<svg class="cal" viewBox="0 0 24 24"><path d="M4 6h16v14H4zM4 10.500h16M8.500 3.500V8M15.500 3.500V8M9 15.500l2 2 4-4"/></svg>', best: () => { const n = Object.keys(save.stats.past ?? {}).length; return n ? `${n} gün oynadın` : ''; } },
];
const record = (s) => (s?.played ? `${s.played} oyun, %${Math.round((100 * s.wins) / s.played)} başarı` : '');
// Her oyunun ilki herkese açıktır; yarım kalan deneme de sürdürülebilir.
const half = (kind) => (kind === 'can' ? save.abc?.can?.lives > 0 : !!save.long?.[kind] && !Game.ended(save.long[kind]));
const free = (kind) => !save.tried?.[kind];
const mayPlay = (kind) => save.plus || free(kind) || half(kind);

const gameCards = GAMES.map((g) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = `<span class="art" aria-hidden="true">${g.art}</span><b>${g.name}</b><small>${g.text}</small><em></em>`;
  b.addEventListener('click', () => (g.kind === 'past' ? showPast() : launch(g.kind)));
  return b;
});
$('arti-games').append(...gameCards);
// Üyenin ana sayfasındaki kısayollar aynı sırada durur.
const shortcuts = [...$('home-games').children];
shortcuts.forEach((b, i) => b.addEventListener('click', () => {
  b.blur();
  if (GAMES[i].kind !== 'past') return launch(GAMES[i].kind);
  open();
  showPast();
}));

async function launch(kind, day) {
  while (Game.isBusy()) await new Promise((r) => setTimeout(r, 50));
  if (!mayPlay(kind)) {
    $('arti-foot').scrollIntoView({ block: 'nearest' });
    return Game.toast(Tema.selling() ? 'Denemeni kullandın. Artı ile sınırsız.' : 'Denemeni kullandın. Artı yakında açılıyor.', 2600);
  }
  try {
    if (kind === 'can') Game.startEndless();
    else await Game.startPlus(kind, day);
  } catch (e) {
    console.warn(e);
    return Game.toast('Kelimeler yüklenemedi. Bağlantını kontrol et.', 2600);
  }
  save.tried = { ...save.tried, [kind]: true };
  Game.persist();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
}

function showPast(on = true) {
  $('arti-home').hidden = on;
  $('arti-lead').hidden = on;
  $('arti-past').hidden = !on;
  $('arti-title').textContent = on ? 'Geçmiş günler' : 'Kelimece Artı';
  $('arti').scrollTop = 0;
  if (!on) return;
  const today = Game.today();
  const done = save.stats.past ?? {};
  $('past-note').textContent = `Kelimece 22 Aralık 2026’da başladı, listeye her gün yeni bir gün eklenir.${save.plus ? '' : ' Bir günü ücretsiz deneyebilirsin.'}`;
  $('past-days').replaceChildren(...Array.from({ length: Math.min(today, 366) }, (_, i) => {
    const day = today - 1 - i;
    const b = document.createElement('button');
    const tries = done[`d${day}`];
    b.type = 'button';
    b.className = tries === undefined ? '' : tries ? 'won' : 'lost';
    b.append(Object.assign(document.createElement('b'), { textContent: Game.dateOf(day) }), Object.assign(document.createElement('small'), { textContent: tries === undefined ? `#${day + 1}` : tries ? `${tries}. denemede` : 'Bilemedin' }));
    b.addEventListener('click', () => launch('past', day));
    return b;
  }));
}
$('past-back').addEventListener('click', () => showPast(false));

// Oyun sonundaki düğme: üyeye yeni oyun, denemesi bitene pencere.
globalThis.KelimeceArti = {
  open,
  again: ({ kind }) => (kind === 'past' ? 'Başka gün seç' : save.plus ? (kind === 'can' ? 'Yeniden oyna' : 'Yeni kelime') : 'Artı’ya bak'),
  next({ kind }) {
    if (!save.plus) return open();
    if (kind !== 'past') return launch(kind === 'can' ? 'can' : +kind.slice(1));
    open();
    showPast();
  },
};

/* ---------- Pencere ---------- */
// Üye temasını profilden seçer; üye olmayan bu pencerede dener.
const cards = [...document.querySelectorAll('.themes')].flatMap((box) => Tema.THEMES.map(([id, name]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.tema = id;
  b.innerHTML = '<span class="mini" aria-hidden="true"><i>A</i><i class="p">R</i><i class="c">T</i></span>';
  b.append(name);
  b.addEventListener('click', () => { Tema.pick(id); draw(); });
  box.append(b);
  return b;
}));

/* ---------- Planlar ---------- */
const PLANS = { year: 'Yıllık', month: 'Aylık' };
const tl = (n) => `${n.toLocaleString('tr')} TL`;
const discount = Math.floor(100 * (1 - shop.year.price / (12 * shop.month.price)));
let plan = 'year';
$('plan-year-price').textContent = tl(shop.year.price);
$('plan-year-text').textContent = `Ayda yaklaşık ${tl(Math.round(shop.year.price / 12))}`;
$('plan-year-tag').textContent = `%${discount} indirim`;
$('plan-month-price').textContent = tl(shop.month.price);
for (const input of document.querySelectorAll('[name=plan]')) input.addEventListener('change', () => { plan = input.value; draw(); });

const dateText = (ms) => new Date(ms).toLocaleDateString('tr', { day: 'numeric', month: 'long', year: 'numeric' });
const SOON = 14 * 864e5; // bitmeye bu kadar kala yenileme yeniden gösterilir

function draw() {
  const has = !!save.plus;
  const selling = Tema.selling();
  $('arti-tag').hidden = !has;
  $('arti-card-text').textContent = has ? 'Oyunların ve rekorların.' : 'Dört oyun daha, temalar ve sınırsız Alfabe.';
  $('arti-lead').textContent = has && save.adminPlus ? 'Yönetici olarak açtın. Ayarlar’dan kapatabilirsin.' : has ? `Üyeliğin ${dateText(save.plusUntil)} gününe kadar sürüyor.` : save.plusEnded ? 'Artı süren doldu. Rekorların duruyor.' : 'Dört oyunu da bir kez ücretsiz dene.';
  gameCards.forEach((b, i) => {
    const { kind, best } = GAMES[i];
    b.classList.toggle('locked', !mayPlay(kind));
    b.lastChild.textContent = half(kind) ? 'Devam et' : has ? best() || 'Oyna' : free(kind) ? 'Ücretsiz dene' : best() || 'Artı ile sınırsız';
  });
  for (const b of cards) b.setAttribute('aria-pressed', b.dataset.tema === Tema.current());
  shortcuts.forEach((b, i) => {
    const { kind } = GAMES[i];
    b.lastChild.textContent = half(kind) ? 'Devam et' : kind === 'past' ? 'Gün seç' : kind === 'can' && save.stats.can ? `Rekorun ${save.stats.can.best}` : 'Oyna';
  });
  $('admin-plus').hidden = !save.admin;
  $('set-plus').checked = has;
  $('my-themes').hidden = !has;
  $('arti-try').hidden = has;
  const offer = !has || save.plusUntil - Date.now() < SOON;
  for (const id of ['arti-offer', 'arti-foot']) $(id).hidden = !offer;
  $('arti-code-title').textContent = has ? 'Kodla süreyi uzat' : 'Kodum var';
  const ready = demo || !!shop[plan].link;
  $('arti-buy').disabled = !ready;
  $('arti-buy').textContent = !ready ? (selling ? 'Bu plan henüz satışta değil' : 'Satış yakında açılıyor') : !user() && !demo ? 'Giriş yap ve Artı’yı al' : `${PLANS[plan]} Artı’yı al, ${tl(shop[plan].price)}`;
}

function open() {
  say('');
  showPast(false);
  if ($('settings').open) $('settings').close();
  draw();
  if (!$('arti').open) $('arti').showModal();
  $('arti').scrollTop = 0;
  Game.olay('arti');
}
addEventListener('kelimece:arti', () => { open(); Game.toast('Bugünkü ücretsiz antrenmanını yaptın', 2600); });
$('arti-card').addEventListener('click', open);
$('arti').addEventListener('close', () => { Tema.stopTrying(); draw(); });

$('arti-buy').addEventListener('click', () => {
  if (demo) { // önizlemede üyeliğin nasıl göründüğü denenebilir
    Tema.own(true, Date.now() + shop[plan].days * 864e5);
    draw();
    $('arti').scrollTop = 0;
    return Game.toast('Önizleme: Artı açıldı', 2600);
  }
  if (!user() && !demo) return globalThis.KelimeceAccount?.open();
  Game.olay('satinal');
  window.open(shop[plan].link, '_blank', 'noopener');
  $('arti-redeem').open = true;
  say('Ödeme sayfası yeni sekmede açıldı. Kodun gelince yukarıya yaz.');
});

// Kod ile üyelik aynı anda yazılır: bir kod yalnızca bir hesapta, bir kez açılabilir.
// Süren üyeliğin süresi uzar. Cihazın saati yanlışsa sunucunun kabul edeceği öteki yol da denenir.
const untilOf = (p) => p.start.toMillis() + p.days * 864e5;
async function redeem(code) {
  save.adminPlus = null; // yönetici kod denerse gerçek üyelik görünsün
  const { fb, db } = cloud;
  const { uid } = user();
  const mine = fb.doc(db, 'plus', uid);
  const now = (await fb.getDoc(mine)).data();
  const write = async (days, extend) => {
    const batch = fb.writeBatch(db);
    batch.update(fb.doc(db, 'codes', code), { by: uid, at: fb.serverTimestamp() });
    batch.set(mine, extend ? { code, start: now.start, days: now.days + days } : { code, start: fb.serverTimestamp(), days });
    await batch.commit();
  };
  // Kodun süresi oyuncuya kapalıdır; geçerli iki süreden doğru olanı sunucu kabul eder.
  const active = !!now && untilOf(now) > Date.now();
  const ways = [365, 30].flatMap((days) => (now ? [[days, active], [days, !active]] : [[days, false]]));
  for (const [i, way] of ways.entries()) {
    try { return await write(...way); } catch (e) {
      if (e.code !== 'permission-denied' || i === ways.length - 1) throw e;
    }
  }
}

$('arti-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const code = clean($('arti-code').value);
  if (demo) return say('Önizlemede kod kullanılamaz.');
  if (code.length !== 12) return say('Kod 12 harf ve rakamdan oluşur. Eksik ya da fazla karakter var.', true);
  if (!user()) {
    say('Kodun hesabına işlenmesi için önce giriş yap, sonra yeniden dene.', true);
    return globalThis.KelimeceAccount?.open();
  }
  $('arti-use').disabled = true;
  say('Kontrol ediliyor…');
  try {
    await redeem(code);
    $('arti-code').value = '';
    await check();
    say('');
    Game.petals();
    globalThis.KelimeceSes('win');
    Game.toast(`Artı ${dateText(save.plusUntil)} gününe kadar senin`, 3200);
    $('arti-redeem').open = false;
    $('arti').scrollTop = 0;
  } catch (err) {
    const wrong = ['permission-denied', 'not-found', 'failed-precondition'].includes(err.code);
    const before = save.plusUntil;
    // Yanıt kaybolmuş ama kod işlenmiş olabilir.
    if ((await check().catch(() => false)) && save.plusUntil !== before) say('');
    else say(wrong ? 'Bu kod geçersiz ya da daha önce kullanılmış.' : 'Bağlantı kurulamadı. Kodun duruyor, yeniden dene.', true);
  } finally {
    $('arti-use').disabled = false;
    draw();
  }
});

// Hak hesaptadır: her girişte sunucudan doğrulanır, cihazdaki bilgi yalnızca çevrimdışı içindir.
async function check() {
  const u = user();
  if (!u) return false;
  const { fb, db } = cloud;
  const [plus, admin] = await Promise.all(['plus', 'admins'].map((c) => fb.getDoc(fb.doc(db, c, u.uid))));
  if (user()?.uid !== u.uid) return false;
  const p = plus.data();
  const has = !!p && untilOf(p) > Date.now();
  if (save.admin !== admin.exists()) {
    save.admin = admin.exists();
    if (!save.admin) save.adminPlus = null;
    Game.persist();
  }
  if (save.adminPlus !== null) {
    Tema.own(save.adminPlus, save.adminPlus ? FOREVER : null);
    draw();
    return save.adminPlus;
  }
  if (Tema.own(has, has ? untilOf(p) : null)) globalThis.KelimeceAccount.sync();
  draw();
  return has;
}
// Yönetici Artı'yı kendine açıp kapatır. Yalnızca bu cihazdaki görünümü değiştirir, sunucuya yazmaz.
const FOREVER = Date.UTC(2100, 0);
$('set-plus').addEventListener('change', (e) => {
  if (!save.admin) return;
  save.adminPlus = e.target.checked;
  Tema.own(save.adminPlus, save.adminPlus ? FOREVER : null);
  draw();
  Game.toast(save.adminPlus ? 'Artı açıldı' : 'Artı kapandı');
});
let checked = null;
if (config && !demo) {
  // Eşitlemeden sonra bakılır: başka hesabın kaydı o sırada temizlenir.
  addEventListener('kelimece:synced', () => {
    const uid = user()?.uid;
    if (!uid || uid === checked) return;
    checked = uid;
    check().catch(() => { checked = null; });
  });
  addEventListener('kelimece:account', () => { if (!user()) checked = null; draw(); });
}
addEventListener('kelimece:mode', draw);
addEventListener('kelimece:home', draw);
addEventListener('kelimece:arti-bitti', () => { draw(); globalThis.KelimeceAccount?.sync(); });

draw();
if (globalThis.KELIMECE_ARTI_ISTENDI) open();
if (invited !== null) {
  $('help').close();
  $('arti-code').value = invited;
  open();
  $('arti-redeem').open = true;
  $('arti-form').scrollIntoView({ block: 'center' });
}
