# Kelimece mobil

Capacitor ile Android ve iOS uygulaması. Oyunun dosyaları kök klasörden gelir; burada kopyası tutulmaz.

- `npm ci && npm run esitle`: siteyi `www/` içine hazırlar, Android ve iOS projelerine aktarır (Node 24).
- `cd android && ./gradlew assembleDebug`: telefona doğrudan kurulan deneme APK'sı.
- `cd android && ./gradlew bundleRelease`: Google Play'e yüklenecek AAB. Yüklemeden önce imzalanmalı; imza anahtarı bu depoya konmaz.
- iOS derlemesi Xcode (Mac) ister: `npx cap open ios`.

`uygulama.js` yalnızca uygulamada çalışır: geri tuşu, paylaşma, titreşim, günlük hatırlatma.
Mağaza kuralları gereği uygulamada dış ödeme, kodla açma ve Google ile giriş gösterilmez (`style.css`, `.uygulama`).
`cloud.js` içindeki Firebase sürümü değişirse `mobil/package.json` da aynı sürüme alınmalı.
