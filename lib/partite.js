/* Partite: le partite in corso di tutti i giochi, per la pagina iniziale.

   Legge quello che ogni gioco tiene nel browser: le partite online (<mem>rooms e <mem>room-<id>, come
   lib/stanze.js), quella sullo stesso telefono (<mem>local) e quella contro il computer (<mem>bot).
   Per sapere a chi tocca carica il motore dei giochi che servono (solo quelli), e tiene aggiornate le
   partite online ascoltando gli stessi server MQTT dei giochi: legge e basta, non scrive niente.
   Le frasi («Era II · tocca a te», «Round 3 finito»...) sono le stesse delle liste dentro i giochi.

   Partite.avvia(base, fn)   base è la radice del sito (dove sta lib/); fn(lista) a ogni cambiamento
   Partite.lista()           l'ultima lista, già in ordine: prima quelle dove tocca a te
   Partite.togli(quali)      toglie dal browser le partite indicate ({cart, modo, id}), come «Togli» nei giochi;
                             torna le chiavi di prima, da passare a Partite.rimetti(...) per annullare
   Partite.riassumi(...)     (per i test) il riassunto di una partita */
(function (root) {
  'use strict';
  var ROMANI = ['', 'I', 'II', 'III'];
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var GIORNO = 24 * 3600 * 1000;

  function elenco(a) { return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1]; }
  function primo(x) { return Array.isArray(x) ? x : x >= 0 ? [x] : []; }
  function vincitori(g) {
    var r = g.result || {};
    if (Array.isArray(r.winners)) return r.winners;
    if (Array.isArray(r.champions)) return r.champions;
    return r.winner >= 0 ? [r.winner] : [];
  }

  /* per ogni gioco: memoria, argomento MQTT, script del motore, nome del motore, chi deve giocare, a che punto è */
  var DEF = {
    'gran-bazar': { mem: 'gb-', topic: 'granbazar/v1', js: ['motore.js'], K: 'GranBazar',
      chi: function (K, g) { return [g.turn]; }, fase: function (g) { return 'Manche ' + g.round; },
      attesa: function (g, io) { return io === 0 ? 'Manda il link al tuo amico' : 'Posto libero al tavolo'; } },
    sottozero: { mem: 'sz-', topic: 'sottozero/v1', js: ['motore.js'], K: 'Sottozero',
      chi: function (K, g) { return [g.turn]; }, fase: function (g) { return 'Round ' + g.round; } },
    piccante: { mem: 'pc-', topic: 'piccante/v1', js: ['motore.js'], K: 'Piccante',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return 'Round ' + g.round; } },
    diavolerie: { mem: 'dv-', topic: 'diavolerie/v1', js: ['motore.js'], K: 'Diavolerie',
      chi: function (K, g) { return [K.nextActor(g)]; }, fase: function (g) { return 'Turno ' + g.turnNo; } },
    'sette-stelle': { mem: 'ss-', topic: 'settestelle/v1', js: ['motore.js'], K: 'SetteStelle',
      chi: function (K, g) { return [K.nextActor(g)]; }, fase: function (g) { return 'Round ' + g.round; } },
    'polvere-e-piombo': { mem: 'pp-', topic: 'polvereepiombo/v1', js: ['motore.js'], K: 'Polvere',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return g.phase === 'scelta' ? 'Si scelgono i personaggi' : 'Turno ' + g.turnNo; },
      fine: function (g) { return { S: 'Hanno vinto Sceriffo e Vice', F: 'Hanno vinto i Fuorilegge', R: 'Ha vinto il Rinnegato' }[g.result && g.result.team] || ''; } },
    'stalla-matta': { mem: 'sm-', topic: 'stallamatta/v1', js: ['motore.js'], K: 'StallaMatta',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return 'Turno ' + g.turnNo; } },
    valanga: { mem: 'va-', topic: 'valanga/v1', js: ['motore.js'], K: 'Valanga',
      chi: function (K, g) { return [K.nextActor(g)]; } },
    visioni: { mem: 'vi-', topic: 'visioni/v1', js: ['motore.js'], K: 'Visioni',
      chi: function (K, g) { return K.attesi(g); },
      mio: function (g) { return g.fase === 'racconto' ? 'Sei il Narratore: racconta' : g.fase === 'scelta' ? 'Tocca a te: scegli la carta' : 'Tocca a te: vota'; },
      altri: function (g, n) { return g.fase === 'racconto' ? 'Racconta ' + n(g.narr) : g.fase === 'scelta' ? 'Si scelgono le carte' : g.fase === 'voto' ? 'Si vota' : 'Carte svelate'; } },
    cupole: { mem: 'cu-', topic: 'cupole/v1', js: ['motore.js'], K: 'Cupole',
      chi: function (K, g) { return [K.nextActor(g)]; } },
    'due-imperi': { mem: 'di-', topic: 'dueimperi/v1', js: ['carte.js', 'motore.js'], K: 'DueImperi',
      chi: function (K, g) { return [K.nextActor(g)]; },
      fase: function (g) { return g.fase === 'meraviglie' ? 'Meraviglie' : 'Era ' + ROMANI[g.eta]; } },
    ludo: { mem: 'lu-', topic: 'ludo/v1', js: ['motore.js'], K: 'Ludo',
      chi: function (K, g) { return [K.nextActor(g)]; } },
    // i giochi sulla TV (lib/tv.js): lo stato lo pubblica lo schermo, i telefoni lo ricordano come lib/stanze.js
    scarabocchi: { mem: 'sc-', topic: 'scarabocchi/v1', js: ['motore.js'], K: 'Scarabocchi',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return g.fase === 'spettacolo' ? 'Lo spettacolo' : 'Pagina ' + (g.giro + 1); },
      mio: function (g) { return g.fase === 'spettacolo' ? 'Tocca a te sfogliare' : 'Tocca a te'; } },
    sintonia: { mem: 'si-', topic: 'sintonia/v1', js: ['motore.js'], K: 'Sintonia',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return g.spareggio ? 'Spareggio' : 'Turno ' + g.round; } },
    agenti: { mem: 'ag-', topic: 'agenti/v1', js: ['motore.js'], K: 'Agenti',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return 'Tocca ai ' + (g.turno ? 'Gufi' : 'Volpi'); } },
    ultima: { mem: 'ul-', topic: 'ultima/v1', js: ['motore.js'], K: 'Ultima',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return 'Mano ' + g.mano; } },
    quizzone: { mem: 'qz-', topic: 'quizzone/v1', js: ['domande.js', 'motore.js'], K: 'Quizzone',
      chi: function (K, g) { return K.waitingFor(g); }, fase: function (g) { return 'Domanda ' + (g.k + 1) + ' di ' + g.lista.length; } }
  };

  /* il riassunto di una partita: modo 'online' | 'locale' | 'bot', io = il mio posto (-1 se non sono seduto) */
  function riassumi(c, K, g, modo, io) {
    var nomi = (g.seats || []).map(function (x, i) { return (x && x.name) || ('Giocatore ' + (i + 1)); });
    var n = function (i) { return nomi[i] || ('Giocatore ' + (i + 1)); };
    var r = { nomi: nomi, io: io, stato: '', fase: '', cta: 'Apri', tocca: false, attesa: false, fine: false, vinto: false };
    if (g.status === 'waiting') {
      r.attesa = true;
      r.stato = c.attesa ? c.attesa(g, io) : g.seats.length === 1 ? 'Aspetti chi si siede' : g.seats.length + ' giocatori al tavolo';
      if (io < 0) { r.cta = 'Siediti'; r.tocca = true; } else if (io === g.host) r.cta = 'Inizia';
      return r;
    }
    if (g.status === 'playing' || g.status === 'roundEnd') {
      r.fase = c.fase ? c.fase(g) : '';
      if (g.status === 'roundEnd') {
        r.stato = r.fase ? r.fase + ' finito' : 'Fine del round';
        if (/^Manche/.test(r.fase)) r.stato = r.fase + ' finita';
        r.fase = ''; r.cta = 'Continua';
        var prossimo = g.result && g.result.next;
        r.tocca = modo !== 'online' || prossimo == null || prossimo === io;
        return r;
      }
      var chi = primo(c.chi(K, g)).filter(function (i) { return i >= 0; });
      if (modo === 'locale') { r.cta = 'Gioca'; r.stato = chi.length ? 'Tocca a ' + elenco(chi.map(n)) : 'In corso'; }
      else if (io >= 0 && chi.indexOf(io) >= 0) { r.tocca = true; r.cta = 'Gioca'; r.stato = c.mio ? c.mio(g) : 'Tocca a te'; }
      else if (c.altri) r.stato = c.altri(g, n);
      else if (chi.length) r.stato = (chi.length === 1 ? 'Tocca a ' : 'Si aspetta ') + elenco(chi.map(n));
      else r.stato = r.fase ? r.fase + ' finito' : 'In corso';
      if (modo === 'bot' && !r.tocca && chi.length) r.cta = 'Apri';
      return r;
    }
    r.fine = true;
    var w = vincitori(g);
    r.vinto = io >= 0 && w.indexOf(io) >= 0 && w.length === 1;
    r.stato = (c.fine && c.fine(g)) || (w.length > 1 ? 'Pari' : r.vinto ? 'Hai vinto' : w.length ? 'Vince ' + n(w[0]) : 'Partita finita');
    return r;
  }

  /* ---------- lettura del browser ---------- */
  var LS = {
    get: function (k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* memoria piena o bloccata */ } },
    del: function (k) { try { root.localStorage.removeItem(k); } catch (e) { /* idem */ } }
  };
  function leggiJSON(k) { try { return JSON.parse(LS.get(k) || 'null'); } catch (e) { return null; } }
  function buona(s) { return !!(s && typeof s === 'object' && Array.isArray(s.seats) && typeof s.status === 'string'); }

  // tutte le partite salvate, ancora senza riassunto
  function trova() {
    var out = [];
    Object.keys(DEF).forEach(function (cart) {
      var c = DEF[cart], ids = leggiJSON(c.mem + 'rooms');
      (Array.isArray(ids) ? ids : []).forEach(function (id) {
        if (!/^[a-z0-9]{6,20}$/.test(id)) return;
        var s = leggiJSON(c.mem + 'room-' + id);
        if (buona(s)) out.push({ cart: cart, modo: 'online', id: id, s: s });
      });
      ['local', 'bot'].forEach(function (k) {
        var s = leggiJSON(c.mem + k);
        if (buona(s)) out.push({ cart: cart, modo: k === 'local' ? 'locale' : 'bot', id: k, s: s });
      });
    });
    return out;
  }

  var stato = { base: '', fn: null, voci: [], lista: [], motori: {}, mqtt: null, client: [] };

  function caricaScript(src) {
    return new Promise(function (ok) {
      var el = root.document.createElement('script');
      el.src = src; el.async = false;
      el.onload = function () { ok(true); }; el.onerror = function () { ok(false); };
      root.document.head.appendChild(el);
    });
  }
  // il motore di un gioco, caricato una volta sola
  function motore(cart) {
    var c = DEF[cart];
    if (root[c.K]) return Promise.resolve(root[c.K]);
    if (!stato.motori[cart]) {
      stato.motori[cart] = c.js.reduce(function (p, f) { return p.then(function () { return caricaScript(stato.base + cart + '/' + f); }); }, Promise.resolve())
        .then(function () { return root[c.K] || null; });
    }
    return stato.motori[cart];
  }

  function mioPosto(c, K, v) {
    if (v.modo === 'bot') return 0;
    if (v.modo === 'locale') return -1;
    var dev = LS.get(c.mem + 'device');
    try { return dev && K.seatOf ? K.seatOf(v.s, 'd:' + dev) : -1; } catch (e) { return -1; }
  }
  function link(v) { return v.cart + '/' + (v.modo === 'online' ? '#partita-' + v.id : v.modo === 'bot' ? '#computer' : '#locale'); }

  function ricalcola() {
    var adesso = Date.now(), out = [];
    stato.voci.forEach(function (v) {
      var c = DEF[v.cart], K = root[c.K];
      if (!K) return;
      var r;
      try { r = riassumi(c, K, v.s, v.modo, mioPosto(c, K, v)); } catch (e) { return; }
      var quando = +v.s.updatedAt || +v.s.createdAt || 0;
      // le partite finite restano un giorno, quelle online lasciate a metà due settimane
      if (r.fine && (!quando || adesso - quando > GIORNO)) return;
      if (v.modo === 'online' && !r.tocca && quando && adesso - quando > 14 * GIORNO) return;
      if (v.modo !== 'online' && r.attesa) return;
      r.cart = v.cart; r.modo = v.modo; r.id = v.id; r.link = link(v); r.quando = quando;
      out.push(r);
    });
    // prima le partite online dove ti aspettano, poi quelle col computer o sul telefono, poi le altre online, le sale d'attesa e le finite
    var peso = function (r) { return r.fine ? 4 : r.modo === 'online' ? (r.tocca ? 0 : r.attesa ? 3 : 2) : 1; };
    out.sort(function (a, b) { return peso(a) - peso(b) || (b.quando || 0) - (a.quando || 0); });
    stato.lista = out;
    if (stato.fn) { try { stato.fn(out); } catch (e) { if (root.console) console.error('Partite:', e); } }
  }

  /* ---------- aggiornamenti dai server (solo lettura) ---------- */
  function piuNuova(a, b) { if (!b) return true; if (a.v !== b.v) return a.v > b.v; return String(a.nonce || '') > String(b.nonce || ''); }
  function argomento(t) { return root.SALA ? root.SALA.argomento(t) : t; }
  function ascolta() {
    var online = stato.voci.filter(function (v) { return v.modo === 'online' && v.s.status !== 'gameOver'; });
    if (!online.length || stato.mqtt) return;
    stato.mqtt = 'avvio';
    var pronto = root.mqtt ? Promise.resolve(true) : caricaScript(stato.base + 'lib/mqtt.min.js');
    pronto.then(function () {
      var lib = root.mqtt;
      if (!lib || typeof lib.connect !== 'function') return;
      var mappa = {};
      online.forEach(function (v) { mappa[argomento(DEF[v.cart].topic) + '/' + v.id + '/state'] = v; });
      var q = null;
      try { q = new URLSearchParams(root.location.search).get('broker'); } catch (e) { q = null; }
      (q ? q.split(',').filter(Boolean) : BROKERS).forEach(function (url) {
        var cl;
        try { cl = lib.connect(url, { clientId: 'tv_' + Math.random().toString(36).slice(2, 12), clean: true, keepalive: 30, reconnectPeriod: 6000, connectTimeout: 10000, protocolVersion: 4, resubscribe: true }); }
        catch (e) { return; }
        cl.on('connect', function () { cl.subscribe(Object.keys(mappa), { qos: 1 }); });
        cl.on('error', function () { /* riprova da solo */ });
        cl.on('message', function (topic, payload) {
          var v = mappa[topic], d;
          if (!v || !payload || !payload.length) return;
          try { d = JSON.parse(payload.toString()); } catch (e) { return; }
          if (!buona(d) || typeof d.v !== 'number' || !piuNuova(d, v.s)) return;
          v.s = d;
          ricalcola();
        });
        stato.client.push(cl);
      });
    });
  }

  function avvia(base, fn) {
    stato.base = base || ''; stato.fn = fn;
    stato.voci = trova();
    var giochi = {};
    stato.voci.forEach(function (v) { giochi[v.cart] = 1; });
    ricalcola();
    Promise.all(Object.keys(giochi).map(motore)).then(function () { ricalcola(); ascolta(); });
  }
  // tornando alla pagina (indietro dal gioco, o da un'altra scheda) si rilegge il browser
  function rileggi() {
    var prima = {};
    stato.voci.forEach(function (v) { prima[v.cart + '|' + v.modo + '|' + v.id] = v.s; });
    stato.voci = trova().map(function (v) {
      var vecchio = prima[v.cart + '|' + v.modo + '|' + v.id];
      if (vecchio && v.modo === 'online' && !piuNuova(v.s, vecchio)) v.s = vecchio;   // dal server poteva essere già più nuova
      return v;
    });
    var giochi = {};
    stato.voci.forEach(function (v) { giochi[v.cart] = 1; });
    Promise.all(Object.keys(giochi).map(motore)).then(function () {
      ricalcola();
      if (stato.mqtt && stato.client.length) {   // se ci sono partite nuove, ci si iscrive anche a quelle
        stato.client.forEach(function (cl) { try { cl.end(true); } catch (e) { /* ok */ } });
        stato.client = []; stato.mqtt = null;
      }
      ascolta();
    });
  }

  /* ---------- cestinare: solo da questo browser (per gli altri la partita online continua) ---------- */
  function chiave(v) { return v.cart + '|' + v.modo + '|' + v.id; }
  function togli(quali) {
    var prima = {}, via = {};
    (quali || []).forEach(function (v) {
      var c = DEF[v.cart];
      if (!c) return;
      var k = v.modo === 'online' ? [c.mem + 'rooms', c.mem + 'room-' + v.id] : [c.mem + (v.modo === 'bot' ? 'bot' : 'local')];
      k.forEach(function (x) { if (!Object.prototype.hasOwnProperty.call(prima, x)) prima[x] = LS.get(x); });
      if (v.modo === 'online') {
        var ids = leggiJSON(c.mem + 'rooms');
        LS.set(c.mem + 'rooms', JSON.stringify((Array.isArray(ids) ? ids : []).filter(function (x) { return x !== v.id; })));
        LS.del(c.mem + 'room-' + v.id);
      } else LS.del(k[0]);
      via[chiave(v)] = 1;
    });
    stato.voci = stato.voci.filter(function (v) { return !via[chiave(v)]; });
    ricalcola();
    return prima;
  }
  function rimetti(prima) {
    Object.keys(prima || {}).forEach(function (k) { if (prima[k] == null) LS.del(k); else LS.set(k, prima[k]); });
    rileggi();
  }

  var api = { avvia: avvia, rileggi: rileggi, togli: togli, rimetti: rimetti, lista: function () { return stato.lista.slice(); }, riassumi: riassumi, DEF: DEF };
  root.Partite = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
