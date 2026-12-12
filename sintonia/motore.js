/* Sintonia: una manopola tra due opposti, sulla TV coi telefoni (lib/tv.js). Regole come Wavelength.
   A squadre (almeno 2 per squadra): a turno una squadra ha il sensitivo, che vede sul telefono dove sta il bersaglio
   su uno spettro tra due opposti (sceglie uno dei due lati della carta) e dà un indizio. La sua squadra gira la
   manopola (chiunque, dal telefono) e conferma; l'altra squadra dice se il centro del bersaglio sta a sinistra o a
   destra della manopola. Si scopre il bersaglio: 4, 3 o 2 punti alla squadra secondo la fascia, 0 fuori; 1 punto
   all'altra squadra se ha indovinato il lato, ma non se la manopola è nel centro (4 punti). Chi gioca per prima
   parte da 0, l'altra da 1. Se una squadra fa 4 punti ed è ancora indietro, gioca di nuovo (recupero). Si vince
   arrivando a 10 col punteggio più alto; se si arriva pari, un turno a testa di spareggio finché qualcuno è avanti.
   Tutti insieme (anche in 2 o 3): 7 carte, niente sinistra/destra, il centro vale 3 punti ma fa pescare una carta in
   più; alla fine il punteggio dice quanto siete in sintonia.
   La manopola va da 0 (tutto a sinistra) a 180 gradi (tutto a destra); il bersaglio è a fasce di 7 gradi: 2-3-4-3-2. */
(function (root) {
  'use strict';
  var APP = 'sintonia', MIN = 2, MAX = 12, META = 10, FASCIA = 7, CARTE_INSIEME = 7;
  var SQUADRE = [{ nome: 'Arancio', col: '#f0a04b' }, { nome: 'Azzurra', col: '#6b9fd8' }];

  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function seatOf(s, k) { for (var i = 0; i < s.seats.length; i++) if (s.seats[i].key === k) return i; return -1; }
  function caso(n) { return Math.floor(Math.random() * n); }
  function mescola(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = caso(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function puntiDi(dial, T) { var d = Math.abs(dial - T); return d <= FASCIA / 2 ? 4 : d <= FASCIA * 1.5 ? 3 : d <= FASCIA * 2.5 ? 2 : 0; }
  function membri(s, sq) { var o = []; s.seats.forEach(function (g, p) { if (s.squadre[p] === sq) o.push(p); }); return o; }
  function insieme(s) { return s.opz.modo === 'insieme'; }

  function nuova(o) {
    o = o || {};
    return { app: APP, id: o.id || '', v: 0, status: 'waiting', seats: [], host: -1, createdAt: o.ora || Date.now(), opz: { modo: 'auto' },
      squadre: [], punti: [0, 0], turno: 0, giroPsy: [0, 0], psy: -1, fase: '', round: 0, mazzo: [], scelta: [], carta: -1, lato: 0,
      bersaglio: 90, indizio: '', dial: 90, latoGuess: null, esito: null, coop: null, spareggio: null, result: null };
  }
  function modoEffettivo(s) { return s.opz.modo === 'auto' ? (s.seats.length >= 4 ? 'squadre' : 'insieme') : s.opz.modo; }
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
  // un turno nuovo: il sensitivo della squadra di turno, due spettri tra cui scegliere, il bersaglio
  function nuovoTurno(s) {
    var gruppo = insieme(s) ? s.seats.map(function (g, p) { return p; }) : membri(s, s.turno);
    var g = insieme(s) ? 0 : s.turno;
    s.psy = gruppo[s.giroPsy[g] % gruppo.length];
    s.giroPsy[g]++;
    if (s.mazzo.length < 2) s.mazzo = mescola(CARTE.map(function (x, i) { return i; }));
    s.scelta = [s.mazzo.pop(), s.mazzo.pop()];
    s.carta = s.scelta[0]; s.lato = 0;
    s.bersaglio = 5 + Math.round(Math.random() * 340) / 2;
    s.indizio = ''; s.dial = 90; s.latoGuess = null; s.esito = null;
    s.round++; s.fase = 'indizio';
  }
  function inizia(s, ora) {
    s.opz.modo = modoEffettivo(s);
    s.status = 'playing'; s.createdAt = ora; s.round = 0; s.giroPsy = [0, 0]; s.mazzo = []; s.result = null; s.spareggio = null;
    if (insieme(s)) { s.coop = { restano: CARTE_INSIEME, tot: 0, extra: 0 }; s.punti = [0, 0]; s.turno = 0; }
    else { s.coop = null; s.turno = caso(2); s.punti = [0, 0]; s.punti[1 - s.turno] = 1; }
    nuovoTurno(s);
  }
  function chiudi(s, vincitori) {
    s.status = 'gameOver'; s.fase = 'fine';
    s.result = { winners: vincitori };
  }
  // dopo lo svelamento: chi gioca adesso, o è finita?
  function prossimo(s) {
    var e = s.esito;
    if (insieme(s)) {
      if (s.coop.restano <= 0) { chiudi(s, s.coop.tot >= 16 ? s.seats.map(function (g, p) { return p; }) : []); return; }
      nuovoTurno(s); return;
    }
    var att = s.turno, alt = 1 - att;
    if (s.spareggio) {
      s.spareggio.turni++;
      if (s.spareggio.turni >= 2) {
        var sp = s.spareggio.punti;
        if (sp[0] !== sp[1]) { chiudi(s, membri(s, sp[0] > sp[1] ? 0 : 1)); return; }
        s.spareggio = { punti: [0, 0], turni: 0 };
      }
      s.turno = alt; nuovoTurno(s); return;
    }
    if (s.punti[0] >= META || s.punti[1] >= META) {
      if (s.punti[0] !== s.punti[1]) { chiudi(s, membri(s, s.punti[0] > s.punti[1] ? 0 : 1)); return; }
      s.spareggio = { punti: [0, 0], turni: 0 };
      s.turno = alt; nuovoTurno(s); return;
    }
    // recupero: 4 punti e ancora indietro, si rigioca
    if (!(e.punti === 4 && s.punti[att] < s.punti[alt])) s.turno = alt;
    nuovoTurno(s);
  }
  function svela(s) {
    var T = s.bersaglio, p = puntiDi(s.dial, T), e = { punti: p, T: T, dial: s.dial, lato: s.latoGuess, latoOk: false, extra: false };
    if (insieme(s)) {
      if (p === 4) { e.punti = 3; e.extra = true; s.coop.restano++; s.coop.extra++; }
      s.coop.tot += e.punti; s.coop.restano--;
    } else {
      var att = s.turno, alt = 1 - att;
      s.punti[att] += p;
      var giusto = T < s.dial ? 'sx' : T > s.dial ? 'dx' : null;
      e.latoOk = p !== 4 && !!giusto && s.latoGuess === giusto;
      if (e.latoOk) s.punti[alt] += 1;
      if (s.spareggio) { s.spareggio.punti[att] += p; if (e.latoOk) s.spareggio.punti[alt] += 1; }
    }
    s.esito = e; s.fase = 'svela';
  }

  function azione(s0, p, m, ora) {
    var s = clone(s0), t = m && m.type, capo = p === s.host;
    if (typeof ora !== 'number') ora = Date.now();
    if (t === 'opz') {
      if (s.status !== 'waiting' || !capo) return { ok: false, error: 'Le opzioni le sceglie il capo prima di cominciare.' };
      if (['auto', 'squadre', 'insieme'].indexOf(m.modo) >= 0) s.opz.modo = m.modo;
      return { ok: true, state: s };
    }
    if (t === 'squadra') {
      if (s.status !== 'waiting' || p < 0) return { ok: false, error: 'Le squadre si fanno prima di cominciare.' };
      var chi = m.p != null && capo ? +m.p : p;
      if (!(chi >= 0 && chi < s.seats.length)) return { ok: false, error: 'Giocatore sconosciuto.' };
      s.squadre[chi] = 1 - s.squadre[chi];
      return { ok: true, state: s };
    }
    if (t === 'mescola') {
      if (s.status !== 'waiting' || !capo) return { ok: false, error: 'Le squadre le mescola il capo.' };
      var ord = mescola(s.seats.map(function (g, i) { return i; }));
      ord.forEach(function (q, i) { s.squadre[q] = i % 2; });
      return { ok: true, state: s };
    }
    if (t === 'esci') {
      if (s.status !== 'waiting' || p < 0) return { ok: false, error: 'A partita cominciata non si esce.' };
      s.seats.splice(p, 1); s.squadre.splice(p, 1);
      s.host = s.seats.length ? (p === s.host ? 0 : (s.host > p ? s.host - 1 : s.host)) : -1;
      return { ok: true, state: s };
    }
    if (t === 'inizia') {
      if (s.status !== 'waiting') return { ok: false, error: 'La partita è già cominciata.' };
      if (!capo) return { ok: false, error: 'La partita la avvia il capo.' };
      if (s.seats.length < MIN) return { ok: false, error: 'Servono almeno ' + MIN + ' giocatori.' };
      if (modoEffettivo(s) === 'squadre' && (membri(s, 0).length < 2 || membri(s, 1).length < 2)) return { ok: false, error: 'A squadre servono almeno 2 giocatori per squadra.' };
      inizia(s, ora);
      return { ok: true, state: s };
    }
    if (t === 'ancora') {
      if (s.status !== 'gameOver') return { ok: false, error: 'La partita non è finita.' };
      if (!capo && p !== -1) return { ok: false, error: 'La rivincita la decide il capo.' };
      var z = nuova({ id: s.id, ora: ora });
      z.seats = s.seats; z.host = s.host; z.squadre = s.squadre; z.opz = { modo: s.opz.modo }; z.ack = s.ack; z.errori = s.errori; z.v = s.v;
      return { ok: true, state: z };
    }
    if (s.status !== 'playing') return { ok: false, error: 'Non si sta giocando.' };
    var mia = insieme(s) ? true : s.squadre[p] === s.turno;
    if (t === 'carta') {
      if (s.fase !== 'indizio' || p !== s.psy) return { ok: false, error: 'La carta la sceglie il sensitivo.' };
      var i = +m.i;
      if (!(i === 0 || i === 1)) return { ok: false, error: 'Carta sconosciuta.' };
      s.carta = s.scelta[i]; s.lato = 0;
      return { ok: true, state: s };
    }
    if (t === 'indizio') {
      if (s.fase !== 'indizio' || p !== s.psy) return { ok: false, error: 'L\'indizio lo dà il sensitivo.' };
      s.indizio = String(m.testo == null ? '' : m.testo).replace(/\s+/g, ' ').trim().slice(0, 60);
      s.fase = 'manopola';
      return { ok: true, state: s };
    }
    if (t === 'salta') {
      if (s.fase !== 'indizio' || (!capo && p !== s.psy && p !== -1)) return { ok: false, error: 'Può passare la mano il sensitivo o il capo.' };
      s.round--;          // stesso turno, con il prossimo sensitivo della squadra e una carta nuova
      nuovoTurno(s);
      return { ok: true, state: s };
    }
    if (t === 'manopola') {
      if (s.fase !== 'manopola') return { ok: false, error: 'Adesso non si gira la manopola.' };
      if (!mia || p === s.psy) return { ok: false, error: p === s.psy ? 'Il sensitivo non tocca la manopola!' : 'La manopola la gira l\'altra squadra.' };
      var a = +m.a;
      if (!(a >= 0 && a <= 180)) return { ok: false, error: 'Posizione impossibile.' };
      s.dial = Math.round(a * 10) / 10;
      if (insieme(s)) svela(s); else s.fase = 'lato';
      return { ok: true, state: s };
    }
    if (t === 'lato') {
      if (s.fase !== 'lato') return { ok: false, error: 'Adesso non si sceglie il lato.' };
      if (mia) return { ok: false, error: 'Il lato lo sceglie l\'altra squadra.' };
      if (m.v !== 'sx' && m.v !== 'dx') return { ok: false, error: 'Sinistra o destra?' };
      s.latoGuess = m.v;
      svela(s);
      return { ok: true, state: s };
    }
    if (t === 'avanti') {
      if (s.fase !== 'svela') return { ok: false, error: 'Prima si scopre il bersaglio.' };
      if (!capo && p !== s.psy && p !== -1) return { ok: false, error: 'Va avanti il sensitivo o il capo.' };
      prossimo(s);
      return { ok: true, state: s };
    }
    return { ok: false, error: 'Mossa sconosciuta.' };
  }
  function waitingFor(s) {
    if (s.status !== 'playing') return [];
    var tutti = s.seats.map(function (g, p) { return p; });
    if (s.fase === 'indizio') return [s.psy];
    if (s.fase === 'manopola') return tutti.filter(function (p) { return p !== s.psy && (insieme(s) || s.squadre[p] === s.turno); });
    if (s.fase === 'lato') return tutti.filter(function (p) { return s.squadre[p] !== s.turno; });
    if (s.fase === 'svela') return [s.psy];
    return [];
  }
  function giudizio(tot) {
    return tot <= 3 ? 'Frequenze disturbate' : tot <= 6 ? 'Qualche interferenza' : tot <= 9 ? 'Vi state accordando' : tot <= 12 ? 'Niente male!' :
      tot <= 15 ? 'Quasi in sintonia' : tot <= 18 ? 'Ce l\'avete fatta!' : tot <= 21 ? 'Sulla stessa lunghezza d\'onda' : 'Telepatia pura';
  }

  // le carte: due opposti per lato, scritte da noi
  var CARTE = [
    ['Freddo', 'Caldo'], ['Inutile', 'Utile'], ['Sopravvalutato', 'Sottovalutato'], ['Brutto', 'Bello'], ['Noioso', 'Divertente'], ['Facile', 'Difficile'],
    ['Cibo da colazione', 'Cibo da cena'], ['Economico', 'Costoso'], ['Moda passeggera', 'Classico senza tempo'], ['Da bambini', 'Da adulti'], ['Rilassante', 'Stressante'],
    ['Silenzioso', 'Rumoroso'], ['Antico', 'Moderno'], ['Salato', 'Dolce'], ['Lento', 'Veloce'], ['Piccolo', 'Enorme'], ['Sano', 'Malsano'], ['Raro', 'Comune'],
    ['Romantico', 'Per niente romantico'], ['Da fare d\'estate', 'Da fare d\'inverno'], ['Morbido', 'Duro'], ['Puzza', 'Profuma'], ['Pericoloso', 'Sicuro'],
    ['Animale da compagnia', 'Animale selvatico'], ['Talento', 'Fortuna'], ['Lavoro facile', 'Lavoro difficile'], ['Superpotere scarso', 'Superpotere fortissimo'],
    ['Film da ridere', 'Film da piangere'], ['Da città', 'Da campagna'], ['Eroe', 'Cattivo'], ['Cosa da nerd', 'Cosa da sportivi'], ['Ordinato', 'Disordinato'],
    ['Vecchio stile', 'All\'ultima moda'], ['Si mangia con le mani', 'Si mangia con le posate'], ['Spreco di tempo', 'Tempo ben speso'], ['Pigro', 'Instancabile'],
    ['Scuro', 'Luminoso'], ['Leggero', 'Pesante'], ['Gusto da odiare', 'Gusto da amare'], ['Da vedere una volta', 'Da rivedere mille volte'], ['Banale', 'Strano'],
    ['Liscio', 'Ruvido'], ['Tranquillo', 'Avventuroso'], ['Regalo brutto', 'Regalo bellissimo'], ['Dimenticabile', 'Indimenticabile'], ['Vacanza da sogno', 'Vacanza da incubo'],
    ['Sport facile', 'Sport difficile'], ['Bagnato', 'Asciutto'], ['Fragile', 'Indistruttibile'], ['Cosa da nonni', 'Cosa da ragazzi'], ['Serio', 'Ridicolo'],
    ['Profumo buono', 'Profumo cattivo'], ['Mestiere noioso', 'Mestiere avventuroso'], ['Poco famoso', 'Famosissimo'], ['Salutare', 'Goloso'], ['Ingrediente segreto', 'Ingrediente ovvio'],
    ['Scomodo', 'Comodo'], ['Fuori moda', 'Di moda'], ['Mattina presto', 'Notte fonda'], ['Elegante', 'Trasandato'], ['Calmo', 'Nervoso'], ['Rischio piccolo', 'Rischio grande'],
    ['Si fa da soli', 'Si fa in compagnia'], ['Opinione impopolare', 'Opinione popolare'], ['Peggior compagno di viaggio', 'Miglior compagno di viaggio'],
    ['Cattiva abitudine', 'Buona abitudine'], ['Natura', 'Tecnologia'], ['Animale tenero', 'Animale spaventoso'], ['Vicino', 'Lontano'], ['Semplice', 'Complicato'],
    ['Gioco da tavolo leggero', 'Gioco da tavolo impegnativo'], ['Da evitare', 'Da provare'], ['Superstizione assurda', 'Superstizione sensata'], ['Fantasia', 'Realtà'],
    ['Peggior pizza', 'Miglior pizza'], ['Chiacchierone', 'Taciturno'], ['Infanzia', 'Vecchiaia'], ['Sotto terra', 'In cielo'], ['Si ripara', 'Si butta'],
    ['Odore di casa', 'Odore di ospedale'], ['Cosa da italiani', 'Cosa da stranieri'], ['Colazione triste', 'Colazione da re'], ['Sciocco', 'Geniale'],
    ['Abbraccio', 'Stretta di mano'], ['Caos', 'Ordine'], ['Cosa che fa paura', 'Cosa che fa ridere'], ['Pianta facile', 'Pianta difficile'], ['Vestito estivo', 'Vestito invernale'],
    ['Musica per ballare', 'Musica per dormire'], ['Cartone animato per piccoli', 'Cartone animato per grandi'], ['Spuntino leggero', 'Pasto abbondante'],
    ['Tradizionale', 'Innovativo'], ['Cosa da fare il lunedì', 'Cosa da fare il sabato'], ['Animale lento', 'Animale veloce'], ['Peggior superpotere', 'Miglior superpotere'],
    ['Faticoso', 'Riposante'], ['Senza senso', 'Pieno di senso'], ['Hobby economico', 'Hobby costoso'], ['Parola brutta', 'Parola bella'], ['Normale', 'Bizzarro'],
    ['Frutta', 'Verdura'], ['Sale', 'Pepe'], ['Cane', 'Gatto'], ['Mare', 'Montagna'], ['Penna', 'Matita'], ['Treno', 'Aereo'], ['Libro', 'Film'],
    ['Pessimo nome per un gatto', 'Ottimo nome per un gatto'], ['Pessimo primo appuntamento', 'Ottimo primo appuntamento'], ['Insalata', 'Dolce al cucchiaio'],
    ['Robusto', 'Delicato'], ['Pratico', 'Bello da vedere'], ['Amico vero', 'Conoscente'], ['Profondo', 'Superficiale'], ['Stagione peggiore', 'Stagione migliore'],
    ['Cosa da tenere segreta', 'Cosa da raccontare a tutti'], ['Mai visto', 'Visto mille volte'], ['Fila corta', 'Fila lunghissima'], ['Da non toccare', 'Da accarezzare']];

  var K = { APP: APP, MIN: MIN, MAX: MAX, META: META, FASCIA: FASCIA, CARTE: CARTE, SQUADRE: SQUADRE, CARTE_INSIEME: CARTE_INSIEME,
    nuova: nuova, entra: entra, azione: azione, seatOf: seatOf, waitingFor: waitingFor, nextActor: function (s) { return waitingFor(s)[0]; },
    puntiDi: puntiDi, membri: membri, modoEffettivo: modoEffettivo, insieme: insieme, giudizio: giudizio, clone: clone };
  root.Sintonia = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})(typeof window !== 'undefined' ? window : globalThis);
