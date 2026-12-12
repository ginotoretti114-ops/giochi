/* Agenti: parole in codice, sulla TV coi telefoni (lib/tv.js). Regole come Codenames (Nome in codice).
   Due squadre, le Volpi e i Gufi, ognuna con un capo che vede la mappa segreta sul telefono. Sulla TV 25 parole:
   la squadra che comincia ha 9 agenti, l'altra 8; poi 7 passanti e 1 talpa. A turno il capo dà un indizio: una
   parola sola e un numero (quante parole ci si legano; 0 o ∞ vanno bene). Gli agenti della sua squadra toccano le
   parole sul telefono: un agente proprio e si continua (al massimo numero + 1 tentativi), un passante o un agente
   avversario e il turno finisce, la talpa e la squadra perde subito. Dopo almeno un tentativo si può passare.
   Vince la squadra che scopre per prima tutti i suoi agenti (anche se l'ultimo glielo scopre l'altra squadra).
   La chiave: 0 = Volpi, 1 = Gufi, 2 = passante, 3 = talpa. */
(function (root) {
  'use strict';
  var APP = 'agenti', MIN = 4, MAX = 12, INF = -1;
  var SQUADRE = [{ nome: 'Volpi', uno: 'volpe', col: '#e68a5c' }, { nome: 'Gufi', uno: 'gufo', col: '#4fb3b3' }];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function seatOf(s, k) { for (var i = 0; i < s.seats.length; i++) if (s.seats[i].key === k) return i; return -1; }
  function caso(n) { return Math.floor(Math.random() * n); }
  function mescola(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = caso(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function membri(s, sq) { var o = []; s.seats.forEach(function (g, p) { if (s.squadre[p] === sq) o.push(p); }); return o; }
  function norma(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, ''); }
  function restano(s, sq) { var n = 0; s.chiave.forEach(function (k, i) { if (k === sq && !s.scoperte[i]) n++; }); return n; }

  function nuova(o) {
    o = o || {};
    return { app: APP, id: o.id || '', v: 0, status: 'waiting', seats: [], host: -1, createdAt: o.ora || Date.now(),
      squadre: [], capi: [-1, -1], parole: [], chiave: [], scoperte: [], inizia: 0, turno: 0, fase: '', indizio: null, tentativi: 0,
      proposte: {}, log: [], result: null };
  }
  function entra(s, k, m) {
    s = clone(s);
    var nome = String((m && m.nome) || '').trim().slice(0, 16) || 'Giocatore', av = typeof (m && m.av) === 'string' ? m.av.slice(0, 200) : '';
    var i = seatOf(s, k);
    if (i >= 0) { s.seats[i].name = nome; s.seats[i].av = av; return { ok: true, state: s }; }
    if (s.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata: aspetta la prossima.' };
    if (s.seats.length >= MAX) return { ok: false, error: 'Il tavolo è pieno.' };
    s.seats.push({ key: k, name: nome, av: av });
    s.squadre.push(membri(s, 0).length <= membri(s, 1).length ? 0 : 1);
    if (s.host < 0) s.host = 0;
    return { ok: true, state: s };
  }
  // i capi: chi l'ha chiesto, altrimenti il primo della squadra
  function sistemaCapi(s) {
    [0, 1].forEach(function (sq) {
      var c = s.capi[sq];
      if (!(c >= 0 && c < s.seats.length && s.squadre[c] === sq)) s.capi[sq] = membri(s, sq).length ? membri(s, sq)[0] : -1;
    });
  }
  function pronti(s) { return membri(s, 0).length >= 2 && membri(s, 1).length >= 2; }
  function inizia(s, ora) {
    sistemaCapi(s);
    s.status = 'playing'; s.createdAt = ora; s.result = null; s.log = []; s.proposte = {};
    s.parole = mescola(PAROLE).slice(0, 25);
    s.inizia = caso(2);
    var k = [];
    for (var i = 0; i < 9; i++) k.push(s.inizia);
    for (i = 0; i < 8; i++) k.push(1 - s.inizia);
    for (i = 0; i < 7; i++) k.push(2);
    k.push(3);
    s.chiave = mescola(k);
    s.scoperte = s.parole.map(function () { return false; });
    s.turno = s.inizia; s.fase = 'indizio'; s.indizio = null; s.tentativi = 0;
  }
  function fineTurno(s) { s.turno = 1 - s.turno; s.fase = 'indizio'; s.indizio = null; s.tentativi = 0; s.proposte = {}; }
  function chiudi(s, sq, perche) {
    s.status = 'gameOver'; s.fase = 'fine'; s.proposte = {};
    s.result = { winners: membri(s, sq), squadra: sq, perche: perche };
  }
  // l'indizio: una parola sola, non una di quelle ancora coperte sul tavolo (né la stessa radice)
  function indizioError(s, p) {
    var w = String(p == null ? '' : p).trim();
    if (!w) return 'Scrivi una parola.';
    if (/\s/.test(w)) return 'L\'indizio è una parola sola.';
    if (w.length > 24) return 'Parola troppo lunga.';
    var n = norma(w);
    if (!n) return 'Scrivi una parola vera.';
    for (var i = 0; i < 25; i++) {
      if (s.scoperte[i]) continue;
      var x = norma(s.parole[i]);
      if (n === x) return '«' + w + '» è sul tavolo: non vale!';
      if (stessaRadice(n, x)) return '«' + w + '» è una forma di «' + s.parole[i] + '», che è sul tavolo.';
    }
    return null;
  }
  // gatto, gatti, gatta, gattino: la stessa parola con un'altra fine (o un diminutivo, un accrescitivo)
  var SUFFISSI = ['in', 'ett', 'on', 'ell', 'ucc', 'iss', 'acc', 'ott'];
  function stessaRadice(a, b) {
    var x = a.replace(/[aeiou]+$/, ''), y = b.replace(/[aeiou]+$/, '');
    if (x.length < 2 || y.length < 2) return false;
    if (x === y) return true;
    var corta = x.length < y.length ? x : y, lunga = corta === x ? y : x;
    return corta.length >= 3 && SUFFISSI.some(function (z) { return lunga === corta + z; });
  }

  function azione(s0, p, m, ora) {
    var s = clone(s0), t = m && m.type, capo = p === s.host;
    if (typeof ora !== 'number') ora = Date.now();
    if (t === 'squadra') {
      if (s.status !== 'waiting' || p < 0) return { ok: false, error: 'Le squadre si fanno prima di cominciare.' };
      var chi = m.p != null && capo ? +m.p : p;
      if (!(chi >= 0 && chi < s.seats.length)) return { ok: false, error: 'Giocatore sconosciuto.' };
      if (s.capi[s.squadre[chi]] === chi) s.capi[s.squadre[chi]] = -1;
      s.squadre[chi] = 1 - s.squadre[chi];
      return { ok: true, state: s };
    }
    if (t === 'faccioCapo') {
      if (s.status !== 'waiting' || p < 0) return { ok: false, error: 'I capi si scelgono prima di cominciare.' };
      var sq0 = s.squadre[p];
      s.capi[sq0] = s.capi[sq0] === p ? -1 : p;
      return { ok: true, state: s };
    }
    if (t === 'mescola') {
      if (s.status !== 'waiting' || !capo) return { ok: false, error: 'Le squadre le mescola il capo.' };
      mescola(s.seats.map(function (g, i) { return i; })).forEach(function (q, i) { s.squadre[q] = i % 2; });
      s.capi = [-1, -1];
      return { ok: true, state: s };
    }
    if (t === 'esci') {
      if (s.status !== 'waiting' || p < 0) return { ok: false, error: 'A partita cominciata non si esce.' };
      s.seats.splice(p, 1); s.squadre.splice(p, 1);
      s.capi = s.capi.map(function (c) { return c === p ? -1 : c > p ? c - 1 : c; });
      s.host = s.seats.length ? (p === s.host ? 0 : (s.host > p ? s.host - 1 : s.host)) : -1;
      return { ok: true, state: s };
    }
    if (t === 'inizia') {
      if (s.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
      if (!capo) return { ok: false, error: 'La partita la avvia il capo.' };
      if (!pronti(s)) return { ok: false, error: 'Servono almeno 2 giocatori per squadra: un capo e un agente.' };
      inizia(s, ora);
      return { ok: true, state: s };
    }
    if (t === 'ancora') {
      if (s.status !== 'gameOver') return { ok: false, error: 'La partita non è finita.' };
      if (!capo && p !== -1) return { ok: false, error: 'La rivincita la decide il capo.' };
      var z = nuova({ id: s.id, ora: ora });
      z.seats = s.seats; z.host = s.host; z.squadre = s.squadre; z.ack = s.ack; z.errori = s.errori; z.v = s.v;
      // a ogni rivincita il capo di ogni squadra cambia
      z.capi = [0, 1].map(function (sq) { var mm = membri(z, sq), c = s.capi[sq], i = mm.indexOf(c); return mm.length ? mm[(i + 1) % mm.length] : -1; });
      return { ok: true, state: z };
    }
    if (s.status !== 'playing') return { ok: false, error: 'Non si sta giocando.' };
    var mia = p >= 0 && s.squadre[p] === s.turno, ilCapo = p >= 0 && s.capi[s.turno] === p;
    if (t === 'indizio') {
      if (s.fase !== 'indizio') return { ok: false, error: 'L\'indizio è già stato dato.' };
      if (!ilCapo) return { ok: false, error: 'L\'indizio lo dà il capo della squadra di turno.' };
      var e = indizioError(s, m.p);
      if (e) return { ok: false, error: e };
      var n = +m.n;
      if (!(n === INF || (n >= 0 && n <= 9 && Math.floor(n) === n))) return { ok: false, error: 'Il numero va da 0 a 9, o ∞.' };
      s.indizio = { p: String(m.p).trim().toUpperCase(), n: n };
      s.fase = 'tocca'; s.tentativi = 0; s.proposte = {};
      s.log.push({ t: 'indizio', sq: s.turno, p: s.indizio.p, n: n });
      return { ok: true, state: s };
    }
    if (s.fase !== 'tocca') return { ok: false, error: 'Prima il capo dà l\'indizio.' };
    if (t === 'propongo') {
      if (!mia || ilCapo) return { ok: false, error: 'Toccano le parole gli agenti della squadra di turno.' };
      var j = +m.i;
      if (!(j >= 0 && j < 25) || s.scoperte[j]) { delete s.proposte[p]; return { ok: true, state: s }; }
      if (s.proposte[p] === j) delete s.proposte[p]; else s.proposte[p] = j;
      return { ok: true, state: s };
    }
    if (t === 'passa') {
      if (!mia || ilCapo) return { ok: false, error: 'Passa la squadra di turno.' };
      if (s.tentativi < 1) return { ok: false, error: 'Almeno una parola bisogna toccarla.' };
      s.log.push({ t: 'passa', sq: s.turno });
      fineTurno(s);
      return { ok: true, state: s };
    }
    if (t === 'gira') {
      if (!mia || ilCapo) return { ok: false, error: 'Le parole le girano gli agenti della squadra di turno.' };
      var i = +m.i;
      if (!(i >= 0 && i < 25)) return { ok: false, error: 'Parola sconosciuta.' };
      if (s.scoperte[i]) return { ok: false, error: 'Questa parola è già scoperta.' };
      var cosa = s.chiave[i], sq = s.turno;
      s.scoperte[i] = true; s.tentativi++;
      Object.keys(s.proposte).forEach(function (q) { if (s.proposte[q] === i) delete s.proposte[q]; });
      s.log.push({ t: 'gira', sq: sq, i: i, cosa: cosa, chi: p });
      if (cosa === 3) { chiudi(s, 1 - sq, 'talpa'); return { ok: true, state: s }; }
      if (restano(s, 0) === 0) { chiudi(s, 0, 'tutti'); return { ok: true, state: s }; }
      if (restano(s, 1) === 0) { chiudi(s, 1, 'tutti'); return { ok: true, state: s }; }
      if (cosa !== sq) { fineTurno(s); return { ok: true, state: s }; }
      var n2 = s.indizio.n;
      if (n2 >= 1 && s.tentativi >= n2 + 1) fineTurno(s);
      return { ok: true, state: s };
    }
    return { ok: false, error: 'Mossa sconosciuta.' };
  }
  function waitingFor(s) {
    if (s.status !== 'playing') return [];
    if (s.fase === 'indizio') return [s.capi[s.turno]];
    return membri(s, s.turno).filter(function (p) { return p !== s.capi[s.turno]; });
  }
  function tentativiMax(s) { return s.indizio && s.indizio.n >= 1 ? s.indizio.n + 1 : Infinity; }

  // le parole: nomi comuni, facili da collegare in tanti modi
  var PAROLE = ('ACQUA AEREO AGO ALA ALBERO ALIENO AMBULANZA ANELLO ANGELO APE ARANCIA ARCO ARIA ASSO ASTRONAUTA AUTO BACIO BAFFI BALENA BALLO BAMBOLA BANANA ' +
    'BANCA BANDIERA BARCA BARBA BASE BATTERIA BECCO BICICLETTA BIGLIETTO BOLLA BOMBA BORSA BOSCO BOTTONE BRACCIO BRODO BUCO BURRO CACTUS CALCIO CALZA ' +
    'CAMERA CAMPANA CAMPO CANE CANNA CANTANTE CAPPELLO CARTA CASA CASCO CASTELLO CAVALLO CENA CERCHIO CERVELLO CHIAVE CHIESA CIELO CINEMA CIOCCOLATO ' +
    'CITTA CLASSE CODA COLLA COLONNA COMETA CONCHIGLIA CONIGLIO COPERTA CORONA CORDA CORSA COLTELLO CROCE CUOCO CUORE CUSCINO DADO DENTE DESERTO DIAMANTE ' +
    'DINOSAURO DISCO DITO DOTTORE DRAGO ELEFANTE ELICA ERBA ESAME FABBRICA FACCIA FANTASMA FARFALLA FARO FATA FERRO FESTA FIAMMA FILM FILO FINESTRA ' +
    'FIORE FIUME FOGLIA FONTANA FORCHETTA FORMICA FORNO FORTUNA FRECCIA FRIGORIFERO FRONTE FULMINE FUMO FUNGO GALLINA GAMBA GATTO GELATO GENIO GHIACCIO ' +
    'GIARDINO GIGANTE GIORNALE GIRAFFA GIUDICE GOLA GOMMA GRANO GRATTACIELO GUANTO GUERRA ISOLA LAGO LAMPADA LANCIA LATTE LAVAGNA LEGGE LEGNO LEONE ' +
    'LETTERA LETTO LIBRO LIMONE LINEA LUCE LUNA LUPO MACCHINA MAGO MANO MAPPA MARE MARTELLO MASCHERA MEDAGLIA MELA MENTE MERCATO METRO MIELE ' +
    'MINIERA MODA MONETA MONTAGNA MOSCA MOSTRO MOTORE MURO MUSICA NASO NAVE NEBBIA NEVE NIDO NODO NOTA NOTTE NUVOLA OCCHIO OCEANO OLIO OMBRA ' +
    'OMBRELLO OPERA ORA ORECCHIO ORO ORSO OSPEDALE OSSO PACCO PADELLA PALLA PALLONE PANE PANTALONI PAPPAGALLO PARCO PARETE PASTA PATATA PECORA PENNA ' +
    'PEPE PERLA PESCE PETTINE PIANO PIANTA PIATTO PIEDE PIETRA PILOTA PINGUINO PIPA PIRATA PISTA PIUMA PIZZA POLLO POLO PONTE PORTA POSTA PRATO ' +
    'PRINCIPE PROFESSORE PUNTO QUADRO RADIO RAGNO RAZZO REGINA RE RETE RICCIO RISO ROBOT ROCCIA ROSA RUOTA SABBIA SALE SALTO SCALA SCARPA SCATOLA ' +
    'SCIMMIA SCUOLA SECCHIO SEDIA SEGRETO SEME SERPENTE SETA SIRENA SOLDATO SOLE SOMMERGIBILE SPADA SPECCHIO SPIA SPIAGGIA SPILLO SPUGNA SQUALO STADIO ' +
    'STAGIONE STAZIONE STELLA STRADA STREGA TAPPETO TAVOLO TAXI TAZZA TEATRO TELEFONO TEMPO TENDA TERRA TESORO TESTA TIGRE TOPO TORRE TORTA TRENO ' +
    'TROMBA TUBO TUONO UCCELLO UFFICIO UNICORNO UOVO URAGANO VAMPIRO VASO VELA VELENO VENTO VERME VESTITO VETRO VIAGGIO VINO VIOLINO VITE VOLPE ' +
    'VOLO VULCANO ZAINO ZEBRA ZUCCA ZUCCHERO').split(' ');

  var K = { APP: APP, MIN: MIN, MAX: MAX, INF: INF, SQUADRE: SQUADRE, PAROLE: PAROLE,
    nuova: nuova, entra: entra, azione: azione, seatOf: seatOf, waitingFor: waitingFor, nextActor: function (s) { return waitingFor(s)[0]; },
    membri: membri, restano: restano, pronti: pronti, indizioError: indizioError, tentativiMax: tentativiMax, norma: norma, clone: clone };
  root.Agenti = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
