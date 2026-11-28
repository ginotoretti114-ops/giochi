/* Visioni: i bot. Non vedono le mani degli altri, il mazzo né di chi sono le carte sul tavolo
   (lavorano su K.vista): usano solo la loro mano, la frase e le carte scoperte.
   Ogni carta ha qualche parola nascosta (visioni/carte.js). Da Narratore il bot sceglie una carta e dice
   una delle sue parole; da giocatore dà e vota la carta che somiglia di più alla frase.
   - facile: dice la cosa che si vede (la trovano tutti) e sceglie spesso a caso;
   - medio: dice una parola qualsiasi della carta e sceglie bene, con un po' di caso;
   - difficile: prova ogni sua carta con ogni sua parola immaginando tante volte le mani degli altri (con le
     carte che non conosce) e dice l'indizio che più spesso fa trovare la carta a qualcuno ma non a tutti;
     poi sceglie la carta più somigliante.
   Con le frasi scritte dalle persone il bot capisce le parole (anche al plurale o al femminile) e qualche
   parola vicina (notte e buio, mare e acqua…); se il Narratore dice la frase solo a voce, va a caso. */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var K = node ? require('./motore.js') : root.Visioni;
  var C = node ? require('./carte.js') : root.VisioniCarte;

  /* ---------- parole ---------- */
  function pulisci(w) { return String(w || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z]/g, ''); }
  var STOP = {};
  ('il lo la i gli le un uno una di a da in con su per tra fra e ed o od ma che chi cui non no si sì piu come dove quando anche mi ti ci vi ne ' +
   'del dello della dei degli delle al allo alla ai agli alle dal dallo dalla dai dagli dalle nel nello nella nei negli nelle sul sullo sulla sui sugli sulle ' +
   'col coi e è sono era erano essere ha hanno ho hai avere mio mia miei mie tuo tua tuoi tue suo sua suoi sue nostro nostra vostro vostra loro ' +
   'questo questa questi queste quello quella quelli quelle cosa cose tutto tutta tutti tutte sempre mai molto molta poco poca ogni qualche ' +
   'se poi ora gia già ancora solo proprio quasi fino verso senza sopra sotto dentro fuori oltre dopo prima mentre perche perché cosi così').split(' ').forEach(function (w) { STOP[pulisci(w)] = 1; });
  // la radice: senza vocali finali e senza le desinenze dei verbi, così «stella» e «stelle», «volo» e «volare» si incontrano
  function radice(w) {
    w = pulisci(w);
    if (w.length >= 6) w = w.replace(/(are|ere|ire|ando|endo|ato|uto|ito|ata|uta|ita|ati|uti|iti|ate|ute|ite)$/, '');
    while (w.length > 3 && /[aeiou]$/.test(w)) w = w.slice(0, -1);
    return w;
  }
  function radici(frase) {
    var out = [];
    String(frase || '').split(/[^A-Za-zÀ-ÿ']+/).forEach(function (w) { w = w.replace(/^[a-z]+'/i, ''); var p = pulisci(w); if (p.length >= 3 && !STOP[p]) { var r = radice(p); if (out.indexOf(r) < 0) out.push(r); } });
    return out;
  }
  // parole vicine: chi dice «buio» pensa anche alla notte, chi dice «oceano» al mare
  var GRUPPI = [
    'notte buio oscurita sera tenebre scuro mezzanotte nero ombra',
    'sogno sognare fantasia immaginazione illusione incanto magia sognatore',
    'viaggio viaggiare partenza partire cammino camminare strada avventura esplorare andare lontano altrove orizzonte',
    'casa dimora rifugio riparo tana nido famiglia focolare',
    'luce luminoso brillare splendere fuoco lampada lanterna candela faro chiarore',
    'mare oceano acqua onda onde lago fiume spiaggia abisso profondita nuotare',
    'cielo nuvola nuvole aria volo volare alto altezza vento',
    'stella stelle cosmo universo spazio galassia pianeta costellazione astronomia',
    'solitudine solo sola isolamento abbandono assenza vuoto silenzio',
    'tempo orologio clessidra attesa aspettare ora momento eterno infinito ciclo',
    'amore cuore coppia abbraccio insieme amicizia amico legame affetto tenerezza',
    'paura terrore incubo mostro pericolo rischio minaccia ansia',
    'liberta libero fuga fuggire evasione',
    'tristezza triste malinconia lacrime piangere nostalgia ricordo pioggia',
    'gioia felicita festa allegria sorriso gioco ridere divertimento',
    'segreto mistero nascosto enigma chiave indizio scoprire',
    'potere re regina corona trono comando controllo dominio',
    'infanzia bambino bambina gioco giocattolo crescere piccolo',
    'natura albero bosco foresta prato fiore erba giardino primavera',
    'inverno neve freddo gelo ghiaccio',
    'estate sole caldo calore deserto sabbia',
    'coraggio eroe sfida forza equilibrio',
    'speranza desiderio futuro rinascita inizio',
    'musica canto canzone suono danza ballo nota ululato',
    'sapere libro libri studio leggere lettura saggezza scuola conoscenza storia',
    'fine morte addio tramonto',
    'nascita uovo inizio alba',
    'gatto micio felino',
    'uccello uccelli volatile piuma ali',
    'pesce pesci acquario lisca',
    'messaggio lettera lettere parole notizia posta',
    'prigione gabbia trappola chiuso catena',
    'citta tetti strada palazzi',
    'nebbia nuvola grigio confuso'
  ].map(function (g) { var o = {}; g.split(' ').forEach(function (w) { o[radice(w)] = 1; }); return o; });
  function vicine(a, b) { for (var i = 0; i < GRUPPI.length; i++) if (GRUPPI[i][a] && GRUPPI[i][b]) return true; return false; }

  // Quanto una carta somiglia a una frase: 1 per ogni parola uguale, 0.6 per una vicina; le prime parole
  // della carta (le cose che si vedono) pesano un po' di più.
  var CACHE = {};
  function paroleCarta(id) {
    if (!CACHE[id]) CACHE[id] = C.parole(id).map(function (w, i) { return { r: radice(w), peso: i < 3 ? 1 : 0.85 }; });
    return CACHE[id];
  }
  function somiglianza(id, rad) {
    var tot = 0, tags = paroleCarta(id);
    rad.forEach(function (w) {
      var best = 0;
      tags.forEach(function (t) {
        var v = t.r === w ? 1 : (t.r.length >= 5 && w.length >= 5 && (t.r.indexOf(w) === 0 || w.indexOf(t.r) === 0)) ? 0.75 : vicine(t.r, w) ? 0.6 : 0;
        if (v * t.peso > best) best = v * t.peso;
      });
      tot += best;
    });
    return tot;
  }
  // la somiglianza di tutte le carte con una frase, calcolata una volta sola (sim[id])
  var SIM = {}, nSim = 0;
  function simTutte(rad) {
    var key = rad.join(' '), a = SIM[key];
    if (!a) {
      if (++nSim > 500) { SIM = {}; nSim = 1; }
      a = SIM[key] = [0];
      for (var i = 1; i <= K.N_CARTE; i++) a.push(somiglianza(i, rad));
    }
    return a;
  }

  /* ---------- scelte ---------- */
  function pesca(a, rnd) { return a[Math.floor(rnd() * a.length)]; }
  function maiuscola(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
  // le carte in ordine di somiglianza (le pari si mescolano), con un po' di caso secondo il livello
  var RUMORE = { facile: 1.2, medio: 0.35, difficile: 0.08 };
  function classifica(carte, sim, livello, rnd) {
    var r = RUMORE[livello] || RUMORE.medio;
    return carte.map(function (c) { return { c: c, v: (sim[c] || 0) + rnd() * r }; }).sort(function (a, b) { return b.v - a.v; });
  }
  function perValore(a, b) { return b.v - a.v; }
  function racconta(v, p, livello, rnd) {
    var mano = v.hand[p];
    if (livello === 'facile') {
      var c = pesca(mano, rnd);
      return { type: 'racconta', carta: c, frase: maiuscola(C.parole(c)[0]) };
    }
    if (livello === 'medio') {
      var c2 = pesca(mano, rnd), ws = C.parole(c2), w = pesca(ws.slice(1), rnd);
      return { type: 'racconta', carta: c2, frase: maiuscola(w) };
    }
    // difficile: prova ogni carta con ogni sua parola immaginando le mani degli altri (con le carte che non
    // conosce: non le sue e non quelle già scartate) e sceglie l'indizio che fa più spesso trovare la carta
    // a qualcuno ma non a tutti
    var noti = {}; mano.forEach(function (c) { noti[c] = 1; }); (v.scarti || []).forEach(function (c) { noti[c] = 1; });
    var pool = []; for (var i = 1; i <= K.N_CARTE; i++) if (!noti[i]) pool.push(i);
    var k = v.seats.length, m = K.manoDi(k), q = K.giocateDi(k), altri = k - 1, serve = Math.min(altri * m, pool.length);
    var PROVE = 40, R = RUMORE.medio, best = null, tav = [], chi = [], h = [];
    mano.forEach(function (c3) {
      C.parole(c3).forEach(function (w3) {
        var sim = simTutte(radici(w3)), buoni = 0, x, j;
        for (var t = 0; t < PROVE; t++) {
          // le mani immaginate: le prime carte del mucchio mescolato quanto basta
          for (x = 0; x < serve; x++) { var y = x + Math.floor(rnd() * (pool.length - x)), tmp = pool[x]; pool[x] = pool[y]; pool[y] = tmp; }
          tav.length = 0; chi.length = 0; tav.push(c3); chi.push(-1);
          for (j = 0; j < altri; j++) {
            h.length = 0;
            for (x = j * m; x < (j + 1) * m && x < serve; x++) h.push({ c: pool[x], v: sim[pool[x]] + rnd() * R });
            h.sort(perValore);
            for (x = 0; x < q && x < h.length; x++) { tav.push(h[x].c); chi.push(j); }
          }
          var trovati = 0;
          for (j = 0; j < altri; j++) {
            var mx = -1, sc = 0;
            for (x = 0; x < tav.length; x++) if (chi[x] !== j) { var val = sim[tav[x]] + rnd() * R; if (val > mx) { mx = val; sc = tav[x]; } }
            if (sc === c3) trovati++;
          }
          if (trovati > 0 && trovati < altri) buoni++;
        }
        var voto = buoni / PROVE + rnd() * 0.02;
        if (!best || voto > best.val) best = { val: voto, c: c3, frase: maiuscola(w3) };
      });
    });
    return { type: 'racconta', carta: best.c, frase: best.frase };
  }
  function mossa(s, p, livello, rnd) {
    rnd = rnd || Math.random;
    if (!s || s.status !== 'playing' || K.attesi(s).indexOf(p) < 0) return null;
    var v = K.vista(s, p), sim = simTutte(radici(v.frase));   // detta solo a voce: frase vuota, si va a caso
    if (v.fase === 'racconto') return racconta(v, p, livello, rnd);
    if (v.fase === 'scelta') {
      var q = K.giocateDi(v.seats.length), ord = classifica(v.hand[p], sim, livello, rnd);
      return { type: 'gioca', carte: ord.slice(0, q).map(function (x) { return x.c; }) };
    }
    if (v.fase === 'voto') {
      var mie = v.giocate[p] || [], ok = v.tavolo.filter(function (c) { return mie.indexOf(c) < 0; });
      return { type: 'vota', carta: classifica(ok, sim, livello, rnd)[0].c };
    }
    return null;
  }

  var api = { mossa: mossa, radici: radici, radice: radice, somiglianza: somiglianza };
  if (node) module.exports = api;
  else root.VisioniBot = api;
})(typeof window !== 'undefined' ? window : this);
