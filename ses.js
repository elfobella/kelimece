// Oyun sesleri: dosya indirmeden, tarayıcının kendisinde üretilir. Ayarlar'dan kapanır.
(function (root) {
  let ctx = null;
  let out = null;

  // İlk ses ancak dokunuştan sonra çıkabilir; bağlam o zaman kurulur.
  function wake() {
    if (!play.on || typeof AudioContext === 'undefined') return false;
    if (!ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* çalan müziği kesmesin */ }
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = 1.2;
      out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return true;
  }

  // Tek nota: hızlı giriş, yumuşak sönüş. to verilirse perde kayar.
  function note(c, dest, t, freq, { long = 0.18, vol = 0.2, type = 'sine', to } = {}) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + long);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + long + 0.02);
  }
  // Tınlayan vuruş: temel nota ve üst sesi.
  const bell = (c, d, t, f, vol = 0.2, long = 0.35) => {
    note(c, d, t, f, { vol, long });
    note(c, d, t, f * 3, { vol: vol * 0.18, long: long * 0.45 });
  };

  // Do majör beş ses; kombo büyüdükçe perde yükselir.
  const SCALE = [0, 2, 4, 7, 9];
  const step = (n) => 392 * 2 ** ((SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
  const SOUNDS = {
    key: (c, d, t) => note(c, d, t, 520, { long: 0.045, vol: 0.07, type: 'triangle', to: 380 }),
    back: (c, d, t) => note(c, d, t, 330, { long: 0.05, vol: 0.07, type: 'triangle', to: 240 }),
    absent: (c, d, t) => note(c, d, t, 196, { long: 0.1, vol: 0.12, type: 'triangle' }),
    present: (c, d, t) => bell(c, d, t, 440, 0.11, 0.2),
    correct: (c, d, t) => bell(c, d, t, 659, 0.13, 0.26),
    right(c, d, t, combo = 1) {
      const n = Math.min(combo - 1, 11);
      bell(c, d, t, step(n), 0.17);
      bell(c, d, t + 0.07, step(n + 2), 0.17, 0.4);
      if (combo >= 5 && combo % 5 === 0) [4, 6, 8].forEach((k, i) => bell(c, d, t + 0.15 + i * 0.06, step(Math.min(n, 6) + k - 1), 0.12, 0.5));
    },
    wrong(c, d, t) {
      note(c, d, t, 233, { long: 0.16, vol: 0.2, type: 'triangle' });
      note(c, d, t + 0.13, 175, { long: 0.28, vol: 0.2, type: 'triangle' });
    },
    pass: (c, d, t) => note(c, d, t, 420, { long: 0.1, vol: 0.1, to: 620 }),
    tick: (c, d, t) => note(c, d, t, 880, { long: 0.05, vol: 0.07 }),
    win: (c, d, t) => [0, 2, 3, 5, 7].forEach((k, i) => bell(c, d, t + i * 0.09, step(k), 0.15, 0.55)),
    lose: (c, d, t) => [330, 294, 247].forEach((f, i) => note(c, d, t + i * 0.16, f, { long: 0.32, vol: 0.15, type: 'triangle' })),
    badge: (c, d, t) => [5, 7, 9, 12].forEach((k, i) => bell(c, d, t + i * 0.07, step(k), 0.1, 0.5)),
  };

  function play(name, n) {
    if (!document.hidden && wake()) SOUNDS[name](ctx, out, ctx.currentTime + 0.005, n);
  }
  play.on = true;
  play.SOUNDS = SOUNDS;
  if (typeof document !== 'undefined') for (const e of ['pointerup', 'keydown']) document.addEventListener(e, () => { if (ctx) wake(); }, { passive: true });
  root.KelimeceSes = play;
})(globalThis);
