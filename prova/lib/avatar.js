/* Avatar: la creaturina di ogni giocatore di Tavolata (disegno nostro, in SVG).

   Cresce con il livello: una forma nuova ogni 10 livelli (Seme, Germoglio, Cucciolo, Campione, Leggenda) e dentro
   ogni forma un po' più grande a ogni livello. Livelli, medaglie e giorni con tutte le sfide sbloccano colori,
   cappelli, accessori, oggetti in mano e reazioni. La scelta sta nel profilo (Profilo.avatar / scegliAvatar),
   quindi con l'account è la stessa su ogni dispositivo.

   Al tavolo (Avatar.tavolo, chiamato da Profilo.osserva) c'è un pulsantino col tuo avatar: le reazioni le vedono
   anche gli altri giocatori, con messaggi MQTT non conservati su tavolata/v1/<gioco>/<partita>/reazioni
   (solo nome al tavolo, aspetto e reazione: niente dati personali). Contro il computer ogni tanto risponde il bot.

   Avatar.svg(d, opz)        il disegno; d = { l: livello, c: colore, h: cappello, a: accessorio, g: oggetto }
                             o la stringa «l.c.h.a.g»; opz: { viso, anim, testa }
   Avatar.mio()              il mio d, dal profilo (solo cose sbloccate)
   Avatar.sbloccati(r)       { colori: {...}, cappelli: {...}, ... } dal riepilogo del profilo
   Avatar.editor(el)         il personalizzatore (foglio del profilo nella pagina iniziale)
   Avatar.novita()           cose nuove da festeggiare dall'ultima volta; Avatar.visto() le segna viste
   Avatar.tavolo(g, s, P, o) pulsante, reazioni e rete al tavolo */
(function (root) {
  'use strict';
  var doc = root.document;

  /* ---------- catalogo ---------- */
  var FORME = [
    { nome: 'Seme', un: 'un', da: 1, w: 25, top: 84, base: 128, occhi: 103, r: 6 },
    { nome: 'Germoglio', un: 'un', da: 10, w: 28, top: 70, base: 128, occhi: 92, r: 6.5 },
    { nome: 'Cucciolo', un: 'un', da: 20, w: 31, top: 60, base: 128, occhi: 84, r: 7 },
    { nome: 'Campione', un: 'un', da: 30, w: 34, top: 52, base: 128, occhi: 78, r: 7 },
    { nome: 'Leggenda', un: 'una', da: 40, w: 36, top: 46, base: 128, occhi: 73, r: 7.5 }
  ];
  // s: come si sblocca. liv: livello; med: medaglia del profilo; tris: giorni con tutte e tre le sfide fatte
  var COLORI = [
    { id: 'zafferano', nome: 'Zafferano', t: ['#f5aa3e', '#d58a26', '#fbd89e'], s: { liv: 1 } },
    { id: 'menta', nome: 'Menta', t: ['#7cc8a4', '#53a281', '#c8ecdb'], s: { liv: 2 } },
    { id: 'lavanda', nome: 'Lavanda', t: ['#a99cd8', '#8174b6', '#ddd7f3'], s: { liv: 4 } },
    { id: 'cielo', nome: 'Cielo', t: ['#7bb5e0', '#5690bf', '#c9e2f4'], s: { liv: 6 } },
    { id: 'pesca', nome: 'Pesca', t: ['#efab8f', '#cf866b', '#f9d8c9'], s: { liv: 8 } },
    { id: 'muschio', nome: 'Muschio', t: ['#94b06e', '#6f8c4d', '#d2e2bd'], s: { med: 'giramondo' } },
    { id: 'notte', nome: 'Notte', t: ['#5a62a8', '#3e4582', '#a3aada'], s: { liv: 12 } },
    { id: 'perla', nome: 'Perla', t: ['#e6e1ee', '#bdb4cf', '#fbf9fd'], s: { liv: 18 } },
    { id: 'oro', nome: 'Oro', t: ['#e6c25c', '#bf972f', '#f6e4a8'], s: { liv: 25 } },
    { id: 'aurora', nome: 'Aurora', t: ['#79d2c6', '#8d7fd0', '#d3f3ee'], s: { liv: 35 } }
  ];
  var CAPPELLI = [
    { id: '', nome: 'Niente', s: { liv: 1 } },
    { id: 'berretto', nome: 'Berretto', s: { liv: 3 } },
    { id: 'fiori', nome: 'Coroncina di fiori', s: { liv: 5 } },
    { id: 'cuffie', nome: 'Cuffie', s: { tris: 3 } },
    { id: 'cowboy', nome: 'Cappello da cowboy', s: { med: 'sceriffo' } },
    { id: 'pirata', nome: 'Tricorno', s: { med: 'vince-gran-bazar' } },
    { id: 'corno', nome: 'Corno da unicorno', s: { med: 'vince-stalla-matta' } },
    { id: 'cornetti', nome: 'Cornetti', s: { med: 'vince-diavolerie' } },
    { id: 'elmo', nome: 'Elmo', s: { med: 'conquistatore' } },
    { id: 'mago', nome: 'Cappello da mago', s: { liv: 16 } },
    { id: 'cilindro', nome: 'Cilindro', s: { liv: 22 } },
    { id: 'corona', nome: 'Corona', s: { liv: 40 } }
  ];
  var ACCESSORI = [
    { id: '', nome: 'Niente', s: { liv: 1 } },
    { id: 'occhiali', nome: 'Occhiali', s: { liv: 4 } },
    { id: 'sciarpa', nome: 'Sciarpa', s: { liv: 7 } },
    { id: 'papillon', nome: 'Papillon', s: { liv: 10 } },
    { id: 'sole', nome: 'Occhiali da sole', s: { liv: 14 } },
    { id: 'baffi', nome: 'Baffi', s: { med: 'computer' } },
    { id: 'medaglia', nome: 'Medaglione', s: { med: 'vittorie-10' } },
    { id: 'mantello', nome: 'Mantello', s: { liv: 20 } }
  ];
  var OGGETTI = [
    { id: '', nome: 'Niente', s: { liv: 1 } },
    { id: 'carta', nome: 'Carta', s: { liv: 1 } },
    { id: 'dado', nome: 'Dado', s: { liv: 2 } },
    { id: 'bandierina', nome: 'Bandierina', s: { liv: 6 } },
    { id: 'tazza', nome: 'Cioccolata', s: { tris: 5 } },
    { id: 'trombetta', nome: 'Trombetta', s: { liv: 11 } },
    { id: 'lanterna', nome: 'Lanterna', s: { med: 'costante' } },
    { id: 'coppa', nome: 'Coppa', s: { liv: 24 } },
    { id: 'bacchetta', nome: 'Bacchetta magica', s: { liv: 28 } }
  ];
  var REAZIONI = [
    { id: 'ciao', nome: 'Ciao', testo: 'Ciao!', anim: 'saluta', viso: 'felice', s: { liv: 1 } },
    { id: 'bravo', nome: 'Bravo', testo: 'Bravo!', anim: 'salta', viso: 'felice', s: { liv: 1 } },
    { id: 'ahah', nome: 'Ahah', testo: 'Ahahah!', anim: 'ride', viso: 'ride', s: { liv: 2 } },
    { id: 'ops', nome: 'Ops', testo: 'Ops!', anim: 'scuoti', viso: 'sorpresa', s: { liv: 3 } },
    { id: 'grr', nome: 'Grr', testo: 'Grrr!', anim: 'trema', viso: 'arrabbiato', s: { liv: 5 } },
    { id: 'noo', nome: 'Noo', testo: 'Nooo…', anim: 'giu', viso: 'triste', s: { liv: 6 } },
    { id: 'pensa', nome: 'Mmm', testo: 'Mmm…', anim: 'pensa', viso: 'pensa', s: { liv: 8 } },
    { id: 'evvai', nome: 'Evvai', testo: 'Evvai!', anim: 'giro', viso: 'ride', s: { liv: 10 } },
    { id: 'lupo', nome: 'In bocca al lupo', testo: 'In bocca al lupo!', anim: 'saluta', viso: 'felice', s: { liv: 13 } },
    { id: 'zzz', nome: 'Zzz', testo: 'Zzz…', anim: 'dorme', viso: 'dorme', s: { liv: 16 } },
    { id: 'gg', nome: 'Bella partita', testo: 'Bella partita!', anim: 'salta', viso: 'felice', s: { med: 'compagnia' } },
    { id: 'fuoco', nome: 'In fiamme', testo: 'Sono in fiamme!', anim: 'trema', viso: 'ride', s: { med: 'costante' } },
    { id: 'balla', nome: 'Balla', testo: '♪ ♫ ♪', anim: 'balla', viso: 'ride', s: { liv: 20 } }
  ];
  var TIPI = [
    { k: 'c', id: 'colori', nome: 'Colori', lista: COLORI },
    { k: 'h', id: 'cappelli', nome: 'Cappelli', lista: CAPPELLI },
    { k: 'a', id: 'accessori', nome: 'Accessori', lista: ACCESSORI },
    { k: 'g', id: 'oggetti', nome: 'Oggetti', lista: OGGETTI },
    { k: 'r', id: 'reazioni', nome: 'Reazioni', lista: REAZIONI }
  ];
  function trova(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; }
  function forma(l) { var f = 0; FORME.forEach(function (x, i) { if (l >= x.da) f = i; }); return f; }

  /* ---------- d: l'aspetto (anche come stringa corta, per la rete) ---------- */
  function pulisci(d) {
    if (typeof d === 'string') { var p = d.split('.'); d = { l: p[0], c: p[1], h: p[2], a: p[3], g: p[4] }; }
    d = d && typeof d === 'object' ? d : {};
    var l = Math.floor(+d.l);
    return {
      l: isFinite(l) && l >= 1 ? Math.min(l, 999) : 1,
      c: trova(COLORI, d.c) ? d.c : 'zafferano',
      h: trova(CAPPELLI, d.h || '') ? d.h || '' : '',
      a: trova(ACCESSORI, d.a || '') ? d.a || '' : '',
      g: trova(OGGETTI, d.g || '') ? d.g || '' : ''
    };
  }
  function codice(d) { d = pulisci(d); return [d.l, d.c, d.h, d.a, d.g].join('.'); }

  /* ---------- disegno (viewBox 120×140, piedi a y=128) ---------- */
  var B = 'fill="#000" fill-opacity=".28"';          // aperture e ombre sulle parti colorate
  var SCURO = '#2a2238';
  function n1(v) { return Math.round(v * 10) / 10; }
  function uovo(cx, t, b, w) {
    var h = b - t, m = (t + b) / 2;
    return 'M' + cx + ' ' + t + 'C' + n1(cx + w * .78) + ' ' + t + ' ' + n1(cx + w) + ' ' + n1(m - h * .12) + ' ' + n1(cx + w) + ' ' + n1(m + h * .14) +
      'C' + n1(cx + w) + ' ' + n1(b - h * .04) + ' ' + n1(cx + w * .56) + ' ' + b + ' ' + cx + ' ' + b +
      'C' + n1(cx - w * .56) + ' ' + b + ' ' + n1(cx - w) + ' ' + n1(b - h * .04) + ' ' + n1(cx - w) + ' ' + n1(m + h * .14) +
      'C' + n1(cx - w) + ' ' + n1(m - h * .12) + ' ' + n1(cx - w * .78) + ' ' + t + ' ' + cx + ' ' + t + 'Z';
  }
  function stella(x, y, r, colore, op) {
    var p = '';
    for (var i = 0; i < 10; i++) { var a = Math.PI / 5 * i - Math.PI / 2, rr = i % 2 ? r * .45 : r; p += (i ? 'L' : 'M') + n1(x + Math.cos(a) * rr) + ' ' + n1(y + Math.sin(a) * rr); }
    return '<path d="' + p + 'Z" fill="' + colore + '"' + (op ? ' fill-opacity="' + op + '"' : '') + '/>';
  }
  function scintilla(x, y, r, ritardo) {
    return '<path class="av-luccica" style="animation-delay:' + ritardo + 's" d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) +
      'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="#fff3c4"/>';
  }
  function ala(F) {
    var s = F.nome === 'Leggenda' ? 1.3 : 1, x = 60 - F.w * .7, y = (F.top + F.base) / 2 - 8;
    return '<path d="M' + x + ' ' + y + 'c' + n1(-14 * s) + ' ' + n1(-16 * s) + ' ' + n1(-31 * s) + ' ' + n1(-10 * s) + ' ' + n1(-31 * s) + ' ' + n1(4 * s) +
      'c' + n1(8 * s) + ' ' + n1(-3 * s) + ' ' + n1(14 * s) + ' 0 ' + n1(18 * s) + ' ' + n1(6 * s) + 'c' + n1(-6 * s) + ' 0 ' + n1(-10 * s) + ' ' + n1(4 * s) + ' ' + n1(-10 * s) + ' ' + n1(9 * s) +
      'c' + n1(8 * s) + ' ' + n1(-4 * s) + ' ' + n1(17 * s) + ' ' + n1(-4 * s) + ' ' + n1(23 * s) + ' ' + n1(-1 * s) + 'z" fill="#fff" fill-opacity=".78"/>';
  }
  function orecchio(x, y, dir, C) {
    return '<path d="M' + n1(x - 8) + ' ' + n1(y + 7) + 'L' + n1(x + dir * 4) + ' ' + n1(y - 15) + 'L' + n1(x + 8) + ' ' + n1(y + 5) + 'Z" fill="' + C[0] + '" stroke="' + C[0] + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<path d="M' + n1(x - 3.5) + ' ' + n1(y + 4) + 'L' + n1(x + dir * 2.5) + ' ' + n1(y - 8) + 'L' + n1(x + 3.5) + ' ' + n1(y + 3) + 'Z" fill="' + C[2] + '"/>';
  }
  function foglie(F, k) {
    var t = F.top, o = '<path d="M60 ' + (t + 3) + 'v-9" stroke="#4f9d72" stroke-width="2.4" stroke-linecap="round"/>';
    var foglia = function (dx, ang) { return '<ellipse cx="' + (60 + dx) + '" cy="' + (t - 9) + '" rx="7" ry="3.6" transform="rotate(' + ang + ' ' + (60 + dx) + ' ' + (t - 9) + ')" fill="#7cc39a"/>'; };
    if (k === 0) return o + foglia(5, -28);
    if (k === 1) return o + foglia(5, -28) + foglia(-5, 28);
    return '<path d="M60 ' + (t + 2) + 'v-6" stroke="#4f9d72" stroke-width="2.2" stroke-linecap="round"/>' +
      '<ellipse cx="60" cy="' + (t - 7) + '" rx="3" ry="5.5" fill="#7cc39a"/>' + foglia(5, -34).replace('rx="7"', 'rx="5.5"') + foglia(-5, 34).replace('rx="7"', 'rx="5.5"');
  }
  function viso(F, v) {
    var w = F.w, y = F.occhi, r = F.r, ex = n1(w * .36), my = y + r + 4.5, o = '';
    var occhio = function (x) {
      if (v === 'ride') return '<path d="M' + n1(x - r * .8) + ' ' + (y + 1) + 'q' + n1(r * .8) + ' ' + n1(-r * 1.1) + ' ' + n1(r * 1.6) + ' 0" fill="none" stroke="' + SCURO + '" stroke-width="2.6" stroke-linecap="round"/>';
      if (v === 'dorme') return '<path d="M' + n1(x - r * .8) + ' ' + (y + 1) + 'q' + n1(r * .8) + ' ' + n1(r * .7) + ' ' + n1(r * 1.6) + ' 0" fill="none" stroke="' + SCURO + '" stroke-width="2.4" stroke-linecap="round"/>';
      var rr = v === 'sorpresa' ? r + 1.4 : r, pr = v === 'sorpresa' ? rr * .38 : rr * .55, px = x + (v === 'pensa' ? -1.6 : .8), py = y + (v === 'pensa' ? -2 : .6);
      return '<circle cx="' + x + '" cy="' + y + '" r="' + rr + '" fill="#fff"/><circle cx="' + n1(px) + '" cy="' + n1(py) + '" r="' + n1(pr) + '" fill="' + SCURO + '"/>' +
        '<circle cx="' + n1(px + pr * .35) + '" cy="' + n1(py - pr * .4) + '" r="' + n1(pr * .32) + '" fill="#fff"/>';
    };
    o += '<g class="av-occhi">' + occhio(60 - ex) + occhio(60 + ex) + '</g>';
    if (v === 'arrabbiato') o += '<path d="M' + n1(60 - ex - r) + ' ' + n1(y - r - 3) + 'l' + n1(r * 1.6) + ' 3.5M' + n1(60 + ex + r) + ' ' + n1(y - r - 3) + 'l' + n1(-r * 1.6) + ' 3.5" stroke="' + SCURO + '" stroke-width="2.6" stroke-linecap="round"/>';
    if (v === 'triste') o += '<path d="M' + n1(60 - ex - r) + ' ' + n1(y - r - .5) + 'l' + n1(r * 1.6) + ' -3M' + n1(60 + ex + r) + ' ' + n1(y - r - .5) + 'l' + n1(-r * 1.6) + ' -3" stroke="' + SCURO + '" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M' + n1(60 + ex + 2) + ' ' + n1(y + r + 1) + 'q2 4 0 6.5q-2-2.5 0-6.5z" fill="#8fd3f4"/>';
    o += '<ellipse cx="' + n1(60 - w * .62) + '" cy="' + n1(y + r + 1) + '" rx="4.6" ry="2.6" fill="#ff8fa3" fill-opacity=".38"/><ellipse cx="' + n1(60 + w * .62) + '" cy="' + n1(y + r + 1) + '" rx="4.6" ry="2.6" fill="#ff8fa3" fill-opacity=".38"/>';
    var bocca = {
      felice: '<path d="M53 ' + my + 'q7 7 14 0" fill="none" stroke="' + SCURO + '" stroke-width="2.6" stroke-linecap="round"/>',
      ride: '<path d="M52 ' + (my - 1) + 'h16q-1 9-8 9t-8-9z" fill="' + SCURO + '"/><path d="M56 ' + (my + 5.5) + 'q4-3 8 0q-4 2.5-8 0z" fill="#ff8fa3"/>',
      sorpresa: '<ellipse cx="60" cy="' + (my + 2) + '" rx="3.2" ry="4" fill="' + SCURO + '"/>',
      arrabbiato: '<path d="M54 ' + (my + 4) + 'q6-5 12 0" fill="none" stroke="' + SCURO + '" stroke-width="2.6" stroke-linecap="round"/>',
      triste: '<path d="M54 ' + (my + 4) + 'q6-5 12 0" fill="none" stroke="' + SCURO + '" stroke-width="2.6" stroke-linecap="round"/>',
      pensa: '<path d="M55 ' + (my + 2) + 'h9" fill="none" stroke="' + SCURO + '" stroke-width="2.6" stroke-linecap="round"/>',
      dorme: '<ellipse cx="60" cy="' + (my + 2) + '" rx="2.4" ry="3" fill="' + SCURO + '"/>'
    };
    o += bocca[v] || '<path d="M54.5 ' + my + 'q5.5 5 11 0" fill="none" stroke="' + SCURO + '" stroke-width="2.6" stroke-linecap="round"/>';
    if (v === 'dorme') o += '<text x="' + n1(60 + w * .7) + '" y="' + n1(F.top + 4) + '" font-family="Atkinson Hyperlegible, sans-serif" font-weight="700" font-size="12" fill="#cfd3ff">z<tspan font-size="9" dy="-6">z</tspan></text>';
    return o;
  }
  function cappello(id, F) {
    var w = F.w, t = F.top, x = 60;
    switch (id) {
      case 'berretto': return '<path d="M' + n1(x - w * .78) + ' ' + (t + 12) + 'Q' + n1(x - w * .74) + ' ' + (t - 14) + ' ' + x + ' ' + (t - 15) + 'Q' + n1(x + w * .74) + ' ' + (t - 14) + ' ' + n1(x + w * .78) + ' ' + (t + 12) + 'Z" fill="#5a6bb8"/>' +
        '<rect x="' + n1(x - w * .82) + '" y="' + (t + 6) + '" width="' + n1(w * 1.64) + '" height="8" rx="4" fill="#47559a"/><circle cx="' + x + '" cy="' + (t - 16) + '" r="5.5" fill="#f6eedd"/>';
      case 'fiori': return [-.62, -.32, 0, .32, .62].map(function (k, i) {
        var fx = n1(x + w * k), fy = n1(t + 6 - Math.cos(k * 1.6) * 7), c = ['#f5aa3e', '#ff9fb2', '#fff3c4', '#a99cd8', '#7cc8a4'][i];
        return '<circle cx="' + fx + '" cy="' + fy + '" r="5" fill="' + c + '"/><circle cx="' + fx + '" cy="' + fy + '" r="1.8" fill="#e08a2e"/>';
      }).join('');
      case 'cuffie': return '<path d="M' + n1(x - w * .92) + ' ' + (t + 22) + 'Q' + x + ' ' + (t - 26) + ' ' + n1(x + w * .92) + ' ' + (t + 22) + '" fill="none" stroke="#3b4784" stroke-width="5" stroke-linecap="round"/>' +
        '<rect x="' + n1(x - w * 1.04) + '" y="' + (t + 14) + '" width="10" height="16" rx="5" fill="#f5aa3e"/><rect x="' + n1(x + w * 1.04 - 10) + '" y="' + (t + 14) + '" width="10" height="16" rx="5" fill="#f5aa3e"/>';
      case 'cowboy': return '<ellipse cx="' + x + '" cy="' + (t + 3) + '" rx="' + n1(w * 1.2) + '" ry="6" fill="#8a5a33"/><path d="M' + n1(x - w * .5) + ' ' + (t + 3) + 'L' + n1(x - w * .42) + ' ' + (t - 19) + 'Q' + x + ' ' + (t - 11) + ' ' + n1(x + w * .42) + ' ' + (t - 19) + 'L' + n1(x + w * .5) + ' ' + (t + 3) + 'Z" fill="#a06a3b"/>' +
        '<rect x="' + n1(x - w * .48) + '" y="' + (t - 4) + '" width="' + n1(w * .96) + '" height="4.5" fill="#5e3a1f"/>' + stella(x, t - 10, 4, '#f6d27a');
      case 'pirata': return '<path d="M' + n1(x - w * 1.05) + ' ' + (t + 4) + 'Q' + x + ' ' + (t - 30) + ' ' + n1(x + w * 1.05) + ' ' + (t + 4) + 'Q' + x + ' ' + (t - 6) + ' ' + n1(x - w * 1.05) + ' ' + (t + 4) + 'Z" fill="#2c2a3c"/>' +
        '<circle cx="' + x + '" cy="' + (t - 9) + '" r="3.6" fill="#f6eedd"/><path d="M' + (x - 4) + ' ' + (t - 3) + 'l8 0" stroke="#f6eedd" stroke-width="1.6"/>';
      case 'corno': return '<path d="M' + (x - 6) + ' ' + (t + 5) + 'L' + x + ' ' + (t - 26) + 'L' + (x + 6) + ' ' + (t + 5) + 'Z" fill="#f3d27a"/><path d="M' + (x - 4) + ' ' + (t - 2) + 'l8-3M' + (x - 2.6) + ' ' + (t - 10) + 'l5.4-2.4M' + (x - 1.4) + ' ' + (t - 17) + 'l3-1.4" stroke="#c99a3a" stroke-width="1.4"/>';
      case 'cornetti': return '<path d="M' + n1(x - w * .45) + ' ' + (t + 5) + 'q-6-10 -2-18q2 9 9 14z" fill="#c4705a"/><path d="M' + n1(x + w * .45) + ' ' + (t + 5) + 'q6-10 2-18q-2 9 -9 14z" fill="#c4705a"/>';
      case 'elmo': return '<path d="M' + n1(x - w * .84) + ' ' + (t + 16) + 'Q' + n1(x - w * .9) + ' ' + (t - 15) + ' ' + x + ' ' + (t - 17) + 'Q' + n1(x + w * .9) + ' ' + (t - 15) + ' ' + n1(x + w * .84) + ' ' + (t + 16) + 'L' + n1(x + w * .6) + ' ' + (t + 16) + 'L' + n1(x + w * .6) + ' ' + (t + 5) + 'L' + n1(x - w * .6) + ' ' + (t + 5) + 'L' + n1(x - w * .6) + ' ' + (t + 16) + 'Z" fill="#c9a14a"/>' +
        '<path d="M' + n1(x - w * .55) + ' ' + (t - 13) + 'Q' + x + ' ' + (t - 40) + ' ' + n1(x + w * .55) + ' ' + (t - 13) + 'Q' + x + ' ' + (t - 26) + ' ' + n1(x - w * .55) + ' ' + (t - 13) + 'Z" fill="#b8635a"/>';
      case 'mago': return '<path d="M' + n1(x - w * .72) + ' ' + (t + 5) + 'L' + (x + 7) + ' ' + (t - 40) + 'L' + n1(x + w * .72) + ' ' + (t + 5) + 'Z" fill="#4b5394"/><ellipse cx="' + x + '" cy="' + (t + 5) + '" rx="' + n1(w * .95) + '" ry="5" fill="#3e4582"/>' +
        stella(x - 3, t - 12, 4.5, '#f6d27a') + stella(x + 6, t - 24, 3, '#f6d27a');
      case 'cilindro': return '<ellipse cx="' + x + '" cy="' + (t + 3) + '" rx="' + n1(w * .9) + '" ry="5" fill="#26223a"/><rect x="' + n1(x - w * .5) + '" y="' + (t - 22) + '" width="' + n1(w) + '" height="25" rx="2" fill="#2f2b47"/>' +
        '<rect x="' + n1(x - w * .5) + '" y="' + (t - 6) + '" width="' + n1(w) + '" height="5" fill="#a99cd8"/>';
      case 'corona': return '<path d="M' + n1(x - w * .56) + ' ' + (t + 4) + 'L' + n1(x - w * .56) + ' ' + (t - 14) + 'L' + n1(x - w * .28) + ' ' + (t - 4) + 'L' + x + ' ' + (t - 19) + 'L' + n1(x + w * .28) + ' ' + (t - 4) + 'L' + n1(x + w * .56) + ' ' + (t - 14) + 'L' + n1(x + w * .56) + ' ' + (t + 4) + 'Z" fill="#e6c25c"/>' +
        '<circle cx="' + x + '" cy="' + (t - 3) + '" r="2.8" fill="#7cc8a4"/><circle cx="' + n1(x - w * .36) + '" cy="' + t + '" r="2.2" fill="#a99cd8"/><circle cx="' + n1(x + w * .36) + '" cy="' + t + '" r="2.2" fill="#a99cd8"/>';
    }
    return '';
  }
  function accessorio(id, F) {
    var w = F.w, y = F.occhi, r = F.r, ex = w * .36, sy = y + r + 13;
    switch (id) {
      case 'occhiali': return '<g fill="none" stroke="' + SCURO + '" stroke-width="2"><circle cx="' + n1(60 - ex) + '" cy="' + y + '" r="' + n1(r + 2.4) + '"/><circle cx="' + n1(60 + ex) + '" cy="' + y + '" r="' + n1(r + 2.4) + '"/><path d="M' + n1(60 - ex + r + 2.4) + ' ' + y + 'h' + n1(2 * ex - 2 * r - 4.8) + '"/></g>';
      case 'sole': return '<rect x="' + n1(60 - ex - r - 2) + '" y="' + n1(y - r + 1) + '" width="' + n1(2 * r + 4) + '" height="' + n1(r * 1.5) + '" rx="4" fill="' + SCURO + '"/><rect x="' + n1(60 + ex - r - 2) + '" y="' + n1(y - r + 1) + '" width="' + n1(2 * r + 4) + '" height="' + n1(r * 1.5) + '" rx="4" fill="' + SCURO + '"/>' +
        '<path d="M' + n1(60 - ex + r + 2) + ' ' + n1(y - r + 4) + 'h' + n1(2 * ex - 2 * r - 4) + '" stroke="' + SCURO + '" stroke-width="2"/><path d="M' + n1(60 - ex - r + 1) + ' ' + n1(y - r + 4) + 'l3 0" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/>';
      case 'sciarpa': return '<path d="M' + n1(60 - w * .9) + ' ' + sy + 'Q60 ' + (sy + 9) + ' ' + n1(60 + w * .9) + ' ' + sy + '" fill="none" stroke="#3f8f86" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M' + n1(60 + w * .45) + ' ' + (sy + 3) + 'l3 14h7l-2-15z" fill="#3f8f86"/><path d="M' + n1(60 + w * .45 + 3) + ' ' + (sy + 11) + 'h7" stroke="#f6eedd" stroke-width="1.6"/>';
      case 'papillon': return '<path d="M60 ' + (sy + 1) + 'l-10-6v12zM60 ' + (sy + 1) + 'l10-6v12z" fill="#4b5394"/><circle cx="60" cy="' + (sy + 1) + '" r="2.8" fill="#3e4582"/>';
      case 'baffi': return '<path d="M60 ' + n1(y + r + 3) + 'c-3-3-9-3-12 1c-2 2-5 2-6 0c1 5 9 6 13 2c2-2 4-2 5-3zM60 ' + n1(y + r + 3) + 'c3-3 9-3 12 1c2 2 5 2 6 0c-1 5-9 6-13 2c-2-2-4-2-5-3z" fill="#5e3a1f"/>';
      case 'medaglia': return '<path d="M' + n1(60 - w * .55) + ' ' + (sy - 4) + 'Q60 ' + (sy + 12) + ' ' + n1(60 + w * .55) + ' ' + (sy - 4) + '" fill="none" stroke="#7d8fd0" stroke-width="2.4"/><circle cx="60" cy="' + (sy + 6) + '" r="6" fill="#e6c25c"/>' + stella(60, sy + 6, 3.6, '#fff3c4');
      case 'mantello': return '<circle cx="' + n1(60 - w * .5) + '" cy="' + (sy - 1) + '" r="2.6" fill="#e6c25c"/><circle cx="' + n1(60 + w * .5) + '" cy="' + (sy - 1) + '" r="2.6" fill="#e6c25c"/>';
    }
    return '';
  }
  function mantelloDietro(F) {
    var w = F.w, t = F.top + (F.base - F.top) * .38, b = F.base;
    return '<path d="M' + n1(60 - w * .7) + ' ' + n1(t) + 'Q60 ' + n1(t - 6) + ' ' + n1(60 + w * .7) + ' ' + n1(t) + 'L' + n1(60 + w * 1.12) + ' ' + (b - 1) + 'Q60 ' + (b + 7) + ' ' + n1(60 - w * 1.12) + ' ' + (b - 1) + 'Z" fill="#7a4b8f"/>';
  }
  function oggetto(id, x, y) {
    switch (id) {
      case 'carta': return '<g transform="rotate(14 ' + x + ' ' + y + ')"><rect x="' + (x - 7) + '" y="' + (y - 10) + '" width="14" height="20" rx="2.5" fill="#f6eedd" stroke="#c9b58c"/><circle cx="' + x + '" cy="' + y + '" r="3.6" fill="#f5aa3e"/></g>';
      case 'dado': return '<g transform="rotate(-10 ' + x + ' ' + y + ')"><rect x="' + (x - 8) + '" y="' + (y - 8) + '" width="16" height="16" rx="3.5" fill="#fff" stroke="#d6d2e4"/><circle cx="' + (x - 3.5) + '" cy="' + (y - 3.5) + '" r="1.7" fill="' + SCURO + '"/><circle cx="' + x + '" cy="' + y + '" r="1.7" fill="' + SCURO + '"/><circle cx="' + (x + 3.5) + '" cy="' + (y + 3.5) + '" r="1.7" fill="' + SCURO + '"/></g>';
      case 'bandierina': return '<path d="M' + x + ' ' + (y + 8) + 'V' + (y - 20) + '" stroke="#8a5a33" stroke-width="2.4" stroke-linecap="round"/><path d="M' + x + ' ' + (y - 20) + 'l14 4.5-14 4.5z" fill="#f5aa3e"/>';
      case 'tazza': return '<rect x="' + (x - 7) + '" y="' + (y - 6) + '" width="13" height="13" rx="3" fill="#f6eedd"/><path d="M' + (x + 6) + ' ' + (y - 3) + 'q5 0 5 3.5t-5 3.5" fill="none" stroke="#f6eedd" stroke-width="2"/><rect x="' + (x - 6) + '" y="' + (y - 5) + '" width="11" height="3" fill="#8a5a33"/>' +
        '<path d="M' + (x - 3) + ' ' + (y - 9) + 'q-2-3 0-6M' + (x + 2) + ' ' + (y - 9) + 'q-2-3 0-6" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"/>';
      case 'trombetta': return '<path d="M' + (x - 4) + ' ' + (y + 2) + 'l18-9v14z" fill="#7cc8a4"/><rect x="' + (x - 9) + '" y="' + y + '" width="7" height="4" rx="2" fill="#f5aa3e"/><path d="M' + (x + 14) + ' ' + (y - 7) + 'l5-3M' + (x + 15) + ' ' + y + 'h6M' + (x + 14) + ' ' + (y + 7) + 'l5 3" stroke="#f6eedd" stroke-width="1.6" stroke-linecap="round"/>';
      case 'lanterna': return '<circle cx="' + x + '" cy="' + (y + 2) + '" r="12" fill="#ffd98a" fill-opacity=".25"/><rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="12" height="15" rx="3" fill="#ffd98a" stroke="#8a5a33" stroke-width="2"/><path d="M' + (x - 4) + ' ' + (y - 6) + 'q4-7 8 0" fill="none" stroke="#8a5a33" stroke-width="2"/>';
      case 'coppa': return '<path d="M' + (x - 8) + ' ' + (y - 10) + 'h16v4q0 8-8 9q-8-1-8-9z" fill="#e6c25c"/><rect x="' + (x - 1.6) + '" y="' + (y + 3) + '" width="3.2" height="5" fill="#bf972f"/><rect x="' + (x - 6) + '" y="' + (y + 8) + '" width="12" height="3.5" rx="1.5" fill="#bf972f"/>' +
        '<path d="M' + (x - 8) + ' ' + (y - 8) + 'q-5 1-3 6M' + (x + 8) + ' ' + (y - 8) + 'q5 1 3 6" fill="none" stroke="#e6c25c" stroke-width="2"/>';
      case 'bacchetta': return '<path d="M' + (x - 2) + ' ' + (y + 9) + 'L' + (x + 8) + ' ' + (y - 13) + '" stroke="' + SCURO + '" stroke-width="3" stroke-linecap="round"/>' + stella(x + 9, y - 16, 6.5, '#f6d27a') + scintilla(x + 18, y - 22, 3, .3);
    }
    return '';
  }
  // il disegno intero; opz.testa ritaglia testa e spalle (per i pulsanti piccoli)
  function svg(d, opz) {
    d = pulisci(d); opz = opz || {};
    stile();
    var k = forma(d.l), F = FORME[k], C = (trova(COLORI, d.c) || COLORI[0]).t, w = F.w;
    var prossima = FORME[k + 1] ? FORME[k + 1].da : FORME[k].da + 20;
    var cresci = 1 + .08 * Math.min(1, (d.l - F.da) / Math.max(1, prossima - F.da));   // dentro una forma cresce un po' a ogni livello
    var braccia = k >= 1, mid = (F.top + F.base) / 2 + 4, hx = n1(60 + w * 1.05 + 3), hy = n1(mid + 17);
    var vb = opz.testa ? (60 - w - 11) + ' ' + (F.top - 22) + ' ' + (2 * w + 22) + ' ' + (2 * w + 22) : '0 0 120 140';
    var o = '<svg class="av' + (opz.anim ? ' r-' + opz.anim : '') + (braccia ? '' : ' senza-braccia') + '" viewBox="' + vb + '" aria-hidden="true" focusable="false">';
    o += '<ellipse cx="60" cy="133" rx="' + n1(w * .92) + '" ry="4.5" fill="#000" fill-opacity=".22"/>';
    o += '<g class="av-tutto"><g transform="translate(60 128) scale(' + n1(cresci * 100) / 100 + ') translate(-60 -128)">';
    if (k === 4) o += scintilla(18, 52, 5, 0) + scintilla(102, 40, 4, .7) + scintilla(98, 98, 3.5, 1.3) + scintilla(20, 104, 3, 1.9);
    if (d.a === 'mantello') o += mantelloDietro(F);
    if (k >= 3) o += ala(F) + '<g transform="translate(120 0) scale(-1 1)">' + ala(F) + '</g>';
    if (k >= 2) o += '<path d="M' + n1(60 + w * .8) + ' ' + (F.base - 12) + 'q17 2 16-15q-1-9-9-6" fill="none" stroke="' + C[0] + '" stroke-width="6.5" stroke-linecap="round"/>' +
      orecchio(n1(60 - w * .55), F.top + 9, -1, C) + orecchio(n1(60 + w * .55), F.top + 9, 1, C);
    if (k === 4) o += '<path d="M60 ' + (F.top - 1) + 'l-7-13 7 5 7-5z" fill="#ffd98a"/>';
    // piedi, corpo (con l'ombra a destra), pancia
    o += '<ellipse cx="' + n1(60 - w * .42) + '" cy="' + (F.base - 1) + '" rx="' + n1(w * .3) + '" ry="4.6" fill="' + C[1] + '"/><ellipse cx="' + n1(60 + w * .42) + '" cy="' + (F.base - 1) + '" rx="' + n1(w * .3) + '" ry="4.6" fill="' + C[1] + '"/>';
    o += '<path d="' + uovo(62.5, F.top + 1.5, F.base - 2, w) + '" fill="' + C[1] + '"/><path d="' + uovo(60, F.top, F.base - 3, w) + '" fill="' + C[0] + '"/>';
    var h = F.base - F.top;
    o += '<ellipse cx="60" cy="' + n1(F.base - h * .3) + '" rx="' + n1(w * .62) + '" ry="' + n1(h * .26) + '" fill="' + C[2] + '"/>';
    if (k >= 3) o += stella(60, F.base - h * .3, 5.5, '#fff', .75);
    if (k < 2 || !d.h) o += foglie(F, k);
    if (braccia) o += '<ellipse cx="' + n1(60 - w * 1.02) + '" cy="' + n1(mid + 7) + '" rx="5.5" ry="11" transform="rotate(28 ' + n1(60 - w * 1.02) + ' ' + n1(mid + 7) + ')" fill="' + C[0] + '"/>';
    o += viso(F, opz.viso || '');
    o += accessorio(d.a, F) + cappello(d.h, F);
    // braccio destro con l'oggetto (si muove nel saluto); senza braccia l'oggetto sta accanto
    if (braccia) {
      o += '<g class="av-braccio" style="transform-origin:' + n1(60 + w * .9) + 'px ' + n1(mid - 2) + 'px"><ellipse cx="' + n1(60 + w * 1.02) + '" cy="' + n1(mid + 7) + '" rx="5.5" ry="11" transform="rotate(-28 ' + n1(60 + w * 1.02) + ' ' + n1(mid + 7) + ')" fill="' + C[0] + '"/>' +
        oggetto(d.g, hx, hy) + '</g>';
    } else o += oggetto(d.g, n1(60 + w + 9), F.base - 12);
    o += '</g></g></svg>';
    return o;
  }

  /* ---------- stile (una volta sola) ---------- */
  var CSS =
    'svg.av{display:block;width:100%;height:100%;overflow:visible}' +
    'svg.av .av-tutto{transform-box:view-box;transform-origin:60px 130px;animation:av-respira 2.8s ease-in-out infinite}' +
    'svg.av .av-occhi{transform-box:fill-box;transform-origin:center;animation:av-ammicca 5s infinite}' +
    'svg.av .av-braccio{transform-box:view-box}' +
    'svg.av .av-luccica{transform-box:fill-box;transform-origin:center;animation:av-luccica 2.4s ease-in-out infinite}' +
    '@keyframes av-respira{50%{transform:translateY(-1.6px) scale(1.012,.99)}}' +
    '@keyframes av-ammicca{0%,93%,100%{transform:none}96%{transform:scaleY(.1)}}' +
    '@keyframes av-luccica{0%,100%{transform:scale(.4);opacity:.3}50%{transform:scale(1);opacity:1}}' +
    'svg.av.r-saluta .av-braccio{animation:av-saluta .45s ease-in-out 6 alternate}' +
    'svg.av.r-saluta.senza-braccia .av-tutto{animation:av-dondola .35s ease-in-out 6 alternate}' +
    'svg.av.r-salta .av-tutto{animation:av-salta .55s ease-out 3}' +
    'svg.av.r-ride .av-tutto{animation:av-ride .16s ease-in-out 14 alternate}' +
    'svg.av.r-scuoti .av-tutto{animation:av-scuoti .1s linear 12 alternate}' +
    'svg.av.r-trema .av-tutto{animation:av-trema .07s linear 24 alternate}' +
    'svg.av.r-giu .av-tutto{animation:av-giu 1.8s ease-in-out forwards}' +
    'svg.av.r-pensa .av-tutto{animation:av-pensa 1.1s ease-in-out 2 alternate}' +
    'svg.av.r-giro .av-tutto{animation:av-giro .9s ease-in-out 2}' +
    'svg.av.r-dorme .av-tutto{animation:av-respira 3.6s ease-in-out infinite}' +
    'svg.av.r-balla .av-tutto{animation:av-balla .38s ease-in-out 8 alternate}' +
    'svg.av.r-evolve .av-tutto{animation:av-evolve 1.4s ease-out}' +
    '@keyframes av-saluta{from{transform:rotate(0)}to{transform:rotate(-40deg)}}' +
    '@keyframes av-dondola{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}' +
    '@keyframes av-salta{0%,100%{transform:none}40%{transform:translateY(-16px) scale(.96,1.04)}75%{transform:scale(1.07,.93)}}' +
    '@keyframes av-ride{from{transform:scale(1.03,.97)}to{transform:scale(.98,1.03) translateY(-2px)}}' +
    '@keyframes av-scuoti{from{transform:translateX(-4px)}to{transform:translateX(4px)}}' +
    '@keyframes av-trema{from{transform:translate(-2px,1px) scale(1.04)}to{transform:translate(2px,-1px) scale(1.04)}}' +
    '@keyframes av-giu{40%,100%{transform:translateY(5px) scale(1.07,.9)}}' +
    '@keyframes av-pensa{to{transform:rotate(-9deg)}}' +
    '@keyframes av-giro{0%,100%{transform:none}25%{transform:translateY(-14px) scaleX(.15)}50%{transform:translateY(-18px) scaleX(-1)}75%{transform:translateY(-8px) scaleX(-.15)}}' +
    '@keyframes av-balla{from{transform:rotate(-10deg)}to{transform:rotate(10deg) translateY(-6px)}}' +
    '@keyframes av-evolve{0%{transform:scale(.2);filter:brightness(3)}60%{transform:scale(1.15);filter:brightness(1.6)}100%{transform:none;filter:none}}' +
    // al tavolo: pulsantino nella barra in alto (accanto all'audio), tavolozza delle reazioni, palco dove compaiono
    '#av-btn{flex:none;width:38px;height:38px;margin:0 6px 0 2px;border-radius:50%;padding:0;border:2px solid #f5aa3e;background:#283161;cursor:pointer;display:inline-grid;place-items:center;overflow:hidden;vertical-align:middle}' +
    '#av-btn svg.av{width:34px;height:34px;margin-top:4px}#av-btn.fluttua{position:fixed;left:max(12px,env(safe-area-inset-left));top:calc(env(safe-area-inset-top) + 70px);z-index:14;width:46px;height:46px;box-shadow:0 6px 18px rgba(0,0,0,.45)}' +
    '#av-btn[hidden],#av-tav[hidden]{display:none}' +
    '#av-tav{position:fixed;top:64px;right:12px;z-index:16;width:min(330px,calc(100vw - 24px));' +
    'background:#1b2246;border:1px solid #3b4784;border-radius:18px;padding:10px;box-shadow:0 12px 32px rgba(0,0,0,.55);color:#f6eedd;font:14px/1.3 "Atkinson Hyperlegible",system-ui,sans-serif}' +
    '#av-tav .avt-t{display:flex;justify-content:space-between;align-items:center;margin:0 2px 8px;font-weight:700}' +
    '#av-tav .avt-t button{min-height:36px;border:0;background:none;color:#b3b5d4;font:inherit;cursor:pointer}' +
    '#av-tav .avt-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}' +
    '#av-tav .avt-g button{display:grid;justify-items:center;gap:2px;padding:6px 2px 7px;border-radius:12px;border:1px solid #3b4784;background:#283161;color:#f6eedd;font:700 11.5px/1.15 "Atkinson Hyperlegible",system-ui,sans-serif;cursor:pointer}' +
    '#av-tav .avt-g button:disabled{opacity:.45;cursor:default}#av-tav .avt-g svg.av{width:42px;height:42px}#av-tav .avt-n{font-size:12px;color:#b3b5d4;margin:8px 2px 0}' +
    '#av-palco{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top) + 66px);z-index:2147483640;display:flex;justify-content:center;gap:14px;pointer-events:none}' +
    '.av-scena{display:grid;justify-items:center;gap:2px;animation:av-entra .3s ease-out both}.av-scena.via{animation:av-esce .35s ease-in forwards}' +
    '.av-scena .av-fig{width:84px;height:98px}.av-scena .av-bolla{max-width:180px;padding:7px 12px;border-radius:14px;background:#f6eedd;color:#1b2246;font:700 15px/1.2 "Atkinson Hyperlegible",system-ui,sans-serif;text-align:center;box-shadow:0 6px 16px rgba(0,0,0,.4)}' +
    '.av-scena .av-chi{font:700 12px/1 "Atkinson Hyperlegible",system-ui,sans-serif;color:#f6eedd;background:rgba(19,24,51,.85);padding:4px 8px;border-radius:999px}' +
    '@keyframes av-entra{from{opacity:0;transform:translateY(-14px) scale(.85)}}@keyframes av-esce{to{opacity:0;transform:translateY(-10px) scale(.9)}}' +
    // personalizzatore
    '.avx{display:grid;gap:12px}.avx-palco{display:grid;grid-template-columns:132px 1fr;gap:14px;align-items:center;background:#1b2246;border:1px solid #3b4784;border-radius:18px;padding:12px}' +
    '.avx-fig{width:132px;height:154px;border-radius:16px;background:radial-gradient(circle at 50% 60%,#2d3670,#1b2246 70%)}' +
    '.avx-nome{font:24px/1.1 "Rozha One",Georgia,serif}.avx-sub{font-size:14px;color:#b3b5d4;margin-top:4px}' +
    '.avx-bar{height:7px;border-radius:7px;background:#2b3466;overflow:hidden;margin-top:8px}.avx-bar i{display:block;height:100%;background:#f5aa3e}' +
    '.avx-tab{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}.avx-tab button{flex:none;min-height:38px;padding:0 13px;border-radius:999px;border:1px solid #3b4784;background:transparent;color:#d6d7ea;font:700 14px/1 "Atkinson Hyperlegible",system-ui,sans-serif;cursor:pointer}' +
    '.avx-tab button[aria-pressed="true"]{background:#f5aa3e;border-color:#f5aa3e;color:#2a1903}' +
    '.avx-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}' +
    '.avx-g button{position:relative;display:grid;justify-items:center;gap:3px;padding:8px 4px 9px;border-radius:14px;border:1.5px solid #3b4784;background:#283161;color:#f6eedd;font:700 12.5px/1.2 "Atkinson Hyperlegible",system-ui,sans-serif;text-align:center;cursor:pointer}' +
    '.avx-g button[aria-pressed="true"]{border-color:#f5aa3e;box-shadow:0 0 0 2px rgba(245,170,62,.35)}' +
    '.avx-g button.chiuso{opacity:.55}.avx-g svg.av{width:66px;height:66px}.avx-g small{display:block;font-weight:400;font-size:11.5px;color:#b3b5d4}' +
    '.avx-g .lucchetto{position:absolute;top:6px;right:7px;font-size:13px}' +
    '@media (min-width:600px){.avx-g{grid-template-columns:repeat(4,minmax(0,1fr))}}' +
    '@media (prefers-reduced-motion:reduce){svg.av *,.av-scena{animation:none!important}}';
  function stile() {
    if (!doc || doc.getElementById('av-stile')) return;
    var st = doc.createElement('style'); st.id = 'av-stile'; st.textContent = CSS; doc.head.appendChild(st);
  }

  /* ---------- sblocchi ---------- */
  function riepilogo() { return root.Profilo ? root.Profilo.riepilogo() : { livello: 1, medaglie: [], giorniTutte: 0 }; }
  function aperto(s, r, med) { return s.liv ? r.livello >= s.liv : s.med ? !!med[s.med] : s.tris ? (r.giorniTutte || 0) >= s.tris : true; }
  function sbloccati(r) {
    r = r || riepilogo();
    var med = {}, o = {};
    (r.medaglie || []).forEach(function (m) { if (m.presa) med[m.id] = 1; });
    TIPI.forEach(function (T) { o[T.id] = {}; T.lista.forEach(function (x) { if (aperto(x.s, r, med)) o[T.id][x.id] = 1; }); });
    return o;
  }
  function condizione(s) {
    if (s.liv) return 'Livello ' + s.liv;
    if (s.tris) return s.tris + ' giorni con tutte le sfide';
    if (s.med) {
      var m = root.Profilo && root.Profilo.MEDAGLIE ? root.Profilo.MEDAGLIE.filter(function (x) { return x.id === s.med; })[0] : null;
      return m ? 'Medaglia «' + m.nome + '»' : 'Una medaglia';
    }
    return '';
  }
  function scelta() { var a = root.Profilo && root.Profilo.avatar ? root.Profilo.avatar() : null; return a || {}; }
  function mio(r) {
    r = r || riepilogo();
    var s = scelta(), ok = sbloccati(r);
    return {
      l: r.livello,
      c: ok.colori[s.c] ? s.c : 'zafferano',
      h: s.h && ok.cappelli[s.h] ? s.h : '',
      a: s.a && ok.accessori[s.a] ? s.a : '',
      g: s.g && ok.oggetti[s.g] ? s.g : ''
    };
  }
  function scegli(k, id) {
    if (!root.Profilo || !root.Profilo.scegliAvatar) return;
    var s = scelta(), d = { c: s.c || 'zafferano', h: s.h || '', a: s.a || '', g: s.g || '' };
    d[k] = id;
    root.Profilo.scegliAvatar(d);
  }

  /* ---------- novità da festeggiare (forma nuova, cose sbloccate) ---------- */
  var VISTI = 'sala-avatar-visti';
  function leggiVisti() { try { return JSON.parse(root.localStorage.getItem(VISTI) || 'null'); } catch (e) { return null; } }
  function elencoAperti(r) { var ok = sbloccati(r), a = []; TIPI.forEach(function (T) { Object.keys(ok[T.id]).forEach(function (id) { if (id) a.push(T.id + ':' + id); }); }); return a; }
  function novita() {
    var r = riepilogo(), v = leggiVisti(), adesso = elencoAperti(r), f = forma(r.livello);
    if (!v) return { primo: true, forma: f, nuove: [] };
    var nuove = adesso.filter(function (x) { return (v.aperti || []).indexOf(x) < 0; }).map(function (x) {
      var p = x.split(':'), T = TIPI.filter(function (t) { return t.id === p[0]; })[0], it = T && trova(T.lista, p[1]);
      return it ? { tipo: T.id, id: it.id, nome: it.nome } : null;
    }).filter(Boolean);
    return { primo: false, evoluzione: f > (v.forma || 0) ? f : null, forma: f, nuove: nuove };
  }
  function visto() {
    var r = riepilogo();
    try { root.localStorage.setItem(VISTI, JSON.stringify({ forma: forma(r.livello), aperti: elencoAperti(r) })); } catch (e) { /* ok */ }
  }

  /* ---------- personalizzatore ---------- */
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var ed = { tab: 'colori', anim: '', viso: '' };
  function editor(el) {
    if (!el) return;
    stile();
    var r = riepilogo(), d = mio(r), k = forma(d.l), F = FORME[k], N = FORME[k + 1], ok = sbloccati(r);
    var T = TIPI.filter(function (t) { return t.id === ed.tab; })[0] || TIPI[0];
    var pct = N ? Math.max(0, Math.min(100, Math.round((r.xp - root.Profilo.soglia(F.da)) / (root.Profilo.soglia(N.da) - root.Profilo.soglia(F.da)) * 100))) : 100;
    var voce = function (x) {
      var aperta = !!ok[T.id][x.id], su = T.k !== 'r' && (d[T.k] || '') === x.id, prova = {};
      Object.keys(d).forEach(function (kk) { prova[kk] = d[kk]; });
      if (T.k !== 'r') prova[T.k] = x.id;
      var fig = svg(prova, T.k === 'r' ? { viso: x.viso, testa: true } : { testa: T.k !== 'g' });
      return '<button type="button" data-avx="' + T.k + '" data-id="' + x.id + '"' + (T.k !== 'r' ? ' aria-pressed="' + su + '"' : '') + (aperta ? '' : ' class="chiuso"') +
        ' aria-label="' + esc(x.nome) + (aperta ? '' : ', bloccato: ' + esc(condizione(x.s))) + '">' + (aperta ? '' : '<span class="lucchetto" aria-hidden="true">🔒</span>') +
        fig + esc(x.nome) + (aperta ? '' : '<small>' + esc(condizione(x.s)) + '</small>') + '</button>';
    };
    el.innerHTML = '<div class="avx"><div class="avx-palco"><div class="avx-fig" id="avx-fig">' + svg(d, { viso: ed.viso, anim: ed.anim }) + '</div>' +
      '<div><div class="avx-nome">' + esc(F.nome) + '</div><div class="avx-sub">Livello ' + d.l + (N ? ' · al livello ' + N.da + ' diventa ' + N.nome : ' · forma finale') + '</div>' +
      '<div class="avx-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<div class="avx-sub">' + Object.keys(ok).reduce(function (n, t) { return n + Object.keys(ok[t]).filter(Boolean).length; }, 0) + ' cose sbloccate su ' +
      TIPI.reduce(function (n, t) { return n + t.lista.filter(function (x) { return x.id; }).length; }, 0) + '</div></div></div>' +
      '<div class="avx-tab" role="group" aria-label="Cosa cambiare">' + TIPI.map(function (t) { return '<button type="button" data-tab="' + t.id + '" aria-pressed="' + (t.id === T.id) + '">' + t.nome + '</button>'; }).join('') + '</div>' +
      '<div class="avx-g">' + T.lista.map(voce).join('') + '</div>' +
      (T.k === 'r' ? '<p class="avx-sub">Le reazioni si fanno al tavolo, col pulsantino del tuo avatar in basso: le vedono anche gli altri giocatori. Tocca qui per provarle.</p>' : '') + '</div>';
    if (!el.getAttribute('data-avx-on')) {
      el.setAttribute('data-avx-on', '1');
      el.addEventListener('click', function (e) {
        var t = e.target.closest('[data-tab]'), b = e.target.closest('[data-avx]');
        if (t) { ed.tab = t.getAttribute('data-tab'); ed.anim = ''; ed.viso = ''; editor(el); return; }
        if (!b || b.classList.contains('chiuso')) return;
        var kk = b.getAttribute('data-avx'), id = b.getAttribute('data-id');
        if (kk === 'r') { var re = trova(REAZIONI, id); ed.anim = re.anim; ed.viso = re.viso; }
        else { scegli(kk, id); ed.anim = 'salta'; ed.viso = 'felice'; }
        editor(el);
        clearTimeout(ed.timer);
        ed.timer = setTimeout(function () { ed.anim = ''; ed.viso = ''; var f = el.querySelector('#avx-fig'); if (f) f.innerHTML = svg(mio()); }, 2600);
        var di = el.querySelector('[data-avx="' + kk + '"][data-id="' + id + '"]'); if (di) di.focus();
      });
    }
  }

  /* ---------- al tavolo: pulsante, reazioni, rete ---------- */
  var BROKERS = ['wss://broker.hivemq.com:8884/mqtt', 'wss://broker.emqx.io:8084/mqtt'];
  var tav = { gioco: '', id: '', topic: '', posto: -1, nome: '', bot: false, locale: false, s: null, clients: [], visti: {}, miei: {}, ultima: 0, fine: {} };
  var BASE = (function () {
    try { var sc = doc && (doc.currentScript || [].slice.call(doc.scripts).filter(function (x) { return /lib\/avatar\.js/.test(x.src); })[0]); return sc ? sc.src.replace(/avatar\.js.*$/, '') : ''; } catch (e) { return ''; }
  })();
  function rotta() { var h = (root.location && root.location.hash || '').slice(1); return /^partita-[a-z0-9]{6,20}$/.test(h) ? 'online' : h === 'computer' ? 'bot' : h === 'locale' ? 'locale' : ''; }
  function cartella() { var p = (root.location.pathname || '').split('/').filter(Boolean); if (/\.html$/.test(p[p.length - 1] || '')) p.pop(); return p[p.length - 1] || ''; }
  function nonce() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  function suono() { try { if (root.Suoni && root.Suoni.effetto) root.Suoni.effetto('click'); } catch (e) { /* ok */ } }

  // il palco: chi reagisce compare in alto per un paio di secondi
  function mostra(d, re, chi) {
    if (!doc || !re) return;
    stile();
    var palco = doc.getElementById('av-palco');
    if (!palco) { palco = doc.createElement('div'); palco.id = 'av-palco'; palco.setAttribute('aria-live', 'polite'); doc.body.appendChild(palco); }
    while (palco.children.length >= 3) palco.removeChild(palco.firstChild);
    var sc = doc.createElement('div');
    sc.className = 'av-scena';
    sc.innerHTML = '<div class="av-bolla">' + esc(re.testo) + '</div><div class="av-fig">' + svg(d, { anim: re.anim, viso: re.viso }) + '</div><div class="av-chi">' + esc(chi) + '</div>';
    palco.appendChild(sc);
    suono();
    setTimeout(function () { sc.classList.add('via'); setTimeout(function () { if (sc.parentNode) sc.parentNode.removeChild(sc); }, 400); }, 2800);
  }
  // l'aspetto di un bot: sempre lo stesso per lo stesso nome
  function avatarBot(nome) {
    var h = 0; for (var i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0;
    return { l: 3 + h % 44, c: COLORI[h % COLORI.length].id, h: CAPPELLI[(h >>> 3) % CAPPELLI.length].id, a: ACCESSORI[(h >>> 6) % ACCESSORI.length].id, g: OGGETTI[(h >>> 9) % OGGETTI.length].id };
  }
  function botRisponde(ritardo, quali) {
    var s = tav.s;
    if (!s || !s.seats) return;
    var bot = s.seats.map(function (x, i) { return i; }).filter(function (i) { return i !== tav.posto; });
    if (!bot.length) return;
    var i = bot[Math.floor(Math.random() * bot.length)], nome = (s.seats[i] && s.seats[i].name) || 'Computer';
    var re = trova(REAZIONI, quali[Math.floor(Math.random() * quali.length)]);
    setTimeout(function () { if (rotta() === 'bot') mostra(avatarBot(nome), re, nome); }, ritardo);
  }
  function reagisci(id) {
    var re = trova(REAZIONI, id), adesso = Date.now();
    if (!re || adesso - tav.ultima < 2200 || !sbloccati()[ 'reazioni'][id]) return;
    tav.ultima = adesso;
    var d = mio();
    mostra(d, re, 'Tu');
    chiudiTavolozza();
    if (tav.bot) { if (Math.random() < .5) botRisponde(1200 + Math.random() * 1300, ['ciao', 'ahah', 'pensa', 'grr', 'ops', 'bravo']); return; }
    if (!tav.topic) return;
    var k = nonce();
    tav.miei[k] = 1;
    var msg = JSON.stringify({ v: 1, k: k, p: tav.posto, n: String(tav.nome || '').slice(0, 24), d: codice(d), r: id, t: adesso });
    tav.clients.forEach(function (c) { try { if (c.connected) c.publish(tav.topic, msg, { qos: 0, retain: false }); } catch (e) { /* ok */ } });
  }
  function ricevi(topic, payload) {
    if (topic !== tav.topic || !payload) return;
    var m;
    try { m = JSON.parse(payload.toString()); } catch (e) { return; }
    if (!m || typeof m.k !== 'string' || tav.miei[m.k] || tav.visti[m.k]) return;
    tav.visti[m.k] = 1;
    var re = trova(REAZIONI, m.r);
    if (!re || (typeof m.t === 'number' && Math.abs(Date.now() - m.t) > 120000)) return;
    var nome = typeof m.n === 'string' && m.n.trim() ? m.n.trim().slice(0, 24) : 'Giocatore';
    if (tav.s && tav.s.seats && m.p >= 0 && tav.s.seats[m.p] && tav.s.seats[m.p].name) nome = tav.s.seats[m.p].name;
    mostra(pulisci(m.d), re, nome);
  }
  function collega() {
    var topic = rotta() === 'online' && tav.id ? (root.SALA ? root.SALA.argomento('tavolata/v1/' + tav.gioco + '/' + tav.id + '/reazioni') : 'tavolata/v1/' + tav.gioco + '/' + tav.id + '/reazioni') : '';
    if (topic === tav.topic) return;
    var vecchio = tav.topic;
    tav.topic = topic;
    tav.clients.forEach(function (c) { try { if (vecchio) c.unsubscribe(vecchio); if (topic && c.connected) c.subscribe(topic, { qos: 0 }); } catch (e) { /* ok */ } });
    if (!topic || tav.clients.length) return;
    var avvia = function () {
      var lib = root.mqtt;
      if (!lib || typeof lib.connect !== 'function' || tav.clients.length) return;
      var q = null;
      try { q = new URLSearchParams(root.location.search).get('broker'); } catch (e) { q = null; }
      (q ? q.split(',').filter(Boolean) : BROKERS).forEach(function (url) {
        var c;
        try { c = lib.connect(url, { clientId: 'av_' + Math.random().toString(36).slice(2, 12), clean: true, keepalive: 30, reconnectPeriod: 6000, connectTimeout: 10000, protocolVersion: 4 }); } catch (e) { return; }
        c.on('connect', function () { if (tav.topic) c.subscribe(tav.topic, { qos: 0 }); });
        c.on('message', ricevi);
        c.on('error', function () { /* riprova da solo */ });
        tav.clients.push(c);
      });
    };
    if (root.mqtt) avvia();
    else if (doc && BASE) { var sc = doc.createElement('script'); sc.src = BASE + 'mqtt.min.js'; sc.onload = avvia; doc.head.appendChild(sc); }
  }
  function tavolozza() {
    var el = doc.getElementById('av-tav'), ok = sbloccati(), d = mio();
    if (!el) { el = doc.createElement('div'); el.id = 'av-tav'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Reazioni'); doc.body.appendChild(el); }
    el.hidden = false;
    var aperte = REAZIONI.filter(function (x) { return ok.reazioni[x.id]; }), chiuse = REAZIONI.length - aperte.length;
    el.innerHTML = '<div class="avt-t"><span>Reagisci</span><button type="button" data-avt="chiudi" aria-label="Chiudi">Chiudi</button></div><div class="avt-g">' +
      aperte.map(function (x) { return '<button type="button" data-avt="' + x.id + '">' + svg(d, { viso: x.viso, testa: true }) + esc(x.nome) + '</button>'; }).join('') + '</div>' +
      '<p class="avt-n">' + (tav.bot ? 'Contro il computer: a volte il bot ti risponde.' : 'Le vedono anche gli altri giocatori.') + (chiuse ? ' Altre ' + chiuse + ' si sbloccano salendo di livello.' : '') + '</p>';
    var p = doc.getElementById('av-btn'), r = p && !p.hidden ? p.getBoundingClientRect() : null;
    if (r && r.width) {   // sotto il pulsantino, dentro lo schermo
      var lw = el.offsetWidth || 330;
      el.style.top = Math.round(r.bottom + 8) + 'px'; el.style.right = 'auto';
      el.style.left = Math.round(Math.max(12, Math.min(root.innerWidth - lw - 12, r.left + r.width / 2 - lw / 2))) + 'px';
    }
    var b = el.querySelector('[data-avt]:not([data-avt="chiudi"])');
    if (b) b.focus();
  }
  function chiudiTavolozza() { var el = doc && doc.getElementById('av-tav'); if (el) el.hidden = true; }
  var ascolto = false;
  function ascolta() {
    if (ascolto) return;
    ascolto = true;
    doc.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#av-btn')) { var t = doc.getElementById('av-tav'); if (t && !t.hidden) chiudiTavolozza(); else tavolozza(); return; }
      var x = e.target.closest && e.target.closest('[data-avt]');
      if (x) { if (x.getAttribute('data-avt') === 'chiudi') chiudiTavolozza(); else reagisci(x.getAttribute('data-avt')); return; }
      var t2 = doc.getElementById('av-tav');
      if (t2 && !t2.hidden && !e.target.closest('#av-tav')) chiudiTavolozza();
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') chiudiTavolozza(); });
    root.addEventListener('hashchange', function () {
      if (!rotta() || rotta() === 'locale') { var b = doc.getElementById('av-btn'); if (b) b.hidden = true; chiudiTavolozza(); }
      collega();
    });
  }
  // il pulsantino va nella barra in alto del tavolo, prima dell'audio; il gioco ridisegna la barra, quindi lo si rimette dopo ogni disegno
  function pulsante() {
    stile(); ascolta();
    var cod = codice(mio()), bar = doc.querySelector('.topbar'), b = doc.getElementById('av-btn');
    if (b && bar && !bar.contains(b)) { b.parentNode.removeChild(b); b = null; }
    if (!b) {
      b = doc.createElement('button');
      b.type = 'button'; b.id = 'av-btn'; b.setAttribute('aria-label', 'Reazioni del tuo avatar');
      var snd = bar && bar.querySelector('[data-snd="cycle"]');
      if (snd) snd.parentNode.insertBefore(b, snd);
      else if (bar) bar.appendChild(b);
      else { b.className = 'fluttua'; doc.body.appendChild(b); }
    }
    if (b.getAttribute('data-d') !== cod) { b.innerHTML = svg(cod, { testa: true }); b.setAttribute('data-d', cod); }
    b.hidden = false;
  }
  // chiamato da Profilo.osserva a ogni disegno del tavolo
  function tavolo(gioco, s, P, opz) {
    if (!doc || !s || !P) return;
    var r = rotta();
    tav.s = s;
    if (!r || s.mode === 'local' || P.local) { var b = doc.getElementById('av-btn'); if (b) b.hidden = true; chiudiTavolozza(); return; }
    tav.gioco = cartella() || gioco; tav.bot = r === 'bot' || s.mode === 'bot';
    tav.id = r === 'online' ? root.location.hash.slice(9) : '';
    tav.posto = P.seated ? P.me : -1;
    tav.nome = tav.posto >= 0 && s.seats && s.seats[tav.posto] ? s.seats[tav.posto].name : '';
    setTimeout(function () { try { pulsante(); } catch (e) { /* mai fermare il gioco */ } }, 0);   // dopo che il gioco ha messo il tavolo nella pagina
    collega();
    // contro il computer, a fine partita un bot dice la sua
    if (tav.bot && s.status === 'gameOver') {
      var k = (s.createdAt || '') + ':' + (s.v || '');
      if (!tav.fine[k]) { tav.fine[k] = 1; botRisponde(900, opz && opz.vinto ? ['bravo', 'noo'] : ['evvai', 'ahah']); }
    }
  }

  function sicuro(fn, altrimenti) {
    return function () { try { return fn.apply(null, arguments); } catch (e) { if (root.console) console.error('Avatar:', e); return altrimenti; } };
  }
  var Avatar = {
    FORME: FORME, COLORI: COLORI, CAPPELLI: CAPPELLI, ACCESSORI: ACCESSORI, OGGETTI: OGGETTI, REAZIONI: REAZIONI, TIPI: TIPI,
    svg: sicuro(svg, ''), pulisci: pulisci, codice: codice, forma: forma, mio: sicuro(mio, pulisci({})), sbloccati: sbloccati, condizione: condizione,
    editor: sicuro(editor, undefined), novita: sicuro(novita, { nuove: [] }), visto: sicuro(visto, undefined), stile: sicuro(stile, undefined),
    tavolo: sicuro(tavolo, undefined), mostra: sicuro(mostra, undefined), avatarBot: avatarBot
  };
  root.Avatar = Avatar;
  if (typeof module !== 'undefined' && module.exports) module.exports = Avatar;
})(typeof window !== 'undefined' ? window : globalThis);
