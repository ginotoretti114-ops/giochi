// Prove dei bot di Ludo: node ludo/test/bot.test.js
var assert = require('assert');
var K = require('../motore.js');
global.Ludo = K;
var B = require('../bot.js');
function seeded(seed) { var x = seed >>> 0; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
function play(levels, seed) {
  K._setRng(seeded(seed));
  var rnd = seeded(seed * 13 + 1);
  var s = K.startLocal(levels.map(function (l, i) { return l + i; }));
  var guard = 0;
  while (s.status === 'playing' && guard++ < 5000) {
    var a = K.nextActor(s), m = B.mossa(s, a, levels[a], rnd);
    assert.ok(m, 'il bot ha sempre una mossa');
    var r = K.act(s, a, m);
    assert.ok(r.ok, r.error + ' ' + JSON.stringify(m));
    s = r.state;
  }
  return s;
}
// percentuale di vittorie del livello a contro il livello b, a posti alterni
function sfida(a, b, giocatori, partite, base) {
  var vinte = 0, posti = 0;
  for (var g = 0; g < partite; g++) {
    var lv = [];
    for (var i = 0; i < giocatori; i++) lv.push((i + g) % 2 ? a : b);
    var s = play(lv, base + g);
    assert.strictEqual(s.status, 'gameOver', 'la partita finisce');
    lv.forEach(function (l, p) { if (l === a) { posti++; if (s.result.winner === p) vinte++; } });
  }
  return vinte / posti * giocatori / 2;   // in proporzione a quanti posti ha il livello
}
var N = 300, out = [];
var d2 = sfida('difficile', 'facile', 2, N, 1000), m2 = sfida('medio', 'facile', 2, N, 2000), dm = sfida('difficile', 'medio', 2, N, 3000);
var d4 = sfida('difficile', 'facile', 4, N, 4000);
out.push('in due: difficile ' + Math.round(d2 * 100) + '% contro facile, medio ' + Math.round(m2 * 100) + '% contro facile, difficile ' + Math.round(dm * 100) + '% contro medio');
out.push('in quattro (due e due): difficile vince il ' + Math.round(d4 * 100) + '% delle volte che tocca alla sua coppia');
assert.ok(d2 > 0.6, 'il difficile batte il facile in due');
assert.ok(m2 > 0.55, 'il medio batte il facile in due');
assert.ok(dm > 0.5, 'il difficile batte il medio');
assert.ok(d4 > 0.55, 'il difficile batte il facile in quattro');
K._setRng(null);
console.log(out.join('\n'));
