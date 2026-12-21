// Offline shell for SoundLikeIt web (own scope: this folder). Only same-origin GETs are cached; YouTube and everything cross-origin is never touched.
const VERSION = '1.3.0';
const CACHE = `soundlikeit-web-${VERSION}`;
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'css/app.css', 'js/main.js', 'js/dom.js', 'js/dsp.js', 'js/editor.js', 'js/mix.js', 'js/mixer.js', 'js/i18n.js', 'js/parse.js', 'js/player.js', 'js/store.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(req, c)); } return r; })).catch(() => caches.match('index.html')));
});
