// Prove dei bot di Due Imperi: node due-imperi/test/bot.test.js
const assert = require('assert');
const K = require('../motore.js');
const B = require('../bot.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let fallite = 0;
function test(nome, fn) { try { fn(); console.log('✓ ' + nome); } catch (e) { fallite++; console.log('✗ ' + nome + '\n  FALLITO: ' + (e && e.stack || e)); } }
const byName = (n) => K.CARTE.find((x) => x.nome === n).id;

function partita(livelli, rnd) {
  let s = K.startLocal(['A', 'B']);
  s.bots = { 0: livelli[0], 1: livelli[1] };
  let n = 0;
  while (s.status === 'playing' && n++ < 600) {
    const p = K.nextActor(s), m = B.mossa(s, p, livelli[p], rnd);
    const r = K.act(s, p, m);
    assert.ok(r.ok, r.error + ' ' + JSON.stringify(m));
    s = r.state;
  }
  assert.strictEqual(s.status, 'gameOver');
  return s.result;
}

test('i bot non sbirciano: con le carte coperte diverse la mossa è la stessa', () => {
  const rnd = mulberry32(3);
  for (let g = 0; g < 8; g++) {
    let s = K.startLocal(['A', 'B']);
    let n = 0;
    while (s.status === 'playing' && n++ < 120) {
      const p = K.nextActor(s);
      K._setRng(mulberry32(g * 7 + n));   // anche il caso del motore (nelle partite di prova del difficile) resta uguale
      const m1 = B.mossa(s, p, 'difficile', mulberry32(g * 1000 + n));
      const t = K.clone(s);
      // rimescola le carte coperte (tenendo le gilde tra le gilde) e i gettoni fuori
      const cop = t.struttura.filter((x) => x.c != null && !x.su);
      const norm = cop.filter((x) => K.carta(x.c).col !== 'viola').map((x) => x.c).reverse();
      const gil = cop.filter((x) => K.carta(x.c).col === 'viola').map((x) => x.c).reverse();
      cop.forEach((x) => { x.c = K.carta(x.c).col === 'viola' ? gil.shift() : norm.shift(); });
      t.progFuori.reverse();
      K._setRng(mulberry32(g * 7 + n));
      const m2 = B.mossa(t, p, 'difficile', mulberry32(g * 1000 + n));
      K._setRng(null);
      assert.deepStrictEqual(m1, m2);
      s = K.act(s, p, m1).state;
    }
  }
  assert.ok(rnd);
});

test('il bot prende la vittoria militare o scientifica e toglie quella dell\'avversario', () => {
  K._setRng(mulberry32(9));
  let s = K.startLocal(['A', 'B']);
  while (s.fase === 'meraviglie') s = K.act(s, K.nextActor(s), K.azioni(s)[0]).state;
  K._setRng(null);
  const p = s.turn;
  s.conflitto = 8 * (p === 0 ? 1 : -1);
  const i = K.liberi(s)[0];
  s.struttura[i].c = byName('Torre di guardia');
  ['facile', 'medio', 'difficile'].forEach((lv) => assert.deepStrictEqual(B.mossa(s, p, lv, mulberry32(1)), { type: 'costruisci', slot: i }, lv));
  // l'avversario vincerebbe con la scienza prendendo la Scuola: il medio e il difficile gliela tolgono
  const t = K.clone(s);
  t.conflitto = 0;
  const q = 1 - p;
  t.citta[q] = ['Bottega', 'Scrittoio', 'Farmacia', 'Accademia', 'Università'].map(byName).concat([byName('Torchio'), byName('Torchio'), byName('Deposito di legname')]);
  t.monete = [30, 30];
  t.struttura[i].c = byName('Scuola');
  ['medio', 'difficile'].forEach((lv) => {
    const m = B.mossa(t, p, lv, mulberry32(2));
    assert.strictEqual(m.slot, i, lv + ' prende la Scuola');
  });
});

test('partite intere tra bot di tutti i livelli: finiscono sempre', () => {
  const rnd = mulberry32(5);
  const lv = ['facile', 'medio', 'difficile'];
  for (let g = 0; g < 30; g++) partita([lv[g % 3], lv[(g + 1) % 3]], rnd);
});

function sfida(a, b, n, seme) {
  const rnd = mulberry32(seme), motivi = {};
  let vinteA = 0;
  for (let g = 0; g < n; g++) {
    const lv = g % 2 ? [a, b] : [b, a];
    const r = partita(lv, rnd);
    motivi[r.motivo] = (motivi[r.motivo] || 0) + 1;
    if (r.winners.length === 2) vinteA += 0.5; else if (lv[r.winners[0]] === a) vinteA++;
  }
  return { quota: vinteA / n, motivi };
}
const N = +(process.env.PARTITE || 40);
test('i livelli in ordine di forza (' + 3 * N + ' partite tra medio e facile, ' + N + ' per le sfide del difficile)', () => {
  const r1 = sfida('medio', 'facile', 3 * N, 11), r2 = sfida('difficile', 'medio', N, 12), r3 = sfida('difficile', 'facile', N, 13);
  console.log('  medio batte facile ' + Math.round(r1.quota * 100) + '% ' + JSON.stringify(r1.motivi));
  console.log('  difficile batte medio ' + Math.round(r2.quota * 100) + '% ' + JSON.stringify(r2.motivi));
  console.log('  difficile batte facile ' + Math.round(r3.quota * 100) + '% ' + JSON.stringify(r3.motivi));
  assert.ok(r1.quota >= 0.65, 'il medio batte il facile');
  assert.ok(r2.quota >= 0.6, 'il difficile batte il medio');
  assert.ok(r3.quota >= 0.8, 'il difficile batte il facile');
});

if (fallite) { console.log(fallite + ' prove fallite'); process.exit(1); }
console.log('Tutte le prove passate.');
