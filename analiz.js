// Yönetim sayfasındaki analiz bölümü. Sayaçları okur, özetler ve çizer.
const O = globalThis.KelimeceOlcum;
const K = globalThis.Kelimece;
const $ = (id) => document.getElementById(id);
const EPOCH = Date.UTC(2026, 11, 22);
const NS = 'http://www.w3.org/2000/svg';
const SITE = 'https://elfobella.github.io/kelimece/';
const NAMES = {
  dogrudan: 'Doğrudan', arama: 'Arama motoru', paylasim: 'Sonuç paylaşımı', whatsapp: 'WhatsApp', instagram: 'Instagram',
  facebook: 'Facebook', x: 'X', tiktok: 'TikTok', youtube: 'YouTube', diger: 'Diğer siteler',
};
const num = (n) => Math.round(n).toLocaleString('tr');
const pct = (x) => (x === null ? '–' : `%${Math.round(100 * x)}`);
const dayName = (day, opts = { day: 'numeric', month: 'short' }) => new Date(EPOCH + day * 864e5).toLocaleDateString('tr', { ...opts, timeZone: 'UTC' });
const el = (tag, cls = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; };
const svg = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };

const today = K.dayIndex(new Date());
const cache = new Map();
let source;
let range = 7;
let shown = null;
let turn = 0;

export async function showAnalysis(from) {
  source = from;
  for (const b of document.querySelectorAll('[data-range]')) b.addEventListener('click', () => { range = +b.dataset.range; draw(); });
  $('refresh').addEventListener('click', () => { cache.delete(today); cache.delete(today - 1); draw(); });
  let width = 0;
  new ResizeObserver(([e]) => {
    if (!e.contentRect.width || Math.abs(e.contentRect.width - width) < 2) return; // sekme gizliyken çizilmez
    width = e.contentRect.width;
    if (shown) charts(shown);
  }).observe($('analysis'));
  links();
  await draw();
}

async function load(first, last) {
  const days = [];
  for (let d = Math.max(0, first); d <= last; d++) days.push(d);
  return Promise.all(days.map(async (day) => {
    if (!cache.has(day)) cache.set(day, { day, ...await source.day(day) });
    return cache.get(day);
  }));
}

async function draw() {
  const mine = ++turn;
  for (const b of document.querySelectorAll('[data-range]')) b.setAttribute('aria-pressed', +b.dataset.range === range);
  $('analysis').classList.add('loading');
  try {
    const first = today - range + 1;
    const [rows, before, players] = await Promise.all([load(first, today), first > 0 ? load(first - range, first - 1) : [], source.players()]);
    if (mine !== turn) return;
    shown = { rows, players, now: O.report(rows, today), old: first - range >= 0 ? O.report(before, today) : null };
    $('analysis-note').textContent = '';
    if ($('analysis').clientWidth) charts(shown);
  } catch (e) {
    if (mine !== turn) return;
    console.error(e);
    $('analysis-note').textContent = e.code === 'permission-denied' ? 'Analiz için yeni Firestore kurallarının yayımlanması gerekiyor.' : 'Sayılar yüklenemedi. Bağlantını kontrol edip yenile.';
  } finally {
    if (mine === turn) $('analysis').classList.remove('loading');
  }
}

function charts({ rows, now, old, players }) {
  $('analysis-body').hidden = false;
  tiles(now, old, players);
  $('notes').replaceChildren(...O.notes(now).map((t) => el('li', '', t)));
  trend(rows);
  bars($('games'), now.games.map((g) => ({ name: g.name, value: g.people, tip: `${num(g.started)} oyun` })), now.visitors);
  gameTable(now.games);
  columns($('tries'), now.tries.map((n, i) => ({ label: i < 6 ? `${i + 1}` : 'X', value: n, tip: i < 6 ? `${i + 1}. denemede` : 'Bilemedi' })), 'oyun');
  bars($('sources'), now.sources.map(([s, n]) => ({ name: NAMES[s], value: n })), now.visitors);
  columns($('hours'), now.hours.map((n, i) => ({ label: `${3 * i}–${3 * i + 3}`, short: `${3 * i}`, value: n, tip: `Saat ${3 * i}–${3 * i + 3}` })), 'ziyaretçi');
  daily(rows);
}

/* ---------- Sayı kutuları ---------- */
function tiles(now, old, players) {
  const list = [
    ['Ziyaretçi', num(now.visitors), now.visitors, old?.visitors, 'oran'],
    ['Yeni gelen', num(now.fresh), now.fresh, old?.fresh, 'oran'],
    ['Oyun oynayan', pct(now.played), now.played, old?.played, 'puan'],
    ['Günlük ortalama süre', now.minutes === null ? '–' : `${now.minutes.toLocaleString('tr', { maximumFractionDigits: 1 })} dk`, now.minutes, old?.minutes, 'oran'],
    ['Ertesi gün dönen', pct(now.day1.rate), now.day1.rate, old?.day1.rate, 'puan'],
    ['7. gün dönen', pct(now.day7.rate), now.day7.rate, old?.day7.rate, 'puan'],
    ['Paylaşım', num(now.total.share || 0), now.total.share || 0, old && (old.total.share || 0), 'oran'],
    ['Yeni üye', num(now.total.signup || 0), now.total.signup || 0, old && (old.total.signup || 0), 'oran'],
  ];
  $('kpis').replaceChildren(...list.map(([name, value, a, b, kind]) => {
    const box = el('div');
    box.append(el('span', '', name), el('b', '', value));
    const known = Number.isFinite(a) && Number.isFinite(b) && (kind === 'puan' || b > 0);
    if (known) {
      const d = kind === 'puan' ? Math.round(100 * (a - b)) : Math.round((100 * (a - b)) / b);
      const small = el('small', d > 0 ? 'up' : d < 0 ? 'down' : '', d ? `${d > 0 ? '▲' : '▼'} ${kind === 'puan' ? `${Math.abs(d)} puan` : `%${Math.abs(d)}`}` : 'Değişmedi');
      small.setAttribute('aria-label', d ? `Önceki döneme göre ${small.textContent.slice(2)} ${d > 0 ? 'arttı' : 'azaldı'}` : 'Önceki dönemle aynı');
      box.append(small);
    }
    return box;
  }));
  $('kpi-note').textContent = `${old ? 'Oklar önceki eşit süreyle karşılaştırır. ' : ''}${range > 1 ? 'Ziyaretçi sayısı günlük toplamdır: iki gün gelen iki kez sayılır. ' : ''}${players === null ? '' : `Sıralamada şu an ${num(players)} oyuncu var.`}`;
}

/* ---------- Grafikler ---------- */
const nice = (max) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, max / 3))); return [1, 2, 5, 10].map((m) => m * p).find((s) => s * 3 >= max) || p; };

function tooltip(box, x, lines) {
  let t = box.querySelector('.tip');
  if (!t) { t = el('div', 'tip'); t.setAttribute('role', 'status'); box.append(t); }
  t.replaceChildren(...lines.map(([strong, rest, color]) => {
    const p = el('p');
    if (color) { const key = el('i'); key.style.background = `var(--${color})`; p.append(key); }
    p.append(el('b', '', strong), ` ${rest}`);
    return p;
  }));
  t.hidden = false;
  t.style.left = `${Math.max(0, Math.min(box.clientWidth - t.offsetWidth, x - t.offsetWidth / 2))}px`;
}
const hide = (box) => { const t = box.querySelector('.tip'); if (t) t.hidden = true; };

function frame(box, max, height) {
  const W = box.clientWidth;
  const s = svg('svg', { width: W, height, viewBox: `0 0 ${W} ${height}`, role: 'img' });
  const step = nice(max);
  const left = 16 + 8 * num(step * 3).length;
  const top = 12;
  const base = height - 26;
  const y = (v) => base - ((base - top) * v) / (step * 3);
  for (let i = 0; i <= 3; i++) {
    if (!Number.isInteger(step * i)) continue;
    s.append(svg('line', { x1: left, x2: W, y1: y(step * i), y2: y(step * i), class: 'grid' }), svg('text', { x: left - 8, y: y(step * i) + 4, 'text-anchor': 'end' }, num(step * i)));
  }
  return { s, W, y, base, left, top };
}

function trend(rows) {
  const box = $('trend');
  const data = rows.map((r) => ({ day: r.day, u: r.visit.u || 0, n: r.visit.n || 0 }));
  const { s, W, y, base, left, top } = frame(box, Math.max(1, ...data.map((d) => d.u)), 210);
  const pad = 12;
  const x = (i) => (data.length === 1 ? (left + W) / 2 : left + pad + ((W - left - 2 * pad) * i) / (data.length - 1));
  s.setAttribute('aria-label', `Günlük ziyaretçi. ${data.map((d) => `${dayName(d.day)} ${d.u}, yeni ${d.n}`).slice(-7).join('; ')}`);
  const wanted = Math.min(data.length, Math.max(2, Math.floor((W - left) / 76)));
  const marks = new Set(Array.from({ length: wanted }, (_, i) => Math.round((i * (data.length - 1)) / Math.max(1, wanted - 1))));
  for (const i of marks) s.append(svg('text', { x: x(i), y: base + 19, 'text-anchor': data.length > 1 && i === data.length - 1 ? 'end' : data.length > 1 && !i ? 'start' : 'middle' }, dayName(data[i].day)));
  const cross = svg('line', { y1: top, y2: base, class: 'cross', visibility: 'hidden' });
  s.append(cross);
  for (const [key, color] of [['u', 'c1'], ['n', 'c2']]) {
    s.append(svg('path', { d: data.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d[key])}`).join(''), class: `line-${color}` }));
    s.append(svg('circle', { cx: x(data.length - 1), cy: y(data.at(-1)[key]), r: 4.5, class: `dot-${color}` }));
  }
  box.replaceChildren(s);
  let at = data.length - 1;
  const show = (i) => {
    at = i;
    cross.setAttribute('x1', x(i));
    cross.setAttribute('x2', x(i));
    cross.setAttribute('visibility', 'visible');
    tooltip(box, x(i), [[dayName(data[i].day, { day: 'numeric', month: 'long', weekday: 'short' }), ''], [num(data[i].u), 'ziyaretçi', 'c1'], [num(data[i].n), 'yeni gelen', 'c2']]);
  };
  const leave = () => { cross.setAttribute('visibility', 'hidden'); hide(box); };
  const move = (e) => {
    const px = e.clientX - box.getBoundingClientRect().left;
    show(Math.max(0, Math.min(data.length - 1, Math.round(((px - left - pad) / Math.max(1, W - left - 2 * pad)) * (data.length - 1)))));
  };
  s.addEventListener('pointermove', move);
  s.addEventListener('pointerdown', move);
  s.addEventListener('pointerleave', leave);
  box.onkeydown = (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { e.preventDefault(); show(Math.max(0, Math.min(data.length - 1, at + d))); }
  };
  box.onfocus = () => { if (box.matches(':focus-visible')) show(at); };
  box.onblur = leave;
}

// Yatay çubuklar: ad ve sayı metin olarak yazılıdır, oran üzerine gelince görünür.
function bars(box, items, whole) {
  if (!items.some((i) => i.value)) return box.replaceChildren(el('p', 'none', 'Bu dönemde veri yok.'));
  const max = Math.max(...items.map((i) => i.value));
  box.replaceChildren(...items.map((i) => {
    const row = el('div', 'hbar');
    const fill = el('i');
    fill.style.width = `${(100 * i.value) / max}%`;
    const track = el('span', 'track');
    track.append(fill);
    const share = whole ? `ziyaretçilerin ${pct(Math.min(1, i.value / whole))} kadarı` : '';
    row.append(el('span', 'name', i.name), el('b', '', num(i.value)), track, el('small', '', [share, i.tip].filter(Boolean).join(', ')));
    return row;
  }));
}

function columns(box, items, unit) {
  const total = items.reduce((t, i) => t + i.value, 0);
  if (!total) return box.replaceChildren(el('p', 'none', 'Bu dönemde veri yok.'));
  const { s, W, y, base, left } = frame(box, Math.max(...items.map((i) => i.value)), 180);
  s.setAttribute('aria-label', items.map((i) => `${i.tip}: ${i.value}`).join('; '));
  const band = (W - left) / items.length;
  const w = Math.min(24, band - 6);
  const top = items.reduce((m, i, n) => (i.value > items[m].value ? n : m), 0);
  items.forEach((it, i) => {
    const cx = left + band * (i + 0.5);
    const h = base - y(it.value);
    const r = Math.min(4, h);
    const g = svg('g', { class: 'col' });
    g.append(svg('rect', { x: left + band * i, y: 0, width: band, height: base, fill: 'transparent' }));
    if (h) g.append(svg('path', { class: 'fill', d: `M${cx - w / 2} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` }));
    if (i === top) g.append(svg('text', { x: cx, y: y(it.value) - 4, 'text-anchor': 'middle', class: 'strong' }, num(it.value)));
    g.append(svg('text', { x: cx, y: base + 17, 'text-anchor': 'middle' }, band < 42 ? it.short ?? it.label : it.label));
    const show = () => tooltip(box, cx, [[num(it.value), unit], [it.tip, pct(it.value / total)]]);
    g.addEventListener('pointerenter', show);
    g.addEventListener('pointerdown', show);
    g.addEventListener('pointerleave', () => hide(box));
    s.append(g);
  });
  box.replaceChildren(s);
}

/* ---------- Tablolar ---------- */
function table(head, rows) {
  const t = el('table');
  const tr = (cells, tag) => { const r = el('tr'); r.append(...cells.map((c, i) => { const e = el(i ? tag : 'th', '', c); if (tag === 'td' && !i) e.scope = 'row'; return e; })); return r; };
  const h = el('thead');
  h.append(tr(head, 'th'));
  const b = el('tbody');
  b.append(...rows.map((r) => tr(r, 'td')));
  t.append(h, b);
  return t;
}
function gameTable(games) {
  $('game-table').replaceChildren(table(['Mod', 'Başlanan', 'Biten', 'Bitirme', 'Başarı'], games.map((g) => [
    g.name, num(g.started), num(g.ended), pct(g.finish), g.known !== null ? `${g.known.toLocaleString('tr', { maximumFractionDigits: 1 })} harf` : pct(g.win),
  ])));
}
function daily(rows) {
  $('day-table').replaceChildren(table(['Gün', 'Ziyaretçi', 'Yeni', 'Oynayan', 'Günlük', 'Sınırsız', 'Alfabe', 'Paylaşım', 'Üye'], [...rows].reverse().map(({ day, visit: v, play: p }) => [
    dayName(day), ...[v.u, v.n, p.any, p.daily_s, p.free_s, (p.abcd_s || 0) + (p.abcf_s || 0), p.share, p.signup].map((n) => num(n || 0)),
  ])));
}

/* ---------- Etiketli bağlantılar ---------- */
function links() {
  $('links').replaceChildren(...['whatsapp', 'instagram', 'tiktok', 'youtube', 'x', 'facebook'].map((s) => {
    const b = el('button', 'second', NAMES[s]);
    b.type = 'button';
    b.addEventListener('click', async () => {
      const url = `${SITE}?k=${s}`;
      try {
        await navigator.clipboard.writeText(url);
        $('link-note').textContent = `${NAMES[s]} bağlantısı kopyalandı: ${url}`;
      } catch { $('link-note').textContent = url; }
    });
    return b;
  }));
}

/* ---------- Kaynaklar ---------- */
export const live = (fb, db) => ({
  async day(day) {
    const [visit, play] = await Promise.all(['visits', 'plays'].map((n) => fb.getDoc(fb.doc(db, n, String(day)))));
    return { visit: visit.data() ?? {}, play: play.data() ?? {} };
  },
  players: async () => (await fb.getCount(fb.collection(db, 'players')).catch(() => null))?.data().count ?? null,
});

// Uydurma ama tutarlı sayılar: sayfa kurulumdan önce incelenebilsin.
export const example = () => ({
  async day(day) {
    const wave = (k) => 0.85 + 0.3 * Math.abs(Math.sin(day * 12.9898 + k * 78.233));
    const u = Math.max(4, Math.round((40 + 3.1 * (90 - (today - day))) * wave(1) * ((day + 2) % 7 > 4 ? 1.25 : 1) * (day === today ? 0.55 : 1)));
    const of = (share, k = 2) => Math.round(u * share * wave(k));
    const n = of(0.3);
    const daily = of(0.68, 3);
    const end = Math.round(daily * 0.9);
    const tries = [0.01, 0.07, 0.22, 0.29, 0.2, 0.11].map((x) => Math.round(end * x));
    const free = of(0.31, 4);
    const abcd = of(0.24, 5);
    const abcf = of(0.09, 6);
    return {
      visit: {
        v: Math.round(u * 1.6), u, n, c1: of(0.09, 7), c7: of(0.05, 8), c30: of(0.02, 9), m: of(0.2), tel: of(0.75), pc: of(0.2), app: of(0.06),
        s_dogrudan: of(0.34), s_whatsapp: of(0.21, 3), s_paylasim: of(0.16, 4), s_arama: of(0.12, 5), s_instagram: of(0.1, 6), s_diger: of(0.03),
        ...Object.fromEntries([0.05, 0.01, 0.06, 0.13, 0.15, 0.16, 0.2, 0.24].map((x, i) => [`h${i}`, of(x, i)])),
      },
      play: {
        any: of(0.78), sec: u * 380, daily_s: daily, daily_e: end, daily_w: tries.reduce((a, b) => a + b), ...Object.fromEntries(tries.map((x, i) => [`t${i + 1}`, x])),
        u_free: free, free_s: free * 3, free_e: Math.round(free * 2.6), free_w: Math.round(free * 2.3), abcd_s: abcd, abcd_e: Math.round(abcd * 0.8), abcd_k: Math.round(abcd * 0.8 * 14),
        u_abcf: abcf, abcf_s: Math.round(abcf * 1.5), abcf_e: abcf, abcf_k: abcf * 12, share: of(0.12), profile: of(0.2), league: of(0.25), signup: of(0.04), hard: of(0.05),
      },
    };
  },
  players: async () => 86,
});
