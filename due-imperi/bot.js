/* Due Imperi: i bot. Lavorano su DueImperi.vista: non conoscono le carte coperte (sanno solo se sono gilde),
   né i gettoni progresso rimasti fuori. Per ogni carta libera provano le tre mosse (costruirla, scartarla, usarla
   per una meraviglia) e danno un valore: punti, monete, risorse utili per le ere che restano, scudi (con la
   supremazia militare), scienza (coppie e supremazia), catene; più quello che la carta toglie all'avversario
   e meno quello che la mossa gli apre (le carte che diventano libere per lui).
   - facile: guarda solo la carta, con molto caso;
   - medio: considera anche l'avversario (quello che gli toglie e quello che gli apre);
   - difficile: pesa di più le minacce (supremazie, carte aperte all'avversario) e sceglie meglio i gettoni. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var K = node ? require('./motore.js') : root.DueImperi;
  var RIS = ['L', 'A', 'P', 'V', 'C'];
  var PROD = { 1: 2.4, 2: 1.7, 3: 0.3 }, SCELTA = { 1: 3, 2: 2.6, 3: 0.8 }, TARIFFA = { 1: 1.6, 2: 1.3, 3: 0.4 };
  var VAL_MER = { appia: 7.5, circo: 6, colosso: 6.5, biblioteca: 6.5, gfaro: 6, giardini: 7.5, mausoleo: 5.5, pireo: 7, piramidi: 8.5, sfinge: 7.5, zeus: 6.5, artemide: 8 };
  var VAL_PROG = { agricoltura: 6.5, architettura: 4, economia: 3.5, legge: 4, muratura: 3.5, matematica: 5, filosofia: 7, strategia: 4, teologia: 4, urbanistica: 5.5 };
  var VINCE = 1000;
  var PROVE = { candidati: 5, giri: 5 };   // il difficile: quante mosse prova e quante partite gioca per ognuna

  function cw(v) { return v.eta >= 3 ? 0.38 : 0.45; }   // quanto vale una moneta (3 monete = 1 punto, ma servono a comprare)
  function zona(c) { return c >= 9 ? 0 : c >= 6 ? 10 : c >= 3 ? 5 : c >= 1 ? 2 : c <= -6 ? -10 : c <= -3 ? -5 : c <= -1 ? -2 : 0; }
  function valoreScudi(v, p, n) {
    var dir = p === 0 ? 1 : -1, c = v.conflitto * dir, c2 = c + n, q = 1 - p;
    if (c2 >= 9) return VINCE;
    var val = zona(c2) - zona(c) + n * 0.9;
    if (c < 3 && c2 >= 3 && v.saccheggi[q][0]) val += 2 * cw(v) * 1.5;
    if (c < 6 && c2 >= 6 && v.saccheggi[q][1]) val += 5 * cw(v) * 1.5;
    if (c <= -5) val += n * 2.2;   // la pedina è vicina alla nostra capitale: difendersi conta
    return val;
  }
  function valoreScienza(v, p, sym) {
    var sim = K.simboli(v, p), d = Object.keys(sim).length;
    if (!sim[sym]) return d + 1 >= 6 ? VINCE : 1.6 + d * 1.15;
    if (sim[sym] === 1) return v.progressi.length ? 4.5 : 0.6;
    return 0.3;
  }
  function piuDi(v, cols) {
    var n = [0, 1].map(function (p) { var t = 0; cols.forEach(function (c) { t += K.conta(v, p, c); }); return t; });
    return Math.max(n[0], n[1]);
  }
  // Quanto vale per p avere questa carta nella sua città (senza il costo).
  function valoreCarta(v, p, x) {
    var eta = v.eta || 1, val = x.pv || 0, mon = x.monete || 0, i;
    switch (x.extra) {
      case 'commercio': mon += 3 * K.conta(v, p, 'grigio'); break;
      case 'porto': mon += 2 * K.conta(v, p, 'marrone'); break;
      case 'armeria': mon += K.conta(v, p, 'rosso') + (x.col === 'rosso' ? 1 : 0); break;
      case 'faro': mon += K.conta(v, p, 'giallo') + 1; break;
      case 'arena': mon += 2 * K.costruite(v, p); break;
      case 'g-gialle': mon += piuDi(v, ['giallo']); val += piuDi(v, ['giallo']) + 0.5; break;
      case 'g-materie': mon += piuDi(v, ['marrone', 'grigio']); val += piuDi(v, ['marrone', 'grigio']); break;
      case 'g-meraviglie': val += 2 * Math.max(K.costruite(v, 0), K.costruite(v, 1)) + 1; break;
      case 'g-blu': mon += piuDi(v, ['blu']); val += piuDi(v, ['blu']) + 0.5; break;
      case 'g-verdi': mon += piuDi(v, ['verde']); val += piuDi(v, ['verde']) + 0.5; break;
      case 'g-monete': val += Math.floor(Math.max(v.monete[0], v.monete[1]) / 3); break;
      case 'g-rosse': mon += piuDi(v, ['rosso']); val += piuDi(v, ['rosso']) + 0.5; break;
    }
    val += mon * cw(v);
    if (x.prod) {
      var prod = K.produzione(v, p);
      for (i = 0; i < RIS.length; i++) {
        var r = RIS[i], n = x.prod[r] || 0;
        if (n) val += n * PROD[eta] * (prod[r] >= 2 ? 0.45 : prod[r] === 1 ? 0.8 : 1) + n * 0.4 * (eta < 3 ? 1 : 0.2);   // e all'avversario costa di più
      }
    }
    if (x.scelta) val += SCELTA[eta];
    if (x.tariffa) val += x.tariffa.length * TARIFFA[eta];
    if (x.scudi) {
      var s = valoreScudi(v, p, x.scudi + (K.ha(v, p, 'strategia') ? 1 : 0));
      if (s >= VINCE) return VINCE;
      val += s;
    }
    if (x.sci) {
      var sc = valoreScienza(v, p, x.sci);
      if (sc >= VINCE) return VINCE;
      val += sc;
    }
    if (x.catena && eta < 3) val += eta === 1 ? 1.6 : 1.1;
    if (x.da && K.catene(v, p)[x.da]) val += 0.5 + (K.ha(v, p, 'urbanistica') ? 4 * cw(v) : 0);
    return val;
  }
  function valoreMeraviglia(v, p, m) {
    var M = K.MER[m], val = (M.pv || 0) + (M.monete || 0) * cw(v), q = 1 - p;
    if (M.toglie) val += Math.min(M.toglie, v.monete[q]) * cw(v);
    if (M.scudi) { var s = valoreScudi(v, p, M.scudi); if (s >= VINCE) return VINCE; val += s; }
    if (M.ripeti || K.ha(v, p, 'teologia')) val += 2.8;
    if (M.distruggi && K.conta(v, q, M.distruggi)) val += 2.5;
    if (M.biblioteca) val += 4;
    if (M.mausoleo && v.scarti.length) val += Math.max.apply(null, v.scarti.map(function (id) { return Math.min(8, valoreCarta(v, p, K.carta(id))); })) * 0.8;
    if (M.scelta) val += SCELTA[v.eta] + 0.5;
    return val;
  }
  // Il valore per l'avversario di una carta che potrebbe prendere (se non può pagarla, la scarterebbe).
  function perAvversario(v, q, x) {
    var k = K.costo(v, q, x, false);
    if (!k.puo) return K.valoreScarto(v, q) * cw(v);
    var val = valoreCarta(v, q, x);
    return val >= VINCE ? VINCE : val - k.monete * cw(v);
  }
  // Le carte che la presa dello spazio i rende libere per l'avversario.
  function aperte(v, i) {
    var prima = {};
    K.liberi(v).forEach(function (j) { prima[j] = 1; });
    var c = v.struttura[i].c;
    v.struttura[i].c = null;
    var dopo = K.liberi(v).filter(function (j) { return !prima[j]; });
    v.struttura[i].c = c;
    return dopo;
  }
  function apertura(v, p, i) {
    var q = 1 - p, peggio = 0;
    aperte(v, i).forEach(function (j) {
      var sl = v.struttura[j], val;
      if (!sl.su || !sl.c) val = sl.gilda ? 4 : 3;   // coperta: non si sa cosa uscirà
      else val = perAvversario(v, q, K.carta(sl.c));
      if (val > peggio) peggio = val;
    });
    return peggio;
  }

  // Il difficile guarda la mossa migliore che resta all'avversario dopo la nostra: le carte libere che restano
  // (senza quella presa) più quelle che si aprono.
  function migliorePerLui(v, p, i) {
    var q = 1 - p, best = K.valoreScarto(v, q) * cw(v), nuove = {};
    aperte(v, i).forEach(function (j) { nuove[j] = 1; });
    K.liberi(v).concat(Object.keys(nuove).map(Number)).forEach(function (j) {
      if (j === i) return;
      var sl = v.struttura[j], val;
      if (!sl.su || !sl.c) val = sl.gilda ? 4 : 3;
      else {
        var x = K.carta(sl.c);
        val = perAvversario(v, q, x);
        if (val < VINCE) K.meraviglieLibere(v, q).forEach(function (m) {
          var km = K.costo(v, q, K.MER[m], true);
          if (km.puo) val = Math.max(val, valoreMeraviglia(v, q, m) - km.monete * cw(v));
        });
      }
      if (val > best) best = val;
    });
    return best;
  }

  function scegliProgresso(v, p, lista, livello, rnd) {
    var best = null;
    lista.forEach(function (g) {
      var val = VAL_PROG[g] || 3;
      if (g === 'legge' && Object.keys(K.simboli(v, p)).length + (K.simboli(v, p).bilancia ? 0 : 1) >= 6) val = VINCE;
      if (g === 'matematica') val = 3 * (v.progMiei[p].length + 1) + (v.eta < 3 ? 1.5 : 0);
      if (g === 'strategia') val += Math.abs(v.conflitto) >= 3 ? 2 : 0;
      if (g === 'economia') val += v.eta < 3 ? 1 : 0;
      if (g === 'urbanistica' || g === 'agricoltura') val += 0;
      if (livello === 'facile') val += rnd() * 6;
      else val += rnd() * 0.5;
      if (!best || val > best.v) best = { g: g, v: val };
    });
    return best.g;
  }

  function mossa(s, p, livello, rnd) {
    rnd = rnd || Math.random;
    if (!s || s.status !== 'playing' || K.nextActor(s) !== p) return null;
    var v = K.vista(s, p), q = 1 - p, cwv;
    if (s.fase === 'meraviglie') {
      var bestM = null;
      v.draft.offerte.forEach(function (m) {
        var val = VAL_MER[m] + rnd() * (livello === 'facile' ? 5 : 1);
        if (!bestM || val > bestM.v) bestM = { m: m, v: val };
      });
      return { type: 'scegli', m: bestM.m };
    }
    if (v.attesa.length) {
      var a = v.attesa[0];
      if (a.tipo === 'progresso') return { type: 'progresso', g: scegliProgresso(v, p, v.progressi, livello, rnd) };
      if (a.tipo === 'biblioteca') return { type: 'progresso', g: scegliProgresso(v, p, v.pescati, livello, rnd) };
      if (a.tipo === 'distruggi') {
        var vitt = v.citta[q].filter(function (id) { return K.carta(id).col === a.col; });
        vitt.sort(function (x, y) { return valoreCarta(v, q, K.carta(y)) - valoreCarta(v, q, K.carta(x)); });
        return { type: 'distruggi', c: vitt[0] };
      }
      if (a.tipo === 'mausoleo') {
        var sc = v.scarti.slice().sort(function (x, y) { return valoreCarta(v, p, K.carta(y)) - valoreCarta(v, p, K.carta(x)); });
        return { type: 'mausoleo', c: sc[0] };
      }
      if (a.tipo === 'inizio') return { type: 'inizia', chi: p };
    }
    cwv = cw(v);
    var az = K.azioni(v);
    if (!az.length) return null;
    if (livello === 'facile' && rnd() < 0.25) return pulisci(az[Math.floor(rnd() * az.length)]);
    var lambda = livello === 'facile' ? 0 : livello === 'medio' ? 0.35 : 0.6;
    var togli = livello === 'facile' ? 0 : livello === 'medio' ? 0.3 : 0.45;
    var rumore = livello === 'facile' ? 4 : livello === 'medio' ? 1 : 0.3;
    var cache = {}, best = null, tutti = [];
    az.forEach(function (a) {
      var sl = v.struttura[a.slot], x = K.carta(sl.c), key = a.slot;
      if (cache[key] == null) {
        if (livello === 'difficile') {
          var mp = migliorePerLui(v, p, a.slot);
          cache[key] = { nega: 0, apre: 0, dopo: mp >= VINCE ? VINCE : mp };
        } else {
          // quello che la carta toglie all'avversario: una sua vittoria pesa tutta
          var perLui = perAvversario(v, q, x);
          cache[key] = { nega: perLui >= VINCE ? VINCE * 0.9 : Math.max(0, perLui) * togli, apre: lambda ? apertura(v, p, a.slot) : 0 };
        }
      }
      var c = cache[key], val;
      if (a.type === 'costruisci') {
        var k = K.costo(v, p, x, false), vc = valoreCarta(v, p, x);
        val = vc >= VINCE ? VINCE * 2 : vc - k.monete * cwv;
      } else if (a.type === 'scarta') val = K.valoreScarto(v, p) * cwv - 1.2;
      else {
        var km = K.costo(v, p, K.MER[a.m], true), vm = valoreMeraviglia(v, p, a.m);
        val = vm >= VINCE ? VINCE * 2 : vm - km.monete * cwv;
      }
      val += c.nega;
      val -= c.apre >= VINCE ? VINCE * 0.8 : c.apre * lambda;
      if (c.dopo != null) val -= c.dopo >= VINCE ? VINCE * 0.8 : c.dopo * 0.75;
      // con «gioca ancora» la risposta dell'avversario arriva dopo un'altra nostra mossa
      if (c.dopo != null && a.type === 'meraviglia' && (K.MER[a.m].ripeti || K.ha(v, p, 'teologia'))) val += Math.min(c.dopo, 6) * 0.5;
      val += rnd() * rumore;
      tutti.push({ a: pulisci(a), v: val });
      if (!best || val > best.v) best = { a: a, v: val };
    });
    if (livello === 'difficile' && best.v < VINCE && !s.cerca) {
      tutti.sort(function (x, y) { return y.v - x.v; });
      return difficile(s, p, rnd, tutti.slice(0, PROVE.candidati), PROVE.giri);
    }
    return pulisci(best.a);
  }
  /* ---------- il difficile: prova le mosse migliori e la risposta dell'avversario ---------- */
  // Le carte coperte (che il bot non conosce) prendono a caso l'identità di una carta non ancora vista della stessa era.
  function determinizza(v, rnd) {
    var x = K.clone(v), visti = {};
    x.citta[0].concat(x.citta[1], x.scarti).forEach(function (id) { visti[id] = 1; });
    x.struttura.forEach(function (sl) { if (sl.c) visti[sl.c] = 1; });
    function pesca(lista) { var i = Math.floor(rnd() * lista.length); return lista.splice(i, 1)[0]; }
    var norm = K.CARTE.filter(function (c) { return c.eta === x.eta && c.col !== 'viola' && !visti[c.id]; }).map(function (c) { return c.id; });
    var gil = K.CARTE.filter(function (c) { return c.col === 'viola' && !visti[c.id]; }).map(function (c) { return c.id; });
    x.struttura.forEach(function (sl) { if (sl.c === 0) sl.c = sl.gilda && gil.length ? pesca(gil) : pesca(norm); delete sl.gilda; });
    x.progFuori = K.PROGRESSI.map(function (g) { return g.id; }).filter(function (g) {
      return x.progressi.indexOf(g) < 0 && x.progMiei[0].indexOf(g) < 0 && x.progMiei[1].indexOf(g) < 0;
    });
    return x;
  }
  // Quanto vale una posizione per p: punti di adesso più quello che la città promette (risorse, scienza, catene, meraviglie).
  function potenziale(x, p) {
    var pt = K.punti(x, p), eta = x.eta || 1, prod = K.produzione(x, p), v = pt.totale;
    RIS.forEach(function (r) { v += Math.min(prod[r], 2) * PROD[eta] * 0.9; });
    v += K.scelte(x, p).length * SCELTA[eta] * 0.6;
    var d = Object.keys(K.simboli(x, p)).length;
    v += d * 1.3 + (d >= 4 ? (d - 3) * 2.5 : 0);
    if (eta < 3) v += Object.keys(K.catene(x, p)).length * 0.7;
    v += K.meraviglieLibere(x, p).length * 1.2;
    var dir = p === 0 ? 1 : -1, c = x.conflitto * dir;
    v += c * 0.7 + (c >= 6 ? 4 : 0);
    v += x.monete[p] * 0.12;
    return v;
  }
  function valutaPosizione(x, p) {
    if (x.status === 'gameOver') return x.result.winners.length === 2 ? 0 : x.result.winners[0] === p ? VINCE : -VINCE;
    return potenziale(x, p) - potenziale(x, 1 - p);
  }
  // Gioca per tutti e due (col medio) finché non è passato il turno dell'avversario.
  function avantiFinoA(x, p, rnd) {
    var giri = 0, visto = false;
    while (x.status === 'playing' && giri++ < 12) {
      var a = K.nextActor(x);
      if (a === p && visto) break;
      if (a !== p) visto = true;
      var m = mossa(x, a, 'medio', rnd);
      if (!m) break;
      var r = K.act(x, a, m);
      if (!r.ok) break;
      x = r.state;
    }
    return x;
  }
  // Il difficile prova le mosse più promettenti giocando fino in fondo, più volte, con le carte coperte indovinate
  // ogni volta in modo diverso (entrambi i giocatori giocano come il medio): sceglie quella che vince più spesso.
  function finoInFondo(x, rnd) {
    var giri = 0;
    while (x.status === 'playing' && giri++ < 400) {
      var a = K.nextActor(x), m = mossa(x, a, 'medio', rnd);
      if (!m) break;
      K.applica(x, m);   // stato già determinizzato: si gioca senza copie
    }
    return x;
  }
  function difficile(s, p, rnd, candidati, prove) {
    var v = K.vista(s, p), best = null;
    candidati.forEach(function (c) {
      var tot = 0;
      for (var k = 0; k < prove; k++) {
        var x = determinizza(v, rnd);
        x.log = null;
        K.applica(x, c.a);
        x = finoInFondo(x, rnd);
        if (x.status !== 'gameOver') continue;
        var w = x.result.winners, d = x.result.punti[p].totale - x.result.punti[1 - p].totale;
        tot += (w.length === 2 ? 0.5 : w[0] === p ? 1 : 0) + Math.max(-0.2, Math.min(0.2, d / 100));
      }
      var val = tot / prove + c.v * 0.004;
      if (!best || val > best.v) best = { a: c.a, v: val };
    });
    return best ? best.a : candidati[0].a;
  }

  function pulisci(a) { var o = { type: a.type }; ['slot', 'm', 'g', 'c', 'chi'].forEach(function (k) { if (a[k] != null) o[k] = a[k]; }); return o; }

  var api = { mossa: mossa, valoreCarta: valoreCarta, valoreMeraviglia: valoreMeraviglia, PROVE: PROVE };
  if (node) module.exports = api;
  else root.DueImperiBot = api;
})(typeof window !== 'undefined' ? window : this);
