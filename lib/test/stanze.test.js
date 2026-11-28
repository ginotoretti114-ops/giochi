// Codici delle partite online (lib/stanze.js): come nascono, come si leggono, come si mostrano.
const assert = require('assert');
global.window = { crypto: require('crypto').webcrypto };
require('../stanze.js');
const S = window.Stanze;

// nascono di 6 caratteri, senza quelli che si confondono, e tutti diversi
const visti = new Set();
for (let i = 0; i < 20000; i++) {
  const c = S.codice();
  assert.ok(/^[abcdefghjkmnpqrstuvwxyz23456789]{6}$/.test(c), c);
  visti.add(c);
}
assert.ok(visti.size > 19990, 'quasi nessun codice ripetuto');

// si leggono come li scrive o li incolla chi vuole entrare
assert.strictEqual(S.leggiCodice('k7q x4m'), 'k7qx4m');
assert.strictEqual(S.leggiCodice('  K7Q-X4M '), 'k7qx4m');
assert.strictEqual(S.leggiCodice('K7QX4M'), 'k7qx4m');
assert.strictEqual(S.leggiCodice('https://ginotoretti114-ops.github.io/giochi/valanga/#partita-k7qx4m'), 'k7qx4m');
assert.strictEqual(S.leggiCodice('Apri: https://x.y/diavolerie/#partita-a1b2c3d4e5 ciao'), 'a1b2c3d4e5', 'anche i vecchi id lunghi');
assert.strictEqual(S.leggiCodice('a1b2c3d4e5'), 'a1b2c3d4e5');
for (const no of ['', '   ', 'abc', 'ab cd', 'àèìòù12', 'x'.repeat(21), null, undefined]) assert.strictEqual(S.leggiCodice(no), null, String(no));

// si mostrano in maiuscolo, a gruppi di tre
assert.strictEqual(S.mostraCodice('k7qx4m'), 'K7Q X4M');
assert.strictEqual(S.mostraCodice('a1b2c3d4e5'), 'A1B 2C3 D4E 5');
assert.strictEqual(S.leggiCodice(S.mostraCodice('k7qx4m')), 'k7qx4m', 'quello che si vede si può riscrivere così');
console.log('✓ codici delle partite');
