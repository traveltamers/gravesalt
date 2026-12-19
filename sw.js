// Play with no signal. Always asks the network first, so an update is never hidden by the cache.
const CACHE = 'gravesalt';
const FILES = ['./', 'style.css', 'assets/icon.svg', 'app.webmanifest',
  ...['audio', 'badgeart', 'badges', 'below', 'belowview', 'bot', 'charmart', 'charms', 'dares', 'deeds', 'engine', 'ghosts', 'hats', 'input', 'keepers', 'light', 'main', 'maze', 'moons', 'relicart', 'relics', 'rng', 'sprites', 'store', 'view'].map((f) => `src/${f}.js`),
  ...['IMFeENrm28P', 'IMFeENit28P', 'IMFeENsc28P', 'AveriaSerifLibre-Regular'].map((f) => `assets/fonts/${f}.ttf`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok) cache.put(e.request, fresh.clone());
      return fresh;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
