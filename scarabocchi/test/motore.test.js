// Prove del motore di Scarabocchi: node scarabocchi/test/motore.test.js
'use strict';
const assert = require('assert');
const K = require('../motore.js');
let prove = 0;
function prova(nome, f) { f(); prove++; }

function tavolo(n, opz) {
  let s = K.nuova({ id: 'abc234', ora: 1000 });
  for (let i = 0; i < n; i++) s = K.entra(s, 'd:' + i, { nome: 'G' + i }).state;
  if (opz) s = K.azione(s, 0, Object.assign({ type: 'opz' }, opz), 1000).state;
  return s;
}
function ok(r) { assert(r.ok, r.error); return r.state; }

prova('quante pagine', () => {
  const att = { 3: 3, 4: 5, 5: 5, 6: 7, 7: 7, 8: 9, 9: 9, 10: 9, 11: 9, 12: 9 };
  Object.keys(att).forEach(n => assert.strictEqual(K.giri(+n, false), att[n], 'giri con ' + n));
  [3, 4, 5, 6, 8, 12].forEach(n => assert.strictEqual(K.giri(n, true), Math.min(n % 2 ? n : n + 1, 5)));
  for (let n = 3; n <= 12; n++) assert.strictEqual(K.tipo(K.giri(n, false) - 1), 'testo', 'l\'ultima pagina è una frase');
});

prova('chi lavora su quale quaderno', () => {
  for (let n = 3; n <= 12; n++) {
    const R = K.giri(n, false), visti = {};
    for (let r = 0; r < R; r++) {
      const usati = new Set();
      for (let c = 0; c < n; c++) {
        const p = K.chi(n, c, r);
        assert.strictEqual(K.quaderno(n, p, r), c);
        usati.add(p);
        const k = c + ':' + p;
        visti[k] = (visti[k] || 0) + 1;
      }
      assert.strictEqual(usati.size, n, 'ognuno lavora su un quaderno solo per giro');
    }
    // pari: chi comincia scrive e poi disegna; dispari: passa subito
    for (let c = 0; c < n; c++) {
      assert.strictEqual(K.chi(n, c, 0), c);
      assert.strictEqual(K.chi(n, c, 1), n % 2 === 0 ? c : (c + 1) % n);
    }
    // nessuno ritocca un quaderno altrui (con 9 pagine al massimo)
    Object.keys(visti).forEach(k => { const [c, p] = k.split(':'); if (c !== p) assert.strictEqual(visti[k], 1, 'n=' + n + ' ' + k); });
  }
});

prova('una partita intera in 4, con stelle e punti', () => {
  let s = tavolo(4, { tempo: 'veloce' });
  assert.strictEqual(K.azione(s, 1, { type: 'inizia' }).ok, false, 'solo il capo avvia');
  s = ok(K.azione(s, 0, { type: 'inizia' }, 2000));
  assert.strictEqual(s.giri, 5);
  assert.strictEqual(s.scade, 2000 + 30000);
  assert.deepStrictEqual(K.waitingFor(s).sort(), [0, 1, 2, 3]);
  assert.strictEqual(K.azione(s, 0, { type: 'disegno', v: 'd-x-0-0' }).ok, false, 'al primo giro si scrive');
  assert.strictEqual(K.azione(s, 0, { type: 'testo', v: '   ' }).ok, false, 'niente frasi vuote');
  for (let r = 0; r < s.giri; r++) {
    for (let p = 0; p < 4; p++) {
      const t = K.tipo(r);
      s = ok(K.azione(s, p, t === 'testo' ? { type: 'testo', v: 'frase ' + p + '-' + r } : { type: 'disegno', v: 'd-x-' + p + '-' + r }, 3000 + r));
      if (p === 0 && r === 0) assert.strictEqual(K.azione(s, 0, { type: 'testo', v: 'ancora' }).ok, false, 'si consegna una volta');
    }
  }
  assert.strictEqual(s.fase, 'spettacolo');
  assert.deepStrictEqual(s.show, { c: 0, k: 0, fine: false });
  // quaderno di G0: G0 scrive, G0 disegna (pari), G1 indovina, G2 disegna, G3 indovina
  assert.deepStrictEqual(s.catene[0].passi.map(x => x.p), [0, 0, 1, 2, 3]);
  assert.strictEqual(K.azione(s, 2, { type: 'avanti' }).ok, false, 'va avanti il padrone o il capo');
  s = ok(K.azione(s, 0, { type: 'avanti' }));
  s = ok(K.azione(s, 0, { type: 'avanti' }));
  assert.strictEqual(K.azione(s, 0, { type: 'stella', k: 1 }).ok, false, 'niente stelle a se stessi');
  assert.strictEqual(K.azione(s, 0, { type: 'stella', k: 3 }).ok, false, 'la pagina 3 non si è vista');
  assert.strictEqual(K.azione(s, 1, { type: 'stella', k: 2 }).ok, false, 'le stelle le dà il padrone');
  s = ok(K.azione(s, 0, { type: 'stella', k: 2 }));     // frase di G1
  s = ok(K.azione(s, 0, { type: 'avanti' }));
  s = ok(K.azione(s, 0, { type: 'stella', k: 3 }));     // disegno di G2
  s = ok(K.azione(s, -1, { type: 'avanti' }));          // anche lo schermo va avanti
  s = ok(K.azione(s, 0, { type: 'avanti' }));           // fine del quaderno: il confronto
  assert.strictEqual(s.show.fine, true);
  s = ok(K.azione(s, 0, { type: 'avanti' }));
  assert.deepStrictEqual(s.show, { c: 1, k: 0, fine: false });
  // gli altri quaderni: G1 dà una stella al disegno di G1? no: al disegno di G2 (pagina 2 del quaderno 1 è di G2? vediamo)
  const pag = s.catene[1].passi;
  for (let i = 0; i < 4; i++) s = ok(K.azione(s, 1, { type: 'avanti' }));
  const dis = pag.findIndex((x, i) => i > 0 && x.t === 'disegno' && x.p !== 1);
  s = ok(K.azione(s, 1, { type: 'stella', k: dis }));
  s = ok(K.azione(s, 1, { type: 'avanti' }));
  s = ok(K.azione(s, 1, { type: 'avanti' }));
  for (let c = 2; c < 4; c++) for (let i = 0; i < 6; i++) s = ok(K.azione(s, 0, { type: 'avanti' }));
  assert.strictEqual(s.status, 'gameOver');
  const atteso = [0, 0, 0, 0];
  atteso[1]++; atteso[2]++; atteso[pag[dis].p]++;
  assert.deepStrictEqual(s.punti, atteso);
  assert.deepStrictEqual(s.result.winners, atteso.map((x, i) => x === Math.max(...atteso) ? i : -1).filter(i => i >= 0));
  // rivincita: si torna in sala d'attesa con gli stessi giocatori
  assert.strictEqual(K.azione(s, 2, { type: 'ancora' }).ok, false);
  const z = ok(K.azione(s, 0, { type: 'ancora' }, 9000));
  assert.strictEqual(z.status, 'waiting'); assert.strictEqual(z.seats.length, 4); assert.strictEqual(z.opz.tempo, 'veloce');
});

prova('dispari: il quaderno passa subito, e il tempo non aspetta nessuno', () => {
  let s = ok(K.azione(tavolo(5), 0, { type: 'inizia' }, 0));
  assert.strictEqual(s.giri, 5);
  s = ok(K.azione(s, 0, { type: 'testo', v: 'un gatto' }, 10));
  assert.strictEqual(K.tempo(s, 44000), null, 'prima dello scadere niente');
  s = K.tempo(s, 45000 + 1500);
  assert(s, 'allo scadere si va avanti');
  assert.strictEqual(s.giro, 1);
  assert.strictEqual(s.catene[1].passi[0].vuoto, true);
  assert.strictEqual(s.catene[0].passi[1].p, 1, 'con 5 giocatori la mia frase la disegna il vicino');
  assert.strictEqual(K.tempo(s, 10 + 45000 + 1500 + 90000), null, 'i disegni hanno un po\' di grazia');
  s = K.tempo(s, 46500 + 90000 + 3500);
  assert.strictEqual(s.giro, 2);
});

prova('chi entra, chi esce, chi arriva tardi', () => {
  let s = tavolo(3);
  assert.strictEqual(K.entra(s, 'd:0', { nome: 'Nuovo nome' }).state.seats[0].name, 'Nuovo nome');
  s = ok(K.azione(s, 0, { type: 'esci' }));
  assert.strictEqual(s.seats.length, 2); assert.strictEqual(s.host, 0); assert.strictEqual(s.seats[0].name, 'G1');
  assert.strictEqual(K.azione(s, 0, { type: 'inizia' }).ok, false, 'in due no');
  s = K.entra(s, 'd:9', { nome: 'G9' }).state;
  s = ok(K.azione(s, 0, { type: 'inizia' }));
  assert.strictEqual(K.entra(s, 'd:7', { nome: 'Tardi' }).ok, false);
  assert.strictEqual(K.entra(s, 'd:9', { nome: 'G9 bis' }).ok, true, 'chi è già seduto si può ricollegare');
  let pieno = tavolo(12);
  assert.strictEqual(K.entra(pieno, 'd:99', { nome: 'X' }).ok, false);
});

prova('disegni: codifica e decodifica', () => {
  const tratti = [{ c: 3, w: 1, p: [10, 20, 10.5, 20.5, 399.9, 299.6] }, { c: 0, w: 2, p: [200, 150] }];
  const d = K.codifica(tratti), j = JSON.stringify(d);
  const back = K.decodifica(JSON.parse(j));
  assert.strictEqual(back.length, 2);
  assert.deepStrictEqual(back[0].p, [10, 20, 10.5, 20.5, 400, 299.5]);
  assert.strictEqual(back[1].c, 0); assert.strictEqual(back[1].w, 2);
  assert.deepStrictEqual(K.decodifica(null), []);
});

prova('frasi uguali', () => {
  assert(K.uguali('Un gatto in bicicletta', 'gatto in bicicleta!'));
  assert(K.uguali('La nonna che fa yoga', 'nonna fa yoga'));
  assert(!K.uguali('Un gatto', 'Un cane'));
  assert(!K.uguali('', ''));
  assert(K.IDEE.length >= 100 && new Set(K.IDEE).size === K.IDEE.length, 'idee senza doppioni');
});

// tante partite a caso: tutte finiscono, ogni pagina ha il suo autore giusto
prova('partite a caso', () => {
  let rnd = 7;
  const caso = n => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  for (let g = 0; g < 200; g++) {
    const n = 3 + caso(10);
    let s = ok(K.azione(tavolo(n, { corta: caso(2) === 1 }), 0, { type: 'inizia' }, 0)), ora = 0, passi = 0;
    while (s.status === 'playing' && passi < 5000) {
      passi++; ora += 1000;
      if (s.fase === 'gioca') {
        const chi = K.waitingFor(s);
        if (caso(4) === 0) { const r = K.tempo(s, ora + 200000); if (r) s = r; continue; }
        const p = chi[caso(chi.length)], t = K.tipo(s.giro);
        s = ok(K.azione(s, p, t === 'testo' ? { type: 'testo', v: 'x' + caso(99) } : { type: 'disegno', v: 'd-a-' + p }, ora));
      } else {
        if (caso(3) === 0 && s.show.k >= 1) { const pg = s.catene[s.show.c].passi[s.show.k]; if (pg.p !== s.show.c) s = ok(K.azione(s, s.show.c, { type: 'stella', k: s.show.k })); }
        s = ok(K.azione(s, caso(2) ? s.host : s.show.c, { type: 'avanti' }));
      }
    }
    assert.strictEqual(s.status, 'gameOver', 'partita ' + g + ' finita');
    s.catene.forEach((k, c) => k.passi.forEach((x, r) => assert.strictEqual(x.p, K.chi(n, c, r))));
  }
});

console.log('OK: ' + prove + ' prove del motore di Scarabocchi');
