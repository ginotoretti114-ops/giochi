// Prove delle regole di Ludo: node ludo/test/motore.test.js
var assert = require('assert');
var K = require('../motore.js');
var n = 0;
function test(nome, f) { f(); n++; }
// dado truccato: i prossimi tiri danno i numeri della lista
function dadi(lista) { var i = 0; K._setRng(function () { var d = lista[i++ % lista.length]; return (d - 1 + 0.5) / 6; }); }
function mv(s, p, m) { var r = K.act(s, p, m); assert.ok(r.ok, r.error); return r.state; }
// una partita pronta: posizioni e turno a piacere
function mk(o) {
  o = o || {};
  K._setRng(function () { return 0; });
  var s = K.startLocal(o.nomi || ['A', 'B', 'C', 'D']);
  K._setRng(null);
  if (o.pedine) Object.keys(o.pedine).forEach(function (p) { s.pedine[p] = o.pedine[p].slice(); });
  s.turn = o.turn || 0; s.fase = 'tira'; s.dado = null; s.sei = o.sei || 0;
  return s;
}
function ultimo(s, t) { for (var i = s.log.length - 1; i >= 0; i--) if (s.log[i].t === t) return s.log[i]; return null; }

test('inizio: colori in senso orario, 4 pedine in base, si tira', () => {
  assert.deepStrictEqual(K.startLocal(['A', 'B']).colori, [0, 2], 'in due rosso contro giallo');
  assert.deepStrictEqual(K.startLocal(['A', 'B', 'C']).colori, [0, 1, 2]);
  var s = K.startLocal(['A', 'B', 'C', 'D']);
  assert.deepStrictEqual(s.colori, [0, 1, 2, 3]);
  [0, 1, 2, 3].forEach(function (p) { assert.deepStrictEqual(s.pedine[p], [-1, -1, -1, -1]); });
  assert.strictEqual(s.fase, 'tira');
  assert.deepStrictEqual(K.legalMoves(s, s.turn), [{ type: 'tira' }]);
  assert.ok(!K.act(s, (s.turn + 1) % 4, { type: 'tira' }).ok, 'solo chi è di turno');
});
test('per uscire serve un 6; senza mosse il turno passa', () => {
  var s = mk();
  dadi([4]); s = mv(s, 0, { type: 'tira' });
  assert.strictEqual(ultimo(s, 'ferma').d, 4);
  assert.strictEqual(s.turn, 1);
  dadi([6]); s = mv(s, 1, { type: 'tira' });
  assert.deepStrictEqual(s.pedine[1], [0, -1, -1, -1], 'esce da sola: con tutte in base è una mossa sola');
  assert.strictEqual(s.turn, 1, 'col 6 si tira ancora');
  assert.strictEqual(s.fase, 'tira');
  assert.strictEqual(K.casella(s, 1, 0), 13, 'il verde parte dalla casella 13');
});
test('scelta della pedina, numero esatto per entrare a casa, colonna di casa', () => {
  var s = mk({ pedine: { 0: [10, 53, -1, -1] } });
  dadi([3]); s = mv(s, 0, { type: 'tira' });
  assert.strictEqual(s.fase, 'muovi');
  assert.deepStrictEqual(K.mosse(s, 0, 3), [0, 1]);
  assert.ok(!K.act(s, 0, { type: 'muovi', k: 2 }).ok, 'la pedina in base non esce col 3');
  s = mv(s, 0, { type: 'muovi', k: 1 });
  assert.deepStrictEqual(s.pedine[0], [10, 56, -1, -1]);
  assert.strictEqual(ultimo(s, 'casa').n, 1);
  assert.strictEqual(s.turn, 0, 'chi porta a casa tira ancora');
  // troppo alto per entrare: si muove l'altra da sola
  s = mk({ pedine: { 0: [10, 54, -1, -1] } });
  dadi([5]); s = mv(s, 0, { type: 'tira' });
  assert.deepStrictEqual(s.pedine[0], [15, 54, -1, -1]);
  assert.strictEqual(s.turn, 1);
  // le pedine sulla stessa casella fanno la stessa mossa: una scelta sola
  s = mk({ pedine: { 0: [7, 7, -1, -1] } });
  dadi([2]); s = mv(s, 0, { type: 'tira' });
  assert.deepStrictEqual(s.pedine[0], [9, 7, -1, -1]);
});
test('mangiare: la pedina torna in base e si tira ancora; caselle sicure; niente mangiare nella colonna', () => {
  // il rosso a 10 (casella 10), il verde a 49 del suo giro: casella (13 + 49) % 52 = 10
  var s = mk({ pedine: { 0: [7, -1, -1, -1], 1: [49, -1, -1, -1] } });
  assert.strictEqual(K.casella(s, 1, 49), 10);
  dadi([3]); s = mv(s, 0, { type: 'tira' });
  assert.deepStrictEqual(s.pedine[1], [-1, -1, -1, -1], 'mangiata');
  assert.deepStrictEqual(ultimo(s, 'mangia').ks, [0]);
  assert.strictEqual(s.turn, 0);
  assert.strictEqual(ultimo(s, 'ancora').why, 'mangia');
  // sulla stella (casella 8) non si mangia
  s = mk({ pedine: { 0: [5, -1, -1, -1], 1: [47, -1, -1, -1] } });
  assert.strictEqual(K.casella(s, 1, 47), 8);
  dadi([3]); s = mv(s, 0, { type: 'tira' });
  assert.deepStrictEqual([s.pedine[0][0], s.pedine[1][0]], [8, 47]);
  assert.strictEqual(s.turn, 1);
  // sulla partenza degli altri neanche (casella 13 = partenza del verde)
  s = mk({ pedine: { 0: [11, -1, -1, -1], 1: [0, -1, -1, -1] } });
  dadi([2]); s = mv(s, 0, { type: 'tira' });
  assert.deepStrictEqual([s.pedine[0][0], s.pedine[1][0]], [13, 0]);
  // si mangiano tutte quelle sulla casella
  s = mk({ pedine: { 0: [7, -1, -1, -1], 1: [49, 49, -1, -1], 2: [36, -1, -1, -1] } });
  assert.strictEqual(K.casella(s, 2, 36), 10);
  dadi([3]); s = mv(s, 0, { type: 'tira' });
  assert.deepStrictEqual([s.pedine[1], s.pedine[2][0]], [[-1, -1, -1, -1], -1]);
});
test('tre 6 di fila: il turno passa senza muovere', () => {
  var s = mk({ pedine: { 0: [20, 30, -1, -1] } });
  dadi([6]);
  s = mv(s, 0, { type: 'tira' }); s = mv(s, 0, { type: 'muovi', k: 0 });
  s = mv(s, 0, { type: 'tira' }); s = mv(s, 0, { type: 'muovi', k: 0 });
  var prima = s.pedine[0].slice();
  s = mv(s, 0, { type: 'tira' });
  assert.ok(ultimo(s, 'tresei'));
  assert.deepStrictEqual(s.pedine[0], prima);
  assert.strictEqual(s.turn, 1);
});
test('vittoria: tutte e 4 a casa', () => {
  var s = mk({ nomi: ['A', 'B'], pedine: { 0: [56, 56, 56, 52] } });
  dadi([4]); s = mv(s, 0, { type: 'tira' });
  assert.strictEqual(s.status, 'gameOver');
  assert.strictEqual(s.result.winner, 0);
  assert.deepStrictEqual(s.result.casa, [4, 0]);
  assert.ok(!K.act(s, 1, { type: 'tira' }).ok);
  var r = K.rematch(s);
  assert.ok(r.ok);
  assert.strictEqual(r.state.status, 'playing');
});
test('online: sala d\'attesa, bot, al massimo 4', () => {
  var w = K.newGame({ key: 'd:a', name: 'Anna' });
  assert.ok(!K.startGame(w).ok, 'serve un altro giocatore');
  w = K.join(w, 'd:b', 'Bruno').state;
  w = K.addBot(w, 'medio', 'Dado').state; w = K.addBot(w, 'facile', 'Pedina').state;
  assert.ok(!K.addBot(w, 'medio', 'Troppo').ok);
  assert.strictEqual(K.seatOf(w, 'd:b'), 1);
  w = K.removeBot(w, 2).state;
  assert.deepStrictEqual(w.bots, { 2: 'facile' });
  var s = K.startGame(w).state;
  assert.deepStrictEqual(s.colori, [0, 1, 2]);
});
// ---------- partite a caso ----------
function seeded(seed) { var x = seed >>> 0; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
var finite = 0, mosseTot = 0, turni = 0;
for (var g = 0; g < 400; g++) {
  K._setRng(seeded(13 + g * 7));
  var np = 2 + (g % 3), s = K.startLocal(['A', 'B', 'C', 'D'].slice(0, np)), rnd = seeded(5 + g), guard = 0;
  while (s.status === 'playing' && guard++ < 6000) {
    var a = K.nextActor(s), ms = K.legalMoves(s, a);
    assert.ok(ms.length, 'chi è di turno ha sempre una mossa');
    var r = K.act(s, a, ms[Math.floor(rnd() * ms.length)]);
    assert.ok(r.ok, r.error); s = r.state; mosseTot++;
    // ogni pedina in un posto possibile, e mai due colori diversi sulla stessa casella non sicura
    var occ = {};
    for (var p = 0; p < np; p++) s.pedine[p].forEach(function (pos) {
      assert.ok(pos >= -1 && pos <= 56);
      var c = K.casella(s, p, pos);
      if (c >= 0 && !K.sicura(c)) { assert.ok(occ[c] == null || occ[c] === p, 'due colori sulla casella ' + c); occ[c] = p; }
    });
  }
  if (s.status === 'gameOver') { finite++; assert.strictEqual(K.aCasa(s, s.result.winner), 4); }
}
K._setRng(null);
assert.strictEqual(finite, 400, 'tutte le partite finiscono');
console.log('OK: ' + n + ' scenari + 400 partite a caso (' + mosseTot + ' mosse), finite ' + finite);
