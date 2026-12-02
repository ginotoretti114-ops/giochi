/* Due Imperi: le carte, le meraviglie e i gettoni progresso (copia fedele del famoso gioco per due di civiltà
   antiche e meraviglie, con nomi italiani e grafica nostri). I valori seguono il gioco originale.
   Risorse: L legno, A argilla, P pietra (materie prime, carte marroni), V vetro, C papiro (manufatti, carte grigie).
   Campi di una carta: eta (1-3; le gilde hanno eta 3 e col 'viola'), col, nome, costo {m monete, L, A, P, V, C},
   prod (produzione fissa), scelta (produce una risorsa a scelta), pv, scudi, sci (simbolo scientifico), monete
   (subito), tariffa (risorse che si comprano a 1 moneta), da (simbolo di catena che la rende gratis), catena
   (simbolo che dà), extra (effetti speciali dei gialli dell'era III e delle gilde). */
(function (root) {
  'use strict';
  var CARTE = [];
  function c(eta, col, nome, o) { o.id = CARTE.length + 1; o.eta = eta; o.col = col; o.nome = nome; o.costo = o.costo || {}; CARTE.push(o); }

  /* ---------- era I (23) ---------- */
  c(1, 'marrone', 'Deposito di legname', { prod: { L: 1 } });
  c(1, 'marrone', 'Campo dei taglialegna', { costo: { m: 1 }, prod: { L: 1 } });
  c(1, 'marrone', 'Pozza d\'argilla', { prod: { A: 1 } });
  c(1, 'marrone', 'Cava d\'argilla', { costo: { m: 1 }, prod: { A: 1 } });
  c(1, 'marrone', 'Cava di pietra', { prod: { P: 1 } });
  c(1, 'marrone', 'Miniera di pietra', { costo: { m: 1 }, prod: { P: 1 } });
  c(1, 'grigio', 'Vetreria', { costo: { m: 1 }, prod: { V: 1 } });
  c(1, 'grigio', 'Torchio', { costo: { m: 1 }, prod: { C: 1 } });
  c(1, 'rosso', 'Torre di guardia', { scudi: 1 });
  c(1, 'rosso', 'Scuderia', { costo: { L: 1 }, scudi: 1, catena: 'ferro' });
  c(1, 'rosso', 'Guarnigione', { costo: { A: 1 }, scudi: 1, catena: 'spada' });
  c(1, 'rosso', 'Palizzata', { costo: { m: 2 }, scudi: 1, catena: 'torre' });
  c(1, 'verde', 'Bottega', { costo: { C: 1 }, sci: 'squadra', pv: 1 });
  c(1, 'verde', 'Speziale', { costo: { V: 1 }, sci: 'ruota', pv: 1 });
  c(1, 'verde', 'Scrittoio', { costo: { m: 2 }, sci: 'penna', catena: 'libro' });
  c(1, 'verde', 'Farmacia', { costo: { m: 2 }, sci: 'mortaio', catena: 'ingranaggio' });
  c(1, 'blu', 'Teatro', { pv: 3, catena: 'maschera' });
  c(1, 'blu', 'Altare', { pv: 3, catena: 'luna' });
  c(1, 'blu', 'Terme', { costo: { P: 1 }, pv: 3, catena: 'goccia' });
  c(1, 'giallo', 'Riserva di pietra', { costo: { m: 3 }, tariffa: ['P'] });
  c(1, 'giallo', 'Riserva d\'argilla', { costo: { m: 3 }, tariffa: ['A'] });
  c(1, 'giallo', 'Riserva di legname', { costo: { m: 3 }, tariffa: ['L'] });
  c(1, 'giallo', 'Taverna', { monete: 4, catena: 'anfora' });

  /* ---------- era II (23) ---------- */
  c(2, 'marrone', 'Segheria', { costo: { m: 2 }, prod: { L: 2 } });
  c(2, 'marrone', 'Fornace', { costo: { m: 2 }, prod: { A: 2 } });
  c(2, 'marrone', 'Cava a terrazze', { costo: { m: 2 }, prod: { P: 2 } });
  c(2, 'grigio', 'Soffieria', { prod: { V: 1 } });
  c(2, 'grigio', 'Essiccatoio', { prod: { C: 1 } });
  c(2, 'rosso', 'Mura', { costo: { P: 2 }, scudi: 2 });
  c(2, 'rosso', 'Allevamento di cavalli', { costo: { A: 1, L: 1 }, scudi: 1, da: 'ferro' });
  c(2, 'rosso', 'Caserma', { costo: { m: 3 }, scudi: 1, da: 'spada' });
  c(2, 'rosso', 'Campo degli arcieri', { costo: { P: 1, L: 1, C: 1 }, scudi: 2, catena: 'bersaglio' });
  c(2, 'rosso', 'Piazza d\'armi', { costo: { A: 2, V: 1 }, scudi: 2, catena: 'elmo' });
  c(2, 'verde', 'Biblioteca', { costo: { P: 1, L: 1, V: 1 }, sci: 'penna', pv: 2, da: 'libro' });
  c(2, 'verde', 'Dispensario', { costo: { A: 2, P: 1 }, sci: 'mortaio', pv: 2, da: 'ingranaggio' });
  c(2, 'verde', 'Scuola', { costo: { L: 1, C: 2 }, sci: 'ruota', pv: 1, catena: 'arpa' });
  c(2, 'verde', 'Laboratorio', { costo: { L: 1, V: 2 }, sci: 'squadra', pv: 1, catena: 'lampada' });
  c(2, 'blu', 'Tribunale', { costo: { L: 2, V: 1 }, pv: 5 });
  c(2, 'blu', 'Statua', { costo: { A: 2 }, pv: 4, da: 'maschera', catena: 'colonna' });
  c(2, 'blu', 'Tempio', { costo: { L: 1, C: 1 }, pv: 4, da: 'luna', catena: 'sole' });
  c(2, 'blu', 'Acquedotto', { costo: { P: 3 }, pv: 5, da: 'goccia' });
  c(2, 'blu', 'Rostri', { costo: { P: 1, L: 1 }, pv: 4, catena: 'edificio' });
  c(2, 'giallo', 'Foro', { costo: { m: 3, A: 1 }, scelta: ['V', 'C'] });
  c(2, 'giallo', 'Caravanserraglio', { costo: { m: 2, V: 1, C: 1 }, scelta: ['L', 'A', 'P'] });
  c(2, 'giallo', 'Dogana', { costo: { m: 4 }, tariffa: ['V', 'C'] });
  c(2, 'giallo', 'Birreria', { monete: 6, catena: 'botte' });

  /* ---------- era III (20) ---------- */
  c(3, 'rosso', 'Arsenale', { costo: { A: 3, L: 2 }, scudi: 3 });
  c(3, 'rosso', 'Pretorio', { costo: { m: 8 }, scudi: 3 });
  c(3, 'rosso', 'Fortificazioni', { costo: { P: 2, A: 1, C: 1 }, scudi: 2, da: 'torre' });
  c(3, 'rosso', 'Officina d\'assedio', { costo: { L: 3, V: 1 }, scudi: 2, da: 'bersaglio' });
  c(3, 'rosso', 'Circo', { costo: { A: 2, P: 2 }, scudi: 2, da: 'elmo' });
  c(3, 'verde', 'Accademia', { costo: { P: 1, L: 1, V: 2 }, sci: 'meridiana', pv: 3 });
  c(3, 'verde', 'Studio', { costo: { L: 2, V: 1, C: 1 }, sci: 'meridiana', pv: 3 });
  c(3, 'verde', 'Università', { costo: { A: 1, V: 1, C: 1 }, sci: 'globo', pv: 2, da: 'arpa' });
  c(3, 'verde', 'Osservatorio', { costo: { P: 1, C: 2 }, sci: 'globo', pv: 2, da: 'lampada' });
  c(3, 'blu', 'Palazzo', { costo: { A: 1, P: 1, L: 1, V: 2 }, pv: 7 });
  c(3, 'blu', 'Municipio', { costo: { P: 3, L: 2 }, pv: 7 });
  c(3, 'blu', 'Obelisco', { costo: { P: 2, V: 1 }, pv: 5 });
  c(3, 'blu', 'Giardini', { costo: { A: 2, L: 2 }, pv: 6, da: 'colonna' });
  c(3, 'blu', 'Pantheon', { costo: { A: 1, L: 1, C: 2 }, pv: 6, da: 'sole' });
  c(3, 'blu', 'Senato', { costo: { A: 2, P: 1, C: 1 }, pv: 5, da: 'edificio' });
  c(3, 'giallo', 'Camera di commercio', { costo: { C: 2 }, pv: 3, extra: 'commercio' });
  c(3, 'giallo', 'Porto', { costo: { L: 1, V: 1, C: 1 }, pv: 3, extra: 'porto' });
  c(3, 'giallo', 'Armeria', { costo: { P: 2, V: 1 }, pv: 3, extra: 'armeria' });
  c(3, 'giallo', 'Faro', { costo: { A: 2, V: 1 }, pv: 3, extra: 'faro', da: 'anfora' });
  c(3, 'giallo', 'Arena', { costo: { A: 1, P: 1, L: 1 }, pv: 3, extra: 'arena', da: 'botte' });

  /* ---------- gilde (7: tre a caso entrano nell'era III) ---------- */
  c(3, 'viola', 'Gilda dei mercanti', { costo: { A: 1, L: 1, V: 1, C: 1 }, extra: 'g-gialle' });
  c(3, 'viola', 'Gilda degli armatori', { costo: { A: 1, P: 1, V: 1, C: 1 }, extra: 'g-materie' });
  c(3, 'viola', 'Gilda dei costruttori', { costo: { P: 2, A: 1, L: 1, V: 1 }, extra: 'g-meraviglie' });
  c(3, 'viola', 'Gilda dei magistrati', { costo: { L: 2, A: 1, C: 1 }, extra: 'g-blu' });
  c(3, 'viola', 'Gilda degli scienziati', { costo: { A: 2, L: 2 }, extra: 'g-verdi' });
  c(3, 'viola', 'Gilda degli usurai', { costo: { P: 2, L: 2 }, extra: 'g-monete' });
  c(3, 'viola', 'Gilda dei tattici', { costo: { P: 2, A: 1, C: 1 }, extra: 'g-rosse' });

  /* ---------- meraviglie (12) ---------- */
  var MERAVIGLIE = [
    { id: 'appia', nome: 'Via Appia', costo: { P: 2, A: 2, C: 1 }, pv: 3, monete: 3, toglie: 3, ripeti: true },
    { id: 'circo', nome: 'Circo Massimo', costo: { P: 2, L: 1, V: 1 }, pv: 3, scudi: 1, distruggi: 'grigio' },
    { id: 'colosso', nome: 'Colosso', costo: { A: 3, V: 1 }, pv: 3, scudi: 2 },
    { id: 'biblioteca', nome: 'Grande Biblioteca', costo: { L: 3, V: 1, C: 1 }, pv: 4, biblioteca: true },
    { id: 'gfaro', nome: 'Grande Faro', costo: { L: 1, P: 1, C: 2 }, pv: 4, scelta: ['L', 'A', 'P'] },
    { id: 'giardini', nome: 'Giardini Pensili', costo: { L: 2, V: 1, C: 1 }, pv: 3, monete: 6, ripeti: true },
    { id: 'mausoleo', nome: 'Mausoleo', costo: { A: 2, V: 2, C: 1 }, pv: 2, mausoleo: true },
    { id: 'pireo', nome: 'Pireo', costo: { L: 2, P: 1, A: 1 }, pv: 2, scelta: ['V', 'C'], ripeti: true },
    { id: 'piramidi', nome: 'Piramidi', costo: { P: 3, C: 1 }, pv: 9 },
    { id: 'sfinge', nome: 'Sfinge', costo: { P: 1, A: 1, V: 2 }, pv: 6, ripeti: true },
    { id: 'zeus', nome: 'Statua di Zeus', costo: { P: 1, L: 1, A: 1, C: 2 }, pv: 3, scudi: 1, distruggi: 'marrone' },
    { id: 'artemide', nome: 'Tempio di Artemide', costo: { L: 1, P: 1, V: 1, C: 1 }, pv: 0, monete: 12, ripeti: true }
  ];

  /* ---------- gettoni progresso (10: cinque sul tabellone) ---------- */
  var PROGRESSI = [
    { id: 'agricoltura', nome: 'Agricoltura', testo: 'Prendi subito 6 monete. Vale 4 punti.' },
    { id: 'architettura', nome: 'Architettura', testo: 'Le tue prossime meraviglie costano 2 risorse in meno.' },
    { id: 'economia', nome: 'Economia', testo: 'Le monete che l\'avversario spende per comprare risorse vanno a te.' },
    { id: 'legge', nome: 'Legge', testo: 'Vale come un simbolo scientifico in più (la bilancia).' },
    { id: 'muratura', nome: 'Muratura', testo: 'Le tue prossime carte blu costano 2 risorse in meno.' },
    { id: 'matematica', nome: 'Matematica', testo: 'A fine partita, 3 punti per ogni tuo gettone progresso (anche questo).' },
    { id: 'filosofia', nome: 'Filosofia', testo: 'Vale 7 punti.' },
    { id: 'strategia', nome: 'Strategia', testo: 'Le tue prossime carte rosse danno uno scudo in più.' },
    { id: 'teologia', nome: 'Teologia', testo: 'Le tue prossime meraviglie ti fanno giocare di nuovo.' },
    { id: 'urbanistica', nome: 'Urbanistica', testo: 'Prendi subito 6 monete. Ogni volta che costruisci gratis grazie a una catena, prendi 4 monete.' }
  ];

  var api = { CARTE: CARTE, MERAVIGLIE: MERAVIGLIE, PROGRESSI: PROGRESSI };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DueImperiCarte = api;
})(typeof window !== 'undefined' ? window : this);
