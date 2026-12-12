// Prove del motore di Agenti: node agenti/test/motore.test.js
'use strict';
const assert = require('assert');
const K = require('../motore.js');
let prove = 0;
function prova(nome, f) { f(); prove++; }
function ok(r) { assert(r.ok, r.error); return r.state; }
function tavolo(n) { let s = K.nuova({ id: 'abc234', ora: 1 }); for (let i = 0; i < n; i++) s = K.entra(s, 'd:' + i, { nome: 'G' + i }).state; return s; }
// la prima parola coperta di un certo tipo
function trova(s, cosa) { return s.chiave.findIndex((k, i) => k === cosa && !s.scoperte[i]); }
function agente(s, sq) { return K.membri(s, sq).find(p => p !== s.capi[sq]); }

prova('le parole', () => {
  assert(K.PAROLE.length >= 250, 'abbastanza parole: ' + K.PAROLE.length);
  assert.strictEqual(new Set(K.PAROLE).size, K.PAROLE.length, 'niente doppioni');
  K.PAROLE.forEach(w => assert(/^[A-Z]{1,14}$/.test(w), w));
});

prova('squadre, capi e chiave', () => {
  let s = tavolo(5);
  assert.deepStrictEqual(s.squadre, [0, 1, 0, 1, 0]);
  s = ok(K.azione(s, 2, { type: 'faccioCapo' }));
  assert.strictEqual(s.capi[0], 2);
  s = ok(K.azione(s, 3, { type: 'squadra' }));            // G3 con le Volpi: i Gufi restano in uno
  assert.strictEqual(K.azione(s, 0, { type: 'inizia' }).ok, false);
  s = ok(K.azione(s, 3, { type: 'squadra' }));
  s = ok(K.azione(s, 0, { type: 'inizia' }, 5));
  assert.strictEqual(s.capi[0], 2, 'il capo scelto resta');
  assert.strictEqual(s.capi[1], 1, 'l\'altro capo è il primo della squadra');
  assert.strictEqual(s.parole.length, 25); assert.strictEqual(new Set(s.parole).size, 25);
  const conta = k => s.chiave.filter(x => x === k).length;
  assert.strictEqual(conta(s.inizia), 9); assert.strictEqual(conta(1 - s.inizia), 8); assert.strictEqual(conta(2), 7); assert.strictEqual(conta(3), 1);
  assert.strictEqual(s.turno, s.inizia); assert.strictEqual(s.fase, 'indizio');
  assert.deepStrictEqual(K.waitingFor(s), [s.capi[s.turno]]);
});

prova('l\'indizio', () => {
  let s = ok(K.azione(tavolo(4), 0, { type: 'inizia' }));
  const capo = s.capi[s.turno], ag = agente(s, s.turno);
  assert.strictEqual(K.azione(s, ag, { type: 'indizio', p: 'ciao', n: 1 }).ok, false, 'l\'indizio lo dà il capo');
  s = K.clone(s); s.parole[0] = 'GATTO'; s.parole[1] = 'MARE';
  assert.strictEqual(K.azione(s, capo, { type: 'indizio', p: 'gatto', n: 1 }).ok, false, 'parola sul tavolo');
  assert.strictEqual(K.azione(s, capo, { type: 'indizio', p: 'Gattino', n: 1 }).ok, false, 'stessa radice');
  assert.strictEqual(K.azione(s, capo, { type: 'indizio', p: 'due parole', n: 1 }).ok, false, 'una parola sola');
  assert.strictEqual(K.azione(s, capo, { type: 'indizio', p: 'amare', n: 10 }).ok, false, 'numero fino a 9');
  s = ok(K.azione(s, capo, { type: 'indizio', p: 'amare', n: K.INF }));
  assert.deepStrictEqual(s.indizio, { p: 'AMARE', n: K.INF }); assert.strictEqual(s.fase, 'tocca');
  // scoperta la parola, il suo nome si può dire
  let t = K.clone(s); t.scoperte[0] = true; t.fase = 'indizio';
  assert.strictEqual(K.indizioError(t, 'gatto'), null);
});

prova('girare le parole', () => {
  let s = ok(K.azione(tavolo(4), 0, { type: 'inizia' }));
  const sq = s.turno, capo = s.capi[sq], ag = agente(s, sq), avv = agente(s, 1 - sq);
  s = ok(K.azione(s, capo, { type: 'indizio', p: 'prova', n: 2 }));
  assert.strictEqual(K.azione(s, capo, { type: 'gira', i: 0 }).ok, false, 'il capo non gira');
  assert.strictEqual(K.azione(s, avv, { type: 'gira', i: 0 }).ok, false, 'l\'altra squadra non gira');
  assert.strictEqual(K.azione(s, ag, { type: 'passa' }).ok, false, 'prima almeno una parola');
  // proposte: segnare e togliere
  s = ok(K.azione(s, ag, { type: 'propongo', i: 4 })); assert.strictEqual(s.proposte[ag], 4);
  s = ok(K.azione(s, ag, { type: 'propongo', i: 4 })); assert.strictEqual(s.proposte[ag], undefined);
  // tre agenti propri con indizio 2: al terzo il turno finisce
  for (let k = 0; k < 3; k++) { s = ok(K.azione(s, ag, { type: 'gira', i: trova(s, sq) })); if (k < 2) assert.strictEqual(s.turno, sq); }
  assert.strictEqual(s.turno, 1 - sq, 'numero + 1 tentativi al massimo');
  assert.strictEqual(K.azione(s, ag, { type: 'gira', i: s.scoperte.indexOf(true) }).ok, false);
  // passante: fine turno
  const c2 = s.capi[1 - sq];
  s = ok(K.azione(s, c2, { type: 'indizio', p: 'altro', n: 3 }));
  s = ok(K.azione(s, avv, { type: 'gira', i: trova(s, 2) }));
  assert.strictEqual(s.turno, sq);
  // agente avversario: fine turno e conta per loro
  s = ok(K.azione(s, capo, { type: 'indizio', p: 'terzo', n: 1 }));
  const prima = K.restano(s, 1 - sq);
  s = ok(K.azione(s, ag, { type: 'gira', i: trova(s, 1 - sq) }));
  assert.strictEqual(s.turno, 1 - sq); assert.strictEqual(K.restano(s, 1 - sq), prima - 1);
  // passa dopo un tentativo giusto
  s = ok(K.azione(s, c2, { type: 'indizio', p: 'quarto', n: 0 }));
  s = ok(K.azione(s, avv, { type: 'gira', i: trova(s, 1 - sq) }));
  s = ok(K.azione(s, avv, { type: 'gira', i: trova(s, 1 - sq) }));
  assert.strictEqual(s.turno, 1 - sq, 'con 0 non c\'è limite');
  s = ok(K.azione(s, avv, { type: 'passa' }));
  assert.strictEqual(s.turno, sq);
});

prova('la talpa e la vittoria', () => {
  let s = ok(K.azione(tavolo(4), 0, { type: 'inizia' }));
  const sq = s.turno;
  s = ok(K.azione(s, s.capi[sq], { type: 'indizio', p: 'buio', n: 1 }));
  let t = ok(K.azione(s, agente(s, sq), { type: 'gira', i: trova(s, 3) }));
  assert.strictEqual(t.status, 'gameOver'); assert.strictEqual(t.result.squadra, 1 - sq); assert.strictEqual(t.result.perche, 'talpa');
  assert.deepStrictEqual(t.result.winners, K.membri(t, 1 - sq));
  // l'ultimo agente avversario scoperto da noi: vincono loro
  t = K.clone(s); t.chiave.forEach((k, i) => { if (k === 1 - sq) t.scoperte[i] = true; });
  t.scoperte[trova(s, 1 - sq)] = false;
  t = ok(K.azione(t, agente(t, sq), { type: 'gira', i: trova(t, 1 - sq) }));
  assert.strictEqual(t.status, 'gameOver'); assert.strictEqual(t.result.squadra, 1 - sq); assert.strictEqual(t.result.perche, 'tutti');
  // rivincita: i capi cambiano
  const z = ok(K.azione(t, 0, { type: 'ancora' }));
  assert.strictEqual(z.status, 'waiting');
  [0, 1].forEach(q => assert.notStrictEqual(z.capi[q], t.capi[q]));
});

prova('partite a caso', () => {
  for (let g = 0; g < 400; g++) {
    let s = ok(K.azione(tavolo(4 + (g % 9)), 0, { type: 'inizia' })), passi = 0;
    while (s.status === 'playing' && passi++ < 500) {
      const sq = s.turno;
      if (s.fase === 'indizio') { s = ok(K.azione(s, s.capi[sq], { type: 'indizio', p: 'zzz' + passi, n: Math.floor(Math.random() * 4) })); continue; }
      const ag = agente(s, sq);
      if (s.tentativi > 0 && Math.random() < .2) { s = ok(K.azione(s, ag, { type: 'passa' })); continue; }
      const cop = s.scoperte.map((x, i) => x ? -1 : i).filter(i => i >= 0);
      s = ok(K.azione(s, ag, { type: 'gira', i: cop[Math.floor(Math.random() * cop.length)] }));
    }
    assert.strictEqual(s.status, 'gameOver', 'partita ' + g);
  }
});

console.log('OK: ' + prove + ' prove del motore di Agenti');
