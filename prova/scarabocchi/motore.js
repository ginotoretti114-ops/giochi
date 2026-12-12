/* Scarabocchi: il telefono senza fili disegnato, sulla TV coi telefoni (lib/tv.js). Regole come Telestrations:
   ognuno scrive una frase sul suo quaderno; con un numero pari di giocatori la disegna lui stesso, con un numero
   dispari la passa subito a sinistra. Poi i quaderni girano: chi riceve un disegno scrive cosa vede, chi riceve una
   frase la disegna, finché ogni quaderno torna a chi l'ha cominciato (al massimo 9 pagine, 5 nella partita corta).
   L'ultima pagina è sempre una frase. Poi lo spettacolo: sulla TV si sfogliano i quaderni uno alla volta e il
   padrone di ogni quaderno sceglie il disegno e la frase preferiti: 1 punto a chi li ha fatti (il punteggio
   «amichevole»). Tutti scrivono e disegnano insieme, a tempo.
   Le pagine stanno in s.catene[c].passi[r] ({ p: chi, t: 'testo'|'disegno', v, ok }); i disegni viaggiano a parte
   (TV: argomento x/<nome>) e la pagina ne tiene solo il nome. */
(function (root) {
  'use strict';
  var APP = 'scarabocchi', MIN = 3, MAX = 12;
  var TEMPI = { veloce: { testo: 30, disegno: 60 }, normale: { testo: 45, disegno: 90 }, lento: { testo: 60, disegno: 120 } };
  var GRAZIA = 3500;   // dopo lo scadere si aspetta ancora un po' i disegni in viaggio

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function seatOf(s, k) { for (var i = 0; i < s.seats.length; i++) if (s.seats[i].key === k) return i; return -1; }
  function giri(n, corta) { var r = n % 2 === 0 ? n + 1 : n, cap = corta ? 5 : 9; return Math.min(r, cap); }
  // chi lavora sul quaderno c al giro r, e su quale quaderno lavora p al giro r
  function chi(n, c, r) { return n % 2 === 0 ? (r === 0 ? c : (c + r - 1) % n) : (c + r) % n; }
  function quaderno(n, p, r) { return n % 2 === 0 ? (r === 0 ? p : ((p - (r - 1)) % n + n) % n) : ((p - r) % n + n) % n; }
  function tipo(r) { return r % 2 === 0 ? 'testo' : 'disegno'; }
  function durata(s, r) { var t = TEMPI[s.opz.tempo] || TEMPI.normale; return t[tipo(r)] * 1000; }

  function nuova(o) {
    o = o || {};
    return { app: APP, id: o.id || '', v: 0, status: 'waiting', seats: [], host: -1, createdAt: o.ora || Date.now(),
      opz: { tempo: 'normale', corta: false }, giro: 0, giri: 0, scade: 0, dur: 0, fase: '', catene: [], show: null, stelle: {}, punti: [], result: null };
  }
  function entra(s, k, m) {
    s = clone(s);
    var nome = String((m && m.nome) || '').trim().slice(0, 16) || 'Giocatore', av = typeof (m && m.av) === 'string' ? m.av.slice(0, 200) : '';
    var i = seatOf(s, k);
    if (i >= 0) { s.seats[i].name = nome; s.seats[i].av = av; return { ok: true, state: s }; }
    if (s.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata: aspetta la prossima.' };
    if (s.seats.length >= MAX) return { ok: false, error: 'Il tavolo è pieno.' };
    s.seats.push({ key: k, name: nome, av: av });
    if (s.host < 0) s.host = 0;
    return { ok: true, state: s };
  }
  function iniziaGiro(s, r, ora) {
    var n = s.seats.length;
    s.giro = r; s.dur = durata(s, r); s.scade = ora + s.dur;
    for (var c = 0; c < n; c++) s.catene[c].passi[r] = { p: chi(n, c, r), t: tipo(r), v: '', ok: false };
  }
  function inizia(s, ora) {
    var n = s.seats.length;
    s.status = 'playing'; s.fase = 'gioca'; s.createdAt = ora;
    s.giri = giri(n, s.opz.corta);
    s.catene = []; for (var c = 0; c < n; c++) s.catene.push({ passi: [] });
    s.show = null; s.stelle = {}; s.punti = s.seats.map(function () { return 0; }); s.result = null;
    iniziaGiro(s, 0, ora);
  }
  function tuttiFatti(s) { return s.catene.every(function (k) { var x = k.passi[s.giro]; return x && x.ok; }); }
  function avanzaGiro(s, ora) {
    if (s.giro + 1 < s.giri) iniziaGiro(s, s.giro + 1, ora);
    else { s.fase = 'spettacolo'; s.scade = 0; s.dur = 0; s.show = { c: 0, k: 0, fine: false }; }
  }
  function mioPasso(s, p) { var c = quaderno(s.seats.length, p, s.giro); return { c: c, x: s.catene[c].passi[s.giro] }; }
  function chiudi(s) {
    var n = s.seats.length, punti = s.seats.map(function () { return 0; });
    Object.keys(s.stelle).forEach(function (c) {
      var st = s.stelle[c], pass = s.catene[+c] ? s.catene[+c].passi : [];
      ['d', 't'].forEach(function (z) { var x = st[z] != null ? pass[st[z]] : null; if (x && x.p >= 0 && x.p < n) punti[x.p]++; });
    });
    var max = Math.max.apply(null, punti.concat([0]));
    s.punti = punti; s.status = 'gameOver'; s.fase = 'fine'; s.show = null;
    s.result = { winners: max > 0 ? punti.map(function (x, i) { return x === max ? i : -1; }).filter(function (i) { return i >= 0; }) : [], punti: punti };
  }

  function azione(s0, p, m, ora) {
    var s = clone(s0), t = m && m.type, n = s.seats.length;
    if (typeof ora !== 'number') ora = Date.now();
    var capo = p === s.host;
    if (t === 'opz') {
      if (s.status !== 'waiting' || !capo) return { ok: false, error: 'Le opzioni le sceglie il capo prima di cominciare.' };
      if (m.tempo && TEMPI[m.tempo]) s.opz.tempo = m.tempo;
      if (typeof m.corta === 'boolean') s.opz.corta = m.corta;
      return { ok: true, state: s };
    }
    if (t === 'esci') {
      if (s.status !== 'waiting' || p < 0) return { ok: false, error: 'A partita cominciata non si esce: il tempo pensa a chi manca.' };
      s.seats.splice(p, 1);
      s.host = s.seats.length ? (p === s.host ? 0 : (s.host > p ? s.host - 1 : s.host)) : -1;
      return { ok: true, state: s };
    }
    if (t === 'inizia') {
      if (s.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
      if (!capo) return { ok: false, error: 'La partita la avvia il capo.' };
      if (n < MIN) return { ok: false, error: 'Servono almeno ' + MIN + ' giocatori.' };
      inizia(s, ora);
      return { ok: true, state: s };
    }
    if (t === 'ancora') {
      if (s.status !== 'gameOver') return { ok: false, error: 'La partita non è finita.' };
      if (!capo && p !== -1) return { ok: false, error: 'La rivincita la decide il capo.' };
      var z = nuova({ id: s.id, ora: ora });
      z.seats = s.seats; z.host = s.host; z.opz = s.opz; z.ack = s.ack; z.errori = s.errori; z.v = s.v;
      return { ok: true, state: z };
    }
    if (s.status !== 'playing') return { ok: false, error: 'Non si sta giocando.' };
    if (t === 'testo' || t === 'disegno') {
      if (s.fase !== 'gioca' || p < 0) return { ok: false, error: 'Adesso non si scrive.' };
      var mp = mioPasso(s, p), x = mp.x;
      if (!x || x.p !== p) return { ok: false, error: 'Questa pagina non è tua.' };
      if (x.ok) return { ok: false, error: 'Hai già consegnato.' };
      if (x.t !== t) return { ok: false, error: t === 'testo' ? 'Adesso si disegna.' : 'Adesso si scrive.' };
      var v = String(m.v == null ? '' : m.v).replace(/\s+/g, ' ').trim();
      if (t === 'testo') { v = v.slice(0, 60); if (!v) return { ok: false, error: 'Scrivi qualcosa.' }; }
      else if (!/^[a-z0-9-]{3,48}$/.test(v)) return { ok: false, error: 'Il disegno non è arrivato: riprova.' };
      x.v = v; x.ok = true;
      if (tuttiFatti(s)) avanzaGiro(s, ora);
      return { ok: true, state: s };
    }
    if (s.fase !== 'spettacolo' || !s.show) return { ok: false, error: 'Lo spettacolo non è ancora cominciato.' };
    var sh = s.show;
    if (t === 'avanti') {
      if (p !== -1 && !capo && p !== sh.c) return { ok: false, error: 'Va avanti il padrone del quaderno o il capo.' };
      if (sh.k < s.giri - 1) sh.k++;
      else if (!sh.fine) sh.fine = true;
      else if (sh.c + 1 < n) s.show = { c: sh.c + 1, k: 0, fine: false };
      else chiudi(s);
      return { ok: true, state: s };
    }
    if (t === 'stella') {
      if (p !== sh.c) return { ok: false, error: 'Le stelle le dà il padrone del quaderno.' };
      var k = +m.k, pag = s.catene[sh.c].passi[k];
      if (!(k >= 1 && k <= sh.k) || !pag) return { ok: false, error: 'Questa pagina non si è ancora vista.' };
      if (pag.p === p) return { ok: false, error: 'Le stelle vanno alle pagine degli altri.' };
      var st = s.stelle[sh.c] = s.stelle[sh.c] || {}, z2 = pag.t === 'disegno' ? 'd' : 't';
      st[z2] = st[z2] === k ? null : k;
      return { ok: true, state: s };
    }
    return { ok: false, error: 'Mossa sconosciuta.' };
  }
  // il tempo: chi non ha consegnato lascia la pagina vuota e si va avanti
  function tempo(s, ora) {
    if (s.status !== 'playing' || s.fase !== 'gioca' || !s.scade) return null;
    if (ora < s.scade + (tipo(s.giro) === 'disegno' ? GRAZIA : 1500)) return null;
    s = clone(s);
    s.catene.forEach(function (k) { var x = k.passi[s.giro]; if (x && !x.ok) { x.ok = true; x.v = ''; x.vuoto = true; } });
    avanzaGiro(s, ora);
    return s;
  }
  function waitingFor(s) {
    if (s.status !== 'playing') return [];
    if (s.fase === 'gioca') return s.catene.map(function (k) { return k.passi[s.giro]; }).filter(function (x) { return x && !x.ok; }).map(function (x) { return x.p; });
    if (s.fase === 'spettacolo' && s.show) return [s.show.c];
    return [];
  }

  // stessa frase? (senza maiuscole, accenti, articoli e punteggiatura, con un paio di lettere di tolleranza)
  function norma(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\b(il|lo|la|i|gli|le|un|uno|una|l|un|del|della|dei|delle|di|che|e)\b/g, ' ').replace(/\s+/g, '');
  }
  function distanza(a, b) {
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function uguali(a, b) {
    var x = norma(a), y = norma(b);
    if (!x || !y) return false;
    return x === y || (Math.min(x.length, y.length) >= 6 && distanza(x, y) <= 2);
  }

  // i disegni: tratti in uno spazio 400×300, coordinate a mezzo punto, in differenze (pochi byte da spedire)
  var LARGO = 400, ALTO = 300;
  function codifica(tratti) {
    return { w: LARGO, h: ALTO, s: (tratti || []).slice(0, 400).map(function (t) {
      var o = [t.c | 0, t.w | 0], px = 0, py = 0;
      for (var i = 0; i + 1 < t.p.length && i < 4000; i += 2) {
        var x = Math.round(Math.max(0, Math.min(LARGO, t.p[i])) * 2), y = Math.round(Math.max(0, Math.min(ALTO, t.p[i + 1])) * 2);
        o.push(x - px, y - py); px = x; py = y;
      }
      return o;
    }) };
  }
  function decodifica(d) {
    if (!d || !Array.isArray(d.s)) return [];
    return d.s.filter(Array.isArray).map(function (a) {
      var p = [], x = 0, y = 0;
      for (var i = 2; i + 1 < a.length; i += 2) { x += +a[i] || 0; y += +a[i + 1] || 0; p.push(x / 2, y / 2); }
      return { c: a[0] | 0, w: a[1] | 0, p: p };
    });
  }

  // idee per chi non sa cosa scrivere: cose buffe e facili da disegnare
  var IDEE = ['Un gatto in bicicletta', 'Il nonno che fa surf', 'Una pizza volante', 'Un pinguino in vacanza', 'Il mostro sotto il letto', 'Una giraffa al cinema',
    'Un fantasma che ha paura', 'La luna che sbadiglia', 'Un cane che legge il giornale', 'Il re dei calzini', 'Una mucca sulla luna', 'Un robot innamorato',
    'Il drago che starnutisce', 'Una lumaca da corsa', 'Il pesce che pesca', 'Un panino gigante', 'La strega in monopattino', 'Un orso al supermercato',
    'Il vulcano che fa il bagno', 'Una tartaruga col jetpack', 'Il pirata senza nave', 'Una banana in pigiama', 'Lo squalo dal dentista', 'Un alieno che fa la spesa',
    'La nonna che fa yoga', 'Un elefante in ascensore', 'Il gelato che si scioglie', 'Una sirena al mercato', 'Il cavaliere stanco', 'Una scimmia che suona la batteria',
    'Il pupazzo di neve al mare', 'Una gallina astronauta', 'Il treno delle vacanze', 'Un riccio che abbraccia', 'La torta di compleanno', 'Il topo nella forma di formaggio',
    'Un cactus triste', 'La bici con le ali', 'Un vampiro dal parrucchiere', 'Il serpente con la sciarpa', 'Una casa sull\'albero', 'La papera in barca',
    'Un mago che sbaglia magia', 'Il leone col ciuccio', 'La scopa volante', 'Una balena nella vasca', 'Il castello di sabbia', 'Un dinosauro al ristorante',
    'La fata dei denti in ritardo', 'Un ragno che fa la maglia', 'Il sole con gli occhiali', 'Una nuvola che piange', 'Il cuoco disperato', 'Un koala che dorme',
    'Il gufo che fa i compiti', 'Una barca nella tempesta', 'Il calciatore che inciampa', 'Una formica forzuta', 'Il cappello magico', 'Un polpo che si veste',
    'La rana principe', 'Il frigorifero vuoto', 'Una mongolfiera', 'Il ladro di biscotti', 'Un cammello assetato', 'Lo scheletro che balla',
    'La macchina del tempo', 'Un unicorno in coda', 'Il faro nella notte', 'Una zebra senza strisce', 'Il nonno in discoteca', 'Un canguro col marsupio pieno',
    'La sveglia che scappa', 'Un tesoro sepolto', 'Il bruco che diventa farfalla', 'Una mamma con dieci braccia', 'Il fantino sul maiale', 'Un igloo col camino',
    'La partita di scacchi', 'Il gatto che guarda la TV', 'Una spada nella roccia', 'Il cane che porta a spasso il padrone', 'Un ombrello rotto', 'La regina degli scacchi',
    'Il bagnino addormentato', 'Una piovra in ufficio', 'Il cuore spezzato', 'Un razzo per la luna', 'Il trattore nel campo', 'Una pecora che conta gli umani',
    'Il pagliaccio triste', 'Una tigre vegetariana', 'Il mostro della pasta', 'Un pallone che scoppia', 'La gru di carta', 'Un fiore che canta',
    'Il pastore e le pecore', 'Una famiglia di funghi', 'Il prof arrabbiato', 'Un orologio sciolto', 'La caccia al tesoro', 'Il tostapane impazzito'];

  var K = { APP: APP, MIN: MIN, MAX: MAX, TEMPI: TEMPI, IDEE: IDEE, LARGO: LARGO, ALTO: ALTO,
    nuova: nuova, entra: entra, azione: azione, tempo: tempo, seatOf: seatOf, waitingFor: waitingFor, nextActor: function (s) { return waitingFor(s)[0]; },
    giri: giri, chi: chi, quaderno: quaderno, tipo: tipo, mioPasso: mioPasso, uguali: uguali, codifica: codifica, decodifica: decodifica, clone: clone };
  root.Scarabocchi = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
