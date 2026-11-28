/* Visioni: le regole (copia fedele del gioco di carte illustrate in cui si racconta una carta con una frase).
   Da 3 a 6 giocatori, 84 carte disegnate per il sito (visioni/carte.js), 6 carte in mano (7 in tre).
   A ogni turno il Narratore sceglie una carta e dice una frase; gli altri danno la loro carta più simile;
   le carte si mescolano e tutti, tranne il Narratore, votano quella che credono sua.
   - Se tutti o nessuno la trovano: il Narratore 0, gli altri 2 punti ciascuno.
   - Altrimenti: 3 punti al Narratore e a chi l'ha trovata (in tre: 4, se l'ha trovata uno solo).
   - Ognuno, tranne il Narratore, prende 1 punto per ogni voto ricevuto dalle sue carte.
   La partita finisce quando si pesca l'ultima carta del mazzo: vince chi ha più punti (anche a pari merito).
   Il primo Narratore lo sceglie il caso (nel gioco da tavolo è chi trova per primo una frase), poi si va in giro.
   Fasi: racconto (il Narratore) → scelta (gli altri, insieme) → voto (gli altri, insieme) → svelamento → nuovo turno.
   Le mosse degli altri nella scelta e nel voto possono arrivare in qualsiasi ordine (online anche quasi insieme). */
(function (root) {
  'use strict';

  var MIN_PLAYERS = 3, MAX_PLAYERS = 6, N_CARTE = 84, FRASE_MAX = 80, LOG_MAX = 200;
  function manoDi(n) { return n === 3 ? 7 : 6; }
  function giocateDi(n) { return n === 3 ? 2 : 1; }   // in tre gli altri danno due carte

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
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = randInt(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function pushLog(s, e) {
    s.logN = (s.logN || 0) + 1; e.i = s.logN;   // numero progressivo: il registro scorre, il numero no
    s.log = (s.log || []).concat([e]);
    if (s.log.length > LOG_MAX) s.log = s.log.slice(s.log.length - LOG_MAX);
  }
  function touch(s, prevV) { s.v = (prevV || 0) + 1; s.updatedAt = Date.now(); return s; }
  function n(s) { return s.seats.length; }
  function altri(s) { return range(n(s)).filter(function (p) { return p !== s.narr; }); }
  function pulisciFrase(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().slice(0, FRASE_MAX); }

  /* ---------- partita ---------- */
  function newGame(opts) {
    opts = opts || {};
    var now = Date.now(), names = opts.names || [opts.name || ''];
    return {
      app: 'visioni', schema: 1, v: 1, nonce: '', createdAt: now, updatedAt: now,
      mode: opts.local ? 'local' : 'online', status: 'waiting',
      seats: names.map(function (nm, i) { return { keys: (i === 0 && opts.key) ? [opts.key] : [], name: String(nm || '').slice(0, 20) }; }),
      host: 0, bots: {}, deck: [], scarti: [], hand: {}, punti: [],
      narr: 0, fase: 'racconto', frase: '', voce: false, carta: null, giocate: {}, tavolo: [], voti: {}, esito: null,
      turnNo: 0, log: [], logN: 0, result: null
    };
  }
  function setup(s) {
    var k = n(s), p, r;
    s.deck = shuffle(range(N_CARTE).map(function (i) { return i + 1; }));
    s.scarti = []; s.hand = {}; s.punti = range(k).map(function () { return 0; });
    for (p = 0; p < k; p++) s.hand[p] = [];
    for (r = 0; r < manoDi(k); r++) for (p = 0; p < k; p++) s.hand[p].push(s.deck.pop());
    s.narr = randInt(k);
    nuovoTurno(s);
    s.turnNo = 1;
    // la numerazione della cronaca continua nella rivincita: suoni e imprese non si confondono con la partita prima
    s.status = 'playing'; s.result = null; s.esito = null; s.log = []; s.logN = s.logN || 0;
    pushLog(s, { t: 'inizio', s: s.narr });
    return s;
  }
  function nuovoTurno(s) {
    s.fase = 'racconto'; s.frase = ''; s.voce = false; s.carta = null; s.giocate = {}; s.tavolo = []; s.voti = {};
  }
  function startGame(state) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (state.seats.length < MIN_PLAYERS) return { ok: false, error: 'Servono almeno ' + MIN_PLAYERS + ' giocatori (anche bot).' };
    var s = clone(state);
    setup(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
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
  // Tutti quelli che la fase sta aspettando: il Narratore nel racconto, gli altri nella scelta e nel voto.
  function attesi(s) {
    if (!s || s.status !== 'playing') return [];
    if (s.fase === 'racconto') return [s.narr];
    if (s.fase === 'scelta') return altri(s).filter(function (p) { return !s.giocate[p]; });
    if (s.fase === 'voto') return altri(s).filter(function (p) { return s.voti[p] == null; });
    return [];
  }
  // Il primo che si aspetta, a partire dal giocatore dopo il Narratore (per «tocca a…» nelle liste).
  function nextActor(s) {
    var a = attesi(s);
    if (!a.length) return -1;
    if (s.fase === 'racconto') return s.narr;
    for (var i = 1; i <= n(s); i++) { var p = (s.narr + i) % n(s); if (a.indexOf(p) >= 0) return p; }
    return a[0];
  }
  function padrone(s, c) {   // di chi è una carta del tavolo (dopo lo svelamento si legge da s.esito)
    if (c === s.carta) return s.narr;
    var g = s.giocate || {};
    for (var k in g) if (g[k].indexOf(c) >= 0) return +k;
    return -1;
  }

  /* ---------- mosse ---------- */
  function validate(s, p, m) {
    if (!s || s.status !== 'playing') return 'La partita non è in corso.';
    if (!(p >= 0 && p < n(s))) return 'Non sei seduto a questo tavolo.';
    if (!m || typeof m.type !== 'string') return 'Mossa sconosciuta.';
    var mano = s.hand[p] || [];
    switch (m.type) {
      case 'racconta':
        if (s.fase !== 'racconto') return 'Il Narratore ha già raccontato.';
        if (p !== s.narr) return 'Racconta il Narratore.';
        if (mano.indexOf(m.carta) < 0) return 'Quella carta non è nella tua mano.';
        if (!m.voce && !pulisciFrase(m.frase)) return 'Scrivi la frase, oppure scegli di dirla a voce.';
        return null;
      case 'gioca': {
        if (s.fase !== 'scelta') return 'Adesso non si scelgono carte.';
        if (p === s.narr) return 'Il Narratore ha già la sua carta in gioco.';
        if (s.giocate[p]) return 'Hai già dato la tua carta.';
        var c = m.carte, q = giocateDi(n(s));
        if (!Array.isArray(c) || c.length !== q) return q === 2 ? 'Scegli due carte.' : 'Scegli una carta.';
        if (q === 2 && c[0] === c[1]) return 'Scegli due carte diverse.';
        for (var i = 0; i < c.length; i++) if (mano.indexOf(c[i]) < 0) return 'Quella carta non è nella tua mano.';
        return null;
      }
      case 'vota':
        if (s.fase !== 'voto') return 'Adesso non si vota.';
        if (p === s.narr) return 'Il Narratore non vota.';
        if (s.voti[p] != null) return 'Hai già votato.';
        if (s.tavolo.indexOf(m.carta) < 0) return 'Quella carta non è sul tavolo.';
        if ((s.giocate[p] || []).indexOf(m.carta) >= 0) return 'Non puoi votare la tua carta.';
        return null;
      case 'avanti':
        if (s.fase !== 'svelamento') return 'Il turno non è ancora finito.';
        return null;
    }
    return 'Mossa sconosciuta.';
  }
  function act(state, seat, m) {
    var err = validate(state, seat, m);
    if (err) return { ok: false, error: err };
    var s = clone(state), p = seat;
    switch (m.type) {
      case 'racconta':
        s.hand[p] = s.hand[p].filter(function (c) { return c !== m.carta; });
        s.carta = m.carta; s.voce = !!m.voce; s.frase = pulisciFrase(m.frase);
        s.fase = 'scelta'; s.giocate = {};
        pushLog(s, { t: 'racconta', s: p, frase: s.frase, voce: s.voce });
        break;
      case 'gioca':
        s.hand[p] = s.hand[p].filter(function (c) { return m.carte.indexOf(c) < 0; });
        s.giocate[p] = m.carte.slice();
        pushLog(s, { t: 'gioca', s: p });
        if (!attesi(s).length) {
          var tav = [s.carta];
          altri(s).forEach(function (q) { tav = tav.concat(s.giocate[q]); });
          s.tavolo = shuffle(tav); s.voti = {}; s.fase = 'voto';
          pushLog(s, { t: 'tavolo', k: s.tavolo.length });
        }
        break;
      case 'vota':
        s.voti[p] = m.carta;
        pushLog(s, { t: 'vota', s: p });
        if (!attesi(s).length) svela(s);
        break;
      case 'avanti':
        fineTurno(s);
        break;
    }
    touch(s, state.v);
    return { ok: true, state: s };
  }

  /* ---------- punteggio ---------- */
  // Quanti punti prende ognuno in questo turno, e perché (per lo svelamento e per le prove).
  function conta(s) {
    var k = n(s), g = range(k).map(function () { return 0; }), A = altri(s);
    var trovati = A.filter(function (q) { return s.voti[q] === s.carta; });
    var tipo = trovati.length === 0 ? 'nessuno' : trovati.length === A.length ? 'tutti' : 'alcuni';
    if (tipo !== 'alcuni') A.forEach(function (q) { g[q] += 2; });
    else {
      var premio = (k === 3 && trovati.length === 1) ? 4 : 3;
      g[s.narr] += premio;
      trovati.forEach(function (q) { g[q] += premio; });
    }
    var bonus = range(k).map(function () { return 0; });
    A.forEach(function (q) { var o = padrone(s, s.voti[q]); if (o >= 0 && o !== s.narr && o !== q) { g[o] += 1; bonus[o] += 1; } });
    return { guadagni: g, trovati: trovati, tipo: tipo, bonus: bonus };
  }
  function svela(s) {
    var r = conta(s), chi = {};
    s.tavolo.forEach(function (c) { chi[c] = padrone(s, c); });
    r.guadagni.forEach(function (x, q) { s.punti[q] += x; });
    s.esito = { narr: s.narr, carta: s.carta, frase: s.frase, voce: s.voce, tavolo: s.tavolo.slice(), chi: chi, voti: clone(s.voti),
      guadagni: r.guadagni, bonus: r.bonus, trovati: r.trovati, tipo: r.tipo, turno: s.turnNo };
    s.fase = 'svelamento';
    pushLog(s, { t: 'svela', s: s.narr, tipo: r.tipo, trovati: r.trovati, g: r.guadagni });
  }
  function fineTurno(s) {
    var k = n(s), finito = false;
    s.scarti = s.scarti.concat(s.tavolo);
    // si pesca dal giocatore dopo il Narratore; quando esce l'ultima carta del mazzo la partita finisce
    if (!s.deck.length) finito = true;
    for (var i = 1; i <= k && !finito; i++) {
      var q = (s.narr + i) % k;
      while (s.hand[q].length < manoDi(k) && s.deck.length) s.hand[q].push(s.deck.pop());
      if (!s.deck.length) finito = true;
    }
    if (finito) {
      var max = Math.max.apply(null, s.punti);
      var vincitori = range(k).filter(function (q) { return s.punti[q] === max; });
      s.status = 'gameOver'; s.fase = 'fine';
      s.result = { winners: vincitori, winner: vincitori[0], punti: s.punti.slice(), turni: s.turnNo };
      pushLog(s, { t: 'fine', w: vincitori });
      return;
    }
    s.narr = (s.narr + 1) % k;
    nuovoTurno(s);
    s.turnNo++;
    pushLog(s, { t: 'turno', s: s.narr });
  }

  /* ---------- quello che un giocatore può sapere ---------- */
  // Per i bot (e per le prove): la mano degli altri, il mazzo e di chi sono le carte sul tavolo restano nascosti.
  function vista(state, p) {
    var s = clone(state), k = n(s);
    for (var q = 0; q < k; q++) if (q !== p) s.hand[q] = (s.hand[q] || []).map(function () { return 0; });
    s.deck = s.deck.map(function () { return 0; });
    if (s.fase !== 'svelamento' && p !== s.narr) s.carta = null;
    var g = {};
    Object.keys(s.giocate || {}).forEach(function (q) { g[q] = +q === p || s.fase === 'svelamento' ? s.giocate[q] : s.giocate[q].map(function () { return 0; }); });
    s.giocate = g;
    if (s.fase !== 'svelamento') { var v = {}; Object.keys(s.voti || {}).forEach(function (q) { v[q] = +q === p ? s.voti[q] : 0; }); s.voti = v; }
    return s;
  }

  var api = {
    MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS, N_CARTE: N_CARTE, FRASE_MAX: FRASE_MAX,
    manoDi: manoDi, giocateDi: giocateDi,
    newGame: newGame, startGame: startGame, startBots: startBots, rematch: rematch, join: join, addBot: addBot, removeBot: removeBot,
    seatOf: seatOf, attesi: attesi, nextActor: nextActor, validate: validate, act: act, conta: conta, vista: vista, padrone: padrone,
    clone: clone, shuffle: shuffle, randInt: randInt, pulisciFrase: pulisciFrase,
    _setRng: function (f) { rng = f; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Visioni = api;
})(typeof window !== 'undefined' ? window : this);
