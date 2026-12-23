// Kelimece Artı penceresi: temaları deneme, satın alma bağlantısı ve kod kullanma.
// Kodun geçerliliğini firestore.rules denetler; bu dosya yalnızca arayüzdür.
import { cloud, config } from './cloud.js';

const Game = globalThis.KelimeceGame;
const Tema = globalThis.KelimeceTema;
const { save } = Game;
const shop = globalThis.KELIMECE_ARTI ?? {};
const demo = globalThis.KELIMECE_DEMO === true || /[?&]ornek\b/.test(location.search);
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
let visible = !!shop.link || demo || invited !== null;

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
  for (const id of ['open-arti', 'arti-card']) $(id).hidden = !visible && !has;
  $('arti-tag').hidden = !has;
  $('open-arti').textContent = has ? 'Temalar' : 'Kelimece Artı';
  $('arti-card-title').textContent = has ? 'Temaların' : 'Kelimece Artı';
  $('arti-card-text').textContent = has ? 'Tahtanın görünümünü değiştir.' : 'Beş özel tema ve sıralamada lale rozeti.';
  $('arti-lead').textContent = has ? 'Teşekkürler, Artı üyesisin. Dilediğin temayı seç.' : 'Oyun hep ücretsiz. Artı, görünümünü sana özel yapar ve Kelimece’ye destek olur.';
  for (const b of cards) b.setAttribute('aria-pressed', b.dataset.tema === Tema.current());
  $('arti-offer').hidden = has;
  $('arti-buy').hidden = !shop.link;
  $('arti-buy').textContent = !user() && !demo ? 'Giriş yap ve satın al' : `Satın al${shop.price ? `, ${shop.price}` : ''}`;
  $('arti-buy-note').textContent = shop.link ? `${shop.price ? `${shop.price}, tek seferlik. ` : 'Tek seferlik ödeme, abonelik yok. '}Ödeme ayrı bir sayfada yapılır, kart bilgin Kelimece’ye gelmez. Ödeme sonrası gelen kodu aşağıya yaz.` : 'Satış henüz açık değil. Elinde kod varsa kullanabilirsin.';
}

function open() {
  say('');
  if ($('settings').open) $('settings').close();
  draw();
  if (!$('arti').open) $('arti').showModal();
  Game.olay('arti');
}
$('open-arti').addEventListener('click', open);
$('arti-card').addEventListener('click', open);
$('arti').addEventListener('close', () => { Tema.stopTrying(); draw(); });

$('arti-buy').addEventListener('click', () => {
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
