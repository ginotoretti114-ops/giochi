/* Due Imperi: le regole (copia fedele del famoso gioco per due di civiltà antiche e meraviglie, con nomi e grafica nostri).
   Le carte stanno in due-imperi/carte.js. In breve:
   - Preparazione: 7 monete a testa, 5 gettoni progresso a caso sul tabellone, la pedina del conflitto al centro.
     Scelta delle meraviglie: 4 a caso, il primo giocatore ne prende 1, il secondo 2, il primo l'ultima; altre 4,
     il secondo ne prende 1, il primo 2, il secondo l'ultima. Le 4 avanzate escono dal gioco.
   - Tre ere: in ognuna 20 carte disposte a strati (era I a piramide, era II a piramide rovesciata, era III con 3 gilde),
     una fila scoperta e una coperta. Si prende una carta libera (non coperta da altre) e: la si costruisce pagando,
     la si scarta per 2 monete + 1 per ogni carta gialla, oppure la si usa per costruire una propria meraviglia.
   - Costi: risorse proprie (carte marroni e grigie, scelte di gialle e meraviglie), le altre si comprano a 2 monete +
     1 per ogni risorsa uguale che l'avversario produce con carte marroni e grigie (1 moneta con le carte «riserva»).
     Con il simbolo di catena giusto la carta è gratis.
   - Vittorie immediate: militare (la pedina arriva alla capitale avversaria) e scientifica (6 simboli diversi).
     Altrimenti, alla fine dell'era III, vince chi ha più punti (pari: più punti blu; ancora pari: vincono tutti e due).
   - Una coppia di simboli scientifici uguali fa prendere un gettone progresso; solo 7 meraviglie su 8 si costruiscono;
     all'inizio di un'era chi ha la pedina dalla sua parte (o, al centro, chi ha giocato l'ultima carta) sceglie chi comincia. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var D = node ? require('./carte.js') : root.DueImperiCarte;
  var CARTE = D.CARTE, MERAVIGLIE = D.MERAVIGLIE, PROGRESSI = D.PROGRESSI;
  var MER = {}, PROG = {};
  MERAVIGLIE.forEach(function (m) { MER[m.id] = m; });
  PROGRESSI.forEach(function (g) { PROG[g.id] = g; });
  var RIS = ['L', 'A', 'P', 'V', 'C'];
  var MIN_PLAYERS = 2, MAX_PLAYERS = 2, LOG_MAX = 400;
  var FORME = { 1: [2, 3, 4, 5, 6], 2: [6, 5, 4, 3, 2], 3: [2, 3, 4, 2, 4, 3, 2] };

  function carta(id) { return CARTE[id - 1]; }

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
  function pushLog(s, e) {
    if (!s.log) return;
    s.logN = (s.logN || 0) + 1; e.i = s.logN;
    s.log.push(e);
    if (s.log.length > LOG_MAX) s.log = s.log.slice(s.log.length - LOG_MAX);
  }
  function touch(s, prevV) { s.v = (prevV || 0) + 1; s.updatedAt = Date.now(); return s; }
  function err(t) { return { ok: false, error: t }; }

  /* ---------- la disposizione delle carte di un'era ---------- */
  // x in mezze carte (una carta è larga 2): una carta della fila sotto copre quelle sopra se |dx| = 1.
  var LAYOUT = {};
  [1, 2, 3].forEach(function (eta) {
    var righe = FORME[eta], slot = [];
    righe.forEach(function (n, r) {
      for (var i = 0; i < n; i++) {
        var x = (i - (n - 1) / 2) * 2;
        if (eta === 3 && r === 3) x = i === 0 ? -2 : 2;   // la fila stretta in mezzo all'era III
        slot.push({ r: r, x: x, su: r % 2 === 0 });
      }
    });
    slot.forEach(function (a) {
      a.coperta = [];
      slot.forEach(function (b, j) { if (b.r === a.r + 1 && Math.abs(b.x - a.x) === 1) a.coperta.push(j); });
    });
    LAYOUT[eta] = slot;
  });
  function libero(s, i) {
    var sl = s.struttura[i];
    if (!sl || sl.c == null) return false;
    var cop = LAYOUT[s.eta][i].coperta;
    for (var k = 0; k < cop.length; k++) if (s.struttura[cop[k]].c != null) return false;
    return true;
  }
  function liberi(s) { var o = []; for (var i = 0; i < s.struttura.length; i++) if (libero(s, i)) o.push(i); return o; }
  function scopri(s) {
    s.struttura.forEach(function (sl, i) { if (sl.c != null && !sl.su && libero(s, i)) sl.su = true; });
  }
  function distribuisci(s, eta) {
    var mazzo = CARTE.filter(function (x) { return x.eta === eta && x.col !== 'viola'; }).map(function (x) { return x.id; });
    shuffle(mazzo);
    mazzo = mazzo.slice(3);   // tre carte a caso escono senza essere viste
    if (eta === 3) mazzo = mazzo.concat(shuffle(CARTE.filter(function (x) { return x.col === 'viola'; }).map(function (x) { return x.id; })).slice(0, 3));
    shuffle(mazzo);
    s.eta = eta;
    s.struttura = LAYOUT[eta].map(function (l, i) { return { c: mazzo[i], su: l.su }; });
  }

  /* ---------- città e risorse ---------- */
  function ha(s, p, g) { return s.progMiei[p].indexOf(g) >= 0; }
  function conta(s, p, col) { var n = 0; s.citta[p].forEach(function (id) { if (carta(id).col === col) n++; }); return n; }
  function costruite(s, p) { return s.meraviglie[p].filter(function (w) { return w.carta != null; }).length; }
  function produzione(s, p) {
    var o = { L: 0, A: 0, P: 0, V: 0, C: 0 };
    s.citta[p].forEach(function (id) { var x = carta(id); if (x.prod) RIS.forEach(function (r) { o[r] += x.prod[r] || 0; }); });
    return o;
  }
  function scelte(s, p) {
    var o = [];
    s.citta[p].forEach(function (id) { var x = carta(id); if (x.scelta) o.push(x.scelta); });
    s.meraviglie[p].forEach(function (w) { if (w.carta != null && MER[w.id].scelta) o.push(MER[w.id].scelta); });
    return o;
  }
  // Il prezzo di una risorsa comprata: 2 + quante ne produce l'avversario con carte marroni e grigie, 1 con una riserva.
  function prezzo(s, p, r) {
    var fisso = s.citta[p].some(function (id) { var t = carta(id).tariffa; return t && t.indexOf(r) >= 0; });
    if (fisso) return 1;
    return 2 + produzione(s, 1 - p)[r];
  }
  function catene(s, p) { var o = {}; s.citta[p].forEach(function (id) { var c = carta(id).catena; if (c) o[c] = true; }); return o; }
  // Le monete per comprare le risorse che mancano, con le scelte assegnate nel modo migliore e lo sconto di 2 risorse.
  function commercio(s, p, req, sconto) {
    var prod = produzione(s, p), sc = scelte(s, p), prezzi = {}, manca = {};
    RIS.forEach(function (r) { prezzi[r] = prezzo(s, p, r); manca[r] = Math.max(0, (req[r] || 0) - prod[r]); });
    var best = Infinity;
    (function prova(k) {
      if (k === sc.length) {
        var unita = [];
        RIS.forEach(function (r) { for (var i = 0; i < manca[r]; i++) unita.push(prezzi[r]); });
        unita.sort(function (a, b) { return b - a; });
        var tot = 0;
        for (var i = sconto; i < unita.length; i++) tot += unita[i];
        if (tot < best) best = tot;
        return;
      }
      var usata = false;
      sc[k].forEach(function (r) { if (manca[r] > 0) { usata = true; manca[r]--; prova(k + 1); manca[r]++; } });
      if (!usata) prova(k + 1);
    })(0);
    return best;
  }
  // Quanto costa a p una carta (o una meraviglia): { gratis, monete, commercio, puo }.
  function costo(s, p, x, mer) {
    if (!mer && x.da && catene(s, p)[x.da]) return { gratis: true, monete: 0, commercio: 0, puo: true };
    var sconto = mer ? (ha(s, p, 'architettura') ? 2 : 0) : (x.col === 'blu' && ha(s, p, 'muratura') ? 2 : 0);
    var com = commercio(s, p, x.costo, sconto), tot = (x.costo.m || 0) + com;
    return { gratis: false, monete: tot, commercio: com, puo: s.monete[p] >= tot };
  }
  function valoreScarto(s, p) { return 2 + conta(s, p, 'giallo'); }
  function simboli(s, p) {
    var o = {};
    s.citta[p].forEach(function (id) { var x = carta(id); if (x.sci) o[x.sci] = (o[x.sci] || 0) + 1; });
    if (ha(s, p, 'legge')) o.bilancia = (o.bilancia || 0) + 1;
    return o;
  }

  /* ---------- partita ---------- */
  function newGame(opts) {
    opts = opts || {};
    var now = Date.now(), names = opts.names || [opts.name || ''];
    return {
      app: 'dueimperi', schema: 1, v: 1, nonce: '', createdAt: now, updatedAt: now,
      mode: opts.local ? 'local' : 'online', status: 'waiting',
      seats: names.map(function (nm, i) { return { keys: (i === 0 && opts.key) ? [opts.key] : [], name: String(nm || '').slice(0, 20) }; }),
      host: 0, bots: {}, fase: null, primo: 0, turn: 0, attivo: 0, ultimo: 0, ripeti: false,
      draft: null, meraviglie: [[], []], tolte: [], eta: 0, struttura: [], scarti: [],
      citta: [[], []], monete: [7, 7], conflitto: 0, saccheggi: [[true, true], [true, true]],
      progressi: [], progFuori: [], progMiei: [[], []], pescati: [], attesa: [],
      turnNo: 0, log: [], logN: 0, result: null
    };
  }
  function setup(s) {
    var m = shuffle(MERAVIGLIE.map(function (x) { return x.id; })), g = shuffle(PROGRESSI.map(function (x) { return x.id; }));
    s.primo = randInt(2);
    var a = s.primo, b = 1 - a;
    s.status = 'playing'; s.fase = 'meraviglie'; s.result = null; s.log = []; s.logN = 0; s.turnNo = 0;
    s.draft = { gruppi: [m.slice(0, 4), m.slice(4, 8)], g: 0, k: 0, offerte: m.slice(0, 4), ordine: [[a, b, b, a], [b, a, a, b]] };
    s.meraviglie = [[], []]; s.tolte = []; s.eta = 0; s.struttura = []; s.scarti = [];
    s.citta = [[], []]; s.monete = [7, 7]; s.conflitto = 0; s.saccheggi = [[true, true], [true, true]];
    s.progressi = g.slice(0, 5); s.progFuori = g.slice(5); s.progMiei = [[], []]; s.pescati = []; s.attesa = [];
    s.turn = a; s.attivo = a; s.ultimo = a; s.ripeti = false;
    pushLog(s, { t: 'inizio', s: a });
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
  function startLocal(names) { return setup(newGame({ local: true, names: names })); }
  function startBots(names, level) {
    var s = newGame({ local: true, names: names });
    s.mode = 'bot'; s.bots[1] = level;
    return setup(s);
  }
  function rematch(state) {
    if (!state || state.status !== 'gameOver') return err('La partita non è finita.');
    var s = clone(state);
    setup(s);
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
    if (s.fase === 'meraviglie') return s.draft.ordine[s.draft.g][s.draft.k];
    if (s.attesa.length) return s.attesa[0].p;
    return s.turn;
  }
  function attesi(s) { var a = nextActor(s); return a >= 0 ? [a] : []; }

  /* ---------- effetti ---------- */
  function perde(s, p, n) { var tolte = Math.min(n, s.monete[p]); s.monete[p] -= tolte; return tolte; }
  function vince(s, winners, motivo) {
    s.status = 'gameOver'; s.fase = 'fine'; s.attesa = [];
    s.result = { winners: winners, winner: winners.length === 1 ? winners[0] : -1, motivo: motivo, punti: [punti(s, 0), punti(s, 1)] };
    pushLog(s, { t: 'vince', w: winners, motivo: motivo });
  }
  function militare(s, p, n) {
    var q = 1 - p, dir = p === 0 ? 1 : -1;
    for (var k = 0; k < n && s.status === 'playing'; k++) {
      s.conflitto += dir;
      var c = s.conflitto * dir;   // quanto la pedina è avanzata verso la capitale di q
      if (c === 3 && s.saccheggi[q][0]) { s.saccheggi[q][0] = false; pushLog(s, { t: 'saccheggio', s: q, n: perde(s, q, 2) }); }
      if (c === 6 && s.saccheggi[q][1]) { s.saccheggi[q][1] = false; pushLog(s, { t: 'saccheggio', s: q, n: perde(s, q, 5) }); }
      if (c >= 9) { s.conflitto = 9 * dir; vince(s, [p], 'militare'); }
    }
  }
  function distinti(s, p) { return Object.keys(simboli(s, p)).length; }
  function controllaScienza(s, p) { if (s.status === 'playing' && distinti(s, p) >= 6) vince(s, [p], 'scientifica'); }
  function quanteNelPiu(s, cols) {
    var n = [0, 1].map(function (p) { var t = 0; cols.forEach(function (col) { t += conta(s, p, col); }); return t; });
    return Math.max(n[0], n[1]);
  }
  function effettiCarta(s, p, id, viaCatena) {
    var x = carta(id), q = 1 - p;
    s.citta[p].push(id);
    if (viaCatena && ha(s, p, 'urbanistica')) s.monete[p] += 4;
    if (x.monete) s.monete[p] += x.monete;
    switch (x.extra) {
      case 'commercio': s.monete[p] += 3 * conta(s, p, 'grigio'); break;
      case 'porto': s.monete[p] += 2 * conta(s, p, 'marrone'); break;
      case 'armeria': s.monete[p] += conta(s, p, 'rosso'); break;
      case 'faro': s.monete[p] += conta(s, p, 'giallo'); break;
      case 'arena': s.monete[p] += 2 * costruite(s, p); break;
      case 'g-gialle': s.monete[p] += quanteNelPiu(s, ['giallo']); break;
      case 'g-materie': s.monete[p] += quanteNelPiu(s, ['marrone', 'grigio']); break;
      case 'g-blu': s.monete[p] += quanteNelPiu(s, ['blu']); break;
      case 'g-verdi': s.monete[p] += quanteNelPiu(s, ['verde']); break;
      case 'g-rosse': s.monete[p] += quanteNelPiu(s, ['rosso']); break;
    }
    if (x.scudi) militare(s, p, x.scudi + (ha(s, p, 'strategia') ? 1 : 0));
    if (x.sci && s.status === 'playing') {
      if (simboli(s, p)[x.sci] === 2 && s.progressi.length) s.attesa.push({ tipo: 'progresso', p: p });
      controllaScienza(s, p);
    }
  }
  function prendiProgresso(s, p, g) {
    s.progMiei[p].push(g);
    pushLog(s, { t: 'progresso', s: p, g: g });
    if (g === 'agricoltura' || g === 'urbanistica') s.monete[p] += 6;
    if (g === 'legge') controllaScienza(s, p);
  }
  function costruisciMeraviglia(s, p, m, id) {
    var w = s.meraviglie[p].filter(function (x) { return x.id === m; })[0], M = MER[m], q = 1 - p;
    w.carta = id;
    pushLog(s, { t: 'meraviglia', s: p, m: m });
    if (M.monete) s.monete[p] += M.monete;
    if (M.toglie) pushLog(s, { t: 'toglie', s: q, n: perde(s, q, M.toglie) });
    if (M.scudi) militare(s, p, M.scudi);
    if (s.status !== 'playing') return;
    if (M.distruggi && conta(s, q, M.distruggi)) s.attesa.push({ tipo: 'distruggi', p: p, col: M.distruggi });
    if (M.biblioteca && s.progFuori.length) {
      var f = shuffle(s.progFuori.slice());
      s.pescati = f.slice(0, 3);
      s.attesa.push({ tipo: 'biblioteca', p: p });
    }
    if (M.mausoleo && s.scarti.length) s.attesa.push({ tipo: 'mausoleo', p: p });
    if (M.ripeti || ha(s, p, 'teologia')) s.ripeti = true;
    // si costruiscono solo 7 meraviglie: l'ottava esce dal gioco
    if (costruite(s, 0) + costruite(s, 1) === 7) {
      [0, 1].forEach(function (pp) {
        s.meraviglie[pp] = s.meraviglie[pp].filter(function (x) {
          if (x.carta != null) return true;
          s.tolte.push(x.id); pushLog(s, { t: 'tolta', s: pp, m: x.id });
          return false;
        });
      });
    }
  }
  // Dopo un'azione (e dopo ogni scelta in attesa): avanti col turno, o fine dell'era.
  function avanti(s) {
    if (s.status !== 'playing' || s.attesa.length) return;
    var p = s.attivo;
    if (!s.struttura.some(function (x) { return x.c != null; })) {
      s.ultimo = p; s.ripeti = false;
      if (s.eta === 3) return finePartita(s);
      // chi ha la pedina dalla sua parte (è più debole) sceglie chi comincia; al centro sceglie chi ha giocato per ultimo
      var chi = s.conflitto > 0 ? 1 : s.conflitto < 0 ? 0 : p;
      s.attesa.push({ tipo: 'inizio', p: chi });
      return;
    }
    if (s.ripeti) { s.ripeti = false; s.turn = p; pushLog(s, { t: 'ripete', s: p }); }
    else s.turn = 1 - p;
    s.turnNo++;
  }
  function finePartita(s) {
    var a = punti(s, 0), b = punti(s, 1), w;
    if (a.totale !== b.totale) w = [a.totale > b.totale ? 0 : 1];
    else if (a.blu !== b.blu) w = [a.blu > b.blu ? 0 : 1];
    else w = [0, 1];
    vince(s, w, 'civile');
  }

  /* ---------- punti ---------- */
  function puntiMilitari(s, p) { var c = s.conflitto * (p === 0 ? 1 : -1); return c >= 6 ? 10 : c >= 3 ? 5 : c >= 1 ? 2 : 0; }
  function punti(s, p) {
    var o = { blu: 0, verdi: 0, gialli: 0, gilde: 0, meraviglie: 0, progressi: 0, monete: Math.floor(s.monete[p] / 3), militari: puntiMilitari(s, p) };
    s.citta[p].forEach(function (id) {
      var x = carta(id);
      if (x.col === 'blu') o.blu += x.pv || 0;
      else if (x.col === 'verde') o.verdi += x.pv || 0;
      else if (x.col === 'giallo') o.gialli += x.pv || 0;
      else if (x.col === 'viola') {
        switch (x.extra) {
          case 'g-gialle': o.gilde += quanteNelPiu(s, ['giallo']); break;
          case 'g-materie': o.gilde += quanteNelPiu(s, ['marrone', 'grigio']); break;
          case 'g-meraviglie': o.gilde += 2 * Math.max(costruite(s, 0), costruite(s, 1)); break;
          case 'g-blu': o.gilde += quanteNelPiu(s, ['blu']); break;
          case 'g-verdi': o.gilde += quanteNelPiu(s, ['verde']); break;
          case 'g-monete': o.gilde += Math.floor(Math.max(s.monete[0], s.monete[1]) / 3); break;
          case 'g-rosse': o.gilde += quanteNelPiu(s, ['rosso']); break;
        }
      }
    });
    s.meraviglie[p].forEach(function (w) { if (w.carta != null) o.meraviglie += MER[w.id].pv || 0; });
    s.progMiei[p].forEach(function (g) {
      if (g === 'agricoltura') o.progressi += 4;
      else if (g === 'filosofia') o.progressi += 7;
      else if (g === 'matematica') o.progressi += 3 * s.progMiei[p].length;
    });
    o.totale = o.blu + o.verdi + o.gialli + o.gilde + o.meraviglie + o.progressi + o.monete + o.militari;
    return o;
  }

  /* ---------- le mosse possibili ---------- */
  function meraviglieLibere(s, p) {
    if (costruite(s, 0) + costruite(s, 1) >= 7) return [];
    return s.meraviglie[p].filter(function (w) { return w.carta == null; }).map(function (w) { return w.id; });
  }
  function azioni(s) {
    var o = [];
    if (!s || s.status !== 'playing') return o;
    var p = nextActor(s);
    if (s.fase === 'meraviglie') { s.draft.offerte.forEach(function (m) { o.push({ type: 'scegli', m: m }); }); return o; }
    if (s.attesa.length) {
      var a = s.attesa[0];
      if (a.tipo === 'progresso') s.progressi.forEach(function (g) { o.push({ type: 'progresso', g: g }); });
      else if (a.tipo === 'biblioteca') s.pescati.forEach(function (g) { o.push({ type: 'progresso', g: g }); });
      else if (a.tipo === 'distruggi') s.citta[1 - p].forEach(function (id) { if (carta(id).col === a.col) o.push({ type: 'distruggi', c: id }); });
      else if (a.tipo === 'mausoleo') s.scarti.forEach(function (id) { o.push({ type: 'mausoleo', c: id }); });
      else if (a.tipo === 'inizio') { o.push({ type: 'inizia', chi: p }); o.push({ type: 'inizia', chi: 1 - p }); }
      return o;
    }
    var mer = meraviglieLibere(s, p);
    liberi(s).forEach(function (i) {
      var id = s.struttura[i].c;
      if (costo(s, p, carta(id), false).puo) o.push({ type: 'costruisci', slot: i });
      o.push({ type: 'scarta', slot: i });
      mer.forEach(function (m) { if (costo(s, p, MER[m], true).puo) o.push({ type: 'meraviglia', slot: i, m: m }); });
    });
    return o;
  }
  function chiave(a) { return a.type + ':' + (a.slot == null ? '' : a.slot) + ':' + (a.m || '') + ':' + (a.g || '') + ':' + (a.c == null ? '' : a.c) + ':' + (a.chi == null ? '' : a.chi); }

  // Esegue un'azione già controllata.
  function applica(s, a) {
    var p = nextActor(s), q = 1 - p;
    if (a.type === 'scegli') {
      var d = s.draft;
      s.meraviglie[p].push({ id: a.m, carta: null });
      d.offerte = d.offerte.filter(function (m) { return m !== a.m; });
      pushLog(s, { t: 'sceglie', s: p, m: a.m });
      d.k++;
      if (d.k === 3) {   // l'ultima va da sola a chi resta
        var u = d.ordine[d.g][3];
        s.meraviglie[u].push({ id: d.offerte[0], carta: null });
        pushLog(s, { t: 'sceglie', s: u, m: d.offerte[0], ultima: true });
        if (d.g === 0) { d.g = 1; d.k = 0; d.offerte = d.gruppi[1].slice(); }
        else {
          s.fase = 'gioco'; s.draft = null;
          distribuisci(s, 1);
          s.turn = s.primo; s.attivo = s.primo; s.turnNo = 1;
          pushLog(s, { t: 'eta', n: 1, s: s.primo });
        }
      }
      return;
    }
    if (s.attesa.length) {
      var at = s.attesa.shift();
      if (at.tipo === 'progresso') { s.progressi = s.progressi.filter(function (g) { return g !== a.g; }); prendiProgresso(s, p, a.g); }
      else if (at.tipo === 'biblioteca') {
        s.progFuori = s.progFuori.filter(function (g) { return s.pescati.indexOf(g) < 0; });   // le altre due tornano nella scatola
        s.pescati = [];
        prendiProgresso(s, p, a.g);
      } else if (at.tipo === 'distruggi') {
        s.citta[q].splice(s.citta[q].indexOf(a.c), 1);
        s.scarti.push(a.c);
        pushLog(s, { t: 'distrugge', s: p, c: a.c });
      } else if (at.tipo === 'mausoleo') {
        s.scarti.splice(s.scarti.indexOf(a.c), 1);
        pushLog(s, { t: 'mausoleo', s: p, c: a.c });
        effettiCarta(s, p, a.c, false);
      } else if (at.tipo === 'inizio') {
        distribuisci(s, s.eta + 1);
        s.turn = a.chi; s.attivo = a.chi; s.turnNo++;
        pushLog(s, { t: 'eta', n: s.eta, s: a.chi, da: p });
        return;
      }
      avanti(s);
      return;
    }
    var sl = s.struttura[a.slot], id = sl.c, x = carta(id);
    sl.c = null;
    s.attivo = p;
    scopri(s);
    if (a.type === 'scarta') {
      var g = valoreScarto(s, p);
      s.monete[p] += g; s.scarti.push(id);
      pushLog(s, { t: 'scarta', s: p, c: id, n: g });
    } else if (a.type === 'costruisci') {
      var k = costo(s, p, x, false);
      paga(s, p, k);
      pushLog(s, { t: 'costruisce', s: p, c: id, n: k.monete, gratis: k.gratis });
      effettiCarta(s, p, id, k.gratis);
    } else if (a.type === 'meraviglia') {
      var km = costo(s, p, MER[a.m], true);
      paga(s, p, km);
      costruisciMeraviglia(s, p, a.m, id);
    }
    avanti(s);
  }
  // Si paga: le monete del commercio vanno all'avversario se ha l'Economia, altrimenti alla banca.
  function paga(s, p, k) {
    s.monete[p] -= k.monete;
    if (k.commercio && ha(s, 1 - p, 'economia')) s.monete[1 - p] += k.commercio;
  }

  function act(state, seat, m) {
    if (!state || state.status !== 'playing') return err('La partita non è in corso.');
    if (nextActor(state) !== seat) return err('Non tocca a te.');
    var key = chiave(m || {}), az = azioni(state), a = null;
    for (var i = 0; i < az.length; i++) if (chiave(az[i]) === key) { a = az[i]; break; }
    if (!a) {
      if (m && m.type === 'costruisci') return err('Non hai abbastanza monete per costruirla.');
      if (m && m.type === 'meraviglia') return err('Non puoi costruire questa meraviglia adesso.');
      return err('Mossa non valida.');
    }
    var s = clone(state);
    applica(s, a);
    touch(s, state.v);
    return { ok: true, state: s };
  }

  // Quello che vede un giocatore: le carte coperte restano coperte (si sa solo se sono gilde), i gettoni fuori sono nascosti.
  function vista(s, p) {
    var v = clone(s);
    v.struttura.forEach(function (sl) { if (sl.c != null && !sl.su) { sl.gilda = carta(sl.c).col === 'viola'; sl.c = 0; } });
    v.progFuori = v.progFuori.map(function () { return null; });
    if (!(v.attesa.length && v.attesa[0].tipo === 'biblioteca' && v.attesa[0].p === p)) v.pescati = v.pescati.map(function () { return null; });
    return v;
  }

  var api = {
    MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS, CARTE: CARTE, MERAVIGLIE: MERAVIGLIE, PROGRESSI: PROGRESSI, MER: MER, PROG: PROG, RIS: RIS, LAYOUT: LAYOUT,
    carta: carta, newGame: newGame, startGame: startGame, startLocal: startLocal, startBots: startBots, rematch: rematch,
    join: join, addBot: addBot, removeBot: removeBot, seatOf: seatOf, nextActor: nextActor, attesi: attesi,
    azioni: azioni, chiave: chiave, act: act, applica: applica, vista: vista,
    costo: costo, prezzo: prezzo, produzione: produzione, scelte: scelte, catene: catene, simboli: simboli, valoreScarto: valoreScarto,
    conta: conta, costruite: costruite, meraviglieLibere: meraviglieLibere, liberi: liberi, libero: libero, punti: punti, puntiMilitari: puntiMilitari, ha: ha,
    distribuisci: distribuisci, clone: clone, shuffle: shuffle, randInt: randInt, _setRng: function (f) { rng = f; }
  };
  if (node) module.exports = api;
  else root.DueImperi = api;
})(typeof window !== 'undefined' ? window : this);
