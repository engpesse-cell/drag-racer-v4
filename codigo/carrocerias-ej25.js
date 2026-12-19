/* =====================================================================
   carrocerias-ej25.js — carroceria do Subaru Impreza 22B (EJ25)
   Modelada em código (three.js), malha própria. Nada de GLB, nada de textura.
   1 unidade = 1 metro · nariz para +X (sentido da pista) · pneu em y = 0

   Régua real (metros): comprimento 4.35 · largura 1.77 · altura 1.395 (ficha GC8)
                        entre-eixos 2.52 · bitola 1.49 · roda aro 16 (Ø 0.63)

   MEDIDO (16/11, Diretor de Arte) — as três correções do despacho:
   1) ENTRE-EIXOS 2,520 e BITOLA 1,490 = ficha oficial do 22B, travados em MED e
      MEDIDOS na malha construída (medir() lê a posição dos 4 grupos 'roda').
      Fonte: ficha do carro (2520 mm / 1490 mm).
   2) LINHA DE CINTURA: estava em 1,000 (71,4% da altura) — a cabine lia alta
      porque o vidro tinha 0,315 m (22,5% da altura) contra 0,44 m (31,5%) do
      carro real. Fonte medida: desenho ortográfico lateral do 22B (blueprint
      24945) — base do vidro a 135 px de 223 px do piso ao teto = 60,0%.
      Teto NÃO se move (Y_TETO = 1,400). Cintura: 1,000 -> 0,856 (61,1%).
      O corpo abaixo da cintura e a altura do vidro agora batem com o desenho.
   3) RODA: o pneu era cilindro FECHADO — as tampas do pneu cobriam aro, raios
      e cubo (tudo em |z| < 0,1125): a roda lia como disco liso. Agora o pneu é
      aberto (2 anéis de flanco + carcaça sem tampa) e o aro é modelado: talão
      0,2032, labio, 5 raios com vão escuro, cubo e disco de freio recuado.
      Aro medido: banda de metal 0,137 m = 21,7% do Ø do pneu (mínimo 6%).
      Antes: 0,026 m = 4,1% — abaixo do mínimo, por isso lia como disco.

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
     BANDAS — sombreamento quantizado (o que o reel da Blender faz)
     A ColorRamp "Constant" do reel = gradientMap de N degraus no three:
     a luz de cada fonte é cortada em degraus e multiplicada pela COR
     daquela luz (sódio continua laranja, neon continua ciano). Zero
     gradiente suave na chapa.

     MEDIDO (23/11, arte/lab/bandas.html + mede_bandas.py, mesmo quadro,
     mesma luz, só muda o material da lataria):
       PBR de hoje .... 186 níveis de luminância · 21 bandas >=1% · Y 91→182
       4 degraus ...... 119 níveis · 12 bandas · Y 107→164  (volume lê)
       2 degraus ...... 122 níveis ·  7 bandas · Y 127→169  (volume MORRE:
                        hood/teto/asa somem, o carro vira adesivo)
     Por isso o padrão é PBR e a banda é opt-in: ?bandas=1 na URL ou
     CarroceriasEJ25.bandas(true) antes de montar o carro.
     ------------------------------------------------------------------ */
  var BANDAS_ON = /(^|[?&])bandas(=|&|$)/.test(location.search);
  var DEGRAUS = (function () {
    var m = /[?&]degraus=([0-9.,]+)/.exec(location.search);
    if (!m) return [0.13, 0.38, 0.70, 1.0];
    var d = m[1].split(',').map(Number).filter(function (v) { return isFinite(v); });
    return d.length >= 2 ? d : [0.13, 0.38, 0.70, 1.0];
  })();

  function rampa(degraus) {
    var d = new Uint8Array(degraus.length * 4);
    for (var i = 0; i < degraus.length; i++) {
      var v = Math.round(Math.max(0, Math.min(1, degraus[i])) * 255);
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    var tx = new T.DataTexture(d, degraus.length, 1, T.RGBAFormat);
    tx.minFilter = tx.magFilter = T.NearestFilter;   // Nearest = degrau, não rampa
    tx.generateMipmaps = false;
    tx.needsUpdate = true;
    return tx;
  }

  function latariaEmBandas(corHex, degraus) {
    return new T.MeshToonMaterial({
      color: new T.Color(corHex).convertSRGBToLinear(),
      gradientMap: rampa(degraus || DEGRAUS),
      flatShading: true
    });
  }

  /* ------------------------------------------------------------------
     RÉGUA REAL — Subaru Impreza 22B (EJ25, sedã 4 portas, 1998)
     ------------------------------------------------------------------ */
  var MED = { comp: 4.35, larg: 1.77, alt: 1.395, entreEixos: 2.52, bitola: 1.49, aro: 0.63 };
  var R_PNEU = MED.aro / 2;              // 0.315
  var X_D = MED.entreEixos / 2;          // 1.260 eixo dianteiro  (MEDIDO: 2,520 m)
  var X_T = -X_D;                        // -1.260 eixo traseiro
  var Z_RODA = MED.bitola / 2;           // 0.745 centro da roda  (MEDIDO: 1,490 m)
  var W_CORPO = 0.8845;                  // meio-corpo da chapa (detalhe colado chega a 0.885)
  var X_F = MED.comp / 2;                // 2.175 extremo da frente montada
  var X_R = -X_F;                        // -2.175 extremo da traseira montada
  var X_CAB = X_F - 0.010;               // 2.165 onde termina a chapa
  var Y_TETO = MED.alt;                  // 1.400 coroa do teto  (NÃO se move)

  /* Linha de cintura (base do vidro lateral). MEDIDO no desenho ortográfico
     lateral do 22B: 135 px / 223 px (piso -> teto) = 60,0% da altura total.
     60,0% de 1,400 = 0,840. A tabela TOPO (abaixo) leva a cintura de 0,852
     (porta) a 0,930 (cowl/deck) — média 0,856 = 61,1%, que é o que o vidro
     precisa para ter 0,44 m como no carro real. */
  var Y_CINTA = 0.856;
  var K_CAB = 0.180;                     // tombo (tumblehome) por metro acima da cintura

  /* Roda — aro 16" montado sobre pneu Ø 0,630. Fica no escopo do módulo
     porque medir() confere estas cotas contra a malha construída. */
  var R_ARO = 0.2032;                    // aro 16" = 0,4064 m de diâmetro (talão)
  var R_LIP = 0.1990;                    // lábio externo do aro
  var R_BARRIL = 0.1820;                 // canaleta do aro
  var R_CUBO = 0.0620;                   // cubo
  var BANDA_ARO = R_LIP - R_CUBO;        // 0,137 m = 21,7% do Ø do pneu
  var MEIA_LARG = 0.1125;                // meia-largura do pneu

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

  /* Topo da chapa: capô desce para o nariz, cintura nas portas (0,85) e sobe
     para o deck traseiro. (x, y) em ordem crescente de x.
     MEDIDO 16/11: a cintura das portas era 1,000 (71,4% da altura) e o vidro
     ficava com 0,315 m; o desenho lateral do 22B pede 60% (0,840). Desceu para
     0,852..0,856 nas portas; cowl 0,930 e deck 0,962..0,976 acompanham o
     desenho. O teto (Y_TETO = 1,395) não se move.

     MEDIDO 16/11 (nariz): a linha do para-lama no EXTREMO media 0,878 m e o
     desenho lateral escalado (0,581 x 160 px/m) pede 0,800. O capô cai agora
     numa parábola a partir do cowl (x = 1,350): queda(x) = 0,078*((x-1,350)/0,815)^2
     -> 0,951 / 0,916 / 0,876 / 0,838 / 0,800 nas estações 1,600..2,165.
     A tangente nasce em zero (sem quina no cowl) e o extremo sai em 0,800 exato.
     Farol, grade e capa do para-choque desceram JUNTO (squash k = 0,865 em
     torno de y = 0,300, que é o topo do lábio inferior): nada flutua nem
     atravessa a chapa. O que fica no chão (lábio 0,230, base 0,165, splitter
     0,142) NÃO desceu — é vão livre, não é frente montada. */
  var TOPO = [
    [-2.165, 0.905], [-2.050, 0.945], [-1.900, 0.966], [-1.700, 0.976],
    [-1.450, 0.962], [-1.320, 0.930], [-1.100, 0.888], [-0.950, 0.870],
    [-0.400, 0.852], [0.100, 0.856], [0.500, 0.880], [0.800, 0.930],
    [1.100, 0.966], [1.350, 0.972], [1.600, 0.951], [1.800, 0.916],
    [1.950, 0.876], [2.060, 0.838], [2.165, 0.800]
  ];

  /* Cintura naquele x — a mesma curva que a chapa e a cabine usam. */
  function cinta(x) { return interp(TOPO, x); }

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
        // MEDIDO 16/11: roughness 0,42 / metalness 0,18 estourava o topo da
        // chapa (teto e ombro liam brancos na prova) — a soma das 4 luzes da
        // página de prova empurrava as faces viradas para cima acima de 1.
        // 0,55 / 0,12 mantém a tinta com brilho sem queimar o teto.
        color: linear(corHex), roughness: 0.55, metalness: 0.12, flatShading: true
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
  function ej25(corHex, opts) {
    var cor = corHex === undefined ? 0x1b4fa6 : corHex;   // WR Blue de fábrica
    var M = materiais(cor);
    // LAB 23/11: permite trocar SÓ a lataria por outro material (prova de banda/
    // toon). Sem `opts` nada muda — o jogo continua chamando ej25(cor).
    if (opts && opts.mat && opts.mat.lataria) M.lataria = opts.mat.lataria;
    else if (BANDAS_ON) M.lataria = latariaEmBandas(cor);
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
       entrega os pilares A, B e C — o vidro entra por cima, 7 mm fora.
       MEDIDO 16/11: as pontas da cabine descem até a cintura (cinta(x)), não
       até 1,000 — é isso que dá o vidro de 0,44 m do carro real (antes 0,315)
       sem mexer em nenhuma altura do teto. */
    var CAB = [
      [-1.320, 0.975, 0.715], [-1.180, 1.090, 0.720], [-1.100, 1.200, 0.720],
      [-0.850, 1.320, 0.720], [-0.700, 1.375, 0.720], [-0.500, 1.395, 0.720],
      [-0.200, Y_TETO, 0.720], [0.050, 1.390, 0.720], [0.160, 1.378, 0.720],
      [0.400, 1.290, 0.720], [0.620, 1.150, 0.720], [0.800, 0.965, 0.710]
    ];
    var cabXs = CAB.map(function (c) { return c[0]; });

    function anelCabine(i) {
      var x = cabXs[i], yt = CAB[i][1], wb = CAB[i][2];
      var y0 = Math.min(cinta(x), yt - 0.030);        // pisa na cintura
      var wtop = Math.min(wb, wb - K_CAB * ((yt - 0.055) - y0));
      var wt = wtop - 0.020;
      return [
        [y0, -wb], [yt - 0.055, -wtop], [yt, -wt],
        [Math.min(yt + 0.004, Y_TETO), 0],
        [yt, wt], [yt - 0.055, wtop], [y0, wb]
      ];
    }

    var cabine = new T.Mesh(loft(cabXs, function (x) {
      return anelCabine(cabXs.indexOf(x));
    }, { fechado: true }), M.lataria);
    cabine.name = 'cabine';
    g.add(cabine);

    // meia-largura da lateral da cabine numa altura y (+ 9,6 mm p/ fora:
    // o vidro fica encostado na chapa, sem cruzar com ela)
    function zLado(x, y) { return 0.720 - K_CAB * (y - cinta(x)); }
    function zVidro(x, y) { return zLado(x, y) + 0.0096; }
    function yVidro(y) { return y + 0.0028; }

    /* ---------------- 3. VIDROS ----------------
       Para-brisa e vigia são peles sobre o topo da cabine, tiradas das
       mesmas estações dela (acompanham a curvatura, 8 mm por cima).
       Laterais: duas janelas por lado sobre o plano do costado — o corpo
       entre elas é o B-pilar. */
    function topoDaCabine(x) {
      var y0 = Math.min(cinta(x), Y_CINTA);
      for (var i = 1; i < cabXs.length; i++) {
        if (x <= cabXs[i]) {
          var t = (x - cabXs[i - 1]) / (cabXs[i] - cabXs[i - 1]);
          var yt = CAB[i - 1][1] + (CAB[i][1] - CAB[i - 1][1]) * t;
          var wb = CAB[i - 1][2] + (CAB[i][2] - CAB[i - 1][2]) * t;
          var wtop = wb - K_CAB * ((yt - 0.055) - y0);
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

    // janela lateral: 4 cantos (x,y) espelhados em Z. O z sai de zVidro(x,y),
    // que acompanha a cintura daquele x — a base do vidro desce com ela.
    function janela(x1, y1, x2, y2, x3, y3, x4, y4, nome) {
      [-1, 1].forEach(function (s) {
        var m = prancha(
          [x1, yVidro(y1), s * zVidro(x1, y1)],
          [x2, yVidro(y2), s * zVidro(x2, y2)],
          [x3, yVidro(y3), s * zVidro(x3, y3)],
          [x4, yVidro(y4), s * zVidro(x4, y4)], M.vidro);
        m.name = nome;
        g.add(m);
      });
    }
    /* MEDIDO 16/11: a base das janelas era 1,020 (cintura 1,000). Agora ela
       acompanha cinta(x) + 16 mm — o vidro passa de 0,315 m para 0,47 m. */
    var YV = 0.016;                     // moldura de cintura acima da chapa
    // dianteira: frente acompanha o A-pilar
    janela(0.700, cinta(0.700) + YV, 0.305, 1.310, 0.050, 1.335, 0.050, cinta(0.050) + YV, 'vidro-diant');
    // traseira: atrás desce acompanhando o C-pilar
    janela(-0.090, cinta(-0.090) + YV, -0.090, 1.335, -0.850, 1.285, -0.960, cinta(-0.960) + YV, 'vidro-tras');

    /* ---------------- 4. DETALHES DE LATERAL ----------------
       Tudo o que encosta na lateral para em z = ±0.885 (a régua da largura).
       MEDIDO 16/11: o que pende da cintura (maçaneta, retrovisor, seta, friso)
       desceu junto com ela — cinta(x) em vez de altura fixa —, senão ficava
       flutuando acima da chapa. */
    [-1, 1].forEach(function (s) {
      // friso de porta (linha de separação): 2 por lado, da soleira à cintura
      [0.060, -0.950].forEach(function (x) {
        caixa(g, M.escuro, x, 0.600, s * 0.8795, 0.014, 0.500, 0.011);
      });
      // saia lateral
      caixa(g, M.escuro, -0.100, 0.190, s * 0.878, 2.300, 0.075, 0.014);
      // maçanetas: 55 mm abaixo da cintura
      caixa(g, M.cromo, 0.180, cinta(0.180) - 0.055, s * 0.8795, 0.110, 0.028, 0.011);
      caixa(g, M.cromo, -0.620, cinta(-0.620) - 0.055, s * 0.8795, 0.110, 0.028, 0.011);
      // retrovisor: haste + carcaça, no canto A da janela (logo acima da cintura)
      caixa(g, M.lataria, 0.700, cinta(0.700) + 0.032, s * 0.755, 0.030, 0.030, 0.080);
      var mir = caixa(g, M.lataria, 0.690, cinta(0.690) + 0.042, s * 0.828, 0.075, 0.075, 0.095);
      mir.rotation.y = s * 0.12;
      // seta lateral, 26 mm abaixo da aresta do para-lama
      caixa(g, M.lanternaBranca, 0.640, cinta(0.640) - 0.026, s * 0.8795, 0.070, 0.026, 0.011);
    });

    /* ---------------- 5. FRENTE MONTADA (até x = +2.175) -------------
       MEDIDO 16/11 (nariz 0,878 -> 0,800): a frente montada desce com o capô.
       Squash k = 0,865 em torno de y = 0,300 (topo do lábio inferior) — o pé da
       frente fica onde está (vão livre) e o topo acompanha o para-lama.
       Farol: 0,800 -> 0,732 (faixa lente 0,687..0,778, 22 mm sob o nariz).
       Grade: 0,700 -> 0,646 (faixa 0,566..0,726). Capa do para-choque: 0,480 ->
       0,456 (0,300..0,611). Neblina e tomada de ar: 0,380/0,395 -> 0,369/0,382. */
    var KF = 0.865, Y0F = 0.300;                 // squash da frente montada
    function yf(y) { return Y0F + (y - Y0F) * KF; }
    function hf(h) { return h * KF; }
    // grade: painel escuro + 3 lâminas + emblema
    caixa(g, M.escuro, 2.166, yf(0.700), 0, 0.018, hf(0.185), 0.760);
    [-0.055, 0.000, 0.055].forEach(function (dy) {
      caixa(g, M.lataria, 2.171, yf(0.700 + dy), 0, 0.008, hf(0.022), 0.740);
    });
    caixa(g, M.cromo, 2.171, yf(0.700), 0, 0.008, hf(0.090), 0.090);
    // faróis (lente + moldura) e neblina no para-choque
    [-1, 1].forEach(function (s) {
      caixa(g, M.escuro, 2.160, yf(0.800), s * 0.560, 0.020, hf(0.135), 0.330);
      var lens = caixa(g, M.farol, 2.168, yf(0.800), s * 0.560, 0.008, hf(0.105), 0.290);
      lens.rotation.z = -0.05;
      caixa(g, M.escuro, 2.161, yf(0.380), s * 0.520, 0.014, hf(0.115), 0.180);
      caixa(g, M.farol, 2.168, yf(0.380), s * 0.520, 0.012, hf(0.090), 0.150);
    });
    // para-choque: capa na cor do carro (como no 22B) + entrada de ar + lábio preto
    caixa(g, M.lataria, 2.157, yf(0.480), 0, 0.030, hf(0.360), 1.500);
    caixa(g, M.escuro, 2.169, yf(0.395), 0, 0.012, hf(0.110), 0.840);   // tomada de ar central
    caixa(g, M.escuro, 2.152, 0.230, 0, 0.042, 0.150, 1.440);   // lábio inferior
    caixa(g, M.escuro, 2.060, 0.165, 0, 0.230, 0.045, 1.440);
    // splitter
    caixa(g, M.escuro, 2.070, 0.142, 0, 0.200, 0.028, 1.480);

    // tomada de ar do capô — a assinatura do Impreza
    var scoop = new T.Group();
    var sBase = caixa(scoop, M.lataria, 0, 0, 0, 0.300, 0.055, 0.500);
    sBase.rotation.z = -0.06;
    caixa(scoop, M.escuro, 0.152, 0.010, 0, 0.014, 0.070, 0.420);
    // assenta pelo capô (cinta), não por altura fixa: acompanha o nariz novo
    scoop.position.set(1.470, cinta(1.470) + 0.003, 0);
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

    /* ---------------- 8. RODAS: pneu aberto + aro modelado -------------
       MEDIDO 16/11 — o defeito: o pneu era um cilindro FECHADO. As tampas
       ficavam em |z| = 0,1125 e o miolo inteiro (fundo, aro, raios, cubo,
       disco) vivia em |z| < 0,105 — o pneu cobria a roda e ela lia como
       DISCO LISO. A banda de aro visível era 0,026 m = 4,1% do Ø do pneu
       (abaixo do mínimo de 6%).
       Agora: pneu sem tampa (carcaça aberta + 2 anéis de flanco) e aro
       modelado — talão 0,2032 (aro 16), lábio, 5 raios com vão escuro atrás,
       cubo com tampa e disco de freio recuado.
       Banda de aro: R_LIP 0,199 - R_CUBO 0,062 = 0,137 m = 21,7% do Ø do pneu.
       (cotas R_ARO/R_LIP/R_BARRIL/R_CUBO no topo do arquivo, porque medir()
       as confere contra a malha) */
    function montaRoda(x, z) {
      var w = new T.Group();
      w.name = 'roda';

      // pneu: 20 lados => o vértice de baixo toca y = 0 exato. ABERTO (sem
      // tampa): é o furo por onde se vê o aro.
      var carcaca = new T.Mesh(new T.CylinderGeometry(R_PNEU, R_PNEU, 0.225, 20, 1, true), M.pneu);
      carcaca.rotation.x = Math.PI / 2;
      carcaca.name = 'pneu';
      w.add(carcaca);

      // flancos: anel do talão ao raio do pneu, um por face
      [-1, 1].forEach(function (f) {
        var fl = new T.Mesh(new T.RingGeometry(R_ARO, R_PNEU, 20), M.pneu);
        fl.position.z = f * MEIA_LARG;
        if (f < 0) fl.rotation.y = Math.PI;      // face para -Z
        w.add(fl);
      });

      // canaleta do aro: cilindro aberto, é a "largura" do aro 16
      var barril = new T.Mesh(new T.CylinderGeometry(R_BARRIL, R_BARRIL, 0.186, 20, 1, true), M.aro);
      barril.rotation.x = Math.PI / 2;
      barril.name = 'aro';
      w.add(barril);

      // face da roda: lábio + raios + fundo escuro, espelhada nos dois lados
      [-1, 1].forEach(function (f) {
        var lip = new T.Mesh(new T.TorusGeometry(R_LIP - 0.0080, 0.0080, 6, 24), M.aro);
        lip.position.z = f * (MEIA_LARG - 0.016);
        lip.name = 'aro-lip';
        w.add(lip);

        // fundo atrás dos raios: o vão entre raios lê como vão, não como chapa
        var fundo = new T.Mesh(new T.CircleGeometry(R_BARRIL, 20), M.escuro);
        fundo.position.z = f * (MEIA_LARG - 0.074);
        if (f < 0) fundo.rotation.y = Math.PI;
        w.add(fundo);

        // 5 raios, do cubo ao lábio (vão entre eles é o que dá leitura de aro)
        for (var k = 0; k < 5; k++) {
          var a = k * Math.PI * 2 / 5 + Math.PI / 10;
          var rm = (R_CUBO + R_LIP) / 2 - 0.006;
          var raio = new T.Mesh(new T.BoxGeometry(0.052, 0.140, 0.026), M.aro);
          raio.position.set(Math.cos(a) * rm, Math.sin(a) * rm, f * (MEIA_LARG - 0.048));
          raio.rotation.z = a - Math.PI / 2;
          raio.name = 'aro-raio';
          w.add(raio);
        }

        // tampa do cubo
        var tampa = new T.Mesh(new T.CylinderGeometry(0.030, 0.030, 0.012, 12), M.escuro);
        tampa.rotation.x = Math.PI / 2;
        tampa.position.z = f * (MEIA_LARG - 0.032);
        w.add(tampa);
      });

      // disco de freio (recuado) + pinça
      var disco = new T.Mesh(new T.CylinderGeometry(0.147, 0.147, 0.028, 20, 1), M.disco);
      disco.rotation.x = Math.PI / 2;
      disco.name = 'disco';
      w.add(disco);
      var pinca = caixa(w, M.freio, 0, 0.120, -0.058, 0.078, 0.110, 0.070);
      pinca.rotation.z = 0.35;

      // cubo
      var cubo = new T.Mesh(new T.CylinderGeometry(R_CUBO, R_CUBO, 0.190, 14), M.aro);
      cubo.rotation.x = Math.PI / 2;
      cubo.name = 'aro-cubo';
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
    // MEDIDO 16/11 (eixo "carroceria 100%"): o carro do jogo precisa RECEBER sombra
    // — `pista.js montaCarro` deixava receiveShadow = false nos 8 carros, então o
    // carro nunca escurecia sob o pórtico nem sob a própria sombra de contato.
    g.traverse(function (o) {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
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
     MEDIÇÃO — a prova de que a malha bate com a régua.
     Mede o que foi CONSTRUÍDO (posição dos grupos de roda, Box3 do pneu e do
     lábio do aro, Box3 do vidro dianteiro), não as constantes de entrada.
     ------------------------------------------------------------------ */
  function medir(grupo) {
    var b = new T.Box3().setFromObject(grupo);
    var d = b.getSize(new T.Vector3());
    var tris = 0, malhas = 0;
    var cx = [], cz = [], dPneu = 0, dLip = 0;
    var vidroY = { min: Infinity, max: -Infinity };
    var chapa = null;

    grupo.traverse(function (o) {
      if (o.isMesh) {
        malhas++;
        var ix = o.geometry.index;
        tris += (ix ? ix.count : o.geometry.getAttribute('position').count) / 3;
      }
      if (o.name === 'chapa') chapa = o;
      if (o.name === 'roda') { cx.push(o.position.x); cz.push(o.position.z); }
      if (o.name === 'pneu') {
        var bp = new T.Box3().setFromObject(o);
        dPneu = Math.max(dPneu, bp.max.y - bp.min.y);
      }
      if (o.name === 'aro-lip') {
        var bl = new T.Box3().setFromObject(o);
        dLip = Math.max(dLip, bl.max.y - bl.min.y);
      }
      if (o.name === 'vidro-diant') {
        var bv = new T.Box3().setFromObject(o);
        vidroY.min = Math.min(vidroY.min, bv.min.y);
        vidroY.max = Math.max(vidroY.max, bv.max.y);
      }
    });

    var eixos = cx.length ? Math.max.apply(null, cx) - Math.min.apply(null, cx) : 0;
    var bit = cz.length ? Math.max.apply(null, cz) - Math.min.apply(null, cz) : 0;
    var banda = dLip ? (dLip / 2) - (R_CUBO) : 0;      // metal do talão ao cubo

    /* NARIZ — a linha do para-lama no EXTREMO, lida da malha (não da constante
       TOPO): última estação do loft; "ombro" = aresta lateral (|z| >= 0,30), que
       é a linha que o desenho lateral mostra; "coroa" = ponto central (+20 mm). */
    var nariz = 0, narizCoroa = 0, xNariz = 0;
    if (chapa) {
      var pos = chapa.geometry.getAttribute('position'), xm = -Infinity, i;
      for (i = 0; i < pos.count; i++) xm = Math.max(xm, pos.getX(i));
      for (i = 0; i < pos.count; i++) {
        if (pos.getX(i) < xm - 0.02) continue;
        narizCoroa = Math.max(narizCoroa, pos.getY(i));
        if (Math.abs(pos.getZ(i)) >= 0.30) nariz = Math.max(nariz, pos.getY(i));
      }
      xNariz = +xm.toFixed(3);
    }

    /* SAÚDE DA MALHA — o artefato que o #telas viu no loft antigo (`tunel`) eram
       arestas duras DUPLICADAS. Aqui a conta é feita no loft desta carroceria
       (chapa + cabine): vértice repetido na mesma posição, triângulo de área
       zero e aresta de borda (usada uma vez só = buraco na malha). */
    var saude = { vertsDup: 0, trisZero: 0, arestasAbertas: 0 };
    [chapa, grupo.getObjectByName('cabine')].forEach(function (me) {
      if (!me) return;
      var p = me.geometry.getAttribute('position'), ix = me.geometry.index;
      var mapa = {}, chave, i;
      for (i = 0; i < p.count; i++) {
        chave = p.getX(i).toFixed(5) + '|' + p.getY(i).toFixed(5) + '|' + p.getZ(i).toFixed(5);
        mapa[chave] = (mapa[chave] || 0) + 1;
      }
      for (chave in mapa) if (mapa[chave] > 1) saude.vertsDup += mapa[chave] - 1;
      if (!ix) return;
      var arestas = {};
      for (i = 0; i < ix.count; i += 3) {
        var a = ix.getX(i), b2 = ix.getX(i + 1), c2 = ix.getX(i + 2);
        var ax = p.getX(a), ay = p.getY(a), az = p.getZ(a);
        var bx = p.getX(b2) - ax, by = p.getY(b2) - ay, bz = p.getZ(b2) - az;
        var cxx = p.getX(c2) - ax, cy = p.getY(c2) - ay, czz = p.getZ(c2) - az;
        var ux = by * czz - bz * cy, uy = bz * cxx - bx * czz, uz = bx * cy - by * cxx;
        if ((ux * ux + uy * uy + uz * uz) < 1e-14) saude.trisZero++;
        [[a, b2], [b2, c2], [c2, a]].forEach(function (e) {
          var k2 = Math.min(e[0], e[1]) + '-' + Math.max(e[0], e[1]);
          arestas[k2] = (arestas[k2] || 0) + 1;
        });
      }
      for (var k3 in arestas) if (arestas[k3] === 1) saude.arestasAbertas++;
    });

    return {
      comprimento: +d.x.toFixed(3),
      largura: +d.z.toFixed(3),
      altura: +d.y.toFixed(3),
      // rodas medidas na malha (não na constante)
      entreEixos: +eixos.toFixed(3),
      bitola: +bit.toFixed(3),
      pneuDiam: +dPneu.toFixed(3),
      aroDiam: +dLip.toFixed(3),
      bandaAro: +banda.toFixed(3),
      bandaPct: +((banda / dPneu) * 100).toFixed(1),
      // cintura e altura do vidro dianteiro, tiradas da geometria
      cintura: +interp(TOPO, 0).toFixed(3),
      vidroAlt: +(vidroY.max - vidroY.min).toFixed(3),
      // nariz: linha do para-lama no extremo (alvo do desenho: 0,800)
      nariz: +nariz.toFixed(3),
      narizCoroa: +narizCoroa.toFixed(3),
      xNariz: xNariz,
      saude: saude,
      malhas: malhas,
      triangulos: tris,
      min: [+b.min.x.toFixed(3), +b.min.y.toFixed(3), +b.min.z.toFixed(3)],
      max: [+b.max.x.toFixed(3), +b.max.y.toFixed(3), +b.max.z.toFixed(3)]
    };
  }

  /* ------------------------------------------------------------------
     CONTRATO DO JOGO — mesma forma que `pista.js montaCarro` devolve:
       { grupo, pronto, rodas[], caixa, comp }
     Assim o corpo em código entra no jogo sem tocar em `jogo.js`: basta o
     `pista.js` (Diretor de Arte) chamar esta função quando o `carroceria.arquivo`
     for um corpo em código.
     MEDIDO 16/11 — por que o jogo usa ESTE corpo e não o scene.gltf do 22B:
       · gltf: 93 malhas / 80.038 triângulos / 21 texturas (scene.bin 3,86 MB);
         escalado ao comprimento do `carros.json` (4,40) mede **1,940 m de largura**
         (ficha 1,770) e **1,365 m de altura** (ficha 1,395); as rodas estão em
         NÓS de grupo com nome (TYRE/WHEEL) e o `pista.js` só coleta `isMesh`
         -> `rodas = []`, a roda NUNCA gira (justo num jogo de arrancada).
       · código: 4,350 x 1,770 x 1,395 com entre-eixos 2,520 e bitola 1,490
         medidos na malha, 4 grupos 'roda' girando, 6.166 triângulos, zero
         download. É o corpo da ficha, e é o que gira.
     ------------------------------------------------------------------ */
  function monta(scene, chave, opcoes) {
    var o = opcoes || {};
    var g = ej25(o.cor);
    var info = {
      grupo: new T.Group(),
      pronto: false,
      rodas: g.userData.rodas || [],
      caixa: null,
      comp: MED.comp
    };
    // a carroceria já nasce com nariz em +X e pneu em y = 0: nada de girar/escalar
    g.position.set(0, 0, 0);
    info.grupo.add(g);
    scene.add(info.grupo);
    info.caixa = new T.Box3().setFromObject(info.grupo);
    info.medidas = medir(g);
    info.pronto = true;
    if (o.ao) o.ao(info);
    return info;
  }

  /* ------------------------------------------------------------------
     API — só define window.Carrocerias se ninguém definiu ainda
     (carrocerias.js do Diretor de Arte tem prioridade se já estiver lá)
     ------------------------------------------------------------------ */
  var API = { ej25: ej25, monta: monta, medir: medir, lista: ['ej25'], medidas: MED,
    latariaEmBandas: latariaEmBandas,
    bandas: function (on) { if (on !== undefined) BANDAS_ON = !!on; return BANDAS_ON; } };
  window.CarroceriasEJ25 = API;
  if (!window.Carrocerias) window.Carrocerias = API;
})();
