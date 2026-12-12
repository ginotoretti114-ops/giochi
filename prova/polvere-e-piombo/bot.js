/* Polvere e Piombo: i giocatori del computer.
   PolvereBot.mossa(stato, posto, livello) restituisce una mossa per il motore.
   Il bot usa solo quello che saprebbe un giocatore al tavolo: il suo ruolo, la sua mano, lo Sceriffo,
   le carte in gioco, i punti vita, i ruoli dei morti e la «reputazione» pubblica (chi ha attaccato chi).
   - facile: gioca carte a caso e spesso passa;
   - medio: spara a chi sembra nemico, si equipaggia, si cura e risponde sempre;
   - difficile: in più finisce chi è ferito, toglie armi e Botti ai nemici, non colpisce lo Sceriffo
     amico con Raffica e Bisonti, tiene una Schivata! e una Borraccia per le emergenze.
   Con Città di frontiera: mette in gioco le carte verdi e le usa dal turno dopo (prima quelle che fanno pescare o
   curano, poi i colpi che non contano come Sparo!), schiva prima con le verdi in gioco, scarta la carta che vale
   meno per le carte che lo chiedono e usa le abilità di Zio Baratto, Doc Polvere e Pepe Baule. */
(function (root) {
  'use strict';
  var K = (typeof module !== 'undefined' && module.exports) ? require('./motore.js') : root.Polvere;
  var LEVELS = ['facile', 'medio', 'difficile'];

  function others(s, me) { return K.aliveList(s).filter(function (q) { return q !== me; }); }
  function deadRole(s, r) { var k = 0; s.alive.forEach(function (a, p) { if (!a && s.role[p] === r) k++; }); return k; }
  // Quanto è nemico q per me (> 0 nemico, < 0 amico), con quello che si vede al tavolo.
  var TUNE = { S0: 0.3, V0: 0.25, F0: 0.4 }, CUR = 'medio'; // CUR: il livello del bot che sta decidendo
  function hostility(s, me, q) {
    if (q === me || !s.alive[q]) return 0;
    var r = s.role[me], rep = s.rep[q] || 0, sh = s.sheriff, T = CUR === 'difficile' ? TUNE : { S0: 0.3, V0: 0.25, F0: 0.4 };
    if (r === 'S') return rep < 0 ? -rep : rep > 0 ? -rep * 0.5 : T.S0;
    if (r === 'V') return q === sh ? -10 : rep < 0 ? -rep : rep > 0 ? -rep * 0.5 : T.V0;
    if (r === 'F') return q === sh ? 10 : rep > 0 ? rep : rep < 0 ? rep * 0.7 : T.F0;
    var outlaws = (K.ROLES_BY_N[s.seats.length] || []).filter(function (x) { return x === 'F'; }).length - deadRole(s, 'F');
    if (q === sh) return K.aliveCount(s) === 2 ? 10 : outlaws > 0 ? -3 : 0.6; // il Rinnegato tiene in vita lo Sceriffo fino alla fine
    return rep < 0 ? 1 - rep : 1;
  }
  function enemies(s, me) {
    return others(s, me).filter(function (q) { return hostility(s, me, q) > 0.2; }).sort(function (a, b) { return hostility(s, me, b) - hostility(s, me, a); });
  }
  function sheriffAlly(s, me) { var r = s.role[me]; return r === 'V' || (r === 'R' && K.aliveCount(s) > 2); }

  // Quanto vale tenere una carta in mano.
  var BASE = { schivata: 6, borraccia: 6, sparo: 5, botte: 5, revolver: 3, fucile: 3.5, carabina: 4, lungo: 4.5, rapida: 3, cavallo: 4, cannocchiale: 3.5,
    galera: 4, lazo: 4, borseggio: 4, sfida: 3, raffica: 4.5, bisonti: 4, mercato: 3, corriere: 5, bottino: 6, giro: 3, candelotto: 1,
    cazzotto: 4, capriola: 6.5, colpolungo: 4, baruffa: 3, grappa: 4, acquavite: 4.5, pianola: 4, lente: 3, nascondiglio: 4,
    breviario: 5.5, cappellaccio: 5, piastra: 5, paglietta: 5, coltello: 4, tascabile: 4.5, doppietta: 4.5, tamburo: 4,
    cannoncino: 4.5, fiasca: 4, ballerina: 4, carovana: 4, staffetta: 5 };
  function keepValue(s, me, c) {
    if ((s.table[me] || []).indexOf(c) >= 0) return 0.2;   // una verde già in gioco si usa volentieri
    var k = K.kindOf(c), v = BASE[k] || 2, T = K.TYPES[k];
    if (k === 'borraccia') v += s.hp[me] <= 2 ? 3 : 0;
    if (T.weapon) v = T.weapon > K.reach(s, me) ? v : 0.5;
    else if ((T.blue || T.green) && k !== 'galera' && k !== 'candelotto' && K.inGioco(s, me, k)) v = 0.5;
    if (K.asDodge(s, me, c) && K.charOf(s, me) === 'rovescio') v = Math.max(v, 5.5);
    return v;
  }
  function cheapest(s, me, cards, k) {
    return cards.slice().sort(function (a, b) { return keepValue(s, me, a) - keepValue(s, me, b); }).slice(0, k);
  }

  /* ---------- risposte ---------- */
  function answer(s, me, lv, rnd) {
    var P = s.prompt, h = s.hand[me];
    switch (P.kind) {
      case 'dodge': {
        var dc = K.dodgeCards(s, me);
        if (lv === 'facile' && rnd() < 0.2) return { type: 'answer', pass: true };
        return { type: 'answer', cards: cheapest(s, me, dc, P.need) };
      }
      case 'bisonti': case 'duel': {
        var bc = K.bangCards(s, me);
        if (lv === 'facile' && rnd() < 0.25) return { type: 'answer', pass: true };
        // nella Sfida contro un amico conviene perdere subito un punto e tenersi le carte? No: si risponde sempre, tranne all'amico ferito
        if (P.kind === 'duel' && lv === 'difficile') {
          var foe = me === P.a ? P.b : P.a;
          if (hostility(s, me, foe) < 0 && s.hp[me] >= 3) return { type: 'answer', pass: true };
        }
        return { type: 'answer', cards: cheapest(s, me, bc, 1) };
      }
      case 'dying': {
        var beers = K.aliveCount(s) > 2 ? h.filter(function (c) { return K.kindOf(c) === 'borraccia'; }) : [];
        var b = beers.slice(0, P.need), need = P.need - b.length;
        if (!need) return { type: 'answer', beer: b };
        var rest = cheapest(s, me, h.filter(function (c) { return b.indexOf(c) < 0; }), need * 2);
        if (K.charOf(s, me) === 'erbetta' && rest.length === need * 2) return { type: 'answer', beer: b, sid: rest };
        return { type: 'answer', pass: true };
      }
      case 'store': {
        var best = P.opts[0];
        P.opts.forEach(function (c) { if (keepValue(s, me, c) > keepValue(s, me, best)) best = c; });
        return { type: 'answer', pick: lv === 'facile' ? P.opts[Math.floor(rnd() * P.opts.length)] : best };
      }
      case 'discard': return { type: 'answer', cards: lv === 'facile' ? h.slice(0, P.n) : cheapest(s, me, h, P.n) };
      case 'lesta': {
        var foes = P.opts.filter(function (q) { return hostility(s, me, q) > 0; }).sort(function (a, b) { return s.hand[b].length - s.hand[a].length; });
        return { type: 'answer', target: foes.length && lv !== 'facile' ? foes[0] : -1 };
      }
      case 'raccatta': return { type: 'answer', yes: keepValue(s, me, P.c) >= 4.5 };
      case 'veggente': return { type: 'answer', pick: cheapest(s, me, P.opts, 1)[0] };
      case 'uncino': {
        // prende la carta migliore davanti a un nemico, altrimenti pesca
        var top = null, best2 = 0;
        P.opts.forEach(function (c) {
          var q = K.aliveList(s).filter(function (x) { return s.table[x].indexOf(c) >= 0; })[0], k = K.kindOf(c);
          if (k === 'galera' || k === 'candelotto') return;
          var v = keepValue(s, me, c) + (hostility(s, me, q) > 0 ? 1.5 : -2);
          if (v > best2) { best2 = v; top = c; }
        });
        return { type: 'answer', pick: lv !== 'facile' && best2 >= 5 ? top : null };
      }
      case 'camaleonte': {
        var pick = P.opts[0];
        P.opts.forEach(function (c) { if ((K.FORZA[c] || 0) > (K.FORZA[pick] || 0)) pick = c; });
        return { type: 'answer', pick: lv === 'facile' ? P.opts[Math.floor(rnd() * P.opts.length)] : pick };
      }
    }
    var ms = K.legalMoves(s, me);
    return ms[0] || null;
  }

  /* ---------- il turno ---------- */
  function playMove(s, me, c, extra) { var m = { type: 'play', c: c }; if (extra) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; }); return K.playError(s, me, m) ? null : m; }
  function firstOf(s, me, kinds) { var h = s.hand[me]; for (var i = 0; i < h.length; i++) if (kinds.indexOf(K.kindOf(h[i])) >= 0) return h[i]; return null; }
  function bestTableCard(s, q) {
    var order = ['botte', 'piastra', 'breviario', 'cappellaccio', 'paglietta', 'lungo', 'carabina', 'fucile', 'revolver', 'rapida', 'cannoncino', 'doppietta',
      'nascondiglio', 'cavallo', 'cannocchiale', 'lente', 'tascabile', 'tamburo', 'coltello', 'staffetta', 'carovana', 'ballerina', 'fiasca'], t = s.table[q] || [];
    for (var i = 0; i < order.length; i++) for (var j = 0; j < t.length; j++) if (K.kindOf(t[j]) === order[i]) return t[j];
    return null;
  }
  function areaHit(s, me, lv) {
    // Raffica e Bisonti colpiscono tutti: conviene se i nemici sono più degli amici (e lo Sceriffo amico non è in pericolo).
    var net = 0;
    others(s, me).forEach(function (q) { var h = hostility(s, me, q); net += h > 0 ? Math.min(h, 3) : Math.max(h, -3); });
    if (lv !== 'facile' && sheriffAlly(s, me) && s.hp[s.sheriff] <= (lv === 'difficile' ? 2 : 1)) return false;
    return net > 0;
  }
  // Città di frontiera: carte verdi in gioco, carte con un'altra da scartare, abilità
  function usaMove(s, me, c, extra) { var m = { type: 'usa', c: c }; if (extra) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; }); return K.usaError(s, me, m) ? null : m; }
  function spare(s, me, c) { var o = s.hand[me].filter(function (x) { return x !== c; }); return o.length ? cheapest(s, me, o, 1)[0] : null; }
  function frontiera(s, me, lv, foes, rnd) {
    var h = s.hand[me], t = s.table[me], i, m, c, k;
    var verdi = t.filter(function (x) { return K.TYPES[K.kindOf(x)].green && K.verdeOk(s, me, x); });
    var of = function (kinds) { for (var j = 0; j < verdi.length; j++) if (kinds.indexOf(K.kindOf(verdi[j])) >= 0) return verdi[j]; return null; };
    // 1. verdi che fanno pescare o curano
    if ((c = of(['staffetta'])) && (m = usaMove(s, me, c))) return m;
    if ((c = of(['fiasca'])) && s.hp[me] < s.max[me] && (m = usaMove(s, me, c))) return m;
    // 2. mettere in gioco verdi, Lente e Nascondiglio (servono dopo)
    for (i = 0; i < h.length; i++) {
      k = K.kindOf(h[i]);
      if ((K.TYPES[k].green || k === 'lente' || k === 'nascondiglio') && (m = playMove(s, me, h[i]))) return m;
    }
    // 3. abilità che fanno pescare
    var ch = K.charOf(s, me);
    if (ch === 'baule') for (i = 0; i < h.length; i++) {
      if (K.TYPES[K.kindOf(h[i])].blue && keepValue(s, me, h[i]) <= 3 && !K.validate(s, me, { type: 'baule', c: h[i] })) return { type: 'baule', c: h[i] };
    }
    if (ch === 'baratto' && s.hp[me] >= (lv === 'difficile' ? 3 : 2) && h.length <= 2 && !K.validate(s, me, { type: 'baratto' })) return { type: 'baratto' };
    // 4. curarsi con Acquavite e Grappa (anche lo Sceriffo amico)
    if ((c = firstOf(s, me, ['acquavite'])) && s.max[me] - s.hp[me] >= 2 && (m = playMove(s, me, c, { extra: spare(s, me, c) }))) return m;
    if ((c = firstOf(s, me, ['grappa'])) && s.hp[me] < s.max[me] && (m = playMove(s, me, c, { target: me, extra: spare(s, me, c) }))) return m;
    if (c && lv === 'difficile' && sheriffAlly(s, me) && s.hp[s.sheriff] <= 2 && (m = playMove(s, me, c, { target: s.sheriff, extra: spare(s, me, c) }))) return m;
    // 5. togliere carte ai nemici con Carovana, Ballerina e Pianola
    var stealers = [of(['carovana']), of(['ballerina'])], pian = firstOf(s, me, ['pianola']);
    for (i = 0; i < foes.length; i++) {
      var q = foes[i], tc = bestTableCard(s, q), pick = tc && (lv === 'difficile' || rnd() < 0.4) ? tc : 'hand';
      for (var j = 0; j < stealers.length; j++) if (stealers[j] && ((m = usaMove(s, me, stealers[j], { target: q, pick: pick })) || (m = usaMove(s, me, stealers[j], { target: q, pick: 'hand' })))) return m;
      if (pian && ((m = playMove(s, me, pian, { target: q, pick: pick, extra: spare(s, me, pian) })) || (m = playMove(s, me, pian, { target: q, pick: 'hand', extra: spare(s, me, pian) })))) return m;
    }
    // 6. colpi che non contano come Sparo!: verdi, Cazzotto, Doc Polvere, Colpo lungo
    var shooters = verdi.filter(function (x) { return ['coltello', 'tascabile', 'tamburo', 'doppietta'].indexOf(K.kindOf(x)) >= 0; });
    for (i = 0; i < foes.length; i++) {
      for (j = 0; j < shooters.length; j++) if ((m = usaMove(s, me, shooters[j], { target: foes[i] }))) return m;
      if ((c = firstOf(s, me, ['cazzotto'])) && (m = playMove(s, me, c, { target: foes[i] }))) return m;
    }
    if (ch === 'docpolvere' && h.length >= 3 && foes.length) {
      var two = cheapest(s, me, h, 2);
      for (i = 0; i < foes.length; i++) if (!K.validate(s, me, { type: 'doc', cards: two, target: foes[i] })) return { type: 'doc', cards: two, target: foes[i] };
    }
    var cl = firstOf(s, me, ['colpolungo']);
    if (cl && foes.length && h.length >= 3 && (m = playMove(s, me, cl, { target: foes[0], extra: spare(s, me, cl) }))) return m;
    // 7. colpi a tutti: Cannoncino; Baruffa se i nemici sono di più
    if ((c = of(['cannoncino'])) && areaHit(s, me, lv) && (m = usaMove(s, me, c))) return m;
    var bar = firstOf(s, me, ['baruffa']);
    if (bar && areaHit(s, me, lv) && h.length >= 3) {
      var picks = {};
      K.bersagliBaruffa(s, me).forEach(function (q) { var tc = hostility(s, me, q) > 0 ? bestTableCard(s, q) : null; picks[q] = tc || (s.hand[q].length ? 'hand' : s.table[q][s.table[q].length - 1]); });
      if ((m = playMove(s, me, bar, { picks: picks, extra: spare(s, me, bar) }))) return m;
    }
    return null;
  }
  function turnMove(s, me, lv, rnd) {
    var h = s.hand[me], i, c, m;
    if (lv === 'facile') {
      var ms = K.legalMoves(s, me).filter(function (x) { return x.type !== 'end' && !(x.target === s.sheriff && s.role[me] === 'V'); });
      if (!ms.length || rnd() < 0.3) return { type: 'end' };
      return ms[Math.floor(rnd() * ms.length)];
    }
    var foes = enemies(s, me);
    if (lv === 'medio') {
      if (foes.length > 1 && rnd() < 0.5) { var j = Math.floor(rnd() * foes.length); foes = [foes[j]].concat(foes.slice(0, j), foes.slice(j + 1)); }
      if (rnd() < 0.12) return { type: 'end' };
    }
    // 1. carte che fanno pescare
    if ((c = firstOf(s, me, ['bottino', 'corriere']))) return playMove(s, me, c);
    // 2. armi migliori e carte blu
    var bestW = null;
    h.forEach(function (x) { var T = K.TYPES[K.kindOf(x)]; if (T.weapon && T.weapon > K.reach(s, me) && (!bestW || T.weapon > K.TYPES[K.kindOf(bestW)].weapon)) bestW = x; });
    if (bestW && (m = playMove(s, me, bestW))) return m;
    var rap = firstOf(s, me, ['rapida']);
    if (rap && K.reach(s, me) <= 1 && !K.weaponOf(s, me) && K.bangCards(s, me).length >= 2 && (m = playMove(s, me, rap))) return m;
    if (rap && lv === 'difficile' && K.bangCards(s, me).length >= 2 && s.bangs === 0 &&
      foes.some(function (q) { return K.dist(s, me, q) <= 1 && s.hp[q] <= K.bangCards(s, me).length; }) && (m = playMove(s, me, rap))) return m;
    for (i = 0; i < h.length; i++) {
      var k = K.kindOf(h[i]);
      if ((k === 'botte' || k === 'cavallo' || k === 'cannocchiale') && (m = playMove(s, me, h[i]))) return m;
      if (k === 'candelotto' && (lv === 'medio' || s.hp[me] >= 3) && (m = playMove(s, me, h[i]))) return m;
    }
    // Città di frontiera
    if (K.espansione(s, 'frontiera') && (m = frontiera(s, me, lv, foes, rnd))) return m;
    // 3. cure
    var excess = h.length - s.hp[me];
    if (s.hp[me] < s.max[me]) {
      var beer = firstOf(s, me, ['borraccia']);
      var keepBeer = lv === 'difficile' && s.hp[me] >= 2 && excess <= 0 && s.max[me] - s.hp[me] < 2;
      if (beer && !keepBeer && (m = playMove(s, me, beer))) return m;
      if (K.charOf(s, me) === 'erbetta' && excess >= 2) return { type: 'heal', cards: cheapest(s, me, h, 2) };
    }
    var giro = firstOf(s, me, ['giro']);
    if (giro && s.hp[me] < s.max[me]) return playMove(s, me, giro);
    if (giro && lv === 'difficile' && sheriffAlly(s, me) && s.hp[s.sheriff] < s.max[s.sheriff]) return playMove(s, me, giro);
    // 4. Galera al nemico più pericoloso (non lo Sceriffo)
    var jail = firstOf(s, me, ['galera']);
    if (jail) for (i = 0; i < foes.length; i++) if ((m = playMove(s, me, jail, { target: foes[i] }))) return m;
    // 5. togliere carte ai nemici
    var lazo = firstOf(s, me, ['lazo']), pan = firstOf(s, me, ['borseggio']);
    for (i = 0; i < foes.length; i++) {
      var q = foes[i], tc = bestTableCard(s, q), pick = tc && (lv === 'difficile' || rnd() < 0.4) ? tc : 'hand';
      if (pan && (m = playMove(s, me, pan, { target: q, pick: pick }))) return m;
      if (pan && pick !== 'hand' && (m = playMove(s, me, pan, { target: q, pick: 'hand' }))) return m;
      if (lazo && (m = playMove(s, me, lazo, { target: q, pick: pick }))) return m;
      if (lazo && pick !== 'hand' && (m = playMove(s, me, lazo, { target: q, pick: 'hand' }))) return m;
    }
    // 6. Sparo! al nemico a portata (il difficile preferisce chi è più ferito)
    var bangs = K.bangCards(s, me);
    if (bangs.length) {
      var shot = cheapest(s, me, bangs, 1)[0];
      if (lv === 'difficile' && K.charOf(s, me) === 'rovescio') shot = bangs.filter(function (x) { return K.kindOf(x) === 'sparo'; })[0] || shot;
      var reachable = foes.filter(function (q) { return !K.playError(s, me, { type: 'play', c: shot, target: q }); });
      if (lv === 'difficile') reachable.sort(function (a, b) { return (hostility(s, me, b) + (s.hp[b] <= 1 ? 3 : 0) - (K.tableCard(s, b, 'botte') ? 1 : 0)) - (hostility(s, me, a) + (s.hp[a] <= 1 ? 3 : 0) - (K.tableCard(s, a, 'botte') ? 1 : 0)); });
      var keepOne = lv === 'difficile' && K.dodgeCards(s, me).length === 1 && K.charOf(s, me) === 'rovescio' && bangs.length === 1;
      if (reachable.length && !keepOne) return { type: 'play', c: shot, target: reachable[0] };
    }
    // 7. Sfida a un nemico quando si hanno più Sparo!
    var duel = firstOf(s, me, ['sfida']);
    if (duel && foes.length) {
      var dq = foes.slice().sort(function (a, b) { return s.hand[a].length - s.hand[b].length; })[0];
      if ((K.bangCards(s, me).length >= 2 || s.hand[dq].length <= 1) && (m = playMove(s, me, duel, { target: dq }))) return m;
    }
    // 8. colpi a tutti
    var area = firstOf(s, me, ['raffica', 'bisonti']);
    if (area && areaHit(s, me, lv)) return playMove(s, me, area);
    if (area && lv === 'difficile' && foes.some(function (q) { return s.hp[q] === 1 && s.hand[q].length <= 1; }) &&
      !(sheriffAlly(s, me) && s.hp[s.sheriff] <= 1)) return playMove(s, me, area);
    // 9. Mercato
    if ((c = firstOf(s, me, ['mercato']))) return playMove(s, me, c);
    return { type: 'end' };
  }

  function mossa(s, me, level, rnd) {
    rnd = rnd || Math.random;
    if (LEVELS.indexOf(level) < 0) level = 'medio';
    if (!s || s.status !== 'playing') return null;
    if (s.phase === 'scelta') {   // di solito i bot scelgono già al via; qui per sicurezza
      if (!K.inScelta(s, me)) return null;
      var o = s.offerta[me];
      return { type: 'personaggio', c: (K.FORZA[o[1]] || 0) > (K.FORZA[o[0]] || 0) ? o[1] : o[0] };
    }
    if (K.nextActor(s) !== me) return null;
    CUR = level;
    var m = s.prompt ? answer(s, me, level, rnd) : turnMove(s, me, level, rnd);
    if (!m || K.validate(s, me, m)) {
      var ms = K.legalMoves(s, me);
      m = ms.filter(function (x) { return x.type === 'end' || x.pass; })[0] || ms[0] || null;
    }
    return m;
  }

  var api = { mossa: mossa, LEVELS: LEVELS, hostility: hostility, keepValue: keepValue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PolvereBot = api;
})(typeof window !== 'undefined' ? window : this);
