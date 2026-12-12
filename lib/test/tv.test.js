// Prove di lib/tv.js (schermo e telefoni) con un finto server MQTT in memoria: node lib/test/tv.test.js
'use strict';
const assert = require('assert');
const path = require('path');

// finto browser: memoria, orologio, un server MQTT con messaggi conservati e jolly «+»
const store = {};
global.window = global;
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
global.location = { search: '', hash: '' };
const conservati = {}, clienti = [];
function combacia(filtro, t) {
  const f = filtro.split('/'), p = t.split('/');
  if (f.length !== p.length) return false;
  return f.every((x, i) => x === '+' || x === p[i]);
}
global.mqtt = {
  connect() {
    const cb = {}, sub = new Set();
    const cl = {
      on(e, f) { (cb[e] = cb[e] || []).push(f); return cl; },
      subscribe(f) {
        (Array.isArray(f) ? f : [f]).forEach(x => {
          sub.add(x);
          Object.keys(conservati).forEach(t => { if (combacia(x, t)) setTimeout(() => (cb.message || []).forEach(h => h(t, Buffer.from(conservati[t]))), 0); });
        });
      },
      unsubscribe(f) { sub.delete(f); },
      publish(t, testo, o) {
        if (o && o.retain) conservati[t] = testo;
        setTimeout(() => clienti.forEach(c => { if (c.vive && [...c.sub].some(x => combacia(x, t))) (c.cb.message || []).forEach(h => h(t, Buffer.from(testo))); }), 1);
      },
      end() { cl.vive = false; }
    };
    cl.cb = cb; cl.sub = sub; cl.vive = true;
    clienti.push(cl);
    setTimeout(() => (cb.connect || []).forEach(h => h()), 2);
    return cl;
  }
};
require(path.join(__dirname, '..', 'tv.js'));
const TV = global.TV;

// un motore piccolissimo: chi entra si siede, «più» aggiunge un punto, a 3 punti si vince
const M = {
  APP: 'prova-tv', MIN: 2, MAX: 4,
  nuova: o => ({ app: 'prova-tv', id: o.id, v: 0, status: 'waiting', seats: [], host: -1, createdAt: o.ora, punti: [] }),
  seatOf: (s, k) => s.seats.findIndex(x => x.key === k),
  entra(s, k, m) {
    s = JSON.parse(JSON.stringify(s));
    const i = M.seatOf(s, k);
    if (i >= 0) { s.seats[i].name = m.nome; return { ok: true, state: s }; }
    if (s.status !== 'waiting') return { ok: false, error: 'già cominciata' };
    s.seats.push({ key: k, name: m.nome }); s.punti.push(0);
    if (s.host < 0) s.host = 0;
    return { ok: true, state: s };
  },
  azione(s, p, m) {
    s = JSON.parse(JSON.stringify(s));
    if (m.type === 'inizia') { if (p !== s.host) return { ok: false, error: 'solo il capo' }; s.status = 'playing'; return { ok: true, state: s }; }
    if (m.type === 'piu') {
      if (s.status !== 'playing') return { ok: false, error: 'non si gioca' };
      s.punti[p]++;
      if (s.punti[p] >= 3) { s.status = 'gameOver'; s.result = { winner: p }; }
      return { ok: true, state: s };
    }
    return { ok: false, error: 'mossa sconosciuta' };
  },
  tempo: () => null, waitingFor: () => []
};
const aspetta = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let cambi = 0;
  const tv = TV.schermo({ motore: M, argomento: 'provatv/v1', memoria: 'pt-', cartella: 'prova', quandoCambia: () => { cambi++; } });
  tv.avvia();
  await aspetta(60);
  const id = tv.id();
  assert(/^[a-z0-9]{6}$/.test(id), 'codice della sala');
  assert(conservati['provatv/v1/' + id + '/state'], 'lo stato è conservato sul server');

  // due telefoni (memorie diverse: si cambia il dispositivo a mano)
  const tel = nome => {
    delete store['pt-device'];
    const t = TV.telefono({ motore: M, argomento: 'provatv/v1', memoria: 'pt-', id });
    t.avvia();
    return t;
  };
  const a = tel('Anna'); await aspetta(20);
  const b = tel('Bruno'); await aspetta(20);
  assert.notStrictEqual(a.dev, b.dev, 'dispositivi diversi');
  a.invia({ type: 'entra', nome: 'Anna' });
  await aspetta(60);
  b.invia({ type: 'entra', nome: 'Bruno' });
  await aspetta(60);
  let s = tv.stato();
  assert.deepStrictEqual(s.seats.map(x => x.name), ['Anna', 'Bruno']);
  assert.strictEqual(s.host, 0);
  assert.strictEqual(a.posto(), 0); assert.strictEqual(b.posto(), 1);

  // mossa non permessa: errore solo a chi l'ha fatta, e non si ripete
  b.invia({ type: 'inizia' });
  await aspetta(60);
  s = tv.stato();
  assert.strictEqual(s.status, 'waiting');
  assert.strictEqual(s.errori[b.dev].e, 'solo il capo');
  a.invia({ type: 'inizia' });
  await aspetta(60);
  assert.strictEqual(tv.stato().status, 'playing');

  // tre mosse di fila: arrivano tutte, una volta sola, nell'ordine
  a.invia({ type: 'piu' }); a.invia({ type: 'piu' }); b.invia({ type: 'piu' });
  await aspetta(80);
  s = tv.stato();
  assert.deepStrictEqual(s.punti, [2, 1]);
  assert.strictEqual(a.inAttesa(), 0, 'la coda del telefono si svuota quando lo schermo conferma');
  // la stessa casella rimandata (es. dal secondo server) non rifà le mosse
  const casella = conservati['provatv/v1/' + id + '/in/' + a.dev];
  clienti[0].publish('provatv/v1/' + id + '/in/' + a.dev, casella, { retain: true });
  await aspetta(40);
  assert.deepStrictEqual(tv.stato().punti, [2, 1]);

  // il telefono vede lo stesso stato e l'ora dello schermo
  assert.strictEqual(a.stato().v, tv.stato().v);
  assert(Math.abs(a.ora() - Date.now()) < 1000);
  // «Le tue partite»: il telefono ricorda la partita dove è seduto
  assert.deepStrictEqual(JSON.parse(store['pt-rooms']), [id]);

  a.invia({ type: 'piu' });
  await aspetta(60);
  s = tv.stato();
  assert.strictEqual(s.status, 'gameOver');
  assert.strictEqual(s.result.winner, 0);

  // dati grandi e messaggi veloci
  let visti = 0;
  const c = TV.telefono({ motore: M, argomento: 'provatv/v1', memoria: 'pt-', id, quandoLive: () => { visti++; } });
  c.avvia(); await aspetta(20);
  a.metti('disegno-1', { s: [[1, 2, 3]] });
  await aspetta(40);
  assert.deepStrictEqual(tv.prendi('disegno-1'), { s: [[1, 2, 3]] });
  a.live({ t: 'emo', e: '😂' });
  await aspetta(40);
  assert.strictEqual(visti, 1, 'il messaggio veloce arriva agli altri telefoni');

  // lo schermo ricaricato riprende la stessa partita dalla memoria
  tv.chiudi();
  const tv2 = TV.schermo({ motore: M, argomento: 'provatv/v1', memoria: 'pt-', cartella: 'prova' });
  tv2.avvia(); await aspetta(30);
  assert.strictEqual(tv2.id(), id);
  assert.strictEqual(tv2.stato().status, 'gameOver');

  // il QR: un SVG con gli occhi negli angoli
  global.qrcode = require(path.join(__dirname, '..', 'qrcode.min.js'));
  const qr = TV.qrSVG('https://esempio.it/giochi/prova/#partita-abc234');
  assert(/^<svg viewBox="-2 -2 \d+ \d+"/.test(qr) && (qr.match(/<rect /g) || []).length === 6, 'QR con tre occhi');
  assert.strictEqual(TV.leggiCodice('abc 234'), 'abc234');
  assert.strictEqual(TV.mostraCodice('abc234'), 'ABC 234');
  console.log('tv: 11 prove passate (' + cambi + ' stati pubblicati)');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
