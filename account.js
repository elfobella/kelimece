// Giriş, kayıt ve hesapla eşitleme. Firebase ayarı yoksa hiçbir şey yapmaz.
import { cloud, config, load as connect } from './cloud.js';

if (config) {
  const Game = globalThis.KelimeceGame;
  const Sync = globalThis.KelimeceSync;
  const { save } = Game;
  const $ = (id) => document.getElementById(id);
  const ERRORS = {
    'auth/invalid-credential': 'E-posta ya da şifre hatalı.',
    'auth/wrong-password': 'E-posta ya da şifre hatalı.',
    'auth/user-not-found': 'E-posta ya da şifre hatalı.',
    'auth/invalid-email': 'Geçerli bir e-posta adresi yaz.',
    'auth/email-already-in-use': 'Bu e-postayla bir hesap var. Giriş yapmayı dene.',
    'auth/weak-password': 'Şifre çok zayıf. En az 8 karakter kullan.',
    'auth/password-does-not-meet-requirements': 'Şifre çok zayıf. Daha uzun, harf ve rakam içeren bir şifre dene.',
    'auth/too-many-requests': 'Çok fazla deneme yapıldı. Biraz bekleyip yeniden dene.',
    'auth/network-request-failed': 'Bağlantı kurulamadı. İnternetini kontrol et.',
    'auth/popup-blocked': 'Tarayıcın Google penceresini engelledi. Açılır pencerelere izin ver.',
    'auth/user-disabled': 'Bu hesap kapatılmış.',
    'auth/user-mismatch': 'Farklı bir Google hesabı seçtin. Bu hesaba ait olanı seç.',
    'auth/operation-not-supported-in-this-environment': 'Bu tarayıcıda Google girişi çalışmıyor. Sayfayı Safari ya da Chrome’da aç.',
  };
  const QUIET = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

  let fb;          // Firebase işlevleri, yüklenince
  let auth;
  let db;
  let loading;
  let signup = false;

  /* ---------- Arayüz ---------- */
  // Giriş ekranı ayrı penceredir, açık hesabın işlemleri profilin içindedir.
  const say = (text, bad = false) => {
    const box = $(!$('account').open && auth?.currentUser ? 'profile-message' : 'account-message');
    for (const e of [$('profile-message'), $('account-message')]) e.textContent = '';
    box.textContent = text;
    box.classList.toggle('bad', bad);
    if (text) box.scrollIntoView({ block: 'nearest' });
  };

  function paint() {
    const user = auth?.currentUser;
    $('signed-out').hidden = !!user;
    $('signed-in').hidden = !user;
    $('delete-form').hidden = true;
    $('account-title').textContent = signup ? 'Kayıt ol' : 'Giriş yap';
    if (user) {
      $('account-email').textContent = user.email || '';
      return;
    }
    $('tab-login').setAttribute('aria-pressed', !signup);
    $('tab-signup').setAttribute('aria-pressed', signup);
    $('auth-submit').textContent = signup ? 'Hesap oluştur' : 'Giriş yap';
    $('password').autocomplete = signup ? 'new-password' : 'current-password';
    $('password-hint').hidden = !signup;
    $('forgot').hidden = signup;
  }

  // Düğmeleri kilitler, hatayı Türkçe gösterir. Başarılıysa true döner.
  async function run(action) {
    const buttons = [...document.querySelectorAll('#account button:not(.close), #signed-in button')];
    buttons.forEach((b) => { b.disabled = true; });
    say('');
    try {
      await action();
      return true;
    } catch (e) {
      if (!QUIET.includes(e.code)) {
        say(ERRORS[e.code] || 'Bir sorun oldu. Biraz sonra yeniden dene.', true);
        if (!ERRORS[e.code]) console.error(e);
      }
      return false;
    } finally {
      buttons.forEach((b) => { b.disabled = false; });
    }
  }

  /* ---------- Firebase ---------- */
  function load() {
    loading ??= connect().then((c) => {
      ({ fb, auth, db } = c);
      fb.onAuthStateChanged(auth, (user) => {
        paint();
        dispatchEvent(new Event('kelimece:stats'));
        if (user) syncQuietly();
        dispatchEvent(new Event('kelimece:account'));
      });
    }).catch((e) => { loading = null; throw e; });
    return loading;
  }

  const recordOf = (user) => fb.doc(db, 'users', user.uid);
  const playerOf = (user) => fb.doc(db, 'players', user.uid);

  // Ad seçildiyse sıralama satırı güncellenir; değişmediyse yazılmaz.
  let written = '';
  async function publish(user, record) {
    if (!record.name) return;
    const row = { ...Sync.standing(record, Game.today()), ...(save.plus && save.plusUntil && !save.adminPlus && { plus: Sync.plusDay(save.plusUntil) }) };
    const key = user.uid + JSON.stringify(row);
    if (key === written) return;
    try {
      await fb.setDoc(playerOf(user), row);
    } catch (e) {
      // Artı hakkı geri alındıysa ya da kurallar eskiyse puan yine de yazılsın.
      if (e.code !== 'permission-denied') throw e;
      const { plus, ...rest } = row;
      if (!plus) throw e;
      await fb.setDoc(playerOf(user), rest);
    }
    written = key;
  }

  let syncing = null;
  let again = false;
  let deleting = false; // silinen kaydı eşitleme geri yazmasın
  // Aynı anda tek eşitleme çalışır; o sırada yeni sonuç gelirse bir tur daha döner.
  function sync() {
    if (!auth?.currentUser || deleting) return Promise.resolve();
    if (syncing) { again = true; return syncing; }
    syncing = (async () => {
      do {
        again = false;
        const user = auth.currentUser;
        if (!user) return;
        if (save.uid && save.uid !== user.uid) Game.reset(); // başka hesabın kaydı karışmasın
        const local = structuredClone({ uid: save.uid, guestId: save.guestId, pending: save.pending, daily: save.daily, stats: save.stats });
        const record = await fb.runTransaction(db, async (t) => {
          const now = await t.get(recordOf(user));
          const next = Sync.merge(now.exists() ? now.data() : null, local, Game.today(), Game.answerOf);
          delete next.updatedAt;
          t.set(recordOf(user), { ...next, updatedAt: fb.serverTimestamp() });
          return next;
        });
        if (auth.currentUser?.uid !== user.uid) return;
        await Game.adopt(user.uid, record, local);
        await publish(user, record);
        dispatchEvent(new Event('kelimece:synced'));
      } while (again);
    })().finally(() => { syncing = null; });
    return syncing;
  }
  // Arka planda: çevrimdışıysa sonuçlar cihazda bekler, sonra yeniden denenir.
  const syncQuietly = () => sync().catch((e) => console.warn('Eşitleme ertelendi:', e.code || e.message));

  async function signedIn(message) {
    try {
      await sync();
      $('account').close();
      Game.toast(message, 2400);
    } catch {
      say('Giriş yapıldı ama kayıtların eşitlenemedi. Bağlantı gelince yeniden denenecek.', true);
    }
  }

  /* ---------- Olaylar ---------- */
  async function open() {
    say('');
    paint();
    $('account').showModal();
    if (!fb) {
      say('Bağlanıyor…');
      if (await run(load)) paint();
      else say('Bağlantı kurulamadı. İnternetini kontrol edip yeniden dene.', true);
    }
  }
  document.documentElement.classList.add('accounts');
  $('stats-login').addEventListener('click', open); // profil arkada açık kalır
  // Pencere açıkken eski oturum tanındıysa form gerekmez.
  addEventListener('kelimece:synced', () => { if (auth.currentUser) $('account').close(); });

  for (const [id, value] of [['tab-login', false], ['tab-signup', true]]) {
    $(id).addEventListener('click', () => { signup = value; say(''); paint(); });
  }

  // Safari açılır pencereye yalnızca dokunuşun hemen ardından izin verir: öncesinde bekleme yok.
  $('google').addEventListener('click', async () => {
    if (!fb) return;
    let result;
    if (!await run(async () => { result = await fb.signInWithPopup(auth, new fb.GoogleAuthProvider()); })) return;
    if (fb.getAdditionalUserInfo(result)?.isNewUser) Game.olay('signup');
    signedIn('Hoş geldin!');
  });

  $('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!fb) return;
    const email = $('email').value.trim();
    const password = $('password').value;
    if (signup && password.length < 8) return say(ERRORS['auth/weak-password'], true);
    const creating = signup;
    const ok = await run(async () => {
      if (!creating) return fb.signInWithEmailAndPassword(auth, email, password);
      const { user } = await fb.createUserWithEmailAndPassword(auth, email, password);
      fb.sendEmailVerification(user).catch(() => {});
    });
    if (!ok) return;
    $('password').value = '';
    if (creating) Game.olay('signup');
    signedIn(creating ? 'Hesabın hazır, hoş geldin!' : 'Hoş geldin!');
  });

  $('forgot').addEventListener('click', async () => {
    if (!fb) return;
    if (!$('email').value.trim() || !$('email').reportValidity()) return say('Önce e-posta adresini yaz.', true);
    if (await run(() => fb.sendPasswordResetEmail(auth, $('email').value.trim()))) {
      say('Bu adrese kayıtlı bir hesap varsa şifre yenileme bağlantısı gönderildi. Gereksiz klasörüne de bak.');
    }
  });

  $('sign-out').addEventListener('click', async () => {
    const ok = await run(async () => {
      await sync(); // gönderilmemiş sonuç kalmasın
      await fb.signOut(auth);
    });
    if (!ok) return say('Son sonuçların henüz kaydedilemedi. Bağlantını kontrol edip yeniden dene.', true);
    Game.reset();
    $('stats').close();
    Game.toast('Çıkış yapıldı');
  });

  const usesPassword = () => auth.currentUser.providerData.some((p) => p.providerId === 'password');
  $('delete-start').addEventListener('click', () => {
    say('');
    $('delete-password-row').hidden = !usesPassword();
    $('delete-password').required = usesPassword();
    $('delete-plus').hidden = !save.plus;
    $('delete-form').hidden = false;
    $('delete-form').scrollIntoView({ block: 'nearest' });
  });
  $('delete-cancel').addEventListener('click', () => { say(''); $('delete-form').hidden = true; });
  $('delete-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    const password = $('delete-password').value;
    $('delete-password').value = '';
    const ok = await run(async () => {
      // Önce kimlik doğrulanır; yoksa kayıt silinip hesap yarıda kalabilir.
      if (usesPassword()) await fb.reauthenticateWithCredential(user, fb.EmailAuthProvider.credential(user.email, password));
      else await fb.reauthenticateWithPopup(user, new fb.GoogleAuthProvider());
      deleting = true;
      await syncing?.catch(() => {});
      await fb.deleteDoc(playerOf(user));
      await globalThis.KelimeceLeague?.forget(user);
      await fb.deleteDoc(recordOf(user));
      if (save.plus) await fb.deleteDoc(fb.doc(db, 'plus', user.uid));
      await fb.deleteUser(user);
    });
    deleting = false;
    if (!ok) return;
    Game.reset();
    $('stats').close();
    Game.toast('Hesabın ve kayıtların silindi', 2600);
  });

  // Sıralamada görünecek ad; boş ad sıralamadan çıkarır.
  async function setName(name) {
    const user = auth.currentUser;
    await sync();
    await fb.updateDoc(recordOf(user), { name });
    if (!name) { await fb.deleteDoc(playerOf(user)); written = ''; }
    await sync();
  }
  globalThis.KelimeceAccount = { open, setName, sync: syncQuietly, user: () => auth?.currentUser ?? null };

  addEventListener('kelimece:progress', syncQuietly);
  addEventListener('online', () => load().then(syncQuietly, () => {}));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncQuietly(); });
  // Başka sekmede çıkış yapıldıysa bu sekme eski kaydı geri yazmasın.
  addEventListener('storage', (e) => {
    if (e.key === Game.KEY && save.uid && e.newValue && !JSON.parse(e.newValue).uid) location.reload();
  });

  paint();
  load().catch(() => {});
}
