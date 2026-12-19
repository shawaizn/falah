/* Steward reader service worker: caches the reader and the whole book on first load,
   then serves everything offline. It only ever fetches the app's own files.
   Raise CACHE whenever a file changes (including a chapter). */
const CACHE = 'steward-book-v2';
const FILES = [
  "./",
  "./index.html",
  "./css/book.css",
  "./css/reader.css",
  "./js/reader/main.js",
  "./js/reader/store.js",
  "./js/reader/book.js",
  "./js/reader/paginator.js",
  "./js/reader/annotate.js",
  "./js/reader/epub.js",
  "./js/art.js",
  "./js/levelart.js",
  "./book/book.json",
  "./book/front/title.html",
  "./book/front/copyright.html",
  "./book/front/introduction.html",
  "./book/chapters/ch01.html",
  "./book/chapters/ch02.html",
  "./book/chapters/ch03.html",
  "./book/chapters/ch04.html",
  "./book/chapters/ch05.html",
  "./book/chapters/ch06.html",
  "./book/chapters/ch07.html",
  "./book/chapters/ch08.html",
  "./book/chapters/ch09.html",
  "./book/chapters/ch10.html",
  "./book/back/ladder.html",
  "./book/back/tricks.html",
  "./book/back/further.html",
  "./book/back/about.html",
  "./fonts/literata-latin.woff2",
  "./fonts/literata-italic-latin.woff2",
  "./fonts/fraunces-latin.woff2",
  "./fonts/inter-latin.woff2",
  "./fonts/atkinson-400.woff2",
  "./fonts/atkinson-700.woff2",
  "./fonts/atkinson-italic-400.woff2",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png"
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
  if (url.origin !== self.location.origin) return; // links out are opened by the reader, never fetched here
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return fetch(req);
    })
  );
});
