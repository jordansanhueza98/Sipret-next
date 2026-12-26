/* SIPRET · service worker: deja la app abrir aunque no haya internet (los datos los guarda Firestore en el dispositivo).
   Estrategia: primero la red; si falla, la última copia guardada. */
const CACHE = 'sipret-app-v2';
const SDK = ['app', 'auth', 'firestore'].map(n => 'https://www.gstatic.com/firebasejs/10.14.1/firebase-' + n + '.js');
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => { })).then(() => caches.open(CACHE)).then(c => Promise.all(SDK.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // El código de Firebase tiene versión fija: se usa la copia guardada para que la app abra sin internet.
  if (req.method === 'GET' && SDK.includes(req.url)) {
    e.respondWith(caches.match(req.url).then(r => r || fetch(req).then(res => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.url, copy)); } return res; })));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;          // Firebase, fuentes, etc. no pasan por aquí
  if (/importar|\.rules$/.test(url.pathname)) return;                           // páginas de importación: siempre en línea
  e.respondWith(fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
});
