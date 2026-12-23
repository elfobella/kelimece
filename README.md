# Kelimece

Türkçe kelime tahmin oyunu: beş harfli gizli kelimeyi altı denemede bul.

- **Günün kelimesi:** o gün herkeste aynı kelime, gece yarısı yenilenir. **Sınırsız:** istediğin kadar rastgele kelime.
- **Alfabe Turu:** 28 harf, 5 dakika; ipucundan o harfle başlayan kelimeyi bul, pas geç, tur dönünce ya da oklarla geri dönüp yeniden dene. Günün turu ve sınırsız antrenman.
- Türkçe Q klavye; ekrandan ya da fiziksel klavyeden. I/İ ayrımı doğru çalışır.
- Telefona uygun klavye: harfler dokunulduğu anda yazılır, tuş aralarında ölü bölge yoktur, **Tahmin et** en altta geniş bir düğmedir, Sil basılı tutulunca satırı temizler.
- Zor mod, yüksek karşıtlık (renk körlüğü), açık/koyu görünüm (otomatik ya da elle), istatistik ve seri, emojili sonuç kopyalama.
- Yarım kalan oyun tarayıcıda saklanır.
- Sıralama: bugün, bu hafta ve genel; günün kelimesinden 1 ile 6 arası puan.
- Puan ve başarımlar: her oyun XP kazandırır; seviye ve unvanlar, basamaklı 17 başarım, seri ve seri kalkanı.
- Süreli kampanya: gizli kelimeyi ilk bilen üç kişiye hediye. Örnek verilerle önizleme: adresin sonuna `?ornek` ekle.
- Anonim ölçüm: ziyaret, mod, bitirme, dönüş ve kaynak sayıları; yalnızca günlük toplamlar tutulur, Ayarlar'dan kapatılabilir. Önizleme: `yonetim.html?ornek`.
- Kelimece Artı: süreli ücretli üyelik (aylık 79 TL, yıllık 599 TL; kendiliğinden yenilenmez). 6 ve 7 harfli kelimeler, Üç Can (bitmeyen alfabe), geçmiş günler, sınırsız Alfabe antrenmanı, temalar ve sıralama rozeti. Her oyun bir kez ücretsiz denenir. Artı oyunları XP vermez; sıralama ve hediyede avantaj yoktur. Satış `arti-ayar.js` ile açılır; o zamana kadar antrenman herkese sınırsızdır.
- Alfabe Turu'nda kombo, oyun sesleri (Ayarlar'dan kapanır), dokununca açıklanan başarımlar.
- İsteğe bağlı üyelik: Google ya da e-posta ile giriş; istatistikler ve günün oyunu cihazlar arasında eşitlenir.

## Çalıştırma

Derleme ve bağımlılık yok: `index.html` dosyasını tarayıcıda aç. Statik dosya sunan her yerde (ör. GitHub Pages) yayımlanabilir.

Testler: `npm test`

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `game.js` | Kurallar: renklendirme, zor mod, günün kelimesi, istatistik |
| `app.js`, `style.css`, `index.html` | Arayüz |
| `alfabe.js`, `alfabe-ui.js` | Alfabe Turu kuralları ve ekranı |
| `account.js`, `sync.js` | Giriş ekranı ve hesapla eşitleme kuralları |
| `progress.js` | XP, seviye ve başarım kuralları (istatistiklerden hesaplanır, ayrıca saklanmaz) |
| `crest.js` | Unvana göre gelişen profil armaları |
| `profile.js` | Profil sayfası (seviye, arma, başarımlar, istatistik, hesap) ve bildirimler |
| `league.js`, `sample.js` | Sıralama ve kampanya arayüzü, örnek veriler |
| `yonetim.html`, `admin.js`, `analiz.js` | Yönetim: analiz paneli, kampanya oluşturma, kazananlar |
| `olcum.js`, `olcum-gonder.js` | Anonim sayaçların kuralları ve gönderimi. Yeni sayaç `firestore.rules`'a da eklenir |
| `nasil-oynanir.html`, `gizlilik.html`, `sayfa.css` | Arama motorlarının da okuduğu sayfalar |
| `manifest.webmanifest`, `sitemap.xml`, `img/` | Ana ekrana ekleme, site haritası, simge ve paylaşım görseli |
| `font/` | Outfit yazı tipi (SIL OFL 1.1), siteden yüklenir |
| `arti.js`, `tema.js`, `arti-ayar.js` | Kelimece Artı: kod kullanma, temalar, satış bağlantısı ve fiyat |
| `ses.js` | Tarayıcıda üretilen oyun sesleri |
| `words/alti.js`, `words/yedi.js` | 6 ve 7 harfli kelimeler, yalnızca gerekince yüklenir |
| `cloud.js` | Firebase bağlantısı |
| `firebase-config.js`, `firestore.rules` | Firebase ayarı ve veri erişim kuralları |
| `words/tr.js` | `answers` (cevap havuzu) ve `guesses` (kabul edilen diğer kelimeler) |
| `words/alfabe.js` | Alfabe Turu soruları (`cevap\|ipucu`), bu oyun için yazıldı |

Günün kelimesi `answers` sırasına göre gelir. Yeni cevapları **sona** ekle; araya eklemek ya da silmek sonraki günleri kaydırır.

## Üyelik kurulumu (Firebase)

`firebase-config.js` içindeki değer `null` iken giriş düğmesi gizlidir. Açmak için:

1. [Firebase konsolunda](https://console.firebase.google.com) ücretsiz (Spark) bir proje oluştur.
2. **Authentication → Sign-in method**: **Google** ve **Email/Password** yöntemlerini aç.
3. **Authentication → Settings → Authorized domains**: `elfobella.github.io` ekle.
4. **Firestore Database**: veritabanı oluştur, **Rules** sekmesine `firestore.rules` içeriğini yapıştırıp yayımla.
5. **Project settings → Your apps → Web**: uygulama ekle ve verilen `firebaseConfig` nesnesini `firebase-config.js` dosyasında `null` yerine koy.

`firebaseConfig` değerleri tarayıcıya zaten gönderilir, gizli değildir. Servis hesabı anahtarlarını (private key) bu depoya asla koyma.

## Kampanya

1. `firestore.rules` değiştiğinde içeriğini Firebase konsolunda **Firestore → Rules** sekmesine yapıştırıp yayımla. **Kodu yayına almadan önce** yapılmalı.
2. Oyunda giriş yapıp `yonetim.html` sayfasını aç; gösterilen kimlikle Firestore'da `admins` koleksiyonuna boş bir belge ekle.
3. Aynı sayfadan kampanyayı oluştur. Her kampanya yaklaşık 7.700 yazma kullanır; ücretsiz günlük sınır 20.000'dir.

Gizli kelime tarayıcıya gönderilmez. Tahmin önce sunucuya yazılır, renkleri ancak ondan sonra okunabilir; altı hakkı, süreyi ve kazanma anını `firestore.rules` denetler. Birden fazla hesap açan birini tamamen engellemez, hediyeyi vermeden önce kazananları kontrol et.

Sıralama puanları oyuncunun tarayıcısından gelir ve yalnızca üst sınırları denetlenir; hediye sıralamaya bağlanmamalı.

## Kelimece Artı

Sunucu olmadığı için ödeme dışarıda alınır, hak tek kullanımlık kodla açılır:

1. `firestore.rules` yayımlanır. Yönetim sayfasının **Artı** sekmesinden kod üretilir.
2. Ödeme sayfası açılınca `arti-ayar.js` içinde planların `link` alanı doldurulur; satış o zaman açılır ve ücretsiz antrenman günde bire iner.
3. Alıcıya kod ya da `?arti=KOD` bağlantısı gönderilir. Kod 30 ya da 365 gün verir, süren üyeliğe eklenir. İadede aynı sekmeden o kodun günleri geri alınır.

Kodun tek kez ve tek hesapta kullanılmasını, sıralama rozetini `firestore.rules` denetler. Oyunlar ve temalar tarayıcıda çalıştığı için teknik bilgisi olan biri kendi cihazında ücretsiz açabilir.

## Kelime kaynakları

- [nlptoolkit-dictionary](https://www.npmjs.com/package/nlptoolkit-dictionary) (ISC): kök kelimeler
- [dictionary-tr](https://www.npmjs.com/package/dictionary-tr) (MIT, © 2014 Harun Reşit Zafer): çekimli biçimlerin denetimi
- [wordfreq](https://github.com/rspeer/wordfreq) (veri: CC BY-SA 4.0): yaygın çekimli biçimler

Cevap havuzu bu kelimeler arasından elle seçildi.
