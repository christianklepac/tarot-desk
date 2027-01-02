// Network-first for the app's own files, so updates arrive on the next open;
// falls back to the cached copy when offline. The Apps Script is never cached.
// Requests skip the browser's HTTP cache (GitHub Pages caches files for 10 minutes).
// Card pictures never change, so they are cache-first in a cache of their own that
// outlives version bumps. A new deck goes in a new folder, not over the old files.
const CACHE = 'td-v2';
const PICS = 'td-img';
const SHELL = ['./', './index.html', './cards.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    // The sister apps share this web address, so clear only this app's old caches.
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('td-v') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/decks/')) {
    e.respondWith(caches.open(PICS).then(c => c.match(url.href).then(hit => hit || fetch(url.href).then(res => {
      if (res.ok) c.put(url.href, res.clone());
      return res;
    }))));
    return;
  }
  e.respondWith(
    fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r ||
        (e.request.mode === 'navigate' ? caches.open(CACHE).then(c => c.match('./index.html')) : Response.error())))
  );
});
