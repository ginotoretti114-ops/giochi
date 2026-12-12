/* Polvere e Piombo: le regole pure, senza interfaccia (si usa nella pagina e nei test con node).
   Copia fedele di un gioco western di ruoli nascosti, con nomi e grafica originali.

   Da 4 a 7 giocatori. Lo Sceriffo (scoperto) e i Vice devono eliminare Fuorilegge e Rinnegato; i Fuorilegge
   vogliono lo Sceriffo; il Rinnegato vuole restare l'ultimo. A turno: si pescano 2 carte, si giocano carte
   (un solo Sparo! per turno), si scarta fino ad averne quante i punti vita. Le distanze contano: si spara
   solo a chi è a portata dell'arma. «Estrai!» vuol dire scoprire la prima carta del mazzo e guardarne il seme.

   Le carte (80): id come sparo.7 o botte.2; ogni copia ha valore e seme (C cuori, Q quadri, F fiori, P picche).
   Le decisioni passano da una pila di passi (stack) e da un prompt per volta: chi deve rispondere è nextActor.

   Opzione della partita (opz.scelta, la sceglie chi la crea): ognuno riceve 2 personaggi e ne tiene uno. Nella fase
   «scelta» scelgono tutti insieme (waitingFor dà chi manca; i bot scelgono subito, col FORZA); quando hanno scelto
   tutti si danno i punti vita e le carte e comincia lo Sceriffo. Senza l'opzione il personaggio arriva a caso.

   Espansione «Città di frontiera» (opz.exp.frontiera, nomi nostri, regole fedeli): 40 carte (FR) da mescolare alle 80,
   15 personaggi (CHARS_FR) e fino a 8 giocatori (con 2 Rinnegati: vince solo chi resta l'ultimo). Novità:
   - carte verdi: si mettono in gioco e si usano (mossa 'usa') da un turno successivo, scartandole; quelle che schivano
     (TYPES[k].schiva) si usano quando ti sparano; s.verdi[c] = il turno in cui sono arrivate in gioco;
   - carte che si giocano scartando anche un'altra carta (TYPES[k].extra, mossa con extra);
   - abilità attive: Zio Baratto ('baratto'), Doc Polvere ('doc'), Pepe Baule ('baule'); scelte all'inizio del turno:
     Pat Uncino (prompt 'uncino') e La Camaleonte (prompt 'camaleonte': s.copia[p] è l'abilità presa in prestito);
   - Rosa del Deserto: nel suo turno le carte in gioco degli altri non contano (tableCard le salta; inGioco no). */
(function (root) {
  'use strict';

  var MIN_PLAYERS = 4, MAX_PLAYERS = 7, MAX_ESPANSIONE = 8, LOG_MAX = 220;

  var TYPES = {
    sparo: { name: 'Sparo!', text: 'Spara a un giocatore a portata della tua arma: perde 1 punto vita se non schiva. Uno solo per turno.' },
    schivata: { name: 'Schivata!', text: 'Annulla uno Sparo! diretto a te. Si gioca quando ti sparano.' },
    borraccia: { name: 'Borraccia', text: 'Recuperi 1 punto vita (non oltre il massimo). Fuori turno solo per non morire. Non serve quando restate in 2.' },
    giro: { name: 'Giro di whisky', text: 'Tutti i giocatori in vita recuperano 1 punto vita.' },
    corriere: { name: 'Corriere', text: 'Peschi 2 carte.' },
    bottino: { name: 'Bottino', text: 'Peschi 3 carte.' },
    mercato: { name: 'Mercato', text: 'Si scoprono tante carte quanti sono i giocatori in vita: ognuno, a partire da te, ne prende una.' },
    borseggio: { name: 'Borseggio!', text: 'Prendi una carta a un giocatore a distanza 1: a caso dalla mano o una a scelta tra quelle in gioco.' },
    lazo: { name: 'Lazo', text: 'Fai scartare una carta a un giocatore a qualsiasi distanza: a caso dalla mano o una a scelta tra quelle in gioco.' },
    sfida: { name: 'Sfida', text: 'Sfidi un giocatore a qualsiasi distanza: a turno, cominciando da lui, scartate uno Sparo!. Chi non lo fa perde 1 punto vita.' },
    raffica: { name: 'Raffica', text: 'Spari a tutti gli altri giocatori, a qualsiasi distanza. Ognuno può schivare.' },
    bisonti: { name: 'Bisonti!', text: 'Una mandria travolge il paese: ogni altro giocatore scarta uno Sparo! o perde 1 punto vita. Niente Schivata!.' },
    botte: { name: 'Botte', blue: true, text: 'Quando ti sparano, estrai: se esce cuori, il colpo va a vuoto.' },
    galera: { name: 'Galera', blue: true, text: 'Si mette davanti a un altro giocatore (non allo Sceriffo). All\'inizio del suo turno estrae: con cuori evade, altrimenti salta il turno.' },
    candelotto: { name: 'Candelotto', blue: true, text: 'Si mette davanti a te. All\'inizio del turno estrai: dal 2 al 9 di picche esplode (3 punti vita), altrimenti passa al giocatore dopo.' },
    cannocchiale: { name: 'Cannocchiale', blue: true, text: 'Vedi tutti gli altri a distanza -1.' },
    cavallo: { name: 'Cavallo', blue: true, text: 'Gli altri ti vedono a distanza +1.' },
    rapida: { name: 'Pistola rapida', blue: true, weapon: 1, text: 'Arma con portata 1: puoi giocare quanti Sparo! vuoi nel tuo turno.' },
    revolver: { name: 'Revolver', blue: true, weapon: 2, text: 'Arma con portata 2.' },
    fucile: { name: 'Fucile', blue: true, weapon: 3, text: 'Arma con portata 3.' },
    carabina: { name: 'Carabina', blue: true, weapon: 4, text: 'Arma con portata 4.' },
    lungo: { name: 'Fucile lungo', blue: true, weapon: 5, text: 'Arma con portata 5.' },
    // Città di frontiera
    cazzotto: { name: 'Cazzotto', exp: 'frontiera', text: 'Un colpo come uno Sparo! a un giocatore a distanza 1. Non conta come Sparo!.' },
    capriola: { name: 'Capriola!', exp: 'frontiera', text: 'Come una Schivata!, e in più peschi una carta. Si gioca quando ti sparano.' },
    colpolungo: { name: 'Colpo lungo', exp: 'frontiera', extra: true, text: 'Scarti anche un\'altra carta: un colpo come uno Sparo! a chi vuoi, a qualsiasi distanza. Non conta come Sparo!.' },
    baruffa: { name: 'Baruffa', exp: 'frontiera', extra: true, text: 'Scarti anche un\'altra carta: ogni altro giocatore scarta una carta che scegli tu, a caso dalla mano o una di quelle in gioco.' },
    grappa: { name: 'Grappa', exp: 'frontiera', extra: true, text: 'Scarti anche un\'altra carta: un giocatore a scelta, anche tu, recupera 1 punto vita.' },
    acquavite: { name: 'Acquavite', exp: 'frontiera', extra: true, text: 'Scarti anche un\'altra carta: recuperi 2 punti vita.' },
    pianola: { name: 'Pianola', exp: 'frontiera', extra: true, text: 'Scarti anche un\'altra carta: prendi una carta a un giocatore a qualsiasi distanza, a caso dalla mano o una di quelle in gioco.' },
    lente: { name: 'Lente', blue: true, exp: 'frontiera', text: 'Vedi tutti gli altri a distanza -1. Si somma al Cannocchiale.' },
    nascondiglio: { name: 'Nascondiglio', blue: true, exp: 'frontiera', text: 'Gli altri ti vedono a distanza +1. Si somma al Cavallo.' },
    breviario: { name: 'Breviario', green: true, schiva: true, exp: 'frontiera', text: 'Carta verde: quando ti sparano vale come una Schivata!, e in più peschi una carta.' },
    cappellaccio: { name: 'Cappellaccio', green: true, schiva: true, exp: 'frontiera', text: 'Carta verde: quando ti sparano vale come una Schivata!.' },
    piastra: { name: 'Piastra', green: true, schiva: true, exp: 'frontiera', text: 'Carta verde: quando ti sparano vale come una Schivata!.' },
    paglietta: { name: 'Paglietta', green: true, schiva: true, exp: 'frontiera', text: 'Carta verde: quando ti sparano vale come una Schivata!.' },
    coltello: { name: 'Coltello', green: true, exp: 'frontiera', text: 'Carta verde: un colpo come uno Sparo! a un giocatore a distanza 1.' },
    tascabile: { name: 'Tascabile', green: true, exp: 'frontiera', text: 'Carta verde: un colpo come uno Sparo! a un giocatore a distanza 1, e peschi una carta.' },
    doppietta: { name: 'Doppietta', green: true, exp: 'frontiera', text: 'Carta verde: un colpo come uno Sparo! a un giocatore a qualsiasi distanza.' },
    tamburo: { name: 'Tamburo', green: true, exp: 'frontiera', text: 'Carta verde: un colpo come uno Sparo! a un giocatore a portata della tua arma.' },
    cannoncino: { name: 'Cannoncino', green: true, exp: 'frontiera', text: 'Carta verde: un colpo come uno Sparo! a ogni altro giocatore, come la Raffica.' },
    fiasca: { name: 'Fiasca', green: true, exp: 'frontiera', text: 'Carta verde: recuperi 1 punto vita.' },
    ballerina: { name: 'Ballerina', green: true, exp: 'frontiera', text: 'Carta verde: come il Lazo, fai scartare una carta a un giocatore a qualsiasi distanza.' },
    carovana: { name: 'Carovana', green: true, exp: 'frontiera', text: 'Carta verde: prendi una carta a un giocatore a qualsiasi distanza, a caso dalla mano o una di quelle in gioco.' },
    staffetta: { name: 'Staffetta', green: true, exp: 'frontiera', text: 'Carta verde: peschi 3 carte.' }
  };
  // Le espansioni (nomi nostri): si accendono in opz.exp, le decide chi crea la partita.
  var ESPANSIONI = { frontiera: { id: 'frontiera', nome: 'Città di frontiera', breve: '40 carte nuove (14 verdi), 15 personaggi, fino a 8 giocatori' } };
  // Il mazzo: [tipo, valore, seme]
  var LIST = [
    ['sparo', 'A', 'P'], ['sparo', '2', 'Q'], ['sparo', '3', 'Q'], ['sparo', '4', 'Q'], ['sparo', '5', 'Q'], ['sparo', '6', 'Q'], ['sparo', '7', 'Q'],
    ['sparo', '8', 'Q'], ['sparo', '9', 'Q'], ['sparo', '10', 'Q'], ['sparo', 'J', 'Q'], ['sparo', 'Q', 'Q'], ['sparo', 'K', 'Q'], ['sparo', 'A', 'Q'],
    ['sparo', '2', 'F'], ['sparo', '3', 'F'], ['sparo', '4', 'F'], ['sparo', '5', 'F'], ['sparo', '6', 'F'], ['sparo', '7', 'F'], ['sparo', '8', 'F'], ['sparo', '9', 'F'],
    ['sparo', 'Q', 'C'], ['sparo', 'K', 'C'], ['sparo', 'A', 'C'],
    ['schivata', '10', 'F'], ['schivata', 'J', 'F'], ['schivata', 'Q', 'F'], ['schivata', 'K', 'F'], ['schivata', 'A', 'F'],
    ['schivata', '2', 'P'], ['schivata', '3', 'P'], ['schivata', '4', 'P'], ['schivata', '5', 'P'], ['schivata', '6', 'P'], ['schivata', '7', 'P'], ['schivata', '8', 'P'],
    ['borraccia', '6', 'C'], ['borraccia', '7', 'C'], ['borraccia', '8', 'C'], ['borraccia', '9', 'C'], ['borraccia', '10', 'C'], ['borraccia', 'J', 'C'],
    ['giro', '5', 'C'], ['corriere', '9', 'P'], ['corriere', '9', 'P'], ['bottino', '3', 'C'], ['mercato', '9', 'F'], ['mercato', 'Q', 'P'],
    ['borseggio', 'J', 'C'], ['borseggio', 'Q', 'C'], ['borseggio', 'A', 'C'], ['borseggio', '8', 'Q'],
    ['lazo', 'K', 'C'], ['lazo', '9', 'Q'], ['lazo', '10', 'Q'], ['lazo', 'J', 'Q'],
    ['sfida', 'Q', 'Q'], ['sfida', 'J', 'P'], ['sfida', '8', 'F'], ['raffica', '10', 'C'], ['bisonti', 'K', 'Q'], ['bisonti', 'A', 'Q'],
    ['botte', 'Q', 'P'], ['botte', 'K', 'P'], ['candelotto', '2', 'C'], ['galera', 'J', 'P'], ['galera', '10', 'P'], ['galera', '4', 'C'],
    ['cannocchiale', 'A', 'P'], ['cavallo', '8', 'C'], ['cavallo', '9', 'C'],
    ['rapida', '10', 'P'], ['rapida', '10', 'F'], ['revolver', 'J', 'F'], ['revolver', 'Q', 'F'], ['revolver', 'K', 'P'],
    ['fucile', 'K', 'F'], ['carabina', 'A', 'F'], ['lungo', '8', 'P']
  ];
  // Città di frontiera: 40 carte, con le copie di carte che ci sono già (gli id continuano la numerazione: sparo.26…)
  var LIST_FR = [
    ['botte', 'A', 'F'], ['lente', '10', 'Q'], ['candelotto', '10', 'F'], ['cavallo', '5', 'C'], ['fucile', '6', 'Q'], ['carabina', '5', 'P'], ['nascondiglio', 'K', 'Q'],
    ['sparo', '8', 'P'], ['sparo', '5', 'F'], ['sparo', '6', 'F'], ['sparo', 'K', 'F'], ['borraccia', '6', 'C'], ['borraccia', '6', 'P'],
    ['lazo', '8', 'F'], ['mercato', 'A', 'P'], ['bisonti', '5', 'Q'], ['schivata', '8', 'Q'], ['borseggio', 'J', 'C'],
    ['cazzotto', '10', 'P'], ['pianola', '9', 'C'], ['baruffa', 'J', 'P'], ['capriola', '7', 'Q'], ['capriola', 'K', 'C'],
    ['colpolungo', 'K', 'P'], ['grappa', '9', 'F'], ['acquavite', 'Q', 'C'],
    ['breviario', '10', 'C'], ['cappellaccio', 'J', 'Q'], ['piastra', 'A', 'Q'], ['piastra', 'Q', 'P'], ['paglietta', '7', 'F'],
    ['coltello', '8', 'C'], ['tascabile', '7', 'P'], ['fiasca', '7', 'C'], ['ballerina', 'J', 'F'], ['carovana', '9', 'Q'],
    ['doppietta', 'Q', 'F'], ['staffetta', 'Q', 'Q'], ['tamburo', 'A', 'C'], ['cannoncino', '9', 'P']
  ];
  var META = {}, ALL = [], FR = [];
  (function () {
    var cnt = {};
    function add(x, dove, exp) {
      cnt[x[0]] = (cnt[x[0]] || 0) + 1;
      var id = x[0] + '.' + cnt[x[0]];
      META[id] = { k: x[0], r: x[1], s: x[2] };
      if (exp) META[id].exp = exp;
      dove.push(id);
    }
    LIST.forEach(function (x) { add(x, ALL); });
    LIST_FR.forEach(function (x) { add(x, FR, 'frontiera'); });
  })();
  var RANK = { J: 11, Q: 12, K: 13, A: 14 };
  function rankNum(r) { return RANK[r] || +r; }

  var CHARS = [
    { id: 'cerotto', name: 'Nino Cerotto', hp: 4, art: '🩹', text: 'Ogni volta che perde un punto vita, pesca una carta dal mazzo.' },
    { id: 'fante', name: 'Fante Rosso', hp: 4, art: '🃏', text: 'Quando pesca, mostra la seconda carta: se è di cuori o di quadri, ne pesca un\'altra.' },
    { id: 'rovescio', name: 'Gina Rovescio', hp: 4, art: '🔁', text: 'Può usare gli Sparo! come Schivata! e le Schivata! come Sparo!.' },
    { id: 'rancore', name: 'Ciro Rancore', hp: 3, art: '😤', text: 'Ogni volta che un altro giocatore gli toglie un punto vita, gli prende a caso una carta dalla mano.' },
    { id: 'lesta', name: 'Mano Lesta', hp: 4, art: '🖐️', text: 'Quando pesca, può prendere la prima carta a caso dalla mano di un altro giocatore.' },
    { id: 'bottaio', name: 'Il Bottaio', hp: 4, art: '🔨', text: 'È come se avesse sempre una Botte in gioco; con una Botte vera estrae due volte.' },
    { id: 'veggente', name: 'Lina Veggente', hp: 4, art: '🔮', text: 'Quando pesca, guarda le prime 3 carte del mazzo, ne tiene 2 e rimette l\'altra in cima.' },
    { id: 'quadrifoglio', name: 'Quadrifoglio', hp: 4, art: '🍀', text: 'Quando deve estrarre, scopre 2 carte e tiene la migliore.' },
    { id: 'sfuggente', name: 'Lo Sfuggente', hp: 3, art: '🏃', text: 'È come se avesse sempre un Cavallo: gli altri lo vedono a distanza +1.' },
    { id: 'raccatta', name: 'Zio Raccatta', hp: 4, art: '🧺', text: 'Quando pesca, può prendere la prima carta dalla cima degli scarti.' },
    { id: 'falco', name: 'Occhio di Falco', hp: 4, art: '🦅', text: 'È come se avesse sempre un Cannocchiale: vede gli altri a distanza -1.' },
    { id: 'erbetta', name: 'Doc Erbetta', hp: 4, art: '🌿', text: 'Può scartare 2 carte per recuperare 1 punto vita, anche più volte, anche per non morire.' },
    { id: 'macigno', name: 'Il Macigno', hp: 4, art: '🪨', text: 'Per schivare i suoi Sparo! servono 2 Schivata!.' },
    { id: 'vuote', name: 'Mani Vuote', hp: 4, art: '👐', text: 'Quando resta senza carte in mano, ne pesca subito una.' },
    { id: 'becchino', name: 'Il Becchino', hp: 4, art: '⚰️', text: 'Quando un altro giocatore viene eliminato, prende tutte le sue carte.' },
    { id: 'grilletto', name: 'Grilletto', hp: 4, art: '🤠', text: 'Può giocare quanti Sparo! vuole nel suo turno.' }
  ];
  var CHARS_FR = [
    { id: 'pennanera', name: 'Penna Nera', hp: 3, art: '🪶', exp: 'frontiera', text: 'Le carte di quadri giocate dagli altri non hanno effetto su di lui (nella Sfida sì).' },
    { id: 'rosadeserto', name: 'Rosa del Deserto', hp: 4, art: '🌵', exp: 'frontiera', text: 'Nel suo turno le carte in gioco davanti agli altri non hanno effetto.' },
    { id: 'bendato', name: 'Il Bendato', hp: 4, art: '🤕', exp: 'frontiera', text: 'Quando pesca prende 1 carta, più una per ogni punto vita che ha perso.' },
    { id: 'baratto', name: 'Zio Baratto', hp: 4, art: '💱', exp: 'frontiera', text: 'Nel suo turno può perdere 1 punto vita per pescare 2 carte, anche più volte (mai l\'ultimo punto).' },
    { id: 'docpolvere', name: 'Doc Polvere', hp: 4, art: '🩺', exp: 'frontiera', text: 'Una volta per turno può scartare 2 carte per sparare a un giocatore a portata. Non conta come Sparo!.' },
    { id: 'lola', name: 'Lola Fumo', hp: 3, art: '🌹', exp: 'frontiera', text: 'Può usare qualsiasi carta della mano come Schivata!.' },
    { id: 'pala', name: 'Mastro Pala', hp: 4, art: '⛏️', exp: 'frontiera', text: 'Quando un altro giocatore viene eliminato, recupera 2 punti vita.' },
    { id: 'taglia', name: 'Erminio Taglia', hp: 4, art: '📜', exp: 'frontiera', text: 'Quando un altro giocatore viene eliminato, pesca 2 carte.' },
    { id: 'baule', name: 'Pepe Baule', hp: 4, art: '🧳', exp: 'frontiera', text: 'Nel suo turno può scartare una carta blu dalla mano per pescare 2 carte, fino a due volte.' },
    { id: 'riflesso', name: 'Nina Riflesso', hp: 4, art: '⚡', exp: 'frontiera', text: 'Quando usa una carta della mano fuori dal suo turno (per schivare, bere o rispondere con uno Sparo!), ne pesca una.' },
    { id: 'uncino', name: 'Pat Uncino', hp: 4, art: '🪝', exp: 'frontiera', text: 'Quando pesca, invece di prendere 2 carte può prendere una carta in gioco davanti a un altro giocatore.' },
    { id: 'pierino', name: 'Pierino Tre', hp: 3, art: '🧒', exp: 'frontiera', text: 'Quando pesca prende 3 carte invece di 2.' },
    { id: 'collezionista', name: 'Il Collezionista', hp: 3, art: '🗃️', exp: 'frontiera', text: 'A fine turno può tenere in mano fino a 10 carte.' },
    { id: 'bicchiere', name: 'Joe Bicchiere', hp: 4, art: '🍺', exp: 'frontiera', text: 'Ogni Borraccia gli fa recuperare 2 punti vita invece di 1.' },
    { id: 'camaleonte', name: 'La Camaleonte', hp: 3, art: '🦎', exp: 'frontiera', text: 'All\'inizio del suo turno sceglie un altro personaggio in gioco e ha la sua abilità fino al turno dopo.' }
  ];
  var CHAR = {}; CHARS.concat(CHARS_FR).forEach(function (c) { CHAR[c.id] = c; });
  // quanto vale un personaggio per i bot quando possono sceglierne uno tra 2 (più alto = più forte)
  var FORZA = { grilletto: 10, lesta: 9, macigno: 8, fante: 8, veggente: 8, quadrifoglio: 7, rovescio: 7, cerotto: 7,
    erbetta: 6, bottaio: 6, rancore: 5, vuote: 5, sfuggente: 5, falco: 5, raccatta: 4, becchino: 4,
    pierino: 8, rosadeserto: 7, baratto: 7, docpolvere: 7, lola: 7, bendato: 6, pennanera: 6, baule: 6, riflesso: 6, uncino: 6,
    camaleonte: 6, pala: 5, taglia: 5, collezionista: 5, bicchiere: 5 };
  var ROLES = { S: 'Sceriffo', V: 'Vice', F: 'Fuorilegge', R: 'Rinnegato' };
  var ROLES_BY_N = { 4: ['S', 'R', 'F', 'F'], 5: ['S', 'R', 'F', 'F', 'V'], 6: ['S', 'R', 'F', 'F', 'F', 'V'], 7: ['S', 'R', 'F', 'F', 'F', 'V', 'V'], 8: ['S', 'R', 'R', 'F', 'F', 'F', 'V', 'V'] };
  function espansione(s, id) { return !!(s && s.opz && s.opz.exp && s.opz.exp[id]); }
  function maxGiocatori(s) { return espansione(s, 'frontiera') ? MAX_ESPANSIONE : MAX_PLAYERS; }

  function info(id) { return META[id] || null; }
  function kindOf(id) { var m = META[id]; return m ? m.k : null; }
  function typeOf(id) { var m = META[id]; return m ? TYPES[m.k] : null; }

  /* ---------- caso ---------- */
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
    s.logN = (s.logN || 0) + 1; e.i = s.logN;
    s.log = (s.log || []).concat([e]);
    if (s.log.length > LOG_MAX) s.log = s.log.slice(s.log.length - LOG_MAX);
  }
  function touch(s, prevV) { s.v = (prevV || 0) + 1; s.updatedAt = Date.now(); return s; }

  /* ---------- chi ha cosa ---------- */
  function n(s) { return s.seats.length; }
  // La Camaleonte ha l'abilità del personaggio che ha scelto all'inizio del suo turno
  function charOf(s, p) { var c = s.char[p]; return c === 'camaleonte' && s.copia && s.copia[p] ? s.copia[p] : c; }
  // Rosa del Deserto: nel suo turno le carte in gioco davanti agli altri non hanno effetto
  function spento(s, p) { return !!s && s.status === 'playing' && s.phase !== 'scelta' && p !== s.turn && !!s.alive[s.turn] && charOf(s, s.turn) === 'rosadeserto'; }
  function inGioco(s, p, k) { var t = s.table[p] || []; for (var i = 0; i < t.length; i++) if (kindOf(t[i]) === k) return t[i]; return null; }
  function tableCard(s, p, k) { return spento(s, p) ? null : inGioco(s, p, k); }
  function weaponOf(s, p) { var t = s.table[p] || []; for (var i = 0; i < t.length; i++) if (TYPES[kindOf(t[i])].weapon) return t[i]; return null; }
  function reach(s, p) { var w = weaponOf(s, p); return w ? TYPES[kindOf(w)].weapon : 1; }
  function unlimited(s, p) { var w = weaponOf(s, p); return charOf(s, p) === 'grilletto' || (!!w && kindOf(w) === 'rapida'); }
  function aliveList(s) { var a = []; for (var i = 0; i < n(s); i++) if (s.alive[i]) a.push(i); return a; }
  function aliveCount(s) { return aliveList(s).length; }
  function nextAlive(s, p) { for (var i = 1; i <= n(s); i++) { var q = (p + i) % n(s); if (s.alive[q]) return q; } return p; }
  // Distanza: i posti tra due giocatori in vita (nel verso più corto), più Cavallo e Sfuggente, meno Cannocchiale e Falco.
  function seatDist(s, a, b) {
    var list = aliveList(s);
    if (list.indexOf(a) < 0 || list.indexOf(b) < 0) return 99;
    var d = Math.abs(list.indexOf(a) - list.indexOf(b));
    return Math.min(d, list.length - d);
  }
  function dist(s, a, b) {
    if (a === b) return 0;
    var d = seatDist(s, a, b);
    if (tableCard(s, b, 'cavallo')) d++;
    if (tableCard(s, b, 'nascondiglio')) d++;
    if (charOf(s, b) === 'sfuggente') d++;
    if (tableCard(s, a, 'cannocchiale')) d--;
    if (tableCard(s, a, 'lente')) d--;
    if (charOf(s, a) === 'falco') d--;
    return Math.max(1, d);
  }
  function inHand(s, p, c) { return (s.hand[p] || []).indexOf(c) >= 0; }
  function asBang(s, p, c) { var k = kindOf(c); return k === 'sparo' || (k === 'schivata' && charOf(s, p) === 'rovescio'); }
  // carte della mano che schivano (Lola Fumo: tutte)
  function asDodge(s, p, c) { var k = kindOf(c); return k === 'schivata' || k === 'capriola' || (k === 'sparo' && charOf(s, p) === 'rovescio') || (charOf(s, p) === 'lola' && inHand(s, p, c)); }
  function bangCards(s, p) { return (s.hand[p] || []).filter(function (c) { return asBang(s, p, c); }); }
  // carte verdi: si usano dal turno dopo quello in cui sono arrivate in gioco (e non nel turno di Rosa del Deserto, per gli altri)
  function verdeOk(s, p, c) {
    var T = typeOf(c);
    return !!T && !!T.green && (s.table[p] || []).indexOf(c) >= 0 && !(s.verdi && s.verdi[c] != null && s.verdi[c] >= s.turnNo) && !spento(s, p);
  }
  function schivaVerde(s, p) { return (s.table[p] || []).filter(function (c) { return typeOf(c).schiva && verdeOk(s, p, c); }); }
  function dodgeCards(s, p) { return (s.hand[p] || []).filter(function (c) { return asDodge(s, p, c); }).concat(schivaVerde(s, p)); }
  // Penna Nera: le carte di quadri giocate dagli altri non gli fanno niente
  function immune(s, t, c, p) { return p !== t && charOf(s, t) === 'pennanera' && !!META[c] && META[c].s === 'Q'; }
  function isRed(c) { var m = META[c]; return m.s === 'C' || m.s === 'Q'; }

  /* ---------- mazzo ---------- */
  function draw(s) {
    if (!s.deck.length) {
      if (!s.discard.length) return null;
      s.deck = shuffle(s.discard); s.discard = [];
      pushLog(s, { t: 'reshuffle' });
    }
    return s.deck.pop();
  }
  function drawN(s, p, k) { var got = 0; for (var i = 0; i < k; i++) { var c = draw(s); if (c == null) break; s.hand[p].push(c); got++; } return got; }
  function takeFromHand(s, p, c) { var i = s.hand[p].indexOf(c); if (i >= 0) s.hand[p].splice(i, 1); }
  function takeFromTable(s, p, c) { var i = s.table[p].indexOf(c); if (i >= 0) s.table[p].splice(i, 1); }
  function toss(s, c) { s.discard.push(c); }
  // «Estrai!»: si scopre la prima carta del mazzo e va negli scarti. Quadrifoglio ne scopre 2 e tiene la migliore.
  function estrai(s, p, why, test, want) {
    var k = charOf(s, p) === 'quadrifoglio' ? 2 : 1, got = [];
    for (var i = 0; i < k; i++) { var c = draw(s); if (c != null) got.push(c); }
    if (!got.length) return !want; // mazzo vuoto: va male
    var pick = got[0];
    got.forEach(function (c) { if (!!test(META[c]) === want) pick = c; });
    if (got.length > 1 && !!test(META[got[0]]) === want) pick = got[0];
    got.forEach(function (c) { s.discard.push(c); });
    s.discard.splice(s.discard.indexOf(pick), 1); s.discard.push(pick); // quella tenuta resta in cima agli scarti
    var ok = !!test(META[pick]);
    pushLog(s, { t: 'estrai', s: p, why: why, c: got, pick: pick, ok: ok });
    return ok;
  }
  function isHeart(m) { return m.s === 'C'; }
  function isBoom(m) { var r = rankNum(m.r); return m.s === 'P' && r >= 2 && r <= 9; }

  /* ---------- reputazione pubblica ---------- */
  // Quello che tutti vedono: chi attacca lo Sceriffo sembra un fuorilegge, chi attacca chi lo attacca sembra un amico.
  function hostile(s, a, t) {
    if (!s.rep) return;
    if (t === s.sheriff) s.rep[a] = Math.max(-10, s.rep[a] - 3);
    else if (s.rep[t] < 0) s.rep[a] = Math.min(10, s.rep[a] + 1);
    else if (s.rep[t] > 0) s.rep[a] = Math.max(-10, s.rep[a] - 1);
  }

  /* ---------- pila dei passi ---------- */
  function top(s) { return s.stack[s.stack.length - 1]; }
  function ask(s, p, kind, x) { var P = { kind: kind, s: p }; Object.keys(x || {}).forEach(function (k) { P[k] = x[k]; }); s.prompt = P; }
  function pushHit(s, to, k, from, why) { s.stack.push({ k: 'hit', to: to, n: k, from: from, why: why }); }

  function beginTurn(s, p) {
    s.turn = p; s.bangs = 0; s.phase = 'begin'; s.turnNo += 1; s.peek = [];
    pushLog(s, { t: 'turn', s: p, no: s.turnNo });
    s.stack = [{ k: 'draw', p: p }, { k: 'jail', p: p }, { k: 'dyn', p: p }];
    if (s.char[p] === 'camaleonte') s.stack.push({ k: 'vera', p: p });
    s.usi = { doc: 0, baule: 0 };
  }
  function nextTurn(s) { s.prompt = null; beginTurn(s, nextAlive(s, s.turn)); }

  function maxHeal(s, p) {
    var h = s.hand[p] || [], beers = aliveCount(s) > 2 ? h.filter(function (c) { return kindOf(c) === 'borraccia'; }).length : 0;
    if (charOf(s, p) === 'bicchiere') beers *= 2;
    if (charOf(s, p) !== 'erbetta') return beers;
    return beers + Math.floor((h.length - beers) / 2);
  }
  function checkEnd(s) {
    var alive = aliveList(s), roles = alive.map(function (p) { return s.role[p]; });
    var team = null;
    if (!s.alive[s.sheriff]) team = (alive.length === 1 && roles[0] === 'R') ? 'R' : 'F';
    else if (!roles.some(function (r) { return r === 'F' || r === 'R'; })) team = 'S';
    if (!team) return false;
    var winners = [];
    // col secondo Rinnegato (8 giocatori) vince solo quello rimasto in vita
    s.role.forEach(function (r, p) { if ((team === 'S' && (r === 'S' || r === 'V')) || (team === 'F' && r === 'F') || (team === 'R' && s.alive[p])) winners.push(p); });
    s.status = 'gameOver'; s.phase = 'over'; s.stack = []; s.prompt = null;
    s.result = { team: team, winners: winners, turns: s.turnNo };
    pushLog(s, { t: 'end', team: team, winners: winners });
    return true;
  }
  function eliminate(s, p, from) {
    s.alive[p] = false; s.hp[p] = 0;
    pushLog(s, { t: 'dead', s: p, role: s.role[p], from: from });
    var cards = s.hand[p].concat(s.table[p]);
    s.hand[p] = []; s.table[p] = [];
    var vult = -1;
    aliveList(s).forEach(function (q) { if (charOf(s, q) === 'becchino') vult = q; });
    if (vult >= 0 && cards.length) { s.hand[vult] = s.hand[vult].concat(cards); pushLog(s, { t: 'vulture', s: vult, from: p, n: cards.length }); }
    else cards.forEach(function (c) { toss(s, c); });
    // Mastro Pala recupera 2 punti vita, Erminio Taglia pesca 2 carte
    aliveList(s).forEach(function (q) {
      var cq = charOf(s, q);
      if (cq === 'pala') heal(s, q, 2, 'pala');
      if (cq === 'taglia') { var g = drawN(s, q, 2); if (g) pushLog(s, { t: 'taglia', s: q, n: g }); }
    });
    if (from >= 0 && from !== p && s.alive[from]) {
      if (s.role[p] === 'F') { var got = drawN(s, from, 3); pushLog(s, { t: 'reward', s: from, n: got }); }
      if (s.role[p] === 'V' && s.role[from] === 'S') {
        s.hand[from].concat(s.table[from]).forEach(function (c) { toss(s, c); });
        s.hand[from] = []; s.table[from] = [];
        pushLog(s, { t: 'penalty', s: from });
      }
    }
    if (checkEnd(s)) return;
    if (p === s.turn) { s.stack = []; nextTurn(s); }
  }

  function step(s) {
    var f = top(s), d, c;
    switch (f.k) {
      case 'vera': {
        s.stack.pop();
        if (!s.alive[f.p]) return;
        var scelte = [];
        aliveList(s).forEach(function (q) { if (q !== f.p && s.char[q] && scelte.indexOf(s.char[q]) < 0) scelte.push(s.char[q]); });
        if (scelte.length) ask(s, f.p, 'camaleonte', { opts: scelte });
        return;
      }
      case 'dyn':
        s.stack.pop();
        d = inGioco(s, f.p, 'candelotto');
        if (!d || !s.alive[f.p]) return;
        takeFromTable(s, f.p, d);
        if (estrai(s, f.p, 'candelotto', isBoom, false)) {
          toss(s, d);
          pushLog(s, { t: 'boom', s: f.p });
          pushHit(s, f.p, 3, -1, 'candelotto');
        } else {
          var nx = nextAlive(s, f.p);
          s.table[nx].push(d);
          pushLog(s, { t: 'dynpass', s: f.p, to: nx });
        }
        return;
      case 'jail':
        s.stack.pop();
        d = inGioco(s, f.p, 'galera');
        if (!d || !s.alive[f.p]) return;
        takeFromTable(s, f.p, d); toss(s, d);
        if (estrai(s, f.p, 'galera', isHeart, true)) pushLog(s, { t: 'escape', s: f.p });
        else { pushLog(s, { t: 'jailed', s: f.p }); s.stack = []; nextTurn(s); }
        return;
      case 'draw': {
        s.stack.pop();
        var p = f.p, ch = charOf(s, p);
        if (!s.alive[p]) return;
        var victims = aliveList(s).filter(function (q) { return q !== p && s.hand[q].length; });
        if (ch === 'uncino') {
          var prese = [];
          aliveList(s).forEach(function (q) { if (q !== p) s.table[q].forEach(function (x) { prese.push(x); }); });
          if (prese.length) { s.stack.push({ k: 'drawn', p: p }); ask(s, p, 'uncino', { opts: prese }); return; }
        }
        if (ch === 'bendato' || ch === 'pierino') {
          pushLog(s, { t: 'draw', s: p, n: drawN(s, p, ch === 'pierino' ? 3 : 1 + Math.max(0, s.max[p] - s.hp[p])) });
          s.phase = 'play';
          return;
        }
        if (ch === 'lesta' && victims.length) { s.stack.push({ k: 'drawn', p: p }); ask(s, p, 'lesta', { opts: victims }); return; }
        if (ch === 'raccatta' && s.discard.length) { s.stack.push({ k: 'drawn', p: p }); ask(s, p, 'raccatta', { c: s.discard[s.discard.length - 1] }); return; }
        if (ch === 'veggente') {
          s.peek = [];
          for (var i = 0; i < 3; i++) { c = draw(s); if (c != null) s.peek.push(c); }
          if (s.peek.length === 3) { s.stack.push({ k: 'drawn', p: p }); ask(s, p, 'veggente', { opts: s.peek.slice() }); return; }
          s.hand[p] = s.hand[p].concat(s.peek); s.peek = [];
          pushLog(s, { t: 'draw', s: p, n: 2 });
          s.phase = 'play';
          return;
        }
        if (ch === 'fante') {
          var a = draw(s), b = draw(s);
          if (a != null) s.hand[p].push(a);
          if (b != null) {
            s.hand[p].push(b);
            var extra = isRed(b) && drawN(s, p, 1) > 0;
            pushLog(s, { t: 'show', s: p, c: b, extra: extra });
          }
        } else pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 2) });
        s.phase = 'play';
        return;
      }
      case 'drawn': s.stack.pop(); s.phase = 'play'; return;
      case 'shot': {
        if (!s.alive[f.to] || !s.alive[f.from]) { s.stack.pop(); return; }
        if (!f.bar) {
          f.bar = true;
          var tries = (tableCard(s, f.to, 'botte') ? 1 : 0) + (charOf(s, f.to) === 'bottaio' ? 1 : 0);
          for (var t = 0; t < tries && f.missed < f.need; t++) if (estrai(s, f.to, 'botte', isHeart, true)) f.missed++;
          if (f.missed && f.missed < f.need) pushLog(s, { t: 'half', s: f.to });
        }
        if (f.missed >= f.need) { s.stack.pop(); pushLog(s, { t: 'miss', s: f.to, from: f.from, how: 'botte' }); return; }
        var need = f.need - f.missed;
        if (dodgeCards(s, f.to).length >= need) { ask(s, f.to, 'dodge', { need: need, from: f.from, why: f.why }); return; }
        s.stack.pop(); pushHit(s, f.to, 1, f.from, f.why);
        return;
      }
      case 'bis':
        if (!s.alive[f.to]) { s.stack.pop(); return; }
        if (bangCards(s, f.to).length) { ask(s, f.to, 'bisonti', { from: f.from }); return; }
        s.stack.pop(); pushHit(s, f.to, 1, f.from, 'bisonti');
        return;
      case 'duel': {
        if (!s.alive[f.a] || !s.alive[f.b]) { s.stack.pop(); return; }
        if (bangCards(s, f.cur).length) { ask(s, f.cur, 'duel', { a: f.a, b: f.b }); return; }
        s.stack.pop();
        pagaSfida(s, f);
        var other = f.cur === f.a ? f.b : f.a;
        pushLog(s, { t: 'duelLost', s: f.cur, to: other });
        pushHit(s, f.cur, 1, other, 'sfida');
        return;
      }
      case 'hit':
        s.stack.pop();
        if (!s.alive[f.to]) return;
        s.hp[f.to] -= f.n;
        pushLog(s, { t: 'hurt', s: f.to, n: f.n, from: f.from, why: f.why, hp: Math.max(0, s.hp[f.to]) });
        s.stack.push({ k: 'after', to: f.to, n: f.n, from: f.from });
        if (s.hp[f.to] <= 0) s.stack.push({ k: 'dying', p: f.to, from: f.from });
        return;
      case 'dying':
        if (!s.alive[f.p] || s.hp[f.p] > 0) { s.stack.pop(); return; }
        if (maxHeal(s, f.p) >= 1 - s.hp[f.p]) { ask(s, f.p, 'dying', { need: 1 - s.hp[f.p], from: f.from }); return; }
        s.stack.pop();
        eliminate(s, f.p, f.from);
        return;
      case 'after': {
        s.stack.pop();
        if (!s.alive[f.to]) return;
        var who = charOf(s, f.to);
        if (who === 'cerotto') { var g = drawN(s, f.to, f.n); if (g) pushLog(s, { t: 'cerotto', s: f.to, n: g }); }
        if (who === 'rancore' && f.from >= 0 && f.from !== f.to && s.alive[f.from]) {
          for (var r = 0; r < f.n && s.hand[f.from].length; r++) {
            c = s.hand[f.from][randInt(s.hand[f.from].length)];
            takeFromHand(s, f.from, c); s.hand[f.to].push(c);
            pushLog(s, { t: 'rancore', s: f.to, from: f.from });
          }
        }
        return;
      }
      case 'store': {
        while (f.i < f.order.length && !s.alive[f.order[f.i]]) f.i++;
        if (!s.store.length || f.i >= f.order.length) { s.stack.pop(); s.store.forEach(function (x) { toss(s, x); }); s.store = []; return; }
        var q = f.order[f.i];
        if (s.store.length === 1) { c = s.store.pop(); s.hand[q].push(c); pushLog(s, { t: 'pick', s: q, c: c }); f.i++; return; }
        ask(s, q, 'store', { opts: s.store.slice() });
        return;
      }
      case 'discard': {
        var ex = s.hand[f.p].length - limiteMano(s, f.p);
        if (ex <= 0 || !s.alive[f.p]) { s.stack.pop(); nextTurn(s); return; }
        ask(s, f.p, 'discard', { n: ex });
        return;
      }
    }
    s.stack.pop(); // passo sconosciuto
  }
  function limiteMano(s, p) { return charOf(s, p) === 'collezionista' ? 10 : Math.max(0, s.hp[p]); }
  function spara(s, p, t, why, need) { s.stack.push({ k: 'shot', from: p, to: t, need: need || 1, missed: 0, bar: false, why: why }); }
  // colpi a tutti gli altri, a partire da chi viene dopo
  function aTutti(s, p, fn) { var o = [], q = nextAlive(s, p); while (q !== p) { o.push(q); q = nextAlive(s, q); } o.reverse().forEach(fn); }
  // prende (ruba = true) o fa scartare una carta di t: a caso dalla mano o una di quelle in gioco
  function prendi(s, p, t, pick, ruba, perche) {
    var got = pick === 'hand' ? s.hand[t][randInt(s.hand[t].length)] : pick;
    if (got == null) return;
    if (pick === 'hand') takeFromHand(s, t, got); else { takeFromTable(s, t, got); if (s.verdi) delete s.verdi[got]; }
    hostile(s, p, t);
    if (ruba) { s.hand[p].push(got); pushLog(s, { t: 'steal', s: p, from: t, c: pick === 'hand' ? null : got, why: perche }); }
    else { toss(s, got); pushLog(s, { t: 'lazo', s: p, from: t, c: got, hand: pick === 'hand', why: perche }); }
  }
  // Nina Riflesso: pesca una carta per ogni carta della mano usata fuori dal suo turno
  function riflesso(s, p, k, sempre) {
    if (!k || !s.alive[p] || charOf(s, p) !== 'riflesso' || (!sempre && p === s.turn)) return;
    var g = drawN(s, p, k);
    if (g) pushLog(s, { t: 'riflesso', s: p, n: g });
  }
  function pagaSfida(s, f) { Object.keys(f.paga || {}).forEach(function (q) { riflesso(s, +q, f.paga[q], true); }); }
  function emptyHands(s) {
    if (s.phase === 'scelta') return;
    aliveList(s).forEach(function (p) {
      if (charOf(s, p) === 'vuote' && !s.hand[p].length && drawN(s, p, 1)) pushLog(s, { t: 'vuote', s: p });
    });
  }
  function run(s) {
    var guard = 0;
    while (s.status === 'playing' && !s.prompt && s.stack.length && guard++ < 3000) { emptyHands(s); step(s); }
    if (s.status === 'playing') emptyHands(s);
  }

  /* ---------- partita ---------- */
  function newGame(opts) {
    opts = opts || {};
    var now = Date.now(), names = opts.names || [opts.name || ''];
    return {
      app: 'polvere', schema: 1, v: 1, nonce: '', createdAt: now, updatedAt: now,
      mode: opts.local ? 'local' : 'online', status: 'waiting',
      seats: names.map(function (nm, i) { return { keys: (i === 0 && opts.key) ? [opts.key] : [], name: String(nm || '').slice(0, 20) }; }),
      host: 0, bots: {}, opz: { scelta: opts.scelta !== false, exp: { frontiera: !!(opts.exp && opts.exp.frontiera) } }, offerta: null,
      role: [], char: [], hp: [], max: [], alive: [], hand: {}, table: {}, rep: [],
      deck: [], discard: [], store: [], peek: [], sheriff: 0, turn: 0, turnNo: 0, phase: 'wait', bangs: 0,
      stack: [], prompt: null, log: [], logN: 0, result: null
    };
  }
  function setup(s) {
    var k = n(s), p;
    var fr = espansione(s, 'frontiera');
    var roles = shuffle(ROLES_BY_N[k].slice()), ids = shuffle(CHARS.concat(fr ? CHARS_FR : []).map(function (c) { return c.id; }));
    s.role = roles; s.sheriff = roles.indexOf('S');
    s.hp = []; s.max = []; s.alive = []; s.hand = {}; s.table = {}; s.rep = [];
    s.deck = shuffle(ALL.concat(fr ? FR : [])); s.discard = []; s.store = []; s.peek = [];
    s.verdi = {}; s.copia = {}; s.usi = { doc: 0, baule: 0 };
    for (p = 0; p < k; p++) { s.alive.push(true); s.rep.push(roles[p] === 'S' ? 10 : 0); s.hand[p] = []; s.table[p] = []; }
    s.status = 'playing'; s.result = null; s.log = []; s.turnNo = 0; s.prompt = null; s.stack = []; s.turn = s.sheriff; s.bangs = 0;
    if (s.opz && s.opz.scelta) {
      // 2 personaggi a testa (16 bastano per 8 giocatori); i bot scelgono subito
      s.offerta = {}; s.char = [];
      for (p = 0; p < k; p++) { s.offerta[p] = ids.slice(2 * p, 2 * p + 2); s.char.push(null); }
      Object.keys(s.bots || {}).forEach(function (b) { b = +b; if (b < k) s.char[b] = sceltaBot(s, b); });
      s.phase = 'scelta';
      if (s.char.every(Boolean)) inizia(s);
    } else {
      s.offerta = null; s.char = ids.slice(0, k);
      inizia(s);
    }
    return s;
  }
  // quando ognuno ha il suo personaggio: punti vita, carte in mano e primo turno dello Sceriffo
  function inizia(s) {
    var k = n(s), p;
    for (p = 0; p < k; p++) { var hp = CHAR[s.char[p]].hp + (s.role[p] === 'S' ? 1 : 0); s.hp[p] = hp; s.max[p] = hp; }
    for (p = 0; p < k; p++) drawN(s, p, s.hp[p]);
    beginTurn(s, s.sheriff);
    run(s);
  }
  function sceltaBot(s, p) {
    var o = s.offerta[p], lv = s.bots && s.bots[p];
    if (lv === 'facile') return o[randInt(o.length)];
    return (FORZA[o[1]] || 0) > (FORZA[o[0]] || 0) ? o[1] : o[0];
  }
  function inScelta(s, p) { return !!s && s.status === 'playing' && s.phase === 'scelta' && !!s.offerta && !!s.offerta[p] && !s.char[p]; }
  // le opzioni della partita, prima di cominciare (le decide chi crea la partita)
  function opzioni(state, opz) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    var s = clone(state);
    s.opz = s.opz || {};
    if (opz && 'scelta' in opz) s.opz.scelta = !!opz.scelta;
    if (opz && opz.exp) {
      s.opz.exp = s.opz.exp || {};
      Object.keys(opz.exp).forEach(function (k) { if (ESPANSIONI[k]) s.opz.exp[k] = !!opz.exp[k]; });
      if (s.seats.length > maxGiocatori(s)) return { ok: false, error: 'Siete in ' + s.seats.length + ': senza l\'espansione si gioca al massimo in ' + MAX_PLAYERS + '.' };
    }
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function startGame(state) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (state.seats.length < MIN_PLAYERS) return { ok: false, error: 'Servono almeno ' + MIN_PLAYERS + ' giocatori (anche bot).' };
    if (state.seats.length > maxGiocatori(state)) return { ok: false, error: 'Siete troppi: al massimo ' + maxGiocatori(state) + ' giocatori.' };
    var s = clone(state);
    setup(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function startLocal(names, opz) { return setup(newGame({ local: true, names: names, scelta: !!(opz && opz.scelta), exp: opz && opz.exp })); }
  function startBots(names, level, opz) {
    var s = newGame({ local: true, names: names, scelta: !!(opz && opz.scelta), exp: opz && opz.exp });
    s.mode = 'bot';
    for (var i = 1; i < names.length; i++) s.bots[i] = level;
    return setup(s);
  }
  function rematch(state) {
    if (!state || state.status !== 'gameOver') return { ok: false, error: 'La partita non è finita.' };
    var s = clone(state);
    setup(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function join(state, key, name) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (state.seats.length >= maxGiocatori(state)) return { ok: false, error: 'Il tavolo è pieno (' + maxGiocatori(state) + ' giocatori).' };
    if (seatOf(state, key) >= 0) return { ok: false, error: 'Sei già seduto.' };
    var s = clone(state);
    s.seats.push({ keys: key ? [key] : [], name: String(name || '').slice(0, 20) });
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function addBot(state, level, name) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (state.seats.length >= maxGiocatori(state)) return { ok: false, error: 'Il tavolo è pieno.' };
    var s = clone(state);
    s.seats.push({ keys: [], name: String(name || 'Bot').slice(0, 20) });
    s.bots = s.bots || {};
    s.bots[s.seats.length - 1] = level;
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function removeBot(state, seat) {
    if (!state || state.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
    if (!state.bots || !state.bots[seat]) return { ok: false, error: 'Non è un bot.' };
    var s = clone(state), bots = {};
    s.seats.splice(seat, 1);
    Object.keys(state.bots).forEach(function (k) { var i = +k; if (i !== seat) bots[i > seat ? i - 1 : i] = state.bots[k]; });
    s.bots = bots;
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function seatOf(state, key) {
    if (!state || !key) return -1;
    for (var i = 0; i < state.seats.length; i++) if ((state.seats[i].keys || []).indexOf(key) >= 0) return i;
    return -1;
  }
  function addSeatKey(state, seat, key) {
    var s = clone(state);
    s.seats.forEach(function (x, i) { if (i !== seat) x.keys = (x.keys || []).filter(function (k) { return k !== key; }); });
    var keys = (s.seats[seat].keys || []).filter(function (k) { return k !== key; });
    keys.push(key);
    s.seats[seat].keys = keys.slice(-6);
    touch(s, state.v);
    return { ok: true, state: s };
  }

  /* ---------- mosse ---------- */
  function uniq(a) { return a.every(function (x, i) { return a.indexOf(x) === i; }); }
  function allIn(s, p, cards) { return Array.isArray(cards) && uniq(cards) && cards.every(function (c) { return inHand(s, p, c); }); }
  // Perché questa carta non si può giocare adesso (null se si può).
  function pickError(s, t, pick) {
    if (pick === 'hand') return s.hand[t].length ? null : 'Non ha carte in mano.';
    return (s.table[t] || []).indexOf(pick) >= 0 ? null : 'Scegli una carta in mano o in gioco.';
  }
  function bersagliBaruffa(s, p) { return aliveList(s).filter(function (q) { return q !== p && (s.hand[q].length || s.table[q].length); }); }
  function playError(s, p, m) {
    var c = m.c, k = kindOf(c), t = m.target, T = TYPES[k];
    if (!inHand(s, p, c)) return 'Questa carta non è nella tua mano.';
    var needT = function (anchio) {
      if (typeof t !== 'number' || t < 0 || t >= n(s) || !s.alive[t]) return 'Scegli un giocatore in vita.';
      if (t === p && !anchio) return 'Non puoi sceglierti da solo.';
      if (k !== 'sfida' && immune(s, t, c, p)) return hnum(s, t) + ' non subisce le carte di quadri.';
      return null;
    };
    var e;
    if (T && T.extra && (!inHand(s, p, m.extra) || m.extra === c)) return 'Scegli un\'altra carta da scartare insieme a questa.';
    if (T && T.green) return inGioco(s, p, k) ? 'Ne hai già una uguale in gioco.' : null;
    if (asBang(s, p, c)) {
      if ((e = needT())) return e;
      if (!unlimited(s, p) && s.bangs >= 1) return 'Hai già sparato in questo turno.';
      if (dist(s, p, t) > reach(s, p)) return hnum(s, t) + ' è a distanza ' + dist(s, p, t) + ': la tua arma arriva a ' + reach(s, p) + '.';
      return null;
    }
    switch (k) {
      case 'schivata': return 'La Schivata! si gioca quando ti sparano.';
      case 'borraccia':
        if (aliveCount(s) <= 2) return 'In due la Borraccia non serve.';
        return s.hp[p] >= s.max[p] ? 'Hai già tutti i punti vita.' : null;
      case 'giro': case 'corriere': case 'bottino': case 'mercato': case 'raffica': case 'bisonti': return null;
      case 'borseggio': case 'lazo': {
        if ((e = needT())) return e;
        if (k === 'borseggio' && dist(s, p, t) > 1) return hnum(s, t) + ' è a distanza ' + dist(s, p, t) + ': il Borseggio! arriva solo a 1.';
        return pickError(s, t, m.pick);
      }
      case 'sfida': return needT();
      case 'galera':
        if ((e = needT())) return e;
        if (t === s.sheriff) return 'Lo Sceriffo non va in Galera.';
        return inGioco(s, t, 'galera') ? 'È già in Galera.' : null;
      case 'candelotto': return inGioco(s, p, 'candelotto') ? 'Hai già un Candelotto davanti.' : null;
      case 'botte': case 'cavallo': case 'cannocchiale': case 'lente': case 'nascondiglio': return inGioco(s, p, k) ? 'Ne hai già uno in gioco.' : null;
      case 'capriola': return 'La Capriola! si gioca quando ti sparano.';
      case 'cazzotto':
        if ((e = needT())) return e;
        return dist(s, p, t) > 1 ? hnum(s, t) + ' è a distanza ' + dist(s, p, t) + ': il Cazzotto arriva solo a 1.' : null;
      case 'colpolungo': return needT();
      case 'pianola': return needT() || pickError(s, t, m.pick);
      case 'grappa':
        if ((e = needT(true))) return e;
        return s.hp[t] >= s.max[t] ? (t === p ? 'Hai' : hnum(s, t) + ' ha') + ' già tutti i punti vita.' : null;
      case 'acquavite': return s.hp[p] >= s.max[p] ? 'Hai già tutti i punti vita.' : null;
      case 'baruffa': {
        var picks = m.picks || {}, err = null, chi = bersagliBaruffa(s, p);
        if (!chi.length) return 'Gli altri non hanno carte da scartare.';
        chi.forEach(function (q) { if (!err) err = picks[q] == null ? 'Scegli una carta per ' + hnum(s, q) + '.' : pickError(s, q, picks[q]); });
        return err;
      }
      default:
        if (TYPES[k] && TYPES[k].weapon) { var w = weaponOf(s, p); return w && kindOf(w) === k ? 'Hai già quest\'arma.' : null; }
    }
    return 'Carta sconosciuta.';
  }
  function hnum(s, p) { return (s.seats[p] && s.seats[p].name) || ('Giocatore ' + (p + 1)); }
  function answerError(s, p, m) {
    var P = s.prompt;
    switch (P.kind) {
      case 'dodge':
        if (m.pass) return null;
        var verdi = schivaVerde(s, p);
        if (!Array.isArray(m.cards) || !uniq(m.cards) || m.cards.length !== P.need ||
          !m.cards.every(function (c) { return (inHand(s, p, c) && asDodge(s, p, c)) || verdi.indexOf(c) >= 0; })) return P.need > 1 ? 'Servono ' + P.need + ' Schivata!.' : 'Scegli una Schivata!.';
        return null;
      case 'bisonti': case 'duel':
        if (m.pass) return null;
        return allIn(s, p, m.cards) && m.cards.length === 1 && asBang(s, p, m.cards[0]) ? null : 'Scegli uno Sparo!.';
      case 'dying': {
        if (m.pass) return null;
        var beer = m.beer || [], sid = m.sid || [];
        if (!allIn(s, p, beer.concat(sid))) return 'Scelta non valida.';
        if (beer.length && (aliveCount(s) <= 2 || !beer.every(function (c) { return kindOf(c) === 'borraccia'; }))) return 'Solo le Borracce ti salvano.';
        if (sid.length && (charOf(s, p) !== 'erbetta' || sid.length % 2)) return 'Solo Doc Erbetta scarta carte a coppie.';
        return beer.length * (charOf(s, p) === 'bicchiere' ? 2 : 1) + sid.length / 2 >= P.need ? null : 'Non basta per restare in vita.';
      }
      case 'store': return P.opts.indexOf(m.pick) >= 0 ? null : 'Prendi una delle carte scoperte.';
      case 'discard': return allIn(s, p, m.cards) && m.cards.length === P.n ? null : 'Scegli ' + P.n + ' ' + (P.n === 1 ? 'carta' : 'carte') + ' da scartare.';
      case 'lesta': return m.target === -1 || P.opts.indexOf(m.target) >= 0 ? null : 'Scegli da chi pescare.';
      case 'raccatta': return typeof m.yes === 'boolean' ? null : 'Rispondi sì o no.';
      case 'veggente': return P.opts.indexOf(m.pick) >= 0 ? null : 'Scegli la carta da rimettere nel mazzo.';
      case 'uncino': return m.pick == null || P.opts.indexOf(m.pick) >= 0 ? null : 'Scegli una carta in gioco o pesca dal mazzo.';
      case 'camaleonte': return P.opts.indexOf(m.pick) >= 0 ? null : 'Scegli un personaggio.';
    }
    return 'Scelta non valida.';
  }
  function validate(s, seat, m) {
    if (!s || s.status !== 'playing') return 'La partita non è in corso.';
    if (!m || typeof m !== 'object') return 'Mossa non valida.';
    if (typeof seat !== 'number' || seat < 0 || seat >= n(s)) return 'Non sei seduto al tavolo.';
    if (!s.alive[seat]) return 'Sei fuori dalla partita.';
    if (s.phase === 'scelta' || m.type === 'personaggio') {
      if (m.type !== 'personaggio' || s.phase !== 'scelta') return 'Prima si scelgono i personaggi.';
      if (!inScelta(s, seat)) return 'Hai già scelto il personaggio.';
      return s.offerta[seat].indexOf(m.c) >= 0 ? null : 'Scegli uno dei tuoi due personaggi.';
    }
    if (m.type === 'answer') {
      if (!s.prompt) return 'Non c\'è niente da decidere.';
      if (s.prompt.s !== seat) return 'Deve decidere un altro giocatore.';
      return answerError(s, seat, m);
    }
    if (s.prompt) return 'Aspetta la risposta di ' + hnum(s, s.prompt.s) + '.';
    if (seat !== s.turn || s.phase !== 'play' || s.stack.length) return 'Non è il tuo turno.';
    switch (m.type) {
      case 'play': return playError(s, seat, m);
      case 'heal':
        if (charOf(s, seat) !== 'erbetta') return 'Solo Doc Erbetta può farlo.';
        if (s.hp[seat] >= s.max[seat]) return 'Hai già tutti i punti vita.';
        return allIn(s, seat, m.cards) && m.cards.length === 2 ? null : 'Scegli 2 carte da scartare.';
      case 'end': return null;
      case 'usa': return usaError(s, seat, m);
      case 'baratto':
        if (charOf(s, seat) !== 'baratto') return 'Solo Zio Baratto può farlo.';
        return s.hp[seat] > 1 ? null : 'Non puoi perdere l\'ultimo punto vita.';
      case 'doc': return docError(s, seat, m);
      case 'baule':
        if (charOf(s, seat) !== 'baule') return 'Solo Pepe Baule può farlo.';
        if (((s.usi && s.usi.baule) || 0) >= 2) return 'Al massimo due volte per turno.';
        return inHand(s, seat, m.c) && TYPES[kindOf(m.c)].blue ? null : 'Scegli una carta blu dalla mano.';
    }
    return 'Mossa sconosciuta.';
  }
  function usaError(s, p, m) {
    var c = m.c, k = kindOf(c), t = m.target, T = TYPES[k], e;
    if (!T || !T.green || (s.table[p] || []).indexOf(c) < 0) return 'Questa carta verde non è in gioco davanti a te.';
    if (!verdeOk(s, p, c)) return 'Le carte verdi si usano dal turno dopo quello in cui le hai messe in gioco.';
    if (T.schiva) return 'Questa si usa quando ti sparano.';
    var needT = function () {
      if (typeof t !== 'number' || t < 0 || t >= n(s) || !s.alive[t] || t === p) return 'Scegli un altro giocatore in vita.';
      return immune(s, t, c, p) ? hnum(s, t) + ' non subisce le carte di quadri.' : null;
    };
    switch (k) {
      case 'coltello': case 'tascabile':
        if ((e = needT())) return e;
        return dist(s, p, t) > 1 ? hnum(s, t) + ' è a distanza ' + dist(s, p, t) + ': arriva solo a 1.' : null;
      case 'tamburo':
        if ((e = needT())) return e;
        return dist(s, p, t) > reach(s, p) ? hnum(s, t) + ' è a distanza ' + dist(s, p, t) + ': la tua arma arriva a ' + reach(s, p) + '.' : null;
      case 'doppietta': return needT();
      case 'ballerina': case 'carovana': return needT() || pickError(s, t, m.pick);
      case 'fiasca': return s.hp[p] >= s.max[p] ? 'Hai già tutti i punti vita.' : null;
      case 'cannoncino': case 'staffetta': return null;
    }
    return 'Carta sconosciuta.';
  }
  function docError(s, p, m) {
    if (charOf(s, p) !== 'docpolvere') return 'Solo Doc Polvere può farlo.';
    if (s.usi && s.usi.doc) return 'Una volta sola per turno.';
    if (!allIn(s, p, m.cards) || m.cards.length !== 2) return 'Scegli 2 carte da scartare.';
    var t = m.target;
    if (typeof t !== 'number' || t < 0 || t >= n(s) || !s.alive[t] || t === p) return 'Scegli un altro giocatore in vita.';
    if (charOf(s, t) === 'pennanera' && m.cards.every(function (c) { return META[c].s === 'Q'; })) return hnum(s, t) + ' non subisce le carte di quadri: scartane almeno una di un altro seme.';
    return dist(s, p, t) > reach(s, p) ? hnum(s, t) + ' è a distanza ' + dist(s, p, t) + ': la tua arma arriva a ' + reach(s, p) + '.' : null;
  }
  function heal(s, p, k, how) {
    var before = s.hp[p];
    s.hp[p] = Math.min(s.max[p], s.hp[p] + k);
    if (s.hp[p] > before || how === 'dying') pushLog(s, { t: 'heal', s: p, n: s.hp[p] - before, how: how });
  }
  function playCard(s, p, m) {
    var c = m.c, k = kindOf(c), t = m.target;
    takeFromHand(s, p, c);
    if (TYPES[k].extra && m.extra) { takeFromHand(s, p, m.extra); toss(s, m.extra); }
    if (asBang(s, p, c)) {
      toss(s, c); s.bangs += 1; hostile(s, p, t);
      pushLog(s, { t: 'play', s: p, c: c, to: t, as: 'sparo' });
      s.stack.push({ k: 'shot', from: p, to: t, need: charOf(s, p) === 'macigno' ? 2 : 1, missed: 0, bar: false, why: 'sparo' });
      return;
    }
    var T = TYPES[k];
    if (T.green) {
      s.table[p].push(c); s.verdi = s.verdi || {}; s.verdi[c] = s.turnNo;
      pushLog(s, { t: 'equip', s: p, c: c });
      return;
    }
    if (T.blue) {
      var where = k === 'galera' ? t : p;
      if (T.weapon) { var old = weaponOf(s, p); if (old) { takeFromTable(s, p, old); toss(s, old); } }
      s.table[where].push(c);
      if (k === 'galera') hostile(s, p, t);
      pushLog(s, { t: 'equip', s: p, c: c, to: k === 'galera' ? t : undefined });
      return;
    }
    toss(s, c);
    pushLog(s, { t: 'play', s: p, c: c, to: t, extra: m.extra });
    var others = [], q;
    switch (k) {
      case 'borraccia': heal(s, p, charOf(s, p) === 'bicchiere' ? 2 : 1, 'borraccia'); break;
      case 'cazzotto': case 'colpolungo': hostile(s, p, t); spara(s, p, t, k); break;
      case 'grappa': heal(s, t, 1, 'grappa'); break;
      case 'acquavite': heal(s, p, 2, 'acquavite'); break;
      case 'pianola': prendi(s, p, t, m.pick, true, 'pianola'); break;
      case 'baruffa': bersagliBaruffa(s, p).forEach(function (o) { prendi(s, p, o, m.picks[o], false, 'baruffa'); }); break;
      case 'giro': aliveList(s).forEach(function (x) { heal(s, x, 1, 'giro'); }); break;
      case 'corriere': pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 2) }); break;
      case 'bottino': pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 3) }); break;
      case 'mercato': {
        s.store = [];
        for (var i = 0; i < aliveCount(s); i++) { var x = draw(s); if (x != null) s.store.push(x); }
        pushLog(s, { t: 'store', s: p, cards: s.store.slice() });
        var order = []; q = p;
        do { order.push(q); q = nextAlive(s, q); } while (q !== p);
        s.stack.push({ k: 'store', order: order, i: 0 });
        break;
      }
      case 'borseggio': case 'lazo': prendi(s, p, t, m.pick, k === 'borseggio'); break;
      case 'sfida': hostile(s, p, t); s.stack.push({ k: 'duel', a: p, b: t, cur: t }); break;
      case 'raffica': case 'bisonti':
        q = nextAlive(s, p);
        while (q !== p) { others.push(q); q = nextAlive(s, q); }
        others.reverse().forEach(function (o) {
          if (immune(s, o, c, p)) return;   // Penna Nera e le carte di quadri
          if (k === 'raffica') spara(s, p, o, 'raffica');
          else s.stack.push({ k: 'bis', from: p, to: o });
        });
        break;
    }
  }
  // una carta verde in gioco, usata nel proprio turno
  function usa(s, p, m) {
    var c = m.c, k = kindOf(c), t = m.target;
    takeFromTable(s, p, c); toss(s, c);
    if (s.verdi) delete s.verdi[c];
    pushLog(s, { t: 'usa', s: p, c: c, to: t });
    switch (k) {
      case 'coltello': case 'doppietta': case 'tamburo': hostile(s, p, t); spara(s, p, t, k); break;
      case 'tascabile': hostile(s, p, t); pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 1) }); spara(s, p, t, k); break;
      case 'cannoncino': aTutti(s, p, function (o) { spara(s, p, o, 'cannoncino'); }); break;
      case 'fiasca': heal(s, p, 1, 'fiasca'); break;
      case 'ballerina': prendi(s, p, t, m.pick, false, 'ballerina'); break;
      case 'carovana': prendi(s, p, t, m.pick, true, 'carovana'); break;
      case 'staffetta': pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 3) }); break;
    }
  }
  function answer(s, p, m) {
    var P = s.prompt, f = top(s), i;
    s.prompt = null;
    switch (P.kind) {
      case 'dodge':
        if (m.pass) { s.stack.pop(); pushHit(s, p, 1, P.from, P.why); break; }
        var piu = 0, mano = 0;
        m.cards.forEach(function (c) {
          var kc = kindOf(c);
          if (inHand(s, p, c)) { takeFromHand(s, p, c); mano++; } else { takeFromTable(s, p, c); if (s.verdi) delete s.verdi[c]; }
          toss(s, c);
          if (kc === 'capriola' || kc === 'breviario') piu++;
        });
        s.stack.pop();
        pushLog(s, { t: 'miss', s: p, from: P.from, how: 'schivata', cards: m.cards.slice() });
        if (piu) pushLog(s, { t: 'draw', s: p, n: drawN(s, p, piu) });
        riflesso(s, p, mano);
        break;
      case 'bisonti':
        s.stack.pop();
        if (m.pass) { pushHit(s, p, 1, P.from, 'bisonti'); break; }
        takeFromHand(s, p, m.cards[0]); toss(s, m.cards[0]);
        pushLog(s, { t: 'bisok', s: p, c: m.cards[0] });
        riflesso(s, p, 1);
        break;
      case 'duel':
        if (m.pass) {
          s.stack.pop();
          pagaSfida(s, f);
          var other = p === P.a ? P.b : P.a;
          pushLog(s, { t: 'duelLost', s: p, to: other });
          pushHit(s, p, 1, other, 'sfida');
          break;
        }
        takeFromHand(s, p, m.cards[0]); toss(s, m.cards[0]);
        pushLog(s, { t: 'duelShot', s: p, c: m.cards[0] });
        if (p !== s.turn) { f.paga = f.paga || {}; f.paga[p] = (f.paga[p] || 0) + 1; }   // Nina Riflesso: le pesca a fine Sfida
        f.cur = p === f.a ? f.b : f.a;
        break;
      case 'dying':
        if (m.pass) { s.stack.pop(); eliminate(s, p, P.from); break; }
        (m.beer || []).concat(m.sid || []).forEach(function (c) { takeFromHand(s, p, c); toss(s, c); });
        s.hp[p] += (m.beer || []).length * (charOf(s, p) === 'bicchiere' ? 2 : 1) + (m.sid || []).length / 2;
        s.hp[p] = Math.min(s.max[p], s.hp[p]);
        pushLog(s, { t: 'saved', s: p, beer: (m.beer || []).length, sid: (m.sid || []).length / 2, hp: s.hp[p] });
        s.stack.pop();
        riflesso(s, p, (m.beer || []).length);
        break;
      case 'store':
        i = s.store.indexOf(m.pick);
        s.store.splice(i, 1); s.hand[p].push(m.pick);
        pushLog(s, { t: 'pick', s: p, c: m.pick });
        f.i++;
        break;
      case 'discard':
        m.cards.forEach(function (c) { takeFromHand(s, p, c); toss(s, c); });
        pushLog(s, { t: 'discard', s: p, cards: m.cards.slice() });
        s.stack.pop();
        nextTurn(s);
        break;
      case 'lesta':
        if (m.target >= 0) {
          var c = s.hand[m.target][randInt(s.hand[m.target].length)];
          takeFromHand(s, m.target, c); s.hand[p].push(c);
          pushLog(s, { t: 'lesta', s: p, from: m.target });
          pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 1) });
        } else pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 2) });
        break;
      case 'raccatta':
        if (m.yes && s.discard.length) {
          var d = s.discard.pop(); s.hand[p].push(d);
          pushLog(s, { t: 'raccatta', s: p, c: d });
          pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 1) });
        } else pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 2) });
        break;
      case 'uncino':
        if (m.pick) {
          var da = aliveList(s).filter(function (q) { return s.table[q].indexOf(m.pick) >= 0; })[0];
          takeFromTable(s, da, m.pick); if (s.verdi) delete s.verdi[m.pick];
          s.hand[p].push(m.pick); hostile(s, p, da);
          pushLog(s, { t: 'uncino', s: p, from: da, c: m.pick });
        } else pushLog(s, { t: 'draw', s: p, n: drawN(s, p, 2) });
        break;
      case 'camaleonte':
        s.copia = s.copia || {}; s.copia[p] = m.pick;
        pushLog(s, { t: 'copia', s: p, c: m.pick });
        break;
      case 'veggente':
        s.peek.forEach(function (c) { if (c !== m.pick) s.hand[p].push(c); });
        s.deck.push(m.pick); s.peek = [];
        pushLog(s, { t: 'draw', s: p, n: 2, peek: true });
        break;
    }
  }
  function act(state, seat, m) {
    var err = validate(state, seat, m);
    if (err) return { ok: false, error: err };
    var s = clone(state);
    switch (m.type) {
      case 'personaggio':
        s.char[seat] = m.c;
        pushLog(s, { t: 'sceglie', s: seat, c: m.c });
        if (s.char.every(Boolean)) inizia(s);
        break;
      case 'answer': answer(s, seat, m); break;
      case 'play': playCard(s, seat, m); break;
      case 'heal':
        m.cards.forEach(function (c) { takeFromHand(s, seat, c); toss(s, c); });
        heal(s, seat, 1, 'erbetta');
        break;
      case 'end':
        pushLog(s, { t: 'endturn', s: seat });
        s.stack.push({ k: 'discard', p: seat });
        break;
      case 'usa': usa(s, seat, m); break;
      case 'baratto':
        s.hp[seat] -= 1;
        pushLog(s, { t: 'hurt', s: seat, n: 1, from: seat, why: 'baratto', hp: s.hp[seat] });
        pushLog(s, { t: 'baratto', s: seat, n: drawN(s, seat, 2) });
        break;
      case 'doc':
        m.cards.forEach(function (c) { takeFromHand(s, seat, c); toss(s, c); });
        s.usi = s.usi || {}; s.usi.doc = 1; hostile(s, seat, m.target);
        pushLog(s, { t: 'doc', s: seat, to: m.target, cards: m.cards.slice() });
        spara(s, seat, m.target, 'doc');
        break;
      case 'baule':
        takeFromHand(s, seat, m.c); toss(s, m.c);
        s.usi = s.usi || {}; s.usi.baule = (s.usi.baule || 0) + 1;
        pushLog(s, { t: 'baule', s: seat, c: m.c, n: drawN(s, seat, 2) });
        break;
    }
    run(s);
    touch(s, state.v);
    return { ok: true, state: s };
  }
  function nextActor(s) {
    if (!s || s.status !== 'playing') return -1;
    if (s.phase === 'scelta') { for (var i = 0; i < n(s); i++) if (inScelta(s, i)) return i; return -1; }
    if (s.prompt) return s.prompt.s;
    return s.phase === 'play' && !s.stack.length ? s.turn : -1;
  }
  function waitingFor(s) {
    if (s && s.status === 'playing' && s.phase === 'scelta') { var o = []; for (var i = 0; i < n(s); i++) if (inScelta(s, i)) o.push(i); return o; }
    var a = nextActor(s); return a >= 0 ? [a] : [];
  }

  // Le mosse possibili per un giocatore (per i test e per i bot): per le carte, tutti i bersagli validi.
  function playOptions(s, p, c) {
    var out = [], k = kindOf(c);
    var targets = aliveList(s).filter(function (t) { return t !== p; });
    var T = TYPES[k], ex = T.extra ? (s.hand[p] || []).filter(function (x) { return x !== c; })[0] : undefined;
    var tryM = function (m) { if (ex) m.extra = ex; if (!playError(s, p, m)) out.push(m); };
    if (asBang(s, p, c) || k === 'sfida' || k === 'galera' || k === 'cazzotto' || k === 'colpolungo') targets.forEach(function (t) { tryM({ type: 'play', c: c, target: t }); });
    else if (k === 'borseggio' || k === 'lazo' || k === 'pianola') targets.forEach(function (t) {
      tryM({ type: 'play', c: c, target: t, pick: 'hand' });
      (s.table[t] || []).forEach(function (x) { tryM({ type: 'play', c: c, target: t, pick: x }); });
    });
    else if (k === 'grappa') aliveList(s).forEach(function (t) { tryM({ type: 'play', c: c, target: t }); });
    else if (k === 'baruffa') { var pk = {}; bersagliBaruffa(s, p).forEach(function (q) { pk[q] = s.hand[q].length ? 'hand' : s.table[q][0]; }); tryM({ type: 'play', c: c, picks: pk }); }
    else tryM({ type: 'play', c: c });
    return out;
  }
  function usaOptions(s, p) {
    var out = [], targets = aliveList(s).filter(function (t) { return t !== p; });
    (s.table[p] || []).forEach(function (c) {
      var k = kindOf(c), T = TYPES[k];
      if (!T.green || T.schiva || !verdeOk(s, p, c)) return;
      var tryM = function (m) { if (!usaError(s, p, m)) out.push(m); };
      if (k === 'ballerina' || k === 'carovana') targets.forEach(function (t) {
        tryM({ type: 'usa', c: c, target: t, pick: 'hand' });
        (s.table[t] || []).forEach(function (x) { tryM({ type: 'usa', c: c, target: t, pick: x }); });
      });
      else if (k === 'fiasca' || k === 'cannoncino' || k === 'staffetta') tryM({ type: 'usa', c: c });
      else targets.forEach(function (t) { tryM({ type: 'usa', c: c, target: t }); });
    });
    return out;
  }
  function legalMoves(s, p) {
    var out = [];
    if (!s || s.status !== 'playing' || !s.alive[p]) return out;
    if (s.phase === 'scelta') return inScelta(s, p) ? s.offerta[p].map(function (c) { return { type: 'personaggio', c: c }; }) : out;
    var P = s.prompt;
    if (P) {
      if (P.s !== p) return out;
      var h = s.hand[p];
      switch (P.kind) {
        case 'dodge': { out.push({ type: 'answer', pass: true }); var dc = dodgeCards(s, p); if (dc.length >= P.need) out.push({ type: 'answer', cards: dc.slice(0, P.need) }); break; }
        case 'bisonti': case 'duel': out.push({ type: 'answer', pass: true }); bangCards(s, p).forEach(function (c) { out.push({ type: 'answer', cards: [c] }); }); break;
        case 'dying': {
          out.push({ type: 'answer', pass: true });
          var beers = aliveCount(s) > 2 ? h.filter(function (c) { return kindOf(c) === 'borraccia'; }) : [];
          if (beers.length >= P.need) out.push({ type: 'answer', beer: beers.slice(0, P.need) });
          if (charOf(s, p) === 'erbetta') {
            var rest = h.filter(function (c) { return beers.indexOf(c) < 0; }), b = Math.min(beers.length, P.need), need = (P.need - b) * 2;
            if (rest.length >= need) out.push({ type: 'answer', beer: beers.slice(0, b), sid: rest.slice(0, need) });
          }
          break;
        }
        case 'store': P.opts.forEach(function (c) { out.push({ type: 'answer', pick: c }); }); break;
        case 'discard': out.push({ type: 'answer', cards: h.slice(0, P.n) }); out.push({ type: 'answer', cards: h.slice(h.length - P.n) }); break;
        case 'lesta': out.push({ type: 'answer', target: -1 }); P.opts.forEach(function (t) { out.push({ type: 'answer', target: t }); }); break;
        case 'raccatta': out.push({ type: 'answer', yes: true }, { type: 'answer', yes: false }); break;
        case 'veggente': P.opts.forEach(function (c) { out.push({ type: 'answer', pick: c }); }); break;
        case 'uncino': out.push({ type: 'answer', pick: null }); P.opts.forEach(function (c) { out.push({ type: 'answer', pick: c }); }); break;
        case 'camaleonte': P.opts.forEach(function (c) { out.push({ type: 'answer', pick: c }); }); break;
      }
      return out;
    }
    if (nextActor(s) !== p) return out;
    s.hand[p].forEach(function (c) { out = out.concat(playOptions(s, p, c)); });
    if (charOf(s, p) === 'erbetta' && s.hp[p] < s.max[p] && s.hand[p].length >= 2) out.push({ type: 'heal', cards: s.hand[p].slice(0, 2) });
    out = out.concat(usaOptions(s, p));
    var tryA = function (m) { if (!validate(s, p, m)) out.push(m); };
    tryA({ type: 'baratto' });
    s.hand[p].forEach(function (c) { if (TYPES[kindOf(c)].blue) tryA({ type: 'baule', c: c }); });
    if (s.hand[p].length >= 2) aliveList(s).forEach(function (t) { if (t !== p) tryA({ type: 'doc', cards: s.hand[p].slice(0, 2), target: t }); });
    out.push({ type: 'end' });
    return out;
  }

  var api = {
    TYPES: TYPES, META: META, ALL: ALL, CHARS: CHARS, CHAR: CHAR, ROLES: ROLES, ROLES_BY_N: ROLES_BY_N, FORZA: FORZA,
    FR: FR, CHARS_FR: CHARS_FR, ESPANSIONI: ESPANSIONI, espansione: espansione, maxGiocatori: maxGiocatori, MAX_ESPANSIONE: MAX_ESPANSIONE,
    inGioco: inGioco, verdeOk: verdeOk, schivaVerde: schivaVerde, immune: immune, bersagliBaruffa: bersagliBaruffa, usaError: usaError, docError: docError,
    usaOptions: usaOptions, limiteMano: limiteMano, spento: spento,
    opzioni: opzioni, inScelta: inScelta,
    info: info, kindOf: kindOf, typeOf: typeOf, rankNum: rankNum, isRed: isRed,
    charOf: charOf, tableCard: tableCard, weaponOf: weaponOf, reach: reach, unlimited: unlimited, dist: dist, seatDist: seatDist,
    aliveList: aliveList, aliveCount: aliveCount, nextAlive: nextAlive, asBang: asBang, asDodge: asDodge,
    bangCards: bangCards, dodgeCards: dodgeCards, maxHeal: maxHeal, playError: playError, playOptions: playOptions,
    newGame: newGame, startGame: startGame, startLocal: startLocal, startBots: startBots, rematch: rematch, join: join,
    addBot: addBot, removeBot: removeBot, seatOf: seatOf, addSeatKey: addSeatKey,
    validate: validate, act: act, nextActor: nextActor, waitingFor: waitingFor, legalMoves: legalMoves, clone: clone,
    randInt: randInt, shuffle: shuffle, _setRng: function (f) { rng = f; },
    MIN_PLAYERS: MIN_PLAYERS, MAX_PLAYERS: MAX_PLAYERS
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Polvere = api;
})(typeof window !== 'undefined' ? window : this);
