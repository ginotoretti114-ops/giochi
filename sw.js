/* Sala giochi come app: questo service worker tiene una copia delle pagine, degli script, delle immagini e dei
   caratteri già usati, così i giochi si aprono anche senza rete (contro il computer o sullo stesso telefono).
   Chiede sempre prima alla rete, così ogni modifica del sito arriva subito: la copia serve solo se la rete non
   risponde o ci mette troppo. Il gioco online (server MQTT) e gli account (Supabase) passano come sempre.
   Lo registra lib/ambiente.js, con la radice del sito (o del sito di prova) come ambito. */
'use strict';
var CACHE = 'sala-v1:' + self.registration.scope;
var CARATTERI = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
var ATTESA = 4000;   // dopo 4 secondi senza risposta dalla rete, se c'è una copia si usa quella

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  // le copie di versioni vecchie di questo service worker (stesso ambito, altro nome) si buttano
  e.waitUntil(caches.keys().then(function (nomi) {
    return Promise.all(nomi.filter(function (n) {
      return n.indexOf('sala-') === 0 && n !== CACHE && n.slice(n.indexOf(':') + 1) === self.registration.scope;
    }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

// le pagine del sito si copiano senza «?…» (link di accesso, prove); i caratteri di Google col loro indirizzo intero
function chiave(req) {
  var u = new URL(req.url);
  if (u.origin === self.location.origin) u.search = '';
  u.hash = '';
  return u.href;
}
function salva(req, res) {
  if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) {
    var copia = res.clone();
    caches.open(CACHE).then(function (c) { return c.put(chiave(req), copia); }).catch(function () { /* memoria piena: pazienza */ });
  }
  return res;
}
function copiaDi(req) { return caches.open(CACHE).then(function (c) { return c.match(chiave(req)); }); }

function primaRete(req) {
  return new Promise(function (ok, ko) {
    var fatto = false;
    var finisci = function (r) { if (!fatto) { fatto = true; ok(r); } };
    var timer = setTimeout(function () { copiaDi(req).then(function (r) { if (r) finisci(r); }); }, ATTESA);
    fetch(req).then(function (res) { clearTimeout(timer); finisci(salva(req, res)); }, function (err) {
      clearTimeout(timer);
      copiaDi(req).then(function (r) { if (fatto) return; if (r) finisci(r); else { fatto = true; ko(err); } });
    });
  });
}
function primaCopia(req) {   // i file dei caratteri non cambiano mai
  return copiaDi(req).then(function (r) { return r || fetch(req).then(function (res) { return salva(req, res); }); });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  var nostro = u.origin === self.location.origin && u.href.indexOf(self.registration.scope) === 0;
  if (!nostro && !CARATTERI.test(req.url)) return;
  e.respondWith(u.hostname === 'fonts.gstatic.com' ? primaCopia(req) : primaRete(req));
});
