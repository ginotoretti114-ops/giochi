/* TV: giochi sullo schermo grande coi telefoni come telecomandi (richiede lib/mqtt.min.js; il QR lib/qrcode.min.js).

   Lo schermo (TV, tablet o computer collegato alla TV) tiene la partita: crea la sala con un codice di 6 caratteri
   (Stanze.codice), mostra il QR del link <gioco>/#partita-<codice>, applica le regole del motore e pubblica lo stato
   intero come messaggio retained su <argomento>/<codice>/state, con `v` e `nonce` come lib/stanze.js (così anche
   «Le tue partite» lo legge). I telefoni non scrivono mai lo stato: ognuno ha la sua casella
   <argomento>/<codice>/in/<dispositivo>, un messaggio retained con la coda delle mosse non ancora applicate
   ({ q: [{ n, m }] }); lo schermo applica ogni mossa una volta sola e lo scrive in s.ack[dispositivo], gli errori in
   s.errori[dispositivo]. Per le cose veloci (la manopola, le emoji) c'è <argomento>/<codice>/live, non conservato;
   per i dati grandi (i disegni) <argomento>/<codice>/x/<nome>, retained. Nei server pubblici: solo nomi e partita.

   Il motore di ogni gioco (anche in Node per i test): APP, MIN, MAX, nuova({ id, ora }), entra(s, chiave, { nome, av }, ora),
   azione(s, posto, mossa, ora) -> { ok, state, error } (posto -1 = lo schermo), tempo(s, ora) -> nuovo stato o null,
   seatOf(s, chiave), waitingFor(s). Gli stati hanno seats [{ key, name, av }], host, status 'waiting'|'playing'|'gameOver',
   createdAt, result.

   TV.app(cfg) fa il resto della pagina: l'ingresso (schermo grande o codice), la sala d'attesa sulla TV col QR,
   l'ingresso e l'attesa sul telefono, i fogli delle regole, il profilo, le emoji che volano sulla TV. Il gioco dà:
   cfg.tv(s, c) e cfg.tel(s, c) per la partita, e se servono opzioniTel, attesaTel, salaTV, azioni, suoni, live, x,
   dopo, ogniTick, profilo, fase. c è il contesto: c.s, c.me, c.ui, c.manda(m), c.live(d), c.metti/prendi (dati grandi),
   c.ora() (l'orologio dello schermo), c.render(), e gli aiuti per disegnare (fig, nome, anello, barra, emo, podio...). */
(function (root) {
  'use strict';
  var doc = root.document;
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var ID_RE = /^[a-z0-9]{6,20}$/, DEV_RE = /^d[a-z0-9]{6,20}$/;
  // i colori dei giocatori: tenui, distinti tra loro, mai bianco o rosso acceso
  var COLORI = ['#e0886f', '#5fb88c', '#e6b85a', '#6b9fd8', '#b58ad0', '#4fbcbc', '#e597b8', '#a3c55a', '#de9a5c', '#8a98e6', '#cfae86', '#76c9ea'];
  var LS = {
    get: function (k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* niente memoria */ } },
    del: function (k) { try { root.localStorage.removeItem(k); } catch (e) { /* idem */ } }
  };
  function jget(k) { try { return JSON.parse(LS.get(k) || 'null'); } catch (e) { return null; } }
  function jset(k, v) { LS.set(k, JSON.stringify(v)); }
  function rnd36(n) { var o = ''; for (var i = 0; i < n; i++) o += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36)); return o; }
  function nonce() { return rnd36(10); }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clona(x) { return JSON.parse(JSON.stringify(x)); }
  function argomento(t) { return root.SALA && root.SALA.argomento ? root.SALA.argomento(t) : t; }
  function piuNuova(a, b) { if (!b) return true; if (a.v !== b.v) return a.v > b.v; return String(a.nonce || '') > String(b.nonce || ''); }
  function codiceNuovo() { return root.Stanze && root.Stanze.codice ? root.Stanze.codice() : rnd36(6); }
  function mostraCodice(id) { return String(id || '').toUpperCase().replace(/(.{3})(?=.)/g, '$1 '); }
  function leggiCodice(t) {
    if (root.Stanze && root.Stanze.leggiCodice) return root.Stanze.leggiCodice(t);
    t = String(t || '').trim();
    var m = /#partita-([a-z0-9]{6,20})/i.exec(t);
    if (m) return m[1].toLowerCase();
    t = t.toLowerCase().replace(/[\s\-_.·]/g, '');
    return ID_RE.test(t) ? t : null;
  }

  /* ---------- rete: gli stessi due server pubblici degli altri giochi, insieme ---------- */
  function Rete(o) {
    var links = [], stato = 'connecting', everUp = false, filtri = {};
    function cambia(x) { if (x !== stato) { stato = x; if (o.quandoStato) o.quandoStato(x); } }
    function ricalcola() {
      var up = links.some(function (l) { return l.up; });
      if (up) everUp = true;
      cambia(up ? 'up' : ((everUp || stato === 'down') ? 'down' : 'connecting'));
    }
    function servitori() {
      var q = null;
      try { q = new URLSearchParams(root.location.search).get('broker'); } catch (e) { q = null; }
      return q ? q.split(',').filter(Boolean) : BROKERS;
    }
    function avvia() {
      var lib = root.mqtt;
      if (!lib || typeof lib.connect !== 'function') { cambia('off'); return; }
      servitori().forEach(function (url) {
        var l = { up: false, client: null };
        try {
          l.client = lib.connect(url, { clientId: 'tv_' + rnd36(10), clean: true, keepalive: 30, reconnectPeriod: 3000, connectTimeout: 10000, protocolVersion: 4, resubscribe: false });
        } catch (e) { return; }
        l.client.on('connect', function () {
          l.up = true;
          var f = Object.keys(filtri);
          if (f.length) { try { l.client.subscribe(f, { qos: 1 }); } catch (e) { /* ok */ } }
          ricalcola();
          if (o.quandoSu) o.quandoSu();
        });
        var giu = function () { if (l.up) { l.up = false; ricalcola(); } };
        l.client.on('close', giu);
        l.client.on('offline', giu);
        l.client.on('error', function () { /* il client riprova da solo */ });
        l.client.on('message', function (t, p) {
          if (!p || !p.length) return;
          var d;
          try { d = JSON.parse(p.toString()); } catch (e) { return; }
          o.quandoMessaggio(t, d);
        });
        links.push(l);
      });
      if (!links.length) { cambia('off'); return; }
      setTimeout(function () { if (stato === 'connecting') cambia('down'); }, 12000);
    }
    function iscrivi(f) {
      if (filtri[f]) return;
      filtri[f] = 1;
      links.forEach(function (l) { if (l.up) { try { l.client.subscribe(f, { qos: 1 }); } catch (e) { /* ok */ } } });
    }
    function disiscrivi(f) {
      if (!filtri[f]) return;
      delete filtri[f];
      links.forEach(function (l) { if (l.up) { try { l.client.unsubscribe(f); } catch (e) { /* ok */ } } });
    }
    function manda(t, testo, retain, qos) {
      var n = 0;
      links.forEach(function (l) { if (l.up) { try { l.client.publish(t, testo, { qos: qos == null ? 1 : qos, retain: !!retain }); n++; } catch (e) { /* ok */ } } });
      return n;
    }
    function chiudi() { links.forEach(function (l) { try { l.client.end(true); } catch (e) { /* ok */ } }); links = []; }
    return { avvia: avvia, iscrivi: iscrivi, disiscrivi: disiscrivi, manda: manda, chiudi: chiudi, stato: function () { return stato; } };
  }
  // i doppioni (lo stesso messaggio arriva da due server): si ricordano le ultime chiavi viste
  function Visti(max) {
    var set = {}, ord = [];
    return function (k) {
      if (!k || set[k]) return false;
      set[k] = 1; ord.push(k);
      if (ord.length > max) delete set[ord.shift()];
      return true;
    };
  }

  /* ---------- lo schermo: tiene la partita ---------- */
  function schermo(o) {
    var M = o.motore, base = argomento(o.argomento), mem = o.memoria;
    function valida(d) { return !!(d && typeof d === 'object' && d.app === M.APP && Array.isArray(d.seats)); }
    var sv = jget(mem + 'tv') || {};
    var id = ID_RE.test(sv.id || '') ? sv.id : null;
    var s = id && valida(sv.s) && sv.s.id === id ? sv.s : null;
    var rete = null, timerFlush = null, x = {}, nuovo = Visti(300), pubblicato = s;
    function T(i, suff) { return base + '/' + i + '/' + suff; }
    function TR(i) { return argomento('tavolata/v1/' + o.cartella + '/' + i + '/reazioni'); }
    function filtri(i) { return [T(i, 'in/+'), T(i, 'live'), T(i, 'x/+'), TR(i)]; }
    function salva() { jset(mem + 'tv', { id: id, s: s }); }
    function meta(t, da) {
      t.app = M.APP; t.id = id; t.v = da.v || 0;
      t.ack = clona(da.ack || {}); t.errori = clona(da.errori || {});
      return t;
    }
    function flush() {
      timerFlush = null;
      if (!s) return;
      s.v = (s.v || 0) + 1; s.nonce = nonce(); s.ora = Date.now();
      salva();
      if (rete) rete.manda(T(id, 'state'), JSON.stringify(s), true, 1);
      var prima = pubblicato;
      pubblicato = s;
      if (o.quandoCambia) o.quandoCambia(s, prima);
    }
    function segna() { if (!timerFlush) timerFlush = setTimeout(flush, 25); }
    function nuova() {
      var vecchio = id;
      id = codiceNuovo();
      s = meta(M.nuova({ id: id, ora: Date.now() }), {});
      x = {};
      if (rete) {
        if (vecchio) filtri(vecchio).forEach(rete.disiscrivi);
        filtri(id).forEach(rete.iscrivi);
      }
      segna();
    }
    function ingresso(dev, d) {
      if (!s || !d || !Array.isArray(d.q)) return;
      var t = s, cambiato = false;
      d.q.filter(function (it) { return it && typeof it.n === 'number' && isFinite(it.n); }).sort(function (a, b) { return a.n - b.n; }).forEach(function (it) {
        if (it.n <= ((t.ack || {})[dev] || 0)) return;
        if (!cambiato) { t = clona(t); cambiato = true; }
        var m = it.m && typeof it.m === 'object' ? it.m : {}, chiave = 'd:' + dev, r;
        try {
          if (m.type === 'entra') r = M.entra(t, chiave, m, Date.now());
          else {
            var p = M.seatOf(t, chiave);
            r = p < 0 ? { ok: false, error: 'Non sei in questa partita.' } : M.azione(t, p, m, Date.now());
          }
        } catch (e) { r = { ok: false, error: 'Mossa non valida.' }; if (root.console) console.error(e); }
        if (r && r.ok) { t = meta(r.state, t); delete t.errori[dev]; }
        else t.errori[dev] = { n: it.n, e: String((r && r.error) || 'Mossa non valida.').slice(0, 140) };
        t.ack[dev] = it.n;
      });
      if (cambiato) { s = t; segna(); }
    }
    function reazione(m) {
      var A = root.Avatar;
      if (!A || !A.mostra || !m || typeof m.k !== 'string' || !nuovo('r:' + m.k)) return;
      if (typeof m.t === 'number' && Math.abs(Date.now() - m.t) > 120000) return;
      var re = (A.REAZIONI || []).filter(function (r) { return r.id === m.r; })[0];
      if (!re) return;
      var nome = s && s.seats[m.p] && s.seats[m.p].name ? s.seats[m.p].name : (typeof m.n === 'string' ? m.n.slice(0, 24) : 'Giocatore');
      A.mostra(A.pulisci(m.d), re, nome);
    }
    function arriva(t, d) {
      if (!id) return;
      var pre = base + '/' + id + '/';
      if (t.indexOf(pre + 'in/') === 0) { var dev = t.slice(pre.length + 3); if (DEV_RE.test(dev)) ingresso(dev, d); }
      else if (t === pre + 'live') { if (d && typeof d === 'object' && nuovo('l:' + d.k) && o.quandoLive) o.quandoLive(d); }
      else if (t.indexOf(pre + 'x/') === 0) { var nome = t.slice(pre.length + 2); x[nome] = d; if (o.quandoX) o.quandoX(nome, d); }
      else if (t === TR(id)) reazione(d);
    }
    function tick() {
      if (!s || !M.tempo) return;
      var r = null;
      try { r = M.tempo(s, Date.now()); } catch (e) { if (root.console) console.error(e); }
      if (r) { s = meta(r, s); segna(); }
    }
    function avvia() {
      if (!id || !s) nuova();
      rete = Rete({
        quandoMessaggio: arriva, quandoStato: o.quandoRete,
        quandoSu: function () { if (s) rete.manda(T(id, 'state'), JSON.stringify(s), true, 1); }
      });
      filtri(id).forEach(rete.iscrivi);
      rete.avvia();
      setInterval(tick, 250);
      if (s && !timerFlush && o.quandoCambia) o.quandoCambia(s, null);
    }
    return {
      avvia: avvia, nuova: nuova,
      stato: function () { return s; }, id: function () { return id; },
      // una mossa fatta sullo schermo (col telecomando della TV o col mouse): posto -1
      azione: function (m) {
        if (!s) return { ok: false, error: 'Nessuna partita.' };
        var r;
        try { r = M.azione(clona(s), -1, m, Date.now()); } catch (e) { r = { ok: false, error: 'Mossa non valida.' }; }
        if (r && r.ok) { s = meta(r.state, s); segna(); }
        return r;
      },
      live: function (d) { if (rete) { d.k = nonce(); d.d = 'tv'; rete.manda(T(id, 'live'), JSON.stringify(d), false, 0); } },
      prendi: function (nome) { return x[nome] || null; },
      rete: function () { return rete ? rete.stato() : 'connecting'; },
      chiudi: function () { if (rete) rete.chiudi(); }
    };
  }

  /* ---------- il telefono: manda le mosse, guarda lo stato ---------- */
  function telefono(o) {
    var M = o.motore, base = argomento(o.argomento), mem = o.memoria, id = o.id;
    function valida(d) { return !!(d && typeof d === 'object' && d.app === M.APP && Array.isArray(d.seats)); }
    var dev = LS.get(mem + 'device');
    if (!DEV_RE.test(dev || '')) { dev = 'd' + rnd36(14); LS.set(mem + 'device', dev); }
    var chiave = 'd:' + dev;
    var coda = jget(mem + 'coda-' + id);
    if (!coda || !Array.isArray(coda.q) || typeof coda.n !== 'number') coda = { n: 0, q: [] };
    var s = jget(mem + 'room-' + id);
    if (!valida(s) || s.id !== id) s = null;
    var delta = 0, rete = null, x = {}, timerRip = null, nuovo = Visti(200);
    function T(suff) { return base + '/' + id + '/' + suff; }
    function posto() { if (!s) return -1; for (var i = 0; i < s.seats.length; i++) if (s.seats[i] && s.seats[i].key === chiave) return i; return -1; }
    function salvaCoda() { jset(mem + 'coda-' + id, coda); }
    function mandaCoda() { if (rete) rete.manda(T('in/' + dev), JSON.stringify({ q: coda.q }), true, 1); }
    function ripeti() {
      clearTimeout(timerRip);
      if (coda.q.length) timerRip = setTimeout(function () { mandaCoda(); ripeti(); }, 4000);
    }
    function invia(m) {
      var ack = s && s.ack ? (s.ack[dev] || 0) : 0;
      coda.n = Math.max(coda.n, ack) + 1;
      coda.q.push({ n: coda.n, m: m });
      if (coda.q.length > 40) coda.q = coda.q.slice(-40);
      salvaCoda(); mandaCoda(); ripeti();
      return coda.n;
    }
    // per «Le tue partite» (lib/partite.js): le partite dove sei seduto, come lib/stanze.js
    function ricorda() {
      jset(mem + 'room-' + id, s);
      var ids = jget(mem + 'rooms');
      ids = Array.isArray(ids) ? ids.filter(function (z) { return z !== id; }) : [];
      ids.unshift(id);
      jset(mem + 'rooms', ids.slice(0, 30));
    }
    function arriva(t, d) {
      if (t === T('state')) {
        if (!valida(d) || d.id !== id || (s && !piuNuova(d, s))) return;
        var prima = s;
        s = d;
        delta = Date.now() - (typeof d.ora === 'number' ? d.ora : Date.now());
        var ack = (s.ack || {})[dev] || 0, n0 = coda.q.length;
        coda.q = coda.q.filter(function (it) { return it.n > ack; });
        if (coda.n < ack) coda.n = ack;
        if (coda.q.length !== n0) { salvaCoda(); mandaCoda(); }
        if (!coda.q.length) clearTimeout(timerRip);
        if (posto() >= 0) ricorda();
        if (o.quandoCambia) o.quandoCambia(s, prima);
      } else if (t === T('live')) {
        if (d && typeof d === 'object' && d.d !== dev && nuovo(d.k) && o.quandoLive) o.quandoLive(d);
      } else if (t.indexOf(T('x/')) === 0) {
        var nome = t.slice(T('x/').length);
        x[nome] = d;
        if (o.quandoX) o.quandoX(nome, d);
      }
    }
    function avvia() {
      rete = Rete({ quandoMessaggio: arriva, quandoStato: o.quandoRete, quandoSu: function () { if (coda.q.length) mandaCoda(); } });
      rete.iscrivi(T('state'));
      rete.iscrivi(T('live'));
      rete.avvia();
      ripeti();
    }
    return {
      avvia: avvia, invia: invia, posto: posto, dev: dev, chiave: chiave,
      stato: function () { return s; },
      ora: function () { return Date.now() - delta; },
      inAttesa: function () { return coda.q.length; },
      live: function (d) { if (rete) { d.k = nonce(); d.d = dev; d.p = posto(); rete.manda(T('live'), JSON.stringify(d), false, 0); } },
      metti: function (nome, dati) { x[nome] = dati; if (rete) return rete.manda(T('x/' + nome), JSON.stringify(dati), true, 1); return 0; },
      prendi: function (nome) { if (rete) rete.iscrivi(T('x/' + nome)); return x[nome] || null; },
      rete: function () { return rete ? rete.stato() : 'connecting'; },
      chiudi: function () { clearTimeout(timerRip); if (rete) rete.chiudi(); }
    };
  }

  /* ---------- il QR: moduli tondi, angoli arrotondati, sempre scuro su chiaro ---------- */
  function qrSVG(testo, opz) {
    var Q = root.qrcode;
    if (!Q) return '';
    opz = opz || {};
    var q;
    try { q = Q(0, 'M'); q.addData(testo); q.make(); } catch (e) { return ''; }
    var n = q.getModuleCount(), m = opz.margine == null ? 2 : opz.margine, col = opz.colore || '#131833', d = '';
    function occhio(r, c) { return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7); }
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c) && !occhio(r, c)) d += 'M' + (c + .33) + ' ' + (r + .04) + 'h.34a.29 .29 0 0 1 .29 .29v.34a.29 .29 0 0 1 -.29 .29h-.34a.29 .29 0 0 1 -.29 -.29v-.34a.29 .29 0 0 1 .29 -.29z';
    var h = '<svg viewBox="' + (-m) + ' ' + (-m) + ' ' + (n + 2 * m) + ' ' + (n + 2 * m) + '" role="img" aria-label="QR della partita">' +
      '<path d="' + d + '" fill="' + col + '"/>';
    [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
      h += '<rect x="' + (p[1] + .5) + '" y="' + (p[0] + .5) + '" width="6" height="6" rx="1.7" fill="none" stroke="' + col + '" stroke-width="1"/>' +
        '<rect x="' + (p[1] + 2) + '" y="' + (p[0] + 2) + '" width="3" height="3" rx=".9" fill="' + col + '"/>';
    });
    return h + '</svg>';
  }

  /* ---------- la pagina: ingresso, schermo grande, telefono ---------- */
  function app(cfg) {
    var M = cfg.motore, mem = cfg.memoria;
    var S = root.Suoni || { tema: function () {}, effetto: function () {}, sequenza: function () {}, bottone: function () { return ''; } };
    var $app = doc.getElementById('app'), $layer = doc.getElementById('layer');
    var ui = { route: '', id: null, online: 'connecting', nome: LS.get(mem + 'name') || '', codice: '', codiceErr: '', sheet: null, ultimo: '', layer: null, manca: false, errVisto: 0 };
    var tv = null, tel = null, timerManca = null, wake = null;
    var c = {
      modo: '', s: null, me: -1, ui: {}, cfg: cfg, esc: esc, COLORI: COLORI,
      render: function () { render(); },
      ora: function () { return tel ? tel.ora() : Date.now(); },
      manda: function (m) {
        if (tel) { tel.invia(m); return true; }
        if (tv) { var r = tv.azione(m); if (r && !r.ok && r.error) avviso(r.error); return r && r.ok; }
        return false;
      },
      live: function (d) { if (tel) tel.live(d); else if (tv) tv.live(d); },
      metti: function (nome, dati) { return tel ? tel.metti(nome, dati) : 0; },
      prendi: function (nome) { return tel ? tel.prendi(nome) : tv ? tv.prendi(nome) : null; },
      effetto: function (n) { S.effetto(n); },
      sequenza: function (a, g) { S.sequenza(a, g == null ? 0.15 : g); },
      vibra: function (ms) { try { if (root.navigator.vibrate) root.navigator.vibrate(ms || 40); } catch (e) { /* ok */ } }
    };
    // aiuti per disegnare. Le animazioni d'entrata ripartono da dove erano anche se la pagina si ridisegna:
    // c.dal(chiave) dice da quanti secondi la cosa è sullo schermo, c.anim(chiave, ritardo) dà l'animation-delay giusto
    c.visto = {};
    c.dal = function (k) { var t = c.visto[k]; if (!t) t = c.visto[k] = Date.now(); return (Date.now() - t) / 1000; };
    c.anim = function (k, rit) { return 'animation-delay:' + ((rit || 0) - c.dal(k)).toFixed(2) + 's'; };
    c.nome = function (p, s) { s = s || c.s; return (s && s.seats[p] && s.seats[p].name) || ('Giocatore ' + (p + 1)); };
    c.hn = function (p, s) { return esc(c.nome(p, s)); };
    c.colore = function (p) { return COLORI[((p % COLORI.length) + COLORI.length) % COLORI.length]; };
    c.pd = function (p) { return '<span class="pd" style="--pc:' + c.colore(p) + '"></span>'; };
    c.fig = function (p, cls, s, extra) {
      s = s || c.s;
      var g = s && s.seats[p], A = root.Avatar, dentro = '';
      if (g && g.av && A && A.svg && A.pulisci) dentro = A.svg(A.pulisci(g.av), { testa: true });
      if (!dentro) dentro = '<span class="ini">' + esc(((g && g.name) || '?').charAt(0).toUpperCase()) + '</span>';
      return '<span class="tv-fig ' + (cls || '') + '" style="--pc:' + c.colore(p) + '"><span class="dentro">' + dentro + '</span>' + (extra || '') + '</span>';
    };
    c.bolla = function (p, opz) {
      opz = opz || {};
      var t = Date.now() / 1000;
      return '<div class="tv-bolla ' + (opz.cls || '') + '" style="' + c.anim('bolla-' + p + '-' + (c.s ? c.s.createdAt : '')) + ';--dl:' + (-((t + p * 0.37) % 3.6)).toFixed(2) + 's">' + c.fig(p, '', null, opz.badge || '') +
        '<div class="nm">' + c.hn(p) + '</div>' + (opz.st != null ? '<div class="st">' + opz.st + '</div>' : '') + '</div>';
    };
    c.anello = function (scade, dur) {
      var resto = Math.max(0, scade - c.ora()), fr = dur > 0 ? Math.min(1, resto / dur) : 0, L = 276.46;
      return '<div class="tv-anello' + (resto < 5500 ? ' poco' : '') + '" data-scade="' + scade + '" data-dur="' + dur + '"><svg viewBox="0 0 100 100" aria-hidden="true">' +
        '<circle class="fondo" cx="50" cy="50" r="44"/><circle class="giro" cx="50" cy="50" r="44" stroke-dasharray="' + L + '" stroke-dashoffset="' + (L * (1 - fr)).toFixed(1) + '"/></svg><b>' + Math.ceil(resto / 1000) + '</b></div>';
    };
    c.barra = function (scade, dur) {
      var resto = Math.max(0, scade - c.ora()), fr = dur > 0 ? Math.min(1, resto / dur) : 0;
      return '<div class="tel-tempo' + (resto < 5500 ? ' poco' : '') + '" data-scade="' + scade + '" data-dur="' + dur + '" role="timer" aria-label="Tempo"><i style="width:' + (fr * 100).toFixed(1) + '%"></i></div>';
    };
    c.secondi = function (scade) { return '<span data-scade="' + scade + '" data-fmt="s">' + Math.ceil(Math.max(0, scade - c.ora()) / 1000) + '</span>'; };
    c.emo = function (lista) {
      return '<div class="tel-emo" role="group" aria-label="Manda una reazione alla TV">' + (lista || ['😂', '😮', '👏', '😍', '🔥', '🤔']).map(function (e) {
        return '<button type="button" data-act="tv-emo" data-e="' + e + '" aria-label="Manda ' + e + '">' + e + '</button>';
      }).join('') + '</div>';
    };
    c.podio = function (lista, punti) {
      var pos = [1, 0, 2], alt = ['8.5em', '6em', '4.2em'], h = '<div class="tv-podio">';
      pos.forEach(function (i, k) {
        var x = lista[i];
        if (!x) return;
        h += '<div class="tv-gradino' + (i === 0 ? ' primo' : '') + '" style="--pc:' + c.colore(x.p) + ';--dl:' + ([1.4, 2.6, 0.2][k] - c.dal('podio-' + (c.s ? c.s.createdAt : ''))).toFixed(2) + 's"><div class="chi">' + c.fig(x.p) +
          '<b>' + c.hn(x.p) + '</b><span>' + esc(punti ? punti(x) : x.punti + ' punti') + '</span></div><div class="blocco" style="--h:' + alt[i] + '"><b>' + (i + 1) + '</b></div></div>';
      });
      h += '</div>';
      if (lista.length > 3) h += '<div class="tv-altri">' + lista.slice(3).map(function (x, i) { return '<span>' + (i + 4) + '. ' + c.hn(x.p) + ' · ' + esc(punti ? punti(x) : x.punti) + '</span>'; }).join('') + '</div>';
      return h;
    };
    // le feste: coriandoli sopra tutto, per qualche secondo
    c.festa = function (emo) {
      var e = emo || ['🎉', '✨', '⭐', '🎊'], h = '';
      for (var i = 0; i < 34; i++) h += '<i style="left:' + Math.floor(Math.random() * 100) + '%;--d:' + (Math.random() * 1.3).toFixed(2) + 's;--t:' + (2.4 + Math.random() * 1.6).toFixed(2) + 's">' + e[i % e.length] + '</i>';
      var el = doc.createElement('div');
      el.className = 'confetti'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = h;
      doc.body.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 5200);
    };
    c.volo = function (p, emo) {
      var box = doc.getElementById('tv-voli');
      if (!box) { box = doc.createElement('div'); box.id = 'tv-voli'; box.className = 'tv-voli'; box.setAttribute('aria-hidden', 'true'); doc.body.appendChild(box); }
      while (box.children.length > 24) box.removeChild(box.firstChild);
      var el = doc.createElement('div');
      el.className = 'tv-volo';
      el.style.left = (8 + Math.random() * 84).toFixed(1) + '%';
      el.style.setProperty('--dx', ((Math.random() - .5) * 16).toFixed(1) + 'em');
      el.innerHTML = '<i>' + esc(emo) + '</i>' + (p >= 0 ? '<span style="--pc:' + c.colore(p) + '">' + c.hn(p) + '</span>' : '');
      box.appendChild(el);
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3500);
    };
    c.avviso = avviso;
    function avviso(t) {
      var el = doc.getElementById('tv-toast');
      if (!el) { el = doc.createElement('div'); el.id = 'tv-toast'; el.className = 'tv-toast'; el.setAttribute('role', 'status'); doc.body.appendChild(el); }
      el.innerHTML = '<div>' + esc(t) + '</div>';
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.innerHTML = ''; }, 3200);
    }

    /* ---------- rotte ---------- */
    function rotta() {
      var h = (root.location.hash || '').replace(/^#/, '');
      if (h === 'schermo') return { r: 'tv' };
      var m = /^partita-([a-z0-9]{6,20})$/.exec(h);
      if (m) return { r: 'tel', id: m[1] };
      return { r: 'ingresso' };
    }
    function chiudiTutto() {
      if (tv) { tv.chiudi(); tv = null; }
      if (tel) { tel.chiudi(); tel = null; }
      clearTimeout(timerManca);
      c.s = null; c.me = -1; c.ui = {}; c.visto = {};
      doc.body.classList.remove('tv-schermo');
    }
    function route() {
      var R = rotta();
      if (R.r === ui.route && (R.r !== 'tel' || R.id === ui.id)) { render(); return; }
      chiudiTutto();
      ui.route = R.r; ui.id = R.id || null; ui.sheet = null; ui.manca = false; ui.errVisto = 0;
      c.modo = R.r;
      if (R.r === 'tv') {
        doc.body.classList.add('tv-schermo');
        S.tema(cfg.tema);
        tv = schermo({
          motore: M, argomento: cfg.argomento, memoria: mem, cartella: cfg.cartella,
          quandoCambia: function (s, prima) { aggiorna(s, prima); },
          quandoRete: function (x) { ui.online = x; render(); },
          quandoLive: function (d) { live(d); },
          quandoX: function (nome, d) { if (cfg.x) cfg.x(nome, d, c); }
        });
        tv.avvia();
        c.s = tv.stato();
        sveglia();
      } else if (R.r === 'tel') {
        tel = telefono({
          motore: M, argomento: cfg.argomento, memoria: mem, id: R.id,
          quandoCambia: function (s, prima) { aggiorna(s, prima); },
          quandoRete: function (x) { ui.online = x; render(); },
          quandoLive: function (d) { live(d); },
          quandoX: function (nome, d) { if (cfg.x) cfg.x(nome, d, c); render(); }
        });
        c.s = tel.stato(); c.me = tel.posto(); c.dev = tel.dev;
        ui.errVisto = ((c.s && c.s.errori && c.s.errori[tel.dev]) || {}).n || 0;
        tel.avvia();
        timerManca = setTimeout(function () { if (tel && !tel.stato()) { ui.manca = true; render(); } }, 9000);
        sveglia();
      }
      render();
      root.scrollTo(0, 0);
    }
    function go(h) { if ((root.location.hash || '') === h || (!h && !root.location.hash)) route(); else root.location.hash = h; }
    root.addEventListener('hashchange', route);
    function aggiorna(s, prima) {
      var vecchio = c.s;
      c.s = s;
      if (tel) c.me = tel.posto();
      if (vecchio && s && vecchio.createdAt !== s.createdAt) c.ui = {};   // partita nuova: si riparte puliti
      try { if (cfg.suoni && prima) cfg.suoni(prima, s, c); } catch (e) { if (root.console) console.error(e); }
      render();
    }
    function live(d) {
      if (d.t === 'emo' && tv && typeof d.e === 'string' && d.e.length <= 8) c.volo(typeof d.p === 'number' ? d.p : -1, d.e);
      if (cfg.live) cfg.live(d, c);
    }
    // lo schermo resta acceso durante la partita
    function sveglia() {
      try { if (root.navigator.wakeLock && !wake) root.navigator.wakeLock.request('screen').then(function (w) { wake = w; w.addEventListener('release', function () { wake = null; }); }, function () {}); } catch (e) { /* ok */ }
    }
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden && (tv || tel)) { sveglia(); render(); } });

    /* ---------- pagine ---------- */
    function shareUrl(id) { return root.location.href.split('#')[0] + '#partita-' + id; }
    function urlCorto() { return (root.location.host + root.location.pathname).replace(/index\.html$/, '').replace(/\/$/, ''); }
    function netChip() {
      var t = { up: 'collegato', connecting: 'mi collego…', down: 'senza connessione', off: 'non disponibile' }[ui.online] || '';
      return '<span class="lab" role="status">' + t + '</span>';
    }
    function ingressoHTML() {
      var sv = jget(mem + 'tv'), wide = root.matchMedia && root.matchMedia('(min-width: 1000px)').matches;
      var A = '<header class="brand"><img src="copertina.svg" alt="" width="600" height="360"><h1>' + cfg.titoloHTML + '</h1><p class="tag">' + cfg.sotto + '</p></header>';
      var B = '<section class="panel vie">' +
        '<div class="via"><div class="t"><span class="ico">📺</span><h2 class="h2">Sullo schermo grande</h2></div>' +
        '<p class="muted">Apri questa pagina sul televisore, sul tablet o sul computer collegato alla TV e tocca qui: comparirà il QR da inquadrare coi telefoni.</p>' +
        '<button type="button" class="btn primary big wide" data-act="tv-schermo">Usa questo schermo</button>' +
        (sv && sv.s && sv.s.status !== 'gameOver' && sv.s.seats && sv.s.seats.length ? '<button type="button" class="btn wide" data-act="tv-riprendi">Riprendi la partita sullo schermo</button>' : '') + '</div></section>' +
        '<section class="panel vie"><div class="via"><div class="t"><span class="ico">📱</span><h2 class="h2">Col telefono</h2></div>' +
        '<p class="muted">Inquadra il QR che vedi sulla TV con la fotocamera. Oppure scrivi qui il codice.</p>' +
        '<div style="display:flex;gap:8px"><input id="codice" class="field" style="flex:1;min-width:0" maxlength="80" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="Es. ABC DEF" aria-label="Codice della partita" value="' + esc(ui.codice) + '">' +
        '<button type="button" class="btn" data-act="codice">Entra</button></div>' +
        (ui.codiceErr ? '<p class="err small" role="alert" style="margin:0">' + esc(ui.codiceErr) + '</p>' : '') + '</div></section>';
      var C = '<section class="panel howto"><h2 class="h2">Come funziona</h2><ol>' +
        '<li>Sulla TV (o sul tablet) apri questa pagina e tocca <b>Usa questo schermo</b>.</li>' +
        '<li>Ognuno inquadra il QR col suo telefono e scrive il nome: diventa Giocatore 1, 2, 3…</li>' +
        '<li>Il primo che entra è il capo 👑: avvia la partita dal telefono. La TV non va mai toccata.</li></ol>' +
        '<button type="button" class="linkbtn accent" data-act="rules" style="justify-self:start">Le regole di ' + esc(cfg.nome) + '</button></section>' +
        '<p class="note">Da ' + M.MIN + ' a ' + M.MAX + ' giocatori, ognuno col suo telefono. Le mosse passano da due server pubblici gratuiti (HiveMQ ed EMQX), senza account: viaggiano solo i nomi e la partita.</p><p class="foot"></p>';
      return '<nav class="hubnav"><a class="linkbtn" href="../">‹ Tutti i giochi</a><span class="pf-nav">' + (root.Profilo ? root.Profilo.chip() : '') + S.bottone() + '</span></nav>' +
        (wide ? '<div class="desk lobby"><div>' + A + '</div><div>' + B + C + '</div></div>' : A + B + C);
    }
    function tastiTV() {
      return '<div class="tv-tasti">' + S.bottone() +
        '<button type="button" data-act="tv-intero" aria-label="Schermo intero" title="Schermo intero"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>' +
        '<button type="button" data-act="rules" aria-label="Regole" title="Regole"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 18h.01"/></svg></button>' +
        '<button type="button" data-act="tv-nuova-chiedi" aria-label="Nuova partita" title="Nuova partita"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/></svg></button>' +
        '<button type="button" data-act="lobby" aria-label="Esci" title="Esci"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    }
    function salaTVHTML(s) {
      var n = s.seats.length, url = shareUrl(s.id), bol = '';
      s.seats.forEach(function (g, p) { bol += c.bolla(p, { badge: p === s.host ? '<span class="badge">👑</span>' : '', st: p === s.host ? 'il capo' : '' }); });
      for (var k = n; k < M.MIN; k++) bol += '<div class="tv-bolla vuota"><span class="tv-fig"></span><div class="nm">Giocatore ' + (k + 1) + '</div></div>';
      var piede = n === 0 ? 'Inquadrate il QR coi telefoni: <b>il primo che entra è il capo</b> e avvia la partita.' :
        n < M.MIN ? 'Servono almeno <b>' + M.MIN + ' giocatori</b>: ne mancano ' + (M.MIN - n) + '.' :
        '<b>' + c.hn(s.host) + '</b> 👑 avvia la partita dal telefono quando ci siete tutti.';
      return '<div class="tv-sala"><div class="tv-qr">' + qrSVG(url) + '<div class="inq">Inquadra col telefono</div><div class="cod">' + mostraCodice(s.id) + '</div><div class="url">oppure apri <b>' + esc(urlCorto()) + '</b> e scrivi il codice</div></div>' +
        '<div><h2>' + (n ? n + ' ' + (n === 1 ? 'giocatore' : 'giocatori') + ' <span>al tavolo</span>' : 'Chi <span>gioca?</span>') + '</h2>' +
        (cfg.salaTV ? cfg.salaTV(s, c) : '<div class="tv-bolle">' + bol + '</div>') + '</div></div>' +
        '<div class="tv-piede">' + piede + (ui.online !== 'up' ? ' <span class="err">· ' + (ui.online === 'connecting' ? 'mi collego ai server…' : 'senza connessione') + '</span>' : '') + '</div>';
    }
    function tvHTML() {
      var s = c.s;
      if (!s) return '<div class="tv"><div class="tv-main"><p class="tv-sotto">Preparo la partita…</p></div></div>';
      var chip = s.status !== 'waiting' ? '<div class="tv-codice">' + qrSVG(shareUrl(s.id), { margine: 1 }) + '<span>Codice<br><b>' + mostraCodice(s.id) + '</b></span></div>' : '';
      return '<div class="tv"><header class="tv-top"><div class="tit">' + cfg.titoloHTML + '</div>' + (cfg.fase && s.status !== 'waiting' ? '<div class="fase">' + cfg.fase(s, c) + '</div>' : '') +
        '<div class="tv-spazio"></div>' + chip + tastiTV() + '</header><main class="tv-main">' + (s.status === 'waiting' ? salaTVHTML(s) : cfg.tv(s, c)) + '</main></div>';
    }
    function telTop() {
      var s = c.s, me = c.me;
      return '<header class="topbar"><button class="linkbtn" data-act="lobby" aria-label="Esci">‹ Esci</button>' +
        '<span class="round">' + (s && me >= 0 ? c.pd(me) + c.hn(me) + (me === s.host ? ' <span class="capo" title="Il capo">👑</span>' : '') : esc(cfg.nome)) + '</span>' +
        '<span class="right">' + S.bottone() + '<button class="linkbtn" data-act="rules">Regole</button></span></header>';
    }
    function telEntraHTML(s) {
      var A = root.Avatar, mio = A && A.mio ? A.svg(A.mio(), { testa: true }) : '';
      if (s.status === 'gameOver' || (s.status !== 'waiting' && !cfg.entraDopo)) return '<div class="tel-guarda"><div class="tvico">📺</div><p class="tel-big">' + (s.status === 'gameOver' ? 'La partita è finita' : 'La partita è già cominciata') + '</p><p class="tel-sub">Aspetta la prossima: quando il capo fa la rivincita puoi entrare anche tu.</p></div>';
      if (s.seats.length >= M.MAX) return '<div class="tel-guarda"><div class="tvico">🙈</div><p class="tel-big">Il tavolo è pieno</p><p class="tel-sub">Siete già in ' + M.MAX + '.</p></div>';
      return '<section class="panel"><div class="tel-io"><span class="fig" style="--pc:' + c.colore(s.seats.length) + '">' + (mio || '<span class="ini">?</span>') + '</span><div><div class="lab">Entri nella partita</div><b>' + mostraCodice(s.id) + '</b></div></div>' +
        '<label class="lab" for="nm">Il tuo nome</label><input id="nm" class="field" maxlength="16" autocomplete="nickname" enterkeyhint="go" placeholder="Come ti chiamano?" value="' + esc(ui.nome) + '">' +
        '<button type="button" class="btn primary big wide" data-act="tv-entra"' + (ui.online === 'up' && !ui.entrando ? '' : ' disabled') + '>' + (ui.online === 'up' ? (ui.entrando ? 'Entro…' : 'Entra') : 'Mi collego…') + '</button>' +
        '<p class="muted small" style="margin:0">Il primo che entra è il capo e avvia la partita.</p></section>';
    }
    function telAttesaHTML(s) {
      var me = c.me, capo = me === s.host, n = s.seats.length;
      var h = '<div class="tel-io">' + c.fig(me, 'tel-fig') + '<div><b>' + c.hn(me) + '</b><div class="lab">' + (capo ? 'Sei il capo 👑' : 'Sei dentro!') + ' Guarda la TV: ci sei anche tu.</div></div></div>' +
        (cfg.attesaTel ? cfg.attesaTel(s, c) : '') +
        '<div class="tel-chi">' + s.seats.map(function (g, p) { return '<span>' + c.pd(p) + c.hn(p) + (p === s.host ? ' 👑' : '') + '</span>'; }).join('') + '</div>';
      if (capo) {
        h += (cfg.opzioniTel ? '<section class="panel">' + cfg.opzioniTel(s, c) + '</section>' : '') +
          '<button type="button" class="btn primary big wide" data-act="tv-inizia"' + (n >= M.MIN && (!cfg.pronti || cfg.pronti(s)) ? '' : ' disabled') + '>' +
          (n >= M.MIN ? (cfg.pronti && !cfg.pronti(s) ? cfg.nonPronti(s) : 'Inizia con ' + n + ' giocatori') : 'Servono almeno ' + M.MIN + ' giocatori') + '</button>';
      } else h += '<p class="tel-sub">Aspetta che ' + c.hn(s.host) + ' avvii la partita.</p>';
      return h + c.emo();
    }
    function telHTML() {
      var s = c.s, body;
      if (!s) body = ui.manca ? '<div class="tel-guarda"><div class="tvico">🔎</div><p class="tel-big">Non trovo la partita</p><p class="tel-sub">Controlla il codice: è quello scritto sulla TV, sotto il QR. Se la TV è accesa, riprova tra un attimo.</p><button type="button" class="btn wide" data-act="lobby">Torna indietro</button></div>' :
        '<div class="tel-guarda"><div class="tvico">📡</div><p class="tel-big">Cerco la partita…</p><p class="tel-sub">' + mostraCodice(ui.id) + '</p></div>';
      else if (c.me < 0) body = telEntraHTML(s);
      else if (s.status === 'waiting') body = telAttesaHTML(s);
      else body = cfg.tel(s, c);
      return telTop() + '<main class="tel-main">' + body + '</main>';
    }
    function sheetWrap(title, body) {
      return '<div class="overlay" data-act="close" data-self="1"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t">' +
        '<h2 id="sh-t">' + title + '</h2>' + body + '<button type="button" class="btn wide" data-act="close">Chiudi</button></div></div>';
    }
    function layerHTML() {
      if (ui.sheet === 'rules') return sheetWrap('Come si gioca', cfg.regole());
      if (ui.sheet === 'nuova') return '<div class="overlay" data-act="close" data-self="1"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="nu-t"><h2 id="nu-t">Nuova partita?</h2>' +
        '<p>Questa partita finisce e sulla TV compare un QR nuovo: tutti dovranno inquadrarlo di nuovo.</p>' +
        '<div class="btnrow"><button type="button" class="btn" data-act="close">No, continua</button><button type="button" class="btn primary" data-act="tv-nuova">Sì, ricomincia</button></div></div></div>';
      return '';
    }

    /* ---------- disegno ---------- */
    function captureFocus() {
      var a = doc.activeElement;
      if (!a || !a.id || a === doc.body) return null;
      return { id: a.id, start: a.selectionStart, end: a.selectionEnd, input: /^(INPUT|TEXTAREA)$/.test(a.tagName) };
    }
    function restoreFocus(f) {
      if (!f) return;
      var el = doc.getElementById(f.id);
      if (!el || el.disabled || el === doc.activeElement) return;
      try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      if (f.input && f.start != null) { try { el.setSelectionRange(f.start, f.end); } catch (e) { /* ok */ } }
    }
    function profilo() {
      var s = c.s, me = c.me, P = root.Profilo;
      if (!P || !tel || !s || me < 0) return;
      var r = s.result || {}, vinto = r.winner === me || (Array.isArray(r.winners) && r.winners.indexOf(me) >= 0);
      var opz = cfg.profilo ? cfg.profilo(s, me, c) : { vinto: vinto };
      // v fisso: dopo la fine lo schermo può ripubblicare, ma la partita si conta una volta sola
      var sp = { status: s.status, result: s.result, mode: 'online', createdAt: s.createdAt, v: 0, seats: s.seats.map(function (g) { return { name: g.name }; }), bots: {} };
      try { P.osserva(cfg.cartella, sp, { seated: true, me: me }, opz); } catch (e) { if (root.console) console.error(e); }
    }
    function render() {
      var f = captureFocus(), html;
      if (tv) { c.s = tv.stato(); html = tvHTML(); }
      else if (tel) { c.s = tel.stato(); c.me = tel.posto(); html = telHTML(); }
      else html = ingressoHTML();
      if (html !== ui.ultimo) {
        var tenuti = {};
        [].forEach.call($app.querySelectorAll('[data-tieni]'), function (el) { tenuti[el.getAttribute('data-tieni')] = el; });
        $app.innerHTML = html;
        ui.ultimo = html;
        [].forEach.call($app.querySelectorAll('[data-tieni]'), function (el) {
          var v = tenuti[el.getAttribute('data-tieni')];
          if (v && v !== el) el.parentNode.replaceChild(v, el);
        });
        $app.classList.toggle('wide', html.indexOf('class="desk') >= 0);
        restoreFocus(f);
      }
      var lh = layerHTML();
      if (lh !== ui.layer) { $layer.innerHTML = lh; ui.layer = lh; }
      if (tel) {
        profilo();
        // l'errore dell'ultima mossa, una volta sola
        var er = c.s && c.s.errori && c.s.errori[tel.dev];
        if (er && er.n > ui.errVisto) { ui.errVisto = er.n; avviso(er.e); S.effetto('errore'); }
      }
      if (cfg.dopo) { try { cfg.dopo(c); } catch (e) { if (root.console) console.error(e); } }
      aggiornaTempi();
      var nm = c.s && tv ? cfg.nome + ' · ' + mostraCodice(c.s.id) : cfg.nome;
      if (doc.title !== nm) doc.title = nm;
    }
    // i conti alla rovescia si aggiornano da soli, senza ridisegnare la pagina
    function aggiornaTempi() {
      var ora = c.ora();
      [].forEach.call(doc.querySelectorAll('[data-scade]'), function (el) {
        var scade = +el.getAttribute('data-scade'), dur = +el.getAttribute('data-dur') || 1, resto = Math.max(0, scade - ora), fr = Math.min(1, resto / dur);
        if (el.getAttribute('data-fmt') === 's') { el.textContent = Math.ceil(resto / 1000); return; }
        el.classList.toggle('poco', resto < 5500);
        var g = el.querySelector('.giro'), b = el.querySelector('b'), i = el.querySelector('i');
        if (g) g.setAttribute('stroke-dashoffset', (276.46 * (1 - fr)).toFixed(1));
        if (b) b.textContent = Math.ceil(resto / 1000);
        if (i) i.style.width = (fr * 100).toFixed(1) + '%';
      });
    }
    setInterval(function () {
      aggiornaTempi();
      if (cfg.ogniTick && (tv || tel) && c.s) { try { cfg.ogniTick(c); } catch (e) { if (root.console) console.error(e); } }
    }, 200);

    /* ---------- azioni ---------- */
    var azioni = {
      lobby: function () {
        if (tel && c.s && c.s.status === 'waiting' && c.me >= 0) { tel.invia({ type: 'esci' }); setTimeout(function () { go(''); }, 350); return; }
        go('');
      },
      'tv-schermo': function () { LS.del(mem + 'tv'); go('#schermo'); },
      'tv-riprendi': function () { go('#schermo'); },
      'tv-nuova-chiedi': function () { ui.sheet = 'nuova'; render(); },
      'tv-nuova': function () { ui.sheet = null; if (tv) tv.nuova(); render(); },
      'tv-intero': function () {
        try {
          if (doc.fullscreenElement) doc.exitFullscreen();
          else (doc.documentElement.requestFullscreen || doc.documentElement.webkitRequestFullscreen || function () {}).call(doc.documentElement);
        } catch (e) { /* ok */ }
      },
      codice: function () {
        var id = leggiCodice(ui.codice);
        if (!id) { ui.codiceErr = (ui.codice || '').trim() ? 'Il codice è di 6 lettere e cifre: controlla di averlo scritto giusto.' : 'Scrivi il codice che vedi sulla TV, sotto il QR.'; render(); return; }
        ui.codice = ''; ui.codiceErr = '';
        go('#partita-' + id);
      },
      'tv-entra': function () {
        if (!tel) return;
        var el = doc.getElementById('nm'), nome = ((el ? el.value : ui.nome) || '').trim().slice(0, 16) || 'Giocatore';
        ui.nome = nome; LS.set(mem + 'name', nome);
        var A = root.Avatar, av = '';
        try { if (A && A.codice && A.mio) av = A.codice(A.mio()); } catch (e) { av = ''; }
        tel.invia({ type: 'entra', nome: nome, av: String(av || '').slice(0, 200) });
        ui.entrando = true; render();
        setTimeout(function () { ui.entrando = false; render(); }, 5000);
        S.effetto('click');
      },
      'tv-inizia': function () { c.manda({ type: 'inizia' }); S.effetto('click'); },
      'tv-ancora': function () { c.manda({ type: 'ancora' }); S.effetto('click'); },
      'tv-emo': function (el) {
        var now = Date.now();
        if (now - (ui.emoT || 0) < 600) return;
        ui.emoT = now;
        c.live({ t: 'emo', e: el.getAttribute('data-e') });
        c.vibra(20);
      },
      rules: function () { ui.sheet = 'rules'; render(); },
      close: function () { ui.sheet = null; render(); }
    };
    doc.addEventListener('click', function (ev) {
      var el = ev.target.closest && ev.target.closest('[data-act]');
      if (!el || el.disabled) return;
      if (el.getAttribute('data-self') && ev.target !== el) return;
      var a = el.getAttribute('data-act'), fn = (cfg.azioni && cfg.azioni[a]) || azioni[a];
      if (fn) { ev.preventDefault(); fn(el, c, ev); }
    });
    doc.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t.id === 'nm') ui.nome = t.value;
      else if (t.id === 'codice') { ui.codice = t.value; ui.codiceErr = ''; }
      var k = t.getAttribute && t.getAttribute('data-ui');
      if (k) c.ui[k] = t.value;
    });
    doc.addEventListener('keydown', function (ev) {
      var t = ev.target;
      if (ev.key === 'Enter' && t && t.id === 'codice') { ev.preventDefault(); azioni.codice(); return; }
      if (ev.key === 'Enter' && t && t.id === 'nm') { ev.preventDefault(); azioni['tv-entra'](); return; }
      if (ev.key === 'Enter' && t && t.getAttribute && t.getAttribute('data-invio')) { ev.preventDefault(); var b = doc.querySelector('[data-act="' + t.getAttribute('data-invio') + '"]'); if (b && !b.disabled) b.click(); return; }
      if (ev.key === 'Escape' && ui.sheet) { ui.sheet = null; render(); }
    });
    root.addEventListener('resize', function () { if (!tv && !tel) render(); });
    if (root.addEventListener) root.addEventListener('temi:cambio', function () { ui.ultimo = ''; render(); });
    route();
    return c;
  }

  root.TV = { app: app, schermo: schermo, telefono: telefono, qrSVG: qrSVG, COLORI: COLORI, esc: esc, mostraCodice: mostraCodice, leggiCodice: leggiCodice };
})(window);
