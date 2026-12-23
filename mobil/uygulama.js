// Yalnızca telefon uygulamasında yüklenir: geri tuşu, paylaşma, titreşim, günlük hatırlatma.
// Mağaza kuralı: uygulama içinde dış ödeme ve kodla açma gösterilmez (style.css, .uygulama).
(function () {
  const C = globalThis.Capacitor;
  const plugin = (name) => C.registerPlugin(name);
  const App = plugin('App');
  const Share = plugin('Share');
  const Haptics = plugin('Haptics');
  const Notify = plugin('LocalNotifications');
  const KEY = 'kelimece:hatirlatma';
  const HOUR = 20;
  globalThis.KELIMECE_UYGULAMA = C.getPlatform();
  document.documentElement.classList.add('uygulama');

  // Android'de WebView paylaşmayı, iPhone'da titreşimi desteklemez.
  if (!navigator.share) {
    navigator.share = ({ text }) => Share.share({ text }).catch((e) => {
      throw /cancel/i.test(e.message) ? new DOMException(e.message, 'AbortError') : e;
    });
  }
  if (C.getPlatform() === 'ios') {
    navigator.vibrate = (p) => {
      (Array.isArray(p) ? Haptics.notification({ type: 'ERROR' }) : Haptics.impact({ style: p > 10 ? 'MEDIUM' : 'LIGHT' })).catch(() => {});
      return true;
    };
  }

  // Android geri tuşu: önce pencere kapanır, sonra ana sayfaya dönülür, ana sayfada uygulamadan çıkılır.
  App.addListener('backButton', ({ canGoBack }) => {
    const open = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (open) open.close();
    else if (document.documentElement.classList.contains('playing')) document.getElementById('go-home').click();
    else if (!document.getElementById('home') && canGoBack) history.back();
    else App.minimizeApp();
  });

  addEventListener('DOMContentLoaded', () => {
    const row = document.createElement('label');
    row.className = 'row';
    row.innerHTML = `<span><b>Günlük hatırlatma</b><small>Her akşam ${HOUR}.00’de yeni kelimeyi hatırlatır.</small></span><input type="checkbox" role="switch" id="set-remind">`;
    document.getElementById('set-count').closest('.row').before(row);
    const box = row.querySelector('input');
    box.checked = localStorage.getItem(KEY) === '1';
    box.addEventListener('change', async () => {
      const on = box.checked;
      box.disabled = true;
      try {
        if (on && (await Notify.requestPermissions()).display !== 'granted') {
          box.checked = false;
          return globalThis.KelimeceGame.toast('Bildirim izni kapalı. Telefonunun ayarlarından açabilirsin.', 3200);
        }
        if (on) {
          await Notify.schedule({ notifications: [{ id: 1, title: 'Günün kelimesi seni bekliyor', body: 'Altı denemede bulabilir misin?', schedule: { on: { hour: HOUR, minute: 0 } } }] });
        } else await Notify.cancel({ notifications: [{ id: 1 }] });
        localStorage.setItem(KEY, on ? '1' : '0');
      } catch (e) {
        console.warn(e);
        box.checked = !on;
      } finally {
        box.disabled = false;
      }
    });
  });
})();
