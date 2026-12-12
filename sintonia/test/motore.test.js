// Prove del motore di Sintonia: node sintonia/test/motore.test.js
'use strict';
const assert = require('assert');
const K = require('../motore.js');
let prove = 0;
function prova(nome, f) { f(); prove++; }
function ok(r) { assert(r.ok, r.error); return r.state; }
function tavolo(n) { let s = K.nuova({ id: 'abc234', ora: 1 }); for (let i = 0; i < n; i++) s = K.entra(s, 'd:' + i, { nome: 'G' + i }).state; return s; }
// mette il bersaglio dove serve alla prova
function bersaglio(s, T) { s = K.clone(s); s.bersaglio = T; return s; }
function giro(s, dial, lato) {
  const psy = s.psy;
  s = ok(K.azione(s, psy, { type: 'indizio', testo: '  un indizio  ' }));
  const team = K.waitingFor(s)[0];
  s = ok(K.azione(s, team, { type: 'manopola', a: dial }));
  if (s.fase === 'lato') s = ok(K.azione(s, K.waitingFor(s)[0], { type: 'lato', v: lato }));
  return s;
}

prova('fasce di punteggio', () => {
  assert.strictEqual(K.puntiDi(90, 90), 4); assert.strictEqual(K.puntiDi(93.5, 90), 4); assert.strictEqual(K.puntiDi(94, 90), 3);
  assert.strictEqual(K.puntiDi(100.5, 90), 3); assert.strictEqual(K.puntiDi(101, 90), 2); assert.strictEqual(K.puntiDi(107.5, 90), 2); assert.strictEqual(K.puntiDi(108, 90), 0);
  assert(K.CARTE.length >= 100 && new Set(K.CARTE.map(c => c.join('|'))).size === K.CARTE.length, 'carte senza doppioni');
});

prova('squadre e inizio', () => {
  let s = tavolo(5);
  assert.deepStrictEqual(s.squadre, [0, 1, 0, 1, 0]);
  assert.strictEqual(K.modoEffettivo(s), 'squadre');
  s = ok(K.azione(s, 3, { type: 'squadra' }));          // G3 passa con gli Arancio: 4 contro 1
  assert.strictEqual(K.azione(s, 0, { type: 'inizia' }).ok, false, 'a squadre servono 2 per parte');
  s = ok(K.azione(s, 3, { type: 'squadra' }));
  assert.strictEqual(K.azione(s, 2, { type: 'inizia' }).ok, false, 'solo il capo avvia');
  s = ok(K.azione(s, 0, { type: 'inizia' }, 10));
  assert.strictEqual(s.fase, 'indizio');
  assert.deepStrictEqual(s.punti.slice().sort(), [0, 1], 'chi gioca per prima parte da 0, l\'altra da 1');
  assert.strictEqual(s.punti[s.turno], 0);
  assert.strictEqual(s.squadre[s.psy], s.turno, 'il sensitivo è della squadra di turno');
  assert.strictEqual(tavolo(3).opz.modo, 'auto'); assert.strictEqual(K.modoEffettivo(tavolo(3)), 'insieme');
});

prova('un turno: manopola, lato, punti', () => {
  let s = ok(K.azione(tavolo(4), 0, { type: 'inizia' }));
  s = bersaglio(s, 60);
  const att = s.turno, alt = 1 - att, psy = s.psy;
  const altro = K.membri(s, alt).find(p => p !== s.host), compagno = K.membri(s, att).find(p => p !== psy);
  assert.strictEqual(K.azione(s, compagno, { type: 'indizio' }).ok, false, 'l\'indizio lo dà il sensitivo');
  s = ok(K.azione(s, psy, { type: 'carta', i: 1 }));
  assert.strictEqual(s.carta, s.scelta[1]);
  s = ok(K.azione(s, psy, { type: 'indizio', testo: '  il   Polo Nord ' }));
  assert.strictEqual(s.indizio, 'il Polo Nord');
  assert.strictEqual(K.azione(s, psy, { type: 'manopola', a: 50 }).ok, false, 'il sensitivo non tocca la manopola');
  assert.strictEqual(K.azione(s, altro, { type: 'manopola', a: 50 }).ok, false, 'l\'altra squadra non tocca la manopola');
  assert.strictEqual(K.azione(s, compagno, { type: 'manopola', a: 200 }).ok, false);
  s = ok(K.azione(s, compagno, { type: 'manopola', a: 66 }));
  assert.strictEqual(s.fase, 'lato');
  assert.strictEqual(K.azione(s, compagno, { type: 'lato', v: 'sx' }).ok, false, 'il lato lo sceglie l\'altra squadra');
  const prima = s.punti.slice();
  s = ok(K.azione(s, altro, { type: 'lato', v: 'sx' }));
  assert.strictEqual(s.fase, 'svela');
  assert.strictEqual(s.esito.punti, 3);
  assert.strictEqual(s.esito.latoOk, true);
  assert.strictEqual(s.punti[att], prima[att] + 3); assert.strictEqual(s.punti[alt], prima[alt] + 1);
  assert.strictEqual(K.azione(s, altro, { type: 'avanti' }).ok, false, 'va avanti il sensitivo o il capo');
  s = ok(K.azione(s, psy, { type: 'avanti' }));
  assert.strictEqual(s.turno, alt, 'poi tocca all\'altra squadra');
  assert.notStrictEqual(s.psy, psy);
});

prova('nel centro: niente punto per il lato', () => {
  let s = bersaglio(ok(K.azione(tavolo(4), 0, { type: 'inizia' })), 120);
  const att = s.turno, alt = 1 - att, prima = s.punti.slice();
  s = giro(s, 121, 'sx');
  assert.strictEqual(s.esito.punti, 4); assert.strictEqual(s.esito.latoOk, false);
  assert.strictEqual(s.punti[alt], prima[alt]);
});

prova('recupero: 4 punti e ancora indietro, si rigioca', () => {
  let s = ok(K.azione(tavolo(4), 0, { type: 'inizia' }));
  const att = s.turno, alt = 1 - att;
  s = K.clone(s); s.punti[att] = 2; s.punti[alt] = 8; s.bersaglio = 40;
  s = giro(s, 40, 'dx');
  s = ok(K.azione(s, s.host, { type: 'avanti' }));
  assert.strictEqual(s.turno, att, 'stessa squadra');
  s = K.clone(s); s.punti[att] = 3; s.punti[alt] = 2; s.bersaglio = 40;
  s = giro(s, 40, 'dx');
  s = ok(K.azione(s, s.host, { type: 'avanti' }));
  assert.strictEqual(s.turno, alt, 'davanti: il turno passa');
});

prova('fine a 10, pari e spareggio', () => {
  let s = ok(K.azione(tavolo(4), 0, { type: 'inizia' }));
  let att = s.turno, alt = 1 - att;
  s = K.clone(s); s.punti[att] = 7; s.punti[alt] = 11; s.bersaglio = 150;
  s = giro(s, 150, 'sx');         // 7+4 = 11 pari
  s = ok(K.azione(s, s.host, { type: 'avanti' }));
  assert.strictEqual(s.status, 'playing'); assert.deepStrictEqual(s.spareggio, { punti: [0, 0], turni: 0 });
  // spareggio: la prima squadra fa 2, l'altra azzecca il lato (1); poi l'altra fa 0 e la prima azzecca il lato (1)
  const a1 = s.turno; s = bersaglio(s, 100); s = giro(s, 110, 'sx');
  s = ok(K.azione(s, s.host, { type: 'avanti' }));
  assert.strictEqual(s.turno, 1 - a1);
  s = bersaglio(s, 20); s = giro(s, 90, 'sx');
  s = ok(K.azione(s, s.host, { type: 'avanti' }));
  assert.strictEqual(s.status, 'gameOver');
  assert.deepStrictEqual(s.result.winners, K.membri(s, a1));
  // e senza pari: vince chi è più avanti
  s = ok(K.azione(tavolo(4), 0, { type: 'inizia' }));
  att = s.turno; alt = 1 - att;
  s = K.clone(s); s.punti[att] = 9; s.punti[alt] = 3; s.bersaglio = 30;
  s = giro(s, 45, 'sx');
  s = ok(K.azione(s, s.host, { type: 'avanti' }));
  assert.strictEqual(s.status, 'gameOver'); assert.deepStrictEqual(s.result.winners, K.membri(s, att));
  const z = ok(K.azione(s, 0, { type: 'ancora' }));
  assert.strictEqual(z.status, 'waiting'); assert.deepStrictEqual(z.squadre, s.squadre);
});

prova('tutti insieme: 7 carte, il centro vale 3 e una carta in più', () => {
  let s = ok(K.azione(tavolo(3), 0, { type: 'inizia' }));
  assert.strictEqual(s.opz.modo, 'insieme'); assert.strictEqual(s.coop.restano, 7);
  s = bersaglio(s, 90); s = giro(s, 90);
  assert.strictEqual(s.fase, 'svela', 'niente sinistra/destra');
  assert.strictEqual(s.esito.punti, 3); assert.strictEqual(s.esito.extra, true);
  assert.strictEqual(s.coop.restano, 7); assert.strictEqual(s.coop.tot, 3);
  const giocato = new Set([s.psy]);
  for (let i = 0; i < 8; i++) {
    s = ok(K.azione(s, s.host, { type: 'avanti' }));
    if (s.status !== 'playing') break;
    giocato.add(s.psy);
    s = bersaglio(s, 30); s = giro(s, 37);
  }
  assert.strictEqual(s.status, 'gameOver'); assert.strictEqual(s.coop.tot, 3 + 7 * 3);
  assert.strictEqual(giocato.size, 3, 'il sensitivo gira tra tutti');
  assert.deepStrictEqual(s.result.winners, [0, 1, 2]);
  assert.strictEqual(K.giudizio(24), 'Telepatia pura'); assert.strictEqual(K.giudizio(2), 'Frequenze disturbate');
});

prova('il capo passa la mano al prossimo sensitivo', () => {
  let s = ok(K.azione(tavolo(6), 0, { type: 'inizia' }));
  const r = s.round, psy = s.psy;
  s = ok(K.azione(s, s.host, { type: 'salta' }));
  assert.strictEqual(s.round, r); assert.notStrictEqual(s.psy, psy); assert.strictEqual(s.squadre[s.psy], s.turno);
});

prova('partite a caso', () => {
  for (let g = 0; g < 300; g++) {
    const n = 2 + (g % 11);
    let s = ok(K.azione(tavolo(n), 0, { type: 'inizia' })), passi = 0;
    while (s.status === 'playing' && passi++ < 3000) {
      const chi = K.waitingFor(s), p = chi[Math.floor(Math.random() * chi.length)];
      if (s.fase === 'indizio') s = ok(K.azione(s, p, { type: 'indizio', testo: 'x' }));
      else if (s.fase === 'manopola') s = ok(K.azione(s, p, { type: 'manopola', a: Math.random() * 180 }));
      else if (s.fase === 'lato') s = ok(K.azione(s, p, { type: 'lato', v: Math.random() < .5 ? 'sx' : 'dx' }));
      else s = ok(K.azione(s, -1, { type: 'avanti' }));
    }
    assert.strictEqual(s.status, 'gameOver', 'partita ' + g);
    if (!K.insieme(s)) assert(Math.max(...s.punti) >= K.META);
  }
});

console.log('OK: ' + prove + ' prove del motore di Sintonia');
