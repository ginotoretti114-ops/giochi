// Prove del motore di Quizzone: node quizzone/test/motore.test.js
'use strict';
const assert = require('assert');
const K = require('../motore.js');
let prove = 0;
function prova(nome, f) { f(); prove++; }
function ok(r) { assert(r.ok, r.error); return r.state; }
function tavolo(n, opz) {
  let s = K.nuova({ id: 'abc234', ora: 0 });
  for (let i = 0; i < n; i++) s = K.entra(s, 'd:' + i, { nome: 'G' + i }).state;
  if (opz) s = ok(K.azione(s, 0, Object.assign({ type: 'opz' }, opz)));
  return s;
}
// porta la partita a una domanda a scelta (o «più vicino») scambiandola nella lista
function aScelta(s, numerica) {
  s = K.clone(s);
  const q = K.DOMANDE.find(d => numerica ? d.num : d.r);
  s.lista[s.k] = numerica ? { id: q.id } : { id: q.id, o: [2, 0, 3, 1] };   // la giusta sta sul secondo pulsante
  return s;
}

prova('le domande', () => {
  assert(K.DOMANDE.length >= 150);
  K.DOMANDE.forEach(q => {
    assert(q.d && q.c, 'testo e categoria');
    if (q.r) assert.strictEqual(q.r.length, 4, q.d);
    else assert(q.num.n >= q.num.da && q.num.n <= q.num.a && q.num.r > 0, q.d);
  });
  const l = K.scegli({ quante: 10, categoria: 'tutte' });
  assert.strictEqual(l.length, 10); assert.strictEqual(new Set(l.map(x => x.id)).size, 10);
  assert.strictEqual(l.filter(x => !x.o).length, 2, 'un quinto «più vicino»');
  assert(l[0].o, 'mai una «più vicino» per prima');
  const g = K.scegli({ quante: 20, categoria: 'Sport' });
  assert.strictEqual(g.length, 20, 'se la categoria non basta si completa con le altre');
  assert(g.filter(x => K.DOMANDE[x.id].c === 'Sport').length >= 10);
});

prova('rispondere e i punti', () => {
  let s = ok(K.azione(tavolo(3, { tempo: 20 }), 0, { type: 'inizia' }, 1000));
  assert.strictEqual(s.inizio, 1000 + K.LETTURA); assert.strictEqual(s.scade, s.inizio + 20000);
  s = aScelta(s, false);
  assert.strictEqual(K.giusta(s), 1);
  assert.strictEqual(K.azione(s, 0, { type: 'risposta', a: 1, t: 0 }, 1000).ok, false, 'prima si legge');
  s = ok(K.azione(s, 0, { type: 'risposta', a: 1, t: 0 }, s.inizio + 100));
  assert.strictEqual(K.azione(s, 0, { type: 'risposta', a: 2 }, s.inizio + 200).ok, false, 'una risposta sola');
  s = ok(K.azione(s, 1, { type: 'risposta', a: 1, t: 99999 }, s.inizio + 10000));   // tempo falso: vale quello passato
  assert.strictEqual(s.risposte[1].t, 10000);
  assert.strictEqual(s.fase, 'domanda');
  s = ok(K.azione(s, 2, { type: 'risposta', a: 3 }, s.inizio + 12000));
  assert.strictEqual(s.fase, 'svela', 'tutti hanno risposto');
  assert.deepStrictEqual(s.punti, [1000, 750, 0]);
  assert.deepStrictEqual(s.serie, [1, 1, 0]);
  // la seconda giusta di fila vale 100 in più
  s = ok(K.azione(s, 0, { type: 'avanti' }, 30000));
  assert.strictEqual(s.fase, 'classifica');
  s = ok(K.azione(s, -1, { type: 'avanti' }, 31000));
  assert.strictEqual(s.fase, 'domanda'); assert.strictEqual(s.k, 1);
  s = aScelta(s, false);
  s = ok(K.azione(s, 0, { type: 'risposta', a: 1, t: 20000 }, s.inizio + 20000));
  s = K.tempo(s, s.scade + 500);
  assert.strictEqual(s.fase, 'svela', 'allo scadere si scopre la risposta');
  assert.strictEqual(s.ultimi[0].punti, 500 + 100); assert.strictEqual(s.ultimi[0].bonus, 100);
  assert.strictEqual(s.ultimi[1].niente, true); assert.strictEqual(s.serie[1], 0, 'chi non risponde perde la serie');
});

prova('più vicino vince', () => {
  let s = aScelta(ok(K.azione(tavolo(2), 0, { type: 'inizia' }, 0)), true);
  const q = K.attuale(s);
  assert.strictEqual(K.azione(s, 0, { type: 'risposta', a: q.num.a + 1 }, s.inizio + 10).ok, false, 'fuori dal cursore');
  s = ok(K.azione(s, 0, { type: 'risposta', a: q.num.n }, s.inizio + 10));
  s = ok(K.azione(s, 1, { type: 'risposta', a: Math.min(q.num.a, q.num.n + Math.round(q.num.r / 2)) }, s.inizio + 20));
  assert.strictEqual(s.ultimi[0].punti, 1000); assert.strictEqual(s.ultimi[0].esatta, true);
  assert(s.ultimi[1].punti > 0 && s.ultimi[1].punti <= 520);
  assert.strictEqual(K.puntiNumero(q, q.num.n + q.num.r * 3), 0);
});

prova('il tempo porta avanti da solo, fino al podio', () => {
  let s = ok(K.azione(tavolo(2, { quante: 10 }), 0, { type: 'inizia' }, 0)), ora = 0, fasi = [];
  while (s.status === 'playing' && fasi.length < 100) {
    ora += 1000;
    const r = K.tempo(s, ora);
    if (r) { s = r; fasi.push(s.fase); }
  }
  assert.strictEqual(s.status, 'gameOver');
  assert.strictEqual(fasi.filter(f => f === 'svela').length, 10);
  assert.strictEqual(fasi.filter(f => f === 'classifica').length, 9, 'dopo l\'ultima domanda niente classifica: il podio');
  assert.deepStrictEqual(s.result.winners, [], 'nessuno ha fatto punti');
});

prova('chi arriva tardi, chi esce, la rivincita', () => {
  let s = ok(K.azione(tavolo(2), 0, { type: 'inizia' }, 0));
  s = K.entra(s, 'd:9', { nome: 'Tardi' }).state;
  assert.strictEqual(s.seats.length, 3); assert.strictEqual(s.punti[2], 0);
  assert.strictEqual(K.azione(s, 1, { type: 'esci' }).ok, false);
  let w = tavolo(3); w = ok(K.azione(w, 0, { type: 'esci' }));
  assert.strictEqual(w.seats.length, 2); assert.strictEqual(w.host, 0); assert.strictEqual(w.punti.length, 2);
  s = K.clone(s); s.punti = [300, 900, 900]; s.k = s.lista.length - 1; s.fase = 'svela';
  s = ok(K.azione(s, 0, { type: 'avanti' }, 5));
  assert.strictEqual(s.status, 'gameOver'); assert.deepStrictEqual(s.result.winners, [1, 2]);
  const z = ok(K.azione(s, 0, { type: 'ancora' }, 9));
  assert.strictEqual(z.status, 'waiting'); assert.deepStrictEqual(z.punti, [0, 0, 0]);
});

prova('partite a caso', () => {
  for (let g = 0; g < 200; g++) {
    const n = 2 + (g % 12);
    let s = ok(K.azione(tavolo(n, { quante: K.QUANTE[g % 3], tempo: K.TEMPI[g % 3] }), 0, { type: 'inizia' }, 0)), ora = 0, passi = 0;
    while (s.status === 'playing' && passi++ < 5000) {
      ora += 700;
      if (s.fase === 'domanda' && ora >= s.inizio && Math.random() < .7) {
        const chi = K.waitingFor(s); if (!chi.length) continue;
        const p = chi[Math.floor(Math.random() * chi.length)], q = K.attuale(s);
        const a = q.num ? q.num.da + Math.floor(Math.random() * (q.num.a - q.num.da + 1)) : Math.floor(Math.random() * 4);
        s = ok(K.azione(s, p, { type: 'risposta', a, t: ora - s.inizio }, ora));
      } else { const r = K.tempo(s, ora); if (r) s = r; }
    }
    assert.strictEqual(s.status, 'gameOver', 'partita ' + g);
    s.punti.forEach(x => assert(x >= 0 && x <= 1500 * s.lista.length));
  }
});

console.log('OK: ' + prove + ' prove del motore di Quizzone');
