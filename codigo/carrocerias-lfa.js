/* =====================================================================
   carrocerias-lfa.js — carroceria do LEXUS LFA (2010-2012) em three.js
   Malha própria construída em CÓDIGO. 1 unidade = 1 metro · nariz para +X
   (sentido da pista) · pneu em y = 0.

   FICHA REAL — fonte: Wikipédia (Lexus LFA, infobox de dimensões) + ficha de
   pneus de fábrica 265/35R20 (diant.) e 305/30R20 (tras.):
       comprimento 4,505 m · largura 1,895 m · altura 1,220 m
       entre-eixos 2,605 m · peso 1.580 kg · V10 4.8 1LR-GUE 560 cv / 480 Nm
       pneu diant. Ø 0,6935 m · tras. Ø 0,691 m (aro 20" nos dois)

   BITOLA (não está no infobox): DERIVADA da carroceria e do pneu
       dianteira 1,585 m · traseira 1,575 m — e conferida por medir(), que lê a
       posição dos 4 grupos de roda na malha construída.

   MÉTODO (o mesmo que fechou o EJ25, e a diferença em relação à v1 deste
   arquivo, reprovada no print): a chapa é um loft de anel ABERTO embaixo
   (sem tampa), e a CABINE é um SÓLIDO próprio por cima da cintura. Vidro é
   pele sobre o topo da cabine + janelas laterais 1 cm FORA do costado. Na v1 o
   anel fechava o teto no próprio corpo e os vidros ficavam dentro da chapa: o
   carro lia como sabonete vermelho.

   Carregado por <script> clássico (sem import/export).
   API:  window.CarroceriasLFA.lfa(corHex) -> THREE.Group
         window.CarroceriasLFA.medidas    -> MED (metros, da ficha)
         window.CarroceriasLFA.medir(g)   -> medidas tiradas da MALHA
   ===================================================================== */
(function () {
  'use strict';

  var T = window.THREE;
  if (!T) { console.error('carrocerias-lfa.js: carregue three.js antes deste arquivo'); return; }

  /* ---------------------------------------------------------------- FICHA */
  var MED = {
    comp: 4.505, larg: 1.895, alt: 1.220,
    entreEixos: 2.605, bitolaD: 1.585, bitolaT: 1.575,
    aro: 0.6935, aroTras: 0.691,
    ano: '2010-2012', peso: 1580,
    fonte: 'Wikipedia Lexus LFA (4.505 x 1.895 x 1.220, entre-eixos 2.605) + pneu 265/35R20 e 305/30R20'
  };

  var X_F = MED.comp / 2;
  var X_R = -X_F;
  var X_EIXO_D = MED.entreEixos / 2;
  var X_EIXO_T = -MED.entreEixos / 2;
  var Z_RODA_D = MED.bitolaD / 2;
  var Z_RODA_T = MED.bitolaT / 2;
  var MEIA_LARG = MED.larg / 2;
  var W_CHAPA = MEIA_LARG - 0.014;
  var Y_TETO = MED.alt;
  var Y_CINTA = 0.868;                  // cintura na base do para-brisa

  function interp(tab, x) {
    if (x <= tab[0][0]) return tab[0][1];
    for (var i = 1; i < tab.length; i++) {
      if (x <= tab[i][0]) {
        var a = tab[i - 1], b = tab[i];
        var t = (x - a[0]) / (b[0] - a[0] || 1);
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return tab[tab.length - 1][1];
  }

  /* cintura (linha de base do vidro) — nariz baixo, sobe no para-brisa, cauda alta */
  var TOPO = [
    [-2.2525, 0.952], [-2.150, 0.968], [-2.000, 0.975], [-1.800, 0.974],
    [-1.550, 0.962], [-1.350, 0.938], [-1.150, 0.900], [-0.950, 0.874],
    [-0.600, 0.862], [-0.200, 0.864], [0.200, 0.878], [0.550, 0.905],
    [0.950, 0.930], [1.250, 0.940], [1.550, 0.925], [1.800, 0.892],
    [2.000, 0.858], [2.150, 0.828], [2.2525, 0.800]
  ];

  /* meia-largura da chapa */
  // MEDIDO na comparação com foto (17/11): a cauda estava afinando demais e lia como
  // cunha; o LFA tem traseira LARGA e alta. O nariz também estava em bico.
  var LARG = [
    [-2.2525, 0.868], [-2.150, 0.898], [-2.000, 0.912], [-1.800, 0.918],
    [-1.300, W_CHAPA], [-0.400, W_CHAPA], [0.500, W_CHAPA], [1.200, 0.932],
    [1.600, 0.922], [1.900, 0.892], [2.100, 0.848], [2.2525, 0.806]
  ];

  /* fundo da chapa: soleira + os dois vãos de roda (elipse) — o pneu entra neles */
  function fundoY(x) {
    var y = 0.118;
    var arcos = [[X_EIXO_D, 0.545, 0.725], [X_EIXO_T, 0.535, 0.712]];
    for (var i = 0; i < arcos.length; i++) {
      var dx = Math.abs(x - arcos[i][0]);
      if (dx < arcos[i][1]) {
        var t = dx / arcos[i][1];
        var h = 0.118 + (arcos[i][2] - 0.118) * Math.sqrt(Math.max(0, 1 - t * t));
        if (h > y) y = h;
      }
    }
    return y;
  }

  /* ------------------------------------------------------------- artesanato */
  function malha(geo, mat, nome) {
    var m = new T.Mesh(geo, mat);
    m.name = nome || 'chapa';
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function prancha(p1, p2, p3, p4, mat, nome) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([
      p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2], p4[0], p4[1], p4[2]
    ], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return malha(g, mat, nome);
  }

  /* loft de anéis [y, z] ao longo de X. `fechado` fecha o anel; `tampas:false`
     deixa as pontas abertas (chapa do carro não tem tampa de sabonete). */
  function loft(xs, anelFn, op) {
    op = op || {};
    var aneis = xs.map(function (x, i) { return anelFn(x, i); });
    var n = aneis[0].length, pos = [], idx = [], i, j;
    for (i = 0; i < xs.length; i++) {
      for (j = 0; j < n; j++) pos.push(xs[i], aneis[i][j][0], aneis[i][j][1]);
    }
    var pares = op.fechado ? n : n - 1;
    for (i = 0; i < xs.length - 1; i++) {
      for (j = 0; j < pares; j++) {
        var j2 = (j + 1) % n;
        var a = i * n + j, b = i * n + j2, c = (i + 1) * n + j2, d = (i + 1) * n + j;
        idx.push(a, b, c, a, c, d);
      }
    }
    if (op.tampas) {
      var f = (xs.length - 1) * n;
      for (j = 1; j < n - 1; j++) { idx.push(f, f + j, f + j + 1); idx.push(0, j + 1, j); }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* pele de vidro sobre o topo (para-brisa / vigia): lista [x, y, meia-largura] */
  function peleVidro(lista, mat, nome) {
    var xs = lista.map(function (p) { return p[0]; });
    var g = loft(xs, function (x) {
      var i = xs.indexOf(x);
      return [[lista[i][1], -lista[i][2]], [lista[i][1], lista[i][2]]];
    }, { tampas: false });
    return malha(g, mat, nome);
  }

  function caixa(pai, mat, cx, cy, cz, sx, sy, sz, nome) {
    var m = malha(new T.BoxGeometry(sx, sy, sz), mat, nome);
    m.position.set(cx, cy, cz);
    pai.add(m);
    return m;
  }

  /* --------------------------------------------------------------- materiais */
  function linear(h) { return new T.Color(h).convertSRGBToLinear(); }

  function materiais(corHex) {
    var cor = corHex === undefined ? 0xb3121a : corHex;
    if (typeof cor === 'string') cor = parseInt(cor.replace('#', ''), 16);
    return {
      lataria: new T.MeshStandardMaterial({ color: linear(cor), roughness: 0.42, metalness: 0.20, flatShading: true }),
      vidro: new T.MeshStandardMaterial({ color: linear(0x0b1116), roughness: 0.10, metalness: 0.45, transparent: true, opacity: 0.88, side: T.DoubleSide, flatShading: true }),
      escuro: new T.MeshStandardMaterial({ color: linear(0x0d1014), roughness: 0.74, metalness: 0.12, flatShading: true }),
      poco: new T.MeshStandardMaterial({ color: linear(0x05070a), roughness: 0.98, metalness: 0.05, flatShading: true }),
      cromo: new T.MeshStandardMaterial({ color: linear(0x9aa3ab), roughness: 0.28, metalness: 0.88, flatShading: true }),
      pneu: new T.MeshStandardMaterial({ color: linear(0x0e1013), roughness: 0.96, metalness: 0.02, flatShading: true }),
      // MEDIDO na comparação com a foto (17/11): aro escuro fazia a roda ler pequena.
      aro: new T.MeshStandardMaterial({ color: linear(0xd7dde3), roughness: 0.22, metalness: 0.55, flatShading: true }),
      disco: new T.MeshStandardMaterial({ color: linear(0x3a3f45), roughness: 0.55, metalness: 0.60, flatShading: true }),
      farol: new T.MeshStandardMaterial({ color: linear(0xcdd8e2), roughness: 0.12, metalness: 0.30, emissive: linear(0x1c2833), emissiveIntensity: 0.28, flatShading: true }),
      lanterna: new T.MeshStandardMaterial({ color: linear(0x8c1a14), roughness: 0.30, metalness: 0.18, emissive: linear(0x5a0c08), emissiveIntensity: 0.45, flatShading: true })
    };
  }

  /* ------------------------------------------------------------------ RODA */
  function roda(M, raioPneu, larguraPneu, raioAro, nome) {
    var g = new T.Group();
    g.name = nome;

    var pneu = new T.Mesh(new T.CylinderGeometry(raioPneu, raioPneu, larguraPneu, 34, 1, true), M.pneu);
    pneu.rotation.x = Math.PI / 2;
    pneu.castShadow = true;
    g.add(pneu);

    [-1, 1].forEach(function (s) {
      var f = new T.Mesh(new T.RingGeometry(raioAro * 1.02, raioPneu, 34, 1), M.pneu);
      f.position.z = s * larguraPneu / 2;
      f.castShadow = true;
      g.add(f);
    });

    var talao = new T.Mesh(new T.RingGeometry(raioAro * 0.94, raioAro * 1.02, 34, 1), M.aro);
    talao.position.z = larguraPneu / 2 - 0.012;
    g.add(talao);

    var disco = new T.Mesh(new T.CylinderGeometry(raioAro * 0.66, raioAro * 0.66, 0.026, 26), M.disco);
    disco.rotation.x = Math.PI / 2;
    disco.position.z = -0.012;
    g.add(disco);

    for (var i = 0; i < 5; i++) {
      var a = i * (Math.PI * 2 / 5);
      var braco = new T.Mesh(new T.BoxGeometry(raioAro * 0.78, 0.050, 0.028), M.aro);
      braco.position.set(Math.sin(a) * raioAro * 0.40, Math.cos(a) * raioAro * 0.40, larguraPneu / 2 - 0.030);
      braco.rotation.z = -a;
      g.add(braco);
    }
    var cubo = new T.Mesh(new T.CylinderGeometry(raioAro * 0.19, raioAro * 0.19, 0.055, 18), M.cromo);
    cubo.rotation.x = Math.PI / 2;
    cubo.position.z = larguraPneu / 2 - 0.020;
    g.add(cubo);

    g.userData.raioPneu = raioPneu;
    g.userData.raioAro = raioAro;
    return g;
  }

  /* ------------------------------------------------------------------ CORPO */
  function lfa(corHex) {
    var M = materiais(corHex);
    var g = new T.Group();
    g.name = 'LFA';

    /* ---------- 1. CHAPA: anel ABERTO embaixo, loft do nariz à cauda ---------- */
    var xs = [];
    [-2.2525, -2.150, -2.020, -1.880, -1.700, -1.500, -1.300, -1.100, -0.900,
     -0.700, -0.500, -0.300, -0.100, 0.100, 0.300, 0.500, 0.700, 0.950,
     1.200, 1.400, 1.600, 1.800, 1.960, 2.100, 2.200, 2.2525].forEach(function (v) { xs.push(v); });
    // amostras dos arcos de roda (é o que faz o vão aparecer em curva)
    [[X_EIXO_D, 0.545], [X_EIXO_T, 0.535]].forEach(function (ar) {
      [1, 0.94, 0.80, 0.60, 0.32, 0].forEach(function (f) {
        xs.push(+(ar[0] - ar[1] * f).toFixed(4));
        xs.push(+(ar[0] + ar[1] * f).toFixed(4));
      });
    });
    xs = xs.filter(function (v, i) { return xs.indexOf(v) === i; }).sort(function (a, b) { return a - b; });

    /* REBAIXO DA PORTA (medido na foto, 17/11): o costado do LFA não é plano —
       ele afunda ~12 mm entre a soleira e o ombro, na faixa das portas. Sem isso o
       carro lia como laje. A depressão é aplicada só no meio da lateral; soleira e
       ombro ficam na largura da ficha. */
    function anelCorpo(x) {
      var w = interp(LARG, x);
      var wb = w - 0.150;               // assoalho mais estreito que a lateral
      var wt = w - 0.120;               // ombro: quebra entre costado e capô/tampa
      var yt = interp(TOPO, x);         // cintura
      var yb = fundoY(x);
      var ylow = Math.max(0.330, yb + 0.020);
      var ymid = yt - 0.095;
      if (ylow > ymid - 0.020) ylow = ymid - 0.020;
      // portas: entre o eixo dianteiro e o traseiro, sem invadir o vão de roda
      var naPorta = (x < 0.62 && x > -1.02) ? 1 : 0;
      var wmid = w - 0.012 * naPorta;
      return [
        [yb, -wb], [ylow, -w], [ymid, -wmid], [yt, -wt],
        [yt + 0.020, 0],
        [yt, wt], [ymid, wmid], [ylow, w], [yb, wb]
      ];
    }
    // tampas: o nariz e a cauda FECHAM (sem elas via-se o interior e a cauda lia como cunha)
    var corpo = malha(loft(xs, anelCorpo, { tampas: true }), M.lataria, 'chapa');
    g.add(corpo);

    // assoalho escuro (fecha a vista por baixo) + poços de roda (o pneu não fica solto)
    caixa(g, M.poco, 0.050, 0.150, 0, 3.700, 0.070, 1.360, 'assoalho');
    [X_EIXO_D, X_EIXO_T].forEach(function (ax, i) {
      var R = i === 0 ? MED.aro / 2 : MED.aroTras / 2;
      caixa(g, M.poco, ax, R + 0.030, 0, 1.000, 0.080, 1.560, 'poco');
      caixa(g, M.poco, ax, R * 0.62, 0, 0.940, R * 0.70, 1.100, 'poco-int');
    });

    /* ---------- 1b. DETALHES QUE A FOTO EXIGE (lista do portão, 17/11) ----------
       Cada peça aqui existe porque a comparação lado a lado reprovou a ausência. */

    // (a) LÁBIO DO PARA-LAMA: arco em cor de carroceria abraçando o pneu.
    //     Antes o vão de roda era um buraco escuro — era o item 5 da lista.
    [[X_EIXO_D, 0.418, 0.265, Z_RODA_D], [X_EIXO_T, 0.412, 0.305, Z_RODA_T]].forEach(function (ar) {
      [-1, 1].forEach(function (s) {
        var z = s * (ar[3] + ar[2] / 2 - 0.010);   // na face externa do pneu, 1 cm para dentro
        var m = new T.Mesh(new T.TorusGeometry(ar[1], 0.013, 8, 26, Math.PI), M.lataria);
        m.position.set(ar[0], ar[1] * 0.86, z);
        m.castShadow = true;
        g.add(m);
      });
    });

    // (b) ENTRADA DE AR LATERAL atrás da porta — assinatura do LFA (item 6).
    [-1, 1].forEach(function (s) {
      var wS = interp(LARG, -0.75) - 0.014;   // acompanha o rebaixo da porta
      g.add(prancha(
        [-0.470, 0.480, s * wS], [-1.030, 0.515, s * wS],
        [-1.010, 0.775, s * wS], [-0.530, 0.745, s * wS], M.escuro, 'entrada-ar'));
    });

    // (c) BOCA DA GRADE: vão escuro largo e baixo no nariz (item 3).
    var yGrade = 0.250, wGrade = interp(LARG, 2.12) * 0.86;
    g.add(prancha(
      [2.175, yGrade + 0.060, -wGrade], [2.175, yGrade + 0.060, wGrade],
      [2.120, yGrade - 0.075, wGrade * 0.92], [2.120, yGrade - 0.075, -wGrade * 0.92], M.escuro, 'boca-grade'));

    // (d) PAINEL TRASEIRO escuro com as lanternas dentro (item 4).
    var yPainel = 0.520, wPainel = interp(LARG, -2.20) * 0.90;
    [-1, 1].forEach(function (s) {
      g.add(prancha(
        [-2.243, yPainel + 0.090, s * wPainel * 0.22], [-2.243, yPainel + 0.090, s * wPainel * 0.96],
        [-2.243, yPainel - 0.100, s * wPainel * 0.96], [-2.243, yPainel - 0.100, s * wPainel * 0.22], M.escuro, 'reentrancia-lanterna'));
    });

    /* ---------- 2. CABINE: sólido próprio sobre a cintura (cupê) ----------
       Para-brisa sobe rápido, teto curto e vigia longo para a cauda. */
    var CAB = [
      [-1.380, 0.958, 0.792], [-1.250, 1.024, 0.790], [-1.120, 1.108, 0.786],
      [-0.980, 1.178, 0.782], [-0.820, 1.212, 0.778], [-0.560, Y_TETO, 0.772],
      [-0.240, 1.218, 0.770], [-0.020, 1.196, 0.772], [0.160, 1.150, 0.778],
      [0.320, 1.062, 0.784], [0.470, 0.958, 0.790], [0.560, 0.876, 0.792]
    ];
    var K_CAB = 0.30;                    // tombo (tumblehome): teto mais estreito
    var cabXs = CAB.map(function (c) { return c[0]; });

    function cinta(x) { return interp(TOPO, x); }

    function anelCabine(x, i) {
      var yt = CAB[i][1], wb = CAB[i][2];
      var y0 = Math.min(cinta(x), yt - 0.030);
      var wtop = Math.max(wb * 0.72, wb - K_CAB * ((yt - 0.055) - y0));
      var wt = wtop - 0.018;
      return [
        [y0, -wb], [yt - 0.055, -wtop], [yt, -wt],
        [Math.min(yt + 0.004, Y_TETO), 0],
        [yt, wt], [yt - 0.055, wtop], [y0, wb]
      ];
    }
    var cabine = malha(loft(cabXs, anelCabine, { fechado: true }), M.lataria, 'cabine');
    g.add(cabine);

    /* ---------- 3. VIDROS: pele sobre o teto + janelas 1 cm fora do costado ---------- */
    function topoDaCabine(x) {
      var y0 = Math.min(cinta(x), Y_CINTA);
      for (var i = 1; i < cabXs.length; i++) {
        if (x <= cabXs[i]) {
          var t = (x - cabXs[i - 1]) / (cabXs[i] - cabXs[i - 1]);
          var yt = CAB[i - 1][1] + (CAB[i][1] - CAB[i - 1][1]) * t;
          var wb = CAB[i - 1][2] + (CAB[i][2] - CAB[i - 1][2]) * t;
          var wtop = Math.max(wb * 0.72, wb - K_CAB * ((yt - 0.055) - y0));
          return [yt, wtop - 0.018];
        }
      }
      return [CAB[CAB.length - 1][1], CAB[CAB.length - 1][2] - 0.030];
    }
    function faixaVidro(xsL, nome) {
      return peleVidro(xsL.map(function (x) {
        var tp = topoDaCabine(x);
        return [x, tp[0] + 0.008, tp[1] * 0.94];
      }), M.vidro, nome);
    }
    // para-brisa (sobe) e vigia (desce para a cauda)
    g.add(faixaVidro([0.470, 0.320, 0.160, -0.020, -0.120], 'para-brisa'));
    g.add(faixaVidro([-0.760, -0.900, -1.040, -1.180, -1.300], 'vigia'));

    function zLado(x, y) {
      var wb = 0.79;
      for (var i = 1; i < cabXs.length; i++) {
        if (x <= cabXs[i]) {
          var t = (x - cabXs[i - 1]) / (cabXs[i] - cabXs[i - 1]);
          wb = CAB[i - 1][2] + (CAB[i][2] - CAB[i - 1][2]) * t;
          break;
        }
      }
      return wb - K_CAB * (y - cinta(x));
    }
    function janela(x1, y1, x2, y2, x3, y3, x4, y4, nome) {
      [-1, 1].forEach(function (s) {
        var m = prancha(
          [x1, y1, s * (zLado(x1, y1) + 0.0100)],
          [x2, y2, s * (zLado(x2, y2) + 0.0100)],
          [x3, y3, s * (zLado(x3, y3) + 0.0100)],
          [x4, y4, s * (zLado(x4, y4) + 0.0100)], M.vidro, nome);
        g.add(m);
      });
    }
    // janela dianteira (do A-pilar ao B) e traseira (do B ao C) — o B-pilar é o vão entre elas
    janela(0.400, cinta(0.400) + 0.018, 0.120, 1.140, -0.060, 1.196, -0.060, cinta(-0.060) + 0.018, 'vidro-dianteiro');
    janela(-0.120, cinta(-0.120) + 0.018, -0.120, 1.196, -0.700, 1.212, -0.820, cinta(-0.820) + 0.018, 'vidro-traseiro');

    /* ---------- 4. FARÓIS, GRADE, LANTERNAS, ESCAPE TRIPLO, DIFUSOR ---------- */
    var yf = interp(TOPO, 2.06) - 0.085, wf = interp(LARG, 2.06) * 0.86;
    [-1, 1].forEach(function (s) {
      g.add(prancha(
        [2.130, yf + 0.050, s * wf * 0.52], [2.130, yf + 0.050, s * wf * 0.99],
        [1.930, yf - 0.012, s * wf * 0.97], [1.930, yf - 0.012, s * wf * 0.48], M.farol, 'farol'));
    });
    // grade e splitter DENTRO da silhueta (na v2 eles saíam como placas pretas soltas)
    caixa(g, M.escuro, 2.120, interp(TOPO, 2.12) - 0.135, 0, 0.060, 0.105, 0.900, 'grade');
    caixa(g, M.escuro, 2.105, 0.150, 0, 0.055, 0.045, 1.240, 'splitter');

    var yt2 = interp(TOPO, -2.15) - 0.080, wt2 = interp(LARG, -2.15) * 0.86;
    [-1, 1].forEach(function (s) {
      g.add(prancha(
        [-2.185, yt2 + 0.042, s * wt2 * 0.40], [-2.185, yt2 + 0.042, s * wt2 * 0.99],
        [-2.120, yt2 - 0.026, s * wt2 * 0.96], [-2.120, yt2 - 0.026, s * wt2 * 0.38], M.lanterna, 'lanterna'));
    });

    // escape triplo em triângulo — assinatura do LFA
    var yEsc = 0.300;
    [[0, 0.072], [-0.074, -0.044], [0.074, -0.044]].forEach(function (p) {
      var tubo = new T.Mesh(new T.CylinderGeometry(0.050, 0.050, 0.11, 16, 1, true), M.cromo);
      tubo.rotation.z = Math.PI / 2;
      tubo.position.set(-2.250, yEsc + p[1], p[0]);
      g.add(tubo);
      var fundo = new T.Mesh(new T.CircleGeometry(0.048, 16), M.poco);
      fundo.rotation.y = -Math.PI / 2;
      fundo.position.set(-2.238, yEsc + p[1], p[0]);
      g.add(fundo);
    });

    caixa(g, M.escuro, -2.130, 0.150, 0, 0.070, 0.055, interp(LARG, -2.1) * 1.44, 'difusor');
    // aerofólio do LFA de rua é um LÁBIO discreto na tampa, não uma asa
    caixa(g, M.lataria, -2.020, interp(TOPO, -2.02) + 0.022, 0, 0.150, 0.018, interp(LARG, -2.02) * 1.50, 'labio');

    // retrovisores: haste fina sobre a porta
    [-1, 1].forEach(function (s) {
      var hx = 0.330, hy = cinta(hx) + 0.070, hz = interp(LARG, hx) + 0.045;
      caixa(g, M.escuro, hx, hy, s * hz, 0.075, 0.045, 0.105, 'retrovisor');
    });

    /* ---------- 5. RODAS: 265/35R20 na frente, 305/30R20 atrás ---------- */
    var rodas = [];
    var R_D = MED.aro / 2, R_T = MED.aroTras / 2;
    [[X_EIXO_D, Z_RODA_D, R_D, 0.265, 'roda-di-dir'], [X_EIXO_D, -Z_RODA_D, R_D, 0.265, 'roda-di-esq'],
     [X_EIXO_T, Z_RODA_T, R_T, 0.305, 'roda-tr-dir'], [X_EIXO_T, -Z_RODA_T, R_T, 0.305, 'roda-tr-esq']]
      .forEach(function (p) {
        var r = roda(M, p[2], p[3], p[2] * 0.70, p[4]);
        r.position.set(p[0], p[2], p[1]);
        g.add(r);
        rodas.push(r);
      });

    g.userData = {
      rodas: rodas, medidas: MED,
      eixos: { dianteiro: X_EIXO_D, traseiro: X_EIXO_T, bitolaD: MED.bitolaD, bitolaT: MED.bitolaT },
      fonte: MED.fonte
    };
    return g;
  }

  /* --------------------------------------------------------- MEDIR NA MALHA */
  function medir(grupo) {
    if (!grupo || typeof grupo.traverse !== 'function') return { erro: 'passe um THREE.Group (retorno de lfa())' };
    var rodas = [];
    grupo.traverse(function (o) { if (o.userData && o.userData.raioPneu) rodas.push(o); });
    var out = { nRodas: rodas.length };
    if (rodas.length === 4) {
      var pos = rodas.map(function (r) { var v = new T.Vector3(); r.getWorldPosition(v); grupo.worldToLocal(v); return v; });
      var xs = pos.map(function (p) { return p.x; }), zs = pos.map(function (p) { return p.z; });
      out.entreEixos = +(Math.max.apply(null, xs) - Math.min.apply(null, xs)).toFixed(4);
      out.bitolaD = +Math.abs(zs[0] - zs[1]).toFixed(4);
      out.bitolaT = +Math.abs(zs[2] - zs[3]).toFixed(4);
      out.diamPneuD = +(2 * rodas[0].userData.raioPneu).toFixed(4);
      out.diamPneuT = +(2 * rodas[2].userData.raioPneu).toFixed(4);
      out.aro_pct = +((2 * rodas[0].userData.raioAro) / (2 * rodas[0].userData.raioPneu) * 100).toFixed(1);
    }
    var box = new T.Box3();
    grupo.traverse(function (o) {
      if (!o.isMesh) return;
      var p = o, nasRodas = false;
      while (p && p !== grupo) { if (rodas.indexOf(p) >= 0) { nasRodas = true; break; } p = p.parent; }
      if (nasRodas) return;
      if (/retrovisor/i.test(o.name || '')) return;   // ficha não conta retrovisor
      box.expandByObject(o);
    });
    var sz = box.getSize(new T.Vector3());
    out.comprimento = +sz.x.toFixed(4);
    // LARGURA DA CHAPA: a ficha (1,895) não conta retrovisor — mede sem eles
    var boxChapa = box.clone();
    out.largura = +sz.z.toFixed(4);
    // ALTURA: a ficha conta do CHÃO ao teto, não do ponto mais baixo da chapa
    out.altura = +box.max.y.toFixed(4);
    out.minY = +box.min.y.toFixed(4);
    out.ficha = MED;
    out.delta = {
      comprimento: +(out.comprimento - MED.comp).toFixed(4),
      largura: +(out.largura - MED.larg).toFixed(4),
      altura: +(out.altura - MED.alt).toFixed(4)
    };
    return out;
  }

  function monta(scene, chave, opcoes) {
    var o = opcoes || {};
    var g = lfa(o.cor);
    scene.add(g);
    return { grupo: g, rodas: g.userData.rodas, comp: MED.comp, medidas: medir(g) };
  }

  var API = { lfa: lfa, monta: monta, medir: medir, lista: ['lfa'], medidas: MED };
  window.CarroceriasLFA = API;
  if (!window.Carrocerias) window.Carrocerias = {};
  window.Carrocerias.lfa = lfa;
})();
