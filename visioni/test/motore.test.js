// Prove delle regole di Visioni: node visioni/test/motore.test.js
const assert = require('assert');
const K = require('../motore.js');

let fallite = 0;
function test(nome, fn) {
  try { fn(); console.log('✓ ' + nome); } catch (e) { fallite++; console.log('✗ ' + nome + '\n  FALLITO: ' + e.message); }
}
function ok(r) { assert.ok(r.ok, r.error); return r.state; }

// Una partita pronta al racconto, con mani note: il giocatore p ha le carte p*10+1 … p*10+mano.
function mk(n, narr) {
  let s = K.newGame({ names: Array.from({ length: n }, (_, i) => 'G' + i) });
  s = ok(K.startGame(s));
  const m = K.manoDi(n);
  for (let p = 0; p < n; p++) s.hand[p] = Array.from({ length: m }, (_, i) => p * 10 + i + 1);
  const usate = new Set([].concat(...Object.values(s.hand)));
  s.deck = Array.from({ length: K.N_CARTE }, (_, i) => i + 1).filter((c) => !usate.has(c));
  s.narr = narr || 0; s.fase = 'racconto';
  return s;
}
// racconta, gioca (la prima carta, o le prime due in tre) e vota secondo «voti»: {giocatore: carta}
function turno(s, voti, frase) {
  const k = s.seats.length, q = K.giocateDi(k);
  s = ok(K.act(s, s.narr, { type: 'racconta', carta: s.hand[s.narr][0], frase: frase || 'Un sogno' }));
  for (let i = 1; i < k; i++) { const p = (s.narr + i) % k; s = ok(K.act(s, p, { type: 'gioca', carte: s.hand[p].slice(0, q) })); }
  assert.strictEqual(s.fase, 'voto');
  for (const p of Object.keys(voti)) s = ok(K.act(s, +p, { type: 'vota', carta: voti[p] }));
  return s;
}

test('preparazione: 84 carte, 6 in mano (7 in tre), tutte diverse', () => {
  for (let n = 3; n <= 6; n++) {
    const s = ok(K.startGame(K.newGame({ names: Array.from({ length: n }, (_, i) => 'G' + i) })));
    const tutte = s.deck.concat(...Object.values(s.hand));
    assert.strictEqual(tutte.length, 84);
    assert.strictEqual(new Set(tutte).size, 84);
    for (let p = 0; p < n; p++) assert.strictEqual(s.hand[p].length, n === 3 ? 7 : 6);
    assert.ok(s.narr >= 0 && s.narr < n);
    assert.strictEqual(s.fase, 'racconto');
    assert.deepStrictEqual(K.attesi(s), [s.narr]);
  }
  assert.ok(!K.startGame(K.newGame({ names: ['A', 'B'] })).ok, 'in due non si gioca');
});

test('il racconto: carta della mano e frase (o «la dico a voce»)', () => {
  let s = mk(4);
  assert.ok(!K.act(s, 1, { type: 'racconta', carta: 11, frase: 'x' }).ok, 'racconta solo il Narratore');
  assert.ok(!K.act(s, 0, { type: 'racconta', carta: 11, frase: 'x' }).ok, 'carta non sua');
  assert.ok(!K.act(s, 0, { type: 'racconta', carta: 1, frase: '   ' }).ok, 'serve la frase');
  const v = ok(K.act(s, 0, { type: 'racconta', carta: 1, voce: true }));
  assert.strictEqual(v.voce, true);
  s = ok(K.act(s, 0, { type: 'racconta', carta: 1, frase: '  Il   mare\n di notte ' + 'x'.repeat(100) }));
  assert.ok(s.frase.startsWith('Il mare di notte') && s.frase.length === K.FRASE_MAX);
  assert.strictEqual(s.carta, 1);
  assert.ok(s.hand[0].indexOf(1) < 0);
  assert.strictEqual(s.fase, 'scelta');
  assert.deepStrictEqual(K.attesi(s), [1, 2, 3]);
});

test('la scelta: una carta a testa, in qualsiasi ordine; poi le carte si mescolano', () => {
  let s = mk(4);
  s = ok(K.act(s, 0, { type: 'racconta', carta: 1, frase: 'Attesa' }));
  assert.ok(!K.act(s, 0, { type: 'gioca', carte: [2] }).ok, 'il Narratore non gioca');
  assert.ok(!K.act(s, 2, { type: 'gioca', carte: [21, 22] }).ok, 'una carta sola in quattro');
  assert.ok(!K.act(s, 2, { type: 'gioca', carte: [11] }).ok, 'carta di un altro');
  s = ok(K.act(s, 3, { type: 'gioca', carte: [31] }));
  assert.ok(!K.act(s, 3, { type: 'gioca', carte: [32] }).ok, 'non si cambia idea');
  s = ok(K.act(s, 1, { type: 'gioca', carte: [11] }));
  assert.strictEqual(s.fase, 'scelta');
  assert.deepStrictEqual(K.attesi(s), [2]);
  s = ok(K.act(s, 2, { type: 'gioca', carte: [21] }));
  assert.strictEqual(s.fase, 'voto');
  assert.deepStrictEqual(s.tavolo.slice().sort((a, b) => a - b), [1, 11, 21, 31]);
  assert.deepStrictEqual(K.attesi(s), [1, 2, 3]);
});

test('il voto: non la propria carta, una volta sola', () => {
  let s = mk(4);
  s = ok(K.act(s, 0, { type: 'racconta', carta: 1, frase: 'Attesa' }));
  for (const p of [1, 2, 3]) s = ok(K.act(s, p, { type: 'gioca', carte: [p * 10 + 1] }));
  assert.ok(!K.act(s, 0, { type: 'vota', carta: 11 }).ok, 'il Narratore non vota');
  assert.ok(!K.act(s, 1, { type: 'vota', carta: 11 }).ok, 'non la propria');
  assert.ok(!K.act(s, 1, { type: 'vota', carta: 99 }).ok, 'solo carte del tavolo');
  s = ok(K.act(s, 1, { type: 'vota', carta: 1 }));
  assert.ok(!K.act(s, 1, { type: 'vota', carta: 21 }).ok, 'una volta sola');
});

test('punti: alcuni trovano la carta del Narratore', () => {
  // 0 narra la 1; 1 la trova, 2 vota la carta di 3, 3 vota la carta di 1
  const s = turno(mk(4), { 1: 1, 2: 31, 3: 11 });
  assert.strictEqual(s.fase, 'svelamento');
  assert.deepStrictEqual(s.esito.guadagni, [3, 3 + 1, 0, 1]);
  assert.deepStrictEqual(s.punti, [3, 4, 0, 1]);
  assert.strictEqual(s.esito.tipo, 'alcuni');
  assert.deepStrictEqual(s.esito.trovati, [1]);
  assert.strictEqual(s.esito.chi[31], 3);
});

test('punti: tutti la trovano, o nessuno', () => {
  let s = turno(mk(4), { 1: 1, 2: 1, 3: 1 });
  assert.strictEqual(s.esito.tipo, 'tutti');
  assert.deepStrictEqual(s.punti, [0, 2, 2, 2]);
  // nessuno: 1 vota la carta di 2, 2 quella di 3, 3 quella di 2 → 2 prende due voti
  s = turno(mk(4), { 1: 21, 2: 31, 3: 21 });
  assert.strictEqual(s.esito.tipo, 'nessuno');
  assert.deepStrictEqual(s.punti, [0, 2, 2 + 2, 2 + 1]);
});

test('in tre: due carte a testa, si vota su cinque, 4 punti se la trova uno solo', () => {
  let s = mk(3);
  assert.strictEqual(s.hand[1].length, 7);
  s = ok(K.act(s, 0, { type: 'racconta', carta: 1, frase: 'Lontano' }));
  assert.ok(!K.act(s, 1, { type: 'gioca', carte: [11] }).ok, 'in tre se ne danno due');
  assert.ok(!K.act(s, 1, { type: 'gioca', carte: [11, 11] }).ok, 'due carte diverse');
  s = ok(K.act(s, 1, { type: 'gioca', carte: [11, 12] }));
  s = ok(K.act(s, 2, { type: 'gioca', carte: [21, 22] }));
  assert.strictEqual(s.tavolo.length, 5);
  assert.ok(!K.act(s, 1, { type: 'vota', carta: 12 }).ok, 'nemmeno la seconda carta propria');
  s = ok(K.act(s, 1, { type: 'vota', carta: 1 }));
  s = ok(K.act(s, 2, { type: 'vota', carta: 12 }));
  assert.deepStrictEqual(s.punti, [4, 4 + 1, 0]);
  // tutti e due la trovano: 0 e 2 e 2
  s = mk(3);
  s = ok(K.act(s, 0, { type: 'racconta', carta: 1, frase: 'Lontano' }));
  s = ok(K.act(s, 1, { type: 'gioca', carte: [11, 12] }));
  s = ok(K.act(s, 2, { type: 'gioca', carte: [21, 22] }));
  s = ok(K.act(s, 1, { type: 'vota', carta: 1 }));
  s = ok(K.act(s, 2, { type: 'vota', carta: 1 }));
  assert.deepStrictEqual(s.punti, [0, 2, 2]);
});

test('fine turno: si pesca fino a 6, il Narratore passa al giocatore dopo', () => {
  let s = turno(mk(4, 3), { 0: 31, 1: 31, 2: 31 });   // narra 3, con la sua carta 31
  assert.ok(!K.act(s, 0, { type: 'racconta', carta: 2, frase: 'x' }).ok);
  s = ok(K.act(s, 1, { type: 'avanti' }));
  assert.strictEqual(s.narr, 0);
  assert.strictEqual(s.fase, 'racconto');
  for (let p = 0; p < 4; p++) assert.strictEqual(s.hand[p].length, 6);
  assert.strictEqual(s.scarti.length, 4);
  assert.ok(!K.act(s, 1, { type: 'avanti' }).ok, 'una volta sola');
});

test('la partita finisce quando si pesca l\'ultima carta: vince chi ha più punti, anche a pari merito', () => {
  let s = turno(mk(4), { 1: 1, 2: 31, 3: 11 });   // punti 3 4 0 1
  s.deck = s.deck.slice(0, 3);                    // ne mancano 4 per riempire le mani: finisce
  s = ok(K.act(s, 2, { type: 'avanti' }));
  assert.strictEqual(s.status, 'gameOver');
  assert.deepStrictEqual(s.result.winners, [1]);
  assert.strictEqual(s.deck.length, 0);
  s = turno(mk(4), { 1: 1, 2: 1, 3: 1 });         // 0 2 2 2
  s.deck = s.deck.slice(0, 4);                    // esce proprio l'ultima: finisce lo stesso
  s = ok(K.act(s, 0, { type: 'avanti' }));
  assert.strictEqual(s.status, 'gameOver');
  assert.deepStrictEqual(s.result.winners, [1, 2, 3]);
  s = turno(mk(4), { 1: 1, 2: 1, 3: 1 });
  s.deck = s.deck.slice(0, 5);                    // ne resta una: si continua
  s = ok(K.act(s, 0, { type: 'avanti' }));
  assert.strictEqual(s.status, 'playing');
  const r = K.rematch(s); assert.ok(!r.ok, 'la rivincita solo a partita finita');
});

test('quello che vede un giocatore: niente mani altrui, niente carta del Narratore prima dello svelamento', () => {
  let s = mk(4);
  s = ok(K.act(s, 0, { type: 'racconta', carta: 1, frase: 'Attesa' }));
  s = ok(K.act(s, 1, { type: 'gioca', carte: [11] }));
  let v = K.vista(s, 2);
  assert.strictEqual(v.carta, null);
  assert.deepStrictEqual(v.hand[1], [0, 0, 0, 0, 0]);
  assert.deepStrictEqual(v.giocate[1], [0]);
  assert.ok(v.deck.every((c) => c === 0));
  assert.deepStrictEqual(K.vista(s, 0).hand[0], s.hand[0]);
  assert.strictEqual(K.vista(s, 0).carta, 1, 'il Narratore la sua carta la sa');
  s = ok(K.act(s, 2, { type: 'gioca', carte: [21] }));
  s = ok(K.act(s, 3, { type: 'gioca', carte: [31] }));
  s = ok(K.act(s, 1, { type: 'vota', carta: 21 }));
  v = K.vista(s, 2);
  assert.strictEqual(v.voti[1], 0, 'si sa che ha votato, non cosa');
  assert.deepStrictEqual(K.attesi(v), [2, 3]);
});

test('online: bot e posti in sala d\'attesa, rivincita', () => {
  let w = K.newGame({ name: 'Anna', key: 'k1' });
  w = ok(K.join(w, 'k2', 'Bruno'));
  assert.ok(!K.join(w, 'k2', 'Bruno').ok);
  w = ok(K.addBot(w, 'medio', 'Luna'));
  assert.ok(!K.startGame(K.removeBot(w, 2).state).ok, 'in due no');
  w = ok(K.addBot(w, 'facile', 'Nebbia'));
  w = ok(K.removeBot(w, 2));
  assert.deepStrictEqual(w.bots, { 2: 'facile' });
  w = ok(K.startGame(w));
  assert.strictEqual(K.seatOf(w, 'k2'), 1);
  const b = K.startBots(['Io', 'A', 'B', 'C'], 'difficile');
  assert.strictEqual(b.mode, 'bot');
  assert.deepStrictEqual(b.bots, { 1: 'difficile', 2: 'difficile', 3: 'difficile' });
});

// Partite intere a caso: le carte non si perdono e non si duplicano, i punti tornano, la partita finisce.
const PARTITE = +(process.env.PARTITE || 200);
test(PARTITE + ' partite a caso da 3 a 6 giocatori', () => {
  let turni = 0;
  for (let g = 0; g < PARTITE; g++) {
    const k = 3 + (g % 4);
    let s = ok(K.startGame(K.newGame({ names: Array.from({ length: k }, (_, i) => 'G' + i) })));
    let guardia = 0;
    while (s.status === 'playing' && ++guardia < 500) {
      const att = K.attesi(s);
      if (s.fase === 'racconto') s = ok(K.act(s, s.narr, { type: 'racconta', carta: s.hand[s.narr][K.randInt(s.hand[s.narr].length)], frase: 'f' }));
      else if (s.fase === 'scelta') { const p = att[K.randInt(att.length)]; s = ok(K.act(s, p, { type: 'gioca', carte: K.shuffle(s.hand[p].slice()).slice(0, K.giocateDi(k)) })); }
      else if (s.fase === 'voto') { const p = att[K.randInt(att.length)]; const ok2 = s.tavolo.filter((c) => s.giocate[p].indexOf(c) < 0); s = ok(K.act(s, p, { type: 'vota', carta: ok2[K.randInt(ok2.length)] })); }
      else if (s.fase === 'svelamento') {
        const somma = s.esito.guadagni.reduce((a, b) => a + b, 0);
        assert.ok(somma >= 0 && somma <= 3 * k + k, 'punti di un turno');
        s = ok(K.act(s, K.randInt(k), { type: 'avanti' }));
      }
      if (s.status === 'playing') {
        const tutte = s.deck.concat(s.scarti, s.tavolo.length && s.fase !== 'racconto' ? [] : [], ...Object.values(s.hand));
        const inGioco = s.fase === 'scelta' ? [s.carta].concat(...Object.values(s.giocate)) : s.fase === 'voto' || s.fase === 'svelamento' ? s.tavolo : [];
        const conta = tutte.concat(inGioco);
        assert.strictEqual(conta.length, 84, 'carte in tutto');
        assert.strictEqual(new Set(conta).size, 84, 'carte doppie');
      }
    }
    assert.strictEqual(s.status, 'gameOver');
    const max = Math.max(...s.punti);
    assert.ok(s.result.winners.every((w) => s.punti[w] === max));
    turni += s.result.turni;
  }
  console.log('  turni medi a partita: ' + (turni / PARTITE).toFixed(1));
});

if (fallite) { console.log(fallite + ' prove fallite'); process.exit(1); }
console.log('Tutte le prove passate.');
