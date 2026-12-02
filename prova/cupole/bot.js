/* Cupole: i bot. Non c'è niente di nascosto: il bot prova tutti i turni completi che può fare (muovere, a volte muovere
   ancora, costruire, a volte costruire ancora, con i poteri del suo dio) e sceglie quello che lascia la posizione migliore.
   - facile: vince se può, altrimenti sceglie spesso a caso e non guarda le minacce;
   - medio: guarda un turno avanti: vince se può e non lascia all'avversario una vittoria immediata;
   - difficile: guarda anche tutte le risposte dell'avversario (due turni) e sceglie il turno che regge meglio.
   La posizione vale di più con i lavoratori in alto, vicino a piani su cui salire e al centro del tavoliere. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var K = node ? require('./motore.js') : root.Cupole;
  var CENTRO = [0, 1, 2, 1, 0, 1, 3, 4, 3, 1, 2, 4, 6, 4, 2, 1, 3, 4, 3, 1, 0, 1, 2, 1, 0];
  var ALTEZZA = [0, 40, 110, 130];

  // Tutti i turni completi da questo stato: [{ a: prima azione, s: stato alla fine del turno }].
  function turni(s, max) {
    var out = [];
    (function giu(x, prima) {
      var az = K.grezze(x);
      for (var i = 0; i < az.length; i++) {
        if (max && out.length >= max) return;
        var y = K.leggero(x);
        K.applica(y, az[i], true);
        var a = prima || az[i];
        if (y.status === 'gameOver' || y.fineTurno) out.push({ a: a, s: y });
        else giu(y, a);
      }
    })(s, null);
    return out;
  }
  // Lo stato all'inizio del turno dell'altro.
  function passa(y) {
    if (y.status === 'gameOver') return y;
    var z = K.leggero(y);
    z.turnNo++;
    K.preparaTurno(z, 1 - y.turn);
    return z;
  }
  // Chi muove in z può vincere subito salendo (o scendendo con Pan)?
  function vinceSubito(z) {
    var p = z.turn, az = K.grezze(z);
    for (var i = 0; i < az.length; i++) {
      if (az[i].type !== 'muovi') continue;
      var x = K.leggero(z);
      K.applica(x, az[i], true);
      if (x.status === 'gameOver' && x.result.winner === p) return true;
      if (x.t && x.t.passo === 'muovi2') {   // Artemide: anche con la seconda mossa
        var b = K.grezze(x);
        for (var j = 0; j < b.length; j++) {
          if (b[j].type !== 'muovi') continue;
          var y = K.leggero(x);
          K.applica(y, b[j], true);
          if (y.status === 'gameOver' && y.result.winner === p) return true;
        }
      }
    }
    return false;
  }
  function lato(z, p) {
    var v = 0;
    for (var k = 0; k < 2; k++) {
      var pos = z.w[p][k];
      if (pos < 0) continue;
      var h = z.h[pos];
      v += ALTEZZA[h] + 3 * CENTRO[pos];
      var vic = K.VICINI[pos];
      for (var i = 0; i < vic.length; i++) {
        var n = vic[i];
        if (z.cupola[n] || K.chi(z, n)) continue;
        var d = z.h[n] - h;
        if (d === 1) v += 6 + 8 * z.h[n];
        else if (d <= 0) v += 2;
      }
    }
    return v;
  }
  // Il valore di uno stato per p (z è all'inizio del turno di qualcuno, o a partita finita).
  function valuta(z, p) {
    if (z.status === 'gameOver') return z.result.winner === p ? 1e6 : -1e6;
    if (vinceSubito(z)) return z.turn === p ? 5e5 : -5e5;
    return lato(z, p) - lato(z, 1 - p);
  }

  function mossaTurno(s, p, livello, rnd) {
    var tutti = turni(s, 6000);
    if (!tutti.length) return null;
    for (var i = 0; i < tutti.length; i++) if (tutti[i].s.status === 'gameOver' && tutti[i].s.result.winner === p) return tutti[i].a;
    if (livello === 'facile' && rnd() < 0.35) return tutti[Math.floor(rnd() * tutti.length)].a;
    var rumore = livello === 'facile' ? 70 : livello === 'medio' ? 8 : 2;
    var stime = tutti.map(function (o) {
      var z = passa(o.s);
      var v = livello === 'facile' ? (z.status === 'gameOver' ? valuta(z, p) : lato(z, p) - lato(z, 1 - p)) : valuta(z, p);
      return { a: o.a, z: z, v: v + rnd() * rumore };
    }).sort(function (x, y) { return y.v - x.v; });
    if (livello !== 'difficile') return stime[0].a;
    // difficile: per i turni più promettenti, guarda la risposta migliore dell'avversario
    var migliori = stime.filter(function (o) { return o.v > -4e5; }).slice(0, 10);
    if (!migliori.length) return stime[0].a;
    var best = null;
    migliori.forEach(function (o) {
      var z = o.z, peggio;
      if (z.status === 'gameOver') peggio = valuta(z, p);
      else {
        var risposte = turni(z, 1800);
        if (!risposte.length) peggio = 1e6;   // l'avversario non può muovere: perde
        else {
          peggio = Infinity;
          for (var j = 0; j < risposte.length && peggio > -4e5; j++) {
            var w = passa(risposte[j].s), v = valuta(w, p);
            if (v < peggio) peggio = v;
          }
        }
      }
      var tot = peggio + rnd() * rumore;
      if (!best || tot > best.v) best = { a: o.a, v: tot };
    });
    return best.a;
  }

  function mossa(s, p, livello, rnd) {
    rnd = rnd || Math.random;
    if (!s || s.status !== 'playing' || K.nextActor(s) !== p) return null;
    var forza = function (id) { return K.DIO[id] ? K.DIO[id].forza : 0; };
    if (s.fase === 'offri') {
      var ids = K.DEI.map(function (d) { return d.id; });
      if (livello === 'difficile') ids.sort(function (a, b) { return forza(b) - forza(a); }), ids = ids.slice(0, 5);
      for (var i = ids.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
      return { type: 'offri', dei: [ids[0], ids[1]] };
    }
    if (s.fase === 'prendi') {
      var o = s.offerti, pick = livello === 'facile' ? o[Math.floor(rnd() * 2)] : (forza(o[0]) >= forza(o[1]) ? o[0] : o[1]);
      return { type: 'prendi', dio: pick };
    }
    if (s.fase === 'primo') return { type: 'primo', p: p };
    if (s.fase === 'piazza') {
      var libere = [];
      for (var c = 0; c < 25; c++) if (!K.chi(s, c)) libere.push({ c: c, v: CENTRO[c] * (livello === 'facile' ? 0.3 : 1) + rnd() * 2.5 });
      libere.sort(function (a, b) { return b.v - a.v; });
      return { type: 'piazza', to: libere[0].c };
    }
    return mossaTurno(s, p, livello, rnd);
  }

  var api = { mossa: mossa, turni: turni, valuta: valuta, vinceSubito: vinceSubito };
  if (node) module.exports = api;
  else root.CupoleBot = api;
})(typeof window !== 'undefined' ? window : this);
