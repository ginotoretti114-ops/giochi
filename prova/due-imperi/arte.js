/* Due Imperi: i disegni delle carte, delle meraviglie e delle icone (tutti nostri, in SVG).
   Ogni carta ha una piccola scena: lo sfondo ha il colore del suo tipo e sopra c'è una sagoma scelta dal nome
   (una torre, un tempio, un'anfora...). Le meraviglie hanno una scena al tramonto, le icone sostituiscono le emoji.
   Tutto sta in un solo <svg> nascosto (sprite()): le carte lo richiamano con <use>, così il tavolo resta leggero. */
(function (root) {
  'use strict';
  var P = 'di-';
  // colori smorzati dei tipi di carta: [alto, basso] della sfumatura, e il colore delle sagome
  var GRAD = { marrone: ['#ad8459', '#6d4c31'], grigio: ['#9aa4af', '#626c78'], blu: ['#7398c4', '#3d6290'], verde: ['#6aa883', '#356c4d'],
    giallo: ['#e0bd6c', '#b3852f'], rosso: ['#c46e5a', '#8c3e2f'], viola: ['#9a82c2', '#5f4489'] };
  var SIL = { marrone: '#f2e4c9', grigio: '#eef0f2', blu: '#f2ebda', verde: '#eaf3e5', giallo: '#4a3413', rosso: '#f5e3d7', viola: '#efe7f7' };
  var B = ' style="fill:var(--buco,rgba(0,0,0,.32))"';          // aperture: porte, finestre (scure sulle sagome chiare)
  var BS = ' style="stroke:var(--buco,rgba(0,0,0,.32))"';
  var L = ' style="fill:var(--luce,rgba(255,240,210,.24))"';     // luci sulle sagome scure delle meraviglie
  var LS = ' style="stroke:var(--luce,rgba(255,240,210,.3))"';
  var FUOCO = '#f2c46b';

  function r1(v) { return Math.round(v * 10) / 10; }
  function rect(x, y, w, h, extra) { return '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(w) + '" height="' + r1(h) + '"' + (extra || '') + '/>'; }
  // un muro con i merli, centrati
  function muro(x, y, w, h, mw) {
    var o = rect(x, y, w, h), n = Math.floor((w + mw) / (2 * mw)), x0 = x + (w - (2 * n - 1) * mw) / 2;
    for (var i = 0; i < n; i++) o += rect(x0 + i * 2 * mw, y - mw, mw, mw + 0.5);
    return o;
  }
  // n colonne con il bordo sinistro da x0 a x1
  function colonne(n, x0, x1, y, w, h) {
    var o = '';
    for (var i = 0; i < n; i++) o += rect(x0 + (n > 1 ? i * (x1 - x0) / (n - 1) : 0), y, w, h);
    return o;
  }
  function rep(n, f) { var o = ''; for (var i = 0; i < n; i++) o += f(i); return o; }

  /* ---------- icone (24×24) ---------- */
  var ICONE = {
    L: '<rect x="2.5" y="7.5" width="17" height="9" rx="4.5" fill="#8a5a33"/><ellipse cx="19" cy="12" rx="3" ry="4.5" fill="#d9a86a"/><ellipse cx="19" cy="12" rx="1.4" ry="2.2" fill="none" stroke="#8a5a33"/><path d="M5 10.5h8M6.5 13.5h8" stroke="#6b4325" stroke-linecap="round"/>',
    A: '<path d="M3 9.5 7 6h14l-4 3.5z" fill="#d98a62"/><path d="M17 9.5 21 6v8l-4 3.5z" fill="#9c4f31"/><rect x="3" y="9.5" width="14" height="8" fill="#bf6843"/><path d="M3 13.5h14M10 9.5v4M6.5 13.5v4M13.5 13.5v4" stroke="#8a4127" stroke-width=".9"/>',
    P: '<path d="M4 16.5 6.5 8 12 5l6.5 3 2 8.5-5 3h-8z" fill="#a3a9af"/><path d="M12 5l6.5 3 2 8.5-5 3-1.5-7.5z" fill="#7a828a"/><path d="M6.5 8 14 12" stroke="#c9cdd1"/>',
    V: '<path d="M9.5 3h5v4.5c2.8 1.2 4.5 3.6 4.5 6.5 0 4-3.1 7-7 7s-7-3-7-7c0-2.9 1.7-5.3 4.5-6.5z" fill="#4fa0ad"/><path d="M9.5 3.2h5" stroke="#2e6f7a" stroke-width="1.6" stroke-linecap="round"/><path d="M8.2 13.5c.4-2 1.5-3.3 2.9-4" stroke="#c4e8ec" stroke-width="1.4" stroke-linecap="round" fill="none"/>',
    C: '<rect x="5" y="5" width="14" height="14" rx="1" fill="#eadbb3"/><rect x="3" y="4" width="18" height="3.4" rx="1.7" fill="#c9ad72"/><rect x="3" y="16.6" width="18" height="3.4" rx="1.7" fill="#c9ad72"/><path d="M8 10.2h8M8 13.2h6" stroke="#9c8250" stroke-width="1.1" stroke-linecap="round"/>',
    m: '<circle cx="12" cy="12" r="9" fill="#d9a84a"/><circle cx="12" cy="12" r="6.6" fill="none" stroke="#a8792c" stroke-width="1.3"/><path d="M8.3 9.5a4.6 4.6 0 0 1 4-2.8" stroke="#f4d792" stroke-width="1.4" stroke-linecap="round" fill="none"/>',
    scudo: '<path d="M12 2.8 19.5 5.5v6c0 4.6-3.1 8.2-7.5 9.9C7.6 19.7 4.5 16.1 4.5 11.5v-6z" fill="#b8584a"/><path d="M12 2.8 19.5 5.5v6c0 4.6-3.1 8.2-7.5 9.9z" fill="#94443a"/><path d="M12 7v10M8 11h8" stroke="#f1dccc" stroke-width="1.6" stroke-linecap="round"/>',
    pv: '<path d="M12 20.5c-4.6-.6-7.6-4.2-7.6-8.7 0-2.1.6-4 1.8-5.6M12 20.5c4.6-.6 7.6-4.2 7.6-8.7 0-2.1-.6-4-1.8-5.6" fill="none" stroke="#6f8f3e" stroke-width="1.5" stroke-linecap="round"/>' +
      '<g fill="#9cbc5e"><ellipse cx="5" cy="9" rx="1.3" ry="2.5" transform="rotate(-25 5 9)"/><ellipse cx="4.9" cy="13.4" rx="1.3" ry="2.5" transform="rotate(-55 4.9 13.4)"/><ellipse cx="7.6" cy="17.2" rx="1.3" ry="2.5" transform="rotate(-75 7.6 17.2)"/>' +
      '<ellipse cx="19" cy="9" rx="1.3" ry="2.5" transform="rotate(25 19 9)"/><ellipse cx="19.1" cy="13.4" rx="1.3" ry="2.5" transform="rotate(55 19.1 13.4)"/><ellipse cx="16.4" cy="17.2" rx="1.3" ry="2.5" transform="rotate(75 16.4 17.2)"/></g>',
    mer: '<path d="M2.5 20 12 4.5 21.5 20z" fill="#cfa960"/><path d="M12 4.5 21.5 20H12z" fill="#a07c3c"/><path d="M7.5 14.5h9M5.5 17.5h13" stroke="#f0d9a0" stroke-width=".9"/>',
    catena: '<g fill="none" stroke="#7d8a99" stroke-width="2.2"><rect x="2.8" y="9" width="10" height="6" rx="3" transform="rotate(-35 7.8 12)"/><rect x="11.2" y="9" width="10" height="6" rx="3" transform="rotate(-35 16.2 12)"/></g>',
    spade: '<g stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M5 4.5l11 11M19 4.5 8 15.5"/><path d="M13.2 17.8l4.6-4.6M10.8 17.8l-4.6-4.6"/><path d="M17.3 17.3l2.5 2.5M6.7 17.3l-2.5 2.5"/></g>',
    globo: '<g fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="10.5" r="7"/><path d="M5 10.5h14M12 3.5c2.2 2 3.2 4.4 3.2 7s-1 5-3.2 7c-2.2-2-3.2-4.4-3.2-7s1-5 3.2-7z"/><path d="M8 21h8M12 17.5V21" stroke-linecap="round"/></g>',
    ruota: '<g fill="none" stroke="currentColor"><circle cx="12" cy="12" r="8.2" stroke-width="2.2"/><path d="M12 3.8v16.4M3.8 12h16.4M6.2 6.2l11.6 11.6M17.8 6.2 6.2 17.8" stroke-width="1.4"/></g><circle cx="12" cy="12" r="2.3" fill="currentColor"/>',
    meridiana: '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3.5 13.5a8.5 8.5 0 0 0 17 0z"/><path d="M12 13.5l-5.5 4.6M12 13.5l-2.3 7M12 13.5l2.3 7M12 13.5l5.5 4.6"/></g><path d="M12 13.5V4l6 9.5z" fill="currentColor"/>',
    mortaio: '<path d="M4 11h16c0 4.4-3.6 8-8 8s-8-3.6-8-8z" fill="currentColor"/><path d="M8.5 20.5h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M13.5 11 19.5 3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    squadra: '<path d="M4 3.5h4.2v12.3h12.3V20H4z" fill="currentColor"/><path d="M8.2 7.5l7.5 8.3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    penna: '<path d="M19.5 3.5c-6.2 1-10 5.5-11.6 11.6l-1.4 5.4 2.1-1.9c5.6-1.6 10.5-6 10.9-15.1z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M6.8 20 14.5 9.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
    bilancia: '<g stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"><path d="M12 4v15M7.5 20h9M4.5 7h15"/><path d="M4.5 7 2 13h5zM19.5 7 17 13h5z" stroke-width="1.2"/></g><path d="M1.8 13a2.7 2 0 0 0 5.4 0zM16.8 13a2.7 2 0 0 0 5.4 0z" fill="currentColor"/><circle cx="12" cy="4" r="1.6" fill="currentColor"/>'
  };

  /* ---------- sagome delle carte (100×64, terreno a y=56) ---------- */
  var anfora = '<path d="M0 56c-6 0-9-6-9-14 0-6 3-10 6-12v-4h-3v-4h12v4h-3v4c3 2 6 6 6 12 0 8-3 14-9 14z"/><path d="M-3 27c-6 0-8 8-3 10M3 27c6 0 8 8 3 10" fill="none" stroke="currentColor" stroke-width="2"/>';
  var botte = function (x, y) { return rect(x, y, 26, 19, ' rx="7"') + '<path d="M' + (x + 7) + ' ' + y + 'v19M' + (x + 19) + ' ' + y + 'v19" fill="none" stroke-width="1.6"' + BS + '/>'; };
  var scudetto = function (x, y) { return '<path d="M' + x + ' ' + y + 'h16v10c0 7-4 11-8 13-4-2-8-6-8-13z"/><path d="M' + (x + 8) + ' ' + (y + 3) + 'v16M' + (x + 3) + ' ' + (y + 9) + 'h10" fill="none" stroke-width="1.6"' + BS + '/>'; };
  var MOTIVI = {
    alberi: '<path d="M30 8 18 26h6L14 40h7L10 52h17v4h6v-4h17L39 40h7L36 26h6z"/><path d="M54 22 46 33h4l-7 10h5l-8 9h12v4h4v-4h12l-8-9h5l-7-10h4z" opacity=".8"/>' +
      rect(66, 49, 30, 6, ' rx="3"') + rect(69, 43, 24, 6, ' rx="3"') + rect(73, 37, 16, 6, ' rx="3"') + '<circle cx="93" cy="52" r="1.6"' + B + '/><circle cx="90" cy="46" r="1.6"' + B + '/>',
    sega: '<circle cx="32" cy="32" r="17" fill="none" stroke="currentColor" stroke-width="5" stroke-dasharray="3 2.3"/><circle cx="32" cy="32" r="13"/><circle cx="32" cy="32" r="3.5"' + B + '/>' +
      '<path d="M24 26l16 12M40 26 24 38" fill="none" stroke-width="1.3"' + BS + '/>' + rect(52, 42, 44, 8, ' rx="4"') + '<path d="M57 50v6M91 50v6" stroke="currentColor" stroke-width="3" fill="none"/><circle cx="92" cy="46" r="2.4"' + B + '/>',
    argilla: '<path d="M4 56c8-14 22-20 38-20s30 6 38 20z" opacity=".55"/><path d="M26 40h14l-2 14h-10z"/><path d="M24 40h18" stroke="currentColor" stroke-width="2.4" fill="none"/>' +
      rect(58, 47, 13, 7) + rect(73, 47, 13, 7) + rect(65.5, 39, 13, 7),
    fornace: '<path d="M20 56V38a22 20 0 0 1 44 0v18z"/><path d="M34 56v-9a8 8 0 0 1 16 0v9z"' + B + '/>' + rect(52, 13, 7, 16) + '<circle cx="58" cy="8" r="4" opacity=".4"/><circle cx="66" cy="4" r="3" opacity=".28"/>' +
      rect(70, 49, 12, 7) + rect(84, 49, 12, 7) + rect(77, 41, 12, 7),
    rocce: '<path d="M2 56 12 24l14-7 12 9 9-4 9 34z" opacity=".6"/><path d="M54 56l4-11 9-3 8 5 3 9z"/><path d="M78 56l3-7 7-2 7 4 2 5z"/>' +
      '<path d="M38 28l15 24" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M31 31c6-7 15-8 21-4" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" fill="none"/>',
    terrazze: '<path d="M4 56V46h20V36h18V26h18v10h18v10h18v10z"/><path d="M24 46h18M42 36h18M60 46h18" fill="none" stroke-width="1.4"' + BS + '/>' + rect(30, 30, 7, 6, ' opacity=".7"') + rect(65, 40, 8, 6, ' opacity=".7"'),
    vetro: '<path d="M26 56c-6 0-9-4-9-9 0-6 5-9 7-12v-9h-2v-4h10v4h-2v9c2 3 7 6 7 12 0 5-3 9-9 9z"/><path d="M50 56c-4 0-7-3-7-7 0-5 4-7 6-9v-6h-2v-3h8v3h-2v6c2 2 6 4 6 9 0 4-3 7-7 7z" opacity=".8"/>' +
      '<circle cx="80" cy="38" r="13" opacity=".35"/><path d="M62 22l14 12" stroke="currentColor" stroke-width="2.2" fill="none"/><circle cx="78" cy="36" r="4.5"/>',
    papiro: '<path d="M16 56V24M24 56V17M32 56V25" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M16 24l-6-9h12zM24 17l-6-9h12zM32 25l-6-9h12z"/>' +
      rect(52, 34, 34, 16, ' rx="2" opacity=".85"') + rect(49, 31, 6, 22, ' rx="3"') + rect(83, 31, 6, 22, ' rx="3"') + '<path d="M58 39h22M58 44h16" fill="none" stroke-width="1.4"' + BS + '/>',
    torre: muro(37, 24, 26, 32, 4.3) + rect(46.5, 31, 7, 10, ' rx="3.5"' + B) + '<path d="M50 20V4" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M50 4l10 3-10 3z"/>' +
      '<path d="M6 56c6-6 14-8 22-6M72 50c8-2 16 0 22 6" stroke="currentColor" stroke-width="2" fill="none" opacity=".5"/>',
    ferro: '<path d="M34 52V36a16 16 0 0 1 32 0v16h-8V36a8 8 0 0 0-16 0v16z"/><circle cx="38" cy="47" r="1.5"' + B + '/><circle cx="62" cy="47" r="1.5"' + B + '/><circle cx="36.6" cy="37" r="1.5"' + B + '/><circle cx="63.4" cy="37" r="1.5"' + B + '/>' +
      '<path d="M4 56V40M14 56V40M86 56V40M96 56V40M2 44h15M2 50h15M83 44h15M83 50h15" stroke="currentColor" stroke-width="2.4" fill="none" opacity=".6"/>',
    lance: '<path d="M18 56 62 6M82 56 38 6" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/><path d="M62 6l-2 9 6-4.5zM38 6l2 9-6-4.5z"/>' +
      '<circle cx="50" cy="38" r="13"/><circle cx="50" cy="38" r="9" fill="none" stroke-width="1.4"' + BS + '/><circle cx="50" cy="38" r="3.5"' + B + '/>',
    palizzata: [30, 36, 28, 38, 32, 36, 30, 34].map(function (h, i) { var x = r1(6 + i * 11.4); return '<path d="M' + x + ' 56V' + (62 - h) + 'l5-6 5 6V56z"/>'; }).join('') +
      rect(2, 40, 96, 3, B) + rect(2, 48, 96, 3, B),
    mura: muro(18, 32, 64, 24, 4) + muro(4, 20, 15, 36, 3.6) + muro(81, 20, 15, 36, 3.6) + '<path d="M42 56V45a8 8 0 0 1 16 0v11z"' + B + '/>' + rect(9.5, 28, 4, 7, ' rx="2"' + B) + rect(86.5, 28, 4, 7, ' rx="2"' + B),
    arco: '<circle cx="72" cy="34" r="16" opacity=".5"/><circle cx="72" cy="34" r="10"/><circle cx="72" cy="34" r="4"' + B + '/><path d="M64 49l-4 7M80 49l4 7" stroke="currentColor" stroke-width="2.4" fill="none"/>' +
      '<path d="M22 10c13 8 13 40 0 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M22 10v48" stroke="currentColor" stroke-width="1" fill="none"/>' +
      '<path d="M22 34h44" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M68 34l-7-3.5v7z"/><path d="M25 34l-5-3M25 34l-5 3" stroke="currentColor" stroke-width="1.6" fill="none"/>',
    elmo: '<path d="M33 56V36a17 18 0 0 1 34 0v20z"/><path d="M37 37h26v7h-8.5v12h-9V44H37z"' + B + '/>' +
      '<path d="M50 19C36 17 31 6 37 1c4 8 9 10 13 10s9-2 13-10c6 5 1 16-13 18z"/>',
    catapulta: rect(14, 44, 60, 6, ' rx="1"') + '<circle cx="24" cy="51" r="5.5"/><circle cx="64" cy="51" r="5.5"/><circle cx="24" cy="51" r="2"' + B + '/><circle cx="64" cy="51" r="2"' + B + '/>' +
      '<path d="M34 44l8-18 8 18" fill="none" stroke="currentColor" stroke-width="3"/><path d="M38 44 76 12" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="78" cy="10" r="5.5"/><circle cx="90" cy="30" r="3" opacity=".5"/>',
    insegna: '<path d="M50 56V6" stroke="currentColor" stroke-width="3" fill="none"/><path d="M37 13l13 6 13-6-4 8H41z"/><circle cx="50" cy="10" r="3.2"/>' + rect(40, 25, 20, 16) +
      '<path d="M40 41l3 4 4-4 3 4 3-4 4 4 3-4z"/><path d="M44 30h12M44 35h12" fill="none" stroke-width="1.6"' + BS + '/><path d="M8 56l12-18 12 18zM68 56l12-18 12 18z" opacity=".55"/>',
    teatro: '<path d="M6 56a44 32 0 0 1 88 0z" opacity=".45"/><path d="M17 56a33 23 0 0 1 66 0z" opacity=".7"/><path d="M29 56a21 14 0 0 1 42 0z"/>' + rect(40, 49, 20, 7, B),
    altare: rect(34, 38, 32, 18) + rect(30, 33, 40, 5) + rect(38, 43, 24, 8, B) + '<path d="M50 31c-7-4-7-11-1-18 0 5 3 6 4 3 2 4 5 7 2 12-1 2-3 3-5 3z"/>' +
      '<path d="M18 56V30M82 56V30M14 30h8M78 30h8" stroke="currentColor" stroke-width="3" fill="none" opacity=".55"/>',
    terme: '<path d="M10 56V32h80v24z"/><path d="M34 32a16 12 0 0 1 32 0z"/><path d="M18 56V45a6 6 0 0 1 12 0v11zM44 56V45a6 6 0 0 1 12 0v11zM70 56V45a6 6 0 0 1 12 0v11z"' + B + '/>' +
      '<path d="M40 16c-3 3 3 5 0 8M50 11c-3 3 3 5 0 8M60 16c-3 3 3 5 0 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity=".6"/>',
    tempio: '<path d="M18 24 50 9l32 15z"/>' + rect(18, 25, 64, 5) + colonne(5, 22, 72, 31, 6, 19) + rect(14, 50, 72, 3) + rect(10, 53, 80, 3) + '<path d="M50 13l-7 8h14z"' + B + '/>',
    statua: rect(38, 42, 24, 14) + rect(35, 39, 30, 4) + rect(42, 46, 16, 6, B) + '<circle cx="49" cy="10" r="4.2"/><path d="M44 15h10l2 11-3 13h-8l-3-13z"/><path d="M54 16l8-9 2.4 2-8 10z"/><path d="M44 16l-4 11 2.4 1 3.6-10z"/>',
    acquedotto: rect(2, 18, 96, 6) + rep(6, function (i) { var x = 2 + i * 16; return '<path d="M' + x + ' 56V24h16v32h-3V38a5 5 0 0 0-10 0v18z"/>'; }) + rep(12, function (i) { return rect(4 + i * 8, 12, 5, 6, ' rx="2" opacity=".6"'); }),
    palazzo: rect(16, 32, 68, 24) + '<path d="M34 32a16 14 0 0 1 32 0z"/>' + rect(48.5, 12, 3, 7) + '<circle cx="50" cy="11" r="2.4"/>' + rect(6, 24, 12, 32) + rect(82, 24, 12, 32) +
      '<path d="M6 24a6 6 0 0 1 12 0zM82 24a6 6 0 0 1 12 0z"/>' + [22, 32, 63, 73].map(function (x) { return rect(x, 37, 5, 8, ' rx="2.5"' + B); }).join('') + '<path d="M45 56v-7a5 5 0 0 1 10 0v7z"' + B + '/>',
    municipio: rect(16, 34, 68, 22) + '<path d="M12 34 50 23l38 11z"/>' + rect(44, 9, 12, 16) + '<path d="M42 9l8-6 8 6z"/><circle cx="50" cy="16" r="3.6"' + B + '/>' +
      '<path d="M45 56v-9a5 5 0 0 1 10 0v9z"' + B + '/>' + [22, 32, 62, 72].map(function (x) { return rect(x, 40, 5, 8, B); }).join(''),
    obelisco: '<path d="M45 52V16l5-8 5 8v36z"/>' + rect(39, 50, 22, 6) + '<circle cx="76" cy="20" r="9" opacity=".45"/><path d="M50 13v34" fill="none" stroke-width="1"' + BS + '/>' +
      '<path d="M10 56c4-10 12-12 18-12M90 56c-4-10-12-12-18-12" stroke="currentColor" stroke-width="2" fill="none" opacity=".5"/>',
    giardini: '<circle cx="18" cy="32" r="11"/>' + rect(16.8, 38, 2.6, 18) + '<circle cx="82" cy="28" r="13"/>' + rect(80.7, 36, 2.6, 20) +
      '<path d="M38 56v-4h24v4z"/><path d="M46 52V40h8v12z"/><path d="M50 38c-5-10-13-9-16 0M50 38c5-10 13-9 16 0" stroke="currentColor" stroke-width="2" fill="none" opacity=".8"/><circle cx="50" cy="36" r="3"/>' +
      '<circle cx="30" cy="48" r="5" opacity=".7"/><circle cx="70" cy="48" r="5" opacity=".7"/>',
    pantheon: '<path d="M34 40a26 24 0 0 1 52 0z"/>' + rect(34, 40, 52, 16) + '<path d="M6 33 25 24l19 9z"/>' + rect(6, 33, 38, 3) + colonne(4, 9, 38, 36, 3.6, 17) + rect(4, 53, 42, 3) + '<circle cx="60" cy="18" r="2.5"' + B + '/>',
    senato: '<path d="M10 26 50 13l40 13z"/>' + rect(10, 26, 80, 5) + colonne(7, 14, 81, 31, 5, 17) + rect(6, 48, 88, 3) + rect(2, 51, 96, 3) + rect(0, 54, 100, 2),
    magazzino: '<path d="M8 56V31l21-12 21 12v25z"/>' + rect(22, 40, 14, 16, B) + rect(56, 44, 12, 12) + rect(70, 44, 12, 12) + rect(63, 31, 12, 12) +
      '<path d="M56 44l12 12M68 44 56 56M70 44l12 12M82 44 70 56M63 31l12 12M75 31 63 43" fill="none" stroke-width="1.2"' + BS + '/>',
    anfore: '<g transform="translate(26 0)">' + anfora + '</g><g transform="translate(50 3) scale(.92)">' + anfora + '</g><g transform="translate(74 0)">' + anfora + '</g>',
    botte: botte(12, 37) + botte(42, 37) + botte(27, 17) + rect(72, 40, 14, 16, ' rx="3"') + '<path d="M86 44c5 0 5 8 0 8" fill="none" stroke="currentColor" stroke-width="2"/>',
    mercato: '<path d="M10 24h80l-5 11H15z"/><path d="M26 24l-2 11M42 24l-1 11M58 24l1 11M74 24l2 11" fill="none" stroke-width="3"' + BS + '/>' + rect(15, 35, 3, 21) + rect(82, 35, 3, 21) + rect(20, 44, 60, 12) +
      '<circle cx="32" cy="40" r="4"/><circle cx="43" cy="40.5" r="3.5"/><path d="M56 44c0-6 4-8 8-8s8 2 8 8z"/>',
    carovana: '<path d="M12 56V22h40v34H42V38a10 10 0 0 0-20 0v18z"/>' + muro(12, 22, 40, 0.1, 4) + '<path d="M58 56l17-28 17 28z"/><path d="M75 28v-8" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M75 20l7 2.5-7 2.5z"/><path d="M71 56l4-10 4 10z"' + B + '/>',
    monete: [[16, 4], [34, 6], [52, 3]].map(function (s) { return rep(s[1], function (i) { return rect(s[0], 52 - i * 4.4, 16, 4, ' rx="2"'); }); }).join('') +
      '<circle cx="80" cy="38" r="13"/><circle cx="80" cy="38" r="9" fill="none" stroke-width="1.6"' + BS + '/>',
    nave: '<path d="M10 44h80l-11 11H22z"/><path d="M90 44c4-2 6-6 6-10" stroke="currentColor" stroke-width="2.4" fill="none"/>' + rect(48.5, 8, 3, 36) +
      '<path d="M28 12h44c-3 8-3 17 0 25H28c3-8 3-17 0-25z"/><path d="M50 12v25" fill="none" stroke-width="1.2"' + BS + '/>' + rep(5, function (i) { return '<circle cx="' + (30 + i * 10) + '" cy="48" r="1.6"' + B + '/>'; }),
    scudi: '<path d="M22 56V10M50 56V6M78 56V10" stroke="currentColor" stroke-width="2" fill="none" opacity=".6"/><path d="M22 4l-3 7h6zM50 1l-3 6h6zM78 4l-3 7h6z" opacity=".6"/>' +
      scudetto(14, 24) + scudetto(42, 20) + scudetto(70, 24) + rect(6, 50, 88, 4),
    faro: '<path d="M40 56l4-34h12l4 34z"/>' + rect(42, 14, 16, 8) + '<path d="M40 14l10-8 10 8z"/>' + rect(47, 16, 6, 5, B) + '<path d="M60 18l30-9v18zM40 18 10 9v18z" opacity=".35"/>' +
      '<path d="M46 32h8M45 42h10" fill="none" stroke-width="2"' + BS + '/><path d="M24 56c2-6 8-8 14-6M62 50c6-2 12 0 14 6" stroke="currentColor" stroke-width="2" fill="none" opacity=".55"/>',
    arena: '<path d="M4 56V40c0-8 20-14 46-14s46 6 46 14v16z"/>' + rep(8, function (i) { return '<path d="M' + (9 + i * 10.6) + ' 56v-8a3.5 3.5 0 0 1 7 0v8z"' + B + '/>'; }) +
      rep(6, function (i) { return rect(21 + i * 10.6, 35, 5, 5, ' rx="2"' + B); }),
    stendardo: rect(20, 6, 3, 50) + rect(14, 10, 52, 3, ' rx="1.5"') + '<path d="M24 13h38v28l-19 8-19-8z"/><path d="M28 17h30v22l-15 6-15-6z"' + B + '/>' +
      '<path d="M78 56V22" stroke="currentColor" stroke-width="2" fill="none" opacity=".5"/><path d="M78 22l12 4-12 4z" opacity=".5"/>',
    colonne: rect(6, 20, 7, 36) + rect(4, 16, 11, 4) + rect(87, 20, 7, 36) + rect(85, 16, 11, 4) + rect(2, 52, 96, 4),
    capitale: ''
  };
  var CAPITALE = '<path d="M2 32V18h5v-4h4v4h5V9l4-5 4 5v9h5v-4h4v4h5v14z"/><path d="M17 32v-6a3 3 0 0 1 6 0v6z"' + B + '/>';

  /* ---------- meraviglie (160×90, sagome scure su un cielo al tramonto) ---------- */
  var MER = {
    piramidi: '<path d="M12 82 54 30l42 52z"/><path d="M54 30l42 52H68z"' + L + '/><path d="M84 82l30-38 30 38z"/><path d="M114 44l30 38h-11z"' + L + '/><path d="M128 82l16-20 16 20z" opacity=".85"/><path d="M144 62l16 20h-6z"' + L + '/>' +
      '<path d="M22 82c1-10 0-17-3-23" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M19 59c-6-3-12-1-15 3 5-2 10-2 15-3zM19 59c4-5 10-6 15-4-5 1-10 2-15 4zM19 59c-2-6 0-11 5-13-2 4-4 8-5 13z"/>',
    sfinge: rect(14, 72, 44, 8, ' rx="3"') + '<path d="M48 80V62c0-8 8-12 16-12h50c10 0 18 8 18 18v12z"/><path d="M36 62V42c0-9 6-15 14-15s14 6 14 15v20z"/><path d="M33 45h34l4 19H29z"/>' +
      rect(44, 38, 12, 12, L) + '<path d="M124 80l18-26 18 26z" opacity=".4"/><path d="M118 52c6 2 10 8 10 14" fill="none" stroke-width="2"' + LS + '/>',
    colosso: '<path d="M66 82l6-30h16l6 30h-7l-7-24-7 24z"/><path d="M70 52l2-24h16l2 24z"/><circle cx="80" cy="21" r="5.5"/><path d="M88 31l10-16 4 2.4-10 16z"/><path d="M72 32l-7 14 3 1.5 7-13z"/>' +
      '<path d="M100 13c-3-3-2-7 1-9 0 3 3 4 2 7z" fill="' + FUOCO + '"/><path d="M76 17l-2-5M80 15.5v-6M84 17l2-5" stroke="currentColor" stroke-width="1.6" fill="none"/>' + rect(58, 80, 14, 4) + rect(88, 80, 14, 4) +
      '<path d="M0 86c10-4 20 4 30 0s20-4 30 0M100 86c10-4 20 4 30 0s20-4 30 0" stroke="currentColor" stroke-width="2" fill="none" opacity=".5"/>',
    gfaro: '<path d="M54 82V50h52v32z"/><path d="M62 50V30h36v20z"/><path d="M70 30V16h20v14z"/><path d="M66 16h28l-4-4H70z"/><circle cx="80" cy="8" r="4.5" fill="' + FUOCO + '"/>' +
      '<path d="M86 8l64-10v20zM74 8 10-2v20z" fill="' + FUOCO + '" fill-opacity=".22"/><path d="M74 82v-12a6 6 0 0 1 12 0v12z"' + L + '/>' + rect(72, 36, 5, 8, L) + rect(83, 36, 5, 8, L) +
      '<path d="M30 84c6-8 16-10 24-8M106 76c8-2 18 0 24 8" stroke="currentColor" stroke-width="3" fill="none"/>',
    giardini: '<path d="M20 82V66h120v16z"/><path d="M34 66V52h92v14z"/><path d="M50 52V38h60v14z"/><path d="M66 38V28h28v10z"/>' +
      [[28, 60, 6], [132, 60, 6], [42, 46, 6], [118, 46, 6], [58, 32, 6], [102, 32, 6], [80, 22, 7]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '"/>'; }).join('') +
      '<path d="M40 66v6M60 66v8M80 66v5M100 66v8M120 66v6M56 52v6M80 52v7M104 52v6" fill="none" stroke-width="2"' + LS + '/>' +
      rep(5, function (i) { return '<path d="M' + (30 + i * 22) + ' 82v-7a4 4 0 0 1 8 0v7z"' + L + '/>'; }),
    mausoleo: rect(40, 60, 80, 22) + rect(46, 40, 68, 20, ' opacity=".5"') + colonne(7, 48, 108, 40, 4, 20) + rect(44, 37, 72, 4) + '<path d="M46 37 80 14l34 23z"/>' + rect(72, 7, 16, 7) +
      '<path d="M56 30h48M64 24h32M72 18h16" fill="none" stroke-width="1.2"' + LS + '/>' + rect(52, 66, 56, 3, L),
    pireo: '<path d="M0 84V64h30v20zM130 84V64h30v20z"/>' + muro(6, 50, 16, 14, 3) + muro(138, 50, 16, 14, 3) + '<path d="M44 66h50l-8 9H52z"/>' + rect(67.5, 34, 2.5, 32) +
      '<path d="M56 38h26c-2 7-2 14 0 21H56c2-7 2-14 0-21z"/><path d="M98 70h30l-5 6h-20z"/>' + rect(112, 50, 2, 20) + '<path d="M104 52h18c-1 5-1 10 0 15h-18c1-5 1-10 0-15z"/>' +
      '<path d="M30 81c8-3 16 3 24 0s16-3 24 0 16 3 24 0 16-3 28 0" stroke="currentColor" stroke-width="1.8" fill="none" opacity=".45"/>',
    zeus: rect(58, 18, 44, 50, ' opacity=".5"') + '<circle cx="80" cy="25" r="6"/><path d="M70 33h20l4 24H66z"/><path d="M64 57h32v8l-4 17h-8l-2-12h-4l-2 12h-8l-4-17z"/>' +
      rect(100, 12, 3, 70) + '<circle cx="101.5" cy="11" r="3"/><path d="M68 38l-9 14 3 2 9-12z"/><path d="M75 28c2 5 8 5 10 0" fill="none" stroke-width="1.4"' + LS + '/>' +
      colonne(2, 18, 34, 30, 6, 52) + colonne(2, 126, 142, 30, 6, 52) + rect(14, 24, 32, 6) + rect(122, 24, 32, 6) + rect(10, 82, 140, 4),
    artemide: '<path d="M14 34 80 12l66 22z"/>' + rect(14, 34, 132, 6) + colonne(9, 20, 134, 40, 6, 34) + rect(10, 74, 140, 4) + rect(6, 78, 148, 4) + '<path d="M80 17l-14 12h28z"' + L + '/>',
    biblioteca: '<path d="M22 36 80 16l58 20z"/>' + rect(22, 36, 116, 6) + rect(30, 42, 100, 36) +
      rep(3, function (r) { return rep(9, function (c) { return '<circle cx="' + (40 + c * 10) + '" cy="' + (50 + r * 9) + '" r="3.2"' + L + '/>'; }); }) + rect(24, 78, 112, 4),
    circo: '<path d="M8 70c0-14 32-24 72-24s72 10 72 24-32 14-72 14S8 84 8 70z" opacity=".9"/><path d="M30 70c0-7 22-12 50-12s50 5 50 12-22 8-50 8-50-1-50-8z"' + L + '/>' + rect(44, 67, 72, 5, ' rx="2.5"') +
      '<path d="M78 67V40l2-5 2 5v27z"/><path d="M58 67v-8l1.5-3 1.5 3v8zM99 67v-8l1.5-3 1.5 3v8z"/>',
    appia: '<path d="M0 44c20-8 40-8 60-2 20-6 50-8 100 2v6H0z" opacity=".35"/><path d="M64 86 76 32h8l12 54z"/><path d="M80 34v50" fill="none" stroke-width="1.4" stroke-dasharray="4 4"' + LS + '/>' +
      [[50, 64, 5, 18], [61, 48, 3.6, 12], [69, 38, 2.6, 8], [110, 64, 5, 18], [99, 48, 3.6, 12], [91, 38, 2.6, 8]].map(function (c) { return '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="' + c[2] + '" ry="' + c[3] + '"/>'; }).join('') +
      rect(34, 72, 6, 12, ' rx="2"') + rect(120, 74, 5, 10, ' rx="2"')
  };

  // la sagoma di ogni carta, dal nome
  var MOT = {
    'Deposito di legname': 'alberi', 'Campo dei taglialegna': 'alberi', 'Pozza d\'argilla': 'argilla', 'Cava d\'argilla': 'argilla', 'Cava di pietra': 'rocce', 'Miniera di pietra': 'rocce',
    'Vetreria': 'vetro', 'Torchio': 'papiro', 'Torre di guardia': 'torre', 'Scuderia': 'ferro', 'Guarnigione': 'lance', 'Palizzata': 'palizzata',
    'Teatro': 'teatro', 'Altare': 'altare', 'Terme': 'terme', 'Riserva di pietra': 'magazzino', 'Riserva d\'argilla': 'magazzino', 'Riserva di legname': 'magazzino', 'Taverna': 'anfore',
    'Segheria': 'sega', 'Fornace': 'fornace', 'Cava a terrazze': 'terrazze', 'Soffieria': 'vetro', 'Essiccatoio': 'papiro', 'Mura': 'mura', 'Allevamento di cavalli': 'ferro', 'Caserma': 'lance',
    'Campo degli arcieri': 'arco', 'Piazza d\'armi': 'elmo', 'Tribunale': 'tempio', 'Statua': 'statua', 'Tempio': 'tempio', 'Acquedotto': 'acquedotto', 'Rostri': 'senato',
    'Foro': 'mercato', 'Caravanserraglio': 'carovana', 'Dogana': 'magazzino', 'Birreria': 'botte',
    'Arsenale': 'catapulta', 'Pretorio': 'insegna', 'Fortificazioni': 'mura', 'Officina d\'assedio': 'catapulta', 'Circo': 'elmo',
    'Palazzo': 'palazzo', 'Municipio': 'municipio', 'Obelisco': 'obelisco', 'Giardini': 'giardini', 'Pantheon': 'pantheon', 'Senato': 'senato',
    'Camera di commercio': 'monete', 'Porto': 'nave', 'Armeria': 'scudi', 'Faro': 'faro', 'Arena': 'arena'
  };
  // lo stemma sullo stendardo di ogni gilda
  var STEMMA = { 'g-gialle': 'm', 'g-materie': 'A', 'g-meraviglie': 'mer', 'g-blu': 'bilancia', 'g-verdi': 'globo', 'g-monete': 'm', 'g-rosse': 'scudo' };

  function sprite() {
    var o = '<defs>';
    Object.keys(GRAD).forEach(function (k) {
      o += '<linearGradient id="' + P + 'g-' + k + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + GRAD[k][0] + '"/><stop offset="1" stop-color="' + GRAD[k][1] + '"/></linearGradient>';
    });
    o += '<linearGradient id="' + P + 'g-mer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ecd3a0"/><stop offset="1" stop-color="#c4935f"/></linearGradient></defs>';
    Object.keys(ICONE).forEach(function (k) { o += '<symbol id="' + P + 'i-' + k + '" viewBox="0 0 24 24">' + ICONE[k] + '</symbol>'; });
    Object.keys(MOTIVI).forEach(function (k) { if (MOTIVI[k]) o += '<symbol id="' + P + 'm-' + k + '" viewBox="0 0 100 64"><g fill="currentColor">' + MOTIVI[k] + '</g></symbol>'; });
    o += '<symbol id="' + P + 'm-capitale" viewBox="0 0 40 32"><g fill="currentColor">' + CAPITALE + '</g></symbol>';
    Object.keys(MER).forEach(function (k) { o += '<symbol id="' + P + 'w-' + k + '" viewBox="0 0 160 90"><g fill="currentColor">' + MER[k] + '</g></symbol>'; });
    return o;
  }
  function icona(k, cls) { return '<svg class="ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#' + P + 'i-' + k + '"/></svg>'; }
  function motivo(x) { return x.col === 'viola' ? 'stendardo' : x.col === 'verde' ? null : MOT[x.nome] || 'tempio'; }
  // la scena di una carta (100×64): sfondo del tipo, sole, colline, terreno e sagoma
  function scena(x) {
    var col = x.col, m = motivo(x), giro = x.id % 2 === 0 && m && m !== 'stendardo';
    var st = ' color="' + SIL[col] + '" style="--buco:' + (col === 'giallo' ? 'rgba(255,240,205,.4)' : 'rgba(0,0,0,.3)') + '"';
    var h = '<svg class="arte" viewBox="0 0 100 64" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">' +
      '<rect width="100" height="64" fill="url(#' + P + 'g-' + col + ')"/><circle cx="' + (x.id % 3 === 0 ? 22 : 80) + '" cy="15" r="9" fill="#fff" fill-opacity=".17"/>' +
      '<path d="M0 50c18-8 32-8 50-3s32 4 50-2v19H0z" fill="#000" fill-opacity=".1"/><rect y="56" width="100" height="8" fill="#000" fill-opacity=".2"/>';
    if (col === 'verde') h += '<use href="#' + P + 'm-colonne" width="100" height="64"' + st + ' opacity=".55"/><use href="#' + P + 'i-' + x.sci + '" x="31" y="8" width="38" height="38"' + st + '/>';
    else h += '<use href="#' + P + 'm-' + m + '" width="100" height="64"' + st + (giro ? ' transform="translate(100 0) scale(-1 1)"' : '') + '/>';
    if (col === 'viola') h += '<use href="#' + P + 'i-' + (STEMMA[x.extra] || 'm') + '" x="34" y="18" width="18" height="18" color="#3a2c52"/>';
    return h + '</svg>';
  }
  function meraviglia(id) {
    return '<svg class="arte-mer" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
      '<rect width="160" height="90" fill="url(#' + P + 'g-mer)"/><circle cx="128" cy="24" r="14" fill="#fff4d6" fill-opacity=".45"/>' +
      '<path d="M0 70c30-8 60-8 90-2s50 4 70-2v24H0z" fill="#000" fill-opacity=".08"/><rect y="82" width="160" height="8" fill="#000" fill-opacity=".14"/>' +
      '<use href="#' + P + 'w-' + id + '" width="160" height="90" color="#3d2c1d" style="--luce:rgba(255,236,200,.28)"/></svg>';
  }
  function capitale(colore) { return '<svg class="capitale" viewBox="0 0 40 32" aria-hidden="true" focusable="false"><use href="#' + P + 'm-capitale" color="' + colore + '" style="--buco:rgba(0,0,0,.35)"/></svg>'; }

  var api = { sprite: sprite, icona: icona, scena: scena, meraviglia: meraviglia, capitale: capitale, motivo: motivo, MOT: MOT, MER: MER, ICONE: ICONE, MOTIVI: MOTIVI, STEMMA: STEMMA };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DueImperiArte = api;
})(typeof window !== 'undefined' ? window : this);
