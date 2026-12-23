// Temaları uygular. Renkler style.css'te [data-tema]; satın alma ve kod arti.js'te.
(function () {
  const Game = globalThis.KelimeceGame;
  if (!Game) return;
  const { save } = Game;
  const THEMES = [['klasik', 'Klasik'], ['cini', 'Çini'], ['gece', 'Gece'], ['gul', 'Gül'], ['kahve', 'Kahve'], ['gazete', 'Gazete']];
  // Süresi dolan üyelik cihazda da kapanır; rekorlar ve seçilen tema durur.
  function lapse() {
    if (!save.plus || Date.now() < save.plusUntil) return false;
    save.plus = false;
    save.plusEnded = true;
    Game.persist();
    return true;
  }
  lapse();
  let trying = null; // satın almadan önce denenen tema; kaydedilmez
  const chosen = () => (save.plus && THEMES.some(([id]) => id === save.settings.theme) ? save.settings.theme : 'klasik');
  const current = () => trying ?? chosen();

  function apply() {
    const id = current();
    const root = document.documentElement;
    if (id === 'klasik') delete root.dataset.tema;
    else root.dataset.tema = id;
    for (const m of document.querySelectorAll('meta[name=theme-color]')) {
      m.dataset.klasik ??= m.content;
      // Tarayıcı çubuğu sayfanın zeminiyle aynı renkte olsun.
      m.content = id === 'klasik' ? m.dataset.klasik : getComputedStyle(document.body).backgroundColor;
    }
  }
  function pick(id) {
    if (save.plus) {
      trying = null;
      save.settings.theme = id;
      Game.persist();
    } else trying = id;
    apply();
  }
  function own(yes, until = null) {
    if (!!save.plus === yes && save.plusUntil === until) return false;
    save.plus = yes;
    save.plusUntil = until;
    if (yes) save.plusEnded = false;
    if (yes && trying) save.settings.theme = trying;
    trying = null;
    Game.persist();
    apply();
    return true;
  }
  const demo = globalThis.KELIMECE_DEMO === true || /[?&]ornek\b/.test(location.search);
  const selling = () => demo || Object.values(globalThis.KELIMECE_ARTI ?? {}).some((p) => p.link);
  const stopTrying = () => { trying = null; apply(); };

  apply();
  setInterval(() => { if (lapse()) { apply(); dispatchEvent(new Event('kelimece:arti-bitti')); } }, 30e3);
  addEventListener('kelimece:mode', apply); // çıkış yapılınca klasik temaya dönülür
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', apply);
  globalThis.KelimeceTema = { THEMES, demo, selling, current, pick, own, stopTrying };
})();
