// Prove delle regole di Cupole: node cupole/test/motore.test.js
const assert = require('assert');
const K = require('../motore.js');

let fallite = 0;
function test(nome, fn) { try { fn(); console.log('✓ ' + nome); } catch (e) { fallite++; console.log('✗ ' + nome + '\n  FALLITO: ' + (e && e.stack || e)); } }
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Una posizione su misura: altezze, cupole, lavoratori, dei; tocca a `p`.
function pos(o) {
  const s = K.startLocal(['Anna', 'Bruno'], !!o.dei);
  s.fase = 'turno';
  s.h = Array(25).fill(0); s.cupola = Array(25).fill(false);
  Object.keys(o.h || {}).forEach((k) => { s.h[+k] = o.h[k]; });
  (o.cupole || []).forEach((k) => { s.cupola[k] = true; });
  s.w = o.w;
  if (o.dei) s.dei = o.dei;
  if (o.salito) s.salito = o.salito;
  K.preparaTurno(s, o.p || 0);
  return s;
}
function fai(s, seat, m) { const r = K.act(s, seat, m); assert.ok(r.ok, JSON.stringify(m) + ': ' + r.error); return r.state; }
function no(s, seat, m) { const r = K.act(s, seat, m); assert.ok(!r.ok, 'doveva essere vietata: ' + JSON.stringify(m)); }
function mosse(s) { return K.azioni(s).filter((a) => a.type === 'muovi').map((a) => a.lav + '>' + a.to); }
function cantieri(s) { return K.azioni(s).filter((a) => a.type === 'costruisci').map((a) => a.to + (a.cupola ? 'c' : '')); }

test('preparazione senza poteri: chi comincia piazza prima, poi l\'altro', () => {
  K._setRng(mulberry32(1));
  let s = K.startLocal(['Anna', 'Bruno'], false);
  assert.strictEqual(s.status, 'playing'); assert.strictEqual(s.fase, 'piazza');
  const a = s.primo, b = 1 - a;
  assert.deepStrictEqual(K.attesi(s), [a]);
  s = fai(s, a, { type: 'piazza', to: 12 });
  no(s, a, { type: 'piazza', to: 12 });
  no(s, b, { type: 'piazza', to: 6 });
  s = fai(s, a, { type: 'piazza', to: 6 });
  assert.deepStrictEqual(K.attesi(s), [b]);
  s = fai(s, b, { type: 'piazza', to: 7 });
  s = fai(s, b, { type: 'piazza', to: 18 });
  assert.strictEqual(s.fase, 'turno'); assert.strictEqual(s.turn, a); assert.strictEqual(s.t.passo, 'muovi');
  K._setRng(null);
});

test('muovere: si sale di un piano al massimo, si scende quanto si vuole, niente cupole né lavoratori', () => {
  const s = pos({ h: { 6: 1, 7: 2, 8: 3 }, cupole: [11], w: [[12, 0], [13, 24]], p: 0 });
  const m = mosse(s);
  assert.ok(m.includes('0>6'), 'sale di un piano');
  assert.ok(!m.includes('0>7') && !m.includes('0>8'), 'non sale di due o tre');
  assert.ok(!m.includes('0>11'), 'cupola');
  assert.ok(!m.includes('0>13'), 'occupata');
  assert.ok(m.includes('0>16') && m.includes('0>17') && m.includes('0>18'));
  assert.ok(m.includes('1>1') && m.includes('1>5'), 'anche l\'altro lavoratore');
  const t = pos({ h: { 12: 2 }, w: [[12, 0], [24, 23]], p: 0 });
  assert.ok(mosse(t).includes('0>6'), 'scende di due');
});

test('costruire: un piano in più, sopra il terzo la cupola; si costruisce accanto al lavoratore che ha mosso', () => {
  let s = pos({ h: { 7: 3, 8: 1 }, w: [[12, 0], [24, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.strictEqual(s.t.passo, 'costruisci');
  const c = cantieri(s);
  assert.ok(c.includes('12') && c.includes('8') && c.includes('7'));
  assert.ok(!c.includes('0'), 'solo accanto a chi ha mosso');
  no(s, 0, { type: 'costruisci', lav: 1, to: 1 });
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 7 });
  assert.strictEqual(s.cupola[7], true); assert.strictEqual(s.h[7], 3);
  assert.strictEqual(s.turn, 1); assert.strictEqual(s.t.passo, 'muovi');
  let u = pos({ h: { 8: 1 }, w: [[12, 0], [24, 20]], p: 0 });
  u = fai(u, 0, { type: 'muovi', lav: 0, to: 13 });
  u = fai(u, 0, { type: 'costruisci', lav: 0, to: 8 });
  assert.strictEqual(u.h[8], 2); assert.strictEqual(u.cupola[8], false);
});

test('si vince salendo sul terzo piano, non passando da un terzo a un altro', () => {
  let s = pos({ h: { 12: 2, 13: 3 }, w: [[12, 0], [24, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.strictEqual(s.status, 'gameOver'); assert.deepStrictEqual(s.result, { winner: 0, motivo: 'sale' });
  let t = pos({ h: { 12: 3, 13: 3 }, w: [[12, 0], [24, 20]], p: 0 });
  t = fai(t, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.strictEqual(t.status, 'playing');
});

test('perde chi non può muovere e costruire', () => {
  // Bruno ha i lavoratori negli angoli 0 e 24, circondati da secondi piani; solo la casella 18 è al primo piano
  let s = pos({ h: { 1: 2, 5: 2, 6: 2, 19: 2, 23: 2, 18: 1 }, w: [[12, 10], [0, 24]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 8 });
  assert.strictEqual(s.status, 'playing', 'Bruno può ancora salire su 18');
  let t = pos({ h: { 1: 2, 5: 2, 6: 2, 19: 2, 23: 2, 18: 1 }, w: [[12, 10], [0, 24]], p: 0 });
  t = fai(t, 0, { type: 'muovi', lav: 0, to: 13 });
  t = fai(t, 0, { type: 'costruisci', lav: 0, to: 18 });   // 18 diventa un secondo piano: Bruno è chiuso
  assert.strictEqual(t.status, 'gameOver');
  assert.deepStrictEqual(t.result, { winner: 0, motivo: 'bloccato' });
});

test('Apollo scambia il posto con un avversario', () => {
  let s = pos({ dei: ['apollo', 'pan'], h: { 13: 1 }, w: [[12, 0], [13, 24]], p: 0 });
  assert.ok(mosse(s).includes('0>13'));
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.deepStrictEqual(s.w, [[13, 0], [12, 24]]);
  // non si scambia salendo di due piani
  const t = pos({ dei: ['apollo', 'pan'], h: { 13: 2 }, w: [[12, 0], [13, 24]], p: 0 });
  assert.ok(!mosse(t).includes('0>13'));
  // senza poteri no
  const u = pos({ h: { 13: 1 }, w: [[12, 0], [13, 24]], p: 0 });
  assert.ok(!mosse(u).includes('0>13'));
});

test('Artemide si muove due volte, ma non torna al punto di partenza', () => {
  let s = pos({ dei: ['artemide', 'pan'], w: [[12, 0], [24, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.strictEqual(s.t.passo, 'muovi2');
  const m = mosse(s);
  assert.ok(!m.includes('0>12'), 'non torna indietro');
  assert.ok(m.includes('0>14'));
  assert.ok(K.azioni(s).some((a) => a.type === 'salta'));
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 14 });
  assert.strictEqual(s.t.passo, 'costruisci');
  // vince anche con la seconda mossa
  let v = pos({ dei: ['artemide', 'pan'], h: { 13: 2, 14: 3 }, w: [[12, 0], [24, 20]], p: 0 });
  v.h[12] = 1;
  v = fai(v, 0, { type: 'muovi', lav: 0, to: 13 });
  v = fai(v, 0, { type: 'muovi', lav: 0, to: 14 });
  assert.strictEqual(v.result.winner, 0);
  // oppure salta la seconda mossa
  let w = pos({ dei: ['artemide', 'pan'], w: [[12, 0], [24, 20]], p: 0 });
  w = fai(w, 0, { type: 'muovi', lav: 0, to: 13 });
  w = fai(w, 0, { type: 'salta' });
  assert.strictEqual(w.t.passo, 'costruisci');
});

test('Atena: se è salita, nel turno dopo l\'avversario non sale', () => {
  let s = pos({ dei: ['atena', 'pan'], h: { 13: 1, 17: 1 }, w: [[12, 0], [22, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 14 });
  assert.strictEqual(s.turn, 1);
  assert.ok(!mosse(s).includes('0>17'), 'non sale');
  assert.ok(mosse(s).includes('0>21'));
  s = fai(s, 1, { type: 'muovi', lav: 0, to: 21 });
  s = fai(s, 1, { type: 'costruisci', lav: 0, to: 16 });
  // Atena ora non sale: Bruno torna libero
  s = fai(s, 0, { type: 'muovi', lav: 1, to: 1 });
  s = fai(s, 0, { type: 'costruisci', lav: 1, to: 2 });
  assert.ok(mosse(s).includes('0>16'));
});

test('Atlante costruisce la cupola anche a terra', () => {
  let s = pos({ dei: ['atlante', 'pan'], w: [[12, 0], [24, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.ok(cantieri(s).includes('8c'));
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 8, cupola: true });
  assert.strictEqual(s.cupola[8], true); assert.strictEqual(s.h[8], 0);
  const t = pos({ w: [[12, 0], [24, 20]], p: 0 });
  const u = fai(t, 0, { type: 'muovi', lav: 0, to: 13 });
  no(u, 0, { type: 'costruisci', lav: 0, to: 8, cupola: true });
});

test('Demetra costruisce due volte, non sulla stessa casella', () => {
  let s = pos({ dei: ['demetra', 'pan'], w: [[12, 0], [24, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 8 });
  assert.strictEqual(s.t.passo, 'costruisci2'); assert.strictEqual(s.turn, 0);
  no(s, 0, { type: 'costruisci', lav: 0, to: 8 });
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 9 });
  assert.strictEqual(s.turn, 1); assert.strictEqual(s.h[8], 1); assert.strictEqual(s.h[9], 1);
  let t = pos({ dei: ['demetra', 'pan'], w: [[12, 0], [24, 20]], p: 0 });
  t = fai(t, 0, { type: 'muovi', lav: 0, to: 13 });
  t = fai(t, 0, { type: 'costruisci', lav: 0, to: 8 });
  t = fai(t, 0, { type: 'salta' });
  assert.strictEqual(t.turn, 1);
});

test('Efesto mette un altro blocco sullo stesso, ma non la cupola', () => {
  let s = pos({ dei: ['efesto', 'pan'], h: { 8: 1 }, w: [[12, 0], [24, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 8 });
  assert.strictEqual(s.t.passo, 'costruisci2');
  assert.deepStrictEqual(cantieri(s), ['8']);
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 8 });
  assert.strictEqual(s.h[8], 3); assert.strictEqual(s.turn, 1);
  // se il primo blocco fa il terzo piano, il secondo sarebbe una cupola: il turno finisce subito
  let t = pos({ dei: ['efesto', 'pan'], h: { 8: 2 }, w: [[12, 0], [24, 20]], p: 0 });
  t = fai(t, 0, { type: 'muovi', lav: 0, to: 13 });
  t = fai(t, 0, { type: 'costruisci', lav: 0, to: 8 });
  assert.strictEqual(t.turn, 1);
});

test('Ermes: in piano si muove lontano, anche con tutti e due i lavoratori, poi costruisce uno dei due', () => {
  let s = pos({ dei: ['ermes', 'pan'], h: { 13: 1 }, w: [[10, 0], [24, 20]], p: 0 });
  s.w[1] = [24, 19];
  K.preparaTurno(s, 0);
  const m = mosse(s);
  assert.ok(m.includes('0>14'), 'in piano, lontano');
  assert.ok(K.azioni(s).some((a) => a.type === 'salta'), 'può restare fermo');
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 14 });
  assert.strictEqual(s.t.passo, 'ermes');
  s = fai(s, 0, { type: 'muovi', lav: 1, to: 4 });
  assert.strictEqual(s.t.passo, 'costruisci');
  // costruisce uno dei due, a scelta
  assert.ok(cantieri(s).includes('3') && cantieri(s).includes('9'));
  s = fai(s, 0, { type: 'costruisci', lav: 1, to: 3 });
  assert.strictEqual(s.turn, 1);
  // se sale fa un turno normale
  let t = pos({ dei: ['ermes', 'pan'], h: { 11: 1 }, w: [[10, 0], [24, 20]], p: 0 });
  t = fai(t, 0, { type: 'muovi', lav: 0, to: 11 });
  assert.strictEqual(t.t.passo, 'costruisci'); assert.strictEqual(t.t.ermes, false);
  // nessuna mossa: costruisce e basta
  let u = pos({ dei: ['ermes', 'pan'], w: [[10, 0], [24, 20]], p: 0 });
  u = fai(u, 0, { type: 'salta' });
  assert.strictEqual(u.t.passo, 'costruisci');
  u = fai(u, 0, { type: 'costruisci', lav: 1, to: 1 });
  assert.strictEqual(u.turn, 1);
});

test('Minotauro spinge l\'avversario dritto indietro, se la casella dietro è libera', () => {
  let s = pos({ dei: ['minotauro', 'pan'], h: { 14: 2 }, w: [[12, 0], [13, 24]], p: 0 });
  assert.ok(mosse(s).includes('0>13'));
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.deepStrictEqual(s.w, [[13, 0], [14, 24]]);
  assert.strictEqual(s.status, 'playing');
  const t = pos({ dei: ['minotauro', 'pan'], cupole: [14], w: [[12, 0], [13, 24]], p: 0 });
  assert.ok(!mosse(t).includes('0>13'), 'dietro c\'è una cupola');
  const u = pos({ dei: ['minotauro', 'pan'], w: [[13, 0], [14, 24]], p: 0 });
  assert.ok(!mosse(u).includes('0>14'), 'dietro c\'è il bordo');
});

test('Pan vince scendendo di due piani', () => {
  let s = pos({ dei: ['pan', 'atena'], h: { 12: 2 }, w: [[12, 0], [24, 20]], p: 0 });
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.deepStrictEqual(s.result, { winner: 0, motivo: 'pan' });
  let t = pos({ dei: ['pan', 'atena'], h: { 12: 2, 13: 1 }, w: [[12, 0], [24, 20]], p: 0 });
  t = fai(t, 0, { type: 'muovi', lav: 0, to: 13 });
  assert.strictEqual(t.status, 'playing');
});

test('Prometeo costruisce prima e dopo, ma allora non sale', () => {
  let s = pos({ dei: ['prometeo', 'pan'], h: { 13: 1 }, w: [[12, 0], [24, 20]], p: 0 });
  assert.ok(cantieri(s).includes('7'), 'può costruire prima');
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 7 });
  assert.strictEqual(s.t.passo, 'muovi'); assert.strictEqual(s.t.lav, 0);
  assert.ok(!mosse(s).includes('0>13'), 'non sale');
  assert.ok(!mosse(s).some((m) => m.startsWith('1>')), 'muove lo stesso lavoratore');
  s = fai(s, 0, { type: 'muovi', lav: 0, to: 11 });
  s = fai(s, 0, { type: 'costruisci', lav: 0, to: 10 });
  assert.strictEqual(s.turn, 1);
  // senza costruire prima può salire
  const t = pos({ dei: ['prometeo', 'pan'], h: { 13: 1 }, w: [[12, 0], [24, 20]], p: 0 });
  assert.ok(mosse(t).includes('0>13'));
});

test('preparazione con i poteri: lo sfidante offre due dei, l\'altro sceglie, lo sfidante decide chi comincia', () => {
  K._setRng(mulberry32(7));
  let s = K.startLocal(['Anna', 'Bruno'], true);
  const sf = s.sfidante, al = 1 - sf;
  assert.strictEqual(s.fase, 'offri'); assert.deepStrictEqual(K.attesi(s), [sf]);
  no(s, sf, { type: 'offri', dei: ['apollo', 'apollo'] });
  no(s, sf, { type: 'offri', dei: ['apollo', 'zeus'] });
  s = fai(s, sf, { type: 'offri', dei: ['apollo', 'pan'] });
  assert.deepStrictEqual(K.attesi(s), [al]);
  no(s, al, { type: 'prendi', dio: 'atena' });
  s = fai(s, al, { type: 'prendi', dio: 'pan' });
  assert.strictEqual(s.dei[al], 'pan'); assert.strictEqual(s.dei[sf], 'apollo');
  s = fai(s, sf, { type: 'primo', p: al });
  assert.strictEqual(s.fase, 'piazza'); assert.deepStrictEqual(K.attesi(s), [al]);
  K._setRng(null);
});

test('stanze: si entra, si aggiunge un bot, si scelgono i poteri, si comincia', () => {
  let s = K.newGame({ key: 'a', name: 'Anna' });
  let r = K.addBot(s, 'medio', 'Eco'); assert.ok(r.ok);
  assert.ok(!K.join(r.state, 'b', 'Bruno').ok, 'pieno');
  r = K.removeBot(r.state, 1); assert.ok(r.ok); s = r.state;
  r = K.join(s, 'b', 'Bruno'); assert.ok(r.ok); s = r.state;
  r = K.setPoteri(s, true); assert.ok(r.ok); s = r.state;
  r = K.startGame(s); assert.ok(r.ok); s = r.state;
  assert.strictEqual(s.fase, 'offri');
  assert.strictEqual(K.seatOf(s, 'b'), 1);
});

test('300 partite a caso, con e senza poteri: finiscono sempre e ogni mossa scelta è valida', () => {
  const rnd = mulberry32(42);
  K._setRng(rnd);
  let vinte = { sale: 0, pan: 0, bloccato: 0 }, passi = 0;
  for (let g = 0; g < 300; g++) {
    const poteri = g % 3 !== 0;
    let s = K.startLocal(['A', 'B'], poteri);
    let n = 0;
    while (s.status === 'playing' && n++ < 2000) {
      const p = K.nextActor(s);
      let m;
      if (s.fase === 'offri') { const d = K.shuffle(K.DEI.map((x) => x.id)); m = { type: 'offri', dei: [d[0], d[1]] }; }
      else if (s.fase === 'prendi') m = { type: 'prendi', dio: s.offerti[Math.floor(rnd() * 2)] };
      else if (s.fase === 'primo') m = { type: 'primo', p: Math.floor(rnd() * 2) };
      else if (s.fase === 'piazza') { const lib = []; for (let i = 0; i < 25; i++) if (!K.chi(s, i)) lib.push(i); m = { type: 'piazza', to: lib[Math.floor(rnd() * lib.length)] }; }
      else { const az = K.azioni(s); assert.ok(az.length, 'deve esserci una mossa'); m = az[Math.floor(rnd() * az.length)]; }
      const r = K.act(s, p, m);
      assert.ok(r.ok, r.error);
      s = r.state; passi++;
    }
    assert.strictEqual(s.status, 'gameOver', 'partita ' + g + ' non finita');
    vinte[s.result.motivo]++;
    // controlli di coerenza: niente lavoratori sovrapposti o sulle cupole
    const tutti = s.w[0].concat(s.w[1]);
    assert.strictEqual(new Set(tutti).size, 4);
    tutti.forEach((x) => assert.ok(!s.cupola[x]));
  }
  console.log('  finali: ' + JSON.stringify(vinte) + ', ' + passi + ' mosse');
  K._setRng(null);
});

if (fallite) { console.log(fallite + ' prove fallite'); process.exit(1); }
console.log('Tutte le prove passate.');
