const CACHE_NAME = 'smart-study-notes-pwa-v1';
const ASSETS = [
  './',
  './index.html',
  './popup.js',
  './manifest.webmanifest',
  './icons/icon128.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
