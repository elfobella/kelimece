// Seviye arması: her unvanda büyüyen bir lale. Filizle başlar, taçlı altın laleye varır.
// Aynı unvan içinde her seviye armanın altında bir nokta daha yakar, böylece her seviye fark edilir.
(function (root) {
  const P = typeof module !== 'undefined' ? require('./progress.js') : root.KelimeceProgress;

  // disk: arka plan, edge: çerçeve, dot: yanan nokta, banner/on: profil başlığı ve üstündeki yazı
  const LOOKS = [
    { disk: '#e3f5dc', edge: '#86c573', dot: '#2f7d32', banner: '#d3edca', on: '#17351a' },
    { disk: '#c9eedb', edge: '#2fa36b', dot: '#ffc533', banner: '#1f7a50', on: '#ffffff' },
    { disk: '#ffe1db', edge: '#ff5a47', dot: '#ffc533', banner: '#c2321f', on: '#ffffff' },
    { disk: '#fff0c4', edge: '#f2a900', dot: '#e8442f', banner: '#ffc533', on: '#2b1d00' },
    { disk: '#26349a', edge: '#7f90ff', dot: '#ffc533', banner: '#1b2570', on: '#ffffff' },
    { disk: '#0c5a63', edge: '#46cfd0', dot: '#ffe08a', banner: '#083f47', on: '#ffffff' },
    { disk: '#4c1a78', edge: '#ffc533', dot: '#ffffff', banner: '#33104f', on: '#ffffff' },
    { disk: '#a81d2c', edge: '#ffd257', dot: '#ffffff', banner: '#6d0f1e', on: '#ffffff' },
  ];
  const C = 60; // çizim 120 × 120
  const at = (angle, r) => [C + r * Math.sin(angle), C - r * Math.cos(angle)];
  const f = (n) => Math.round(n * 10) / 10;
  const star = (points, outer, inner, fill, cls = '') => {
    const p = Array.from({ length: points * 2 }, (_, i) => at((Math.PI * i) / points, i % 2 ? inner : outer).map(f).join(' '));
    return `<path ${cls && `class="${cls}" `}fill="${fill}" d="M${p.join('L')}Z"/>`;
  };
  const petals = (n, r, size, fill) => Array.from({ length: n }, (_, i) => {
    const [x, y] = at((2 * Math.PI * i) / n, r);
    return `<circle cx="${f(x)}" cy="${f(y)}" r="${size}" fill="${fill}"/>`;
  }).join('');
  const disk = (r, fill, stroke = '', w = 0) => `<circle cx="60" cy="60" r="${r}" fill="${fill}"${stroke && ` stroke="${stroke}" stroke-width="${w}"`}/>`;

  // Çerçeve: halka → çiçek → sekiz köşeli yıldız → güneş
  const FRAMES = [
    (c) => disk(46, c.disk, c.edge, 4),
    (c) => disk(50, c.edge) + disk(45, '#fff') + disk(42, c.disk),
    (c) => petals(8, 41, 14, c.edge) + disk(43, c.disk),
    (c) => petals(12, 44, 11, c.edge) + disk(46, '#fff') + disk(43, c.disk),
    (c) => star(8, 58, 44, c.edge) + star(8, 53, 40.5, c.banner) + disk(41, c.disk),
    (c) => star(8, 59, 45, c.edge) + star(8, 54, 41, '#fff') + star(8, 51, 39, c.banner) + disk(40, c.disk),
    (c) => star(16, 59, 48, c.edge) + disk(47, c.banner) + disk(42, c.disk, c.edge, 2),
    (c) => star(24, 59.5, 45, '#ff8a3c', 'rays') + star(12, 57, 46, c.edge) + disk(47, c.banner) + disk(42, c.disk, c.edge, 2.5),
  ];

  // Logodaki lale; (x, y) sapın dibi, s ölçek.
  const tulip = (x, y, s, { side = '#5468ff', petal = '#ff5a47', stem = '#2fa35c', tilt = 0, leaves = true } = {}) => `
    <g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s}) translate(-16 -36)">
      <path d="M16 20v16" stroke="${stem}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      ${leaves ? `<path fill="${stem}" d="M16 36c-7 0-10-4-10-10 6 1 10 4 10 10ZM16 36c7 0 10-4 10-10-6 1-10 4-10 10Z"/>` : ''}
      <path fill="${petal}" d="M16 2c5 5 6.5 10 5 19H11C9.5 12 11 7 16 2Z"/>
      <path fill="${side}" d="M5 6c6 1 10 6 11 16C9 23 4 17 5 6ZM27 6c-6 1-10 6-11 16 7 1 12-5 11-16Z"/>
    </g>`;
  const GOLD = { side: '#ffc533', petal: '#fff0b8', stem: '#8fe0a4' };
  const book = (y) => `<path fill="#fff" d="M60 ${y}c-6-5-15-6-24-5v13c9-1 18 0 24 5 6-5 15-6 24-5V${y - 5}c-9-1-18 0-24 5Z"/><path d="M60 ${y}v13" stroke="#0c5a63" stroke-width="2"/>`;
  const laurel = (fill) => [-1, 1].map((d) => Array.from({ length: 6 }, (_, i) => {
    const a = d * (2.75 - i * 0.36);
    const [x, y] = at(a, 34);
    return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="3" ry="6.5" fill="${fill}" transform="rotate(${f((a * 180) / Math.PI + d * 28)} ${f(x)} ${f(y)})"/>`;
  }).join('')).join('');
  const crown = '<path fill="#ffd257" stroke="#6d0f1e" stroke-width="1.5" stroke-linejoin="round" d="M43 25l-3-17 11 8 9-13 9 13 11-8-3 17Z"/><g fill="#ff5a47"><circle cx="60" cy="19" r="2.6"/><circle cx="50.5" cy="20.5" r="1.8"/><circle cx="69.5" cy="20.5" r="1.8"/></g>';
  const spark = (x, y, r) => `<path class="spark" fill="#ffe08a" d="M${x} ${y - r}l${r * 0.3} ${r * 0.7} ${r * 0.7} ${r * 0.3}-${r * 0.7} ${r * 0.3}-${r * 0.3} ${r * 0.7}-${r * 0.3}-${r * 0.7}-${r * 0.7}-${r * 0.3} ${r * 0.7}-${r * 0.3}Z"/>`;

  const PLANTS = [
    () => '<path d="M60 82V58" stroke="#2f7d32" stroke-width="5" stroke-linecap="round"/><path fill="#4caf50" d="M60 62c-2-13-11-18-23-17 1 12 10 18 23 17ZM60 57c1-11 9-17 21-17 0 11-8 18-21 17Z"/><path fill="#8d5a34" d="M38 84c5-7 39-7 44 0-6 5-38 5-44 0Z"/>',
    () => '<path d="M60 88V54" stroke="#1f7a50" stroke-width="4" stroke-linecap="round"/><path fill="#2fa36b" d="M60 87c-13 0-19-8-19-20 12 1 19 9 19 20ZM60 87c13 0 19-8 19-20-12 1-19 9-19 20Z"/><path fill="#ff8a78" d="M60 26c9 9 11 19 6 31H54c-5-12-3-22 6-31Z"/><path fill="#58b96f" d="M50 44c5 3 9 8 10 15-8 0-12-6-10-15ZM70 44c-5 3-9 8-10 15 8 0 12-6 10-15Z"/>',
    () => tulip(60, 91, 1.75),
    () => tulip(60, 92, 1.3, { tilt: -30, leaves: false, side: '#ff5a47', petal: '#ffb0a6' }) + tulip(60, 92, 1.3, { tilt: 30, leaves: false, side: '#ff5a47', petal: '#ffb0a6' }) + tulip(60, 92, 1.65),
    () => spark(36, 40, 6) + spark(85, 38, 7) + spark(78, 26, 4) + tulip(60, 91, 1.35, { tilt: -31, leaves: false, side: '#8fa0ff', petal: '#dfe4ff' }) + tulip(60, 91, 1.35, { tilt: 31, leaves: false, side: '#8fa0ff', petal: '#dfe4ff' }) + tulip(60, 91, 1.65, { side: '#ff5a47', petal: '#ffc533', stem: '#59d08a' }),
    () => tulip(60, 80, 1.2, { tilt: -36, leaves: false, side: '#46cfd0', petal: '#d9ffff', stem: '#59d08a' }) + tulip(60, 80, 1.2, { tilt: 36, leaves: false, side: '#46cfd0', petal: '#d9ffff', stem: '#59d08a' }) + tulip(60, 80, 1.5, { side: '#ff5a47', petal: '#ffe08a', stem: '#59d08a' }) + book(79),
    () => laurel('#ffc533') + tulip(60, 90, 1.6, GOLD),
    () => laurel('#ffd257') + tulip(60, 93, 1.5, GOLD) + crown + spark(33, 47, 5) + spark(87, 47, 5),
  ];

  const rankOf = (level) => P.TITLES.filter(([from]) => level >= from).length - 1;

  // Unvan içindeki ilerleme noktaları; son unvanda her 5 seviyede bir nokta.
  function dots(level, rank) {
    const from = P.TITLES[rank][0];
    const next = P.TITLES[rank + 1]?.[0];
    return next ? { all: next - from, lit: level - from + 1 } : { all: 12, lit: Math.min(12, 1 + Math.floor((level - from) / 5)) };
  }

  function crest(level) {
    const rank = rankOf(level);
    return `<svg class="crest" viewBox="0 0 120 120" aria-hidden="true">${FRAMES[rank](LOOKS[rank])}${PLANTS[rank]()}</svg>`;
  }

  // Sayılı küçük rozet de unvanla renk ve biçim değiştirir.
  const polygon = (points, inner) => `polygon(${Array.from({ length: points * 2 }, (_, i) => at((Math.PI * i) / points, (i % 2 ? inner : 1) * C).map((n) => `${f(n / 1.2)}%`).join(' ')).join(',')})`;
  const SHAPES = ['circle(50%)', 'circle(50%)', '', '', polygon(8, 0.8), polygon(8, 0.8), polygon(16, 0.87), polygon(16, 0.87)];
  function paintLevel(el, level) {
    const rank = rankOf(level);
    el.textContent = level;
    el.style.background = rank === 7 ? 'linear-gradient(#ffe07a, #ff9345)' : LOOKS[rank].edge;
    el.style.clipPath = SHAPES[rank]; // boşsa stil dosyasındaki altıgen
  }

  const api = { LOOKS, crest, rankOf, dots, paintLevel };
  if (typeof module !== 'undefined') module.exports = api;
  else root.KelimeceCrest = api;
})(globalThis);
