// Test dell'avatar (lib/avatar.js): catalogo, disegni ben formati, sblocchi e scelta salvata nel profilo.
// node lib/test/avatar.test.js
'use strict';
var assert = require('assert');
var Profilo = require('../profilo.js');
var A = require('../avatar.js');
var ok = 0;
function t(nome, f) { f(); ok++; console.log('ok - ' + nome); }
function benFormato(xml) {
  var re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g, pila = [], m;
  while ((m = re.exec(xml))) {
    if (m[4]) continue;
    if (!m[1]) pila.push(m[2]); else assert.strictEqual(pila.pop(), m[2], 'tag chiuso fuori posto: ' + m[2]);
  }
  assert.strictEqual(pila.length, 0, 'tag aperti: ' + pila.join(','));
  assert.ok(!/NaN|undefined|null/.test(xml), 'numeri mancanti in ' + xml.slice(0, 80));
}
function finto() { var m = {}; return { getItem: function (k) { return k in m ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; } }; }

t('catalogo: nomi unici, medaglie che esistono, forme in ordine', function () {
  var med = {};
  Profilo.MEDAGLIE.forEach(function (m) { med[m.id] = 1; });
  A.TIPI.forEach(function (T) {
    var visti = {};
    T.lista.forEach(function (x) {
      assert.ok(!visti[x.id], T.id + ': doppio ' + x.id); visti[x.id] = 1;
      assert.ok(x.s && (x.s.liv || x.s.med || x.s.tris), T.id + ': ' + x.id + ' senza sblocco');
      if (x.s.med) assert.ok(med[x.s.med], x.id + ': la medaglia ' + x.s.med + ' non esiste');
    });
  });
  for (var i = 1; i < A.FORME.length; i++) assert.ok(A.FORME[i].da > A.FORME[i - 1].da && A.FORME[i].w > A.FORME[i - 1].w);
  assert.strictEqual(A.forma(1), 0); assert.strictEqual(A.forma(10), 1); assert.strictEqual(A.forma(39), 3); assert.strictEqual(A.forma(80), 4);
});
t('ogni forma con ogni cappello, accessorio, oggetto, colore, faccia e mossa è SVG ben formato', function () {
  [1, 12, 25, 33, 47].forEach(function (l) {
    A.CAPPELLI.forEach(function (h) { A.ACCESSORI.forEach(function (a) { A.OGGETTI.forEach(function (g) {
      benFormato(A.svg({ l: l, c: 'menta', h: h.id, a: a.id, g: g.id }));
    }); }); });
    A.COLORI.forEach(function (c) { benFormato(A.svg({ l: l, c: c.id }, { testa: true })); });
    A.REAZIONI.forEach(function (r) { benFormato(A.svg({ l: l }, { viso: r.viso, anim: r.anim })); });
  });
});
t('la stringa corta per la rete torna uguale, e le cose sconosciute diventano quelle di base', function () {
  var d = { l: 23, c: 'oro', h: 'elmo', a: 'sciarpa', g: 'dado' };
  assert.strictEqual(A.codice(d), '23.oro.elmo.sciarpa.dado');
  assert.deepStrictEqual(A.pulisci(A.codice(d)), d);
  assert.deepStrictEqual(A.pulisci('x.<b>.missile..'), { l: 1, c: 'zafferano', h: '', a: '', g: '' });
  assert.strictEqual(A.pulisci({ l: 5000 }).l, 999);
});
t('sblocchi: al livello 1 solo le cose di base, al 40 con tutte le medaglie e le sfide tutto', function () {
  var base = A.sbloccati({ livello: 1, medaglie: [], giorniTutte: 0 });
  assert.deepStrictEqual(Object.keys(base.colori), ['zafferano']);
  assert.deepStrictEqual(Object.keys(base.reazioni).sort(), ['bravo', 'ciao']);
  assert.ok(!base.cappelli.cowboy && base.oggetti.carta);
  var tutto = A.sbloccati({ livello: 40, medaglie: Profilo.MEDAGLIE.map(function (m) { return { id: m.id, presa: 'x' }; }), giorniTutte: 9 });
  A.TIPI.forEach(function (T) { assert.strictEqual(Object.keys(tutto[T.id]).length, T.lista.length, T.id); });
  assert.ok(/Medaglia «Stella di latta»/.test(A.condizione({ med: 'sceriffo' })));
});
t('la scelta sta nel profilo: si salva, vince la più recente, e una cosa bloccata non si vede', function () {
  Profilo._prova({ store: finto() });
  assert.strictEqual(Profilo.avatar(), null);
  Profilo.scegliAvatar({ c: 'menta', h: 'corona', a: '', g: 'carta' });
  var a = Profilo.avatar();
  assert.strictEqual(a.c, 'menta'); assert.ok(a.t > 0);
  var d = A.mio();
  assert.strictEqual(d.h, '', 'la corona è bloccata al livello 1');
  assert.strictEqual(d.g, 'carta'); assert.strictEqual(d.c, 'zafferano', 'menta si sblocca al livello 2');
  var vecchio = { avatar: { c: 'cielo', h: '', a: '', g: '', t: 5 } }, nuovo = { avatar: { c: 'oro', h: 'elmo', a: '', g: '', t: 9 } };
  assert.strictEqual(Profilo.unisci(vecchio, nuovo).avatar.c, 'oro');
  assert.strictEqual(Profilo.unisci(nuovo, vecchio).avatar.c, 'oro');
  assert.strictEqual(Profilo.unisci({}, vecchio).avatar.c, 'cielo');
  assert.strictEqual(Profilo.unisci({ avatar: { c: '<script>' } }, {}).avatar.c, '');
});
t('sito di prova: ?livello=100 porta al livello 100 con tutto sbloccato, e solo lì', function () {
  Profilo._prova({ store: finto() });
  assert.strictEqual(Profilo.livelloDiProva(100), null, 'sul sito vero non fa niente');
  global.SALA = { prova: true };
  assert.strictEqual(Profilo.livelloDiProva(100), 100);
  var r = Profilo.riepilogo();
  assert.strictEqual(r.livello, 100);
  var ok = A.sbloccati(r);
  A.TIPI.forEach(function (T) { assert.strictEqual(Object.keys(ok[T.id]).length, T.lista.length, T.id); });
  assert.strictEqual(A.forma(A.mio().l), 4);
  var prima = Profilo.carica();
  assert.strictEqual(Profilo.livelloDiProva(1) < 100, true, 'con ?livello=1 l\'esperienza finta sparisce');
  var dopo = Profilo.carica();
  assert.strictEqual(dopo.disp['prova-livello'].xp, 0);
  assert.strictEqual(Profilo.livelloDi(Profilo.riepilogo(Profilo.unisci(prima, dopo)).xp) < 100, true, 'unendo con la copia vecchia (account) vince l\'ultimo salto');
  delete global.SALA;
});
t('i bot hanno sempre lo stesso aspetto', function () {
  assert.deepStrictEqual(A.avatarBot('Cleopatra'), A.avatarBot('Cleopatra'));
  benFormato(A.svg(A.avatarBot('Annibale')));
});
console.log('\n' + ok + ' test passati');
