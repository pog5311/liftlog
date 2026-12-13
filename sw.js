/* Lift Log service worker: offline app shell. Bump VERSION when you change files. */
const VERSION = 'liftlog-v4';
const SHELL = ['./', './index.html', './style.css', './app.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.hostname === 'api.github.com') return; // never cache your data
  if (url.origin === location.origin) {
    // Cache first so the app opens instantly on weak gym signal; refresh the cached copy in the background.
    // cache: 'reload' / 'no-cache' skip the browser's own 10-minute HTTP cache (GitHub Pages sends max-age=600),
    // otherwise a new VERSION could be filled with the old files.
    const fresh = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return r; });
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fresh.catch(() => caches.match('./index.html'))));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; })));
  }
});
