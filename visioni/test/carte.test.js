// Prove dei disegni di Visioni: node visioni/test/carte.test.js
const assert = require('assert');
const C = require('../carte.js');
const K = require('../motore.js');

let fallite = 0;
function test(nome, fn) { try { fn(); console.log('✓ ' + nome); } catch (e) { fallite++; console.log('✗ ' + nome + '\n  FALLITO: ' + e.message); } }

// controllo leggero dell'XML: ogni tag aperto si chiude nell'ordine giusto
function bilanciato(s) {
  const pila = [], re = /<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g;
  let m;
  while ((m = re.exec(s))) {
    if (m[3]) continue;
    if (!m[1]) pila.push(m[2]);
    else if (pila.pop() !== m[2]) return false;
  }
  return pila.length === 0;
}

test('84 carte, tutte disegnate, come il mazzo del gioco', () => {
  assert.strictEqual(C.N, 84);
  assert.strictEqual(K.N_CARTE, 84);
  assert.deepStrictEqual(C.pronte().sort((a, b) => a - b), Array.from({ length: 84 }, (_, i) => i + 1));
});

test('ogni carta e il dorso sono SVG 200×300 ben formati e sempre uguali', () => {
  for (let i = 0; i <= 84; i++) {
    const s = i ? C.disegna(i) : C.dorso();
    assert.ok(s.startsWith('<svg viewBox="0 0 200 300"') && s.endsWith('</svg>'), 'carta ' + i);
    assert.ok(!/NaN|undefined|null|Infinity/.test(s), 'carta ' + i + ': numeri sbagliati');
    assert.ok(bilanciato(s), 'carta ' + i + ': tag non chiusi');
    assert.strictEqual(i ? C.disegna(i) : C.dorso(), s, 'carta ' + i + ': cambia da un disegno all\'altro');
  }
  assert.strictEqual(C.disegna(85), '');
});

test('gli id dei disegni sono di quella carta e i riferimenti esistono', () => {
  const visti = new Set();
  for (let i = 0; i <= 84; i++) {
    const s = i ? C.disegna(i) : C.dorso();
    const ids = [...s.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    ids.forEach((id) => { assert.ok(id.startsWith('vk' + i + '-'), 'carta ' + i + ': ' + id); assert.ok(!visti.has(id), 'id doppio ' + id); visti.add(id); });
    [...s.matchAll(/url\(#([^)]+)\)/g)].forEach((m) => assert.ok(ids.includes(m[1]), 'carta ' + i + ': manca ' + m[1]));
  }
});

test('parole nascoste: almeno 5 per carta, minuscole e senza doppioni', () => {
  for (let i = 1; i <= 84; i++) {
    const p = C.parole(i);
    assert.ok(p.length >= 5, 'carta ' + i);
    assert.strictEqual(new Set(p).size, p.length, 'carta ' + i + ': parole doppie');
    p.forEach((w) => assert.ok(/^[a-zàèéìòù]+$/.test(w), 'carta ' + i + ': «' + w + '»'));
  }
  assert.deepStrictEqual(C.parole(99), []);
});

if (fallite) { console.log(fallite + ' prove fallite'); process.exit(1); }
console.log('Tutte le prove passate.');
