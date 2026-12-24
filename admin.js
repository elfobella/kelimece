// Kampanya oluşturma ve kazananları görme. Yetkiyi bu sayfa değil firestore.rules denetler.
import { config, load } from './cloud.js';
import { example, live, showAnalysis } from './analiz.js';

const K = globalThis.Kelimece;
const WORDS = globalThis.KELIMECE_WORDS;
const ALL = [...WORDS.answers, ...WORDS.guesses];
const $ = (id) => document.getElementById(id);
const say = (text, bad = false) => { $('message').textContent = text; $('message').className = bad ? 'bad' : ''; };
const date = (ms) => new Date(ms).toLocaleString('tr', { dateStyle: 'medium', timeStyle: 'short' });
const local = (d) => new Date(d - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 16);
let fb;
let db;

for (const b of document.querySelectorAll('[data-page]')) {
  b.addEventListener('click', () => {
    for (const x of document.querySelectorAll('[data-page]')) {
      x.setAttribute('aria-pressed', x === b);
      $(x.dataset.page).hidden = x !== b;
    }
  });
}

// Yönetici kendi oyunlarını saydırmayabilir (olcum-gonder.js ile aynı kayıt).
const COUNT = 'kelimece:olcum';
const counted = () => { try { return JSON.parse(localStorage.getItem(COUNT)) || {}; } catch { return {}; } };
$('skip-me').checked = !!counted().off;
$('skip-me').addEventListener('change', (e) => {
  localStorage.setItem(COUNT, JSON.stringify(e.target.checked ? { off: true, mine: {}, wait: {} } : { ...counted(), off: false }));
});

async function start() {
  if (globalThis.KELIMECE_DEMO === true || /[?&]ornek\b/.test(location.search)) {
    $('gate').textContent = 'Örnek veri: buradaki sayılar uydurmadır, sayfanın nasıl görüneceğini gösterir.';
    $('gate').className = 'sample';
    $('panel').hidden = false;
    $('pages').hidden = true;
    return showAnalysis(example());
  }
  if (!config) { $('gate').textContent = 'Firebase ayarı yok.'; return; }
  const c = await load();
  ({ fb, db } = c);
  const user = c.auth.currentUser;
  if (!user) { $('gate').textContent = 'Önce oyunda giriş yap, sonra bu sayfayı yenile.'; return; }
  if (!(await fb.getDoc(fb.doc(db, 'admins', user.uid))).exists()) {
    const id = document.createElement('code');
    id.textContent = user.uid;
    $('gate').replaceChildren('Bu hesap yönetici değil. Firebase konsolunda Firestore bölümünde “admins” adlı bir koleksiyon aç ve belge kimliği olarak şunu yaz: ', id);
    return;
  }
  $('gate').hidden = true;
  $('panel').hidden = false;
  const begin = new Date();
  begin.setMinutes(60, 0, 0);
  $('start').value = local(begin);
  $('end').value = local(new Date(+begin + 864e5));
  await Promise.all([list(), listCodes(), showAnalysis(live(fb, db))]);
}

$('random').addEventListener('click', () => { $('word').value = WORDS.answers[Math.floor(Math.random() * WORDS.answers.length)]; });

// Yılbaşı gecesi 20.00'de başlar, 1 Ocak sonunda biter. Artı hediyeleri Kodlar bölümünden verilir.
$('newyear').addEventListener('click', () => {
  const now = new Date();
  const year = now.getMonth() === 0 && now.getDate() === 1 ? now.getFullYear() - 1 : now.getFullYear();
  $('title').value = 'Yılbaşı hediyeleri';
  $('p1').value = '1 yıl Kelimece Artı';
  $('p2').value = $('p3').value = '1 ay Kelimece Artı';
  $('start').value = local(new Date(Math.max(+new Date(year, 11, 31, 20), +now)));
  $('end').value = local(new Date(year + 1, 0, 1, 23, 59));
  $('random').click();
  say('Form dolu. Kontrol edip “Kampanyayı oluştur”a dokun.');
});

$('new').addEventListener('submit', async (e) => {
  e.preventDefault();
  const word = K.lower($('word').value.trim());
  const begin = new Date($('start').value);
  const end = new Date($('end').value);
  if (!ALL.includes(word)) return say('Gizli kelime oyunun listesinde yok. Başka bir kelime seç.', true);
  if (!(end > begin) || end <= Date.now()) return say('Bitiş, başlangıçtan ve şu andan sonra olmalı.', true);
  $('create').disabled = true;
  $('bar').hidden = false;
  say('Kelimeler hazırlanıyor, sayfayı kapatma…');
  try {
    const ref = fb.doc(fb.collection(db, 'campaigns'));
    // Her tahminin renkleri önceden yazılır. Kampanya en son açılır: yarım kalan yükleme oyunculara görünmez.
    for (let i = 0; i < ALL.length; i += 400) {
      const batch = fb.writeBatch(db);
      for (const w of ALL.slice(i, i + 400)) batch.set(fb.doc(ref, 'marks', w), { m: K.score(w, word).map((m) => m[0]).join('') });
      await batch.commit();
      $('bar').value = Math.min(1, (i + 400) / ALL.length);
    }
    await fb.setDoc(fb.doc(ref, 'private', 'answer'), { word });
    await fb.setDoc(ref, {
      title: $('title').value.trim(),
      prizes: ['p1', 'p2', 'p3'].map((id) => $(id).value.trim()),
      start: fb.Timestamp.fromDate(begin),
      end: fb.Timestamp.fromDate(end),
    });
    $('new').reset();
    say('Kampanya hazır. Oyunun üst kısmında görünecek.');
    await list();
  } catch (err) {
    console.error(err);
    say(err.code === 'resource-exhausted' ? 'Firebase’in günlük ücretsiz yazma sınırı doldu. Yarın yeniden dene.' : 'Kampanya oluşturulamadı. Bağlantını kontrol edip yeniden dene.', true);
  } finally {
    $('create').disabled = false;
    $('bar').hidden = true;
  }
});

async function list() {
  const found = await fb.getDocs(fb.query(fb.collection(db, 'campaigns'), fb.orderBy('end', 'desc'), fb.limit(20)));
  $('list').replaceChildren(...await Promise.all(found.docs.map(card)));
  if (found.empty) $('list').textContent = 'Henüz kampanya yok.';
}

async function card(d) {
  const c = d.data();
  const [answer, wins, tries] = await Promise.all([
    fb.getDoc(fb.doc(d.ref, 'private', 'answer')),
    fb.getDocs(fb.query(fb.collection(d.ref, 'winners'), fb.orderBy('at'), fb.limit(10))),
    fb.getDocs(fb.collection(d.ref, 'attempts')),
  ]);
  const mail = new Map(tries.docs.map((t) => [t.data().uid, t.id]));
  const box = document.createElement('article');
  const add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; box.append(e); return e; };
  add('h3', c.title);
  add('p', `${date(c.start.toMillis())} – ${date(c.end.toMillis())}`);
  add('p', `Kelime: ${K.upper(answer.data()?.word ?? '?')} · ${tries.size} katılımcı`);
  if (wins.empty) add('p', 'Henüz bilen yok.');
  else {
    const ol = add('ol', '');
    ol.append(...wins.docs.map((w, i) => {
      const li = document.createElement('li');
      const v = w.data();
      li.textContent = `${v.name}, ${mail.get(w.id) ?? 'hesabı silinmiş'}, ${v.tries}. denemede, ${new Date(v.at.toMillis()).toLocaleString('tr')}${i < 3 ? ` → ${c.prizes[i]}` : ''}`;
      return li;
    }));
  }
  const del = add('button', 'Kampanyayı sil');
  del.className = 'danger';
  let sure = false;
  del.addEventListener('click', async () => {
    if (!sure) { sure = true; del.textContent = 'Emin misin? Kazananlar da silinir'; return; }
    del.disabled = true;
    // Kampanya silinince renk kayıtları (marks) kimseye açılmaz; silme kotasını doldurmamak için bırakılır.
    await fb.deleteDoc(d.ref);
    for (const x of [...wins.docs, ...tries.docs, answer]) await fb.deleteDoc(x.ref);
    await list();
  });
  return box;
}

/* ---------- Kelimece Artı kodları ---------- */
const ALPHABET = 'ABCDEFGHJKMNPRSTUVYZ23456789'; // birbirine benzeyen karakterler yok
const newCode = () => {
  let code = '';
  while (code.length < 12) {
    const [n] = crypto.getRandomValues(new Uint8Array(1));
    if (n < 252) code += ALPHABET[n % 28]; // 252 = 9 × 28: her harf eşit olasılıkla
  }
  return code;
};
const pretty = (code) => code.match(/.{4}/g).join('-');
const activation = (code) => `https://elfobella.github.io/kelimece/?arti=${pretty(code)}`;
const PLAN = { 30: 'aylık', 365: 'yıllık' };
const message = (code, days) => `Merhaba, Kelimece Artı’yı aldığın için teşekkürler!\n\nKodun: ${pretty(code)}\nPlanın: ${PLAN[days]} (${days} gün)\n\nAçmak için dokun: ${activation(code)}\nÖnce oyunda giriş yap, sonra “Kullan”a bas. Süren o an başlar.`;
const tell = (text) => { $('code-message').textContent = text; };
const copy = async (text, done) => {
  try { await navigator.clipboard.writeText(text); tell(done); } catch { tell(text); }
};
let free = [];

$('codes-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('code-make').disabled = true;
  try {
    const batch = fb.writeBatch(db);
    const count = Math.min(50, Math.max(1, Math.round(+$('code-count').value)));
    for (let i = 0; i < count; i++) batch.set(fb.doc(db, 'codes', newCode()), { made: fb.serverTimestamp(), days: +$('code-days').value, note: $('code-note').value.trim() });
    await batch.commit();
    tell(`${count} kod hazır.`);
    await listCodes();
  } catch (err) {
    console.error(err);
    tell(err.code === 'permission-denied' ? 'Kod oluşturmak için yeni Firestore kurallarının yayımlanması gerekiyor.' : 'Kod oluşturulamadı. Bağlantını kontrol edip yeniden dene.');
  } finally { $('code-make').disabled = false; }
});
$('code-copy').addEventListener('click', () => copy(free.map(pretty).join('\n'), `${free.length} kod kopyalandı.`));

async function listCodes() {
  let found;
  try {
    found = await fb.getDocs(fb.query(fb.collection(db, 'codes'), fb.orderBy('made', 'desc'), fb.limit(200)));
  } catch (err) { // yeni kurallar yayımlanmadan da diğer bölümler açılsın
    return tell(err.code === 'permission-denied' ? 'Bu bölüm için yeni Firestore kurallarının yayımlanması gerekiyor.' : 'Kodlar yüklenemedi.');
  }
  free = found.docs.filter((d) => !d.data().by).map((d) => d.id);
  $('code-copy').hidden = !free.length;
  $('codes').replaceChildren(...found.docs.map(codeRow));
  if (found.empty) $('codes').textContent = 'Henüz kod yok.';
}

function codeRow(d) {
  const v = d.data();
  const row = document.createElement('div');
  row.className = 'code';
  const text = document.createElement('span');
  const name = document.createElement('b');
  const small = document.createElement('small');
  name.textContent = pretty(d.id);
  small.textContent = [v.days ? `${v.days} gün` : 'Eski kod, silip yenisini oluştur', v.by ? `Kullanıldı, ${date(v.at.toMillis())}` : 'Boşta', v.note].filter(Boolean).join(' · ');
  text.append(name, small);
  row.append(text);
  if (!v.by && v.days) {
    const link = document.createElement('button');
    link.type = 'button';
    link.textContent = 'Mesajı kopyala';
    link.addEventListener('click', () => copy(message(d.id, v.days), 'Mesaj kopyalandı. Yalnızca alıcıya gönder.'));
    row.append(link);
  }
  const drop = document.createElement('button');
  drop.type = 'button';
  drop.className = 'danger';
  drop.textContent = v.by ? 'Hakkı geri al' : 'Sil';
  let sure = false;
  drop.addEventListener('click', async () => {
    if (!sure) { sure = true; drop.textContent = 'Emin misin?'; return; }
    drop.disabled = true;
    try {
      // İade: yalnızca bu kodun verdiği günler geri alınır.
      await fb.runTransaction(db, async (t) => {
        const plus = v.by && fb.doc(db, 'plus', v.by);
        const found = plus && (await t.get(plus)).data();
        // Süresi dolup sonradan yenilenmiş üyeliğe eski kodun silinmesi dokunmaz.
        const now = found?.start && v.at.toMillis() >= found.start.toMillis() ? found : null;
        if (now && now.days > v.days) t.update(plus, { days: now.days - v.days });
        else if (now) t.delete(plus);
        t.delete(d.ref);
      });
      tell(v.by ? 'Bu kodun süresi geri alındı.' : 'Kod silindi.');
    } catch { tell('İşlem tamamlanamadı. Yeniden dene.'); }
    await listCodes();
  });
  row.append(drop);
  return row;
}

start().catch((e) => { console.error(e); $('gate').textContent = 'Bağlantı kurulamadı. Sayfayı yenile.'; });
