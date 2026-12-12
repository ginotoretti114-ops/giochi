/* Quizzone: il quiz a tempo sulla TV coi telefoni (lib/tv.js). Regole come Kahoot!: la domanda compare sulla TV, dopo
   qualche secondo di lettura i telefoni diventano quattro pulsanti (stella, cuore, luna, goccia); risposta giusta =
   da 500 a 1000 punti, di più se si risponde prima (1000 × (1 − tempo/limite/2)), più 100 punti per ogni risposta
   giusta di fila prima di questa (fino a 500). Le domande «più vicino vince» si rispondono col cursore: fino a 1000
   punti secondo quanto ci si avvicina. Dopo ogni domanda la TV mostra la risposta e la classifica; alla fine il podio.
   Si può entrare anche a partita cominciata (si parte da 0). Le domande stanno in domande.js. */
(function (root) {
  'use strict';
  var Q = root.QuizzoneDomande || (typeof require === 'function' ? require('./domande.js') : null);
  var APP = 'quizzone', MIN = 2, MAX = 20, LETTURA = 3500, SVELA = 6500, CLASSIFICA = 6000;
  var QUANTE = [10, 15, 20], TEMPI = [10, 20, 30];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function seatOf(s, k) { for (var i = 0; i < s.seats.length; i++) if (s.seats[i].key === k) return i; return -1; }
  function caso(n) { return Math.floor(Math.random() * n); }
  function mescola(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = caso(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function domanda(id) { return Q.DOMANDE[id]; }
  function attuale(s) { var x = s.lista[s.k]; return x ? domanda(x.id) : null; }
  function giusta(s) { var x = s.lista[s.k]; return x && x.o ? x.o.indexOf(0) : -1; }   // la posizione della risposta giusta sui pulsanti

  function nuova(o) {
    o = o || {};
    return { app: APP, id: o.id || '', v: 0, status: 'waiting', seats: [], host: -1, createdAt: o.ora || Date.now(),
      opz: { quante: 10, tempo: 20, categoria: 'tutte' }, lista: [], k: 0, fase: '', inizio: 0, scade: 0, dur: 0,
      risposte: {}, punti: [], serie: [], ultimi: [], rangoPrima: [], result: null };
  }
  function entra(s, k, m) {
    s = clone(s);
    var nome = String((m && m.nome) || '').trim().slice(0, 16) || 'Giocatore', av = typeof (m && m.av) === 'string' ? m.av.slice(0, 200) : '';
    var i = seatOf(s, k);
    if (i >= 0) { s.seats[i].name = nome; s.seats[i].av = av; return { ok: true, state: s }; }
    if (s.status === 'gameOver') return { ok: false, error: 'La partita è finita: aspetta la rivincita.' };
    if (s.seats.length >= MAX) return { ok: false, error: 'Il tavolo è pieno.' };
    s.seats.push({ key: k, name: nome, av: av });
    s.punti.push(0); s.serie.push(0); s.ultimi.push(null);
    if (s.host < 0) s.host = 0;
    return { ok: true, state: s };
  }
  // le domande della partita: un quinto «più vicino vince», le altre a scelta; dalla categoria chiesta se ce ne sono abbastanza
  function scegli(opz) {
    var n = opz.quante, nNum = Math.round(n / 5), cat = opz.categoria;
    var dellaCat = function (q) { return cat === 'tutte' || q.c === cat; };
    var sc = mescola(Q.DOMANDE.filter(function (q) { return q.r && dellaCat(q); }));
    var nu = mescola(Q.DOMANDE.filter(function (q) { return q.num && dellaCat(q); }));
    var altre = mescola(Q.DOMANDE.filter(function (q) { return q.r && !dellaCat(q); }));
    var lista = nu.slice(0, nNum);
    lista = lista.concat(sc.slice(0, n - lista.length));
    if (lista.length < n) lista = lista.concat(altre.slice(0, n - lista.length));
    // le «più vicino» sparse in mezzo, mai per prima
    var a = mescola(lista);
    if (a.length > 1 && a[0].num) { var j = a.findIndex(function (q) { return q.r; }); if (j > 0) { var t = a[0]; a[0] = a[j]; a[j] = t; } }
    return a.map(function (q) { return q.r ? { id: q.id, o: mescola([0, 1, 2, 3]) } : { id: q.id }; });
  }
  function apri(s, ora) {
    s.fase = 'domanda'; s.risposte = {};
    s.inizio = ora + LETTURA; s.dur = s.opz.tempo * 1000; s.scade = s.inizio + s.dur;
  }
  function inizia(s, ora) {
    s.status = 'playing'; s.createdAt = ora; s.result = null;
    s.punti = s.seats.map(function () { return 0; }); s.serie = s.punti.slice(); s.ultimi = s.seats.map(function () { return null; });
    s.lista = scegli(s.opz); s.k = 0; s.rangoPrima = [];
    apri(s, ora);
  }
  function classifica(s) { return s.seats.map(function (g, p) { return p; }).sort(function (a, b) { return s.punti[b] - s.punti[a] || a - b; }); }
  function puntiNumero(q, a) { var e = Math.abs(a - q.num.n); return Math.max(0, Math.round(1000 * (1 - e / q.num.r))); }
  function svela(s, ora) {
    var q = attuale(s), T = s.dur, g = giusta(s);
    s.rangoPrima = classifica(s);
    s.ultimi = s.seats.map(function (x, p) {
      var r = s.risposte[p];
      if (!r) { if (q.r) s.serie[p] = 0; return { punti: 0, giusta: false, niente: true }; }
      if (q.num) { var pn = puntiNumero(q, r.a); s.punti[p] += pn; return { punti: pn, giusta: pn > 0, esatta: r.a === q.num.n }; }
      if (r.a !== g) { s.serie[p] = 0; return { punti: 0, giusta: false }; }
      var base = Math.round(1000 * (1 - (r.t / T) / 2)), bonus = Math.min(5, s.serie[p]) * 100;
      s.serie[p]++;
      s.punti[p] += base + bonus;
      return { punti: base + bonus, giusta: true, bonus: bonus, serie: s.serie[p] };
    });
    s.fase = 'svela'; s.scade = ora + SVELA; s.dur = SVELA;
  }
  function chiudi(s) {
    var max = Math.max.apply(null, s.punti.concat([0]));
    s.status = 'gameOver'; s.fase = 'fine'; s.scade = 0;
    s.result = { winners: max > 0 ? s.punti.map(function (x, i) { return x === max ? i : -1; }).filter(function (i) { return i >= 0; }) : [] };
  }
  function avanti(s, ora) {
    if (s.fase === 'svela') {
      if (s.k + 1 >= s.lista.length) { chiudi(s); return; }
      s.fase = 'classifica'; s.scade = ora + CLASSIFICA; s.dur = CLASSIFICA;
    } else if (s.fase === 'classifica') { s.k++; apri(s, ora); }
  }

  function azione(s0, p, m, ora) {
    var s = clone(s0), t = m && m.type, capo = p === s.host;
    if (typeof ora !== 'number') ora = Date.now();
    if (t === 'opz') {
      if (s.status !== 'waiting' || !capo) return { ok: false, error: 'Le opzioni le sceglie il capo prima di cominciare.' };
      if (QUANTE.indexOf(+m.quante) >= 0) s.opz.quante = +m.quante;
      if (TEMPI.indexOf(+m.tempo) >= 0) s.opz.tempo = +m.tempo;
      if (m.categoria === 'tutte' || Q.CATEGORIE.indexOf(m.categoria) >= 0) s.opz.categoria = m.categoria;
      return { ok: true, state: s };
    }
    if (t === 'esci') {
      if (s.status !== 'waiting' || p < 0) return { ok: false, error: 'A partita cominciata non si esce.' };
      s.seats.splice(p, 1); s.punti.splice(p, 1); s.serie.splice(p, 1); s.ultimi.splice(p, 1);
      s.host = s.seats.length ? (p === s.host ? 0 : (s.host > p ? s.host - 1 : s.host)) : -1;
      return { ok: true, state: s };
    }
    if (t === 'inizia') {
      if (s.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
      if (!capo) return { ok: false, error: 'La partita la avvia il capo.' };
      if (s.seats.length < MIN) return { ok: false, error: 'Servono almeno ' + MIN + ' giocatori.' };
      inizia(s, ora);
      return { ok: true, state: s };
    }
    if (t === 'ancora') {
      if (s.status !== 'gameOver') return { ok: false, error: 'La partita non è finita.' };
      if (!capo && p !== -1) return { ok: false, error: 'La rivincita la decide il capo.' };
      var z = nuova({ id: s.id, ora: ora });
      z.seats = s.seats; z.host = s.host; z.opz = s.opz; z.ack = s.ack; z.errori = s.errori; z.v = s.v;
      z.punti = s.seats.map(function () { return 0; }); z.serie = z.punti.slice(); z.ultimi = s.seats.map(function () { return null; });
      return { ok: true, state: z };
    }
    if (s.status !== 'playing') return { ok: false, error: 'Non si sta giocando.' };
    if (t === 'risposta') {
      if (s.fase !== 'domanda') return { ok: false, error: 'Tempo scaduto!' };
      if (p < 0) return { ok: false, error: 'Rispondono i giocatori.' };
      if (ora < s.inizio - 400) return { ok: false, error: 'Aspetta che compaiano le risposte.' };
      if (s.risposte[p]) return { ok: false, error: 'Hai già risposto.' };
      var q = attuale(s), a = +m.a;
      if (q.num) { if (!(a >= q.num.da && a <= q.num.a) || Math.floor(a) !== a) return { ok: false, error: 'Numero fuori dal cursore.' }; }
      else if (!(a >= 0 && a <= 3 && Math.floor(a) === a)) return { ok: false, error: 'Risposta sconosciuta.' };
      // il tempo lo misura il telefono (con l'orologio della TV), ma non può essere più di quanto è passato davvero
      var passato = Math.max(0, Math.min(s.dur, ora - s.inizio)), tt = +m.t;
      if (!(tt >= 0 && tt <= passato + 300)) tt = passato;
      s.risposte[p] = { a: a, t: Math.min(s.dur, Math.max(0, Math.round(tt))) };
      if (s.seats.every(function (g, i) { return s.risposte[i]; })) svela(s, ora);
      return { ok: true, state: s };
    }
    if (t === 'avanti') {
      if (!capo && p !== -1) return { ok: false, error: 'Va avanti il capo.' };
      if (s.fase === 'domanda') return { ok: false, error: 'Prima si risponde.' };
      avanti(s, ora);
      return { ok: true, state: s };
    }
    return { ok: false, error: 'Mossa sconosciuta.' };
  }
  function tempo(s, ora) {
    if (s.status !== 'playing' || !s.scade) return null;
    if (s.fase === 'domanda' && ora >= s.scade + 400) { s = clone(s); svela(s, ora); return s; }
    if ((s.fase === 'svela' || s.fase === 'classifica') && ora >= s.scade) { s = clone(s); avanti(s, ora); return s; }
    return null;
  }
  function waitingFor(s) {
    if (s.status !== 'playing' || s.fase !== 'domanda') return [];
    return s.seats.map(function (g, p) { return p; }).filter(function (p) { return !s.risposte[p]; });
  }

  var K = { APP: APP, MIN: MIN, MAX: MAX, LETTURA: LETTURA, QUANTE: QUANTE, TEMPI: TEMPI, DOMANDE: Q.DOMANDE, CATEGORIE: Q.CATEGORIE,
    nuova: nuova, entra: entra, azione: azione, tempo: tempo, seatOf: seatOf, waitingFor: waitingFor, nextActor: function (s) { return waitingFor(s)[0]; },
    attuale: attuale, giusta: giusta, classifica: classifica, puntiNumero: puntiNumero, scegli: scegli, clone: clone };
  root.Quizzone = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
