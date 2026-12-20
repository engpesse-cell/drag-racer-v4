/* =====================================================================
   carrocerias-ej25.js — carroceria do Subaru Impreza 22B (EJ25)
   Modelada em código (three.js), malha própria. Nada de GLB, nada de textura.
   1 unidade = 1 metro · nariz para +X (sentido da pista) · pneu em y = 0

   Régua real (metros): comprimento 4.35 · largura 1.77 · altura 1.40
                        entre-eixos 2.52 · bitola 1.49 · roda aro 16 (Ø 0.63)

   Carregado por <script> clássico (sem import/export).
   API:  window.CarroceriasEJ25.ej25(corHex) -> THREE.Group
         (se window.Carrocerias ainda não existir, este arquivo o define —
          assim o jogo usa o contrato { ej25(corHex) } sem mudar nada.
          Se outro arquivo já definiu window.Carrocerias, este NÃO o sobrescreve.)

   NOTA DE POSSE: /root/arrancada/carrocerias.js pertence ao Diretor de Arte
   (cabeçalho do próprio arquivo). Por isso a malha daqui vive em arquivo
   próprio e não disputa aquele nome. Ponte para o jogo, quando quiserem:
        Carrocerias.ej25 = CarroceriasEJ25.ej25;
   ===================================================================== */
(function () {
  'use strict';

  var T = window.THREE;
  if (!T) { console.error('carrocerias-ej25.js: carregue three.js antes deste arquivo'); return; }

  /* ------------------------------------------------------------------
     RÉGUA REAL — Subaru Impreza 22B (EJ25, sedã 4 portas, 1998)
     ------------------------------------------------------------------ */
  var MED = { comp: 4.35, larg: 1.77, alt: 1.40, entreEixos: 2.52, bitola: 1.49, aro: 0.63 };
  var R_PNEU = MED.aro / 2;              // 0.315
  var X_D = MED.entreEixos / 2;          // 1.260 eixo dianteiro
  var X_T = -X_D;                        // -1.260 eixo traseiro
  var Z_RODA = MED.bitola / 2;           // 0.745 centro da roda
  var W_CORPO = 0.8845;                  // meio-corpo da chapa (detalhe colado chega a 0.885)
  var X_F = MED.comp / 2;                // 2.175 extremo da frente montada
  var X_R = -X_F;                        // -2.175 extremo da traseira montada
  var X_CAB = X_F - 0.010;               // 2.165 onde termina a chapa
  var Y_TETO = MED.alt;                  // 1.400 coroa do teto

  /* ------------------------------------------------------------------
     UTILIDADES
     ------------------------------------------------------------------ */
  function interp(tab, x) {
    if (x <= tab[0][0]) return tab[0][1];
    for (var i = 1; i < tab.length; i++) {
      if (x <= tab[i][0]) {
        var t = (x - tab[i - 1][0]) / (tab[i][0] - tab[i - 1][0]);
        return tab[i - 1][1] + (tab[i][1] - tab[i - 1][1]) * t;
      }
    }
    return tab[tab.length - 1][1];
  }

  /* Topo da chapa: capô desce para o nariz, cintura plana, tampa sobe um
     pouco e cai no para-choque. (x, y) em ordem crescente de x. */
  var TOPO = [
    [-2.165, 0.905], [-2.050, 0.945], [-1.900, 0.972], [-1.700, 0.988],
    [-1.450, 0.998], [-1.100, 1.000], [-0.400, 1.000], [0.100, 1.000],
    [0.500, 0.996], [0.800, 0.990], [1.100, 0.982], [1.350, 0.972],
    [1.600, 0.958], [1.800, 0.940], [1.950, 0.918], [2.060, 0.897], [2.165, 0.878]
  ];

  /* Meia-largura da chapa: afina no nariz e na cauda (nada de caixa). */
  var LARG = [
    [-2.165, 0.760], [-2.100, 0.828], [-2.000, 0.868], [-1.850, W_CORPO],
    [-1.000, W_CORPO], [0.000, W_CORPO], [1.000, W_CORPO], [1.700, W_CORPO],
    [1.850, 0.880], [1.980, 0.862], [2.080, 0.832], [2.165, 0.775]
  ];

  /* Fundo da chapa: soleira + dois vãos de roda abertos (elipse). O pneu
     entra no vão — é o que separa "carro" de "caixa com rodinha". */
  function fundoY(x) {
    var y = 0.155;
    var arcos = [[X_D, 0.460, 0.685], [X_T, 0.450, 0.665]];
    for (var i = 0; i < arcos.length; i++) {
      var dx = Math.abs(x - arcos[i][0]);
      if (dx < arcos[i][1]) {
        var t = dx / arcos[i][1];
        var h = 0.155 + (arcos[i][2] - 0.155) * Math.sqrt(Math.max(0, 1 - t * t));
        if (h > y) y = h;
      }
    }
    return y;
  }

  /* Loft: seções transversais (anel no plano Y-Z) ao longo de X.
     O anel vem na ordem: fundo -Z, sobe a lateral, cruza o topo, desce a
     lateral +Z, fundo +Z. Gera quads entre estações + tampas em leque. */
  function loft(xs, anelFn, op) {
    op = op || {};
    var aneis = [], i, j, n, pos = [], idx = [];
    for (i = 0; i < xs.length; i++) aneis.push(anelFn(xs[i]));
    n = aneis[0].length;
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
    if (op.tampas !== false) {
      var f = (xs.length - 1) * n;
      for (j = 1; j < n - 1; j++) {
        idx.push(f, f + j, f + j + 1);   // tampa do nariz (+X)
        idx.push(0, j + 1, j);           // tampa da cauda (-X)
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* Prancha de 4 pontos (2 triângulos). */
  function prancha(p1, p2, p3, p4, mat) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([
      p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
      p3[0], p3[1], p3[2], p4[0], p4[1], p4[2]
    ], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return new T.Mesh(g, mat);
  }

  /* Faixa de vidro sobre o topo da cabine (para-brisa / vigia).
     A lista é [x, y, meia-largura] tirada das MESMAS estações da cabine:
     assim a lâmina de vidro acompanha a curvatura da chapa e não afunda
     nela (era o defeito da primeira versão, com uma quadra reta). */
  function peleVidro(lista, mat, nome) {
    var xs = lista.map(function (p) { return p[0]; });
    var g = loft(xs, function (x) {
      var i = xs.indexOf(x);
      return [[lista[i][1], -lista[i][2]], [lista[i][1], lista[i][2]]];
    }, { tampas: false });
    var m = new T.Mesh(g, mat);
    m.name = nome;
    return m;
  }

  function caixa(pai, mat, cx, cy, cz, sx, sy, sz) {
    var m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat);
    m.position.set(cx, cy, cz);
    pai.add(m);
    return m;
  }

  /* ------------------------------------------------------------------
     MATERIAIS — 12 no total, nenhum com textura
     A cena do jogo usa outputEncoding = sRGB + ACES: por isso a cor é
     convertida de sRGB para linear aqui. Sem isso a tinta sai lavada
     (azul vira azul-céu) — foi medido no print de prova.
     ------------------------------------------------------------------ */
  function linear(h) { return new T.Color(h).convertSRGBToLinear(); }

  function materiais(corHex) {
    return {
      lataria: new T.MeshStandardMaterial({
        color: linear(corHex), roughness: 0.42, metalness: 0.18, flatShading: true
      }),
      vidro: new T.MeshStandardMaterial({
        color: linear(0x0b1116), roughness: 0.10, metalness: 0.45, flatShading: true,
        transparent: true, opacity: 0.86, side: T.DoubleSide
      }),
      escuro: new T.MeshStandardMaterial({
        color: linear(0x0d1014), roughness: 0.72, metalness: 0.12, flatShading: true
      }),
      poco: new T.MeshStandardMaterial({
        color: linear(0x05070a), roughness: 0.98, metalness: 0.05, flatShading: true
      }),
      cromo: new T.MeshStandardMaterial({
        color: linear(0x9aa3ab), roughness: 0.30, metalness: 0.85, flatShading: true
      }),
      pneu: new T.MeshStandardMaterial({
        color: linear(0x0e1013), roughness: 0.96, metalness: 0.02, flatShading: true
      }),
      aro: new T.MeshStandardMaterial({
        color: linear(0xb6bcc4), roughness: 0.34, metalness: 0.78, flatShading: true
      }),
      disco: new T.MeshStandardMaterial({
        color: linear(0x3a3f45), roughness: 0.55, metalness: 0.60, flatShading: true
      }),
      farol: new T.MeshStandardMaterial({
        color: linear(0xcdd8e2), roughness: 0.12, metalness: 0.30,
        emissive: linear(0x1c2833), emissiveIntensity: 0.28, flatShading: true
      }),
      lanterna: new T.MeshStandardMaterial({
        color: linear(0x8c1a14), roughness: 0.30, metalness: 0.18,
        emissive: linear(0x5a0c08), emissiveIntensity: 0.45, flatShading: true
      }),
      lanternaBranca: new T.MeshStandardMaterial({
        color: linear(0xcfc9bc), roughness: 0.32, metalness: 0.18,
        emissive: linear(0x1e1a12), emissiveIntensity: 0.25, flatShading: true
      }),
      freio: new T.MeshStandardMaterial({
        color: linear(0xc0392b), roughness: 0.42, metalness: 0.30, flatShading: true
      })
    };
  }

  /* ------------------------------------------------------------------
     CARROCERIA
     ------------------------------------------------------------------ */
  function ej25(corHex) {
    var cor = corHex === undefined ? 0x1b4fa6 : corHex;   // WR Blue de fábrica
    var M = materiais(cor);
    var g = new T.Group();
    g.name = 'ej25';
    var rodas = [];

    /* ---------------- 1. CHAPA: loft do nariz à cauda ---------------- */
    // estações = perfis de forma + amostras dos dois arcos de roda
    var xs = [];
    function add(v) { xs.push(+v.toFixed(4)); }
    [-2.165, -2.100, -2.000, -1.880, -1.700, -1.450, -1.200, -0.900, -0.600,
      -0.300, 0.000, 0.300, 0.600, 1.100, 1.350, 1.600, 1.800, 1.950, 2.060, 2.165
    ].forEach(add);
    [[X_T, 0.450], [X_D, 0.460]].forEach(function (ar) {
      [1, 0.94, 0.80, 0.60, 0.32, 0].forEach(function (f) {
        add(ar[0] - ar[1] * f);
        add(ar[0] + ar[1] * f);
      });
    });
    xs = xs.filter(function (v, i) { return xs.indexOf(v) === i; })
      .sort(function (a, b) { return a - b; });

    function anelCorpo(x) {
      var w = interp(LARG, x);
      var wt = w - 0.130;          // ombro: quebra entre lateral e topo
      var wb = w - 0.185;          // assoalho, mais estreito que a lateral
      var yt = interp(TOPO, x);
      var yb = fundoY(x);
      var ylow = Math.max(0.340, yb + 0.020);
      var ymid = yt - 0.100;
      if (ylow > ymid - 0.020) ylow = ymid - 0.020;
      return [
        [yb, -wb], [ylow, -w], [ymid, -w], [yt, -wt], [yt + 0.020, 0],
        [yt, wt], [ymid, w], [ylow, w], [yb, wb]
      ];
    }

    var corpo = new T.Mesh(loft(xs, anelCorpo), M.lataria);
    corpo.name = 'chapa';
    g.add(corpo);

    // assoalho escuro (fecha a vista por baixo) + poços de roda
    caixa(g, M.poco, 0.050, 0.190, 0, 3.600, 0.070, 1.300);
    [X_D, X_T].forEach(function (ax) {
      caixa(g, M.poco, ax, 0.660, 0, 0.940, 0.090, 1.500);
      caixa(g, M.poco, ax, 0.430, 0, 0.900, 0.420, 1.060);
    });

    /* ---------------- 2. CABINE: sólido com caimento ----------------
       Para-brisa sobe, teto corre plano e CAI para a traseira; o sólido já
       entrega os pilares A, B e C — o vidro entra por cima, 7 mm fora. */
    var CAB = [
      [-1.320, 1.090, 0.715], [-1.100, 1.200, 0.720], [-0.850, 1.320, 0.720],
      [-0.700, 1.375, 0.720], [-0.500, 1.395, 0.720], [-0.200, Y_TETO, 0.720],
      [0.050, 1.390, 0.720], [0.160, 1.378, 0.720], [0.400, 1.290, 0.720],
      [0.620, 1.150, 0.720], [0.800, 1.020, 0.710]
    ];
    var cabXs = CAB.map(function (c) { return c[0]; });

    function anelCabine(i) {
      var yt = CAB[i][1], wb = CAB[i][2];
      var wtop = wb - 0.257 * ((yt - 0.055) - 1.000);   // tombo (tumblehome)
      var wt = wtop - 0.020;
      return [
        [1.000, -wb], [yt - 0.055, -wtop], [yt, -wt],
        [Math.min(yt + 0.004, Y_TETO), 0],
        [yt, wt], [yt - 0.055, wtop], [1.000, wb]
      ];
    }

    var cabine = new T.Mesh(loft(cabXs, function (x) {
      return anelCabine(cabXs.indexOf(x));
    }, { fechado: true }), M.lataria);
    cabine.name = 'cabine';
    g.add(cabine);

    // meia-largura da lateral da cabine numa altura y (+ 9,6 mm p/ fora:
    // o vidro fica encostado na chapa, sem cruzar com ela)
    function zLado(y) { return 0.720 - 0.257 * (y - 1.000); }
    function zVidro(y) { return zLado(y) + 0.0096; }
    function yVidro(y) { return y + 0.0028; }

    /* ---------------- 3. VIDROS ----------------
       Para-brisa e vigia são peles sobre o topo da cabine, tiradas das
       mesmas estações dela (acompanham a curvatura, 8 mm por cima).
       Laterais: duas janelas por lado sobre o plano do costado — o corpo
       entre elas é o B-pilar. */
    function topoDaCabine(x) {
      for (var i = 1; i < cabXs.length; i++) {
        if (x <= cabXs[i]) {
          var t = (x - cabXs[i - 1]) / (cabXs[i] - cabXs[i - 1]);
          var yt = CAB[i - 1][1] + (CAB[i][1] - CAB[i - 1][1]) * t;
          var wb = CAB[i - 1][2] + (CAB[i][2] - CAB[i - 1][2]) * t;
          var wtop = wb - 0.257 * ((yt - 0.055) - 1.000);
          return [yt, wtop - 0.020];
        }
      }
      return [CAB[CAB.length - 1][1], CAB[CAB.length - 1][2] - 0.030];
    }
    function faixaVidro(xsL, nome) {
      return peleVidro(xsL.map(function (x) {
        var tp = topoDaCabine(x);
        return [x, tp[0] + 0.008, tp[1] * 0.93];
      }), M.vidro, nome);
    }

    g.add(faixaVidro([0.160, 0.400, 0.620, 0.780], 'para-brisa'));
    g.add(faixaVidro([-1.300, -1.100, -0.850, -0.700], 'vigia'));

    // janela lateral: 4 cantos (x,y) espelhados em Z
    function janela(x1, y1, x2, y2, x3, y3, x4, y4, nome) {
      [-1, 1].forEach(function (s) {
        var m = prancha(
          [x1, yVidro(y1), s * zVidro(y1)],
          [x2, yVidro(y2), s * zVidro(y2)],
          [x3, yVidro(y3), s * zVidro(y3)],
          [x4, yVidro(y4), s * zVidro(y4)], M.vidro);
        m.name = nome;
        g.add(m);
      });
    }
    // dianteira: frente acompanha o A-pilar
    janela(0.700, 1.020, 0.305, 1.310, 0.050, 1.335, 0.050, 1.020, 'vidro-diant');
    // traseira: atrás desce acompanhando o C-pilar
    janela(-0.090, 1.020, -0.090, 1.335, -0.850, 1.285, -0.960, 1.020, 'vidro-tras');

    /* ---------------- 4. DETALHES DE LATERAL ----------------
       Tudo o que encosta na lateral para em z = ±0.885 (a régua da largura). */
    [-1, 1].forEach(function (s) {
      // friso de porta: 2 por lado
      [0.060, -0.950].forEach(function (x) {
        caixa(g, M.escuro, x, 0.610, s * 0.8795, 0.014, 0.600, 0.011);
      });
      // saia lateral
      caixa(g, M.escuro, -0.100, 0.190, s * 0.878, 2.300, 0.075, 0.014);
      // maçanetas
      caixa(g, M.cromo, 0.180, 0.905, s * 0.8795, 0.110, 0.028, 0.011);
      caixa(g, M.cromo, -0.620, 0.905, s * 0.8795, 0.110, 0.028, 0.011);
      // retrovisor: haste + carcaça
      caixa(g, M.lataria, 0.700, 1.045, s * 0.755, 0.030, 0.030, 0.080);
      var mir = caixa(g, M.lataria, 0.690, 1.055, s * 0.828, 0.075, 0.075, 0.095);
      mir.rotation.y = s * 0.12;
      // seta lateral
      caixa(g, M.lanternaBranca, 0.640, 0.930, s * 0.8795, 0.070, 0.026, 0.011);
    });

    /* ---------------- 5. FRENTE MONTADA (até x = +2.175) ------------- */
    // grade: painel escuro + 3 lâminas + emblema
    caixa(g, M.escuro, 2.166, 0.700, 0, 0.018, 0.185, 0.760);
    [-0.055, 0.000, 0.055].forEach(function (dy) {
      caixa(g, M.lataria, 2.171, 0.700 + dy, 0, 0.008, 0.022, 0.740);
    });
    caixa(g, M.cromo, 2.171, 0.700, 0, 0.008, 0.090, 0.090);
    // faróis (lente + moldura) e neblina no para-choque
    [-1, 1].forEach(function (s) {
      caixa(g, M.escuro, 2.160, 0.800, s * 0.560, 0.020, 0.135, 0.330);
      var lens = caixa(g, M.farol, 2.168, 0.800, s * 0.560, 0.008, 0.105, 0.290);
      lens.rotation.z = -0.05;
      caixa(g, M.escuro, 2.161, 0.380, s * 0.520, 0.014, 0.115, 0.180);
      caixa(g, M.farol, 2.168, 0.380, s * 0.520, 0.012, 0.090, 0.150);
    });
    // para-choque: capa na cor do carro (como no 22B) + entrada de ar + lábio preto
    caixa(g, M.lataria, 2.157, 0.480, 0, 0.030, 0.360, 1.500);
    caixa(g, M.escuro, 2.169, 0.395, 0, 0.012, 0.110, 0.840);   // tomada de ar central
    caixa(g, M.escuro, 2.152, 0.230, 0, 0.042, 0.150, 1.440);   // lábio inferior
    caixa(g, M.escuro, 2.060, 0.165, 0, 0.230, 0.045, 1.440);
    // splitter
    caixa(g, M.escuro, 2.070, 0.142, 0, 0.200, 0.028, 1.480);

    // tomada de ar do capô — a assinatura do Impreza
    var scoop = new T.Group();
    var sBase = caixa(scoop, M.lataria, 0, 0, 0, 0.300, 0.055, 0.500);
    sBase.rotation.z = -0.06;
    caixa(scoop, M.escuro, 0.152, 0.010, 0, 0.014, 0.070, 0.420);
    scoop.position.set(1.470, 0.968, 0);
    g.add(scoop);

    /* ---------------- 6. TRASEIRA MONTADA (até x = -2.175) ---------- */
    [-1, 1].forEach(function (s) {
      caixa(g, M.escuro, -2.162, 0.795, s * 0.500, 0.022, 0.140, 0.520);
      caixa(g, M.lanterna, -2.171, 0.795, s * 0.500, 0.008, 0.110, 0.470);
      caixa(g, M.lanternaBranca, -2.172, 0.795, s * 0.290, 0.006, 0.070, 0.140);
    });
    caixa(g, M.escuro, -2.164, 0.795, 0, 0.016, 0.130, 0.480);   // faixa entre lanternas
    caixa(g, M.lataria, -2.157, 0.480, 0, 0.030, 0.400, 1.440);  // capa do para-choque
    caixa(g, M.escuro, -2.171, 0.440, 0, 0.008, 0.045, 1.400);   // friso do para-choque
    caixa(g, M.escuro, -2.152, 0.225, 0, 0.042, 0.140, 1.380);   // valance inferior
    caixa(g, M.escuro, -2.030, 0.175, 0, 0.260, 0.050, 1.180);   // difusor
    caixa(g, M.cromo, -2.172, 0.520, 0, 0.006, 0.090, 0.360);    // placa
    // escape
    var esc = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.150, 12), M.cromo);
    esc.rotation.z = Math.PI / 2;
    esc.position.set(-2.095, 0.145, -0.560);
    g.add(esc);

    /* ---------------- 7. AEROFÓLIO DO 22B ---------------- */
    var wing = new T.Group();
    [-1, 1].forEach(function (s) {
      var sup = caixa(wing, M.escuro, -1.830, 1.080, s * 0.560, 0.070, 0.230, 0.075);
      sup.rotation.z = 0.10;
      caixa(wing, M.lataria, -1.790, 1.175, s * 0.700, 0.300, 0.105, 0.013);
    });
    var plano = new T.Group();
    var pa = caixa(plano, M.lataria, 0, 0.010, 0, 0.235, 0.030, 1.380);
    pa.rotation.z = -0.10;
    var p2 = caixa(plano, M.lataria, 0.075, -0.005, 0, 0.160, 0.014, 1.380);
    p2.rotation.z = 0.16;
    caixa(plano, M.escuro, -0.030, -0.020, 0, 0.060, 0.024, 1.380);
    plano.position.set(-1.790, 1.190, 0);
    wing.add(plano);
    g.add(wing);

    /* ---------------- 8. RODAS: pneu, aro e disco separados ------------- */
    function montaRoda(x, z) {
      var w = new T.Group();
      w.name = 'roda';
      // pneu: 20 lados => o vértice de baixo toca y = 0 exato
      var pneu = new T.Mesh(new T.CylinderGeometry(R_PNEU, R_PNEU, 0.225, 20, 1), M.pneu);
      pneu.rotation.x = Math.PI / 2;
      w.add(pneu);
      // fundo escuro atrás dos raios (sem ele o aro vira um disco chapado)
      var fundo = new T.Mesh(new T.CylinderGeometry(0.202, 0.202, 0.035, 18, 1), M.escuro);
      fundo.rotation.x = Math.PI / 2;
      w.add(fundo);
      // parede do aro: cilindro aberto, dá a largura da roda
      var aro = new T.Mesh(new T.CylinderGeometry(0.207, 0.207, 0.200, 18, 1, true), M.aro);
      aro.rotation.x = Math.PI / 2;
      w.add(aro);
      // disco de freio + pinça
      var disco = new T.Mesh(new T.CylinderGeometry(0.165, 0.165, 0.140, 16, 1), M.disco);
      disco.rotation.x = Math.PI / 2;
      w.add(disco);
      var pinca = caixa(w, M.freio, 0, 0.070, -0.045, 0.085, 0.130, 0.075);
      pinca.rotation.z = 0.35;
      // 5 raios em cada face
      for (var k = 0; k < 5; k++) {
        var a = k * Math.PI * 2 / 5;
        [-1, 1].forEach(function (f) {
          var raio = new T.Mesh(new T.BoxGeometry(0.072, 0.310, 0.026), M.aro);
          raio.position.set(Math.cos(a) * 0.095, Math.sin(a) * 0.095, f * 0.094);
          raio.rotation.z = a - Math.PI / 2;
          w.add(raio);
        });
      }
      // aro externo (torus) em cada face: fecha a roda e lê como aro 16
      [-1, 1].forEach(function (f) {
        var borda = new T.Mesh(new T.TorusGeometry(0.198, 0.013, 5, 22), M.aro);
        borda.position.z = f * 0.092;
        w.add(borda);
      });
      // cubo
      var cubo = new T.Mesh(new T.CylinderGeometry(0.064, 0.064, 0.205, 12), M.aro);
      cubo.rotation.x = Math.PI / 2;
      w.add(cubo);
      w.position.set(x, R_PNEU, z);
      g.add(w);
      rodas.push({
        no: w,
        eixo: new T.Vector3(0, 0, 1),   // gira em torno de Z no espaço local
        raio: R_PNEU,
        giro: 0
      });
      return w;
    }
    montaRoda(X_D, -Z_RODA); montaRoda(X_D, Z_RODA);
    montaRoda(X_T, -Z_RODA); montaRoda(X_T, Z_RODA);

    /* ---------------- acabamento ---------------- */
    g.traverse(function (o) {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; }
    });
    g.userData = {
      nome: 'Subaru Impreza 22B (EJ25)',
      rodas: rodas,
      medidas: MED,
      cor: cor
    };
    return g;
  }

  /* ------------------------------------------------------------------
     MEDIÇÃO com Box3 — a prova de que a malha bate com a régua
     ------------------------------------------------------------------ */
  function medir(grupo) {
    var b = new T.Box3().setFromObject(grupo);
    var d = b.getSize(new T.Vector3());
    var tris = 0, malhas = 0;
    grupo.traverse(function (o) {
      if (!o.isMesh) return;
      malhas++;
      var ix = o.geometry.index;
      tris += (ix ? ix.count : o.geometry.getAttribute('position').count) / 3;
    });
    return {
      comprimento: +d.x.toFixed(3),
      largura: +d.z.toFixed(3),
      altura: +d.y.toFixed(3),
      malhas: malhas,
      triangulos: tris,
      min: [+b.min.x.toFixed(3), +b.min.y.toFixed(3), +b.min.z.toFixed(3)],
      max: [+b.max.x.toFixed(3), +b.max.y.toFixed(3), +b.max.z.toFixed(3)]
    };
  }

  /* ------------------------------------------------------------------
     API — só define window.Carrocerias se ninguém definiu ainda
     (carrocerias.js do Diretor de Arte tem prioridade se já estiver lá)
     ------------------------------------------------------------------ */
  var API = { ej25: ej25, medir: medir, lista: ['ej25'], medidas: MED };
  window.CarroceriasEJ25 = API;
  if (!window.Carrocerias) window.Carrocerias = API;
})();
