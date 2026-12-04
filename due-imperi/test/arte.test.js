// Test dei disegni di Due Imperi: ogni carta e ogni meraviglia ha il suo disegno, e l'SVG è ben formato.
// node due-imperi/test/arte.test.js
'use strict';
var assert = require('assert');
var A = require('../arte.js');
var C = require('../carte.js');
var ok = 0;
function t(nome, f) { f(); ok++; console.log('ok - ' + nome); }

// controllo semplice: i tag si aprono e si chiudono in ordine
function benFormato(xml) {
  var re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g, pila = [], m;
  while ((m = re.exec(xml))) {
    if (m[4]) continue;
    if (!m[1]) pila.push(m[2]);
    else assert.strictEqual(pila.pop(), m[2], 'tag chiuso fuori posto: ' + m[2]);
  }
  assert.strictEqual(pila.length, 0, 'tag rimasti aperti: ' + pila.join(', '));
  assert.ok(!/NaN|undefined/.test(xml), 'numeri o pezzi mancanti');
}
var sprite = A.sprite();
var ids = {};
sprite.replace(/id="([^"]+)"/g, function (_, id) { assert.ok(!ids[id], 'id doppio: ' + id); ids[id] = 1; });
function usati(svg) { var o = []; svg.replace(/href="#([^"]+)"/g, function (_, id) { o.push(id); }); svg.replace(/url\(#([^)]+)\)/g, function (_, id) { o.push(id); }); return o; }

t('lo sprite è SVG ben formato', function () { benFormato('<svg>' + sprite + '</svg>'); });
t('ogni carta ha una sagoma e la sua scena usa solo pezzi che esistono', function () {
  C.CARTE.forEach(function (x) {
    if (x.col !== 'verde' && x.col !== 'viola') assert.ok(A.MOT[x.nome], 'manca la sagoma di ' + x.nome);
    var s = A.scena(x);
    benFormato(s);
    usati(s).forEach(function (id) { assert.ok(ids[id], x.nome + ': manca ' + id); });
  });
});
t('le gilde hanno uno stemma', function () {
  C.CARTE.filter(function (x) { return x.col === 'viola'; }).forEach(function (x) { assert.ok(A.STEMMA[x.extra], 'manca lo stemma di ' + x.nome); });
});
t('ogni meraviglia ha il suo disegno', function () {
  C.MERAVIGLIE.forEach(function (m) {
    assert.ok(A.MER[m.id], 'manca ' + m.nome);
    var s = A.meraviglia(m.id);
    benFormato(s);
    usati(s).forEach(function (id) { assert.ok(ids[id], m.nome + ': manca ' + id); });
  });
});
t('le icone usate dal tavolo esistono', function () {
  ['L', 'A', 'P', 'V', 'C', 'm', 'scudo', 'pv', 'mer', 'catena', 'spade', 'globo', 'ruota', 'meridiana', 'mortaio', 'squadra', 'penna', 'bilancia'].forEach(function (k) {
    assert.ok(ids['di-i-' + k], 'manca l\'icona ' + k);
    benFormato(A.icona(k));
  });
  benFormato(A.capitale('#e0b062'));
  assert.ok(ids['di-m-capitale']);
});
console.log('\n' + ok + ' test passati');
