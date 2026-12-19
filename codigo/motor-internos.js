/* INTERNOS DO MOTOR — GENÉRICO, PARAMÉTRICO (v2, 21/11/2026)

   Ordem do dono: "não precisa ser perfeito, se for igual aquele primeiro modelo
   genérico, que respeitava o principal: quantidade de cilindros, formato e
   movimento dos pistões — se tiver esses 3 pilares já tá ótimo e leve".

   Então este arquivo guarda os 3 pilares e joga fora o resto:
     1. QUANTIDADE — n de cilindros vem da ficha do motor (2, 4, 5, 6, 8).
     2. FORMATO — em linha (I), em V com ângulo real (V90, V60, V45, VR6 a 15°)
        e boxer/flat (B4, B6: bancos opostos a 180°). Wankel (13B) é caso próprio:
        não tem pistão, tem 2 rotores orbitando o eixo excêntrico.
     3. MOVIMENTO — cinemática de biela-manivela de verdade, não senoide:
        y(θ) = R·cosθ + √(L² − (R·senθ)²), um θ por cilindro com a fase do pino
        do virabrequim. Pistão para em 2 pontos (PMS/PMI) e acelera no meio, que
        é o que o olho reconhece como motor.

   LEVEZA: sem comando/válvulas por padrão (eram 40 válvulas + 20 lóbulos no I5 e
   é a parte que ninguém lê num modelo genérico); segmentos baixos; 8 malhas por
   cilindro. Comando fica disponível em op.comando = true.

   Eixos (glTF, Y para cima): X = eixo do virabrequim · Y = subida do pistão ·
   Z = lateral. Cada banco é um grupo girado em torno de X pelo seu ângulo, então
   a mesma cinemática serve para motor em linha, em V e boxer.
*/
(function () {
  var T = window.THREE;
  if (!T) return;

  var MM = 0.001;

  // =========================================================== FICHA POR CARRO
  // medidas nominais de fábrica (mm). O que importa aqui é a PROPORÇÃO
  // (curso/furo, nº de cilindros, ângulo do V), não o último décimo.
  //   layout: 'I' em linha · 'V' em V · 'B' boxer/flat · 'R' Wankel
  var FICHA = {
    corsa16:  { nome: 'Chevrolet Corsa 1.6 8V', layout: 'I', cyls: 4, bore: 79.0, stroke: 81.5 },
    ferrari:  { nome: 'Ferrari 458 F136FB',     layout: 'V', cyls: 8, bore: 94.0, stroke: 81.0, angV: 90, plano: 180 },
    corvette: { nome: 'Chevrolet LS7 7.0',      layout: 'V', cyls: 8, bore: 104.8, stroke: 101.6, angV: 90, plano: 90 },
    kohler:   { nome: 'Kohler CH750',           layout: 'V', cyls: 2, bore: 83.0, stroke: 67.0, angV: 90 },
    civic:    { nome: 'Honda B18C5 VTEC',       layout: 'I', cyls: 4, bore: 81.0, stroke: 87.2 },
    opala:    { nome: 'GM 250-S 3.8',           layout: 'I', cyls: 6, bore: 95.25, stroke: 89.66 },
    vr6:      { nome: 'VW VR6 AAA 2.8',         layout: 'V', cyls: 6, bore: 81.0, stroke: 90.3, angV: 15 },
    shovel:   { nome: 'Harley Shovelhead 1340', layout: 'V', cyls: 2, bore: 92.1, stroke: 101.6, angV: 45 },
    ej25:     { nome: 'Subaru EJ25 turbo',      layout: 'B', cyls: 4, bore: 99.5, stroke: 79.0 },
    busa:     { nome: 'Suzuki GSX1300R',        layout: 'I', cyls: 4, bore: 81.0, stroke: 63.0 },
    ej22b:    { nome: 'Subaru EJ22 turbo',      layout: 'B', cyls: 4, bore: 96.9, stroke: 75.0 },
    mustang:  { nome: 'Ford Coyote 5.0',        layout: 'V', cyls: 8, bore: 92.2, stroke: 92.7, angV: 90, plano: 90 },
    camaro:   { nome: 'GM LT1 6.2',             layout: 'V', cyls: 8, bore: 103.25, stroke: 92.0, angV: 90, plano: 90 },
    gtr:      { nome: 'Nissan VR38DETT 3.8',    layout: 'V', cyls: 6, bore: 95.5, stroke: 88.4, angV: 60 },
    porsche:  { nome: 'Porsche MA1.04 3.0',     layout: 'B', cyls: 6, bore: 91.0, stroke: 76.4 },
    m3:       { nome: 'BMW S54B32 3.2',         layout: 'I', cyls: 6, bore: 87.0, stroke: 91.0 },
    evo:      { nome: 'Mitsubishi 4G63T 2.0',   layout: 'I', cyls: 4, bore: 85.0, stroke: 88.0 },
    hellcat:  { nome: 'Dodge Hellcat 6.2',      layout: 'V', cyls: 8, bore: 103.9, stroke: 90.9, angV: 90, plano: 90 },
    rs3:      { nome: 'Audi DAZA 2.5 TFSI',     layout: 'I', cyls: 5, bore: 82.5, stroke: 92.8 },
    rx7:      { nome: 'Mazda 13B-REW',          layout: 'R', cyls: 2, bore: 0, stroke: 0, raio: 105, excent: 15 },
    supra:    { nome: 'Toyota 2JZ-GTE 3.0',     layout: 'I', cyls: 6, bore: 86.0, stroke: 86.0 },
    // I5 de bancada: mesmo motor do motor-internos.js v1, agora com a mesma ficha
    audi_i5:  { nome: 'Audi 2.2 20V turbo',     layout: 'I', cyls: 5, bore: 81.0, stroke: 86.4 }
  };

  function ficha(id) {
    if (!id) return null;
    // REGISTRO (21/11): o motor é item e tem dados próprios (motores.json).
    // Se o registro está na página, ele manda — assim o 3D segue o motor INSTALADO
    // (motor de Ferrari num Corsa desenha V8, não 4 em linha). Tabela local é fallback.
    var R = (typeof globalThis !== 'undefined' && globalThis.MOTORES) || null;
    if (R) {
      var m = R[id];
      if (m && (m.cyls || m.layout)) {
        return { nome: m.nome, layout: m.layout, cyls: m.cyls, bore: m.bore, stroke: m.stroke,
                 angV: m.angV, raio: m.raio, excent: m.excent,
                 plano: m.plano === 'flat' ? 180 : (m.plano === 'cross' ? 90 : m.plano) };
      }
    }
    if (FICHA[id]) return FICHA[id];
    var k = String(id).toLowerCase();
    for (var i in FICHA) if (i.toLowerCase() === k) return FICHA[i];
    return null;
  }

  // =========================================================== MATERIAIS (baratos)
  function M(c, m, r, e) {
    return new T.MeshStandardMaterial({
      color: c, metalness: m, roughness: r,
      emissive: new T.Color(e === undefined ? 0x07090c : e), emissiveIntensity: 0.25
    });
  }
  // metalness alto demais deixava tudo preto dentro da carcaça escura do estúdio
  // (medido em motor-vivo.html, 21/11): pistão 0,82 → 0,42 e emissivo um pouco maior
  var MAT = {
    // contraste por peça (21/11): viravam todos brancos iguais nos cards da loja.
    // Escuro = virabrequim, meio = biela, claro = pistão → o olho lê o mecanismo.
    crank: M(0x76828f, 0.72, 0.34, 0x0d1116),
    rod: M(0xa8b4c1, 0.62, 0.30, 0x0d1116),
    pist: M(0xdde2e8, 0.50, 0.42, 0x10151b),
    ring: M(0x1b1f24, 0.45, 0.66, 0x000000),
    cam: M(0x8e9aa7, 0.66, 0.32, 0x0d1116),
    rotor: M(0xd8e2ec, 0.55, 0.30, 0x0d1116)
  };

  function cyl(rt, rb, h, mat, seg) { return new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 14), mat); }
  function X(o) { o.rotation.z = Math.PI / 2; return o; }   // cilindro deitado no eixo X

  // =========================================================== GEOMETRIA POR MOTOR
  // Devolve a lista de bancos e a fase (ângulo do pino) de cada cilindro.
  function montaBancos(f) {
    // passo em METROS (a ficha está em mm — sem este MM o motor saía 1.000× maior
    // e a câmera ia a 1.378 m de distância: medido em _lab, 21/11)
    var n = Math.max(1, f.cyls | 0), bancos = [], fase = [], passo = f.bore * MM * 1.15;

    if (f.layout === 'I') {
      var cx = [];
      for (var i = 0; i < n; i++) cx.push((i - (n - 1) / 2) * passo);
      // pinos igualmente espaçados no ciclo de 360° (I4 = 180°, I5 = 72°, I6 = 120°)
      for (var i2 = 0; i2 < n; i2++) fase.push(i2 * 360 / n);
      bancos.push({ ang: 0, cx: cx, idx: fase.map(function (_, k) { return k; }) });

    } else if (f.layout === 'V') {
      var angV = (f.angV || 90) * Math.PI / 180;
      var porBanco = Math.ceil(n / 2), cxL = [], cxR = [];
      for (var i3 = 0; i3 < porBanco; i3++) {
        cxL.push(-(i3 - (porBanco - 1) / 2) * passo);
        cxR.push((i3 - (porBanco - 1) / 2) * passo);
      }
      // pino do virabrequim: cross-plane separa os pares em 90°, flat-plane em 180°
      var planoV = (f.plano || 90) * Math.PI / 180;
      for (var i4 = 0; i4 < n; i4++) fase.push(Math.floor(i4 / 2) * planoV * 180 / Math.PI);
      // banco esquerdo inclinado -angV/2, direito +angV/2 (visto no eixo X)
      bancos.push({ ang: -angV / 2, cx: cxL, idx: [0, 2, 4, 6].slice(0, porBanco) });
      bancos.push({ ang: angV / 2, cx: cxR, idx: [1, 3, 5, 7].slice(0, porBanco) });

    } else if (f.layout === 'B') {           // boxer/flat: bancos opostos a 180°, fases opostas
      var porB = Math.ceil(n / 2), cxA = [], cxB = [];
      for (var i5 = 0; i5 < porB; i5++) {
        cxA.push(-(i5 - (porB - 1) / 2) * passo);
        cxB.push((i5 - (porB - 1) / 2) * passo);
      }
      for (var i6 = 0; i6 < n; i6++) fase.push((i6 % 2) ? 180 : 0);
      bancos.push({ ang: Math.PI / 2, cx: cxA, idx: [0, 2, 4, 6].slice(0, porB) });
      bancos.push({ ang: -Math.PI / 2, cx: cxB, idx: [1, 3, 5, 7].slice(0, porB) });

    } else if (f.layout === 'S') {          // radial/estrela (motor de avião): cilindros
      // em estrela num MESMO plano, todos no mesmo pino do virabrequim. O leque
      // (3º pilar) sai da rotação do banco: cada cilindro aponta para um lado e o
      // pistão anda na sua própria direção. Antes o layout 'S' caía fora do if e
      // saía só um tubo de virabrequim (medido na folha de motores, 21/11).
      for (var i7 = 0; i7 < n; i7++) {
        fase.push(0);
        bancos.push({ ang: i7 * 2 * Math.PI / n,
                      cx: [(i7 % 2 ? 0.012 : -0.012)],   // leve escalonamento p/ não z-fight
                      idx: [i7] });
      }
    }
    return { bancos: bancos, fase: fase, passo: passo };
  }

  // =========================================================== ROTOR (Wankel 13B)
  function montaRotores(f, G) {
    // raio/excent vêm do registro; sem eles (rx7 no 1º registro) o Box3 saía NaN
    // e o Wankel renderizava VAZIO — medido em _lab, 21/11.
    var rMm = (f.raio > 0) ? f.raio : 105, eMm = (f.excent > 0) ? f.excent : 15;
    var R = rMm * MM, e = eMm * MM, W = 0.080, L = 0.170;
    var Rr = R * 0.70;                    // rotor (circunraio) — com R inteiro parecia pedra solta
    var rotores = [];
    for (var i = 0; i < f.cyls; i++) {
      var g = new T.Group(); g.name = 'rotor_' + (i + 1);
      // rotor: prisma de 3 lados (é o que o olho lê como triângulo do Wankel)
      var corpo = new T.Mesh(new T.CylinderGeometry(Rr, Rr, W, 3), MAT.rotor);
      corpo.rotation.z = Math.PI / 2; corpo.rotation.x = Math.PI / 2;
      g.add(corpo);
      // carcaça (toro): dá o contexto de "rotor dentro da câmara"
      var carca = new T.Mesh(new T.TorusGeometry(R * 0.95, 0.013, 8, 28), MAT.crank);
      carca.rotation.y = Math.PI / 2; g.add(carca);
      // came excêntrica: é ela que carrega o rotor no eixo (excentricidade real)
      var came = X(cyl(0.026, 0.026, W * 0.55, MAT.cam, 12)); came.position.y = e; g.add(came);
      var nucleo = X(cyl(0.018, 0.018, W + 0.02, MAT.crank, 12)); g.add(nucleo);
      g.position.x = (i - (f.cyls - 1) / 2) * L;
      g.userData.i = i;
      G.add(g); rotores.push(g);
    }
    // eixo central atravessando os dois rotores (sem ele os rotores flutuavam)
    var eixo = X(cyl(0.022, 0.022, (f.cyls - 1) * L + W + 0.06, MAT.crank, 14));
    G.add(eixo);
    return { rotores: rotores, R: R, e: e, L: L };
  }

  // =========================================================== BLOCO / CARCAÇA (raio X)
  /* Ordem do dono (21/11): "coloca o bloco/corpo do motor em raio X… o foco são os
     pistões e virabrequim, mas é legal ter o corpo e os componentes também (meio
     transparente)… adiciona cor e textura".

     Antes o construtor só fazia virabrequim, biela e pistão: não havia BLOCO nenhum
     (o "raio-x" da página era um GLB fixo do I5 do estúdio, errado para qualquer
     outro motor). Agora o bloco é geometria de verdade — camisas, saia, cabeçote com
     aletas e cárter — e cada peça carrega DOIS materiais: METAL (sólido) e VIDRO
     (raio-x, fresnel). setBloco('metal'|'vidro'|'off') troca a roupa sem reconstruir. */

  function texMetal() {
    if (texMetal._t) return texMetal._t;
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#b4bdc7'; g.fillRect(0, 0, 256, 256);
    var i;
    for (i = 0; i < 1500; i++) {              // metal escovado: riscos horizontais
      var y = Math.random() * 256, a = (0.02 + Math.random() * 0.07).toFixed(3);
      g.strokeStyle = (Math.random() < 0.5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + a + ')';
      g.beginPath(); g.moveTo(0, y); g.lineTo(256, y + (Math.random() * 2 - 1)); g.stroke();
    }
    for (i = 0; i < 1100; i++) {              // fundido: porosidade + sujeira de óleo
      g.fillStyle = 'rgba(0,0,0,' + (0.03 + Math.random() * 0.09).toFixed(3) + ')';
      g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random());
    }
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 2);
    texMetal._t = t; return t;
  }

  // peça → cor, opacidade no raio-x, metalness/roughness no sólido
  var PECAS = {
    bloco:  { cor: 0x4e6d92, opac: 0.26, met: 0.62, rug: 0.52 },   // saia/corpo: aço fundido
    camisa: { cor: 0xa8c2da, opac: 0.12, met: 0.34, rug: 0.38 },   // camisa: aço polido
    cab:    { cor: 0x8f2d1a, opac: 0.34, met: 0.66, rug: 0.34 },   // tampa de válvulas: cobre queimado
    // carter: no metal é escuro; no VIDRO tem de ser claro, senão contra o fundo
    // escuro do palco ele desaparece e o cárter vira um "buraco" (visto no print, 21/11)
    carter: { cor: 0x27303a, opac: 0.34, met: 0.46, rug: 0.62, corVidro: 0x7d93a6 }
  };

  function novoBloco() {
    var TEX = texMetal(), CACHE = {};
    var G = new T.Group(); G.name = 'bloco';

    function par(nome) {
      if (CACHE[nome]) return CACHE[nome];
      var d = PECAS[nome] || PECAS.bloco;
      var metal = new T.MeshStandardMaterial({
        color: d.cor, metalness: d.met, roughness: d.rug,
        map: TEX, bumpMap: TEX, bumpScale: 0.0035, envMapIntensity: 1.05, side: T.DoubleSide
      });
      // VIDRO: fresnel — face de frente quase some, aresta acende. Sem isso a
      // transparência vira uma nuvem leitosa e esconde justamente o mecanismo.
      var vidro = new T.MeshStandardMaterial({
        color: d.corVidro || d.cor, metalness: 0.22, roughness: 0.14, map: TEX,
        emissive: new T.Color(d.corVidro || d.cor), emissiveIntensity: 0.08,
        transparent: true, opacity: d.opac, depthWrite: false,
        envMapIntensity: 0.9, side: T.DoubleSide
      });
      vidro.onBeforeCompile = function (sh) {
        sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n' +
          '  float _f = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.3);\n' +
          '  gl_FragColor.a = min(1.0, gl_FragColor.a * mix(0.32, 2.3, _f));\n');
      };
      CACHE[nome] = { metal: metal, vidro: vidro };
      return CACHE[nome];
    }

    function add(pai, nome, geo, x, y, z) {
      var m = new T.Mesh(geo, par(nome).metal);
      m.position.set(x || 0, y || 0, z || 0);
      m.userData.parte = nome;
      // aresta do contorno (só no raio-x): é o que faz o vidro ler como VOLUME
      // fechado. Sem ela as faces lisas parecem panos flutuando ao redor das peças.
      var ed = new T.LineSegments(new T.EdgesGeometry(geo, 26), new T.LineBasicMaterial({
        color: 0x8fd0ff, transparent: true, opacity: 0.26, depthWrite: false
      }));
      ed.name = 'aresta'; ed.visible = false; ed.renderOrder = 7;
      m.add(ed); m.userData.aresta = ed;
      m.userData.mMetal = par(nome).metal;
      m.userData.mVidro = par(nome).vidro;
      m.castShadow = true; m.receiveShadow = true;
      pai.add(m); return m;
    }
    function caixa(pai, nome, w, h, d, x, y, z) { return add(pai, nome, new T.BoxGeometry(w, h, d), x, y, z); }

    return { G: G, par: par, add: add, caixa: caixa };
  }

  function trocaRoupa(grupo, modo) {
    if (!grupo) return modo;
    modo = modo || 'vidro';
    grupo.visible = (modo !== 'off');
    grupo.traverse(function (o) {
      if (!o.isMesh || !o.userData.mMetal) return;
      // visible por MALHA também: o enquadramento da bancada filtra por malha, e
      // malha filha de grupo invisível continua dizendo visible=true — o bloco entrava
      // na silhueta e mudava o zoom dos cards com o bloco DESLIGADO (medido 21/11)
      o.visible = (modo !== 'off');
      o.material = (modo === 'vidro') ? o.userData.mVidro : o.userData.mMetal;
      o.castShadow = o.receiveShadow = (modo !== 'vidro');
      if (o.userData.aresta) o.userData.aresta.visible = (modo === 'vidro');
      o.renderOrder = (modo === 'vidro') ? 6 : 0;      // vidro por último, senão oclui
    });
    grupo.userData.modo = modo;
    return modo;
  }

  // =========================================================== CONSTRUTOR
  window.construirInternos = function (op) {
    op = op || {};
    var f = ficha(op.motor || op.id) || ficha('corvette');
    var G = new T.Group(); G.name = 'internos';

    var BORE = (f.bore || 100) * MM, STROKE = (f.stroke || 90) * MM;
    var R = STROKE / 2, ROD = op.rod || (STROKE ? STROKE * 1.65 : 0.15), COMP = Math.max(0.026, BORE * 0.34);
    var RP = BORE / 2 - 0.0030;
    var DECK = COMP + ROD + R + 0.010;       // topo da camisa
    var CRANK_Y = DECK - COMP - ROD - R;     // centro do virabrequim

    // ---------------- WANKEL: não tem pistão, então sai por outro caminho
    if (f.layout === 'R') {
      var rots = montaRotores(f, G);
      // carcaça do Wankel: uma câmara por rotor + 2 pratos de fechamento
      var BR = novoBloco(), WR = 0.096;
      rots.rotores.forEach(function (gr) {
        var xr = gr.position.x;
        var casa = BR.add(BR.G, 'bloco', new T.CylinderGeometry(rots.R * 1.05, rots.R * 1.05, WR, 22, 1, true), xr, 0, 0);
        casa.rotation.z = Math.PI / 2;
        BR.add(BR.G, 'cab', new T.CylinderGeometry(rots.R * 1.08, rots.R * 1.08, 0.011, 22), xr - WR / 2, 0, 0).rotation.z = Math.PI / 2;
        BR.add(BR.G, 'cab', new T.CylinderGeometry(rots.R * 1.08, rots.R * 1.08, 0.011, 22), xr + WR / 2, 0, 0).rotation.z = Math.PI / 2;
      });
      G.add(BR.G);
      G.userData.bloco = BR.G;
      G.userData.setBloco = function (m) { return trocaRoupa(BR.G, m); };
      trocaRoupa(BR.G, op.bloco || 'off');
      function setAnguloR(theta, rpm) {
        for (var i = 0; i < rots.rotores.length; i++) {
          var g = rots.rotores[i];
          var a = theta + i * Math.PI;                    // 2 rotores a 180°
          g.position.y = rots.e * Math.cos(a);
          g.position.z = rots.e * Math.sin(a);
          g.rotation.x = a / 3;                           // rotor gira 1/3 do eixo
        }
        G.userData.theta = theta; G.userData.rpm = rpm || 0;
        return theta;
      }
      G.userData.setAngulo = setAnguloR; G.userData.posiciona = setAnguloR;
      G.userData.pistoes = []; G.userData.rotores = rots.rotores;
      var nmR = 0, ntR = 0;
      G.traverse(function (o) {
        if (!o.isMesh) return;
        nmR++;
        var g = o.geometry;
        if (!g) return;
        ntR += (g.index ? g.index.count : g.attributes.position.count) / 3;
      });
      G.userData.medidas = { motor: f.nome, layout: 'R', cilindros: f.cyls, bancos: 0,
                             rotores: rots.rotores.length, raio: +(rots.R).toFixed(3),
                             excent: +(rots.e).toFixed(3), malhas: nmR, triangulos: Math.round(ntR),
                             crankY: 0 };
      window.__internos = G; window.__posiciona = setAnguloR;
      setAnguloR(0, 0);
      return G;
    }

    var esc = montaBancos(f);
    var nCyl = 0;

    // ---------------- VIRABREQUIM (pinos + contrapesos, um por cilindro ou por pino compartilhado)
    var crank = new T.Group(); crank.name = 'virabrequim';
    crank.position.set(0, CRANK_Y, 0);
    var comprEixo = 0;
    esc.bancos.forEach(function (b) {
      b.cx.forEach(function (x) { comprEixo = Math.max(comprEixo, Math.abs(x)); });
    });
    comprEixo = comprEixo * 2 + esc.passo;
    crank.add(X(cyl(0.030, 0.030, comprEixo, MAT.crank, 16)));
    var fResto = esc.fase.slice();
    esc.bancos.forEach(function (b) {
      b.cx.forEach(function (x, k) {
        var idx = b.idx[k];
        var phiDeg = esc.fase[idx] || 0;
        var al = phiDeg * Math.PI / 180;
        var braco = new T.Mesh(new T.BoxGeometry(0.022, R + 0.040, 0.060), MAT.crank);
        braco.position.set(x, Math.cos(al) * (R / 2), Math.sin(al) * (R / 2));
        braco.rotation.x = al;
        crank.add(braco);
        var pino = X(cyl(0.024, 0.024, 0.046, MAT.crank, 12));
        pino.position.set(x, R * Math.cos(al), R * Math.sin(al));
        crank.add(pino);
        var cw = X(cyl(0.050, 0.050, 0.020, MAT.crank, 16));
        cw.position.set(x, -R * 0.86 * Math.cos(al), -R * 0.86 * Math.sin(al));
        crank.add(cw);
      });
    });
    G.add(crank);

    // ---------------- BIELAS + PISTÕES, um grupo por banco
    var pistoes = [], bielas = [], brilhos = [], ordemFase = [];
    esc.bancos.forEach(function (b) {
      var gb = new T.Group(); gb.name = 'banco_' + b.ang.toFixed(2);
      gb.position.set(0, CRANK_Y, 0);
      gb.rotation.x = b.ang;
      b.cx.forEach(function (x, k) {
        var idx = b.idx[k];
        var phi = (esc.fase[idx] || 0) * Math.PI / 180;

        // biela (haste + cabeça grande + pé do pino)
        var biela = new T.Group(); biela.name = 'biela_' + (nCyl + 1);
        biela.add(X(new T.Mesh(new T.TorusGeometry(0.030, 0.010, 8, 16), MAT.rod)));
        biela.add(X(cyl(0.030, 0.030, 0.030, MAT.rod, 12)));
        var haste = new T.Mesh(new T.BoxGeometry(0.014, ROD, 0.024), MAT.rod);
        haste.position.y = ROD / 2; biela.add(haste);
        var pe = X(cyl(0.018, 0.018, 0.026, MAT.rod, 10)); pe.position.y = ROD; biela.add(pe);
        gb.add(biela); bielas.push(biela);

        // pistão (saia + coroa + cunha + 2 anéis + pino)
        var p = new T.Group(); p.name = 'pistao_' + (nCyl + 1);
        p.add(cyl(RP, RP, COMP * 1.7, MAT.pist, 20));
        var coroa = cyl(RP * 0.995, RP, 0.004, MAT.pist, 20);
        coroa.position.y = COMP - 0.002; p.add(coroa);
        var bowl = cyl(RP * 0.62, RP * 0.62, 0.0035, MAT.ring, 14);
        bowl.position.y = COMP - 0.0045; p.add(bowl);
        for (var an = 0; an < 2; an++) {
          var anel = new T.Mesh(new T.TorusGeometry(RP * 0.99, 0.0016, 5, 18), MAT.ring);
          anel.rotation.x = Math.PI / 2; anel.position.y = COMP - 0.010 - an * 0.009;
          p.add(anel);
        }
        p.add(X(cyl(0.013, 0.013, COMP * 1.7 * 0.92, MAT.crank, 10)));
        gb.add(p); pistoes.push(p);

        // brilho de combustão (additive, quase de graça)
        var br = new T.Mesh(new T.SphereGeometry(0.020, 10, 8),
          new T.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0,
                                    blending: T.AdditiveBlending, depthWrite: false }));
        br.position.set(x, DECK - 0.004, 0);
        gb.add(br); brilhos.push(br);
        ordemFase.push(phi);
        nCyl++;
      });
      G.add(gb);
    });

    // ---------------- BLOCO / CARCAÇA
    // Ordem do dono (21/11): "coloca o bloco/corpo do motor em raio X… o foco são os
    // pistões e virabrequim, mas é legal ter o corpo e os componentes também".
    // O corpo é feito em DUAS camadas porque uma caixa só não fecha a silhueta:
    //   - bloco (acima do virabrequim): 1,30 furo de fundo — é a parede dos cilindros;
    //   - cárter (abaixo do virabrequim): 2,10 furo de fundo — é onde o virabrequim
    //     gira. Com 1,30 embaixo o eixo saía para fora do corpo (medido no print do
    //     4 em linha, 21/11).
    var BB = novoBloco();
    esc.bancos.forEach(function (b) {
      var mn = Math.min.apply(null, b.cx), mx = Math.max.apply(null, b.cx);
      var largX = Math.max(comprEixo * 1.04, (mx - mn) + BORE * 1.20);
      var gbB = new T.Group(); gbB.name = 'bloco_' + b.ang.toFixed(2);
      gbB.position.set(0, CRANK_Y, 0); gbB.rotation.x = b.ang;
      BB.G.add(gbB);
      // BARRIS: uma torre REDONDA por cilindro, do cárter até o deck. Antes era uma
      // caixa única de parede lisa — no sólido aquilo lia como empilhamento de tábuas
      // e no vidro como aquário (print de 21/11). Redondo e colado no vizinho (0,62
      // furo de raio contra 1,15 de passo) dá bloco de verdade, com as bordas de fora.
      var sLo = COMP + ROD - R - 0.016;
      b.cx.forEach(function (x) {
        BB.add(gbB, 'bloco', new T.CylinderGeometry(BORE * 0.62, BORE * 0.62, DECK, 20, 1, true),
               x, DECK / 2, 0);
        // camisa interna aberta: é a trilha do pistão (e o que deixa ver ele no raio-x)
        BB.add(gbB, 'camisa', new T.CylinderGeometry(BORE * 0.535, BORE * 0.535, DECK + 0.002 - sLo, 18, 1, true),
               x, (sLo + DECK + 0.002) / 2, 0);
      });
      // deck: placa que fecha os barris + junta de cobre + cabeçote + tampa de válvulas
      BB.caixa(gbB, 'bloco', largX, 0.010, BORE * 1.34, 0, DECK + 0.006, 0);
      var hCab = 0.042;
      BB.caixa(gbB, 'cab', largX * 1.00, 0.006, BORE * 1.36, 0, DECK + 0.014, 0);
      BB.caixa(gbB, 'bloco', largX, hCab, BORE * 1.30, 0, DECK + 0.017 + hCab / 2, 0);
      BB.caixa(gbB, 'cab', largX * 0.90, 0.036, BORE * 1.04, 0, DECK + hCab + 0.038, 0);
    });
    // cárter. Radial ('S') é TAMBOR no centro: uma caixa atravessando a estrela
    // engolia os 5 bancos (visto na folha de 21/11). Em linha/V/boxer é caixa.
    var crankBot = CRANK_Y - (R + 0.100), panH = 0.078;
    var zCar = Math.max(BORE * 2.60, R * 2.60);   // medido: virabrequim tem 2,4·R de largura
    if (f.layout === 'S') {
      var rCar = BORE * 1.45;
      var tamb = BB.add(BB.G, 'carter', new T.CylinderGeometry(rCar, rCar, comprEixo * 0.94, 24), 0, CRANK_Y, 0);
      tamb.rotation.z = Math.PI / 2;
      var tampa = BB.add(BB.G, 'carter', new T.CylinderGeometry(rCar * 0.55, rCar * 0.55, comprEixo * 0.99, 18), 0, CRANK_Y, 0);
      tampa.rotation.z = Math.PI / 2;
    } else {
      BB.caixa(BB.G, 'carter', comprEixo * 1.04, (CRANK_Y + 0.020) - crankBot, zCar, 0, crankBot + ((CRANK_Y + 0.020) - crankBot) / 2, 0);
      BB.caixa(BB.G, 'carter', comprEixo * 0.98, panH, BORE * 1.62, 0, crankBot - panH / 2, 0);
      // nervuras de fundição nas laterais do cárter: parede lisa não dava textura nenhuma
      for (var rb = 0; rb < 2; rb++) {
        var ry = crankBot + ((CRANK_Y + 0.020) - crankBot) * (0.30 + rb * 0.38);
        BB.caixa(BB.G, 'carter', comprEixo * 1.0, 0.010, 0.016, 0, ry, zCar / 2 + 0.007);
        BB.caixa(BB.G, 'carter', comprEixo * 1.0, 0.010, 0.016, 0, ry, -zCar / 2 - 0.007);
      }
    }
    G.add(BB.G);
    G.userData.bloco = BB.G;
    G.userData.setBloco = function (m) { return trocaRoupa(BB.G, m); };
    trocaRoupa(BB.G, op.bloco || 'off');

    // ---------------- MOVIMENTO (biela-manivela de verdade)
    var _v = new T.Vector3(0, 1, 0), _d = new T.Vector3();
    function setAngulo(theta, rpm) {
      crank.rotation.x = theta;
      for (var i = 0; i < pistoes.length; i++) {
        var a = theta + ordemFase[i];
        var sy = Math.sin(a), cy = Math.cos(a);
        var yM = R * cy, zM = R * sy;
        var yP = yM + Math.sqrt(Math.max(0, ROD * ROD - zM * zM));
        pistoes[i].position.set(pistoes[i].position.x, yP, 0);
        bielas[i].position.set(bielas[i].position.x, yM, zM);
        _d.set(0, yP - yM, -zM);
        if (_d.lengthSq() > 1e-12) bielas[i].quaternion.setFromUnitVectors(_v, _d.normalize());
        var pb = (a / (4 * Math.PI)); pb = pb - Math.floor(pb);
        var fb = Math.max(0, Math.cos(2 * Math.PI * pb));
        brilhos[i].material.opacity = 0.80 * Math.pow(fb, 9);
        brilhos[i].scale.setScalar(0.6 + 0.6 * Math.pow(fb, 8));
      }
      G.userData.theta = theta; G.userData.rpm = rpm || 0;
      return theta;
    }

    // os grupos de banco receberam o x correto; guardo para o tick não zerar
    var k2 = 0;
    esc.bancos.forEach(function (b) {
      b.cx.forEach(function (x) {
        pistoes[k2].position.x = x; bielas[k2].position.x = x; k2++;
      });
    });

    G.userData.setAngulo = setAngulo;
    G.userData.posiciona = setAngulo;
    G.userData.pistoes = pistoes;
    G.userData.bielas = bielas;
    G.userData.medidas = {
      motor: f.nome, layout: f.layout, cilindros: f.cyls, bancos: esc.bancos.length,
      angV: f.angV || (f.layout === 'B' ? 180 : 0),
      furo: +(BORE / MM).toFixed(1), curso: +(STROKE / MM).toFixed(1),
      crankY: +(CRANK_Y / MM).toFixed(1),          // centro do virabrequim (mm, do grupo)
      biela: +(ROD / MM).toFixed(1), passo: +(esc.passo / MM).toFixed(1),
      faseGiro: esc.fase.slice(0, f.cyls).map(function (v) { return +(v).toFixed(0); }),
      malhas: 0, triangulos: 0
    };
    // contagem real (é o que prova "leve")
    var nm = 0, nt = 0;
    G.traverse(function (o) {
      if (!o.isMesh) return;
      nm++;
      var g = o.geometry;
      if (!g) return;
      var n = g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0);
      nt += n / 3;
    });
    G.userData.medidas.malhas = nm;
    G.userData.medidas.triangulos = Math.round(nt);

    window.__internos = G;
    window.__posiciona = setAngulo;
    setAngulo(0, 0);
    return G;
  };

  // utilitário: constrói pelo id do CARRO (é o que o jogo tem na mão)
  window.construirInternosDoCarro = function (carroId) {
    var f = ficha(carroId);
    return window.construirInternos({ motor: f ? carroId : 'corvette' });
  };
  window.INTERNOS_FICHA = FICHA;
  window.internosFicha = ficha;
})();
