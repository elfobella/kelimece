// Anonim sayaçları Firestore'a gönderir. Çerez, kimlik ya da kişisel bilgi göndermez.
import { config } from './cloud.js';

const O = globalThis.KelimeceOlcum;
const Game = globalThis.KelimeceGame;
const KEY = 'kelimece:olcum';
const demo = globalThis.KELIMECE_DEMO === true || /[?&]ornek\b/.test(location.search);
const params = new URLSearchParams(location.search);
const source = O.sourceOf(location.search, document.referrer, location.hostname);
const app = !!globalThis.KELIMECE_UYGULAMA || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Etiketler okundu; adres çubuğu ve kopyalanan bağlantı sade kalsın.
if (params.has('k') || params.has('oyun')) {
  params.delete('k');
  params.delete('oyun');
  history.replaceState(history.state, '', location.pathname + (params.size ? `?${params}` : '') + location.hash);
}

// Aynı adreste iki sekme olabilir: her işlemde cihazdaki kayıt yeniden okunur.
const read = () => {
  try { return { off: false, mine: {}, wait: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return null; }
};
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* depolama kapalı */ } };

const quiet = !config || demo || navigator.globalPrivacyControl === true || (navigator.webdriver && !config.emulators);
const active = () => { const s = quiet ? null : read(); return s && !s.off ? s : null; };

function add(kind, change) {
  const s = active();
  if (!s) return;
  const day = Game.today();
  const w = (s.wait[day] ??= { visit: {}, play: {} });
  O.merge(w[kind], change(s.mine, day), kind === 'visit' ? O.VISITS : O.PLAYS);
  write(s);
}

let refused = false; // kurallar henüz yayımlanmamışsa bu oturumda yeniden deneme
async function send() {
  const s = active();
  if (!s || refused || !navigator.onLine) return;
  const today = Game.today();
  const wait = Object.entries(s.wait).filter(([day]) => Math.abs(day - today) <= 6);
  s.wait = {};
  write(s); // önce silinir: yanıt gelmeden sayfa kapanırsa iki kez sayılmasın
  const base = `projects/${config.projectId}/databases/(default)/documents`;
  const host = config.emulators ? `http://127.0.0.1:${config.emulators.firestore}` : 'https://firestore.googleapis.com';
  const left = [];
  // Her sayaç belgesi ayrı istektir: kuralların istek başına bir denetim sınırı var.
  await Promise.all(wait.flatMap(([day, w]) => [['visits', 'visit'], ['plays', 'play']].map(async ([name, kind]) => {
    const counts = Object.entries(w[kind]);
    if (!counts.length) return;
    const body = { writes: [{
      update: { name: `${base}/${name}/${day}`, fields: {} },
      updateMask: { fieldPaths: [] },
      updateTransforms: counts.map(([k, n]) => ({ fieldPath: k, increment: { integerValue: String(n) } })),
    }] };
    try {
      // keepalive: sayfa kapanırken de tamamlanır.
      const r = await fetch(`${host}/v1/${base}:commit?key=${config.apiKey}`, { method: 'POST', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify(body) });
      if (r.ok || r.status === 400) return; // 400: düzelmeyecek kayıt birikmesin
      if (r.status === 403) refused = true;
    } catch { /* bağlantı yok */ }
    left.push([day, kind, w[kind]]);
  })));
  const now = left.length ? read() : null;
  if (!now || now.off) return;
  for (const [day, kind, counts] of left) {
    const old = (now.wait[day] ??= { visit: {}, play: {} });
    O.merge(old[kind], counts, kind === 'visit' ? O.VISITS : O.PLAYS);
  }
  write(now);
}

add('visit', (mine, day) => O.visit(mine, { day, hour: new Date().getHours(), source, app, phone: matchMedia('(pointer: coarse)').matches, member: !!Game.save.uid }));
setTimeout(send, 3000);

addEventListener('kelimece:olay', (e) => add('play', (mine, day) => O.play(mine, day, e.detail)));

// Süre: sayfa görünür ve son iki dakikada dokunulmuşsa işler.
let touched = Date.now();
for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { touched = Date.now(); }, { passive: true, capture: true });
setInterval(() => { if (!document.hidden && Date.now() - touched < 120e3) add('play', () => ({ sec: 15 })); }, 15e3);
setInterval(() => { if (!document.hidden) send(); }, 300e3);
document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
addEventListener('pagehide', send);

/* ---------- Ayar ---------- */
const box = document.getElementById('set-count');
if (config && !demo) {
  box.closest('label').hidden = false;
  box.checked = !read()?.off;
  box.addEventListener('change', () => {
    const s = read();
    if (!s) return;
    s.off = !box.checked;
    if (s.off) { s.mine = {}; s.wait = {}; }
    write(s);
  });
}
