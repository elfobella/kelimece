// "N harfli kelimeler" sayfalarını words/ listelerinden üretir: node araclar/kelimeler.js
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const SITE = 'https://elfobella.github.io/kelimece/';
const LISTS = { 5: 'tr', 6: 'alti', 7: 'yedi' };
const EXAMPLE = { 5: ['K__E_', 'AL', 'RTS'], 6: ['K____R', 'AL', 'MTS'], 7: ['K_____K', 'AL', 'MTS'] };
const sort = new Intl.Collator('tr').compare;
const up = (s) => s.toLocaleUpperCase('tr');
// Oyunda tahmin olarak geçer ama herkese açık listede gösterilmez.
const RUDE = new Set(`amcam amına bokla boklu bokun dölle fahiş götlü götüm götün kahpe kavat penis piçin porno sekse seksi sıçıp sıçtı siken sikin sikiş sikme sikti taşak yarak yosma zenci
aşüfte boklan boklar boklaş bokluk bokuna bokunu fahişe götüme götümü götüne götünü ırzına kaltak kancık memesi orospu penisi piçler piçleş piçlik seksin sekste sıçmak sıçtık sıçtım sıçtın sikici sikmek siktir sürtük vajina yarrak
dölleme ibneler ibnelik ibnenin kahpece penisin piçleri pornocu pornosu puştluk seksten sıçarım sıçayım sikeyim sikimde sikiyor sikleme taşaklı tecavüz yosmaca`.split(/\s+/));

const crumbs = (name, file) => JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: 'Kelimece', item: SITE },
  { '@type': 'ListItem', position: 2, name, item: SITE + file },
] });

function build(size) {
  const words = require(`../words/${LISTS[size]}.js`);
  const all = [...new Set([...words.answers, ...words.guesses].map((w) => w.toLocaleLowerCase('tr')))].filter((w) => !RUDE.has(w)).sort(sort);
  const groups = new Map();
  for (const w of all) groups.set(w[0], [...(groups.get(w[0]) ?? []), w]);
  const n = all.length.toLocaleString('tr');
  const file = `${size}-harfli-kelimeler.html`;
  const name = `${size} harfli kelimeler`;
  const title = `${name}: Türkçe liste ve kelime bulucu`;
  const about = `${n} tane ${size} harfli Türkçe kelime, A’dan Z’ye. Bildiğin harfleri yaz, uyan kelimeleri gör. Wordle benzeri kelime oyunları için ücretsiz kelime bulucu.`;
  const icon = fs.readFileSync(path.join(root, 'nasil-oynanir.html'), 'utf8').match(/<a class="home".*?<\/a>/s)[0];
  const [at, has, out] = EXAMPLE[size];
  const field = (id, label, max, example, note = '') => `<label>${label}<input id="${id}" maxlength="${max}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${example}">${note}</label>`;
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="${about}">
<link rel="canonical" href="${SITE}${file}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Kelimece">
<meta property="og:url" content="${SITE}${file}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:image" content="${SITE}img/paylasim.png">
<script type="application/ld+json">${crumbs(name, file)}</script>
<link rel="icon" href="img/ikon-192.png">
<script>try { const g = JSON.parse(localStorage.getItem('kelimece:tr')).settings.look; if (g) document.documentElement.dataset.theme = g; } catch { /* ilk ziyaret */ }</script>
<link rel="preload" href="font/outfit-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="sayfa.css">
</head>
<body>
<article role="main">
${icon}
<h1>${name}</h1>
<p class="lead">${n} Türkçe kelime. Bildiğin harfleri yaz, liste daralsın.</p>
<form id="finder" onsubmit="return false">
${field('at', 'Yeri belli harfler', size, at, '<small>Bilmediğin yere alt çizgi ya da boşluk koy.</small>')}
${field('in', 'İçinde olan harfler', size, has)}
${field('out', 'İçinde olmayan harfler', 29, out)}
<p id="found" role="status"></p>
</form>
<a class="primary play" href="./?oyun=daily">Günün kelimesini oyna</a>
<nav class="letters" aria-label="Harfe git">${[...groups.keys()].map((h) => `<a href="#${h}">${up(h)}</a>`).join('')}</nav>
${[...groups].map(([h, list]) => `<section class="words"><h2 id="${h}">${up(h)} ile başlayan ${name}</h2>\n<p>${list.join(' ')}</p></section>`).join('\n')}
<h2>Daha fazlası</h2>
<ul>
${Object.keys(LISTS).filter((s) => +s !== size).map((s) => `<li><a href="${s}-harfli-kelimeler.html">${s} harfli kelimeler</a></li>`).join('\n')}
<li><a href="en-iyi-baslangic-kelimesi.html">En iyi başlangıç kelimesi</a></li>
<li><a href="nasil-oynanir.html">Kelimece nasıl oynanır?</a></li>
</ul>
</article>
<script src="bulucu.js"></script>
</body>
</html>
`;
}
module.exports = { build, sizes: Object.keys(LISTS).map(Number), crumbs };
if (require.main === module) for (const s of module.exports.sizes) fs.writeFileSync(path.join(root, `${s}-harfli-kelimeler.html`), build(s));
