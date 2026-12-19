/* aro-real.js — aro modelado a partir de FOTO de referência, não de palpite.
 *
 * Diferença para o aro-malha.js: lá o raio era um tubo retangular afunilado, o que
 * dá "roda de carroça". Aqui o raio é uma LÂMINA com bisel, que AFURCA perto do
 * talão (o desenho real da 458: 5 raios que abrem em 10 pontas) e desce em curva
 * côncava do plano do aro até o cubo. As janelas aparecem sozinhas como o vazio
 * entre as lâminas.
 *
 * Fonte do desenho: foto Commons "Ferrari 458 Italia Wheel.jpg" (4745x3169),
 * lida em 21/11/26 23:59. Medidas de montagem: ficha do catálogo (aro, J, ET, PCD).
 *
 * Eixo de giro = Z. Face visível = +Z. Unidade = metro.
 */
(function (raiz) {
  'use strict';
  var POLEGADA = 0.0254;

  /* ---------- acumulador de malha (posicoes + indices, sem dependencia) ---------- */
  function Acc() { this.p = []; this.i = []; this.n = 0; }
  Acc.prototype.vert = function (x, y, z) { this.p.push(x, y, z); return this.n++; };
  Acc.prototype.tri = function (a, b, c) { this.i.push(a, b, c); };
  Acc.prototype.quad = function (a, b, c, d) { this.i.push(a, b, c, a, c, d); };

  /* ---------- barril: taloes, sede do pneu, labio usinado e degrau ---------- */
  function barril(acc, R, W, zFace, seg) {
    var h = W / 2;              // bordo externo do labio em +/- W/2 (paquimetro = ficha)
    var rSed = R - 0.010;       // sede do pneu
    var rOmbro = R - 0.026;     // inicio do ombro
    var rInterior = R - 0.016;  // parede interna, onde o raio encosta
    var t = 0.006;              // espessura da parede
    var passo = 0.011;          // profundidade do degrau do labio (visivel na foto)

    /* perfil radial-axial do lado de fora (z cresce para a face) */
    var fora = [
      [rSed + 0.003, -h],
      [R,            -h],
      [R - 0.002,    -h + 0.008],
      [rSed,         -h + 0.013],
      [rOmbro,       -h + 0.030],
      [rInterior,    -h + 0.042],
      [rInterior,     h - 0.030],
      [rOmbro,        h - 0.016],
      [rSed,          h - 0.008],
      [R - 0.002,     h - 0.004],
      [R,             h - 0.003],      // labio externo
      [R - 0.004,     h],              // flange do labio (a aba fina que aparece na foto)
      [rSed + 0.004,  h]
    ];
    revolve(acc, fora, seg, false);
    /* parede interna (fecha o barril por dentro) */
    var dentro = [];
    for (var i = 0; i < fora.length; i++) dentro.push([fora[i][0] - t, fora[i][1]]);
    revolve(acc, dentro, seg, true);
    /* aros de fechamento nas duas bordas */
    fechaAnel(acc, fora[0], dentro[0], seg);
    fechaAnel(acc, fora[fora.length - 1], dentro[dentro.length - 1], seg);
  }

  function revolve(acc, perfil, seg, espelhar) {
    var base = acc.n, i, j, m = perfil.length;
    for (i = 0; i < seg; i++) {
      var a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      for (j = 0; j < m; j++) acc.vert(c * perfil[j][0], s * perfil[j][0], perfil[j][1]);
    }
    for (i = 0; i < seg; i++) {
      var i2 = (i + 1) % seg;
      for (j = 0; j < m; j++) {
        var j2 = (j + 1) % m;
        var A = base + i * m + j, B = base + i * m + j2;
        var C = base + i2 * m + j2, D = base + i2 * m + j;
        if (espelhar) acc.quad(A, D, C, B); else acc.quad(A, B, C, D);
      }
    }
  }

  function fechaAnel(acc, p1, p2, seg) {
    var base = acc.n, i;
    for (i = 0; i < seg; i++) {
      var a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      acc.vert(c * p1[0], s * p1[0], p1[1]);
      acc.vert(c * p2[0], s * p2[0], p2[1]);
    }
    for (i = 0; i < seg; i++) {
      var i2 = (i + 1) % seg;
      acc.quad(base + i * 2, base + i2 * 2, base + i2 * 2 + 1, base + i * 2 + 1);
    }
  }

  /* ---------- lamina: raio biselado, com curva concava e afinamento ----------
   * ang0..ang1 = varredura angular (permite afurcar), r0..r1 = radial,
   * w = meia-largura, tk = espessura, z0..z1 = altura axial (dish),
   * curv = expoente da curva (1 = reta, >1 = afunda perto do cubo). */
  function lamina(acc, o) {
    var segs = o.segs || 8, ch = (o.chamfer || 0.003);
    var ant = null, s, k;
    /* centro da lamina interpolado em LINHA RETA entre os dois pontos polares:
       raio de roda de verdade e' reto, nao espiral. Com ang0 == ang1 vira radial puro. */
    var x0 = Math.cos(o.ang0) * o.r0, y0 = Math.sin(o.ang0) * o.r0;
    var x1 = Math.cos(o.ang1) * o.r1, y1 = Math.sin(o.ang1) * o.r1;
    var dl = Math.hypot(x1 - x0, y1 - y0) || 1;
    var tx = -(y1 - y0) / dl, ty = (x1 - x0) / dl;   // perpendicular ao eixo da lamina
    for (s = 0; s <= segs; s++) {
      var t = s / segs;
      var z = o.z0 + (o.z1 - o.z0) * Math.pow(t, o.curv || 1.4);
      var w = (o.w0 + (o.w1 - o.w0) * Math.pow(t, 0.85)) / 2;
      var tk = (o.tk0 + (o.tk1 - o.tk0) * t) / 2;
      var cx = x0 + (x1 - x0) * t, cy = y0 + (y1 - y0) * t;
      /* perfil de 8 pontos: retangulo com bisel nos quatro cantos */
      var perf = [
        [-w, -tk + ch], [-w + ch, -tk], [w - ch, -tk], [w, -tk + ch],
        [w, tk - ch], [w - ch, tk], [-w + ch, tk], [-w, tk - ch]
      ];
      var vs = [];
      for (k = 0; k < 8; k++) {
        var u = perf[k][0], v = perf[k][1];
        vs.push(acc.vert(cx + tx * u, cy + ty * u, z + v));
      }
      if (ant) {
        for (k = 0; k < 8; k++) {
          var k2 = (k + 1) % 8;
          acc.quad(ant[k], ant[k2], vs[k2], vs[k]);
        }
      } else {
        for (k = 2; k < 8; k++) acc.tri(vs[0], vs[k - 1], vs[k]); // tampa do lado do cubo
      }
      ant = vs;
    }
    for (k = 2; k < 8; k++) acc.tri(ant[0], ant[k], ant[k - 1]);   // tampa do lado do talão
  }

  /* ---------- cubo: face circular, alojamento dos parafusos e tampa ---------- */
  function cubo(acc, rb, rFora, zFace, prof, pcd, furos, seg) {
    var z = zFace - prof;
    var perf = [
      [rb, zFace - 0.002],
      [rFora, zFace - 0.002],
      [rFora + 0.004, zFace - 0.012],
      [rFora + 0.004, z - 0.008],
      [rFora - 0.006, z],
      [rb, z]
    ];
    revolve(acc, perf, seg, false);
    /* parede do furo central (cubo vazado, como na foto) */
    revolve(acc, [[rb, z], [rb, zFace - 0.002]], seg, true);

    /* tampa central: disco polido no meio do cubo (o emblema mora aqui) */
    revolve(acc, [[0.0001, zFace - 0.002], [0.030, zFace - 0.002]], 48, false);
    revolve(acc, [[0.030, zFace - 0.002], [0.030, zFace - 0.010]], 48, true);

    /* alojamentos: cada parafuso mora num poço escuro */
    var rPcd = pcd / 2000, rPoco = 0.0165, rPar = 0.0092;
    for (var f = 0; f < furos; f++) {
      var a = (f / furos) * Math.PI * 2 + Math.PI / furos;
      var cx = Math.cos(a) * rPcd, cy = Math.sin(a) * rPcd;
      poco(acc, cx, cy, zFace - 0.002, rPoco, 0.019, 16);   // poço fundo
      poco(acc, cx, cy, zFace - 0.006, rPar, 0.006, 12);    // cabeça do parafuso
    }
  }

  function poco(acc, cx, cy, z0, r, prof, seg) {
    var base = acc.n, i, z1 = z0 - prof;
    for (i = 0; i < seg; i++) {
      var a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      acc.vert(cx + c * r, cy + s * r, z0);
      acc.vert(cx + c * r * 0.80, cy + s * r * 0.80, z1);
    }
    for (i = 0; i < seg; i++) {
      var i2 = (i + 1) % seg;
      acc.quad(base + i * 2, base + i2 * 2, base + i2 * 2 + 1, base + i * 2 + 1);
    }
    var c0 = acc.vert(cx, cy, z1);
    for (i = 0; i < seg; i++) {
      var i3 = (i + 1) % seg;
      acc.tri(c0, base + i3 * 2 + 1, base + i * 2 + 1);
    }
  }

  /* ---------- DESENHOS ---------- */
  var DESENHOS = {};

  /* Ferrari 458 (foto de referencia): 5 raios que afurcam em 10 pontas.
   * Cada grupo: tronco curto no cubo -> duas laminas que abrem para o talao. */
  DESENHOS.f458 = function (acc, g) {
    var R = g.R, W = g.W, zF = g.zFace, rHub = g.rHub;
    var segs = 10;
    for (var i = 0; i < 5; i++) {
      var A = (i / 5) * Math.PI * 2;
      /* tronco: do cubo ate o ponto de afurcacao */
      lamina(acc, {
        segs: 8, r0: rHub, r1: R * 0.55, ang0: A, ang1: A,
        w0: 0.055, w1: 0.086, tk0: 0.032, tk1: 0.024,
        z0: zF - 0.074, z1: zF - 0.040, curv: 1.7, chamfer: 0.004
      });
      /* duas laminas: abrem ~7,5 graus cada e afinam para fora */
      for (var l = -1; l <= 1; l += 2) {
        lamina(acc, {
          segs: segs, r0: R * 0.53, r1: R - 0.014,
          ang0: A + l * 0.012, ang1: A + l * 0.135,
          w0: 0.082, w1: 0.042, tk0: 0.026, tk1: 0.012,
          z0: zF - 0.040, z1: zF - 0.004, curv: 1.10, chamfer: 0.003
        });
      }
    }
  };

  /* 5 raios simples (para comparar): mesma mecanica, sem afurcacao */
  DESENHOS.simples5 = function (acc, g) {
    var R = g.R, zF = g.zFace;
    for (var i = 0; i < 5; i++) {
      var A = (i / 5) * Math.PI * 2;
      lamina(acc, {
        segs: 10, r0: g.rHub, r1: R - 0.020, ang0: A, ang1: A,
        w0: 0.040, w1: 0.070, tk0: 0.030, tk1: 0.018,
        z0: zF - 0.052, z1: zF - 0.004, curv: 1.35, chamfer: 0.004
      });
    }
  };

  /* monta o aro inteiro a partir da ficha */
  function constroi(ficha, nomeDesenho) {
    var f = ficha, des = DESENHOS[nomeDesenho || f.desenho || 'f458'];
    if (!des) throw new Error('aro-real: desenho desconhecido ' + nomeDesenho);
    var R = (+f.aroPol * POLEGADA) / 2;
    var W = +f.larguraPol * POLEGADA;
    var zFace = (+f.et) / 1000;
    var rb = (+f.cubo) / 2000;
    var rHub = Math.max(rb + 0.034, 0.068);   // circulo dos parafusos (57 mm) + parede
    var SEG = 96;

    var acc = new Acc();
    barril(acc, R, W, zFace, SEG);
    cubo(acc, rb, rHub, zFace, 0.040, +f.pcd, +f.furos || 5, SEG);
    des(acc, { R: R, W: W, zFace: zFace, rb: rb, rHub: rHub });

    var pos = new Float32Array(acc.p), idx = new Uint32Array(acc.i);
    /* medidas reais da malha, para conferir contra a ficha */
    var rMax = 0, zMin = 1e9, zMax = -1e9;
    for (var k = 0; k < pos.length; k += 3) {
      var r = Math.hypot(pos[k], pos[k + 1]);
      if (r > rMax) rMax = r;
      if (pos[k + 2] < zMin) zMin = pos[k + 2];
      if (pos[k + 2] > zMax) zMax = pos[k + 2];
    }
    return {
      posicoes: pos, indices: idx,
      triangulos: acc.i.length / 3,
      medida: { diametro_mm: rMax * 2000, largura_mm: (zMax - zMin) * 1000 },
      ficha: { aroPol: +f.aroPol, larguraPol: +f.larguraPol, et: +f.et, pcd: +f.pcd, furos: +f.furos, cubo: +f.cubo }
    };
  }

  var api = { constroi: constroi, DESENHOS: DESENHOS, Acc: Acc, lamina: lamina };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  raiz.AroReal = api;
})(typeof window !== 'undefined' ? window : globalThis);
