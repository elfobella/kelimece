// 5-harfli-kelimeler.html sayfasını words/tr.js listesinden üretir: node araclar/kelimeler.js
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const words = require('../words/tr.js');
const sort = new Intl.Collator('tr').compare;
const up = (s) => s.toLocaleUpperCase('tr');
// Oyunda tahmin olarak geçer ama herkese açık listede gösterilmez.
const RUDE = new Set('amcam amına bokla boklu bokun dölle fahiş götlü götüm götün kahpe kavat penis piçin porno sekse seksi sıçıp sıçtı siken sikin sikiş sikme sikti taşak yarak yosma zenci'.split(' '));

function build() {
  const all = [...words.answers, ...words.guesses].map((w) => w.toLocaleLowerCase('tr')).filter((w) => !RUDE.has(w)).sort(sort);
  const groups = new Map();
  for (const w of all) groups.set(w[0], [...(groups.get(w[0]) ?? []), w]);
  const n = all.length.toLocaleString('tr');
  const title = '5 harfli kelimeler: Türkçe liste ve kelime bulucu';
  const about = `${n} tane 5 harfli Türkçe kelime, A’dan Z’ye. Bildiğin harfleri yaz, uyan kelimeleri gör. Wordle benzeri kelime oyunları için.`;
  const icon = fs.readFileSync(path.join(root, 'nasil-oynanir.html'), 'utf8').match(/<a class="home".*?<\/a>/s)[0];
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<title>${title} | Kelimece</title>
<meta name="description" content="${about}">
<link rel="canonical" href="https://elfobella.github.io/kelimece/5-harfli-kelimeler.html">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Kelimece">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:image" content="https://elfobella.github.io/kelimece/img/paylasim.png">
<link rel="icon" href="img/ikon-192.png">
<script>try { const g = JSON.parse(localStorage.getItem('kelimece:tr')).settings.look; if (g) document.documentElement.dataset.theme = g; } catch { /* ilk ziyaret */ }</script>
<link rel="preload" href="font/outfit-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css">
<link rel="stylesheet" href="sayfa.css">
</head>
<body>
<article>
${icon}
<h1>5 harfli kelimeler</h1>
<p class="lead">Kelimece’nin tahmin olarak kabul ettiği ${n} Türkçe kelime. Bildiğin harfleri yaz, liste daralsın.</p>
<form id="finder" onsubmit="return false">
<label>Yeri belli harfler<input id="at" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="K__E_"><small>Bilmediğin yere alt çizgi ya da boşluk koy.</small></label>
<label>İçinde olan harfler<input id="in" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AL"></label>
<label>İçinde olmayan harfler<input id="out" maxlength="29" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="RTS"></label>
<p id="found" role="status"></p>
</form>
<a class="primary play" href="./?oyun=daily">Günün kelimesini oyna</a>
<nav class="letters" aria-label="Harfe git">${[...groups.keys()].map((h) => `<a href="#${h}">${up(h)}</a>`).join('')}</nav>
${[...groups].map(([h, list]) => `<section class="words"><h2 id="${h}">${up(h)} ile başlayan 5 harfli kelimeler</h2>\n<p>${list.map((w) => `<span>${w}</span>`).join(' ')}</p></section>`).join('\n')}
<p><a href="nasil-oynanir.html">Kelimece nasıl oynanır, hangi kelimeyle başlamalı?</a></p>
</article>
<script>
(() => {
  const $ = (id) => document.getElementById(id);
  const low = (id) => $(id).value.toLocaleLowerCase('tr');
  const sections = [...document.querySelectorAll('.words')].map((el) => ({ el, items: [...el.querySelectorAll('span')] }));
  function draw() {
    const at = [...low('at')], has = [...low('in').replace(/[^a-zçğıöşü]/g, '')], out = [...low('out').replace(/[^a-zçğıöşü]/g, '')];
    const letter = /[a-zçğıöşü]/;
    const on = at.some((c) => letter.test(c)) || has.length || out.length;
    let total = 0;
    for (const { el, items } of sections) {
      let n = 0;
      for (const s of items) {
        const w = s.textContent;
        const rest = [...w];
        const ok = at.every((c, i) => !letter.test(c) || w[i] === c) && !out.some((c) => w.includes(c))
          && has.every((c) => { const i = rest.indexOf(c); if (i < 0) return false; rest.splice(i, 1); return true; });
        s.hidden = !ok;
        if (ok) n++;
      }
      el.hidden = !n;
      total += n;
    }
    document.querySelector('.letters').hidden = on;
    $('found').textContent = !on ? '' : total ? \`\${total.toLocaleString('tr')} kelime uyuyor\` : 'Uyan kelime yok. Harflerden birini sil.';
  }
  $('finder').addEventListener('input', draw);
  draw();
})();
</script>
</body>
</html>
`;
}
module.exports = { build };
if (require.main === module) fs.writeFileSync(path.join(root, '5-harfli-kelimeler.html'), build());
