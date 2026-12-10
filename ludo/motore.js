/* Ludo: le regole pure, senza interfaccia (si usa nella pagina e nei test con node).
   Il gioco tradizionale, da 2 a 4 giocatori, con le regole più diffuse:
   - Ognuno ha 4 pedine nella sua base. Al proprio turno si tira il dado.
   - Per far uscire una pedina serve un 6: va sulla casella di partenza del suo colore.
   - Le pedine girano in senso orario per tutto il percorso e poi salgono la colonna del loro colore fino a casa,
     al centro. Per entrare a casa serve il numero esatto.
   - Chi fa 6 tira di nuovo; al terzo 6 di fila il turno passa senza muovere.
   - Chi arriva su una casella con pedine avversarie le «mangia»: tornano nella loro base, e chi ha mangiato tira
     di nuovo. Sulle caselle sicure (le 4 partenze e le 4 stelle) non si mangia e ci stanno anche colori diversi.
   - Anche chi porta una pedina a casa tira di nuovo. Le pedine si scavalcano sempre: niente blocchi.
   - Se nessuna pedina può muovere, il turno passa (dopo un 6 si tira ancora). Con una sola mossa possibile la
     pedina si muove da sola.
   - Vince chi porta per primo a casa tutte e 4 le pedine.

   Posizioni: per ogni pedina il cammino fatto dal suo colore: -1 in base, 0..50 sul percorso (0 = partenza),
   51..55 nella colonna di casa, 56 a casa. Sul percorso la casella è (PARTENZA[colore] + pos) % 52.
   Colori: 0 rosso, 1 verde, 2 giallo, 3 blu, in senso orario sul tabellone; in 2 si gioca rosso contro giallo,
   in 3 rosso, verde e giallo. Si gioca nell'ordine dei posti, che è anche il senso orario dei colori. */
(function (root) {
  'use strict';

  var MIN_PLAYERS = 2, MAX_PLAYERS = 4, PEDINE = 4, GIRO = 52, ULTIMA = 50, CASA = 56, LOG_MAX = 220;
  var PARTENZA = [0, 13, 26, 39], STELLE = [8, 21, 34, 47], SICURE = PARTENZA.concat(STELLE);
  var NOMI_COLORE = ['rosso', 'verde', 'giallo', 'blu'];
  var COLORI_PER_N = { 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };

  /* ---------- caso ---------- */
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
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pushLog(s, e) {
    s.logN = (s.logN || 0) + 1; e.i = s.logN;
    s.log = (s.log || []).concat([e]);
    if (s.log.length > LOG_MAX) s.log = s.log.slice(s.log.length - LOG_MAX);
  }
  function touch(s, prevV) { s.v = (prevV || 0) + 1; s.updatedAt = Date.now(); return s; }
  function n(s) { return s.seats.length; }

  /* ---------- tabellone ---------- */
  function sicura(c) { return SICURE.indexOf(c) >= 0; }
  // la casella del percorso dove sta una pedina (-1 se è in base, nella colonna o a casa)
  function casella(s, p, pos) { return pos >= 0 && pos <= ULTIMA ? (PARTENZA[s.colori[p]] + pos) % GIRO : -1; }
  // dove arriva la pedina k col dado d, o null se non può muovere
  function arrivo(s, p, k, d) {
    var pos = s.pedine[p][k];
    if (pos === -1) return d === 6 ? 0 : null;
    if (pos >= CASA) return null;
    return pos + d <= CASA ? pos + d : null;
  }
  // le pedine che possono muovere col dado d (una sola per ogni posizione: due pedine in base fanno la stessa mossa)
  function mosse(s, p, d) {
    var out = [], viste = {};
    if (!d) return out;
    for (var k = 0; k < PEDINE; k++) {
      var pos = s.pedine[p][k];
      if (arrivo(s, p, k, d) == null || viste[pos]) continue;
      viste[pos] = 1; out.push(k);
    }
    return out;
  }
  // le pedine avversarie che si mangiano arrivando sulla casella c del percorso
  function vittime(s, p, c) {
    var out = [];
    if (c < 0 || sicura(c)) return out;
    for (var q = 0; q < n(s); q++) {
      if (q === p) continue;
      for (var k = 0; k < PEDINE; k++) if (casella(s, q, s.pedine[q][k]) === c) out.push([q, k]);
    }
    return out;
  }
  function aCasa(s, p) { return s.pedine[p].filter(function (x) { return x === CASA; }).length; }
  // quanta strada ha fatto un giocatore (per la classifica e per i bot): 0..224
  function strada(s, p) { return s.pedine[p].reduce(function (t, x) { return t + Math.max(0, x + 1); }, 0); }
  function prossimo(s) { s.turn = (s.turn + 1) % n(s); s.sei = 0; s.fase = 'tira'; s.dado = null; }

  /* ---------- partita ---------- */
  function newGame(opts) {
    opts = opts || {};
    var now = Date.now(), names = opts.names || [opts.name || ''];
    return {
      app: 'ludo', schema: 1, v: 1, nonce: '', createdAt: now, updatedAt: now,
      mode: opts.local ? 'local' : 'online', status: 'waiting',
      seats: names.map(function (nm, i) { return { keys: (i === 0 && opts.key) ? [opts.key] : [], name: String(nm || '').slice(0, 20) }; }),
      host: 0, bots: {}, colori: [], pedine: {}, turn: 0, fase: 'tira', dado: null, sei: 0,
      log: [], logN: 0, result: null
    };
  }
  function setup(s) {
    var k = n(s);
    s.colori = COLORI_PER_N[k].slice();
    s.pedine = {};
    for (var p = 0; p < k; p++) s.pedine[p] = [-1, -1, -1, -1];
    s.turn = randInt(k); s.fase = 'tira'; s.dado = null; s.sei = 0;
    // la numerazione della cronaca continua nella rivincita: suoni e imprese non si confondono con la partita prima
    s.status = 'playing'; s.result = null; s.log = []; s.logN = s.logN || 0;
    pushLog(s, { t: 'inizio', s: s.turn });
    return s;
  }
  function startGame(state) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (state.seats.length < MIN_PLAYERS) return { ok: false, error: 'Servono almeno 2 giocatori.' };
    if (state.seats.length > MAX_PLAYERS) return { ok: false, error: 'Al massimo ' + MAX_PLAYERS + ' giocatori.' };
    var s = clone(state);
    setup(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function startLocal(names) { return setup(newGame({ local: true, names: names })); }
  // Contro il computer: il posto 0 è di chi gioca, gli altri sono bot del livello scelto.
  function startBots(names, level) {
    var s = newGame({ local: true, names: names });
    s.mode = 'bot';
    for (var i = 1; i < names.length; i++) s.bots[i] = level;
    return setup(s);
  }
  function rematch(state) {
    if (!state || state.status !== 'gameOver') return { ok: false, error: 'La partita non è finita.' };
    var s = clone(state);
    setup(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function join(state, key, name) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (state.seats.length >= MAX_PLAYERS) return { ok: false, error: 'Il tavolo è pieno (' + MAX_PLAYERS + ' giocatori).' };
    if (seatOf(state, key) >= 0) return { ok: false, error: 'Sei già seduto.' };
    var s = clone(state);
    s.seats.push({ keys: key ? [key] : [], name: String(name || '').slice(0, 20) });
    touch(s, state.v);
    return { ok: true, state: s };
  }
  // Nella sala d'attesa chi ha creato la partita può aggiungere o togliere bot.
  function addBot(state, level, name) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (state.seats.length >= MAX_PLAYERS) return { ok: false, error: 'Il tavolo è pieno.' };
    var s = clone(state);
    s.seats.push({ keys: [], name: String(name || 'Bot').slice(0, 20) });
    s.bots = s.bots || {};
    s.bots[s.seats.length - 1] = level;
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function removeBot(state, seat) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (!state.bots || !state.bots[seat]) return { ok: false, error: 'Non è un bot.' };
    var s = clone(state), bots = {};
    s.seats.splice(seat, 1);
    Object.keys(state.bots).forEach(function (k) { var i = +k; if (i !== seat) bots[i > seat ? i - 1 : i] = state.bots[k]; });
    s.bots = bots;
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function seatOf(state, key) {
    if (!state || !key) return -1;
    for (var i = 0; i < state.seats.length; i++) if ((state.seats[i].keys || []).indexOf(key) >= 0) return i;
    return -1;
  }
  function addSeatKey(state, seat, key) {
    var s = clone(state);
    s.seats.forEach(function (x, i) { if (i !== seat) x.keys = (x.keys || []).filter(function (k) { return k !== key; }); });
    var keys = (s.seats[seat].keys || []).filter(function (k) { return k !== key; });
    keys.push(key);
    s.seats[seat].keys = keys.slice(-6);
    touch(s, state.v);
    return { ok: true, state: s };
  }

  /* ---------- il turno ---------- */
  function tira(s, p) {
    var d = randInt(6) + 1;
    s.sei = d === 6 ? (s.sei || 0) + 1 : 0;
    pushLog(s, { t: 'dado', s: p, d: d });
    if (s.sei >= 3) { pushLog(s, { t: 'tresei', s: p }); prossimo(s); return; }
    var ms = mosse(s, p, d);
    if (!ms.length) {
      pushLog(s, { t: 'ferma', s: p, d: d });
      if (d === 6) { s.fase = 'tira'; s.dado = null; } else prossimo(s);
      return;
    }
    s.dado = d; s.fase = 'muovi';
    if (ms.length === 1) muovi(s, p, ms[0], true);
  }
  function muovi(s, p, k, auto) {
    var d = s.dado, da = s.pedine[p][k], a = arrivo(s, p, k, d);
    s.pedine[p][k] = a;
    var c = casella(s, p, a), prese = vittime(s, p, c), bonus = d === 6;
    pushLog(s, { t: 'muove', s: p, k: k, da: da, a: a, d: d, auto: !!auto });
    if (prese.length) {
      var per = {};
      prese.forEach(function (x) { s.pedine[x[0]][x[1]] = -1; (per[x[0]] = per[x[0]] || []).push(x[1]); });
      Object.keys(per).forEach(function (q) { pushLog(s, { t: 'mangia', s: p, q: +q, ks: per[q], c: c, k: k }); });
      bonus = true;
    }
    if (a === CASA) {
      pushLog(s, { t: 'casa', s: p, k: k, n: aCasa(s, p) });
      if (aCasa(s, p) === PEDINE) { fine(s, p); return; }
      bonus = true;
    }
    s.dado = null;
    if (bonus) { s.fase = 'tira'; pushLog(s, { t: 'ancora', s: p, why: prese.length ? 'mangia' : a === CASA ? 'casa' : 'sei' }); }
    else prossimo(s);
  }
  function fine(s, p) {
    s.status = 'gameOver'; s.fase = null; s.dado = null;
    var casa = [], strade = [];
    for (var q = 0; q < n(s); q++) { casa.push(aCasa(s, q)); strade.push(strada(s, q)); }
    s.result = { winner: p, casa: casa, strada: strade };
    pushLog(s, { t: 'vince', s: p });
  }
  function nextActor(s) { return s && s.status === 'playing' ? s.turn : -1; }
  function waitingFor(s) { var a = nextActor(s); return a >= 0 ? [a] : []; }
  function validate(s, seat, m) {
    if (!s || s.status !== 'playing') return 'La partita non è in corso.';
    if (typeof seat !== 'number' || seat < 0 || seat >= n(s)) return 'Non sei seduto a questo tavolo.';
    if (seat !== s.turn) return 'Non è il tuo turno.';
    if (!m || typeof m !== 'object') return 'Mossa non valida.';
    if (m.type === 'tira') return s.fase === 'tira' ? null : 'Prima muovi una pedina.';
    if (m.type === 'muovi') {
      if (s.fase !== 'muovi') return 'Prima tira il dado.';
      if (typeof m.k !== 'number' || m.k < 0 || m.k >= PEDINE) return 'Scegli una pedina.';
      return arrivo(s, seat, m.k, s.dado) != null ? null : (s.pedine[seat][m.k] === -1 ? 'Per uscire dalla base serve un 6.' : 'Questa pedina non può fare ' + s.dado + '.');
    }
    return 'Mossa sconosciuta.';
  }
  function act(state, seat, m) {
    var err = validate(state, seat, m);
    if (err) return { ok: false, error: err };
    var s = clone(state);
    if (m.type === 'tira') tira(s, seat); else muovi(s, seat, m.k, false);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function legalMoves(s, seat) {
    if (nextActor(s) !== seat) return [];
    if (s.fase === 'tira') return [{ type: 'tira' }];
    return mosse(s, seat, s.dado).map(function (k) { return { type: 'muovi', k: k }; });
  }

  var api = {
    MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS, PEDINE: PEDINE, GIRO: GIRO, ULTIMA: ULTIMA, CASA: CASA,
    PARTENZA: PARTENZA, STELLE: STELLE, SICURE: SICURE, NOMI_COLORE: NOMI_COLORE, COLORI_PER_N: COLORI_PER_N,
    sicura: sicura, casella: casella, arrivo: arrivo, mosse: mosse, vittime: vittime, aCasa: aCasa, strada: strada,
    newGame: newGame, startGame: startGame, startLocal: startLocal, startBots: startBots, rematch: rematch, join: join,
    addBot: addBot, removeBot: removeBot, seatOf: seatOf, addSeatKey: addSeatKey,
    validate: validate, act: act, nextActor: nextActor, waitingFor: waitingFor, legalMoves: legalMoves, clone: clone,
    randInt: randInt, _setRng: function (f) { rng = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Ludo = api;
})(typeof window !== 'undefined' ? window : this);
