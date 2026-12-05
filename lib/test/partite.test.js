// Test delle partite in corso nella pagina iniziale (lib/partite.js): i riassunti con i motori veri.
// node lib/test/partite.test.js
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var P = require('../partite.js');
var radice = path.join(__dirname, '..', '..');
var ok = 0;
function t(nome, f) { f(); ok++; console.log('ok - ' + nome); }
function motore(cart) { return require(path.join(radice, cart, 'motore.js')); }

t('ogni gioco della lista ha il suo motore e la sua cartella', function () {
  Object.keys(P.DEF).forEach(function (cart) {
    P.DEF[cart].js.forEach(function (f) { assert.ok(fs.existsSync(path.join(radice, cart, f)), cart + '/' + f); });
    var src = fs.readFileSync(path.join(radice, cart, 'motore.js'), 'utf8');
    assert.ok(src.indexOf('root.' + P.DEF[cart].K + ' = ') >= 0, cart + ': il motore si chiama ' + P.DEF[cart].K);
    assert.ok(fs.readFileSync(path.join(radice, cart, 'index.html'), 'utf8').indexOf(P.DEF[cart].mem) >= 0, cart + ': memoria ' + P.DEF[cart].mem);
  });
});
t('Due Imperi: tocca a te, tocca all\'altro, sullo stesso telefono', function () {
  var K = motore('due-imperi'), c = P.DEF['due-imperi'];
  var s = K.startLocal(['Ada', 'Bruno']), a = K.nextActor(s);
  var r = P.riassumi(c, K, s, 'online', a);
  assert.strictEqual(r.tocca, true); assert.strictEqual(r.stato, 'Tocca a te'); assert.strictEqual(r.fase, 'Meraviglie'); assert.strictEqual(r.cta, 'Gioca');
  r = P.riassumi(c, K, s, 'online', 1 - a);
  assert.strictEqual(r.tocca, false); assert.strictEqual(r.stato, 'Tocca a ' + ['Ada', 'Bruno'][a]);
  r = P.riassumi(c, K, s, 'locale', -1);
  assert.strictEqual(r.tocca, false); assert.strictEqual(r.cta, 'Gioca'); assert.ok(/^Tocca a (Ada|Bruno)$/.test(r.stato));
});
t('partita finita: hai vinto, vince l\'altro, pari', function () {
  var K = motore('cupole'), c = P.DEF.cupole;
  var s = K.startLocal(['Ada', 'Bruno']);
  s.status = 'gameOver'; s.result = { winner: 1 };
  assert.strictEqual(P.riassumi(c, K, s, 'online', 1).stato, 'Hai vinto');
  assert.strictEqual(P.riassumi(c, K, s, 'online', 0).stato, 'Vince Bruno');
  var D = motore('due-imperi'), d = D.startLocal(['Ada', 'Bruno']);
  d.status = 'gameOver'; d.result = { winners: [0, 1] };
  assert.strictEqual(P.riassumi(P.DEF['due-imperi'], D, d, 'online', 0).stato, 'Pari');
});
t('contro il computer: il mio posto è il primo', function () {
  var K = motore('valanga'), s = K.startBots(['Ada'], 'medio'), r = P.riassumi(P.DEF.valanga, K, s, 'bot', 0);
  assert.strictEqual(r.tocca, K.nextActor(s) === 0);
  assert.ok(r.stato === 'Tocca a te' || /^Tocca a /.test(r.stato));
});
t('round e manche: Sottozero e Gran Bazar', function () {
  var Z = motore('sottozero'), z = Z.startLocal(['Ada', 'Bruno'], 3);
  assert.strictEqual(P.riassumi(P.DEF.sottozero, Z, z, 'online', z.turn).stato, 'Tocca a te');
  assert.strictEqual(P.riassumi(P.DEF.sottozero, Z, z, 'online', z.turn).fase, 'Round 1');
  z.status = 'roundEnd';
  assert.strictEqual(P.riassumi(P.DEF.sottozero, Z, z, 'online', 0).stato, 'Round 1 finito');
  var G = motore('gran-bazar'), g = G.startLocal('Ada', 'Bruno');
  var r = P.riassumi(P.DEF['gran-bazar'], G, g, 'online', 1 - g.turn);
  assert.strictEqual(r.fase, 'Manche ' + g.round); assert.ok(/^Tocca a /.test(r.stato));
});
t('in attesa di giocatori, e chi non è seduto può sedersi', function () {
  var K = motore('due-imperi'), s = K.newGame({ name: 'Ada', key: 'd:a' });
  var r = P.riassumi(P.DEF['due-imperi'], K, s, 'online', K.seatOf(s, 'd:a'));
  assert.strictEqual(r.attesa, true); assert.strictEqual(r.cta, 'Inizia');
  r = P.riassumi(P.DEF['due-imperi'], K, s, 'online', -1);
  assert.strictEqual(r.cta, 'Siediti'); assert.strictEqual(r.tocca, true);
});
t('Visioni: le frasi del Narratore', function () {
  var K = motore('visioni'), s = K.startBots(['Ada'], 'medio');
  var r = P.riassumi(P.DEF.visioni, K, s, 'bot', 0);
  assert.ok(typeof r.stato === 'string' && r.stato.length > 3, r.stato);
});
t('cestinare una partita online e quella contro il computer, e poi rimetterle', function () {
  var mem = {};
  global.localStorage = { getItem: function (k) { return k in mem ? mem[k] : null; }, setItem: function (k, v) { mem[k] = String(v); }, removeItem: function (k) { delete mem[k]; } };
  mem['cu-rooms'] = JSON.stringify(['abc123', 'zzz999']); mem['cu-room-abc123'] = '{"x":1}'; mem['cu-room-zzz999'] = '{"x":2}'; mem['va-bot'] = '{"y":1}';
  var prima = P.togli([{ cart: 'cupole', modo: 'online', id: 'abc123' }, { cart: 'valanga', modo: 'bot', id: 'bot' }]);
  assert.deepStrictEqual(JSON.parse(mem['cu-rooms']), ['zzz999']);
  assert.ok(!('cu-room-abc123' in mem) && !('va-bot' in mem) && mem['cu-room-zzz999']);
  global.Cupole = motore('cupole'); global.Valanga = motore('valanga');
  P.rimetti(prima);
  assert.deepStrictEqual(JSON.parse(mem['cu-rooms']), ['abc123', 'zzz999']);
  assert.strictEqual(mem['cu-room-abc123'], '{"x":1}'); assert.strictEqual(mem['va-bot'], '{"y":1}');
  delete global.localStorage;
});
console.log('\n' + ok + ' test passati');
