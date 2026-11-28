/* Visioni: le 84 carte. Ogni carta è una scena di sogno disegnata in SVG (200×300, in verticale), originale,
   con una stranezza che permette più letture, e qualche parola nascosta che usano i bot per indizi, scelte e voti.
   VisioniCarte.disegna(id) dà l'SVG, VisioniCarte.parole(id) le parole, VisioniCarte.dorso() il retro.
   Gli id delle definizioni SVG (sfumature, ritagli) hanno il prefisso della carta: la stessa carta può comparire
   più volte nella pagina con le stesse definizioni, senza scontrarsi con le altre. */
(function (root) {
  'use strict';

  /* ---------- attrezzi ---------- */
  function a(o) { var s = ''; for (var k in o) if (o[k] != null) s += ' ' + k + '="' + o[k] + '"'; return s; }
  function rect(x, y, w, h, f, ex) { return '<rect' + a({ x: x, y: y, width: w, height: h, fill: f }) + (ex || '') + '/>'; }
  function ci(x, y, r, f, ex) { return '<circle' + a({ cx: x, cy: y, r: r, fill: f }) + (ex || '') + '/>'; }
  function el(x, y, rx, ry, f, ex) { return '<ellipse' + a({ cx: x, cy: y, rx: rx, ry: ry, fill: f }) + (ex || '') + '/>'; }
  function pa(d, f, ex) { return '<path d="' + d + '" fill="' + (f || 'none') + '"' + (ex || '') + '/>'; }
  function li(d, col, w, ex) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + (w || 2) + '" stroke-linecap="round" stroke-linejoin="round"' + (ex || '') + '/>'; }
  function g(tr, inner, ex) { return '<g transform="' + tr + '"' + (ex || '') + '>' + inner + '</g>'; }
  function op(o) { return ' opacity="' + o + '"'; }
  function at(x, y, s, r) { return 'translate(' + x + ' ' + y + ')' + (s && s !== 1 ? ' scale(' + s + ')' : '') + (r ? ' rotate(' + r + ')' : ''); }
  function seme(n) { var t = n * 2654435761 >>> 0; return function () { t = (t + 0x6D2B79F5) | 0; var x = Math.imul(t ^ (t >>> 15), 1 | t); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

  // Penna: le definizioni (sfumature, ritagli) di una carta, con id che non si scontrano tra carte diverse.
  function Penna(id) {
    var defs = [], n = 0, pre = 'vk' + id + '-';
    return {
      rnd: seme(id + 7),
      lin: function (stops, x1, y1, x2, y2) {
        var k = pre + (n++);
        defs.push('<linearGradient id="' + k + '"' + a({ x1: x1 == null ? 0 : x1, y1: y1 == null ? 0 : y1, x2: x2 == null ? 0 : x2, y2: y2 == null ? 1 : y2 }) + '>' +
          stops.map(function (c, i) { var o = Array.isArray(c) ? c : [c, i / Math.max(1, stops.length - 1)]; return '<stop offset="' + o[1] + '" stop-color="' + o[0] + '"' + (o[2] != null ? ' stop-opacity="' + o[2] + '"' : '') + '/>'; }).join('') + '</linearGradient>');
        return 'url(#' + k + ')';
      },
      rad: function (stops, cx, cy, r) {
        var k = pre + (n++);
        defs.push('<radialGradient id="' + k + '"' + a({ cx: cx == null ? 0.5 : cx, cy: cy == null ? 0.5 : cy, r: r == null ? 0.5 : r }) + '>' +
          stops.map(function (c, i) { var o = Array.isArray(c) ? c : [c, i / Math.max(1, stops.length - 1)]; return '<stop offset="' + o[1] + '" stop-color="' + o[0] + '"' + (o[2] != null ? ' stop-opacity="' + o[2] + '"' : '') + '/>'; }).join('') + '</radialGradient>');
        return 'url(#' + k + ')';
      },
      clip: function (shape) { var k = pre + (n++); defs.push('<clipPath id="' + k + '">' + shape + '</clipPath>'); return ' clip-path="url(#' + k + ')"'; },
      defs: function () { return defs.length ? '<defs>' + defs.join('') + '</defs>' : ''; }
    };
  }

  /* ---------- cieli, terre e acque ---------- */
  var CIELI = {
    notte: ['#0a0f2e', '#1b2463', '#36408a'],
    crepuscolo: ['#1d1746', '#5d3578', '#d9707a', '#f5b06a'],
    alba: ['#22386a', '#9b7bb8', '#f3b3a1', '#ffe1b0'],
    giorno: ['#4fa3e0', '#9fd5f4', '#e6f6ff'],
    nebbia: ['#76809a', '#b6bdcb', '#e2e5eb'],
    rosa: ['#6d62cf', '#c49ee6', '#f6c6da'],
    abisso: ['#021a26', '#08435a', '#23818e'],
    oro: ['#df9a4c', '#f3cc82', '#fbeccb'],
    tempesta: ['#171c28', '#333d52', '#626c82'],
    sabbia: ['#e39a5f', '#f0c287', '#f9e4bf'],
    cosmo: ['#0b0423', '#2a1053', '#62298a'],
    menta: ['#255f66', '#74bca8', '#d6f0df'],
    lavanda: ['#3c3a78', '#8a7cc4', '#d9c8ef'],
    pesca: ['#f08a6c', '#f7b98e', '#fde3c8']
  };
  function cielo(P, nome) { return rect(-2, -2, 204, 304, P.lin(CIELI[nome])); }
  function stelle(P, quante, fino, col) {
    var s = '', r = P.rnd;
    for (var i = 0; i < quante; i++) {
      var x = 6 + r() * 188, y = 6 + r() * (fino || 180), k = r();
      s += k > 0.92 ? scintilla(x, y, 3 + r() * 3, col || '#fff6d8') : ci(x.toFixed(1), y.toFixed(1), (0.5 + k * 1.3).toFixed(2), col || '#fff6d8', op((0.45 + r() * 0.55).toFixed(2)));
    }
    return s;
  }
  function scintilla(x, y, r, col) { return pa('M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z', col || '#fff6d8'); }
  function alone(P, x, y, r, col, forza) { return ci(x, y, r, P.rad([[col, 0, forza == null ? 0.55 : forza], [col, 1, 0]])); }
  function luna(P, x, y, r, falce, col) {
    col = col || '#fbf1c7';
    var s = alone(P, x, y, r * 2.6, col, 0.35);
    if (!falce) return s + ci(x, y, r, col) + ci(x - r * 0.3, y - r * 0.2, r * 0.18, '#e9dca6', op(0.6)) + ci(x + r * 0.35, y + r * 0.3, r * 0.12, '#e9dca6', op(0.5));
    // falce: cerchio meno cerchio, con un tracciato a due archi
    var d = 'M' + x + ' ' + (y - r) + 'A' + r + ' ' + r + ' 0 1 0 ' + x + ' ' + (y + r) + 'A' + (r * 0.78) + ' ' + r + ' 0 1 1 ' + x + ' ' + (y - r) + 'Z';
    return s + pa(d, col);
  }
  function sole(P, x, y, r, col) { col = col || '#ffd36b'; return alone(P, x, y, r * 3, col, 0.5) + ci(x, y, r, col); }
  function nuvola(x, y, s, col, o) {
    return g(at(x, y, s), ci(-22, 0, 14, col) + ci(-6, -10, 18, col) + ci(14, -4, 15, col) + ci(28, 4, 10, col) + rect(-34, 0, 64, 14, col, ' rx="7"'), o != null ? op(o) : '');
  }
  function colline(P, y, col, amp, n) {
    var r = P.rnd, d = 'M-2 ' + y, x = -2, w = 204 / (n || 3);
    for (var i = 0; i < (n || 3); i++) { var h = y - (amp || 20) * (0.4 + r() * 0.8); d += 'Q' + (x + w / 2).toFixed(1) + ' ' + h.toFixed(1) + ' ' + (x + w).toFixed(1) + ' ' + (y + (r() - 0.5) * 8).toFixed(1); x += w; }
    return pa(d + 'L202 302L-2 302Z', col);
  }
  function mare(P, y, c1, c2, onde) {
    var s = rect(-2, y, 204, 304 - y, P.lin([c1, c2]));
    for (var i = 0; i < (onde == null ? 5 : onde); i++) {
      var yy = y + 10 + i * ((300 - y) / 5.5), x = 14 + ((i * 53) % 120);
      s += li('M' + x + ' ' + yy.toFixed(1) + 'q6 -3 12 0t12 0', '#ffffff', 1.4, op(0.35));
    }
    return s;
  }
  function riflesso(x, y, w, h, col) { return el(x, y, w, h, col, op(0.35)); }
  function citta(P, y, col, finestre, n) {
    var r = P.rnd, s = '', x = -4;
    while (x < 204) {
      var w = 14 + r() * 18, h = 24 + r() * (n || 60);
      s += rect(x.toFixed(1), (y - h).toFixed(1), w.toFixed(1), (h + 2).toFixed(1), col);
      if (finestre) for (var fy = y - h + 6; fy < y - 6; fy += 8) for (var fx = x + 3; fx < x + w - 4; fx += 6) if (r() > 0.62) s += rect(fx.toFixed(1), fy.toFixed(1), 2.6, 3.4, finestre, op(0.9));
      x += w + 1;
    }
    return s + rect(-2, y, 204, 304 - y, col);
  }
  function scacchiera(P, y, c1, c2) {   // pavimento a scacchi che fugge verso l'orizzonte
    var s = rect(-2, y, 204, 304 - y, c1), i, j;
    for (i = 0; i < 9; i++) {
      var y0 = y + Math.pow(i / 9, 1.8) * (300 - y), y1 = y + Math.pow((i + 1) / 9, 1.8) * (300 - y);
      for (j = -8; j < 8; j++) if ((i + j) % 2 === 0) {
        var x0a = 100 + j * 12 * (1 + i * 0.9), x1a = 100 + (j + 1) * 12 * (1 + i * 0.9), x0b = 100 + j * 12 * (1 + (i + 1) * 0.9), x1b = 100 + (j + 1) * 12 * (1 + (i + 1) * 0.9);
        s += pa('M' + x0a.toFixed(1) + ' ' + y0.toFixed(1) + 'L' + x1a.toFixed(1) + ' ' + y0.toFixed(1) + 'L' + x1b.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x0b.toFixed(1) + ' ' + y1.toFixed(1) + 'Z', c2);
      }
    }
    return s;
  }
  function dune(P, y, c1, c2) { return pa('M-2 ' + y + 'Q60 ' + (y - 26) + ' 120 ' + (y + 4) + 'T202 ' + (y - 6) + 'L202 302L-2 302Z', c1) + pa('M-2 ' + (y + 30) + 'Q70 ' + (y + 8) + ' 140 ' + (y + 34) + 'T202 ' + (y + 26) + 'L202 302L-2 302Z', c2); }
  function prato(P, y, c1, c2) { return pa('M-2 ' + y + 'Q100 ' + (y - 18) + ' 202 ' + y + 'L202 302L-2 302Z', P.lin([c1, c2])); }
  function erba(P, y, col, n) {
    var s = '', r = P.rnd;
    for (var i = 0; i < (n || 26); i++) { var x = r() * 200, h = 5 + r() * 9; s += li('M' + x.toFixed(1) + ' ' + y + 'q' + ((r() - 0.5) * 6).toFixed(1) + ' ' + (-h / 2).toFixed(1) + ' ' + ((r() - 0.5) * 4).toFixed(1) + ' ' + (-h).toFixed(1), col, 1.4); }
    return s;
  }
  function neve(P, n) { var s = '', r = P.rnd; for (var i = 0; i < (n || 40); i++) s += ci((r() * 200).toFixed(1), (r() * 300).toFixed(1), (0.8 + r() * 1.6).toFixed(1), '#ffffff', op((0.5 + r() * 0.5).toFixed(2))); return s; }
  function pioggia(P, n, col) { var s = '', r = P.rnd; for (var i = 0; i < (n || 40); i++) { var x = r() * 200, y = r() * 300; s += li('M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l-3 9', col || '#cfe3ff', 1.1, op(0.6)); } return s; }
  function pioggiaIn(P, x0, x1, y0, y1, n, col) { var s = '', r = P.rnd; for (var i = 0; i < n; i++) { var x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0); s += li('M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l-2 7', col || '#cfe3ff', 1.1, op(0.7)); } return s; }
  function nebbia(P, y, col) { return rect(-2, y - 40, 204, 80, P.lin([[col, 0, 0], [col, 0.5, 0.75], [col, 1, 0]])); }

  /* ---------- cose ---------- */
  function porta(P, x, y, s, o) {   // in piedi, con la base in (x, y); aperta mostra la luce
    o = o || {};
    var cornice = o.cornice || '#5b3a29', anta = o.anta || '#8a5a3c', luce = o.luce || '#ffe7a3';
    var dentro = o.aperta ? rect(-16, -62, 32, 62, P.lin([luce, o.luce2 || '#fff7dc'])) : rect(-16, -62, 32, 62, anta);
    var leaf = o.aperta ? pa('M-16 -62L-28 -56L-28 4L-16 0Z', anta) + ci(-25, -28, 1.6, '#e9c46a') : ci(10, -30, 1.8, '#e9c46a') + rect(-12, -56, 24, 22, 'none', ' stroke="#00000033" stroke-width="1.4"') + rect(-12, -28, 24, 22, 'none', ' stroke="#00000033" stroke-width="1.4"');
    var raggi = o.aperta ? pa('M-16 0L16 0L40 26L-30 26Z', luce, op(0.35)) : '';
    return g(at(x, y, s), raggi + rect(-20, -66, 40, 66, cornice, ' rx="2"') + dentro + leaf);
  }
  function scala(x0, y0, x1, y1, n, col, lato) {   // gradini che salgono da (x0,y0) a (x1,y1)
    var s = '', dx = (x1 - x0) / n, dy = (y1 - y0) / n;
    for (var i = 0; i < n; i++) {
      var x = x0 + dx * i, y = y0 + dy * i, w = 18 - i * (8 / n);
      s += rect((x - w / 2).toFixed(1), (y - 3).toFixed(1), w.toFixed(1), 4.5, col, ' rx="1"') + rect((x - w / 2).toFixed(1), (y + 1.5).toFixed(1), w.toFixed(1), 2.2, lato || '#00000040');
    }
    return s;
  }
  function chiave(x, y, s, col, r) { return g(at(x, y, s, r), ci(0, 0, 6, 'none', ' stroke="' + col + '" stroke-width="3"') + rect(5, -1.5, 18, 3, col) + rect(17, 1, 2.5, 5, col) + rect(21, 1, 2, 4, col)); }
  function orologio(P, x, y, r, col, h, m) {
    col = col || '#f4ead0';
    var s = ci(0, 0, r + 3, '#8a6a3c') + ci(0, 0, r, col);
    for (var i = 0; i < 12; i++) { var an = i / 12 * Math.PI * 2; s += li('M' + (Math.sin(an) * r * 0.8).toFixed(1) + ' ' + (-Math.cos(an) * r * 0.8).toFixed(1) + 'L' + (Math.sin(an) * r * 0.92).toFixed(1) + ' ' + (-Math.cos(an) * r * 0.92).toFixed(1), '#4a3a28', 1.2); }
    var ah = (h == null ? 10 : h) / 12 * Math.PI * 2, am = (m == null ? 10 : m) / 60 * Math.PI * 2;
    s += li('M0 0L' + (Math.sin(ah) * r * 0.5).toFixed(1) + ' ' + (-Math.cos(ah) * r * 0.5).toFixed(1), '#3a2a18', 2.2) + li('M0 0L' + (Math.sin(am) * r * 0.75).toFixed(1) + ' ' + (-Math.cos(am) * r * 0.75).toFixed(1), '#3a2a18', 1.5) + ci(0, 0, 1.8, '#3a2a18');
    return g(at(x, y), s);
  }
  function clessidra(P, x, y, s, dentro) {
    var vetro = '#dff2ff';
    var t = rect(-22, -42, 44, 5, '#7a5230', ' rx="2"') + rect(-22, 37, 44, 5, '#7a5230', ' rx="2"') + rect(-20, -38, 3, 76, '#8f6338') + rect(17, -38, 3, 76, '#8f6338');
    var v = pa('M-15 -37L15 -37Q15 -10 2 0Q15 10 15 37L-15 37Q-15 10 -2 0Q-15 -10 -15 -37Z', vetro, op(0.45)) + li('M-15 -37L15 -37Q15 -10 2 0Q15 10 15 37L-15 37Q-15 10 -2 0Q-15 -10 -15 -37Z', '#ffffff', 1.2, op(0.7));
    return g(at(x, y, s), (dentro || '') + v + t);
  }
  function lanterna(P, x, y, s, luce) {
    luce = luce || '#ffd36b';
    return g(at(x, y, s), alone(P, 0, 0, 34, luce, 0.55) + li('M-6 -20Q0 -28 6 -20', '#2a2a2a', 1.6) + rect(-9, -18, 18, 4, '#2f2f38') + rect(-8, -14, 16, 22, luce, op(0.95)) + li('M-8 -14L-8 8M0 -14L0 8M8 -14L8 8', '#2f2f38', 1.4) + rect(-10, 8, 20, 4, '#2f2f38'));
  }
  function candela(P, x, y, s) {
    return g(at(x, y, s), alone(P, 0, -26, 40, '#ffcf70', 0.5) + rect(-7, -18, 14, 30, '#f3ecdc', ' rx="2"') + pa('M-7 -16q3 4 0 8', '#e6dcc6') + pa('M0 -34Q6 -26 0 -20Q-6 -26 0 -34Z', '#ffb347') + pa('M0 -30Q3 -25 0 -22Q-3 -25 0 -30Z', '#fff2b0') + el(0, 12, 12, 3, '#cdbf9f'));
  }
  function libro(P, x, y, s, col) {
    col = col || '#f7f0de';
    return g(at(x, y, s), pa('M0 0Q-18 -8 -40 -4L-40 18Q-18 14 0 22Z', col) + pa('M0 0Q18 -8 40 -4L40 18Q18 14 0 22Z', '#efe5cc') + li('M0 0L0 22', '#b7a888', 1) +
      li('M-34 2Q-18 -2 -6 4M-34 8Q-18 4 -6 10M6 4Q18 -2 34 2M6 10Q18 4 34 8', '#b7a888', 0.9) + pa('M-42 -4L-42 20Q-20 16 0 24Q20 16 42 20L42 -4', 'none', ' stroke="#7a5230" stroke-width="2"'));
  }
  function gabbia(P, x, y, s, col, dentro, aperta) {
    col = col || '#d9b45a';
    var sbarre = '';
    for (var i = -3; i <= 3; i++) sbarre += li('M' + (i * 8) + ' 30Q' + (i * 8 * 1.05) + ' -18 ' + (i * 2.5) + ' -30', col, 1.6);
    return g(at(x, y, s), (dentro || '') + sbarre + li('M-28 30L28 30', col, 4) + li('M-26 0Q0 4 26 0', col, 1.4) + li('M0 -30L0 -38', col, 2) + ci(0, -42, 4, 'none', ' stroke="' + col + '" stroke-width="2"') +
      (aperta ? pa('M8 6L26 -2L26 24L8 28Z', 'none', ' stroke="' + col + '" stroke-width="1.6"') : ''));
  }
  function mongolfiera(P, x, y, s, c1, c2) {
    return g(at(x, y, s), pa('M0 -40C26 -40 34 -14 22 6L8 22L-8 22L-22 6C-34 -14 -26 -40 0 -40Z', c1) + pa('M0 -40C10 -40 14 -14 9 6L4 22L-4 22L-9 6C-14 -14 -10 -40 0 -40Z', c2) +
      li('M-8 22L-6 34M8 22L6 34', '#5a4a3a', 1.1) + rect(-7, 33, 14, 9, '#8a5a32', ' rx="2"'));
  }
  function barchetta(x, y, s, col) { return g(at(x, y, s), pa('M-22 0L22 0L14 10L-14 10Z', col || '#f4f1ea') + pa('M-6 0L4 -22L10 0Z', col || '#ffffff') + pa('M4 -22L10 0L18 0Z', '#dcd6c8')); }
  function veliero(x, y, s, scafo, vele) {
    return g(at(x, y, s), pa('M-30 0L30 0L22 12L-24 12Z', scafo || '#6b3f24') + li('M0 0L0 -46', '#4a2c18', 2) + li('M-14 0L-14 -30', '#4a2c18', 1.6) +
      pa('M2 -44Q20 -30 2 -6Z', vele || '#f4ecd8') + pa('M-12 -28Q2 -18 -12 -4Z', vele || '#f4ecd8') + pa('M0 -46L10 -42L0 -38Z', '#d64545'));
  }
  function faro(P, x, y, s, fascio) {
    var b = fascio ? pa('M0 -64L' + fascio + ' -84L' + fascio + ' -44Z', P.lin([['#fff4c2', 0, 0.85], ['#fff4c2', 1, 0]], 0, 0, 1, 0)) : '';
    return g(at(x, y, s), b + pa('M-12 0L-8 -56L8 -56L12 0Z', '#f4efe6') + pa('M-10.6 -18L10.6 -18L10 -30L-10 -30Z', '#d64545') + pa('M-9.4 -42L9.4 -42L8.8 -50L-8.8 -50Z', '#d64545') +
      rect(-10, -62, 20, 6, '#2f3442') + rect(-6, -70, 12, 8, '#ffe9a0') + pa('M-8 -70L0 -78L8 -70Z', '#2f3442') + alone(P, 0, -66, 18, '#fff1b0', 0.7));
  }
  function casetta(x, y, s, muro, tetto, luce) {
    return g(at(x, y, s), rect(-14, -18, 28, 18, muro || '#e9d8b8') + pa('M-17 -18L0 -32L17 -18Z', tetto || '#a6443a') + rect(-4, -9, 8, 9, '#5b3a29') + rect(5, -14, 6, 6, luce || '#ffe08a') + rect(-11, -14, 5, 5, luce || '#ffe08a'));
  }
  function torre(x, y, s, muro, tetto, luce) {
    return g(at(x, y, s), rect(-10, -90, 20, 90, muro || '#cdbfae') + pa('M-14 -90L0 -118L14 -90Z', tetto || '#5a3d7a') + rect(-3.5, -78, 7, 10, luce || '#ffd770', ' rx="3.5"') +
      li('M-10 -60L10 -60M-10 -30L10 -30', '#00000022', 1));
  }
  function albero(P, x, y, s, chioma, tronco) {
    chioma = chioma || '#3f8a5a';
    return g(at(x, y, s), pa('M-4 0L-3 -34L3 -34L4 0Z', tronco || '#6b4a32') + ci(0, -50, 22, chioma) + ci(-16, -38, 15, chioma) + ci(16, -38, 15, chioma) + ci(-8, -62, 13, chioma, op(0.9)) + ci(10, -60, 12, chioma) +
      ci(-6, -54, 6, '#ffffff', op(0.12)));
  }
  function alberoSpoglio(x, y, s, col) {
    col = col || '#3a2a22';
    return g(at(x, y, s), pa('M-4 0L-2 -40L2 -40L4 0Z', col) + li('M0 -38L-18 -58M-10 -48L-12 -62M0 -40L4 -66M2 -54L14 -64M0 -36L20 -50M12 -44L24 -44', col, 2.4));
  }
  function fiore(x, y, s, col) { return g(at(x, y, s), ci(-4, 0, 3.6, col) + ci(4, 0, 3.6, col) + ci(0, -4, 3.6, col) + ci(0, 4, 3.6, col) + ci(0, 0, 2.4, '#fff2b0')); }
  function fungo(x, y, s, cappello, gambo) {
    return g(at(x, y, s), rect(-6, -20, 12, 20, gambo || '#f2e8d5', ' rx="4"') + pa('M-26 -18Q-24 -44 0 -46Q24 -44 26 -18Z', cappello || '#c8433a') + ci(-12, -30, 4, '#fff6e8') + ci(4, -38, 3.4, '#fff6e8') + ci(14, -26, 3, '#fff6e8'));
  }
  function ombrello(x, y, s, col, r) {
    return g(at(x, y, s, r), pa('M-26 0Q-26 -26 0 -28Q26 -26 26 0Q19 -6 13 0Q6 -6 0 0Q-6 -6 -13 0Q-19 -6 -26 0Z', col || '#d64545') + li('M0 -28L0 22Q0 27 -5 27', '#2b2b2b', 2));
  }
  function tazza(x, y, s, col) { return g(at(x, y, s), el(0, 2, 22, 4, '#e9e2d4') + pa('M-14 -16L14 -16L11 0L-11 0Z', col || '#f7f3ea') + li('M14 -12Q22 -12 20 -5Q18 0 12 -3', col || '#f7f3ea', 2.4) + el(0, -16, 14, 3, '#7a4b2a')); }
  function sedia(x, y, s, col) { col = col || '#8a5a3c'; return g(at(x, y, s), rect(-12, -24, 24, 4, col) + rect(-12, -50, 3, 50, col) + rect(9, -24, 3, 24, col) + rect(-12, -50, 3, 26, col) + rect(-11, -48, 20, 3, col) + rect(-11, -40, 20, 3, col) + rect(-9, -24, 3, 24, col)); }
  function corona(x, y, s, col, r) { return g(at(x, y, s, r), pa('M-18 6L-20 -12L-9 -3L0 -16L9 -3L20 -12L18 6Z', col || '#f2c14e') + rect(-18, 4, 36, 5, '#d9a63a') + ci(0, -16, 2.4, '#e24a4a') + ci(-20, -12, 2, '#4a90e2') + ci(20, -12, 2, '#4a90e2')); }
  function busta(x, y, s, r, col) { return g(at(x, y, s, r), rect(-14, -9, 28, 18, col || '#f7f1e3', ' rx="1.5"') + li('M-14 -9L0 2L14 -9', '#c8bba0', 1.3) + ci(0, 2, 2.2, '#c0392b')); }
  function uovo(P, x, y, s, col, crepa) {
    return g(at(x, y, s), el(0, 0, 30, 40, P.lin([col || '#f6efe2', '#d9cdb8'])) + (crepa ? li('M-14 -14L-6 -6L-12 2L-2 8L-6 16', '#5a4a3a', 1.6) + alone(P, -8, 0, 26, '#fff1b0', 0.8) : '') + el(-10, -16, 6, 10, '#ffffff', op(0.35)));
  }
  function nido(x, y, s) { return g(at(x, y, s), el(0, 0, 30, 10, '#7a5636') + li('M-28 -2Q-10 6 12 -4M-24 4Q0 10 26 2M-20 -6Q2 2 24 -6', '#5a3c22', 1.6) + li('M-30 -4Q-34 -10 -26 -12M28 -6Q34 -12 30 -14', '#5a3c22', 1.4)); }
  function bottiglia(P, x, y, s, r, dentro) {
    return g(at(x, y, s, r), (dentro || '') + pa('M-10 -30L-10 -40L10 -40L10 -30Q22 -24 22 -8L22 34Q22 40 16 40L-16 40Q-22 40 -22 34L-22 -8Q-22 -24 -10 -30Z', '#bfe9e1', op(0.35)) +
      li('M-10 -30L-10 -40L10 -40L10 -30Q22 -24 22 -8L22 34Q22 40 16 40L-16 40Q-22 40 -22 34L-22 -8Q-22 -24 -10 -30Z', '#e9fff9', 1.6, op(0.8)) + rect(-9, -48, 18, 9, '#9a6a3c', ' rx="2"') + el(-12, -2, 3, 14, '#ffffff', op(0.35)));
  }
  function valigia(x, y, s, col) { return g(at(x, y, s), rect(-30, -22, 60, 40, col || '#a5552f', ' rx="5"') + rect(-10, -30, 20, 9, 'none', ' stroke="#5a2e18" stroke-width="3" rx="3"') + rect(-30, -6, 60, 3, '#7a3a1f') + rect(-22, -22, 4, 40, '#c9763f') + rect(18, -22, 4, 40, '#c9763f')); }
  function piuma(x, y, s, r, col) { return g(at(x, y, s, r), pa('M0 40Q-4 0 0 -40Q14 -20 10 6Q8 24 0 40Z', col || '#f4efe6') + pa('M0 40Q-4 0 0 -40Q-14 -16 -10 8Q-6 26 0 40Z', '#e2dbcd') + li('M0 46L0 -36', '#b9ad96', 1.2)); }
  function treno(x, y, s, col) {
    col = col || '#c0392b';
    var v = function (dx) { return rect(dx, -14, 30, 16, '#2f3a56', ' rx="2"') + rect(dx + 4, -10, 6, 5, '#ffe08a') + rect(dx + 13, -10, 6, 5, '#ffe08a') + rect(dx + 22, -10, 5, 5, '#ffe08a') + ci(dx + 7, 3, 3.4, '#1a1a1a') + ci(dx + 23, 3, 3.4, '#1a1a1a'); };
    return g(at(x, y, s), rect(-30, -18, 28, 20, col, ' rx="2"') + rect(-26, -30, 10, 12, col) + rect(-14, -24, 10, 7, '#ffe08a') + ci(-24, 3, 4.6, '#1a1a1a') + ci(-10, 3, 4.6, '#1a1a1a') + pa('M-30 2L-38 2L-30 -6Z', '#555') + v(0) + v(32) + v(64) +
      nuvola(-22, -40, 0.35, '#ffffff', 0.8) + nuvola(-34, -54, 0.28, '#ffffff', 0.6));
  }
  function razzo(x, y, s, r, col) { return g(at(x, y, s, r), pa('M0 -30Q12 -14 10 14L-10 14Q-12 -14 0 -30Z', col || '#f4f1ea') + ci(0, -6, 5, '#7fc4e8') + pa('M-10 4L-18 18L-10 14Z', '#d64545') + pa('M10 4L18 18L10 14Z', '#d64545') + pa('M-6 14L0 30L6 14Z', '#ffb347')); }
  function finestra(P, x, y, w, h, dentro, col) {
    var c = P.clip(rect(x - w / 2, y - h / 2, w, h));
    return g('translate(0 0)', dentro, c) + rect(x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 'none', ' stroke="' + (col || '#f4ead6') + '" stroke-width="6"') + li('M' + x + ' ' + (y - h / 2) + 'L' + x + ' ' + (y + h / 2) + 'M' + (x - w / 2) + ' ' + y + 'L' + (x + w / 2) + ' ' + y, col || '#f4ead6', 3);
  }
  function specchio(P, x, y, rx, ry, dentro, col) {
    var c = P.clip(el(x, y, rx, ry));
    return g('translate(0 0)', dentro, c) + el(x, y, rx + 4, ry + 4, 'none', ' stroke="' + (col || '#d9b45a') + '" stroke-width="7"') + el(x - rx * 0.4, y - ry * 0.4, rx * 0.15, ry * 0.3, '#ffffff', op(0.25));
  }

  function maschera(x, y, s, col, triste, r) {
    col = col || '#f4ead6';
    var bocca = triste ? li('M-10 12Q0 4 10 12', '#3a2a3a', 2.4) : li('M-10 6Q0 16 10 6', '#3a2a3a', 2.4);
    var occhi = triste ? pa('M-14 -6Q-8 -10 -3 -5Q-8 -2 -14 -6Z', '#3a2a3a') + pa('M14 -6Q8 -10 3 -5Q8 -2 14 -6Z', '#3a2a3a') : pa('M-14 -4Q-8 -10 -3 -4Q-8 -6 -14 -4Z', '#3a2a3a') + pa('M14 -4Q8 -10 3 -4Q8 -6 14 -4Z', '#3a2a3a');
    return g(at(x, y, s, r), pa('M-22 -16Q-22 -30 0 -30Q22 -30 22 -16Q24 14 0 30Q-24 14 -22 -16Z', col) + occhi + bocca + ci(-14, 6, 4, '#e98a8a', op(0.4)) + ci(14, 6, 4, '#e98a8a', op(0.4)));
  }
  function reScacchi(x, y, s, col, bordo) {
    col = col || '#f4ead6';
    return g(at(x, y, s), pa('M-16 0L16 0L14 -6L-14 -6Z', col) + pa('M-10 -6Q-12 -22 -6 -34L6 -34Q12 -22 10 -6Z', col) + rect(-11, -38, 22, 5, col, ' rx="2"') + pa('M-8 -38Q-10 -48 0 -50Q10 -48 8 -38Z', col) +
      rect(-1.5, -60, 3, 10, col) + rect(-5, -56, 10, 3, col) + (bordo ? li('M-16 0L16 0L14 -6L-14 -6Z', bordo, 1) : ''));
  }
  function telescopio(x, y, s, r) { return g(at(x, y, s, r), rect(-30, -6, 44, 12, '#b07a3a', ' rx="2"') + rect(12, -8, 16, 16, '#8a5a2a', ' rx="2"') + rect(-36, -4, 8, 8, '#d9a65a') + li('M-4 6L-14 34M-4 6L6 34M-4 6L-4 34', '#5a3a22', 2)); }
  function bussola(P, x, y, s, ago) {
    return g(at(x, y, s), ci(0, 0, 30, '#c99a4a') + ci(0, 0, 25, '#f6efe0') + li('M0 -22L0 -17M0 17L0 22M-22 0L-17 0M17 0L22 0', '#5a4a3a', 2) + (ago || pa('M0 -18L4 0L0 18L-4 0Z', '#d64545')) + ci(0, 0, 2.4, '#3a2a1a'));
  }
  function cuore(x, y, s, col) { return g(at(x, y, s), pa('M0 8Q-14 -2 -10 -10Q-6 -16 0 -9Q6 -16 10 -10Q14 -2 0 8Z', col || '#e2475a')); }
  function stella(x, y, r, col, ex) {
    var d = '';
    for (var i = 0; i < 10; i++) { var an = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (x + Math.cos(an) * rr).toFixed(1) + ' ' + (y + Math.sin(an) * rr).toFixed(1); }
    return pa(d + 'Z', col || '#ffd86b', ex);
  }
  function mano(x, y, s, col, r) {   // una mano aperta verso l'alto
    col = col || '#f1c7a5';
    return g(at(x, y, s, r), pa('M-14 30L-16 4Q-22 -6 -20 -10Q-16 -12 -12 -4L-12 -22Q-12 -26 -8 -26Q-4 -26 -4 -22L-4 -26Q-4 -30 0 -30Q4 -30 4 -26L4 -24Q4 -28 8 -28Q12 -28 12 -24L12 -18Q12 -22 15 -22Q18 -22 18 -18L18 8Q18 22 12 30Z', col));
  }
  function arcobaleno(x, y, r, spess, o) {
    var cols = ['#e5484d', '#f2943d', '#f2c94c', '#5fbf6a', '#4a90e2', '#8a5ad6'], s = '';
    cols.forEach(function (c, i) { var rr = r - i * spess; s += pa('M' + (x - rr) + ' ' + y + 'A' + rr + ' ' + rr + ' 0 0 1 ' + (x + rr) + ' ' + y, 'none', ' stroke="' + c + '" stroke-width="' + spess + '"' + (o ? ' opacity="' + o + '"' : '')); });
    return s;
  }
  function isola(P, x, y, s, prato2, roccia) {   // isola sospesa: prato sopra, roccia a punta sotto
    return g(at(x, y, s), pa('M-40 0Q-30 30 -10 46Q0 60 6 44Q24 30 40 0Z', roccia || '#8a7a6a') + pa('M-40 0Q-30 6 -20 4L-10 18L0 6L14 20L24 4Q34 6 40 0Z', '#6b5a4a', op(0.6)) + el(0, 0, 41, 8, prato2 || '#6fbf6a'));
  }
  function occhio(x, y, s, iride) { return g(at(x, y, s), pa('M-30 0Q0 -22 30 0Q0 22 -30 0Z', '#f6f2ea') + ci(0, 0, 11, iride || '#4a90e2') + ci(0, 0, 5, '#10131f') + ci(-3, -3, 2.2, '#ffffff')); }
  function bolla(P, x, y, r) { return ci(x, y, r, P.rad([['#ffffff', 0, 0.05], ['#bfe9ff', 0.85, 0.25], ['#ffffff', 1, 0.7]])) + el(x - r * 0.4, y - r * 0.45, r * 0.22, r * 0.12, '#ffffff', op(0.7) + ' transform="rotate(-35 ' + (x - r * 0.4) + ' ' + (y - r * 0.45) + ')"'); }

  /* ---------- creature ---------- */
  function pesce(x, y, s, col, r, occhio) {
    return g(at(x, y, s, r), pa('M-16 0Q-4 -11 10 -5L20 -12L18 0L20 12L10 5Q-4 11 -16 0Z', col || '#f08c3a') + pa('M-2 -7Q2 -13 8 -6', col || '#f08c3a') + ci(-9, -2, 1.8, occhio || '#1a1a1a') + li('M-4 -5Q-1 0 -4 5', '#00000033', 1.2));
  }
  function balena(x, y, s, col, pancia) {
    col = col || '#4b5d8a';
    return g(at(x, y, s), pa('M-60 4Q-58 -26 -20 -28Q30 -30 52 -8L70 -26L66 -2L76 14L50 6Q20 24 -30 20Q-60 18 -60 4Z', col) + pa('M-56 8Q-30 22 10 16Q30 12 44 4Q20 16 -20 18Q-48 18 -56 8Z', pancia || '#c9d6ea') +
      ci(-38, -6, 2.6, '#10162a') + li('M-50 12Q-40 16 -28 14', '#00000033', 1.2) + li('M-30 -30Q-34 -42 -28 -48M-30 -30Q-24 -42 -20 -44', '#d7ecff', 1.6, op(0.8)));
  }
  function uccello(x, y, s, col, r) { return g(at(x, y, s, r), li('M-10 0Q-5 -6 0 0Q5 -6 10 0', col || '#2b2b33', 2.2)); }
  function uccellino(x, y, s, col, r) { return g(at(x, y, s, r), el(0, 0, 9, 6, col || '#e9a23b') + ci(7, -4, 4.4, col || '#e9a23b') + pa('M11 -4L15 -3L11 -2Z', '#f6c14e') + ci(8.4, -5, 0.9, '#1a1a1a') + pa('M-8 -2L-16 -6L-14 2Z', col || '#e9a23b') + pa('M-2 -2Q2 -10 6 -2Z', '#00000022')); }
  function gufo(x, y, s, col) {
    col = col || '#8a6a4a';
    return g(at(x, y, s), el(0, 0, 16, 22, col) + pa('M-14 -14L-12 -26L-4 -18Z', col) + pa('M14 -14L12 -26L4 -18Z', col) + ci(-6, -8, 6.4, '#f6ecd0') + ci(6, -8, 6.4, '#f6ecd0') + ci(-6, -8, 3, '#2a1a0a') + ci(6, -8, 3, '#2a1a0a') +
      pa('M-2 -2L2 -2L0 3Z', '#e9a23b') + el(0, 10, 9, 9, '#c9a77e') + li('M-6 21L-6 25M6 21L6 25', '#e9a23b', 1.6));
  }
  function gatto(x, y, s, col) {   // seduto, di spalle o di profilo
    col = col || '#1d1d2a';
    return g(at(x, y, s), pa('M-14 0Q-18 -20 -8 -30L-10 -42L-2 -34Q2 -36 6 -34L12 -42L12 -28Q20 -18 14 0Z', col) + pa('M14 -2Q30 -2 28 -16Q26 -24 32 -26', 'none', ' stroke="' + col + '" stroke-width="4" stroke-linecap="round"'));
  }
  function volpe(x, y, s, col) {
    col = col || '#e07a3a';
    return g(at(x, y, s), pa('M-20 0Q-24 -14 -12 -20L8 -20Q14 -30 12 -38L18 -32L22 -38L24 -28Q30 -24 26 -18L18 -16Q16 -6 12 0Z', col) + pa('M-20 -6Q-40 -10 -38 -26Q-32 -14 -20 -14Z', col) + pa('M-38 -26Q-36 -20 -31 -18L-34 -24Z', '#f6efe6') +
      ci(20, -26, 1.4, '#1a1a1a') + pa('M26 -18L30 -18L28 -16Z', '#1a1a1a') + rect(-16, -2, 3, 4, '#3a2a22') + rect(6, -2, 3, 4, '#3a2a22'));
  }
  function coniglio(x, y, s, col) { col = col || '#f2ede4'; return g(at(x, y, s), el(0, 0, 14, 11, col) + ci(10, -10, 7, col) + el(8, -24, 2.6, 9, col, ' transform="rotate(-10 8 -24)"') + el(13, -23, 2.6, 9, col, ' transform="rotate(12 13 -23)"') + ci(-13, 2, 4, '#ffffff') + ci(13, -11, 1.2, '#1a1a1a')); }
  function lumaca(x, y, s, corpo, guscio) {
    return g(at(x, y, s), pa('M-30 0Q-30 -8 -18 -8L20 -8Q34 -8 34 -20L36 -30M30 -20L28 -30', 'none', ' stroke="' + (corpo || '#c9b48a') + '" stroke-width="3" stroke-linecap="round"') + pa('M-30 0L28 0Q34 -2 34 -10Q30 -8 24 -8L-18 -8Q-30 -8 -30 0Z', corpo || '#c9b48a') +
      ci(-2, -24, 20, guscio || '#b0603a') + li('M-2 -24m-14 0a14 14 0 1 1 14 14a9 9 0 1 1 -9 -9a5 5 0 1 1 5 5', '#7a3a22', 2));
  }
  function tartaruga(x, y, s, guscio) {
    return g(at(x, y, s), el(-26, -4, 9, 6, '#7aa36a') + el(-14, 4, 6, 4, '#7aa36a') + el(14, 4, 6, 4, '#7aa36a') + pa('M-22 0Q-22 -26 0 -28Q22 -26 22 0Z', guscio || '#6a8a4a') +
      li('M-12 -2L-8 -14L8 -14L12 -2M-8 -14L-4 -24M8 -14L4 -24', '#4a6a32', 1.6) + ci(-30, -6, 1.2, '#1a1a1a'));
  }
  function medusa(P, x, y, s, col) {
    col = col || '#e6a9f0';
    var t = '';
    for (var i = -2; i <= 2; i++) t += li('M' + (i * 7) + ' 0q' + (i % 2 ? 6 : -6) + ' 12 0 24t0 22', col, 1.8, op(0.8));
    return g(at(x, y, s), alone(P, 0, -6, 46, col, 0.45) + t + pa('M-22 0Q-22 -26 0 -28Q22 -26 22 0Q16 4 11 0Q5 4 0 0Q-5 4 -11 0Q-16 4 -22 0Z', col) + el(-8, -16, 5, 7, '#ffffff', op(0.4)));
  }
  function polpo(x, y, s, col) {
    col = col || '#d9636b';
    var t = '';
    for (var i = 0; i < 8; i++) { var an = -Math.PI * 0.95 + i * Math.PI * 0.27, dx = Math.cos(an) * 34, dy = 26 + Math.sin(an) * 8; t += li('M' + (i * 4 - 14) + ' 8Q' + (dx * 0.6).toFixed(1) + ' ' + (dy * 0.8).toFixed(1) + ' ' + dx.toFixed(1) + ' ' + (dy + 10 * (i % 2)).toFixed(1), col, 5); }
    return g(at(x, y, s), t + el(0, -8, 20, 22, col) + ci(-7, -6, 3.4, '#ffffff') + ci(7, -6, 3.4, '#ffffff') + ci(-7, -5, 1.6, '#1a1a1a') + ci(7, -5, 1.6, '#1a1a1a'));
  }
  function farfalla(x, y, s, c1, c2, r) { return g(at(x, y, s, r), el(-7, -5, 7, 9, c1 || '#f2a65a', ' transform="rotate(-25 -7 -5)"') + el(7, -5, 7, 9, c1 || '#f2a65a', ' transform="rotate(25 7 -5)"') + el(-5, 6, 5, 6, c2 || '#e86f5a') + el(5, 6, 5, 6, c2 || '#e86f5a') + rect(-1, -9, 2, 18, '#2b2b2b', ' rx="1"')); }
  function cervo(x, y, s, col, corna) {
    col = col || '#a06a42';
    return g(at(x, y, s), pa('M-22 0L-20 -26Q-18 -34 -4 -34L14 -34Q18 -46 22 -52L28 -50Q26 -40 24 -32L30 -28L28 -24L20 -24Q18 -14 18 0L14 0L14 -18L-14 -18L-16 0Z', col) +
      (corna || li('M22 -52L18 -66M20 -58L12 -64M26 -52L30 -66M28 -58L36 -62', '#6b4a32', 2)) + ci(24, -40, 1.2, '#1a1a1a'));
  }
  function elefante(x, y, s, col) { col = col || '#8e95a8'; return g(at(x, y, s), pa('M-30 0L-28 -30Q-26 -44 -6 -44Q14 -46 22 -34Q30 -30 30 -16Q30 -6 26 6Q24 10 22 6L22 -10Q20 -14 16 -10L14 0L8 0L8 -16L-12 -16L-12 0L-18 0L-18 -14Q-26 -10 -24 0Z', col) + el(4, -30, 10, 12, '#7a8194') + ci(16, -34, 1.6, '#1a1a1a')); }
  function lupo(x, y, s, col) { col = col || '#3a4060'; return g(at(x, y, s), pa('M-26 0Q-30 -16 -16 -22L0 -24Q6 -34 10 -44L14 -40L16 -48L20 -40Q22 -32 20 -26Q14 -20 8 -16L10 0L4 0L2 -12L-12 -12L-14 0L-20 0Z M-24 -14Q-40 -10 -40 -2Q-34 -6 -26 -6Z', col)); }
  function orso(x, y, s, col) { col = col || '#6b4a3a'; return g(at(x, y, s), el(0, 0, 34, 20, col) + ci(30, -8, 13, col) + ci(26, -20, 4.6, col) + ci(36, -18, 4.2, col) + el(40, -6, 5, 4, '#c9a07e') + li('M28 -10Q31 -8 34 -10', '#1a1a1a', 1.4)); }
  function ape(x, y, s, r) { return g(at(x, y, s, r), el(-3, -7, 5, 4, '#e9f4ff', op(0.8)) + el(3, -7, 5, 4, '#e9f4ff', op(0.8)) + el(0, 0, 7, 5, '#f2c14e') + rect(-2, -5, 2, 10, '#2b2b2b') + rect(2.5, -4.5, 2, 9, '#2b2b2b') + ci(7, -1, 2.6, '#2b2b2b')); }
  function formica(x, y, s, r) { return g(at(x, y, s, r), ci(-6, 0, 3, '#2b2b2b') + ci(0, 0, 2.2, '#2b2b2b') + el(6, 0, 4, 3, '#2b2b2b') + li('M-2 0L-5 5M0 0L0 5M2 0L4 5M-2 0L-5 -4M2 0L5 -4', '#2b2b2b', 0.9)); }

  /* ---------- persone (sagome senza volto) ---------- */
  function bimbo(x, y, s, vest, pelle, r) {
    return g(at(x, y, s, r), ci(0, -38, 7, pelle || '#f1c7a5') + pa('M-8 -30Q0 -33 8 -30L10 -10L-10 -10Z', vest || '#d64545') + rect(-7, -10, 5, 10, '#3a3f5c') + rect(2, -10, 5, 10, '#3a3f5c') + li('M-8 -27L-14 -16M8 -27L14 -16', pelle || '#f1c7a5', 3));
  }
  function figura(x, y, s, col, cappello, r) {   // una persona adulta in controluce
    col = col || '#1d1f33';
    return g(at(x, y, s, r), ci(0, -52, 6.5, col) + pa('M-9 -44Q0 -47 9 -44L11 -16L6 0L2 0L1 -14L-1 -14L-2 0L-6 0L-11 -16Z', col) + (cappello ? rect(-8, -61, 16, 2.6, col) + rect(-5, -67, 10, 7, col) : ''));
  }

  /* ---------- le 84 carte ---------- */
  // Ogni carta: parole nascoste per i bot (le prime sono le cose che si vedono, poi gli umori) e il disegno.
  var C = {};
  function carta(id, parole, fn) { C[id] = { parole: parole, fn: fn }; }

  carta(1, ['porta', 'mare', 'tramonto', 'soglia', 'viaggio', 'passaggio', 'mistero', 'altrove'], function (P) {
    return cielo(P, 'crepuscolo') + sole(P, 150, 168, 14, '#ffcf7a') + mare(P, 182, '#3b4a8a', '#1b2150') + riflesso(150, 190, 22, 3, '#ffcf7a') +
      porta(P, 92, 214, 1.25, { aperta: true }) + riflesso(92, 222, 30, 4, '#ffe7a3') + uccello(60, 80, 0.8, '#2b2240') + uccello(76, 92, 0.6, '#2b2240');
  });
  carta(2, ['scala', 'luna', 'notte', 'salita', 'sogno', 'desiderio', 'ambizione', 'cielo'], function (P) {
    return cielo(P, 'notte') + stelle(P, 60, 220) + luna(P, 150, 58, 26, true) + colline(P, 262, '#151a3d', 14) + scala(40, 262, 136, 86, 22, '#efe3c8', '#b9a77d') + figura(44, 258, 0.38, '#0d1026');
  });
  carta(3, ['pesce', 'gabbia', 'prigione', 'acqua', 'libertà', 'assurdo', 'casa', 'rosso'], function (P) {
    return cielo(P, 'rosa') + nuvola(40, 70, 0.9, '#ffffff', 0.45) + nuvola(160, 120, 0.7, '#ffffff', 0.35) +
      gabbia(P, 100, 170, 1.9, '#d9b45a', pesce(0, 6, 1.2, '#f2703a', -8) + ci(10, -10, 2, '#ffffff', op(0.7)) + ci(14, -18, 1.4, '#ffffff', op(0.6))) + rect(-2, 240, 204, 62, '#5b4a8a', op(0.5));
  });
  carta(4, ['balena', 'città', 'volo', 'notte', 'gigante', 'meraviglia', 'sogno', 'tetti'], function (P) {
    return cielo(P, 'notte') + stelle(P, 50, 160) + luna(P, 40, 50, 14) + balena(108, 112, 1.25, '#5d7bb0', '#d6e4f5') + citta(P, 262, '#10142e', '#ffd770', 70);
  });
  carta(5, ['mongolfiera', 'nuvole', 'viaggio', 'cielo', 'avventura', 'leggerezza', 'altezza', 'libertà'], function (P) {
    return cielo(P, 'alba') + nuvola(40, 210, 1.3, '#ffffff', 0.85) + nuvola(150, 230, 1.6, '#ffffff', 0.9) + nuvola(110, 260, 1.8, '#fff6f0') + nuvola(30, 270, 1.4, '#fff6f0') +
      mongolfiera(P, 104, 120, 1.4, '#e05a4f', '#f5c26b') + lanterna(P, 104, 176, 0.35) + uccello(150, 70, 0.7, '#5a4a6a');
  });
  carta(6, ['albero', 'chiavi', 'segreto', 'scelta', 'mistero', 'soluzione', 'casa', 'autunno'], function (P) {
    var s = cielo(P, 'oro') + prato(P, 250, '#c9a35a', '#a37f3a') + alberoSpoglio(100, 252, 2.4, '#4a3426');
    var r = P.rnd, punti = [[62, 132], [84, 110], [118, 104], [140, 128], [100, 146], [56, 172], [148, 162], [124, 176]];
    punti.forEach(function (p) { s += li('M' + p[0] + ' ' + (p[1] - 10) + 'L' + p[0] + ' ' + p[1], '#4a3426', 1) + chiave(p[0], p[1] + 6, 0.85, ['#e9c46a', '#d9a63a', '#f2d48a'][Math.floor(r() * 3)], 90); });
    return s + chiave(150, 262, 0.6, '#d9a63a', 20);
  });
  carta(7, ['bambino', 'pesca', 'stelle', 'lago', 'barca', 'notte', 'pazienza', 'sogno'], function (P) {
    return cielo(P, 'notte') + stelle(P, 40, 140) + luna(P, 154, 54, 16, true) + mare(P, 170, '#1b2463', '#0a0f2e', 0) + stelle(P, 16, 60, '#fff6d8').replace(/cy="(\d+(\.\d+)?)"/g, function (m, y) { return 'cy="' + (300 - y * 1) + '"'; }) +
      barchetta(86, 172, 1.2, '#c9a77e') + bimbo(80, 172, 0.7, '#3d7fe0') + li('M86 146Q120 150 132 216', '#d9cfb8', 0.9) + scintilla(132, 220, 5, '#fff6d8');
  });
  carta(8, ['faro', 'nuvole', 'luce', 'guida', 'speranza', 'solitudine', 'notte', 'cielo'], function (P) {
    return cielo(P, 'lavanda') + stelle(P, 20, 100) + nuvola(40, 230, 1.6, '#f1eaf7') + nuvola(160, 240, 1.8, '#f1eaf7') + nuvola(100, 270, 2.2, '#ffffff') + nuvola(10, 280, 1.4, '#ffffff') + faro(P, 100, 236, 1.6, 120);
  });
  carta(9, ['orologio', 'nido', 'tempo', 'uovo', 'attesa', 'nascita', 'ramo', 'mattina'], function (P) {
    return cielo(P, 'giorno') + nuvola(150, 60, 0.9, '#ffffff', 0.8) + li('M-2 200Q60 186 120 200T210 190', '#6b4a32', 7) + li('M40 196L20 176M150 196L170 180', '#6b4a32', 3) + ci(20, 172, 6, '#5d9a5a') + ci(172, 176, 7, '#5d9a5a') +
      nido(100, 190, 1.6) + orologio(P, 100, 160, 24) + li('M112 132L120 124L128 132', '#9a8a6a', 1.5);
  });
  carta(10, ['lumaca', 'castello', 'casa', 'lentezza', 'viaggio', 'pazienza', 'peso', 'pioggia'], function (P) {
    return cielo(P, 'menta') + pioggia(P, 30, '#ffffff') + prato(P, 236, '#5d9a6a', '#3f7a52') + erba(P, 246, '#2f5a3a', 30) +
      lumaca(96, 236, 2, '#d9c49a', '#c8763f') + g(at(92, 160, 0.7), rect(-20, -20, 40, 30, '#d9cdb8') + rect(-26, -40, 12, 50, '#cfc2a8') + rect(14, -40, 12, 50, '#cfc2a8') + pa('M-28 -40L-20 -54L-12 -40Z', '#5a3d7a') + pa('M12 -40L20 -54L28 -40Z', '#5a3d7a') + rect(-5, -4, 10, 14, '#5b3a29'));
  });
  carta(11, ['ombrello', 'stelle', 'pioggia', 'protezione', 'notte', 'sogno', 'riparo', 'solitudine'], function (P) {
    var s = cielo(P, 'cosmo'), r = P.rnd;
    for (var i = 0; i < 26; i++) { var x = r() * 200, y = r() * 200; s += li('M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l-6 14', '#ffe9a8', 1.1, op(0.7)) + ci((x - 6).toFixed(1), (y + 14).toFixed(1), 1.6, '#fff6d8'); }
    return s + rect(-2, 244, 204, 60, '#170b32') + ombrello(100, 196, 1.6, '#3d7fe0', -6) + figura(100, 246, 0.85, '#0b0620') + ci(132, 244, 3, '#ffe9a8') + ci(66, 248, 2.4, '#ffe9a8');
  });
  carta(12, ['libro', 'fiume', 'storia', 'fantasia', 'foresta', 'lettura', 'mondo', 'leggere'], function (P) {
    var s = cielo(P, 'pesca') + rect(-2, 216, 204, 90, '#7a4b2a') + rect(-2, 216, 204, 6, '#5a3420');
    s += pa('M60 200Q80 150 100 120Q118 150 140 200Z', '#3f8a5a', op(0.95)) + albero(P, 76, 176, 0.5, '#2f6a44') + albero(P, 122, 170, 0.6, '#3f8a5a') + albero(P, 100, 150, 0.5, '#2f6a44');
    s += pa('M96 206Q98 170 104 150Q110 120 98 96', 'none', ' stroke="#7fc4e8" stroke-width="5" stroke-linecap="round"') + pa('M98 96Q90 80 96 64', 'none', ' stroke="#7fc4e8" stroke-width="3" stroke-linecap="round" opacity="0.7"');
    return s + libro(P, 100, 196, 2) + uccello(140, 84, 0.7, '#7a4b2a') + uccello(154, 72, 0.5, '#7a4b2a');
  });
  carta(13, ['finestra', 'deserto', 'mare', 'miraggio', 'desiderio', 'altrove', 'caldo', 'sete'], function (P) {
    var vista = rect(70, 120, 60, 76, P.lin(['#4fa3e0', '#c7ecff'])) + rect(70, 168, 60, 30, '#2b7bb9') + li('M74 178q6 -3 12 0t12 0M100 188q6 -3 12 0t12 0', '#ffffff', 1.2, op(0.6)) + barchetta(112, 170, 0.4);
    return cielo(P, 'sabbia') + sole(P, 160, 60, 16, '#fff0b8') + dune(P, 214, '#e5a967', '#d08c4a') + el(100, 222, 40, 5, '#a8682f', op(0.4)) + finestra(P, 100, 158, 60, 76, vista, '#f4ead6') + li('M100 196L100 222', '#f4ead6', 4);
  });
  carta(14, ['barca', 'carta', 'tempesta', 'coraggio', 'fragilità', 'mare', 'onda', 'pericolo'], function (P) {
    return cielo(P, 'tempesta') + pa('M60 20L50 60L62 58L52 96', 'none', ' stroke="#fff2b0" stroke-width="2.4" stroke-linejoin="round"') + pioggia(P, 40, '#aab6cc') +
      pa('M-2 200Q30 150 70 170Q100 186 96 210Q130 150 170 160Q200 170 202 190L202 302L-2 302Z', '#24406a') + pa('M-2 230Q40 210 80 230T160 226T202 230L202 302L-2 302Z', '#1a2d4d') +
      li('M60 170q8 -12 20 -6M150 162q10 -10 22 -2', '#e6eef8', 2.4, op(0.8)) + barchetta(100, 206, 0.9, '#f7f3ea');
  });
  carta(15, ['gatto', 'luna', 'tè', 'riflesso', 'calma', 'notte', 'curiosità', 'casa'], function (P) {
    var s = cielo(P, 'notte') + stelle(P, 30, 120) + luna(P, 150, 60, 18);
    s += rect(-2, 200, 204, 104, '#2a1f3a') + rect(-2, 200, 204, 5, '#3d2e52');
    s += tazza(80, 198, 2, '#f1ece2') + ci(80, 166, 6, '#fbf1c7', op(0.9)) + gatto(136, 200, 1.6, '#12101c');
    return s;
  });
  carta(16, ['specchio', 'inverno', 'estate', 'ricordo', 'riflesso', 'nostalgia', 'neve', 'prato'], function (P) {
    var estate = rect(50, 70, 100, 150, P.lin(['#7ec8f0', '#d8f1ff'])) + pa('M50 170Q100 150 150 170L150 230L50 230Z', '#6fbf6a') + sole(P, 120, 100, 10) + fiori(P, 60, 190, 8) + farfalla(80, 140, 0.8);
    function fiori(P2, x0, y0, n) { var t = '', r = P2.rnd; for (var i = 0; i < n; i++) t += ci((x0 + r() * 80).toFixed(1), (y0 + r() * 20).toFixed(1), 2.4, ['#f2c14e', '#e86f8a', '#ffffff'][i % 3]); return t; }
    return cielo(P, 'nebbia') + neve(P, 50) + prato(P, 240, '#f4f6fa', '#dfe5ee') + alberoSpoglio(30, 250, 1.4, '#5a5a6a') + alberoSpoglio(176, 246, 1.1, '#5a5a6a') +
      specchio(P, 100, 150, 46, 72, estate) + li('M88 222L80 246M112 222L120 246', '#d9b45a', 3);
  });

  carta(17, ['clessidra', 'tempo', 'deserto', 'viandante', 'attesa', 'sabbia', 'fine', 'cammino'], function (P) {
    var dentro = pa('M-15 10Q0 6 15 10L15 37L-15 37Z', '#e2b06a') + pa('M-6 -37L6 -37L2 -6L-2 -6Z', '#e2b06a', op(0.9)) + li('M0 -2L0 10', '#e2b06a', 1.2) + figura(-5, 26, 0.22, '#5a3a22') + sole(P, 8, -24, 3, '#fff2b8');
    return cielo(P, 'crepuscolo') + stelle(P, 30, 120) + rect(-2, 236, 204, 70, '#2b1f3a') + el(100, 240, 70, 8, '#1a1226', op(0.6)) + clessidra(P, 100, 160, 2.2, dentro);
  });
  carta(18, ['ponte', 'nebbia', 'vuoto', 'rischio', 'scelta', 'incompiuto', 'abisso', 'paura'], function (P) {
    var s = cielo(P, 'nebbia') + pa('M-2 300L-2 150Q20 140 40 150L46 300Z', '#5f677a') + pa('M200 300L200 120Q180 110 160 122L150 300Z', '#5f677a');
    s += pa('M30 150L118 150L114 156L30 156Z', '#7a5a42') + li('M36 150L36 136M56 150L56 136M76 150L76 136M96 150L96 136M114 150L114 136', '#7a5a42', 2) + li('M36 136L114 138', '#7a5a42', 1.6);
    s += rect(150, 118, 50, 6, '#7a5a42') + li('M156 118L156 104M176 118L176 104', '#7a5a42', 2) + figura(52, 150, 0.4, '#2b2f3e');
    return s + nebbia(P, 200, '#e2e5eb') + nebbia(P, 250, '#eef0f4') + uccello(150, 60, 0.7, '#5f677a');
  });
  carta(19, ['volpe', 'lanterna', 'bosco', 'neve', 'inverno', 'ricerca', 'notte', 'astuzia'], function (P) {
    var s = cielo(P, 'notte') + stelle(P, 30, 120);
    [[20, 210, 1.6], [60, 196, 1.2], [168, 206, 1.7], [140, 190, 1.1]].forEach(function (t) { s += g(at(t[0], t[1], t[2]), pa('M0 -60L-18 -10L-8 -10L-22 18L22 18L8 -10L18 -10Z', '#1f3a40') + pa('M0 -60L-12 -24L0 -30L12 -24Z', '#e9f1f7', op(0.8))); });
    return s + prato(P, 240, '#e9eff6', '#c9d4e2') + lanterna(P, 128, 226, 0.7) + volpe(92, 244, 1.5, '#e07a3a') + neve(P, 40);
  });
  carta(20, ['aquilone', 'pesce', 'cielo', 'vento', 'gioco', 'libertà', 'volo', 'filo'], function (P) {
    var s = cielo(P, 'giorno') + nuvola(40, 210, 1.2, '#ffffff', 0.9) + nuvola(160, 60, 1, '#ffffff', 0.8) + prato(P, 262, '#7cc36a', '#5aa04f') + bimbo(46, 268, 0.9, '#f2c14e');
    s += li('M56 236Q90 180 120 110', '#ffffff', 1, op(0.9)) + pesce(130, 96, 2.4, '#e2475a', -30) + li('M150 106q8 10 4 22q-4 10 4 20', '#e2475a', 1.6);
    return s + pesce(60, 80, 1, '#f2943d', -10) + pesce(90, 130, 0.8, '#4a90e2', 15) + pesce(170, 150, 0.9, '#f2c14e', 10);
  });
  carta(21, ['uovo', 'spiaggia', 'nascita', 'luce', 'attesa', 'mistero', 'inizio', 'mare'], function (P) {
    return cielo(P, 'alba') + mare(P, 168, '#7aa7c9', '#4f7fa8', 3) + pa('M-2 210Q80 196 202 214L202 302L-2 302Z', '#efd7aa') + li('M-2 214Q80 202 202 218', '#ffffff', 2, op(0.6)) +
      el(100, 248, 40, 7, '#c9a26a', op(0.5)) + uovo(P, 100, 214, 1.15, '#f6efe2', true) + g(at(150, 262, 0.6), pa('M0 0Q-6 -10 0 -16Q6 -10 0 0Z', '#e98a6a'));
  });
  carta(22, ['re', 'scacchi', 'solitudine', 'potere', 'strategia', 'vuoto', 'gioco', 'orizzonte'], function (P) {
    return cielo(P, 'pesca') + scacchiera(P, 170, '#f3e9d6', '#3a2f4a') + el(100, 232, 26, 6, '#00000044') + reScacchi(100, 232, 1.9, '#2a2236', '#00000000') + sole(P, 40, 120, 10, '#fff1d0');
  });
  carta(23, ['gufo', 'libro', 'saggezza', 'notte', 'studio', 'luna', 'occhiali', 'ramo'], function (P) {
    return cielo(P, 'notte') + stelle(P, 50, 200) + luna(P, 150, 70, 24) + li('M-2 220Q70 210 120 222T210 214', '#4a3426', 8) + gufo(80, 194, 1.5, '#8a6a4a') +
      ci(71, 182, 7, 'none', ' stroke="#d9b45a" stroke-width="1.6"') + ci(89, 182, 7, 'none', ' stroke="#d9b45a" stroke-width="1.6"') + li('M78 182L82 182', '#d9b45a', 1.6) + libro(P, 82, 214, 0.55);
  });
  carta(24, ['treno', 'stelle', 'viaggio', 'notte', 'partenza', 'sogno', 'nuvole', 'binari'], function (P) {
    return cielo(P, 'cosmo') + stelle(P, 70, 290) + luna(P, 40, 60, 12, true) + pa('M-2 200Q100 140 202 160', 'none', ' stroke="#f5e9c8" stroke-width="2.4" stroke-dasharray="1 6" stroke-linecap="round"') +
      g('rotate(-12 100 170)', treno(70, 174, 0.95, '#c0392b')) + nuvola(170, 230, 1.2, '#a58ad6', 0.6) + nuvola(30, 250, 1.4, '#a58ad6', 0.5);
  });
  carta(25, ['medusa', 'cielo', 'luce', 'prato', 'notte', 'sogno', 'strano', 'mare'], function (P) {
    return cielo(P, 'lavanda') + stelle(P, 30, 120) + prato(P, 236, '#4a6a8a', '#2f4a6a') + erba(P, 246, '#2a3f5a', 34) + medusa(P, 104, 110, 2.2, '#f3b0e8') + medusa(P, 40, 70, 0.7, '#a9d8f5') + figura(60, 250, 0.5, '#1c2238');
  });
  carta(26, ['piuma', 'uccello', 'leggerezza', 'grande', 'piccolo', 'volo', 'dono', 'vento'], function (P) {
    return cielo(P, 'menta') + nuvola(150, 80, 1.1, '#ffffff', 0.6) + piuma(96, 160, 2.6, -24, '#f6f1e6') + uccellino(150, 238, 0.9, '#e9a23b', -6) + li('M-2 250Q100 236 202 252', '#4a6a5a', 3);
  });
  carta(27, ['valigia', 'viaggio', 'ricordi', 'paesaggio', 'partenza', 'montagne', 'casa', 'fiume'], function (P) {
    var s = cielo(P, 'giorno') + nuvola(150, 50, 0.9, '#ffffff', 0.8) + rect(-2, 230, 204, 74, '#c9a77e');
    s += pa('M56 196L80 140L98 170L118 120L146 196Z', '#6a7aa0') + pa('M80 140L74 154L86 150Z M118 120L110 138L124 134Z', '#ffffff') + pa('M60 196Q100 186 140 196Z', '#5aa04f');
    s += pa('M96 198Q92 214 100 230', 'none', ' stroke="#7fc4e8" stroke-width="5" stroke-linecap="round"') + valigia(100, 222, 1.6, '#a5552f') + pa('M52 200L148 200L140 192L60 192Z', '#7a3a1f');
    return s + uccello(130, 100, 0.6, '#3a4a6a') + uccello(146, 110, 0.5, '#3a4a6a');
  });
  carta(28, ['torre', 'finestra', 'solitudine', 'prigione', 'attesa', 'notte', 'altezza', 'luce'], function (P) {
    return cielo(P, 'notte') + stelle(P, 60, 300) + luna(P, 46, 70, 10, true) + nuvola(150, 250, 1.6, '#3a4486', 0.8) + nuvola(40, 270, 1.4, '#3a4486', 0.8) + torre(100, 300, 2, '#bfb3c8', '#4a2f6a') + alone(P, 100, 151, 30, '#ffd770', 0.5);
  });
  carta(29, ['bottiglia', 'nave', 'mare', 'messaggio', 'prigione', 'nostalgia', 'viaggio', 'onde'], function (P) {
    var nave = veliero(0, 18, 0.55, '#6b3f24', '#f4ecd8') + pa('M-20 20Q0 16 20 20L20 34L-20 34Z', '#2b7bb9', op(0.8));
    return cielo(P, 'pesca') + sole(P, 150, 120, 14, '#fff0c0') + mare(P, 176, '#3a7ab0', '#1f4a7a') + bottiglia(P, 92, 182, 1.3, -78, nave) + li('M40 196q8 -4 16 0t16 0M120 200q8 -4 16 0t16 0', '#ffffff', 1.4, op(0.6));
  });
  carta(30, ['elefante', 'equilibrio', 'filo', 'circo', 'coraggio', 'peso', 'rischio', 'nuvole'], function (P) {
    return cielo(P, 'rosa') + nuvola(20, 180, 1.2, '#ffffff', 0.9) + nuvola(184, 172, 1.2, '#ffffff', 0.9) + li('M14 172Q100 186 186 166', '#5a4a6a', 1.6) +
      elefante(100, 180, 1.15, '#9a9fb8') + ombrello(118, 118, 0.6, '#e2475a', 18) + stelle(P, 12, 100, '#ffffff');
  });
  carta(31, ['corona', 'erba', 'farfalle', 'potere', 'abbandono', 'fine', 'libertà', 're'], function (P) {
    return cielo(P, 'oro') + prato(P, 200, '#8cc36a', '#5a9a4a') + erba(P, 236, '#3f7a3a', 40) + erba(P, 270, '#3f7a3a', 30) + corona(100, 236, 2, '#f2c14e', 14) +
      farfalla(70, 150, 1.1, '#f2a65a', '#e86f5a', -10) + farfalla(130, 120, 0.9, '#7fc4e8', '#4a90e2', 15) + farfalla(150, 170, 0.7, '#f2c14e', '#e98a6a', 5);
  });
  carta(32, ['mani', 'sole', 'calore', 'dono', 'speranza', 'luce', 'cura', 'piccolo'], function (P) {
    return cielo(P, 'tempesta') + stelle(P, 20, 120, '#ffffff') + alone(P, 100, 150, 90, '#ffcf6b', 0.55) + mano(76, 206, 1.7, '#f1c7a5', -18) + mano(124, 206, 1.7, '#e9b994', 18).replace('<g transform="', '<g transform="scale(-1 1) translate(-248 0) ') + sole(P, 100, 150, 14, '#ffd36b');
  });
  carta(33, ['maschera', 'teatro', 'finzione', 'sorriso', 'tristezza', 'segreto', 'ombra', 'sipario'], function (P) {
    return rect(-2, -2, 204, 304, P.lin(['#5a1426', '#2a0a14'])) + pa('M-2 -2L60 -2Q40 120 70 302L-2 302Z', '#8a1f33') + pa('M202 -2L140 -2Q160 120 130 302L202 302Z', '#8a1f33') +
      alone(P, 100, 140, 80, '#ffe9b0', 0.45) + maschera(116, 156, 2, '#1a0a12', true, 10) + maschera(92, 144, 2, '#f4ead6', false, -6);
  });
  carta(34, ['labirinto', 'ricerca', 'smarrito', 'meta', 'scelta', 'problema', 'stella', 'cammino'], function (P) {
    var s = rect(-2, -2, 204, 304, '#7ab08a'), m = '#e9dcc0';
    s += li('M20 40L180 40L180 260L20 260L20 60M40 60L160 60L160 240L40 240L40 100M60 80L140 80L140 220L60 220L60 140M80 100L120 100L120 200L80 200L80 160', m, 12, ' opacity="0.95"');
    s += li('M100 100L100 120M60 160L40 160M140 140L160 140M100 200L100 220M160 200L180 200', '#7ab08a', 14);
    return s + stella(100, 150, 10, '#ffd86b') + alone(P, 100, 150, 30, '#fff1b0', 0.6) + g(at(30, 270), ci(0, 0, 5, '#d64545') + ci(0, -9, 3.4, '#f1c7a5'));
  });

  carta(35, ['tartaruga', 'isola', 'mare', 'lentezza', 'viaggio', 'casa', 'palma', 'pazienza'], function (P) {
    var palma = li('M6 -26Q10 -50 4 -70', '#7a5232', 3) + pa('M4 -70Q-14 -78 -26 -66Q-10 -70 4 -66Z M4 -70Q20 -80 32 -68Q18 -72 4 -66Z M4 -70Q0 -86 -10 -90Q2 -80 4 -68Z', '#3f8a5a');
    return cielo(P, 'giorno') + sole(P, 40, 50, 12, '#ffe39a') + mare(P, 170, '#4fa3c8', '#1f5f8a') + el(100, 186, 70, 8, '#ffffff', op(0.3)) +
      g(at(100, 188, 2.2), tartaruga(0, 0, 1, '#5d8a4a') + pa('M-16 -24Q0 -34 16 -24Z', '#efd7aa') + g(at(0, 0, 0.5), palma));
  });
  carta(36, ['ragnatela', 'stelle', 'rugiada', 'trappola', 'notte', 'pazienza', 'rete', 'legame'], function (P) {
    var s = cielo(P, 'cosmo'), cx = 100, cy = 140, k;
    for (k = 0; k < 10; k++) { var an = k / 10 * Math.PI * 2; s += li('M' + cx + ' ' + cy + 'L' + (cx + Math.cos(an) * 120).toFixed(1) + ' ' + (cy + Math.sin(an) * 140).toFixed(1), '#d9d4f0', 0.8, op(0.6)); }
    for (var r = 14; r < 120; r += 16) { var d = ''; for (k = 0; k <= 10; k++) { var b = k / 10 * Math.PI * 2; d += (k ? 'L' : 'M') + (cx + Math.cos(b) * r).toFixed(1) + ' ' + (cy + Math.sin(b) * r * 1.15).toFixed(1); } s += li(d, '#d9d4f0', 0.7, op(0.5)); }
    var q = P.rnd;
    for (k = 0; k < 18; k++) { var a2 = q() * Math.PI * 2, rr = 14 + Math.floor(q() * 7) * 16; s += ci((cx + Math.cos(a2) * rr).toFixed(1), (cy + Math.sin(a2) * rr * 1.15).toFixed(1), (1.4 + q() * 1.6).toFixed(1), '#fff6d8') + alone(P, +(cx + Math.cos(a2) * rr).toFixed(1), +(cy + Math.sin(a2) * rr * 1.15).toFixed(1), 6, '#fff6d8', 0.5); }
    return s + g(at(cx, cy), el(0, 0, 4, 5, '#1a1426') + ci(0, -5, 3, '#1a1426') + li('M-3 -1L-9 -6M-3 1L-10 2M3 -1L9 -6M3 1L10 2', '#1a1426', 1));
  });
  carta(37, ['candela', 'buio', 'luce', 'speranza', 'fragile', 'mondo', 'piccolo', 'notte'], function (P) {
    return rect(-2, -2, 204, 304, '#07070f') + stelle(P, 20, 300, '#3a3a5a') + alone(P, 100, 170, 90, '#ffb347', 0.35) + ci(100, 216, 44, P.lin(['#3f8a5a', '#1f4a3a'])) +
      casetta(84, 180, 0.6, '#e9d8b8', '#a6443a') + albero(P, 120, 180, 0.3, '#2f6a44') + candela(P, 100, 176, 0.8);
  });
  carta(38, ['scarpe', 'strada', 'cammino', 'viaggio', 'assenza', 'partenza', 'orizzonte', 'solo'], function (P) {
    var scarpa = function (x, y, s, r) { return g(at(x, y, s, r), pa('M-14 0L-14 -10Q-14 -16 -6 -16L0 -16Q2 -8 10 -6Q18 -4 18 0Z', '#7a3a22') + rect(-15, -2, 34, 3, '#3a1a0a') + li('M-6 -14L2 -10M-4 -12L4 -8', '#f4ead6', 1)); };
    return cielo(P, 'pesca') + sole(P, 100, 138, 14, '#fff2c8') + rect(-2, 146, 204, 160, '#8aa06a') + pa('M94 146L106 146L170 302L30 302Z', '#c9b48a') + li('M100 160L100 172M100 190L100 206M100 228L100 250M100 274L100 300', '#f4ead6', 2) +
      scarpa(82, 246, 1.3, -4) + scarpa(116, 232, 1.2, 4) + ci(80, 256, 2, '#6a7a4a') + ci(118, 240, 2, '#6a7a4a') + uccello(150, 100, 0.6, '#7a4b2a');
  });
  carta(39, ['telescopio', 'occhio', 'cielo', 'osservare', 'curiosità', 'mistero', 'notte', 'scoperta'], function (P) {
    return cielo(P, 'notte') + stelle(P, 50, 160) + alone(P, 130, 80, 50, '#bfe0ff', 0.4) + occhio(130, 80, 1.3, '#5fb0e8') + rect(-2, 240, 204, 64, '#1a1d3a') + telescopio(70, 214, 1.3, -32) + figura(40, 244, 0.6, '#0b0d1f');
  });
  carta(40, ['ballerina', 'carillon', 'musica', 'danza', 'inverno', 'ricordo', 'neve', 'infanzia'], function (P) {
    var dancer = g(at(100, 160, 1), ci(0, -40, 5, '#f1c7a5') + pa('M-4 -34L4 -34L3 -18L-3 -18Z', '#f2a6c0') + pa('M-14 -16Q0 -24 14 -16Q0 -10 -14 -16Z', '#f7c6d9') + li('M0 -16L-2 4M0 -16L8 0', '#f1c7a5', 2) + li('M-3 -30L-14 -44M3 -30L12 -42', '#f1c7a5', 1.6));
    return cielo(P, 'lavanda') + neve(P, 60) + rect(-2, 230, 204, 74, '#e9e4f2') + pa('M54 226L146 226L146 196L54 196Z', '#a35a4a') + rect(50, 190, 100, 8, '#c9763f') + rect(50, 226, 100, 6, '#7a3a22') + ci(150, 212, 4, '#d9b45a') +
      li('M154 212L168 212M168 206L168 218', '#d9b45a', 2.4) + el(100, 190, 22, 4, '#d9b45a') + dancer + li('M60 150q6 -10 12 0M134 140q6 -10 12 0', '#5a4a7a', 1.4) + ci(58, 152, 2, '#5a4a7a') + ci(132, 142, 2, '#5a4a7a');
  });
  carta(41, ['polpo', 'lanterne', 'mare', 'abisso', 'luce', 'abbraccio', 'profondità', 'mistero'], function (P) {
    var s = cielo(P, 'abisso') + pa('M-2 270Q40 256 80 270T160 266T202 270L202 302L-2 302Z', '#03121b');
    [[34, 60], [168, 70], [150, 200], [40, 210]].forEach(function (p) { s += li('M' + p[0] + ' ' + (p[1] + 40) + 'Q' + (p[0] + 6) + ' ' + (p[1] + 70) + ' ' + p[0] + ' ' + (p[1] + 90), '#c9a07e', 1, op(0.5)); });
    s += polpo(100, 150, 1.8, '#d9636b') + lanterna(P, 34, 100, 0.6) + lanterna(P, 168, 112, 0.6, '#9fe8ff') + lanterna(P, 150, 236, 0.55, '#ffb3d0') + lanterna(P, 40, 246, 0.5);
    for (var i = 0; i < 8; i++) s += ci(60 + i * 12, 90 - i * 9, 1.5 + (i % 3), '#bfe9ff', op(0.5));
    return s;
  });
  carta(42, ['sedia', 'albero', 'collina', 'assenza', 'attesa', 'ricordo', 'solitudine', 'tramonto'], function (P) {
    return cielo(P, 'crepuscolo') + sole(P, 52, 196, 18, '#ffcf7a') + colline(P, 226, '#3a2a4a', 18, 2) + albero(P, 128, 228, 1.6, '#2a1f38', '#2a1f38') + sedia(78, 230, 0.9, '#2a1f38') + uccello(140, 70, 0.7, '#2a1f38');
  });
  carta(43, ['lettere', 'uccelli', 'messaggio', 'volo', 'notizia', 'distanza', 'parole', 'vento'], function (P) {
    var s = cielo(P, 'alba') + nuvola(160, 220, 1.2, '#ffffff', 0.7) + nuvola(40, 250, 1.4, '#ffffff', 0.8), q = P.rnd;
    for (var i = 0; i < 9; i++) { var x = 30 + q() * 150, y = 40 + q() * 170, r = -20 + q() * 40; s += busta(x, y, 0.9 + q() * 0.6, r) + li('M' + (x - 13) + ' ' + y + 'q-8 -10 -16 -4M' + (x + 13) + ' ' + y + 'q8 -10 16 -4', '#ffffff', 1.6, op(0.8)); }
    return s + casetta(30, 300, 1.6, '#e9d8b8', '#a6443a');
  });
  carta(44, ['gigante', 'sonno', 'colline', 'terra', 'riposo', 'segreto', 'paesaggio', 'sogno'], function (P) {
    return cielo(P, 'alba') + nuvola(150, 70, 0.9, '#ffffff', 0.6) + pa('M-2 230Q20 200 46 206Q56 180 76 186Q92 166 112 186Q124 176 132 190Q150 186 160 200Q186 196 202 214L202 302L-2 302Z', '#6a9a5a') +
      li('M86 196Q92 202 100 196', '#3f6a3a', 2) + li('M118 192Q124 197 130 192', '#3f6a3a', 2) + li('M104 214Q110 210 116 214', '#3f6a3a', 1.6) + pa('M-2 260Q100 240 202 262L202 302L-2 302Z', '#4f7f45') +
      casetta(60, 214, 0.5) + albero(P, 150, 206, 0.35, '#2f6a44') + li('M100 176q4 -8 0 -14q-4 -8 2 -14', '#ffffff', 1.2, op(0.6)) + scintilla(108, 150, 4, '#ffffff');
  });
  carta(45, ['isola', 'cielo', 'cascata', 'casa', 'sogno', 'isolamento', 'nuvole', 'volare'], function (P) {
    return cielo(P, 'rosa') + nuvola(40, 250, 1.4, '#ffffff', 0.8) + nuvola(170, 270, 1.6, '#ffffff', 0.8) + pa('M128 152L136 152L140 300L124 300Z', P.lin([['#bfe9ff', 0, 0.9], ['#bfe9ff', 1, 0]])) +
      isola(P, 100, 150, 1.6, '#7cc36a', '#8a7a8a') + casetta(86, 146, 1, '#f4ead6', '#5a6ab0') + albero(P, 120, 146, 0.4, '#3f8a5a') + uccello(40, 80, 0.6, '#5a4a7a');
  });
  carta(46, ['coniglio', 'porta', 'albero', 'tana', 'curiosità', 'segreto', 'bosco', 'piccolo'], function (P) {
    return cielo(P, 'menta') + rect(-2, 0, 204, 300, P.lin([['#0d3b2e', 0, 0.2], ['#0d3b2e', 1, 0.6]])) + pa('M30 300Q40 200 46 -2L154 -2Q160 200 170 300Z', '#6b4a32') + li('M60 40Q70 120 60 200M140 60Q132 140 142 220', '#4a3020', 2) +
      porta(P, 100, 262, 0.75, { aperta: true, luce: '#ffe7a3', cornice: '#3a2a1a', anta: '#7a5a3a' }) + prato(P, 262, '#4f8a4a', '#2f6a3a') + coniglio(66, 268, 1.2) + fungo(150, 272, 0.6);
  });
  carta(47, ['teiera', 'nuvole', 'tempesta', 'tè', 'rabbia', 'casa', 'fulmine', 'pioggia'], function (P) {
    var teiera = g(at(100, 220, 1.6), el(0, 0, 26, 20, '#f4ece0') + pa('M24 -6Q40 -14 44 -28L40 -30Q34 -14 22 -12Z', '#f4ece0') + pa('M-24 -8Q-40 -6 -38 10Q-34 14 -24 6', 'none', ' stroke="#f4ece0" stroke-width="4"') +
      el(0, -18, 14, 4, '#e2d6c2') + ci(0, -24, 4, '#e2d6c2') + li('M-18 4Q0 10 18 4', '#c9a77e', 2));
    return cielo(P, 'pesca') + rect(-2, 250, 204, 54, '#8a5a3c') + teiera + nuvola(150, 140, 1.1, '#5a6278') + nuvola(110, 110, 1.4, '#6a7288') + pa('M120 124L112 146L122 144L114 166', 'none', ' stroke="#fff2b0" stroke-width="2.2"') + pioggiaIn(P, 92, 176, 150, 240, 16, '#7f8aa8');
  });
  carta(48, ['bussola', 'cuore', 'direzione', 'scelta', 'viaggio', 'guida', 'amore', 'mappa'], function (P) {
    var mappa = rect(30, 60, 140, 180, '#efe2c4', ' transform="rotate(-6 100 150)"') + li('M50 90Q90 120 70 160T120 220', '#c0392b', 1.6, ' stroke-dasharray="4 4" transform="rotate(-6 100 150)"') + pa('M120 210l6 6m0 -6l-6 6', 'none', ' stroke="#c0392b" stroke-width="2" transform="rotate(-6 100 150)"');
    return rect(-2, -2, 204, 304, '#5a3a2a') + mappa + bussola(P, 100, 150, 1.6, g('rotate(28)', pa('M0 -18L4 0L0 18L-4 0Z', '#6a6a7a') + cuore(0, -14, 0.7, '#e2475a')));
  });
  carta(49, ['razzo', 'tetto', 'bambino', 'sogno', 'spazio', 'partenza', 'gioco', 'notte'], function (P) {
    return cielo(P, 'cosmo') + stelle(P, 60, 220) + luna(P, 160, 50, 14, true) + pa('M-2 240L60 200L120 240L202 210L202 302L-2 302Z', '#24183f') + rect(30, 222, 10, 14, '#ffd770') + rect(150, 232, 10, 12, '#ffd770') +
      razzo(100, 120, 1.6, 18) + li('M90 160Q80 190 70 214', '#ffb347', 2, ' stroke-dasharray="3 5"') + bimbo(62, 214, 0.6, '#f2c14e');
  });
  carta(50, ['fungo', 'casa', 'bosco', 'fiaba', 'notte', 'piccolo', 'luce', 'riparo'], function (P) {
    var f = fungo(100, 250, 3, '#b83a3a', '#efe2cc') + rect(92, 222, 16, 28, '#5b3a29', ' rx="8"') + rect(110, 206, 10, 10, '#ffd770', ' rx="5"') + rect(80, 210, 8, 8, '#ffd770', ' rx="4"');
    return cielo(P, 'notte') + stelle(P, 40, 120) + alberoSpoglio(30, 280, 2, '#1a2440') + alberoSpoglio(176, 270, 1.8, '#1a2440') + prato(P, 250, '#2a4a3a', '#1a3026') + f + alone(P, 100, 226, 40, '#ffd770', 0.3) + lanterna(P, 140, 244, 0.35);
  });
  carta(51, ['cervo', 'albero', 'corna', 'foresta', 'natura', 'maestà', 'stagioni', 'silenzio'], function (P) {
    var chioma = ci(26, -84, 16, '#d9763f') + ci(12, -94, 14, '#e9a23b') + ci(40, -96, 13, '#c8433a') + ci(26, -106, 12, '#f2c14e');
    var corna = li('M22 -52L20 -70M20 -60L10 -68M26 -52L32 -72M30 -62L42 -68', '#6b4a32', 2.4) + chioma;
    return cielo(P, 'nebbia') + nebbia(P, 220, '#ffffff') + prato(P, 250, '#7a8a6a', '#5a6a4a') + g(at(84, 252, 1.6), cervo(0, 0, 1, '#9a6a42', corna)) + farfalla(150, 90, 0.7, '#f2c14e', '#e98a6a');
  });
  carta(52, ['ancora', 'nuvola', 'peso', 'cielo', 'fermo', 'ostacolo', 'sicurezza', 'catena'], function (P) {
    var ancora = g(at(100, 220, 1.6), ci(0, -40, 6, 'none', ' stroke="#3a3f4a" stroke-width="3.4"') + rect(-2, -34, 4, 50, '#3a3f4a') + rect(-12, -26, 24, 4, '#3a3f4a') + pa('M-22 4Q-20 22 0 24Q20 22 22 4L28 8L22 -4L16 6L20 6Q16 16 0 18Q-16 16 -20 6L-16 6L-22 -4L-28 8Z', '#3a3f4a'));
    var catena = ''; for (var y = 48; y < 160; y += 10) catena += el(100, y, 3, 5.5, 'none', ' stroke="#5a5f6a" stroke-width="2"');
    return cielo(P, 'giorno') + nuvola(100, 50, 2.2, '#ffffff') + catena + ancora + mare(P, 262, '#4f8ac0', '#2a5a8a', 2);
  });

  carta(53, ['pioggia', 'nuvola', 'tristezza', 'solitudine', 'malinconia', 'sole', 'persona', 'sfortuna'], function (P) {
    return cielo(P, 'giorno') + sole(P, 160, 50, 16, '#ffe08a') + prato(P, 236, '#8cc36a', '#5a9a4a') + erba(P, 246, '#3f7a3a', 30) + fiore(40, 250, 1, '#f2c14e') + fiore(160, 256, 1, '#e86f8a') +
      nuvola(100, 110, 1.1, '#6a7288') + pioggiaIn(P, 80, 124, 120, 236, 18, '#9fb2d8') + figura(100, 244, 0.9, '#2a2f45') + el(100, 246, 18, 3, '#6a7288', op(0.4));
  });
  carta(54, ['ombre', 'mani', 'amicizia', 'amore', 'distanza', 'legame', 'sole', 'insieme'], function (P) {
    var o1 = pa('M60 230L84 300L108 300Z', '#00000000');
    return cielo(P, 'oro') + sole(P, 100, 70, 16, '#fff2c8') + rect(-2, 200, 204, 104, P.lin(['#e8c48a', '#c9925a'])) + figura(36, 214, 0.8, '#3a2a3a') + figura(164, 214, 0.8, '#3a2a3a', true) +
      pa('M30 214L80 300L96 300L42 214Z', '#7a4a3a', op(0.5)) + pa('M170 214L120 300L104 300L158 214Z', '#7a4a3a', op(0.5)) + ci(100, 296, 7, '#7a4a3a', op(0.55)) + o1;
  });
  carta(55, ['pianeta', 'faro', 'spazio', 'solitudine', 'casa', 'piccolo', 'stelle', 'guida'], function (P) {
    return cielo(P, 'cosmo') + stelle(P, 80, 300) + ci(170, 60, 18, P.lin(['#f2a65a', '#c8433a'])) + el(170, 60, 30, 6, 'none', ' stroke="#f6d8a8" stroke-width="2" transform="rotate(-18 170 60)"') +
      ci(100, 220, 54, P.lin(['#6aa0c8', '#2a4a7a'])) + el(84, 200, 14, 8, '#5aa04f', op(0.8)) + el(120, 236, 18, 9, '#5aa04f', op(0.8)) + faro(P, 100, 168, 1, -70);
  });
  carta(56, ['barca', 'bicchiere', 'tempesta', 'piccolo', 'vela', 'tavolo', 'mare', 'esagerare'], function (P) {
    var dentro = rect(66, 160, 68, 60, '#3a7ab0', op(0.85)) + pa('M66 166Q84 150 100 166T134 160L134 172L66 172Z', '#5a9ad0') + veliero(100, 164, 0.5, '#6b3f24', '#f4ecd8') + nuvola(100, 128, 0.45, '#6a7288') + li('M98 134L94 146L100 144L96 154', '#fff2b0', 1.2);
    return rect(-2, -2, 204, 304, P.lin(['#efe2c4', '#d9c49a'])) + rect(-2, 220, 204, 84, '#8a5a3c') + rect(-2, 220, 204, 4, '#6b3f24') + el(100, 222, 40, 5, '#00000033') +
      dentro + pa('M62 110L138 110L134 222L66 222Z', '#e9f6ff', op(0.3)) + li('M62 110L66 222L134 222L138 110', '#ffffff', 2, op(0.8)) + el(100, 110, 38, 4, 'none', ' stroke="#ffffff" stroke-width="2" opacity="0.8"');
  });
  carta(57, ['uccello', 'gabbia', 'libertà', 'fuga', 'volo', 'sole', 'aperta', 'coraggio'], function (P) {
    return cielo(P, 'alba') + sole(P, 150, 80, 20, '#ffe39a') + li('M-2 250L202 250', '#4a3a2a', 4) + gabbia(P, 70, 222, 1.3, '#9aa0b0', '', true) + uccellino(150, 150, 1.4, '#e2475a', -18) + uccello(170, 120, 0.5, '#e2475a') + ci(60, 210, 2, '#e2475a');
  });
  carta(58, ['spada', 'lago', 'leggenda', 'destino', 'mano', 'potere', 'nebbia', 'acqua'], function (P) {
    var spada = g(at(100, 150, 1.2), pa('M-3 -60L3 -60L4 10L-4 10Z', '#dfe6ee') + li('M0 -60L0 8', '#ffffff', 1, op(0.7)) + pa('M-3 -64L0 -70L3 -64Z', '#dfe6ee') + rect(-14, 10, 28, 5, '#c9a63a', ' rx="2"') + rect(-3, 15, 6, 16, '#6b3f24') + ci(0, 34, 4, '#c9a63a'));
    return cielo(P, 'nebbia') + alberoSpoglio(30, 210, 1.2, '#5f677a') + alberoSpoglio(176, 206, 1, '#5f677a') + mare(P, 204, '#7a8ca8', '#4a5a78', 3) + nebbia(P, 200, '#e9edf2') +
      pa('M92 204L94 186Q100 182 106 186L108 204Z', '#e8d2bc') + spada + el(100, 206, 22, 4, '#ffffff', op(0.5)) + alone(P, 100, 120, 40, '#ffffff', 0.4);
  });
  carta(59, ['funambolo', 'filo', 'equilibrio', 'rischio', 'altezza', 'coraggio', 'nebbia', 'torri'], function (P) {
    return cielo(P, 'nebbia') + rect(-2, 70, 30, 240, '#5f677a') + rect(172, 90, 30, 220, '#5f677a') + rect(4, 86, 6, 8, '#ffd770') + rect(180, 110, 6, 8, '#ffd770') + li('M28 76Q100 106 172 96', '#2b2f3e', 1.2) +
      figura(100, 96, 0.55, '#2b2f3e') + li('M78 64Q100 54 122 64', '#2b2f3e', 1.4) + nebbia(P, 220, '#e2e5eb') + nebbia(P, 270, '#eef0f4') + uccello(70, 150, 0.6, '#5f677a');
  });
  carta(60, ['pozzo', 'desiderio', 'luce', 'profondità', 'stelle', 'segreto', 'monete', 'notte'], function (P) {
    var s = cielo(P, 'notte') + stelle(P, 30, 120) + prato(P, 220, '#2f4a3a', '#1f3428') + pa('M50 160L150 160', 'none', '') + alone(P, 100, 150, 70, '#ffe08a', 0.45);
    s += rect(60, 176, 80, 54, '#8a7a6a') + li('M60 190L140 190M60 204L140 204M60 218L140 218M80 176L80 190M110 190L110 204M90 204L90 218M120 218L120 230', '#6a5a4a', 1.4) + el(100, 176, 40, 8, '#2a2016') + el(100, 176, 34, 5, '#ffe08a', op(0.9));
    s += rect(56, 110, 5, 70, '#6b4a32') + rect(139, 110, 5, 70, '#6b4a32') + pa('M50 112L100 90L150 112Z', '#8a4a3a');
    var q = P.rnd; for (var i = 0; i < 12; i++) s += scintilla(80 + q() * 40, 60 + q() * 110, 2 + q() * 3, '#fff6d8');
    return s;
  });
  carta(61, ['orso', 'caverna', 'sonno', 'inverno', 'stelle', 'sogno', 'riposo', 'calma'], function (P) {
    var grotta = pa('M-2 302L-2 120Q40 60 100 64Q160 60 202 120L202 302Z', '#3a3046');
    var volta = pa('M30 302Q30 150 100 130Q170 150 170 302Z', P.lin(['#141a40', '#0a0f2e']));
    return rect(-2, -2, 204, 304, '#5a4a6a') + grotta + volta + g('translate(0 0)', stelle(P, 30, 120, '#fff6d8').replace(/cy="(\d+(\.\d+)?)"/g, function (m, y) { return 'cy="' + (140 + (+y) * 0.6).toFixed(1) + '"'; }).replace(/cx="(\d+(\.\d+)?)"/g, function (m, x) { return 'cx="' + (50 + (+x) * 0.5).toFixed(1) + '"'; })) +
      orso(90, 262, 1.3, '#6b4a3a') + li('M128 236q4 -6 10 -6M136 226q4 -6 10 -6', '#fff6d8', 1.2, op(0.7)) + rect(-2, 280, 204, 24, '#2a2236');
  });
  carta(62, ['bambina', 'stelle', 'albero', 'cura', 'crescere', 'giardino', 'sogno', 'annaffiare'], function (P) {
    var s = cielo(P, 'lavanda') + prato(P, 250, '#6a7ab0', '#4a5a90') + alberoSpoglio(126, 250, 1.8, '#3a2f5a'), q = P.rnd;
    for (var i = 0; i < 14; i++) s += stella(100 + q() * 56, 130 + q() * 70, 3 + q() * 3, '#ffd86b') ;
    var annaff = g(at(62, 212, 1), pa('M-8 -6L8 -6L6 8L-6 8Z', '#7fc4e8') + li('M8 -4L20 -12', '#7fc4e8', 2.6) + li('M-8 -2Q-14 -2 -12 4', '#7fc4e8', 1.6) + li('M22 -12q4 4 8 12M22 -10q6 2 10 8', '#bfe9ff', 1, op(0.8)));
    return s + bimbo(50, 250, 1, '#e86f8a') + annaff + alone(P, 128, 160, 60, '#ffd86b', 0.25);
  });
  carta(63, ['città', 'sottosopra', 'riflesso', 'cielo', 'specchio', 'mondo', 'strano', 'doppio'], function (P) {
    var sopra = g('translate(0 300) scale(1 -1)', citta(P, 160, '#5a5f8a', '#ffe08a', 50));
    return cielo(P, 'pesca') + sopra + nuvola(150, 150, 0.8, '#ffffff', 0.5) + citta(P, 250, '#2a2f55', '#ffd770', 50) + figura(100, 252, 0.4, '#1a1d3a');
  });
  carta(64, ['fiore', 'crepa', 'speranza', 'città', 'resistenza', 'rinascita', 'asfalto', 'vita'], function (P) {
    return rect(-2, -2, 204, 304, P.lin(['#9aa0b0', '#6a7080'])) + rect(-2, 200, 204, 104, '#4a4f5c') + li('M-2 202L202 202', '#3a3f4a', 3) + li('M60 300L80 260L74 240L96 214L92 204', '#2a2d36', 2.4) +
      li('M94 210Q96 180 100 150', '#3f8a5a', 3) + pa('M98 180Q84 172 82 160Q96 164 98 176Z', '#5aa04f') + fiore(100, 150, 2.4, '#f2c14e') + alone(P, 100, 140, 40, '#fff2c8', 0.5) + rect(-2, 0, 204, 60, '#00000022');
  });
  carta(65, ['lanterne', 'festa', 'cielo', 'desiderio', 'notte', 'luce', 'tetti', 'volo'], function (P) {
    var s = cielo(P, 'notte') + stelle(P, 30, 200), q = P.rnd;
    for (var i = 0; i < 14; i++) { var x = 20 + q() * 160, y = 30 + q() * 170, k = 0.5 + q() * 0.6; s += alone(P, x, y, 16 * k, '#ffb347', 0.5) + rect((x - 5 * k).toFixed(1), (y - 7 * k).toFixed(1), (10 * k).toFixed(1), (13 * k).toFixed(1), '#ffb35a', ' rx="2"') + rect((x - 3 * k).toFixed(1), (y + 4 * k).toFixed(1), (6 * k).toFixed(1), (2 * k).toFixed(1), '#fff2c8'); }
    return s + citta(P, 262, '#120f2a', '#ffd770', 40) + figura(60, 240, 0.4, '#0a081a');
  });
  carta(66, ['serpente', 'luna', 'cerchio', 'infinito', 'tempo', 'ciclo', 'notte', 'eterno'], function (P) {
    var corpo = '';
    for (var i = 0; i < 40; i++) { var an = i / 40 * Math.PI * 2 - Math.PI / 2 + 0.3; corpo += ci((100 + Math.cos(an) * 56).toFixed(1), (140 + Math.sin(an) * 56).toFixed(1), (7 - i * 0.12).toFixed(1), i % 2 ? '#3f8a5a' : '#2f7a4a'); }
    return cielo(P, 'cosmo') + stelle(P, 50, 300) + luna(P, 100, 140, 34) + corpo + g(at(100 + Math.cos(-Math.PI / 2 + 0.3) * 56, 140 + Math.sin(-Math.PI / 2 + 0.3) * 56), el(0, 0, 9, 7, '#2f7a4a') + ci(3, -3, 1.6, '#f2c14e')) + rect(-2, 250, 204, 54, '#120a26');
  });
  carta(67, ['pianoforte', 'musica', 'fiori', 'prato', 'primavera', 'arte', 'note', 'natura'], function (P) {
    var tasti = ''; for (var i = 0; i < 14; i++) tasti += rect(42 + i * 8, 196, 7, 22, '#fbf7ee') + (i % 7 !== 2 && i % 7 !== 6 ? rect(47 + i * 8, 196, 4, 13, '#1a1a1a') : '');
    var s = cielo(P, 'giorno') + nuvola(40, 60, 0.9, '#ffffff', 0.8) + prato(P, 230, '#8cc36a', '#5a9a4a') + rect(36, 150, 128, 50, '#1f1f2a', ' rx="6"') + rect(40, 156, 120, 30, '#2a2a3a') + tasti + rect(44, 218, 6, 30, '#1f1f2a') + rect(150, 218, 6, 30, '#1f1f2a');
    [[56, 186], [80, 178], [110, 184], [140, 176], [96, 166]].forEach(function (p, i) { s += li('M' + p[0] + ' ' + (p[1] + 14) + 'L' + p[0] + ' ' + p[1], '#3f8a5a', 1.6) + fiore(p[0], p[1], 0.9, ['#e86f8a', '#f2c14e', '#ffffff', '#b07ad6', '#f2943d'][i]); });
    return s + li('M130 120l0 -16 8 -4M150 100l0 -16 8 -4', '#1f1f2a', 2) + ci(128, 120, 3, '#1f1f2a') + ci(148, 100, 3, '#1f1f2a');
  });
  carta(68, ['cappello', 'magia', 'uccelli', 'stelle', 'sorpresa', 'trucco', 'spettacolo', 'mago'], function (P) {
    var cap = g(at(100, 232, 1.6), el(0, 0, 32, 7, '#1a1a24') + rect(-20, -40, 40, 40, '#1a1a24') + rect(-20, -14, 40, 6, '#c0392b') + el(0, -40, 20, 5, '#2a2a36'));
    var s = rect(-2, -2, 204, 304, P.lin(['#3a1446', '#140a24'])) + alone(P, 100, 160, 90, '#ffd86b', 0.25) + cap, q = P.rnd;
    for (var i = 0; i < 6; i++) s += uccello(60 + q() * 80, 60 + q() * 100, 0.8 + q() * 0.6, '#f6f2ea');
    for (i = 0; i < 10; i++) s += stella(70 + q() * 60, 90 + q() * 70, 2 + q() * 3, '#ffd86b');
    return s + li('M86 166Q100 150 114 166', '#ffd86b', 1.2, ' stroke-dasharray="2 4"');
  });
  carta(69, ['filo', 'gomitolo', 'strada', 'viaggio', 'legame', 'destino', 'colline', 'casa'], function (P) {
    return cielo(P, 'alba') + colline(P, 190, '#8aa06a', 22, 2) + colline(P, 230, '#6a8a5a', 16, 3) + pa('M120 300Q60 250 100 220T110 170T96 120', 'none', ' stroke="#e2475a" stroke-width="4" stroke-linecap="round"') +
      ci(120, 284, 20, '#e2475a') + li('M104 276Q120 266 136 278M102 286Q120 276 138 290M110 270Q126 286 128 300', '#b83a4a', 1.6) + casetta(96, 124, 0.7, '#f4ead6', '#a6443a') + figura(102, 206, 0.35, '#2a2f45');
  });
  carta(70, ['libri', 'torre', 'luna', 'sapere', 'studio', 'sogno', 'salita', 'notte'], function (P) {
    var s = cielo(P, 'notte') + stelle(P, 40, 200) + luna(P, 128, 50, 20, true), cols = ['#c0392b', '#2a6ab0', '#3f8a5a', '#d9a63a', '#8a5ad6', '#c9763f'];
    for (var i = 0; i < 16; i++) { var y = 290 - i * 14, w = 50 - i * 1.6, dx = Math.sin(i * 1.3) * 6 + i * 1.6; s += rect((100 + dx - w / 2).toFixed(1), y, w.toFixed(1), 12, cols[i % cols.length], ' rx="2"') + rect((100 + dx - w / 2 + 3).toFixed(1), y + 2, 2, 8, '#f4ead6', op(0.6)); }
    return s + figura(126, 66, 0.32, '#0a0f2e');
  });

  carta(71, ['montagna', 'porta', 'segreto', 'luce', 'viaggio', 'sfida', 'neve', 'entrata'], function (P) {
    return cielo(P, 'alba') + pa('M-2 260L60 120L84 150L120 70L202 220L202 302L-2 302Z', '#5a6a8a') + pa('M120 70L104 100L118 96L130 110L140 92Z M60 120L52 140L64 136L72 146Z', '#f4f6fa') +
      porta(P, 112, 232, 0.9, { aperta: true, cornice: '#3a3f55', anta: '#4a5070' }) + pa('M98 236L126 236L150 302L78 302Z', '#ffe7a3', op(0.3)) + li('M60 300Q80 270 100 250', '#c9b48a', 2, ' stroke-dasharray="3 5"') + figura(70, 292, 0.45, '#2a2f45');
  });
  carta(72, ['bambino', 're', 'trono', 'corona', 'gioco', 'fantasia', 'potere', 'scatole'], function (P) {
    var scatola = function (x, y, w, h, c) { return rect(x, y, w, h, c) + li('M' + x + ' ' + (y + 6) + 'L' + (x + w) + ' ' + (y + 6), '#00000022', 1.4) + li('M' + (x + w / 2) + ' ' + y + 'L' + (x + w / 2) + ' ' + (y + 6), '#c9a77e', 2); };
    return rect(-2, -2, 204, 304, P.lin(['#f6d9a8', '#e9b87a'])) + rect(-2, 250, 204, 54, '#b07a4a') + scatola(54, 196, 92, 54, '#c9925a') + scatola(66, 150, 30, 46, '#d9a66a') + scatola(104, 160, 30, 36, '#b98250') +
      bimbo(100, 200, 1.4, '#3d7fe0') + corona(100, 138, 0.7, '#f2c14e') + li('M128 176L146 150', '#7a5a3a', 2.4) + stella(147, 148, 6, '#f2c14e') + pa('M-2 -2L40 -2L20 80Z', '#c0392b', op(0.5)) + pa('M202 -2L160 -2L180 80Z', '#c0392b', op(0.5));
  });
  carta(73, ['pesci', 'bolla', 'coppia', 'cielo', 'amore', 'fragile', 'nuvole', 'insieme'], function (P) {
    return cielo(P, 'rosa') + nuvola(40, 240, 1.4, '#ffffff', 0.8) + nuvola(166, 260, 1.6, '#ffffff', 0.8) + nuvola(150, 60, 0.8, '#ffffff', 0.5) +
      ci(100, 140, 52, '#bfe9ff', op(0.25)) + pesce(88, 132, 1.6, '#f2703a', 10) + pesce(114, 148, 1.6, '#f2c14e', -170) + bolla(P, 100, 140, 54) + bolla(P, 150, 90, 8) + bolla(P, 56, 200, 6);
  });
  carta(74, ['arcobaleno', 'ponte', 'isole', 'incontro', 'colori', 'speranza', 'cielo', 'unione'], function (P) {
    return cielo(P, 'giorno') + nuvola(100, 270, 2.2, '#ffffff', 0.9) + arcobaleno(100, 190, 76, 6) + isola(P, 30, 192, 0.8, '#7cc36a', '#8a7a6a') + isola(P, 172, 192, 0.8, '#7cc36a', '#8a7a6a') +
      casetta(26, 188, 0.6) + albero(P, 176, 188, 0.3, '#3f8a5a') + figura(36, 190, 0.3, '#2a2f45') + figura(164, 190, 0.3, '#2a2f45', true);
  });
  carta(75, ['occhio', 'nuvola', 'casa', 'controllo', 'sorveglianza', 'mistero', 'cielo', 'paura'], function (P) {
    return cielo(P, 'tempesta') + nuvola(100, 110, 2.6, '#8a92a8') + occhio(98, 102, 1.3, '#d9a63a') + prato(P, 250, '#3a4a3a', '#26322a') + casetta(100, 252, 1.4, '#d9cdb8', '#5a3a3a', '#ffe08a') + li('M98 124L98 200', '#d9a63a', 1, ' stroke-dasharray="2 5" opacity="0.6"');
  });
  carta(76, ['lupo', 'luna', 'ululato', 'ascolto', 'notte', 'canto', 'solitudine', 'orecchio'], function (P) {
    var orecchio = pa('M180 70Q196 64 196 80Q196 92 184 96Q190 84 184 78Q180 76 178 80Z', '#fbf1c7');
    return cielo(P, 'notte') + stelle(P, 50, 200) + luna(P, 150, 80, 30) + orecchio + pa('M-2 230L60 200L120 222L202 196L202 302L-2 302Z', '#141938') + lupo(70, 206, 1.4, '#1f2548') + li('M88 150q8 -6 16 -4M92 140q10 -8 20 -4', '#c9d2f0', 1.2, op(0.6));
  });
  carta(77, ['api', 'alveare', 'città', 'lavoro', 'comunità', 'miele', 'case', 'insieme'], function (P) {
    var s = cielo(P, 'oro') + li('M100 -2L100 40', '#6b4a32', 4), y, x, k = 0;
    for (y = 0; y < 6; y++) for (x = 0; x < 4 - (y === 0 || y === 5 ? 1 : 0); x++) {
      var cx = 60 + x * 26 + (y % 2) * 13 + (y === 0 || y === 5 ? 13 : 0), cy = 60 + y * 22;
      s += pa('M' + cx + ' ' + (cy - 12) + 'L' + (cx + 11) + ' ' + (cy - 6) + 'L' + (cx + 11) + ' ' + (cy + 6) + 'L' + cx + ' ' + (cy + 12) + 'L' + (cx - 11) + ' ' + (cy + 6) + 'L' + (cx - 11) + ' ' + (cy - 6) + 'Z', '#e9a23b') +
        rect(cx - 3, cy - 3, 6, 7, (k++ % 3) ? '#ffe08a' : '#7a4a1a', ' rx="1"');
    }
    return s + ape(40, 120, 1.6, -10) + ape(160, 90, 1.4, 12) + ape(150, 210, 1.2, -6) + li('M-2 262Q100 246 202 262L202 302L-2 302Z', '#8cc36a') + pa('M-2 262Q100 246 202 262L202 302L-2 302Z', '#8cc36a') + fiore(40, 260, 1.4, '#f2c14e') + fiore(170, 262, 1.4, '#ffffff');
  });
  carta(78, ['sirena', 'mare', 'coda', 'leggenda', 'tuffo', 'mistero', 'luna', 'notte'], function (P) {
    var coda = g(at(100, 196, 1.6, 8), pa('M-6 10Q-10 -10 0 -24Q10 -10 6 10Z', '#3fae9a') + pa('M0 -22Q-16 -34 -22 -30Q-12 -26 -2 -18Z', '#5fcfb8') + pa('M0 -22Q16 -34 22 -30Q12 -26 2 -18Z', '#5fcfb8') + li('M-4 0Q0 -4 4 0M-4 -8Q0 -12 4 -8', '#2a7a6a', 1));
    return cielo(P, 'notte') + stelle(P, 40, 150) + luna(P, 60, 70, 20) + mare(P, 190, '#1f3a6a', '#0a1838') + riflesso(60, 200, 24, 3, '#fbf1c7') + coda + el(100, 212, 20, 4, '#ffffff', op(0.5)) +
      ci(84, 200, 2, '#ffffff', op(0.7)) + ci(120, 196, 2.4, '#ffffff', op(0.7)) + ci(112, 186, 1.6, '#ffffff', op(0.7));
  });
  carta(79, ['nave', 'cielo', 'nuvole', 'avventura', 'pirati', 'viaggio', 'vento', 'volare'], function (P) {
    return cielo(P, 'pesca') + sole(P, 40, 70, 14, '#fff2c8') + nuvola(40, 240, 1.6, '#ffffff', 0.9) + nuvola(150, 250, 2, '#ffffff', 0.95) + nuvola(100, 280, 2.4, '#fff6f0') +
      veliero(100, 176, 2, '#5a3424', '#f4ecd8') + pa('M100 84L118 88L100 92Z', '#1a1a1a') + nuvola(170, 120, 0.7, '#ffffff', 0.6) + uccello(150, 70, 0.6, '#6a4a3a');
  });
  carta(80, ['lisca', 'pesce', 'stelle', 'notte', 'fantasma', 'ricordo', 'fine', 'nuotare'], function (P) {
    var lisca = g(at(100, 140, 2.2, -10), li('M-28 0L22 0', '#e9eef6', 2.4) + li('M-20 -10L-20 10M-12 -12L-12 12M-4 -13L-4 13M4 -12L4 12M12 -10L12 10', '#e9eef6', 1.6) +
      pa('M22 0L34 -10L32 0L34 10Z', 'none', ' stroke="#e9eef6" stroke-width="2"') + ci(-32, 0, 7, 'none', ' stroke="#e9eef6" stroke-width="2"') + ci(-34, -2, 1.6, '#e9eef6'));
    return cielo(P, 'abisso') + stelle(P, 70, 300) + alone(P, 100, 140, 60, '#bfe9ff', 0.3) + lisca + ci(70, 120, 2, '#bfe9ff', op(0.6)) + ci(62, 108, 1.4, '#bfe9ff', op(0.5));
  });
  carta(81, ['abbraccio', 'orso', 'nuvola', 'bambino', 'conforto', 'sogno', 'tenerezza', 'cielo'], function (P) {
    var orsoN = g(at(100, 160, 1), ci(0, 0, 44, '#f4f6fa') + ci(-30, -36, 14, '#f4f6fa') + ci(30, -36, 14, '#f4f6fa') + ci(0, -40, 26, '#f4f6fa') + ci(-8, -44, 2.4, '#8a92a8') + ci(8, -44, 2.4, '#8a92a8') + el(0, -34, 6, 4, '#c9cfdc') +
      ci(-40, 20, 14, '#f4f6fa') + ci(40, 20, 14, '#f4f6fa'));
    return cielo(P, 'lavanda') + stelle(P, 20, 100) + orsoN + bimbo(100, 214, 1.1, '#e2475a') + prato(P, 250, '#6a7ab0', '#4a5a90') + li('M86 176Q100 186 114 176', '#e9eef6', 6);
  });
  carta(82, ['fiammifero', 'fuoco', 'città', 'piccolo', 'luce', 'rischio', 'buio', 'calore'], function (P) {
    return rect(-2, -2, 204, 304, '#0a0a14') + alone(P, 120, 110, 110, '#ffb347', 0.4) + citta(P, 262, '#2a2236', '#ffd770', 30).replace(/height="(\d+(\.\d+)?)"/g, function (m, h) { return 'height="' + h + '"'; }) +
      g(at(120, 200, 1.4, 12), rect(-2, -60, 4, 70, '#e9d2a8') + el(0, -64, 4, 6, '#8a2a2a') + pa('M0 -90Q10 -74 0 -64Q-10 -74 0 -90Z', '#ffb347') + pa('M0 -84Q4 -74 0 -68Q-4 -74 0 -84Z', '#fff2b0'));
  });
  carta(83, ['formiche', 'stella', 'lavoro', 'insieme', 'fatica', 'sogno', 'fila', 'piccolo'], function (P) {
    var s = cielo(P, 'crepuscolo') + prato(P, 220, '#6a5a3a', '#4a3a2a') + li('M-2 250Q60 236 100 244T202 230', '#8a7a5a', 10, op(0.6));
    for (var i = 0; i < 9; i++) s += formica(20 + i * 16, 248 - i * 1.6, 1.4, -4);
    return s + stella(110, 230, 12, '#ffd86b') + alone(P, 110, 230, 24, '#fff2b0', 0.6) + formica(104, 244, 1.4) + formica(118, 244, 1.4) + li('M110 230L110 120', '#ffd86b', 0.8, ' stroke-dasharray="2 6" opacity="0.6"') + ci(110, 110, 3, '#ffd86b', op(0.7));
  });
  carta(84, ['altalena', 'nuvola', 'mare', 'infanzia', 'gioco', 'leggerezza', 'libertà', 'estate'], function (P) {
    return cielo(P, 'giorno') + nuvola(100, 50, 2.4, '#ffffff') + li('M76 58L86 170M124 58L114 170', '#6b4a32', 1.6) + rect(80, 168, 40, 5, '#8a5a3c') + bimbo(100, 170, 0.8, '#f2c14e') + mare(P, 220, '#4f9ad0', '#2a5a9a', 3) + uccello(160, 110, 0.6, '#3a4a6a') + uccello(40, 130, 0.5, '#3a4a6a');
  });

  function disegna(id) {
    var c = C[id];
    if (!c) return '';
    var P = Penna(id), corpo = c.fn(P);
    return '<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true" preserveAspectRatio="xMidYMid slice">' + P.defs() + corpo + '</svg>';
  }
  function dorso() {
    var P = Penna(0);
    var corpo = rect(0, 0, 200, 300, P.lin(['#2a1f5c', '#131833'])) + stelle(P, 40, 300, '#f5aa3e') + ci(100, 150, 50, 'none', ' stroke="#f5aa3e" stroke-width="2" opacity="0.6"') +
      ci(100, 150, 38, 'none', ' stroke="#f5aa3e" stroke-width="1" opacity="0.4"') + pa('M100 118Q82 150 100 182Q122 170 122 150Q122 130 100 118Z', '#f5aa3e', op(0.85));
    return '<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">' + P.defs() + corpo + '</svg>';
  }

  var api = {
    N: 84,
    disegna: disegna,
    parole: function (id) { return C[id] ? C[id].parole.slice() : []; },
    dorso: dorso,
    pronte: function () { return Object.keys(C).map(Number); }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VisioniCarte = api;
})(typeof window !== 'undefined' ? window : this);
