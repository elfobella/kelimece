// Site dosyalarını uygulamanın www klasörüne kopyalar ve uygulama katmanını (uygulama.js) ekler.
const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, '..');
const www = path.join(__dirname, 'www');
// Yönetim, ölçüm raporu ve site haritası uygulamaya girmez.
const skip = new Set(['yonetim.html', '404.html', 'admin.js', 'analiz.js', 'sitemap.xml', 'manifest.webmanifest', 'README.md', '_config.yml', 'firestore.rules', 'package.json']);

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www);
for (const e of fs.readdirSync(site, { withFileTypes: true })) {
  if (skip.has(e.name) || e.name.startsWith('.')) continue;
  if (e.isFile() || ['img', 'font', 'words'].includes(e.name)) fs.cpSync(path.join(site, e.name), path.join(www, e.name), { recursive: true });
}
fs.copyFileSync(require.resolve('@capacitor/core/dist/capacitor.js'), path.join(www, 'capacitor.js'));
fs.copyFileSync(path.join(__dirname, 'uygulama.js'), path.join(www, 'uygulama.js'));

// Firebase uygulamanın içinde gelir; dışarıdan kod indirilmez.
fs.mkdirSync(path.join(www, 'firebase'));
const CDN = /https:\/\/www\.gstatic\.com\/firebasejs\/([\d.]+)\//g;
const cloud = path.join(www, 'cloud.js');
const wanted = [...fs.readFileSync(cloud, 'utf8').matchAll(CDN)][0]?.[1];
const base = path.dirname(require.resolve('firebase/package.json'));
if (wanted !== require('firebase/package.json').version) throw new Error(`cloud.js Firebase ${wanted} kullanıyor; mobil/package.json aynı olmalı`);
for (const n of ['app', 'auth', 'firestore-lite']) {
  const code = fs.readFileSync(path.join(base, `firebase-${n}.js`), 'utf8');
  fs.writeFileSync(path.join(www, 'firebase', `firebase-${n}.js`), code.replace(CDN, './'));
}
fs.writeFileSync(cloud, fs.readFileSync(cloud, 'utf8').replace(CDN, './firebase/'));

const page = path.join(www, 'index.html');
const html = fs.readFileSync(page, 'utf8');
const first = '<script src="words/tr.js"></script>';
if (html.split(first).length !== 2) throw new Error('index.html içinde ilk betik bulunamadı');
fs.writeFileSync(page, html.replace(first, `<script src="capacitor.js"></script>\n<script src="uygulama.js"></script>\n${first}`)
  .replace(/<link rel="manifest"[^>]*>\n?/, ''));
console.log('www hazır');
