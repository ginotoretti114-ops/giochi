/* Cupole: le regole (copia fedele del famoso gioco astratto delle torri bianche su un'isola greca, con nome e
   grafica nostri). Due giocatori, due lavoratori a testa, tavoliere 5×5: le caselle vanno da 0 a 24 (riga × 5 + colonna).
   - Preparazione: chi comincia mette i suoi due lavoratori su caselle libere, poi l'altro.
   - Turno: si muove un proprio lavoratore su una delle 8 caselle vicine (si sale al massimo di un piano, si scende
     quanto si vuole, niente caselle con un lavoratore o una cupola), poi lo stesso lavoratore costruisce su una casella
     vicina libera: un piano in più (primo, secondo, terzo) oppure la cupola sopra il terzo.
   - Vince chi sale su un terzo piano (salendo, non spostandosi tra due terzi piani né se ci viene spinto).
     Perde chi al suo turno non può muovere e poi costruire.
   Poteri (facoltativi in due): i dieci dei «semplici» del regolamento. Lo sfidante (a caso) sceglie due dei, l'altro
   giocatore ne prende uno, lo sfidante tiene l'altro e decide chi comincia.
   Un turno è fatto di passi (muovi, a volte muovi ancora, costruisci, a volte costruisci ancora): `azioni(s)` dà le mosse
   valide del passo corrente, già filtrate così che il turno si possa sempre finire. */
(function (root) {
  'use strict';

  var MIN_PLAYERS = 2, MAX_PLAYERS = 2, LOG_MAX = 300;

  /* ---------- tavoliere ---------- */
  var VICINI = [];
  for (var i0 = 0; i0 < 25; i0++) {
    var r0 = Math.floor(i0 / 5), c0 = i0 % 5, vv = [];
    for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      var rr = r0 + dr, cc = c0 + dc;
      if (rr >= 0 && rr < 5 && cc >= 0 && cc < 5) vv.push(rr * 5 + cc);
    }
    VICINI.push(vv);
  }
  function vicine(a, b) { return VICINI[a].indexOf(b) >= 0; }
  // la casella dopo b, andando dritti da a verso b (per la spinta del Minotauro); -1 se si esce dal tavoliere
  function oltre(a, b) {
    var ra = Math.floor(a / 5), ca = a % 5, rb = Math.floor(b / 5), cb = b % 5, rc = 2 * rb - ra, c = 2 * cb - ca;
    return rc >= 0 && rc < 5 && c >= 0 && c < 5 ? rc * 5 + c : -1;
  }
  function cella(x) { return typeof x === 'number' && x >= 0 && x < 25 && Math.floor(x) === x; }

  /* ---------- dei ---------- */
  var DEI = [
    { id: 'apollo', nome: 'Apollo', titolo: 'Dio della musica', quando: 'Movimento', ico: '🎵', forza: 7,
      testo: 'Il tuo lavoratore può spostarsi nella casella di un lavoratore avversario: quello finisce nella casella che il tuo ha appena lasciato.' },
    { id: 'artemide', nome: 'Artemide', titolo: 'Dea della caccia', quando: 'Movimento', ico: '🏹', forza: 9,
      testo: 'Il tuo lavoratore può muoversi una volta in più, ma non tornare nella casella da cui è partito.' },
    { id: 'atena', nome: 'Atena', titolo: 'Dea della saggezza', quando: 'Turno dell\'avversario', ico: '🦉', forza: 6,
      testo: 'Se nel tuo ultimo turno un tuo lavoratore è salito, nel turno dopo i lavoratori avversari non possono salire.' },
    { id: 'atlante', nome: 'Atlante', titolo: 'Titano che regge il cielo', quando: 'Costruzione', ico: '🌍', forza: 7,
      testo: 'Il tuo lavoratore può costruire una cupola a qualsiasi livello, anche sul terreno.' },
    { id: 'demetra', nome: 'Demetra', titolo: 'Dea del raccolto', quando: 'Costruzione', ico: '🌾', forza: 8,
      testo: 'Il tuo lavoratore può costruire una volta in più, ma non sulla stessa casella.' },
    { id: 'efesto', nome: 'Efesto', titolo: 'Dio dei fabbri', quando: 'Costruzione', ico: '🔨', forza: 6,
      testo: 'Il tuo lavoratore può costruire un altro blocco (non una cupola) sopra quello appena costruito.' },
    { id: 'ermes', nome: 'Ermes', titolo: 'Dio dei viaggi', quando: 'Turno', ico: '🪽', forza: 5,
      testo: 'Se i tuoi lavoratori non salgono e non scendono, possono muoversi entrambi quante volte vuoi (anche nessuna) restando in piano; poi uno dei due costruisce.' },
    { id: 'minotauro', nome: 'Minotauro', titolo: 'Mostro dalla testa di toro', quando: 'Movimento', ico: '🐂', forza: 8,
      testo: 'Il tuo lavoratore può entrare nella casella di un lavoratore avversario, se quello può essere spinto di una casella dritto all\'indietro, in una casella libera di qualsiasi livello.' },
    { id: 'pan', nome: 'Pan', titolo: 'Dio dei boschi', quando: 'Vittoria', ico: '🌿', forza: 6,
      testo: 'Vinci anche se un tuo lavoratore scende di due o più piani in una mossa.' },
    { id: 'prometeo', nome: 'Prometeo', titolo: 'Titano amico degli uomini', quando: 'Turno', ico: '🔥', forza: 7,
      testo: 'Se il tuo lavoratore non sale, può costruire sia prima sia dopo essersi mosso.' }
  ];
  var DIO = {};
  DEI.forEach(function (d) { DIO[d.id] = d; });

  /* ---------- caso e utilità ---------- */
  var rng = null;
  function randInt(n) {
    if (rng) return Math.floor(rng() * n);
    var c = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
    if (c && c.getRandomValues) {
      var buf = new Uint32Array(1), limit = Math.floor(4294967296 / n) * n, x;
      do { c.getRandomValues(buf); x = buf[0]; } while (x >= limit);
      return x % n;
    }
    return Math.floor(Math.random() * n);
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = randInt(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function riempi(n, v) { var a = []; for (var i = 0; i < n; i++) a.push(v); return a; }
  function pushLog(s, e) {
    if (!s.log) return;   // stati di prova dei bot: niente registro
    s.logN = (s.logN || 0) + 1; e.i = s.logN;
    s.log.push(e);
    if (s.log.length > LOG_MAX) s.log = s.log.slice(s.log.length - LOG_MAX);
  }
  function touch(s, prevV) { s.v = (prevV || 0) + 1; s.updatedAt = Date.now(); return s; }
  function err(t) { return { ok: false, error: t }; }

  function chi(s, x) {
    for (var p = 0; p < 2; p++) for (var k = 0; k < 2; k++) if (s.w[p][k] === x) return { p: p, k: k };
    return null;
  }
  function libera(s, x) { return !s.cupola[x] && !chi(s, x); }
  function dioDi(s, p) { return s.poteri && s.dei ? s.dei[p] || null : null; }

  /* ---------- partita ---------- */
  function newGame(opts) {
    opts = opts || {};
    var now = Date.now(), names = opts.names || [opts.name || ''];
    return {
      app: 'cupole', schema: 1, v: 1, nonce: '', createdAt: now, updatedAt: now,
      mode: opts.local ? 'local' : 'online', status: 'waiting',
      seats: names.map(function (nm, i) { return { keys: (i === 0 && opts.key) ? [opts.key] : [], name: String(nm || '').slice(0, 20) }; }),
      host: 0, bots: {}, poteri: !!opts.poteri,
      fase: null, sfidante: 0, offerti: [], dei: [null, null], primo: 0,
      h: riempi(25, 0), cupola: riempi(25, false), w: [[-1, -1], [-1, -1]],
      turn: 0, t: null, salito: [false, false], turnNo: 0, log: [], logN: 0, result: null
    };
  }
  function setup(s) {
    s.h = riempi(25, 0); s.cupola = riempi(25, false); s.w = [[-1, -1], [-1, -1]];
    s.offerti = []; s.dei = [null, null]; s.t = null; s.salito = [false, false];
    s.turnNo = 0; s.log = []; s.logN = 0; s.result = null; s.status = 'playing';
    if (s.poteri) {
      s.sfidante = randInt(2); s.fase = 'offri'; s.turn = s.sfidante;
      pushLog(s, { t: 'inizio', poteri: true, s: s.sfidante });
    } else {
      s.primo = randInt(2); s.fase = 'piazza'; s.turn = s.primo;
      pushLog(s, { t: 'inizio', poteri: false, s: s.primo });
    }
    return s;
  }
  function startGame(state) {
    if (!state || state.status !== 'waiting') return err('La partita è già cominciata.');
    if (state.seats.length < MIN_PLAYERS) return err('Servono due giocatori (anche un bot).');
    var s = clone(state);
    setup(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function startLocal(names, poteri) {
    var s = newGame({ local: true, names: names, poteri: poteri });
    return setup(s);
  }
  // Contro il computer: il posto 0 è di chi gioca, il posto 1 è il bot.
  function startBots(names, level, poteri) {
    var s = newGame({ local: true, names: names, poteri: poteri });
    s.mode = 'bot';
    s.bots[1] = level;
    return setup(s);
  }
  function rematch(state) {
    if (!state || state.status !== 'gameOver') return err('La partita non è finita.');
    var s = clone(state);
    setup(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  // In sala d'attesa chi ha creato la partita sceglie se giocare con i poteri degli dei.
  function setPoteri(state, on) {
    if (!state || state.status !== 'waiting') return err('La partita è già cominciata.');
    var s = clone(state);
    s.poteri = !!on;
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function join(state, key, name) {
    if (!state || state.status !== 'waiting') return err('La partita è già cominciata.');
    if (state.seats.length >= MAX_PLAYERS) return err('Il tavolo è pieno: si gioca in due.');
    if (seatOf(state, key) >= 0) return err('Sei già seduto.');
    var s = clone(state);
    s.seats.push({ keys: key ? [key] : [], name: String(name || '').slice(0, 20) });
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function addBot(state, level, name) {
    if (!state || state.status !== 'waiting') return err('La partita è già cominciata.');
    if (state.seats.length >= MAX_PLAYERS) return err('Il tavolo è pieno.');
    var s = clone(state);
    s.seats.push({ keys: [], name: String(name || 'Bot').slice(0, 20) });
    s.bots = s.bots || {};
    s.bots[s.seats.length - 1] = level;
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function removeBot(state, seat) {
    if (!state || state.status !== 'waiting') return err('La partita è già cominciata.');
    if (!state.bots || !state.bots[seat]) return err('Non è un bot.');
    var s = clone(state), bots = {};
    s.seats.splice(seat, 1);
    Object.keys(state.bots).forEach(function (k) { var i = +k; if (i < seat) bots[i] = state.bots[k]; else if (i > seat) bots[i - 1] = state.bots[k]; });
    s.bots = bots;
    if (s.host > seat) s.host--;
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function seatOf(state, key) {
    if (!state || !key) return -1;
    for (var i = 0; i < state.seats.length; i++) if ((state.seats[i].keys || []).indexOf(key) >= 0) return i;
    return -1;
  }

  /* ---------- chi deve muovere ---------- */
  function nextActor(s) {
    if (!s || s.status !== 'playing') return -1;
    if (s.fase === 'offri' || s.fase === 'primo') return s.sfidante;
    if (s.fase === 'prendi') return 1 - s.sfidante;
    return s.turn;
  }
  function attesi(s) { var a = nextActor(s); return a >= 0 ? [a] : []; }

  /* ---------- il turno, passo per passo ---------- */
  function preparaTurno(s, p) {
    var q = 1 - p;
    s.turn = p;
    s.t = {
      passo: 'muovi', lav: null, da: [s.w[p][0], s.w[p][1]], su: false, costr: [], prima: false, ermes: false,
      noSu: dioDi(s, q) === 'atena' && !!s.salito[q]   // Atena: se l'avversario è salito, ora non si sale
    };
  }
  function nuovoTurno(s, p) {
    s.turnNo++;
    preparaTurno(s, p);
    if (!azioni(s).length) vince(s, 1 - p, 'bloccato');   // chi non può muovere e costruire perde
  }
  function vince(s, p, motivo) {
    s.status = 'gameOver'; s.fase = 'fine';
    s.result = { winner: p, motivo: motivo };
    pushLog(s, { t: 'vince', s: p, motivo: motivo });
  }

  // Le caselle dove il lavoratore k di p può andare con una mossa normale (con Apollo e Minotauro anche quelle degli avversari).
  function destinazioni(s, p, k, o) {
    var da = s.w[p][k], out = [];
    if (da < 0) return out;
    VICINI[da].forEach(function (to) {
      if (s.cupola[to] || to === o.escludi) return;
      var du = s.h[to] - s.h[da];
      if (du > 1 || (du > 0 && o.noSu)) return;
      var x = chi(s, to);
      if (x) {
        if (x.p === p) return;
        if (o.forza === 'apollo') out.push(to);
        else if (o.forza === 'minotauro') { var d = oltre(da, to); if (d >= 0 && libera(s, d)) out.push(to); }
        return;
      }
      out.push(to);
    });
    return out;
  }
  // Ermes: le caselle allo stesso piano raggiungibili passando per caselle libere dello stesso piano.
  function regioneErmes(s, p, k) {
    var da = s.w[p][k], h = s.h[da], visto = {}, coda = [da], out = [];
    visto[da] = 1;
    while (coda.length) {
      var x = coda.shift();
      VICINI[x].forEach(function (y) {
        if (visto[y] || s.cupola[y] || s.h[y] !== h || chi(s, y)) return;
        visto[y] = 1; out.push(y); coda.push(y);
      });
    }
    return out;
  }
  function cantieri(s, pos) { return VICINI[pos].filter(function (b) { return libera(s, b); }); }

  // Tutte le azioni del passo corrente, senza controllare se poi il turno si può finire.
  function grezze(s) {
    var out = [];
    if (s.status !== 'playing' || s.fase !== 'turno' || !s.t) return out;
    var p = s.turn, t = s.t, dio = dioDi(s, p);
    if (t.passo === 'muovi') {
      var ks = t.lav != null ? [t.lav] : [0, 1], forza = dio === 'apollo' || dio === 'minotauro' ? dio : null;
      ks.forEach(function (k) {
        destinazioni(s, p, k, { noSu: t.noSu || t.prima, forza: forza }).forEach(function (to) { out.push({ type: 'muovi', lav: k, to: to }); });
        if (dio === 'ermes' && t.lav == null) {
          regioneErmes(s, p, k).forEach(function (to) { if (!vicine(s.w[p][k], to)) out.push({ type: 'muovi', lav: k, to: to }); });
        }
        if (dio === 'prometeo' && !t.prima) cantieri(s, s.w[p][k]).forEach(function (b) { out.push({ type: 'costruisci', lav: k, to: b }); });
      });
      if (dio === 'ermes' && t.lav == null) out.push({ type: 'salta' });
    } else if (t.passo === 'muovi2') {   // Artemide: la seconda mossa, facoltativa
      destinazioni(s, p, t.lav, { noSu: t.noSu, escludi: t.da[t.lav] }).forEach(function (to) { out.push({ type: 'muovi', lav: t.lav, to: to }); });
      out.push({ type: 'salta' });
    } else if (t.passo === 'ermes') {    // Ermes: anche l'altro lavoratore può spostarsi in piano
      var altro = 1 - t.lav;
      regioneErmes(s, p, altro).forEach(function (to) { out.push({ type: 'muovi', lav: altro, to: to }); });
      out.push({ type: 'salta' });
    } else if (t.passo === 'costruisci') {
      (t.ermes ? [0, 1] : [t.lav]).forEach(function (k) {
        cantieri(s, s.w[p][k]).forEach(function (b) {
          out.push({ type: 'costruisci', lav: k, to: b });
          if (dio === 'atlante' && s.h[b] < 3) out.push({ type: 'costruisci', lav: k, to: b, cupola: true });
        });
      });
    } else if (t.passo === 'costruisci2') {
      out = seconde(s);
      out.push({ type: 'salta' });
    }
    return out;
  }
  // Demetra ed Efesto: la seconda costruzione possibile dopo la prima.
  function seconde(s) {
    var p = s.turn, t = s.t, dio = dioDi(s, p), k = t.lav, primo = t.costr[0], out = [];
    if (dio === 'demetra') cantieri(s, s.w[p][k]).forEach(function (b) { if (b !== primo) out.push({ type: 'costruisci', lav: k, to: b }); });
    if (dio === 'efesto' && !s.cupola[primo] && s.h[primo] < 3 && libera(s, primo)) out.push({ type: 'costruisci', lav: k, to: primo });
    return out;
  }
  // Uno stato leggero (senza registro e posti) per provare le mosse: lo usano i controlli e i bot.
  function leggero(s) {
    var t = s.t;
    return {
      app: s.app, status: s.status, fase: s.fase, poteri: s.poteri, dei: s.dei, primo: s.primo, sfidante: s.sfidante,
      h: s.h.slice(), cupola: s.cupola.slice(), w: [s.w[0].slice(), s.w[1].slice()], turn: s.turn, turnNo: s.turnNo,
      t: t ? { passo: t.passo, lav: t.lav, da: t.da.slice(), su: t.su, costr: t.costr.slice(), prima: t.prima, ermes: t.ermes, noSu: t.noSu } : null,
      salito: s.salito.slice(), result: s.result, log: null
    };
  }
  // Un'azione va bene se dopo il turno si può ancora finire (vincendo, o arrivando in fondo).
  function continua(s, a) {
    var x = leggero(s);
    applica(x, a, true);
    if (x.status === 'gameOver' || x.fineTurno) return true;
    var az = grezze(x);
    for (var i = 0; i < az.length; i++) if (continua(x, az[i])) return true;
    return false;
  }
  function azioni(s) {
    return grezze(s).filter(function (a) { return continua(s, a); });
  }
  function chiave(a) {
    return a.type + ':' + (a.lav == null ? '' : a.lav) + ':' + (a.to == null ? '' : a.to) + ':' + (a.cupola ? 1 : 0);
  }

  // Esegue un'azione già valida. Con `prova` non comincia il turno dell'altro (serve ai controlli e ai bot).
  function applica(s, a, prova) {
    var p = s.turn, q = 1 - p, t = s.t, dio = dioDi(s, p);
    if (a.type === 'muovi') {
      var k = a.lav, da = s.w[p][k], to = a.to, du = s.h[to] - s.h[da], x = chi(s, to), f = null;
      if (x) {   // Apollo scambia, il Minotauro spinge
        var dove = dio === 'apollo' ? da : oltre(da, to);
        s.w[x.p][x.k] = dove;
        f = { p: x.p, k: x.k, da: to, a: dove };
      }
      s.w[p][k] = to;
      if (du > 0) t.su = true;
      pushLog(s, { t: 'muove', s: p, k: k, da: da, a: to, du: du, f: f });
      if (du > 0 && s.h[to] === 3) return vince(s, p, 'sale');
      if (dio === 'pan' && du <= -2) return vince(s, p, 'pan');
      if (t.passo === 'muovi') {
        var inPiano = dio === 'ermes' && t.lav == null && du === 0;
        t.lav = k;
        if (dio === 'artemide') t.passo = 'muovi2';
        else if (inPiano) { t.ermes = true; t.passo = regioneErmes(s, p, 1 - k).length ? 'ermes' : 'costruisci'; }
        else t.passo = 'costruisci';
      } else t.passo = 'costruisci';   // dopo la seconda mossa di Artemide o di Ermes
      return;
    }
    if (a.type === 'salta') {
      if (t.passo === 'muovi') { t.ermes = true; t.passo = 'costruisci'; pushLog(s, { t: 'fermo', s: p }); }   // Ermes resta fermo
      else if (t.passo === 'costruisci2') return chiudi(s, prova);
      else t.passo = 'costruisci';
      return;
    }
    if (a.type === 'costruisci') {
      var b = a.to, cup = !!a.cupola || s.h[b] === 3;
      if (cup) s.cupola[b] = true; else s.h[b]++;
      pushLog(s, { t: 'costruisce', s: p, k: a.lav, a: b, liv: s.h[b], cup: cup });
      // una cupola su un terzo piano proprio accanto a un avversario al secondo: gli ha tolto la vittoria
      if (cup && s.h[b] === 3 && s.w[q].some(function (w) { return w >= 0 && s.h[w] === 2 && vicine(w, b); })) pushLog(s, { t: 'blocca', s: p, a: b });
      if (t.passo === 'muovi') { t.prima = true; t.lav = a.lav; return; }   // Prometeo costruisce prima di muovere
      t.costr.push(b);
      if (t.passo === 'costruisci') {
        t.lav = a.lav;
        if ((dio === 'demetra' || dio === 'efesto') && seconde(s).length) { t.passo = 'costruisci2'; return; }
      }
      return chiudi(s, prova);
    }
  }
  function chiudi(s, prova) {
    var p = s.turn;
    s.salito[p] = !!s.t.su;
    if (prova) { s.fineTurno = true; return; }
    nuovoTurno(s, 1 - p);
  }

  /* ---------- mosse ---------- */
  function act(state, seat, m) {
    if (!state || state.status !== 'playing') return err('La partita non è in corso.');
    if (nextActor(state) !== seat) return err('Non tocca a te.');
    m = m || {};
    var s = clone(state);
    if (s.fase === 'offri') {
      var d = m.dei;
      if (m.type !== 'offri' || !Array.isArray(d) || d.length !== 2 || d[0] === d[1] || !DIO[d[0]] || !DIO[d[1]]) return err('Scegli due dei diversi.');
      s.offerti = [d[0], d[1]]; s.fase = 'prendi'; s.turn = 1 - s.sfidante;
      pushLog(s, { t: 'offre', s: seat, dei: s.offerti.slice() });
    } else if (s.fase === 'prendi') {
      if (m.type !== 'prendi' || s.offerti.indexOf(m.dio) < 0) return err('Scegli uno dei due dei offerti.');
      s.dei[seat] = m.dio;
      s.dei[s.sfidante] = s.offerti[0] === m.dio ? s.offerti[1] : s.offerti[0];
      s.fase = 'primo'; s.turn = s.sfidante;
      pushLog(s, { t: 'prende', s: seat, dio: m.dio, altro: s.dei[s.sfidante] });
    } else if (s.fase === 'primo') {
      if (m.type !== 'primo' || (m.p !== 0 && m.p !== 1)) return err('Scegli chi comincia.');
      s.primo = m.p; s.fase = 'piazza'; s.turn = m.p;
      pushLog(s, { t: 'primo', s: seat, p: m.p });
    } else if (s.fase === 'piazza') {
      if (m.type !== 'piazza' || !cella(m.to) || !libera(s, m.to)) return err('Metti il lavoratore su una casella libera.');
      var k = s.w[seat][0] < 0 ? 0 : 1;
      s.w[seat][k] = m.to;
      pushLog(s, { t: 'piazza', s: seat, k: k, a: m.to });
      if (k === 1) {
        if (seat === s.primo) s.turn = 1 - seat;
        else { s.fase = 'turno'; nuovoTurno(s, s.primo); }
      }
    } else if (s.fase === 'turno') {
      var key = chiave(m), a = null, az = azioni(s);
      for (var i = 0; i < az.length; i++) if (chiave(az[i]) === key) { a = az[i]; break; }
      if (!a) return err('Mossa non valida.');
      applica(s, a, false);
    } else return err('Mossa non valida.');
    touch(s, state.v);
    return { ok: true, state: s };
  }

  var api = {
    MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS, DEI: DEI, DIO: DIO, VICINI: VICINI,
    newGame: newGame, startGame: startGame, startLocal: startLocal, startBots: startBots, rematch: rematch, setPoteri: setPoteri,
    join: join, addBot: addBot, removeBot: removeBot, seatOf: seatOf,
    nextActor: nextActor, attesi: attesi, act: act, azioni: azioni, grezze: grezze, chiave: chiave,
    applica: applica, leggero: leggero, preparaTurno: preparaTurno, regioneErmes: regioneErmes,
    chi: chi, dioDi: dioDi, vicine: vicine, oltre: oltre, clone: clone, shuffle: shuffle, randInt: randInt,
    _setRng: function (f) { rng = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Cupole = api;
})(typeof window !== 'undefined' ? window : this);
