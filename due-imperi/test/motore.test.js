// Prove delle regole di Due Imperi: node due-imperi/test/motore.test.js
const assert = require('assert');
const K = require('../motore.js');

let fallite = 0;
function test(nome, fn) { try { fn(); console.log('✓ ' + nome); } catch (e) { fallite++; console.log('✗ ' + nome + '\n  FALLITO: ' + (e && e.stack || e)); } }
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const byName = (n) => { const c = K.CARTE.find((x) => x.nome === n); assert.ok(c, 'carta ' + n); return c.id; };
function fai(s, m) { const r = K.act(s, K.nextActor(s), m); assert.ok(r.ok, JSON.stringify(m) + ': ' + r.error); return r.state; }

// Una partita già in gioco (era I), con meraviglie scelte in ordine.
function inGioco(seme) {
  K._setRng(mulberry32(seme || 1));
  let s = K.startLocal(['Anna', 'Bruno']);
  while (s.fase === 'meraviglie') s = fai(s, K.azioni(s)[0]);
  K._setRng(null);
  return s;
}
// Mette una carta su uno spazio libero della struttura (per provare una mossa precisa).
function metti(s, id) { const i = K.liberi(s)[0]; s.struttura[i].c = id; return i; }

test('le carte: 23 + 23 + 20 + 7 gilde, simboli scientifici a coppie, catene che tornano', () => {
  const per = (f) => K.CARTE.filter(f).length;
  assert.strictEqual(K.CARTE.length, 73);
  assert.strictEqual(per((c) => c.eta === 1), 23);
  assert.strictEqual(per((c) => c.eta === 2), 23);
  assert.strictEqual(per((c) => c.eta === 3 && c.col !== 'viola'), 20);
  assert.strictEqual(per((c) => c.col === 'viola'), 7);
  const sci = {};
  K.CARTE.forEach((c) => { if (c.sci) sci[c.sci] = (sci[c.sci] || 0) + 1; });
  assert.deepStrictEqual(Object.keys(sci).sort(), ['globo', 'meridiana', 'mortaio', 'penna', 'ruota', 'squadra']);
  Object.values(sci).forEach((n) => assert.strictEqual(n, 2));
  K.CARTE.filter((c) => c.da).forEach((c) => {
    const src = K.CARTE.filter((x) => x.catena === c.da);
    assert.strictEqual(src.length, 1, c.nome);
    assert.ok(src[0].eta < c.eta, c.nome + ' viene da un\'era prima');
  });
  assert.strictEqual(K.MERAVIGLIE.length, 12); assert.strictEqual(K.PROGRESSI.length, 10);
});

test('le tre disposizioni: 20 carte, 12 scoperte, quelle libere all\'inizio sono la fila in fondo', () => {
  [1, 2, 3].forEach((eta) => {
    const L = K.LAYOUT[eta];
    assert.strictEqual(L.length, 20);
    assert.strictEqual(L.filter((x) => x.su).length, 12);
    const s = { eta, struttura: L.map((l, i) => ({ c: i + 1, su: l.su })) };
    const lib = K.liberi(s);
    assert.strictEqual(lib.length, eta === 1 ? 6 : 2, 'era ' + eta);
    lib.forEach((i) => assert.ok(s.struttura[i].su));
  });
  // era III: le due carte della fila stretta sono coperte da due carte ciascuna
  const L3 = K.LAYOUT[3];
  L3.filter((x) => x.r === 3).forEach((x) => assert.strictEqual(x.coperta.length, 2));
  L3.filter((x) => x.r === 2).forEach((x) => assert.strictEqual(x.coperta.length, 1));
});

test('scelta delle meraviglie: A 1, B 2, A l\'ultima; poi B 1, A 2, B l\'ultima', () => {
  K._setRng(mulberry32(3));
  let s = K.startLocal(['Anna', 'Bruno']);
  const a = s.primo, b = 1 - a, chi = [];
  while (s.fase === 'meraviglie') { chi.push(K.nextActor(s)); s = fai(s, K.azioni(s)[0]); }
  assert.deepStrictEqual(chi, [a, b, b, b, a, a]);
  assert.strictEqual(s.meraviglie[0].length, 4); assert.strictEqual(s.meraviglie[1].length, 4);
  assert.strictEqual(s.fase, 'gioco'); assert.strictEqual(s.eta, 1); assert.strictEqual(s.turn, a);
  assert.strictEqual(s.struttura.length, 20);
  assert.strictEqual(s.progressi.length, 5); assert.strictEqual(s.progFuori.length, 5);
  K._setRng(null);
});

test('costi: commercio a 2 + produzione avversaria, riserve a 1, catene gratis, scelte, sconti', () => {
  const s = inGioco(5);
  s.citta = [[], []]; s.monete = [20, 20];
  const terme = K.carta(byName('Terme'));           // 1 pietra
  assert.strictEqual(K.costo(s, 0, terme).monete, 2);
  s.citta[1].push(byName('Cava di pietra'), byName('Cava a terrazze'));   // l'avversario fa 3 pietre
  assert.strictEqual(K.costo(s, 0, terme).monete, 5);
  s.citta[0].push(byName('Riserva di pietra'));
  assert.strictEqual(K.costo(s, 0, terme).monete, 1);
  s.citta[0].push(byName('Cava di pietra'));
  assert.strictEqual(K.costo(s, 0, terme).monete, 0);
  // catena: Teatro → Statua gratis
  const statua = K.carta(byName('Statua'));
  assert.strictEqual(K.costo(s, 0, statua).gratis, false);
  s.citta[0].push(byName('Teatro'));
  assert.deepStrictEqual([K.costo(s, 0, statua).gratis, K.costo(s, 0, statua).monete], [true, 0]);
  // le carte gialle con la scelta coprono una risorsa a turno
  const t = inGioco(6); t.citta = [[byName('Caravanserraglio')], []];
  assert.strictEqual(K.costo(t, 0, K.carta(byName('Acquedotto'))).monete, 4);   // 3 pietre: una dalla scelta, due a 2
  // Muratura: le carte blu costano 2 risorse in meno (le più care)
  t.progMiei[0].push('muratura');
  assert.strictEqual(K.costo(t, 0, K.carta(byName('Acquedotto'))).monete, 0);
  // Architettura per le meraviglie
  const u = inGioco(7); u.citta = [[], []];
  assert.strictEqual(K.costo(u, 0, K.MER.piramidi, true).monete, 8);   // 3 pietre + 1 papiro a 2
  u.progMiei[0].push('architettura');
  assert.strictEqual(K.costo(u, 0, K.MER.piramidi, true).monete, 4);
  // monete della carta
  assert.strictEqual(K.costo(u, 0, K.carta(byName('Pretorio'))).monete, 8);
});

test('scartare dà 2 monete più 1 per ogni carta gialla; l\'Economia gira le monete del commercio', () => {
  let s = inGioco(8);
  s.citta = [[byName('Taverna'), byName('Birreria')], []]; s.monete = [5, 5];
  const i = K.liberi(s)[0];
  s = fai(s, { type: 'scarta', slot: i });
  assert.strictEqual(s.monete[s.turn === 0 ? 1 : 0] !== undefined, true);
  let t = inGioco(9);
  const p = t.turn, q = 1 - p;
  t.citta = [[], []]; t.monete = [10, 10]; t.progMiei[q] = ['economia'];
  const slot = metti(t, byName('Terme'));
  t = fai(t, { type: 'costruisci', slot });
  assert.deepStrictEqual([t.monete[p], t.monete[q]], [8, 12]);
  let v = inGioco(10);
  const pv = v.turn; v.citta[pv] = [byName('Taverna'), byName('Birreria')]; v.monete = [3, 3];
  const sv = K.liberi(v)[0];
  v = fai(v, { type: 'scarta', slot: sv });
  assert.strictEqual(v.monete[pv], 3 + 4);
});

test('esercito: gli scudi spingono la pedina, i saccheggi tolgono 2 e 5 monete, a 9 si vince', () => {
  let s = inGioco(11);
  const p = s.turn, q = 1 - p, dir = p === 0 ? 1 : -1;
  s.monete = [10, 10]; s.citta = [[], []];
  s.conflitto = 2 * dir;
  const slot = metti(s, byName('Torre di guardia'));
  s = fai(s, { type: 'costruisci', slot });
  assert.strictEqual(s.conflitto, 3 * dir); assert.strictEqual(s.monete[q], 8); assert.strictEqual(s.saccheggi[q][0], false);
  // il saccheggio vale una volta sola
  s.conflitto = 2 * dir; s.turn = p;
  const slot2 = metti(s, byName('Guarnigione'));
  s.citta[p].push(byName('Pozza d\'argilla'));
  s = fai(s, { type: 'costruisci', slot: slot2 });
  assert.strictEqual(s.monete[q], 8);
  // supremazia militare
  let t = inGioco(12);
  const pt = t.turn;
  t.conflitto = 7 * (pt === 0 ? 1 : -1); t.citta[pt] = [byName('Cava di pietra'), byName('Cava di pietra')]; t.monete = [10, 10];
  const sl = metti(t, byName('Mura'));
  t = fai(t, { type: 'costruisci', slot: sl });
  assert.strictEqual(t.status, 'gameOver'); assert.deepStrictEqual(t.result.winners, [pt]); assert.strictEqual(t.result.motivo, 'militare');
  // Strategia: uno scudo in più sulle carte rosse
  let u = inGioco(13);
  const pu = u.turn, du = pu === 0 ? 1 : -1;
  u.progMiei[pu] = ['strategia']; u.conflitto = 0;
  const su = metti(u, byName('Torre di guardia'));
  u = fai(u, { type: 'costruisci', slot: su });
  assert.strictEqual(u.conflitto, 2 * du);
});

test('scienza: una coppia fa scegliere un gettone, sei simboli diversi vincono (anche con la Legge)', () => {
  let s = inGioco(14);
  const p = s.turn;
  s.citta[p] = [byName('Scrittoio')]; s.monete = [20, 20];
  s.citta[p].push(byName('Cava di pietra'), byName('Deposito di legname'), byName('Vetreria'));
  const slot = metti(s, byName('Biblioteca'));
  s = fai(s, { type: 'costruisci', slot });
  assert.strictEqual(K.nextActor(s), p); assert.strictEqual(s.attesa[0].tipo, 'progresso');
  const g = s.progressi[0];
  s = fai(s, { type: 'progresso', g });
  assert.ok(s.progMiei[p].includes(g)); assert.strictEqual(s.progressi.length, 4);
  assert.strictEqual(K.nextActor(s), 1 - p);
  // supremazia scientifica: cinque simboli diversi più la Legge
  let t = inGioco(15);
  const pt = t.turn;
  t.citta[pt] = ['Bottega', 'Speziale', 'Scrittoio', 'Farmacia', 'Accademia'].map(byName);
  t.progressi = ['legge', 'filosofia', 'agricoltura', 'economia', 'strategia'];
  t.citta[pt].push(byName('Speziale'));   // una seconda ruota (finta): coppia
  t.citta[pt].pop();
  t.monete = [20, 20];
  const sl = metti(t, byName('Scuola'));   // ruota: coppia → gettone
  t.citta[pt].push(byName('Deposito di legname'), byName('Torchio'), byName('Essiccatoio'));
  t = fai(t, { type: 'costruisci', slot: sl });
  assert.strictEqual(t.status, 'playing');
  t = fai(t, { type: 'progresso', g: 'legge' });
  assert.strictEqual(t.status, 'gameOver'); assert.strictEqual(t.result.motivo, 'scientifica'); assert.deepStrictEqual(t.result.winners, [pt]);
});

test('meraviglie: si rigioca, la Via Appia toglie 3 monete, il Circo Massimo distrugge una grigia, il Mausoleo ripesca', () => {
  let s = inGioco(16);
  const p = s.turn, q = 1 - p;
  s.meraviglie[p] = [{ id: 'appia', carta: null }, { id: 'circo', carta: null }, { id: 'mausoleo', carta: null }, { id: 'piramidi', carta: null }];
  s.monete = [30, 30];
  let i = K.liberi(s)[0];
  s = fai(s, { type: 'meraviglia', slot: i, m: 'appia' });
  assert.strictEqual(s.monete[q], 27); assert.strictEqual(K.nextActor(s), p, 'rigioca');
  s.citta[q].push(byName('Vetreria'));
  i = K.liberi(s)[0];
  s = fai(s, { type: 'meraviglia', slot: i, m: 'circo' });
  assert.strictEqual(K.nextActor(s), p); assert.strictEqual(s.attesa[0].tipo, 'distruggi');
  s = fai(s, { type: 'distruggi', c: byName('Vetreria') });
  assert.ok(!s.citta[q].includes(byName('Vetreria'))); assert.ok(s.scarti.includes(byName('Vetreria')));
  assert.strictEqual(K.nextActor(s), q);
  // il Mausoleo costruisce gratis una carta scartata
  s.turn = p; s.attivo = p;
  i = K.liberi(s)[0];
  s = fai(s, { type: 'meraviglia', slot: i, m: 'mausoleo' });
  assert.strictEqual(s.attesa[0].tipo, 'mausoleo');
  s = fai(s, { type: 'mausoleo', c: byName('Vetreria') });
  assert.ok(s.citta[p].includes(byName('Vetreria')));
});

test('la Grande Biblioteca pesca 3 gettoni tra quelli fuori; si costruiscono solo 7 meraviglie', () => {
  let s = inGioco(17);
  const p = s.turn, q = 1 - p;
  s.meraviglie[p][0] = { id: 'biblioteca', carta: null }; s.monete = [30, 30];
  const fuori = s.progFuori.slice();
  let i = K.liberi(s)[0];
  s = fai(s, { type: 'meraviglia', slot: i, m: 'biblioteca' });
  assert.strictEqual(s.attesa[0].tipo, 'biblioteca'); assert.strictEqual(s.pescati.length, 3);
  s.pescati.forEach((g) => assert.ok(fuori.includes(g)));
  const g = s.pescati[1];
  s = fai(s, { type: 'progresso', g });
  assert.ok(s.progMiei[p].includes(g)); assert.strictEqual(s.progFuori.length, 2);
  // sette meraviglie: l'ottava esce
  let t = inGioco(18);
  t.meraviglie.forEach((ws) => ws.forEach((w) => { w.carta = 1; }));
  t.meraviglie[t.turn][3].carta = null; t.meraviglie[1 - t.turn][3].carta = null;
  const pt = t.turn; t.monete = [50, 50];
  const m = t.meraviglie[pt][3].id;
  i = K.liberi(t)[0];
  t = fai(t, { type: 'meraviglia', slot: i, m });
  assert.strictEqual(t.meraviglie[1 - pt].length, 3); assert.strictEqual(t.tolte.length, 1);
  assert.deepStrictEqual(K.meraviglieLibere(t, pt), []);
});

test('fine dell\'era: sceglie chi comincia chi ha la pedina dalla sua parte (al centro, chi ha giocato l\'ultima carta)', () => {
  let s = inGioco(19);
  s.struttura.forEach((sl, i) => { if (i !== K.liberi(s)[0]) sl.c = null; });
  const p = s.turn;
  s.conflitto = p === 0 ? 2 : -2;   // p è più forte: sceglie l'altro
  s = fai(s, { type: 'scarta', slot: K.liberi(s)[0] });
  assert.strictEqual(s.attesa[0].tipo, 'inizio'); assert.strictEqual(K.nextActor(s), 1 - p);
  s = fai(s, { type: 'inizia', chi: 1 - p });
  assert.strictEqual(s.eta, 2); assert.strictEqual(s.turn, 1 - p); assert.strictEqual(K.liberi(s).length, 2);
  let t = inGioco(20);
  t.struttura.forEach((sl, i) => { if (i !== K.liberi(t)[0]) sl.c = null; });
  const pt = t.turn; t.conflitto = 0;
  t = fai(t, { type: 'scarta', slot: K.liberi(t)[0] });
  assert.strictEqual(K.nextActor(t), pt);
});

test('punti a fine partita e spareggio sui punti blu', () => {
  const s = inGioco(21);
  s.citta = [['Palazzo', 'Accademia', 'Porto', 'Gilda dei magistrati'].map(byName), ['Municipio', 'Tribunale'].map(byName)];
  s.meraviglie[0] = [{ id: 'piramidi', carta: 5 }]; s.meraviglie[1] = [];
  s.progMiei = [['matematica', 'agricoltura'], []]; s.monete = [10, 2]; s.conflitto = 4;
  const a = K.punti(s, 0), b = K.punti(s, 1);
  assert.strictEqual(a.blu, 7); assert.strictEqual(a.verdi, 3); assert.strictEqual(a.gialli, 3);
  assert.strictEqual(a.gilde, 2, 'la città con più carte blu ne ha 2');
  assert.strictEqual(a.meraviglie, 9); assert.strictEqual(a.progressi, 6 + 4); assert.strictEqual(a.monete, 3); assert.strictEqual(a.militari, 5);
  assert.strictEqual(a.totale, 7 + 3 + 3 + 2 + 9 + 10 + 3 + 5);
  assert.strictEqual(b.blu, 12); assert.strictEqual(b.militari, 0);
});

test('quello che vede un giocatore: le carte coperte restano nascoste, si sa solo se sono gilde', () => {
  let s = inGioco(22);
  const v = K.vista(s, 0);
  s.struttura.forEach((sl, i) => {
    if (!sl.su) { assert.strictEqual(v.struttura[i].c, 0); assert.strictEqual(typeof v.struttura[i].gilda, 'boolean'); }
    else assert.strictEqual(v.struttura[i].c, sl.c);
  });
  v.progFuori.forEach((g) => assert.strictEqual(g, null));
});

test('stanze: si entra, si aggiunge e si toglie un bot, si comincia', () => {
  let s = K.newGame({ key: 'a', name: 'Anna' });
  let r = K.addBot(s, 'medio', 'Ciro'); assert.ok(r.ok);
  assert.ok(!K.join(r.state, 'b', 'Bruno').ok);
  r = K.removeBot(r.state, 1); s = r.state;
  r = K.join(s, 'b', 'Bruno'); s = r.state;
  r = K.startGame(s); assert.ok(r.ok);
  assert.strictEqual(r.state.fase, 'meraviglie');
});

test('400 partite a caso: finiscono sempre, mosse valide, conti in ordine', () => {
  const rnd = mulberry32(77);
  K._setRng(rnd);
  const motivi = { militare: 0, scientifica: 0, civile: 0 };
  let mosse = 0, pari = 0;
  for (let g = 0; g < 400; g++) {
    let s = K.startLocal(['A', 'B']), n = 0;
    while (s.status === 'playing' && n++ < 1000) {
      const az = K.azioni(s);
      assert.ok(az.length, 'deve esserci una mossa (fase ' + s.fase + ', era ' + s.eta + ')');
      // preferisce costruire, così le partite somigliano a quelle vere
      const buone = az.filter((a) => a.type !== 'scarta');
      const lista = buone.length && rnd() < 0.8 ? buone : az;
      const a = lista[Math.floor(rnd() * lista.length)];
      const r = K.act(s, K.nextActor(s), a);
      assert.ok(r.ok, r.error);
      s = r.state; mosse++;
      assert.ok(s.monete[0] >= 0 && s.monete[1] >= 0, 'monete negative');
      assert.ok(Math.abs(s.conflitto) <= 9);
    }
    assert.strictEqual(s.status, 'gameOver', 'partita ' + g);
    motivi[s.result.motivo]++;
    if (s.result.winners.length === 2) pari++;
    const tutte = s.citta[0].concat(s.citta[1], s.scarti);
    assert.strictEqual(new Set(tutte).size, tutte.length, 'una carta in due posti');
    assert.ok(K.costruite(s, 0) + K.costruite(s, 1) <= 7);
  }
  console.log('  vittorie: ' + JSON.stringify(motivi) + ', pari ' + pari + ', ' + mosse + ' mosse');
  K._setRng(null);
});

if (fallite) { console.log(fallite + ' prove fallite'); process.exit(1); }
console.log('Tutte le prove passate.');
