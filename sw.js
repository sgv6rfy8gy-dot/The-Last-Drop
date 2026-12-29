// Offline copy. Code is fetched fresh when there is a connection, so updates show at once; art and music come from the cache first.
const CACHE = 'the-last-drop-6';
const FILES = ['./', 'index.html', 'style.css', 'rules.js', 'game.js', 'pwa.js', 'manifest.webmanifest', ...['scene.webp', 'shelf.webp', 'tile.webp', 'pool.webp', 'drop.webp', 'atlas.webp', 'nova.webp', 'logo.webp', 'song.mp3', 'display.woff', 'body.woff', 'kana.woff', 'icon-192.png', 'icon-512.png'].map(f => 'assets/' + f)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('the-last-drop-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const code = e.request.mode === 'navigate' || /\.(js|css|html)$/.test(new URL(e.request.url).pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }), net = fetch(e.request, code ? { cache: 'no-cache' } : {}).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; });
    if (!hit) return net; net.catch(() => {});
    if (code) return Promise.race([net, new Promise(ok => setTimeout(ok, 3000, null))]).then(r => r && r.ok ? r : hit, () => hit);   // offline or slow: use the saved copy
    e.waitUntil(net.catch(() => {})); return hit;
  }));
});
