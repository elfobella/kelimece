// "N harfli kelimeler" sayfalarındaki kelime bulucu. Kelimeler sayfanın kendisindedir; burada yalnızca süzülür.
(() => {
  const $ = (id) => document.getElementById(id);
  const letter = /[a-zçğıöşü]/;
  const low = (id) => [...$(id).value.toLocaleLowerCase('tr')];
  const only = (id) => low(id).filter((c) => letter.test(c));
  const sections = [...document.querySelectorAll('.words')].map((el) => {
    const p = el.querySelector('p');
    return { el, p, all: p.textContent.split(' ') };
  });
  function draw() {
    const at = low('at'), has = only('in'), out = only('out');
    const on = at.some((c) => letter.test(c)) || has.length > 0 || out.length > 0;
    const fits = (w) => {
      const rest = [...w];
      return at.every((c, i) => !letter.test(c) || w[i] === c) && !out.some((c) => w.includes(c))
        && has.every((c) => { const i = rest.indexOf(c); if (i < 0) return false; rest.splice(i, 1); return true; });
    };
    let total = 0;
    for (const { el, p, all } of sections) {
      const list = on ? all.filter(fits) : all;
      p.textContent = list.join(' ');
      el.hidden = !list.length;
      total += list.length;
    }
    document.querySelector('.letters').hidden = on;
    $('found').textContent = !on ? '' : total ? `${total.toLocaleString('tr')} kelime uyuyor` : 'Uyan kelime yok. Harflerden birini sil.';
  }
  $('finder').addEventListener('input', draw);
  draw();
})();
