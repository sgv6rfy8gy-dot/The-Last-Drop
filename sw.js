// Offline copy: answer from the cache at once, refresh it in the background for next time.
const CACHE = 'the-last-drop-5';
const FILES = ['./', 'index.html', 'style.css', 'rules.js', 'game.js', 'pwa.js', 'manifest.webmanifest', ...['scene.webp', 'shelf.webp', 'tile.webp', 'pool.webp', 'drop.webp', 'atlas.webp', 'nova.webp', 'logo.webp', 'song.mp3', 'display.woff', 'body.woff', 'kana.woff', 'icon-192.png', 'icon-512.png'].map(f => 'assets/' + f)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('the-last-drop-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }), net = fetch(e.request).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
