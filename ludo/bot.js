/* Ludo: i bot. Tutto il tabellone è sotto gli occhi di tutti, quindi i bot vedono quello che vede chiunque.
   - facile: tira e muove una pedina a caso tra quelle che possono.
   - medio: mangia quando può, porta a casa, fa uscire le pedine col 6, preferisce le caselle sicure ed evita di
     fermarsi subito davanti a una pedina avversaria.
   - difficile: in più pesa il pericolo con la probabilità di essere raggiunti (anche da chi deve ancora uscire),
     mette al riparo le pedine avanti, mangia prima chi è più avanti e si mette a caccia dietro gli avversari. */
(function (root) {
  'use strict';
  var K = root.Ludo || (typeof require === 'function' ? require('./motore.js') : null);

  // quanto è probabile che un avversario arrivi sulla casella c del percorso al prossimo giro di dadi
  function pericolo(s, me, c, fine) {
    if (c < 0 || K.sicura(c)) return 0;
    var r = 0;
    for (var q = 0; q < s.seats.length; q++) {
      if (q === me) continue;
      var base = false;
      s.pedine[q].forEach(function (pos) {
        if (pos === -1) { base = true; return; }
        if (pos > K.ULTIMA) return;
        var passi = (c - K.casella(s, q, pos) + K.GIRO) % K.GIRO;
        if (passi >= 1 && passi <= 6 && pos + passi <= K.ULTIMA) r += fine ? (passi === 6 ? 0.2 : 1 / 6) : 1;
      });
      // chi ha pedine in base esce col 6 e poi tira ancora
      if (base && fine) {
        var dallaPartenza = (c - K.PARTENZA[s.colori[q]] + K.GIRO) % K.GIRO;
        if (dallaPartenza >= 1 && dallaPartenza <= 6) r += 1 / 36;
      }
    }
    return r;
  }
  function valuta(s, me, k, lv) {
    var d = s.dado, da = s.pedine[me][k], a = K.arrivo(s, me, k, d), fine = lv === 'difficile';
    var c = K.casella(s, me, a), v = 0;
    if (da === -1) v += 55;
    if (a === K.CASA) v += 75;
    else if (a > K.ULTIMA && da <= K.ULTIMA) v += 38;   // entra nella colonna di casa: non la prende più nessuno
    var prese = K.vittime(s, me, c);
    prese.forEach(function (x) { v += 85 + (fine ? s.pedine[x[0]][x[1]] * 0.9 : 0); });
    if (a <= K.ULTIMA) {
      if (K.sicura(c)) v += 16;
      else {
        var rischio = pericolo(s, me, c, fine);
        // con le pedine mie sulla stessa casella il colpo ne prende di più
        var mie = s.pedine[me].filter(function (x, j) { return j !== k && K.casella(s, me, x) === c; }).length;
        v -= rischio * (fine ? (20 + a * 0.9) * 2.2 * (1 + mie) : 32);
      }
    }
    // spostare una pedina che adesso è in pericolo
    var cDa = K.casella(s, me, da);
    if (da >= 0 && da <= K.ULTIMA && !K.sicura(cDa)) v += pericolo(s, me, cDa, fine) * (fine ? (20 + da * 0.9) * 1.6 : 22);
    if (fine) {
      // a caccia: mettersi da 1 a 6 caselle dietro una pedina avversaria
      if (a <= K.ULTIMA) for (var q = 0; q < s.seats.length; q++) {
        if (q === me) continue;
        s.pedine[q].forEach(function (pos) {
          if (pos < 0 || pos > K.ULTIMA || K.sicura(K.casella(s, q, pos))) return;
          var passi = (K.casella(s, q, pos) - c + K.GIRO) % K.GIRO;
          if (passi >= 1 && passi <= 6 && a + passi <= K.ULTIMA) v += 4 + pos * 0.05;
        });
      }
      v += a * 0.12;
    } else v += a * 0.05;
    return v;
  }
  function mossa(s, me, lv, rnd) {
    if (!s || s.status !== 'playing' || K.nextActor(s) !== me) return null;
    if (s.fase === 'tira') return { type: 'tira' };
    var ks = K.mosse(s, me, s.dado);
    if (!ks.length) return null;
    var r = rnd || Math.random;
    if (lv === 'facile') return { type: 'muovi', k: ks[Math.floor(r() * ks.length)] };
    var best = ks[0], bestV = -Infinity;
    ks.forEach(function (k) { var v = valuta(s, me, k, lv) + r() * 0.01; if (v > bestV) { bestV = v; best = k; } });
    return { type: 'muovi', k: best };
  }

  var api = { mossa: mossa, _valuta: valuta, _pericolo: pericolo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LudoBot = api;
})(typeof window !== 'undefined' ? window : this);
