// Scheda PPL: lavora anche senza connessione.
// Ogni volta che carichi una nuova versione dell'app, alza il numero qui sotto.
const CACHE = 'scheda-ppl-v4';
const FILES = [
  './', './index.html', './manifest.json',
  './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './bc-700.woff2', './b-400.woff2', './b-600.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // solo le copie vecchie di questa app: le cache di altri siti sullo stesso dominio non si toccano
      .then(keys => Promise.all(keys.filter(k => k.indexOf('scheda-ppl-') === 0 && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Risponde subito dalla cache (veloce anche con poco campo in palestra)
// e intanto, se c'e' rete, aggiorna la copia per la prossima apertura.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const key = req.mode === 'navigate' ? './index.html' : req;
      const hit = await cache.match(key, { ignoreSearch: true });
      const net = fetch(req).then(res => {
        if (res && res.ok) cache.put(key, res.clone());
        return res;
      }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      return res || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })
  );
});
