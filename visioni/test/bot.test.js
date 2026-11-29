// Prove dei bot di Visioni: node visioni/test/bot.test.js
const assert = require('assert');
const K = require('../motore.js');
const B = require('../bot.js');

function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let fallite = 0;
function test(nome, fn) { try { fn(); console.log('✓ ' + nome); } catch (e) { fallite++; console.log('✗ ' + nome + '\n  FALLITO: ' + e.message); } }

test('le parole: radici, plurali, verbi e parole vuote', () => {
  assert.deepStrictEqual(B.radici('Le stelle e la stella'), ['stell']);
  assert.strictEqual(B.radice('volare'), B.radice('volo'));
  assert.strictEqual(B.radice('Città'), B.radice('citta'));
  assert.strictEqual(B.radice('viaggi'), B.radice('viaggio'));
  assert.deepStrictEqual(B.radici("Dell'oceano, di notte!"), ['ocean', 'nott']);
});

test('somiglianza: la carta giusta vince sulle altre', () => {
  // 2: scala per la luna; 3: pesce in gabbia; 14: barchetta nella tempesta
  assert.ok(B.somiglianza(2, B.radici('salire fino alla luna')) > B.somiglianza(3, B.radici('salire fino alla luna')));
  assert.ok(B.somiglianza(3, B.radici('prigione')) > 0.5);
  assert.ok(B.somiglianza(14, B.radici('oceano in burrasca')) > 0, 'parola vicina: oceano e mare');
});

test('i bot non sbirciano: con le carte nascoste diverse la mossa è la stessa', () => {
  for (let g = 0; g < 40; g++) {
    let s = K.startBots(['Io', 'A', 'B', 'C'], 'difficile');
    // si va avanti a caso fino a una fase con i bot da muovere
    let k = 0;
    while (s.status === 'playing' && ++k < 300) {
      const att = K.attesi(s);
      if (!att.length) { s = K.act(s, 0, { type: 'avanti' }).state; continue; }
      const p = att[0];
      const m1 = B.mossa(s, p, 'difficile', mulberry32(g * 100 + k));
      // stesse cose visibili, cose nascoste rimescolate: mani degli altri, mazzo, carta del Narratore
      const t = K.clone(s);
      for (let q = 0; q < 4; q++) if (q !== p) t.hand[q] = t.hand[q].map((c) => 1000 + c);
      t.deck.reverse();
      if (t.fase === 'scelta' && p !== t.narr) t.carta = 999;
      const m2 = B.mossa(t, p, 'difficile', mulberry32(g * 100 + k));
      assert.deepStrictEqual(m1, m2);
      s = K.act(s, p, m1).state;
    }
  }
});

test('partite intere di soli bot: finiscono sempre e le mosse sono valide', () => {
  const rnd = mulberry32(7);
  for (let g = 0; g < 120; g++) {
    const k = 3 + (g % 4), lv = ['facile', 'medio', 'difficile'];
    let s = K.startBots(Array.from({ length: k }, (_, i) => 'B' + i), 'medio');
    for (let i = 0; i < k; i++) s.bots[i] = lv[(g + i) % 3];
    let n = 0;
    while (s.status === 'playing' && ++n < 600) {
      const att = K.attesi(s);
      if (!att.length) { s = K.act(s, n % k, { type: 'avanti' }).state; continue; }
      const p = att[Math.floor(rnd() * att.length)], m = B.mossa(s, p, s.bots[p], rnd);
      const r = K.act(s, p, m);
      assert.ok(r.ok, r.error + ' ' + JSON.stringify(m));
      s = r.state;
    }
    assert.strictEqual(s.status, 'gameOver');
  }
});

// I livelli: in partite a quattro con un bot per livello (più un medio), il difficile fa più punti del facile.
const N = +(process.env.PARTITE || 300);
test('livelli in ordine di forza (' + N + ' partite a quattro)', () => {
  const rnd = mulberry32(99);
  const punti = { facile: 0, medio: 0, difficile: 0 }, vinte = { facile: 0, medio: 0, difficile: 0 }, quanti = { facile: 0, medio: 0, difficile: 0 };
  const esiti = { tutti: 0, nessuno: 0, alcuni: 0 };
  for (let g = 0; g < N; g++) {
    const lv = K.shuffle(['facile', 'medio', 'difficile', 'medio']);
    let s = K.startBots(lv, 'medio');
    lv.forEach((l, i) => { s.bots[i] = l; });
    let n = 0;
    while (s.status === 'playing' && ++n < 600) {
      const att = K.attesi(s);
      if (!att.length) { esiti[s.esito.tipo]++; s = K.act(s, 0, { type: 'avanti' }).state; continue; }
      const p = att[0];
      s = K.act(s, p, B.mossa(s, p, s.bots[p], rnd)).state;
    }
    lv.forEach((l, i) => { punti[l] += s.punti[i]; quanti[l]++; });
    s.result.winners.forEach((w) => { vinte[lv[w]] += 1 / s.result.winners.length; });
  }
  const media = (l) => punti[l] / quanti[l];
  console.log('  punti medi: facile ' + media('facile').toFixed(1) + ', medio ' + media('medio').toFixed(1) + ', difficile ' + media('difficile').toFixed(1));
  console.log('  vittorie: facile ' + (vinte.facile / N * 100).toFixed(0) + '%, medio (due bot) ' + (vinte.medio / N * 100).toFixed(0) + '%, difficile ' + (vinte.difficile / N * 100).toFixed(0) + '%');
  const tot = esiti.tutti + esiti.nessuno + esiti.alcuni;
  console.log('  turni: trovata da alcuni ' + (esiti.alcuni / tot * 100).toFixed(0) + '%, da tutti ' + (esiti.tutti / tot * 100).toFixed(0) + '%, da nessuno ' + (esiti.nessuno / tot * 100).toFixed(0) + '%');
  assert.ok(media('difficile') > media('medio') && media('medio') > media('facile'), 'il più forte fa più punti');
});

if (fallite) { console.log(fallite + ' prove fallite'); process.exit(1); }
console.log('Tutte le prove passate.');
