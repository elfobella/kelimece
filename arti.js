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
  history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : '') + location.hash);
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

async function launch(kind, day) {
  if (Game.isBusy()) return;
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
  again: ({ kind }) => (kind === 'past' ? 'Başka gün seç' : save.plus ? (kind === 'can' ? 'Yeniden oyna' : 'Yeni kelime') : 'Artı’ya bak'),
  next({ kind }) {
    if (!save.plus) return open();
    if (kind !== 'past') return launch(kind === 'can' ? 'can' : +kind.slice(1));
    open();
    showPast();
  },
};

/* ---------- Pencere ---------- */
const cards = Tema.THEMES.map(([id, name]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.tema = id;
  b.innerHTML = '<span class="mini" aria-hidden="true"><i>A</i><i class="p">R</i><i class="c">T</i></span>';
  b.append(name);
  b.addEventListener('click', () => { Tema.pick(id); draw(); });
  return b;
});
$('themes').append(...cards);

function draw() {
  const has = !!save.plus;
  const selling = Tema.selling();
  $('arti-tag').hidden = !has;
  $('arti-card-text').textContent = has ? 'Oyunların, temaların ve rekorların.' : '6 ve 7 harf, Üç Can, geçmiş günler, temalar.';
  $('arti-lead').textContent = has ? 'Artı üyesisin, teşekkürler. Bir oyun seç.' : 'Dört yeni oyun. Her birini bir kez ücretsiz dene.';
  gameCards.forEach((b, i) => {
    const { kind, best } = GAMES[i];
    b.classList.toggle('locked', !mayPlay(kind));
    b.lastChild.textContent = half(kind) ? 'Devam et' : has ? best() || 'Oyna' : free(kind) ? 'Ücretsiz dene' : best() || 'Artı ile sınırsız';
  });
  for (const b of cards) b.setAttribute('aria-pressed', b.dataset.tema === Tema.current());
  $('themes-hint').hidden = has;
  $('arti-offer').hidden = has;
  $('arti-foot').hidden = has;
  $('arti-buy').disabled = !selling;
  $('arti-buy').textContent = !selling ? 'Satış yakında açılıyor' : !user() && !demo ? 'Giriş yap ve Artı’yı al' : `Artı’yı al${shop.price ? `, ${shop.price}` : ''}`;
  $('arti-buy-note').textContent = selling ? 'Tek seferlik ödeme, abonelik yok. Ödeme ayrı bir sayfada yapılır, kart bilgin Kelimece’ye gelmez. Ödeme sonrası gelen kodu yukarıya yaz. 18 yaşından küçüksen önce ailene sor.' : '';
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
$('open-plus').addEventListener('click', (e) => { e.currentTarget.blur(); if (!Game.isBusy()) open(); });
addEventListener('kelimece:arti', () => { open(); Game.toast('Bugünkü ücretsiz antrenmanını yaptın', 2600); });
$('arti-card').addEventListener('click', open);
$('arti').addEventListener('close', () => { Tema.stopTrying(); draw(); });

$('arti-buy').addEventListener('click', () => {
  if (demo) { // önizlemede üyeliğin nasıl göründüğü denenebilir
    Tema.own(true);
    draw();
    $('arti').scrollTop = 0;
    return Game.toast('Önizleme: Artı açıldı', 2600);
  }
  if (!user() && !demo) return globalThis.KelimeceAccount?.open();
  Game.olay('satinal');
  window.open(shop.link, '_blank', 'noopener');
});

// Kod ile hak aynı anda yazılır: bir kod yalnızca bir hesapta açılabilir.
async function redeem(code) {
  const { fb, db } = cloud;
  const { uid } = user();
  const batch = fb.writeBatch(db);
  batch.update(fb.doc(db, 'codes', code), { by: uid, at: fb.serverTimestamp() });
  batch.set(fb.doc(db, 'plus', uid), { code, at: fb.serverTimestamp() });
  await batch.commit();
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
    Tema.own(true);
    say('');
    Game.petals();
    Game.toast('Kelimece Artı açıldı', 2600);
    globalThis.KelimeceAccount.sync(); // rozet sıralamaya işlensin
  } catch (err) {
    const wrong = ['permission-denied', 'not-found', 'failed-precondition'].includes(err.code);
    // Yanıt kaybolmuş ama kod işlenmiş olabilir.
    if (await check().catch(() => false)) say('');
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
  const has = (await cloud.fb.getDoc(cloud.fb.doc(cloud.db, 'plus', u.uid))).exists();
  if (user()?.uid !== u.uid) return false;
  if (Tema.own(has)) globalThis.KelimeceAccount.sync();
  draw();
  return has;
}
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

draw();
if (invited !== null) {
  $('help').close();
  $('arti-code').value = invited;
  open();
}
