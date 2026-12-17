/* Steward service worker: cache the whole app on first load, then serve it offline.
   It only ever fetches the app's own files. Raise CACHE when any file changes. */
const CACHE = 'steward-v6';
const FILES = [
  './',
  './index.html',
  './styles.css',
  './content.js',
  './js/main.js',
  './js/sheet.js',
  './js/store.js',
  './js/ui.js',
  './js/art.js',
  './js/levelart.js',
  './js/views/home.js',
  './js/views/world.js',
  './js/views/level.js',
  './js/views/practice.js',
  './js/views/journey.js',
  './fonts/fraunces-latin.woff2',
  './fonts/inter-latin.woff2',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // links out are opened by the user, never fetched here
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return fetch(req);
    })
  );
});
