// Prove dei bot di Cupole: node cupole/test/bot.test.js
const assert = require('assert');
const K = require('../motore.js');
const B = require('../bot.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let fallite = 0;
function test(nome, fn) { try { fn(); console.log('✓ ' + nome); } catch (e) { fallite++; console.log('✗ ' + nome + '\n  FALLITO: ' + (e && e.stack || e)); } }

function partita(livelli, poteri, rnd) {
  let s = K.startLocal(['A', 'B'], poteri);
  s.bots = { 0: livelli[0], 1: livelli[1] };
  let n = 0, tempoMax = 0;
  while (s.status === 'playing' && n++ < 800) {
    const p = K.nextActor(s), t0 = Date.now();
    const m = B.mossa(s, p, livelli[p], rnd);
    tempoMax = Math.max(tempoMax, Date.now() - t0);
    const r = K.act(s, p, m);
    assert.ok(r.ok, r.error + ' ' + JSON.stringify(m) + ' fase ' + s.fase + ' passo ' + (s.t && s.t.passo));
    s = r.state;
  }
  assert.strictEqual(s.status, 'gameOver');
  return { winner: s.result.winner, tempoMax, turni: s.turnNo, motivo: s.result.motivo };
}

test('il bot prende la vittoria quando c\'è e la toglie all\'avversario', () => {
  const s = K.startLocal(['A', 'B'], false);
  s.fase = 'turno'; s.h = Array(25).fill(0); s.cupola = Array(25).fill(false);
  s.h[12] = 2; s.h[13] = 3; s.w = [[12, 0], [24, 20]];
  K.preparaTurno(s, 0);
  ['facile', 'medio', 'difficile'].forEach((lv) => {
    const m = B.mossa(s, 0, lv, mulberry32(1));
    assert.deepStrictEqual(m, { type: 'muovi', lav: 0, to: 13 }, lv);
  });
  // tocca a B: A minaccia di salire su 13 dal 12; il medio e il difficile chiudono 13 con la cupola
  const t = K.startLocal(['A', 'B'], false);
  t.fase = 'turno'; t.h = Array(25).fill(0); t.cupola = Array(25).fill(false);
  t.h[12] = 2; t.h[13] = 3; t.w = [[12, 0], [14, 20]];
  K.preparaTurno(t, 1);
  ['medio', 'difficile'].forEach((lv) => {
    let x = t, n = 0;
    while (x.turn === 1 && x.status === 'playing' && n++ < 5) x = K.act(x, 1, B.mossa(x, 1, lv, mulberry32(3))).state;
    assert.strictEqual(x.cupola[13], true, lv + ' chiude la torre');
  });
});

test('partite intere tra bot, con e senza poteri: finiscono sempre', () => {
  const rnd = mulberry32(5);
  for (let g = 0; g < 24; g++) {
    const lv = ['facile', 'medio', 'difficile'];
    partita([lv[g % 3], lv[(g + 1) % 3]], g % 2 === 0, rnd);
  }
});

function sfida(a, b, n, poteri, seme) {
  const rnd = mulberry32(seme);
  let vinteA = 0, tempo = 0;
  for (let g = 0; g < n; g++) {
    const lv = g % 2 ? [a, b] : [b, a];
    const r = partita(lv, poteri, rnd);
    if (lv[r.winner] === a) vinteA++;
    tempo = Math.max(tempo, r.tempoMax);
  }
  return { quota: vinteA / n, tempo };
}
const N = +(process.env.PARTITE || 40);
test('i livelli in ordine di forza (' + N + ' partite per sfida, metà con i poteri)', () => {
  const r1 = sfida('medio', 'facile', N, false, 11), r2 = sfida('difficile', 'medio', N, false, 12);
  const r3 = sfida('medio', 'facile', N, true, 13), r4 = sfida('difficile', 'medio', N, true, 14);
  console.log('  senza poteri: medio batte facile ' + Math.round(r1.quota * 100) + '%, difficile batte medio ' + Math.round(r2.quota * 100) + '%');
  console.log('  con i poteri: medio batte facile ' + Math.round(r3.quota * 100) + '%, difficile batte medio ' + Math.round(r4.quota * 100) + '%');
  console.log('  mossa più lenta del difficile: ' + Math.max(r2.tempo, r4.tempo) + ' ms');
  assert.ok(r1.quota >= 0.75 && r3.quota >= 0.7, 'il medio batte il facile');
  assert.ok(r2.quota >= 0.55 && r4.quota >= 0.5, 'il difficile batte il medio');
});

if (fallite) { console.log(fallite + ' prove fallite'); process.exit(1); }
console.log('Tutte le prove passate.');
