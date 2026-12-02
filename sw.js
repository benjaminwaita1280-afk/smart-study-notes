const CACHE_NAME = 'smart-study-notes-pwa-v1';
const ASSETS = [
  './',
  './index.html',
  './popup.js',
  './manifest.webmanifest',
  'icon128.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(smart-stdy-notes-pwa-v2).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
