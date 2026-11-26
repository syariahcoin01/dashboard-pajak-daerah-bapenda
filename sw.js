/* Service worker — cache-first untuk seluruh aset aplikasi (offline penuh) */
const CACHE = 'bk-dashboard-v7';
const ASSETS = [
  './', './index.html', './manifest.webmanifest', './css/styles.css',
  './vendor/chart.umd.min.js', './vendor/chartjs-plugin-annotation.min.js', './vendor/xlsx.full.min.js',
  './data/workbook.js', './js/core.js', './js/clean.js', './js/pages-a.js', './js/pages-b.js', './js/pages-c.js', './js/voice.js', './js/anim.js', './js/pages-d.js', './js/pages-e.js', './js/pages-f.js', './js/glossary.js', './js/photos.js', './js/app.js',
  './img/logo-widyatama-si.png', './img/logo-widyatama-si-light.png', './img/logo-widyatama-emblem.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== PHOTO_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const PHOTO_CACHE = 'bk-photos-v1';
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // Foto Wikimedia Commons: cache-first, disimpan setelah pemuatan pertama → tampil saat offline
  if (/(^|\.)wikimedia\.org$/.test(u.hostname)) {
    e.respondWith(caches.open(PHOTO_CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request, { mode: 'no-cors' }).then(res => { try { c.put(e.request, res.clone()); } catch (err) { } return res; }).catch(() => new Response('', { status: 504 })))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
