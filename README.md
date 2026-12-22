# Kelimece

Türkçe kelime tahmin oyunu: beş harfli gizli kelimeyi altı denemede bul.

- **Günün kelimesi:** o gün herkeste aynı kelime, gece yarısı yenilenir. **Sınırsız:** istediğin kadar rastgele kelime.
- Türkçe klavye; ekrandan ya da fiziksel klavyeden. I/İ ayrımı doğru çalışır.
- Telefona uygun klavye: harfler dokunulduğu anda yazılır, tuş aralarında ölü bölge yoktur, **Tahmin et** en altta geniş bir düğmedir, Sil basılı tutulunca satırı temizler.
- Zor mod, yüksek karşıtlık (renk körlüğü), açık/koyu tema, istatistik ve seri, emojili sonuç kopyalama.
- Yarım kalan oyun tarayıcıda saklanır.

## Çalıştırma

Derleme ve bağımlılık yok: `index.html` dosyasını tarayıcıda aç. Statik dosya sunan her yerde (ör. GitHub Pages) yayımlanabilir.

Testler: `npm test`

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `game.js` | Kurallar: renklendirme, zor mod, günün kelimesi, istatistik |
| `app.js`, `style.css`, `index.html` | Arayüz |
| `words/tr.js` | `answers` (cevap havuzu) ve `guesses` (kabul edilen diğer kelimeler) |

Günün kelimesi `answers` sırasına göre gelir. Yeni cevapları **sona** ekle; araya eklemek ya da silmek sonraki günleri kaydırır.

## Kelime kaynakları

- [nlptoolkit-dictionary](https://www.npmjs.com/package/nlptoolkit-dictionary) (ISC): kök kelimeler
- [dictionary-tr](https://www.npmjs.com/package/dictionary-tr) (MIT, © 2014 Harun Reşit Zafer): çekimli biçimlerin denetimi
- [wordfreq](https://github.com/rspeer/wordfreq) (veri: CC BY-SA 4.0): yaygın çekimli biçimler

Cevap havuzu bu kelimeler arasından elle seçildi.
