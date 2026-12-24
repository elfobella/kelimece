// Firebase bağlantısı; account.js, league.js ve admin.js ortak kullanır.
export const config = globalThis.KELIMECE_FIREBASE || null;
const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';

export const cloud = { fb: null, auth: null, db: null };
let loading = null;

export function load() {
  loading ??= (async () => {
    const [app, a, f] = await Promise.all(['app', 'auth', 'firestore-lite'].map((n) => import(`${SDK}firebase-${n}.js`)));
    const instance = app.initializeApp(config);
    // Uygulamada Google penceresi yok; getAuth onun için iPhone'da takılır.
    const auth = globalThis.KELIMECE_UYGULAMA ? a.initializeAuth(instance, { persistence: a.indexedDBLocalPersistence }) : a.getAuth(instance);
    auth.languageCode = 'tr';
    const db = f.getFirestore(instance);
    if (config.emulators) { // yalnızca yerel testler
      a.connectAuthEmulator(auth, config.emulators.auth, { disableWarnings: true });
      f.connectFirestoreEmulator(db, '127.0.0.1', config.emulators.firestore);
    }
    Object.assign(cloud, { fb: { ...a, ...f }, auth, db });
    await auth.authStateReady();
    return cloud;
  })().catch((e) => { loading = null; throw e; });
  return loading;
}
