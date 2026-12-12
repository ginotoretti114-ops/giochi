// L'app di allenamento non sta più qui. Questo service worker sostituisce il suo: cancella la sua copia,
// si toglie da solo e riporta le pagine rimaste aperte alla pagina iniziale di Tavolata.
// I dati salvati nel browser (pplFit.v1) non li tocca. Si può cancellare dopo qualche settimana.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.indexOf('scheda-ppl-') === 0).map(k => caches.delete(k)));
    await self.clients.claim();
    const pagine = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    await Promise.all(pagine.map(p => p.navigate('/giochi/').catch(() => null)));
    await self.registration.unregister();
  })());
});
