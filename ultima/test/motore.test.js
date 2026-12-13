// Prove del motore di Ultima: node ultima/test/motore.test.js
'use strict';
const assert = require('assert');
const K = require('../motore.js');
const { SALTA, GIRO, PIU2, JOLLY, PIU4 } = K;
let prove = 0;
function prova(nome, f) { try { f(); } catch (e) { console.error('NO: ' + nome); throw e; } prove++; }
function ok(r) { assert(r.ok, r.error); return r.state; }
function no(r, testo) { assert(!r.ok, 'doveva essere vietata'); if (testo) assert(r.error.indexOf(testo) >= 0, r.error); }
function tavolo(n, opz) {
  let s = K.nuova({ id: 'abc234', ora: 0 });
  for (let i = 0; i < n; i++) s = K.entra(s, 'd:' + i, { nome: 'G' + i }).state;
  if (opz) s = ok(K.azione(s, 0, Object.assign({ type: 'opz' }, opz)));
  return s;
}
function partita(n, opz) { return ok(K.azione(tavolo(n, opz), 0, { type: 'inizia' }, 1000)); }
// la k-esima carta (da 0) di quel colore e valore
function id(c, v, k) { let x = -1; for (let i = 0, j = 0; i < K.CARTE.length; i++) if (K.CARTE[i].c === c && K.CARTE[i].v === v && j++ === (k || 0)) { x = i; break; } assert(x >= 0, 'carta ' + c + '/' + v); return x; }
// una situazione su misura: le mani, la carta in cima, il colore, di chi è il turno; il resto va nel mazzo
function prepara(s, o) {
  s = K.clone(s);
  s.mani = o.mani.map(m => m.slice());
  s.scarti = [o.cima];
  const usate = new Set([o.cima].concat(...o.mani));
  s.mazzo = (o.mazzo || K.CARTE.map((x, i) => i).filter(i => !usate.has(i)));
  s.colore = o.colore != null ? o.colore : K.CARTE[o.cima].c;
  s.turno = o.turno || 0; s.dir = o.dir || 1; s.fase = 'gioca'; s.pesca = o.pesca || 0; s.pescata = -1;
  s.detto = s.seats.map(() => false); s.scoperto = -1; s.sfida = null;
  return s;
}
function conta(s) { return s.mazzo.length + s.scarti.length + s.mani.reduce((t, m) => t + m.length, 0); }
function tutte(s) { const a = s.mazzo.concat(s.scarti, ...s.mani); assert.strictEqual(a.length, 108); assert.strictEqual(new Set(a).size, 108, 'carte doppie'); }

prova('il mazzo', () => {
  assert.strictEqual(K.CARTE.length, 108);
  for (let c = 0; c < 4; c++) {
    assert.strictEqual(K.CARTE.filter(k => k.c === c && k.v === 0).length, 1);
    for (let v = 1; v <= PIU2; v++) assert.strictEqual(K.CARTE.filter(k => k.c === c && k.v === v).length, 2);
  }
  assert.strictEqual(K.CARTE.filter(k => k.v === JOLLY).length, 4);
  assert.strictEqual(K.CARTE.filter(k => k.v === PIU4).length, 4);
  assert.strictEqual(K.CARTE.reduce((t, k, i) => t + K.valore(i), 0), 4 * (90 + 120) + 8 * 50);
  assert.strictEqual(K.nome(id(1, SALTA)), 'Salta Foglia');
});

prova('si dà le carte e si scopre la prima', () => {
  for (let i = 0; i < 300; i++) {
    const n = 2 + (i % 9), s = partita(n);
    tutte(s);
    const k = K.cima(s), primo = (s.mazziere + 1) % n;
    assert.notStrictEqual(k.v, PIU4, 'il +4 non apre');
    if (k.v === JOLLY) { assert.strictEqual(s.fase, 'colore'); assert.strictEqual(s.turno, primo); }
    else if (k.v === PIU2) { assert.strictEqual(s.mani[primo].length, 9); assert.strictEqual(s.turno, (primo + 1) % n); }
    else if (k.v === SALTA) assert.strictEqual(s.turno, (primo + 1) % n);
    else if (k.v === GIRO) { assert.strictEqual(s.dir, -1); assert.strictEqual(s.turno, s.mazziere); }
    else { assert.strictEqual(s.turno, primo); s.mani.forEach(m => assert.strictEqual(m.length, 7)); }
  }
});

prova('colore, numero, simbolo e jolly', () => {
  let s = prepara(partita(3), { mani: [[id(0, 3), id(1, 5), id(2, 9), id(3, SALTA), id(4, JOLLY)], [id(1, 1)], [id(2, 2)]], cima: id(1, 3) });
  assert.deepStrictEqual(K.giocabili(s, 0).sort((a, b) => a - b), [id(0, 3), id(1, 5), id(4, JOLLY)].sort((a, b) => a - b));
  no(K.azione(s, 0, { type: 'gioca', c: id(2, 9) }), 'non va');
  no(K.azione(s, 0, { type: 'gioca', c: id(4, JOLLY) }), 'colore');
  no(K.azione(s, 1, { type: 'gioca', c: id(1, 1) }), 'turno');
  const t = ok(K.azione(s, 0, { type: 'gioca', c: id(4, JOLLY), col: 2 }));
  assert.strictEqual(t.colore, 2); assert.strictEqual(t.turno, 1);
  const u = ok(K.azione(s, 0, { type: 'gioca', c: id(0, 3) }));
  assert.strictEqual(u.colore, 0, 'stesso numero, cambia colore');
});

prova('Salta, Cambio giro e Pesca due', () => {
  const mani = [[id(0, SALTA), id(0, GIRO), id(0, PIU2), id(0, 5)], [id(1, 1), id(1, 2)], [id(2, 1), id(2, 2)]];
  let s = prepara(partita(3), { mani, cima: id(0, 7) });
  assert.strictEqual(ok(K.azione(s, 0, { type: 'gioca', c: id(0, SALTA) })).turno, 2);
  let g = ok(K.azione(s, 0, { type: 'gioca', c: id(0, GIRO) }));
  assert.strictEqual(g.dir, -1); assert.strictEqual(g.turno, 2);
  let d = ok(K.azione(s, 0, { type: 'gioca', c: id(0, PIU2) }));
  assert.strictEqual(d.mani[1].length, 4); assert.strictEqual(d.turno, 2);
  // in due si rigioca
  const due = [[id(0, SALTA), id(0, GIRO), id(0, PIU2), id(0, 5)], [id(1, 1), id(1, 2)]];
  s = prepara(partita(2), { mani: due, cima: id(0, 7) });
  assert.strictEqual(ok(K.azione(s, 0, { type: 'gioca', c: id(0, SALTA) })).turno, 0);
  assert.strictEqual(ok(K.azione(s, 0, { type: 'gioca', c: id(0, GIRO) })).turno, 0);
  d = ok(K.azione(s, 0, { type: 'gioca', c: id(0, PIU2) }));
  assert.strictEqual(d.mani[1].length, 4); assert.strictEqual(d.turno, 0);
});

prova('Jolly pesca quattro: accettare, sfidare un bluff, sfidare chi era pulito', () => {
  const base = partita(3);
  // il giocatore 0 ha una carta Foglia: il +4 è un bluff
  let s = prepara(base, { mani: [[id(4, PIU4), id(1, 2), id(2, 4)], [id(3, 1), id(3, 2)], [id(2, 1)]], cima: id(1, 6) });
  let t = ok(K.azione(s, 0, { type: 'gioca', c: id(4, PIU4), col: 3 }));
  assert.strictEqual(t.fase, 'sfida'); assert.strictEqual(t.turno, 1); assert(t.sfida.bluff);
  no(K.azione(t, 1, { type: 'gioca', c: id(3, 1) }), 'sfidi');
  let a = ok(K.azione(t, 1, { type: 'pesca' }));
  assert.strictEqual(a.mani[1].length, 6); assert.strictEqual(a.turno, 2);
  let b = ok(K.azione(t, 1, { type: 'sfida' }));
  assert.strictEqual(b.mani[0].length, 6, 'il bluffatore pesca 4'); assert.strictEqual(b.mani[1].length, 2);
  assert.strictEqual(b.turno, 1, 'chi ha sfidato gioca'); assert.strictEqual(b.colore, 3);
  ok(K.azione(b, 1, { type: 'gioca', c: id(3, 1) }));
  // pulito: niente Foglia in mano
  s = prepara(base, { mani: [[id(4, PIU4), id(0, 2), id(1, 6, 1)], [id(3, 1), id(3, 2)], [id(2, 1)]], cima: id(1, 6) });
  s.mani[0] = [id(4, PIU4), id(0, 2), id(2, 6)];
  t = ok(K.azione(s, 0, { type: 'gioca', c: id(4, PIU4), col: 0 }));
  assert(!t.sfida.bluff);
  b = ok(K.azione(t, 1, { type: 'sfida' }));
  assert.strictEqual(b.mani[1].length, 8, 'lo sfidante pesca 6'); assert.strictEqual(b.turno, 2);
  const ev = b.ev.find(e => e.t === 'sfida');
  assert(ev && !ev.bluff && ev.mano.length === 2, 'si vede la mano di chi è sfidato');
});

prova('pescare: la carta pescata si può giocare subito o tenere', () => {
  const base = partita(3);
  let s = prepara(base, { mani: [[id(2, 2)], [id(3, 1)], [id(2, 1)]], cima: id(1, 6) });
  s.mazzo = s.mazzo.filter(x => x !== id(1, 8)).concat([id(1, 8)]);   // in cima al mazzo un 8 Foglia
  let t = ok(K.azione(s, 0, { type: 'pesca' }));
  assert.strictEqual(t.fase, 'pescata'); assert.strictEqual(t.pescata, id(1, 8)); assert.strictEqual(t.turno, 0);
  no(K.azione(t, 0, { type: 'gioca', c: id(2, 2) }), 'pescato');
  assert.strictEqual(ok(K.azione(t, 0, { type: 'gioca', c: id(1, 8) })).turno, 1);
  const k = ok(K.azione(t, 0, { type: 'tieni' }));
  assert.strictEqual(k.turno, 1); assert.strictEqual(k.mani[0].length, 2);
  // pescata che non va: il turno passa subito
  s.mazzo = s.mazzo.filter(x => x !== id(3, 9)).concat([id(3, 9)]);
  t = ok(K.azione(s, 0, { type: 'pesca' }));
  assert.strictEqual(t.turno, 1); assert.strictEqual(t.fase, 'gioca');
  // pesca finché puoi
  s = prepara(partita(3, { finche: true }), { mani: [[id(2, 2)], [id(3, 1)], [id(2, 1)]], cima: id(1, 6) });
  s.mazzo = s.mazzo.filter(x => [id(1, 8), id(3, 9), id(0, 4)].indexOf(x) < 0).concat([id(1, 8), id(3, 9), id(0, 4)]);
  t = ok(K.azione(s, 0, { type: 'pesca' }));
  assert.strictEqual(t.mani[0].length, 4); assert.strictEqual(t.pescata, id(1, 8));
});

prova('«Ultima!»: dirlo, dimenticarlo, essere beccati', () => {
  const base = partita(3);
  let s = prepara(base, { mani: [[id(1, 2), id(0, 5)], [id(1, 1), id(3, 3), id(3, 4)], [id(1, 9), id(2, 2)]], cima: id(1, 6) });
  // la dimentica: gli altri lo beccano finché il prossimo non comincia
  let t = ok(K.azione(s, 0, { type: 'gioca', c: id(1, 2) }));
  assert.strictEqual(t.scoperto, 0);
  no(K.azione(t, 0, { type: 'becca' }));
  let b = ok(K.azione(t, 2, { type: 'becca' }));
  assert.strictEqual(b.mani[0].length, 3); assert.strictEqual(b.scoperto, -1);
  // se la dice in tempo è salvo
  let d = ok(K.azione(t, 0, { type: 'ultima' }));
  no(K.azione(d, 2, { type: 'becca' }), 'tardi');
  // il prossimo gioca: troppo tardi per beccarlo
  let n = ok(K.azione(t, 1, { type: 'gioca', c: id(1, 1) }));
  no(K.azione(n, 2, { type: 'becca' }), 'tardi');
  // detta prima di giocare la penultima
  let p = ok(K.azione(s, 0, { type: 'ultima' }));
  p = ok(K.azione(p, 0, { type: 'gioca', c: id(1, 2) }));
  assert.strictEqual(p.scoperto, -1);
  no(K.azione(p, 1, { type: 'becca' }));
  // non si dice con tante carte
  no(K.azione(s, 1, { type: 'ultima' }), 'sola');
});

prova('fine della mano, punti e prossima mano', () => {
  let s = prepara(partita(3), { mani: [[id(1, PIU2)], [id(0, 9), id(4, JOLLY)], [id(2, SALTA), id(3, 4)]], cima: id(1, 6) });
  let t = ok(K.azione(s, 0, { type: 'gioca', c: id(1, PIU2) }, 5000));
  assert.strictEqual(t.mani[1].length, 4, 'l\'ultimo +2 si pesca prima del conto');
  const atteso = 9 + 50 + K.valore(t.mani[1][2]) + K.valore(t.mani[1][3]) + 20 + 4;
  assert.strictEqual(t.punti[0], atteso); assert.strictEqual(t.fase, 'fine-mano'); assert.strictEqual(t.fineMano.p, 0);
  assert.deepStrictEqual(K.waitingFor(t), []);
  no(K.azione(t, 1, { type: 'avanti' }), 'capo');
  assert.strictEqual(K.tempo(t, 5000 + K.PAUSA - 1), null);
  const u = K.tempo(t, 5000 + K.PAUSA);
  assert.strictEqual(u.mano, t.mano + 1); assert.strictEqual(u.mazziere, (t.mazziere + 1) % 3); assert.strictEqual(u.punti[0], atteso);
  tutte(u);
  // una mano sola: vince chi chiude
  s = prepara(partita(3, { meta: 0 }), { mani: [[id(1, 3)], [id(0, 9)], [id(2, 1)]], cima: id(1, 6) });
  t = ok(K.azione(s, 0, { type: 'gioca', c: id(1, 3) }));
  assert.strictEqual(t.status, 'gameOver'); assert.deepStrictEqual(t.result.winners, [0]);
  assert.deepStrictEqual(K.classifica(t), [0, 2, 1]);
  // a 200: chi ci arriva vince
  s = prepara(partita(2, { meta: 200 }), { mani: [[id(1, 3)], [id(4, JOLLY, 0), id(4, JOLLY, 1), id(4, PIU4, 0), id(4, PIU4, 1)]], cima: id(1, 6) });
  t = ok(K.azione(s, 0, { type: 'gioca', c: id(1, 3) }));
  assert.strictEqual(t.status, 'gameOver'); assert.strictEqual(t.punti[0], 200);
  // la rivincita torna in sala con gli stessi giocatori
  const r = ok(K.azione(t, 0, { type: 'ancora' }));
  assert.strictEqual(r.status, 'waiting'); assert.strictEqual(r.seats.length, 2); assert.strictEqual(r.opz.meta, 200);
});

prova('regola della casa: accumulo', () => {
  const base = partita(3, { accumulo: true });
  let s = prepara(base, { mani: [[id(1, PIU2), id(1, 4)], [id(2, PIU2), id(3, 1), id(1, 2)], [id(4, PIU4), id(3, 3)]], cima: id(1, 6) });
  let t = ok(K.azione(s, 0, { type: 'gioca', c: id(1, PIU2) }));
  assert.strictEqual(t.pesca, 2); assert.strictEqual(t.turno, 1);
  no(K.azione(t, 1, { type: 'gioca', c: id(1, 2) }), 'Rispondi');
  t = ok(K.azione(t, 1, { type: 'gioca', c: id(2, PIU2) }));
  assert.strictEqual(t.pesca, 4);
  t = ok(K.azione(t, 2, { type: 'gioca', c: id(4, PIU4), col: 3 }));
  assert.strictEqual(t.pesca, 8); assert.strictEqual(t.fase, 'gioca', 'con l\'accumulo il +4 non si sfida');
  no(K.azione(t, 0, { type: 'gioca', c: id(1, 4) }));
  t = ok(K.azione(t, 0, { type: 'pesca' }));
  assert.strictEqual(t.mani[0].length, 9); assert.strictEqual(t.pesca, 0); assert.strictEqual(t.turno, 1);
  // il +4 solo senza carte del colore giusto
  s = prepara(base, { mani: [[id(4, PIU4), id(1, 4)], [id(3, 1)], [id(3, 3)]], cima: id(1, 6) });
  no(K.azione(s, 0, { type: 'gioca', c: id(4, PIU4), col: 2 }), 'solo se');
});

prova('regola della casa: sette e zero', () => {
  const base = partita(3, { settezero: true });
  let s = prepara(base, { mani: [[id(1, 7), id(2, 2), id(2, 3)], [id(3, 1)], [id(3, 3), id(3, 4), id(0, 1), id(0, 2)]], cima: id(1, 6) });
  no(K.azione(s, 0, { type: 'gioca', c: id(1, 7) }), 'scambiare');
  no(K.azione(s, 0, { type: 'gioca', c: id(1, 7), chi: 0 }), 'scambiare');
  let t = ok(K.azione(s, 0, { type: 'gioca', c: id(1, 7), chi: 2 }));
  assert.strictEqual(t.mani[0].length, 4); assert.strictEqual(t.mani[2].length, 2);
  s = prepara(base, { mani: [[id(1, 0), id(2, 2), id(2, 3)], [id(3, 1)], [id(3, 3), id(3, 4)]], cima: id(1, 6) });
  t = ok(K.azione(s, 0, { type: 'gioca', c: id(1, 0) }));
  assert.deepStrictEqual(t.mani.map(m => m.length), [2, 2, 1], 'le mani passano avanti');
  assert(t.detto[2], 'chi riceve una carta sola è già a posto');
});

prova('regola della casa: al volo', () => {
  let s = prepara(partita(3, { volo: true }), { mani: [[id(0, 1)], [id(3, 1), id(3, 2)], [id(1, 6, 1), id(2, 2), id(2, 3)]], cima: id(1, 6, 0) });
  assert.deepStrictEqual(K.giocabili(s, 2), [id(1, 6, 1)]);
  no(K.azione(s, 2, { type: 'gioca', c: id(2, 2) }), 'al volo');
  let t = ok(K.azione(s, 2, { type: 'gioca', c: id(1, 6, 1) }));
  assert.strictEqual(t.turno, 0, 'si riparte da chi ha giocato al volo'); assert(t.ev[t.ev.length - 1].volo);
  s = prepara(partita(3), { mani: [[id(0, 1)], [id(3, 1)], [id(1, 6, 1), id(2, 2)]], cima: id(1, 6, 0) });
  no(K.azione(s, 2, { type: 'gioca', c: id(1, 6, 1) }), 'turno');
});

prova('il capo salta il turno di chi non gioca, e il mazzo si rimescola', () => {
  let s = prepara(partita(3), { mani: [[id(2, 2)], [id(3, 1)], [id(2, 1)]], cima: id(1, 6) });
  s.dalTurno = 0;
  no(K.azione(s, 1, { type: 'forza' }, K.FORZA), 'capo');
  no(K.azione(s, 0, { type: 'forza' }, K.FORZA - 1), 'Aspetta');
  let t = ok(K.azione(s, -1, { type: 'forza' }, K.FORZA));
  assert.strictEqual(t.mani[0].length, 2); assert.strictEqual(t.turno, 1);
  s = prepara(partita(2), { mani: [[id(2, 2)], [id(3, 1)]], cima: id(1, 6), mazzo: [] });
  s.scarti = [id(0, 1), id(0, 2), id(1, 6)];
  t = ok(K.azione(s, 0, { type: 'pesca' }));
  assert.strictEqual(conta(t), 5); assert.strictEqual(t.scarti.length, 1); assert(t.ev.some(e => e.t === 'rimescola'));
});

// partite intere a caso, con tutte le regole: le carte restano 108 e ogni partita finisce
prova('partite a caso', () => {
  const r = n => Math.floor(Math.random() * n);
  let finite = 0, mani = 0;
  for (let g = 0; g < 300; g++) {
    const n = 2 + r(9), opz = { meta: [0, 200][g % 2], accumulo: !!r(2), settezero: !!r(2), volo: !!r(2), finche: !!r(2) };
    let s = partita(n, opz), ora = 1000, mosse = 0;
    while (s.status === 'playing' && mosse < 20000) {
      mosse++; ora += 500;
      if (s.fase === 'fine-mano') { s = K.tempo(s, s.prossima); mani++; continue; }
      tutte(s);
      // qualcuno dice «Ultima!», qualcuno becca, qualcuno gioca al volo
      if (r(4) === 0) { const p = r(n), x = K.azione(s, p, { type: r(2) ? 'ultima' : 'becca' }, ora); if (x.ok) { s = x.state; continue; } }
      if (s.opz.volo && r(3) === 0) {
        const p = r(n), v = K.giocabili(s, p);
        if (p !== s.turno && v.length) { s = ok(K.azione(s, p, { type: 'gioca', c: v[0], chi: (p + 1) % n }, ora)); continue; }
      }
      const p = s.turno, m = { type: 'pesca' };
      if (s.fase === 'colore') { m.type = 'colore'; m.col = r(4); }
      else if (s.fase === 'sfida') m.type = r(2) ? 'sfida' : 'pesca';
      else {
        const v = K.giocabili(s, p);
        if (s.fase === 'pescata' && !v.length) m.type = 'tieni';
        if (v.length && r(8)) {
          const c = v[r(v.length)], k = K.CARTE[c];
          Object.assign(m, { type: 'gioca', c, col: r(4) });
          if (k.v === 7 && s.opz.settezero) m.chi = (p + 1 + r(n - 1)) % n;
        } else if (s.fase === 'pescata') m.type = 'tieni';
      }
      s = ok(K.azione(s, p, m, ora));
      assert(s.pesca >= 0 && s.scoperto < n);
    }
    assert.strictEqual(s.status, 'gameOver', 'la partita finisce');
    assert.strictEqual(s.result.winners.length, 1);
    if (opz.meta) assert(s.punti[s.result.winners[0]] >= opz.meta);
    finite++;
  }
  assert.strictEqual(finite, 300);
  assert(mani > 30, "mani: " + mani);
});

console.log('OK: ' + prove + ' prove del motore di Ultima');
