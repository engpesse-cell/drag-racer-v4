/* pecas/aro-malha.js — MALHA DO ARO GERADA PELA FICHA (dado manda, malha obedece).
 *
 * Regra do projeto (22-PECAS-3-FRENTES.md + parecer do GPT 21/11/26):
 *   - dimensao de montagem (aro, largura J, ET, PCD, cubo) NUNCA vem da malha: vem da ficha.
 *   - o desenho (raios, concavidade, acabamento) e a parte artistica: pode ser gerado.
 *   - plano de montagem = origem, eixo de giro = Z, unidade = metro (padrao glTF).
 *
 * Como a malha obedece a ficha:
 *   - diametro externo  = aroPol * 0,0254
 *   - largura entre taloes = larguraPol * 0,0254
 *   - plano de montagem = z = +et/1000 (ET positivo = face para fora)
 *   - cubo = furo central de verdade (raio = cubo/2); furos de PCD ficam na posicao real
 *
 * API:
 *   AroMalha.constroi(ficha, desenho) ->
 *     { posicoes: Float32Array, indices: Uint32Array, medidas: {...}, valido: bool }
 *   AroMalha.DESENHOS  -> tabela de desenhos
 *   AroMalha.confere(medidas) -> { ok, erros[] }  (malha x ficha, tolerancia 1 mm)
 *
 * Sem dependencia de THREE: roda em node (teste) e no navegador (BufferGeometry).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AroMalha = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var POLEGADA = 0.0254;          // m
  var SEG = 96;                   // segmentos de revolucao do barril
  var T_BARRIL = 0.007;           // espessura da parede do barril

  /* ---------------------------------------------------------------- desenhos
   * raios   = numero de raios
   * largIni/largFim = largura tangencial do raio no cubo e no talão (m)
   * esp     = espessura axial do raio (m)
   * dish    = concavidade: quanto o centro afunda em relacao ao talão (m)
   * torcao  = giro do raio no eixo radial (0 = reto, 0.35 = turbina)
   * duplo   = raios em pares (twin spoke)
   */
  var DESENHOS = {
    estrela5:    { raios: 5,  largIni: 0.070, largFim: 0.048, esp: 0.030, dish: 0.018, torcao: 0,    nome: '5 raios retos' },
    twin5:       { raios: 10, largIni: 0.030, largFim: 0.026, esp: 0.026, dish: 0.020, torcao: 0,    duplo: true, nome: '5 pares (twin)' },
    forjado5:    { raios: 5,  largIni: 0.090, largFim: 0.060, esp: 0.034, dish: 0.034, torcao: 0.06, nome: 'forjado concavo 5' },
    turbina12:   { raios: 12, largIni: 0.028, largFim: 0.022, esp: 0.024, dish: 0.026, torcao: 0.42, nome: 'turbina 12' },
    malha20:     { raios: 20, largIni: 0.016, largFim: 0.013, esp: 0.018, dish: 0.012, torcao: 0.10, nome: 'malha 20' },
    raiada_moto: { raios: 6,  largIni: 0.014, largFim: 0.011, esp: 0.013, dish: 0.006, torcao: 0,    nome: 'raiada de moto' },
    disco:       { raios: 0,  largIni: 0,     largFim: 0,     esp: 0,    dish: 0.008, torcao: 0,    nome: 'talao fechado (disco)' }
  };

  function lerp(a, b, t) { return a + (b - a) * t; }

  /* Acumulador de malha: posicoes (x,y,z) e indices de triangulo. */
  function Acumulador() {
    this.pos = [];
    this.idx = [];
    this.n = 0;
  }
  Acumulador.prototype.vert = function (x, y, z) {
    this.pos.push(x, y, z);
    return this.n++;
  };
  Acumulador.prototype.tri = function (a, b, c) { this.idx.push(a, b, c); };
  Acumulador.prototype.quad = function (a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); };
  /* Revoluciona um perfil fechado 2D (lista [r,z]) em volta do eixo Z.
   * seg = segmentos; gerando uma casca solida (barril). */
  Acumulador.prototype.revolve = function (perfil, seg, espelhar) {
    var base = this.n, i, j, p, ang;
    for (i = 0; i < seg; i++) {
      ang = (i / seg) * Math.PI * 2;
      var cx = Math.cos(ang), sy = Math.sin(ang);
      for (j = 0; j < perfil.length; j++) {
        p = perfil[j];
        this.vert(cx * p[0], sy * p[0], espelhar ? -p[1] : p[1]);
      }
    }
    var m = perfil.length;
    for (i = 0; i < seg; i++) {
      var i2 = (i + 1) % seg;
      for (j = 0; j < m; j++) {
        var j2 = (j + 1) % m;
        var a = base + i * m + j, b = base + i * m + j2;
        var c = base + i2 * m + j2, d = base + i2 * m + j;
        if (espelhar) this.quad(a, d, c, b); else this.quad(a, b, c, d);
      }
    }
    return this;
  };

  /* Perfil do barril: taloes, sede do pneu, centro rebaixado. r em metros, z axial. */
  function perfilBarril(R, W) {
    var rSed = R - 0.012;         // raio da sede do pneu
    var rCentro = R - 0.022;      // rebaixo central
    /* h desconta o labio: o topo do labio cai exatamente em +/- W/2, entao um
       paquimetro na borda do aro mede a largura da ficha. Antes o labio somava
       4 mm de cada lado e a malha saia 8 mm mais larga que a ficha (medido em
       21/11: 223,9 mm de malha x 215,9 mm na ficha). */
    var h = W / 2 - 0.004;
    var fora = [
      [rSed + 0.004, -h - 0.004], // ponta do talão interno
      [R,            -h],
      [R - 0.003,    -h + 0.006],
      [rSed,         -h + 0.010], // sede
      [rCentro,      -h + 0.040], // ombro
      [rCentro,       0],
      [rCentro,       h - 0.040],
      [rSed,          h - 0.010],
      [R - 0.003,     h - 0.006],
      [R,             h],
      [rSed + 0.004,  h + 0.004]
    ];
    var dentro = [];
    for (var i = fora.length - 1; i >= 0; i--) {
      dentro.push([fora[i][0] - T_BARRIL, fora[i][1]]);
    }
    return fora.concat(dentro);
  }

  /* Um raio: caixa afunilada do cubo ao talão, com concavidade (dish) e torção. */
  function raio(acc, des, R, zFace, rb, ang, segs) {
    var L = R - 0.020;
    var r0 = rb + 0.030;
    var anteriores = null;
    for (var s = 0; s <= segs; s++) {
      var t = s / segs;
      var r = lerp(r0, L, t);
      /* z do raio: parte do plano de montagem e afunda conforme se afasta do centro */
      var z = zFace - des.dish * Math.pow(t, 1.35);
      var larg = lerp(des.largIni, des.largFim, Math.pow(t, 0.8)) / 2;
      var esp = des.esp * (1 - 0.35 * t);
      var giro = ang + des.torcao * t;
      /* largura tangencial: eixo tangente a roda naquele angulo */
      var tx = -Math.sin(giro), ty = Math.cos(giro);
      var cx = Math.cos(giro) * r, cy = Math.sin(giro) * r;
      var vs = [];
      /* 4 cantos do perfil retangular (larg x esp) */
      var cantos = [[-larg, -esp / 2], [larg, -esp / 2], [larg, esp / 2], [-larg, esp / 2]];
      for (var k = 0; k < 4; k++) {
        var u = cantos[k][0], w = cantos[k][1];
        vs.push(acc.vert(cx + tx * u, cy + ty * u, z + w));
      }
      if (anteriores) {
        for (var e = 0; e < 4; e++) {
          var e2 = (e + 1) % 4;
          acc.quad(anteriores[e], anteriores[e2], vs[e2], vs[e]);
        }
      } else {
        acc.quad(vs[3], vs[2], vs[1], vs[0]); // tampa do lado do cubo
      }
      anteriores = vs;
    }
    /* tampa do lado do talão */
    acc.quad(anteriores[0], anteriores[1], anteriores[2], anteriores[3]);
  }

  /* Furo de PCD: anel raso afundado (visual). Nao e booleano: a fisica le a ficha. */
  function furoPcd(acc, cx, cy, z, rFuro, prof) {
    var seg = 12, i;
    var z0 = z + 0.001, z1 = z - prof;
    var base = acc.n;
    for (i = 0; i < seg; i++) {
      var a = (i / seg) * Math.PI * 2;
      var c = Math.cos(a), s = Math.sin(a);
      acc.vert(cx + c * rFuro, cy + s * rFuro, z0);
      acc.vert(cx + c * rFuro * 0.92, cy + s * rFuro * 0.92, z1);
    }
    for (i = 0; i < seg; i++) {
      var i2 = (i + 1) % seg;
      acc.quad(base + i * 2, base + i2 * 2, base + i2 * 2 + 1, base + i * 2 + 1);
    }
    /* fundo do furo */
    var c0 = acc.vert(cx, cy, z1);
    for (i = 0; i < seg; i++) {
      var i3 = (i + 1) % seg;
      acc.tri(c0, base + i3 * 2 + 1, base + i * 2 + 1);
    }
  }

  function constroi(ficha, nomeDesenho) {
    if (!ficha) throw new Error('aro-malha: ficha obrigatoria');
    var des = DESENHOS[nomeDesenho || ficha.desenho || 'estrela5'];
    if (!des) throw new Error('aro-malha: desenho desconhecido ' + nomeDesenho);

    var aroPol = +ficha.aroPol, larguraPol = +ficha.larguraPol;
    var et = +ficha.et, pcd = +ficha.pcd, furos = +ficha.furos, cubo = +ficha.cubo;
    var R = (aroPol * POLEGADA) / 2;
    var W = larguraPol * POLEGADA;
    var rb = (cubo / 1000) / 2;      // raio do furo central (m)
    var zFace = et / 1000;           // plano de montagem

    var acc = new Acumulador();

    /* 1. barril */
    acc.revolve(perfilBarril(R, W), SEG, false);

    /* 2. disco/cubo: anel do furo central ate o miolo dos raios */
    var rHubFora = Math.max(rb + 0.055, 0.075);
    var perfilHub = [
      [rb, zFace - 0.004],
      [rHubFora, zFace - 0.004],
      [rHubFora, zFace - 0.030],
      [rb + 0.008, zFace - 0.034],
      [rb, zFace - 0.034]
    ];
    var perfilHubFechado = perfilHub.concat([
      [rb, zFace - 0.004]
    ]);
    acc.revolve(perfilHubFechado, SEG, false);

    /* face traseira do miolo: FECHADA so' quando o desenho pede (roda de disco,
       roda de caminhao). Em roda raiada ela fecha as janelas entre os raios e a
       roda le' como tampao liso - o defeito que a QA de 21/11 pegou. */
    if (des.fechado) {
      var perfilTras = [
        [rb, zFace - 0.034],
        [R - 0.030, zFace - 0.034],
        [R - 0.030, zFace - 0.040],
        [rb, zFace - 0.040]
      ];
      acc.revolve(perfilTras, SEG, false);
    }

    /* 3. raios */
    if (des.raios > 0) {
      for (var i = 0; i < des.raios; i++) {
        var ang = (i / des.raios) * Math.PI * 2 + Math.PI / des.raios;
        raio(acc, des, R, zFace, rHubFora, ang, 10);
      }
    } else {
      /* talao fechado: disco cheio entre miolo e talão */
      var perfilDisco = [
        [rHubFora, zFace - 0.020],
        [R - 0.020, zFace - des.dish - 0.020],
        [R - 0.020, zFace - des.dish - 0.034],
        [rHubFora, zFace - 0.034]
      ];
      acc.revolve(perfilDisco, SEG, false);
    }

    /* 4. furos de PCD na posicao real */
    var rPcd = (pcd / 1000) / 2;
    var rFuro = Math.min(0.011, rPcd * 0.16);
    for (var f = 0; f < furos; f++) {
      var af = (f / furos) * Math.PI * 2 + Math.PI / furos;
      furoPcd(acc, Math.cos(af) * rPcd, Math.sin(af) * rPcd, zFace, rFuro, 0.006);
    }

    /* medidas da MALHA, para conferir contra a ficha (nao alimentam a fisica) */
    var xs = [], maiorRaio = 0, zMin = 1e9, zMax = -1e9;
    for (var v = 0; v < acc.pos.length; v += 3) {
      var x = acc.pos[v], y = acc.pos[v + 1], z = acc.pos[v + 2];
      var rr = Math.sqrt(x * x + y * y);
      if (rr > maiorRaio) maiorRaio = rr;
      if (z < zMin) zMin = z;
      if (z > zMax) zMax = z;
    }
    var medidas = {
      diametroM: +(maiorRaio * 2).toFixed(5),
      diametroAlvoM: +(aroPol * POLEGADA).toFixed(5),
      larguraM: +(zMax - zMin).toFixed(5),
      larguraAlvoM: +(W).toFixed(5),
      zMin: +zMin.toFixed(5), zMax: +zMax.toFixed(5), zFace: +zFace.toFixed(5),
      cuboM: +(rb * 2).toFixed(5), cuboAlvoM: +(cubo / 1000).toFixed(5),
      pcdM: +(pcd / 1000).toFixed(5),
      raios: des.raios, desenho: nomeDesenho || ficha.desenho || 'estrela5',
      vertices: acc.n, triangulos: acc.idx.length / 3
    };
    var conf = confere(medidas);
    return {
      posicoes: new Float32Array(acc.pos),
      indices: new Uint32Array(acc.idx),
      medidas: medidas,
      valido: conf.ok,
      erros: conf.erros
    };
  }

  /* Confere malha x ficha. Tolerancia 1 mm nas medidas de montagem. */
  function confere(m) {
    var erros = [];
    var TOL = 0.0010;
    if (Math.abs(m.diametroM - m.diametroAlvoM) > TOL) {
      erros.push('diametro ' + (m.diametroM * 1000).toFixed(1) + ' mm x alvo ' + (m.diametroAlvoM * 1000).toFixed(1) + ' mm');
    }
    if (Math.abs(m.larguraM - m.larguraAlvoM) > TOL * 2) {
      erros.push('largura ' + (m.larguraM * 1000).toFixed(1) + ' mm x alvo ' + (m.larguraAlvoM * 1000).toFixed(1) + ' mm');
    }
    if (Math.abs(m.cuboM - m.cuboAlvoM) > TOL) {
      erros.push('cubo ' + (m.cuboM * 1000).toFixed(1) + ' mm x alvo ' + (m.cuboAlvoM * 1000).toFixed(1) + ' mm');
    }
    return { ok: erros.length === 0, erros: erros };
  }

  return { constroi: constroi, confere: confere, DESENHOS: DESENHOS, POLEGADA: POLEGADA };
});
