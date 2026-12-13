/* Ultima: il gioco di carte in cui si scarta tutto, sulla TV coi telefoni (lib/tv.js). Regole fedeli a Uno (Mattel),
   con nome e carte nostri. 108 carte in quattro colori (Sole, Foglia, Goccia, Luna): per colore uno 0, due di ogni numero
   da 1 a 9, due Salta, due Cambio giro e due Pesca due; poi 4 Jolly e 4 Jolly pesca quattro. Sette carte a testa.
   - Sulla carta in cima si gioca lo stesso colore, lo stesso numero o lo stesso simbolo; il Jolly va sempre (e chi lo gioca
     sceglie il colore). Chi non può o non vuole giocare pesca una carta e, se va bene, può giocarla subito.
   - Salta: il prossimo salta il turno. Cambio giro: si gira al contrario. Pesca due: il prossimo pesca 2 e salta il turno.
     In due, Salta e Cambio giro fanno rigiocare, e dopo un Pesca due si rigioca.
   - Jolly pesca quattro: il prossimo pesca 4 e salta il turno. Si può giocare solo senza carte del colore in cima, ma si può
     bluffare: chi deve pescare può sfidare. Se era un bluff pesca 4 chi l'ha giocato (e lo sfidante gioca), se no lo
     sfidante pesca 6 e salta il turno.
   - La prima carta scoperta fa il suo effetto (un Jolly pesca quattro torna nel mazzo; col Jolly il primo sceglie il colore;
     col Cambio giro comincia il mazziere e si gira al contrario).
   - Con una carta in mano si dice «Ultima!» (anche mentre si gioca la penultima): chi viene beccato prima che il giocatore
     dopo cominci il turno pesca 2.
   - Chi chiude prende i punti delle carte rimaste agli altri (numeri il loro valore, azioni 20, jolly 50; se l'ultima carta è
     un Pesca due o un Jolly pesca quattro, il prossimo pesca prima del conto). Vince chi arriva a 500 (o 200, o una mano sola).
   Regole della casa, a scelta del capo: accumulo (al +2 si risponde con un +2 o un +4, al +4 con un +4: chi non risponde
   pesca tutto; con l'accumulo il +4 non si sfida e non si bluffa), sette e zero (col 7 scambi le carte con chi vuoi, con lo
   0 tutte le mani passano avanti), al volo (con la carta identica a quella in cima giochi anche fuori turno), pesca finché
   puoi (si pesca fino a trovare una carta che va).
   Lo stato tiene in s.ev le ultime cose successe, numerate: la TV le usa per le animazioni. */
(function (root) {
  'use strict';
  var APP = 'ultima', MIN = 2, MAX = 10, IN_MANO = 7, FORZA = 45000, PAUSA = 20000;
  var METE = [0, 200, 500];   // 0 = una mano sola
  var SALTA = 10, GIRO = 11, PIU2 = 12, JOLLY = 13, PIU4 = 14;
  var COLORI = ['Sole', 'Foglia', 'Goccia', 'Luna'];
  var CASA = ['accumulo', 'settezero', 'volo', 'finche'];
  // le carte: id da 0 a 107 → { c: colore 0-3 (4 = jolly), v: 0-9, 10 Salta, 11 Cambio giro, 12 Pesca due, 13 Jolly, 14 Jolly pesca quattro }
  var CARTE = [];
  (function () {
    for (var c = 0; c < 4; c++) {
      CARTE.push({ c: c, v: 0 });
      for (var v = 1; v <= PIU2; v++) { CARTE.push({ c: c, v: v }); CARTE.push({ c: c, v: v }); }
    }
    for (var i = 0; i < 4; i++) CARTE.push({ c: 4, v: JOLLY });
    for (i = 0; i < 4; i++) CARTE.push({ c: 4, v: PIU4 });
  })();
  var N = CARTE.length;

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function seatOf(s, k) { for (var i = 0; i < s.seats.length; i++) if (s.seats[i].key === k) return i; return -1; }
  function caso(n) { return Math.floor(Math.random() * n); }
  function mescola(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = caso(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function valore(id) { var v = CARTE[id].v; return v <= 9 ? v : v <= PIU2 ? 20 : 50; }
  function nomeValore(v) { return v <= 9 ? String(v) : ['Salta', 'Cambio giro', 'Pesca due', 'Jolly', 'Jolly pesca quattro'][v - SALTA]; }
  function nome(id) { var k = CARTE[id]; return k.c === 4 ? nomeValore(k.v) : nomeValore(k.v) + ' ' + COLORI[k.c]; }
  function cima(s) { return CARTE[s.scarti[s.scarti.length - 1]]; }
  function dopo(s, p, k) { var n = s.seats.length; return (((p + s.dir * (k == null ? 1 : k)) % n) + n) % n; }
  function evento(s, e) { s.nev++; e.n = s.nev; s.ev.push(e); if (s.ev.length > 24) s.ev.splice(0, s.ev.length - 24); }
  function haColore(s, p, col) { return s.mani[p].some(function (id) { return CARTE[id].c === col; }); }
  function identica(a, b) { return a.c < 4 && a.c === b.c && a.v === b.v; }
  function intero(x, da, a) { x = +x; return Math.floor(x) === x && x >= da && x <= a; }

  /* ---------- il mazzo ---------- */
  function pescaUna(s) {
    if (!s.mazzo.length && s.scarti.length > 1) {   // finito il mazzo, si rimescolano gli scarti (tranne quella in cima)
      var su = s.scarti.pop();
      s.mazzo = mescola(s.scarti); s.scarti = [su];
      evento(s, { t: 'rimescola' });
    }
    return s.mazzo.length ? s.mazzo.pop() : -1;
  }
  function sistemaDetto(s, p) { if (s.mani[p].length > 1) { s.detto[p] = false; if (s.scoperto === p) s.scoperto = -1; } }
  function pesca(s, p, k, perche) {
    var prese = 0;
    for (var i = 0; i < k; i++) { var x = pescaUna(s); if (x < 0) break; s.mani[p].push(x); prese++; }
    sistemaDetto(s, p);
    evento(s, { t: 'pesca', p: p, k: prese, perche: perche || '' });
    return prese;
  }

  /* ---------- che cosa si può giocare ---------- */
  function serve(s) {
    var t = cima(s), col = COLORI[s.colore];
    return t.c === 4 ? 'ci vuole ' + col + ' o un Jolly' : 'ci vuole ' + col + ' o ' + (t.v <= 9 ? 'un ' + t.v : 'un ' + nomeValore(t.v));
  }
  function errore(s, p, id) {
    if (!intero(id, 0, N - 1)) return 'Carta sconosciuta.';
    if (s.mani[p].indexOf(+id) < 0) return 'Non hai questa carta.';
    var k = CARTE[id], t = cima(s);
    if (s.pesca > 0) {
      if (k.v === PIU4 || (k.v === PIU2 && t.v === PIU2)) return '';
      return t.v === PIU2 ? 'Rispondi con un Pesca due o un Jolly pesca quattro, oppure pesca ' + s.pesca + '.' : 'Rispondi con un Jolly pesca quattro, oppure pesca ' + s.pesca + '.';
    }
    if (k.c === 4) return k.v === PIU4 && s.opz.accumulo && haColore(s, p, s.colore) ? 'Il Jolly pesca quattro si gioca solo se non hai carte ' + COLORI[s.colore] + '.' : '';
    if (k.c === s.colore || k.v === t.v) return '';
    return 'Questa non va: ' + serve(s) + '.';
  }
  // le carte che il giocatore p può giocare adesso (anche al volo)
  function giocabili(s, p) {
    if (s.status !== 'playing' || p < 0 || !s.mani[p] || s.fase === 'fine-mano') return [];
    if (s.turno === p) {
      if (s.fase === 'gioca') return s.mani[p].filter(function (id) { return !errore(s, p, id); });
      if (s.fase === 'pescata') return errore(s, p, s.pescata) ? [] : [s.pescata];
      return [];
    }
    if (!s.opz.volo || s.fase !== 'gioca' || s.pesca > 0) return [];
    var t = cima(s);
    return s.mani[p].filter(function (id) { return identica(CARTE[id], t); });
  }

  /* ---------- le mosse ---------- */
  function passa(s, ora) { s.turno = dopo(s, s.turno); s.fase = 'gioca'; s.pescata = -1; s.dalTurno = ora; }
  function aggiusta(s) { s.scoperto = -1; s.mani.forEach(function (m, i) { s.detto[i] = m.length === 1; }); }
  function scambia(s, p, q) {
    var t = s.mani[p]; s.mani[p] = s.mani[q]; s.mani[q] = t;
    evento(s, { t: 'scambio', p: p, q: q });
    aggiusta(s);
  }
  function ruota(s) {
    var vecchie = s.mani.slice();
    for (var i = 0; i < vecchie.length; i++) s.mani[dopo(s, i)] = vecchie[i];   // ognuno passa la sua mano a chi viene dopo
    evento(s, { t: 'ruota', dir: s.dir });
    aggiusta(s);
  }
  function gioca(s, p, id, m, ora, volo) {
    var k = CARTE[id], n = s.seats.length, prima = s.colore;
    if (s.scoperto >= 0 && s.scoperto !== p) s.scoperto = -1;   // il turno dopo è cominciato: non si becca più
    s.mani[p].splice(s.mani[p].indexOf(id), 1);
    s.scarti.push(id);
    s.colore = k.c < 4 ? k.c : +m.col;
    s.fase = 'gioca'; s.pescata = -1; s.sfida = null; s.turno = p;
    var e = { t: 'gioca', p: p, c: id, col: s.colore };
    if (volo) e.volo = 1;
    evento(s, e);
    if (s.mani[p].length === 1 && !s.detto[p]) s.scoperto = p;
    if (!s.mani[p].length) { chiudiMano(s, p, ora); return; }
    var q = dopo(s, p);
    if (k.v === SALTA) { evento(s, { t: 'salta', p: q }); s.turno = dopo(s, q); }
    else if (k.v === GIRO) { s.dir = -s.dir; evento(s, { t: 'giro', dir: s.dir }); s.turno = n === 2 ? p : dopo(s, p); }
    else if (k.v === PIU2) {
      if (s.opz.accumulo) { s.pesca += 2; s.turno = q; }
      else { pesca(s, q, 2, 'piu2'); s.turno = dopo(s, q); }
    } else if (k.v === PIU4) {
      if (s.opz.accumulo) { s.pesca += 4; s.turno = q; }
      else { s.fase = 'sfida'; s.sfida = { da: p, bluff: haColore(s, p, prima) }; s.turno = q; }
    } else {
      if (s.opz.settezero && k.v === 7) scambia(s, p, +m.chi);
      else if (s.opz.settezero && k.v === 0) ruota(s);
      s.turno = q;
    }
    s.dalTurno = ora;
  }
  function chiudiMano(s, p, ora) {
    var k = cima(s), q = dopo(s, p);
    if (k.v === PIU2 || k.v === PIU4) pesca(s, q, (s.opz.accumulo ? s.pesca : 0) + (k.v === PIU2 ? 2 : 4), k.v === PIU2 ? 'piu2' : 'piu4');
    s.pesca = 0; s.scoperto = -1; s.sfida = null; s.pescata = -1;
    var per = s.mani.map(function (m) { return m.reduce(function (t, id) { return t + valore(id); }, 0); });
    var tot = per.reduce(function (a, b) { return a + b; }, 0);
    s.punti[p] += tot;
    s.fineMano = { p: p, tot: tot, per: per, mano: s.mano };
    evento(s, { t: 'mano', p: p, tot: tot });
    s.dalTurno = ora;
    if (!s.opz.meta || s.punti[p] >= s.opz.meta) {
      s.status = 'gameOver'; s.fase = 'fine'; s.prossima = 0;
      s.result = { winners: [p] };
    } else { s.fase = 'fine-mano'; s.prossima = ora + PAUSA; }
  }
  function nuovaMano(s, ora) {
    var n = s.seats.length, i, g, id;
    s.mano++;
    s.mazziere = s.mano === 1 ? caso(n) : (s.mazziere + 1) % n;
    s.dir = 1; s.pesca = 0; s.pescata = -1; s.sfida = null; s.scoperto = -1; s.fineMano = null; s.prossima = 0;
    s.mazzo = mescola(CARTE.map(function (x, j) { return j; }));
    s.scarti = []; s.mani = s.seats.map(function () { return []; }); s.detto = s.seats.map(function () { return false; });
    for (g = 0; g < IN_MANO; g++) for (i = 1; i <= n; i++) s.mani[(s.mazziere + i) % n].push(s.mazzo.pop());
    for (;;) {   // il Jolly pesca quattro non può aprire: torna nel mazzo
      id = s.mazzo.pop();
      if (CARTE[id].v !== PIU4) break;
      s.mazzo.push(id); s.mazzo = mescola(s.mazzo);
    }
    s.scarti.push(id);
    var k = CARTE[id], primo = (s.mazziere + 1) % n;
    s.colore = k.c < 4 ? k.c : 0;
    s.fase = 'gioca'; s.turno = primo;
    evento(s, { t: 'via', mano: s.mano, d: s.mazziere, c: id });
    if (k.v === JOLLY) s.fase = 'colore';
    else if (k.v === PIU2) { pesca(s, primo, 2, 'piu2'); s.turno = dopo(s, primo); }
    else if (k.v === SALTA) { evento(s, { t: 'salta', p: primo }); s.turno = dopo(s, primo); }
    else if (k.v === GIRO) { s.dir = -1; evento(s, { t: 'giro', dir: -1 }); s.turno = s.mazziere; }
    s.dalTurno = ora;
  }

  function nuova(o) {
    o = o || {};
    return { app: APP, id: o.id || '', v: 0, status: 'waiting', seats: [], host: -1, createdAt: o.ora || Date.now(),
      opz: { meta: 500, accumulo: false, settezero: false, volo: false, finche: false },
      mazzo: [], scarti: [], mani: [], detto: [], punti: [], colore: 0, dir: 1, turno: 0, fase: '', pesca: 0, pescata: -1,
      scoperto: -1, sfida: null, mano: 0, mazziere: 0, dalTurno: 0, prossima: 0, fineMano: null, ev: [], nev: 0, result: null };
  }
  function entra(s, k, m) {
    s = clone(s);
    var nome = String((m && m.nome) || '').trim().slice(0, 16) || 'Giocatore', av = typeof (m && m.av) === 'string' ? m.av.slice(0, 200) : '';
    var i = seatOf(s, k);
    if (i >= 0) { s.seats[i].name = nome; s.seats[i].av = av; return { ok: true, state: s }; }
    if (s.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata: entri alla prossima.' };
    if (s.seats.length >= MAX) return { ok: false, error: 'Il tavolo è pieno.' };
    s.seats.push({ key: k, name: nome, av: av });
    if (s.host < 0) s.host = 0;
    return { ok: true, state: s };
  }
  function inizia(s, ora) {
    s.status = 'playing'; s.createdAt = ora; s.result = null;
    s.punti = s.seats.map(function () { return 0; });
    s.mano = 0; s.ev = []; s.nev = 0;
    nuovaMano(s, ora);
  }
  function classifica(s) {
    var ord = s.seats.map(function (g, p) { return p; }), f = s.fineMano, per = (f && f.per) || [];
    if (!s.opz.meta && f) return ord.sort(function (a, b) { return (a === f.p ? -1 : b === f.p ? 1 : (per[a] || 0) - (per[b] || 0)) || a - b; });
    return ord.sort(function (a, b) { return (s.punti[b] || 0) - (s.punti[a] || 0) || (per[a] || 0) - (per[b] || 0) || a - b; });
  }

  function azione(s0, p, m, ora) {
    var s = clone(s0), t = m && m.type, capo = p === s.host;
    if (typeof ora !== 'number') ora = Date.now();
    function no(e) { return { ok: false, error: e }; }
    function si() { return { ok: true, state: s }; }
    if (t === 'opz') {
      if (s.status !== 'waiting' || !capo) return no('Le regole le sceglie il capo prima di cominciare.');
      if (m.meta != null && METE.indexOf(+m.meta) >= 0) s.opz.meta = +m.meta;
      CASA.forEach(function (x) { if (typeof m[x] === 'boolean') s.opz[x] = m[x]; });
      return si();
    }
    if (t === 'esci') {
      if (s.status !== 'waiting' || p < 0) return no('A partita cominciata non si esce.');
      s.seats.splice(p, 1);
      s.host = s.seats.length ? (p === s.host ? 0 : (s.host > p ? s.host - 1 : s.host)) : -1;
      return si();
    }
    if (t === 'inizia') {
      if (s.status !== 'waiting') return no('La partita è già cominciata.');
      if (!capo) return no('La partita la avvia il capo.');
      if (s.seats.length < MIN) return no('Servono almeno ' + MIN + ' giocatori.');
      inizia(s, ora);
      return si();
    }
    if (t === 'ancora') {
      if (s.status !== 'gameOver') return no('La partita non è finita.');
      if (!capo && p !== -1) return no('La rivincita la decide il capo.');
      var z = nuova({ id: s.id, ora: ora });
      z.seats = s.seats; z.host = s.host; z.opz = s.opz; z.ack = s.ack; z.errori = s.errori; z.v = s.v;
      return { ok: true, state: z };
    }
    if (s.status !== 'playing') return no('Non si sta giocando.');
    if (t === 'avanti') {
      if (!capo && p !== -1) return no('Alla prossima mano ci porta il capo.');
      if (s.fase !== 'fine-mano') return no('La mano non è finita.');
      nuovaMano(s, ora);
      return si();
    }
    if (t === 'forza') {
      if (!capo && p !== -1) return no('Solo il capo può saltare il turno di chi non gioca.');
      if (s.fase === 'fine-mano') return no('La mano è finita.');
      if (ora - s.dalTurno < FORZA) return no('Aspetta ancora un po\': ' + s.seats[s.turno].name + ' sta pensando.');
      var q0 = s.turno;
      s.scoperto = -1;
      if (s.fase === 'colore') { s.colore = caso(4); evento(s, { t: 'colore', p: q0, col: s.colore }); s.fase = 'gioca'; }
      if (s.fase === 'sfida') { pesca(s, q0, 4, 'piu4'); s.sfida = null; }
      else if (s.fase === 'gioca') { var tante = s.pesca > 0 ? s.pesca : 1; pesca(s, q0, tante, s.pesca > 0 ? 'accumulo' : ''); s.pesca = 0; }
      evento(s, { t: 'forza', p: q0 });
      passa(s, ora);
      return si();
    }
    if (p < 0) return no('Giocano i giocatori.');
    if (s.fase === 'fine-mano') return no('La mano è finita: aspetta la prossima.');
    var mio = s.turno === p, nm = s.mani[p].length;
    if (t === 'ultima') {
      if (s.detto[p] && nm <= 2) return no('L\'hai già detto!');
      if (nm === 1 || (nm === 2 && mio && (s.fase === 'gioca' || s.fase === 'pescata'))) {
        s.detto[p] = true;
        if (s.scoperto === p) s.scoperto = -1;
        evento(s, { t: 'ultima', p: p });
        return si();
      }
      return no('«Ultima!» si dice quando ti resta una carta sola (o mentre giochi la penultima).');
    }
    if (t === 'becca') {
      var x = s.scoperto;
      if (x < 0 || x === p || s.mani[x].length !== 1 || s.detto[x]) return no('Troppo tardi: non c\'è nessuno da beccare.');
      evento(s, { t: 'beccato', p: x, da: p });
      pesca(s, x, 2, 'beccato');
      return si();
    }
    if (t === 'gioca') {
      var id = +m.c, volo = false;
      if (!mio) {
        if (!s.opz.volo) return no('Non è il tuo turno.');
        if (!(s.fase === 'gioca' && s.pesca === 0 && intero(id, 0, N - 1) && s.mani[p].indexOf(id) >= 0 && identica(CARTE[id], cima(s)))) return no('Non è il tuo turno: al volo va solo la carta identica a quella in cima.');
        volo = true;
      } else {
        if (s.fase === 'colore') return no('Prima scegli il colore.');
        if (s.fase === 'sfida') return no('Prima decidi: sfidi o peschi 4?');
        if (s.fase === 'pescata' && id !== s.pescata) return no('Puoi giocare solo la carta che hai pescato, oppure tenerla.');
      }
      var e = errore(s, p, id);
      if (e) return no(e);
      var k = CARTE[id];
      if (k.c === 4 && !intero(m.col, 0, 3)) return no('Scegli il colore.');
      if (s.opz.settezero && k.v === 7 && nm > 1 && !(intero(m.chi, 0, s.seats.length - 1) && +m.chi !== p)) return no('Scegli con chi scambiare le carte.');
      gioca(s, p, id, m, ora, volo);
      return si();
    }
    if (!mio) return no('Non è il tuo turno.');
    if (s.scoperto >= 0 && s.scoperto !== p) s.scoperto = -1;   // il turno è cominciato: non si becca più
    if (t === 'colore') {
      if (s.fase !== 'colore') return no('Il colore si sceglie col Jolly.');
      if (!intero(m.col, 0, 3)) return no('Colore sconosciuto.');
      s.colore = +m.col; s.fase = 'gioca'; s.dalTurno = ora;
      evento(s, { t: 'colore', p: p, col: s.colore });
      return si();
    }
    if (t === 'sfida') {
      if (s.fase !== 'sfida' || !s.sfida) return no('Non c\'è niente da sfidare.');
      var sf = s.sfida, chi = sf.da;
      evento(s, { t: 'sfida', p: p, da: chi, bluff: sf.bluff ? 1 : 0, mano: s.mani[chi].slice() });
      s.sfida = null; s.fase = 'gioca';
      if (sf.bluff) { pesca(s, chi, 4, 'sfida'); s.dalTurno = ora; }   // bluff: pesca chi l'ha giocato, e lo sfidante gioca
      else { pesca(s, p, 6, 'sfida'); passa(s, ora); }
      return si();
    }
    if (t === 'pesca') {
      if (s.fase === 'sfida') { pesca(s, p, 4, 'piu4'); s.sfida = null; passa(s, ora); return si(); }
      if (s.fase === 'pescata') return no('Hai già pescato: gioca la carta o tienila.');
      if (s.fase !== 'gioca') return no('Prima scegli il colore.');
      if (s.pesca > 0) { var tutte = s.pesca; s.pesca = 0; pesca(s, p, tutte, 'accumulo'); passa(s, ora); return si(); }
      var prese = 0, ult = -1, y;
      do {
        y = pescaUna(s);
        if (y < 0) break;
        s.mani[p].push(y); prese++; ult = y;
      } while (s.opz.finche && errore(s, p, y));
      sistemaDetto(s, p);
      evento(s, { t: 'pesca', p: p, k: prese, perche: '' });
      if (ult >= 0 && !errore(s, p, ult)) { s.fase = 'pescata'; s.pescata = ult; s.dalTurno = ora; }
      else passa(s, ora);
      return si();
    }
    if (t === 'tieni') {
      if (s.fase !== 'pescata') return no('Non hai una carta appena pescata.');
      passa(s, ora);
      return si();
    }
    return no('Mossa sconosciuta.');
  }
  function tempo(s, ora) {
    if (s.status !== 'playing' || s.fase !== 'fine-mano' || !s.prossima || ora < s.prossima) return null;
    s = clone(s); nuovaMano(s, ora); return s;
  }
  function waitingFor(s) { return s.status !== 'playing' || s.fase === 'fine-mano' ? [] : [s.turno]; }

  var K = { APP: APP, MIN: MIN, MAX: MAX, IN_MANO: IN_MANO, FORZA: FORZA, PAUSA: PAUSA, METE: METE, CASA: CASA,
    SALTA: SALTA, GIRO: GIRO, PIU2: PIU2, JOLLY: JOLLY, PIU4: PIU4, COLORI: COLORI, CARTE: CARTE,
    nuova: nuova, entra: entra, azione: azione, tempo: tempo, seatOf: seatOf, waitingFor: waitingFor, nextActor: function (s) { return waitingFor(s)[0]; },
    errore: errore, giocabili: giocabili, valore: valore, nome: nome, nomeValore: nomeValore, cima: cima, dopo: dopo, classifica: classifica, identica: identica, clone: clone };
  root.Ultima = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
