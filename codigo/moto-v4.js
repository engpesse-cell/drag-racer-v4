/* ============================================================================
   moto-v4.js — MODO MOTO do DRAG RACER V4
   Suzuki GSX1300R Hayabusa (3a geracao) com a ficha REAL de fabrica.
   O som e o motor do engine_sim: engines/atg-video-1/04_hayabusa.mr
   (o .mr tem bore 81 mm x stroke 65 mm = a geometria real do motor).
   Roda em canvas proprio: nao toca na cena nem no laco do jogo.
   ============================================================================ */
window.MOTO4 = (function () {
  'use strict';

  // SOM (23/11): duas rotas. SomA = motor por AMOSTRAS pre-gravadas (leve, sem wasm);
  // Som = motor sintetizado antigo. SND() devolve quem estiver na pagina, prefere amostras.
  var SND = function () { return window.SomA || window.Som; };

  // ---------------------------------------------------------------- DADOS REAIS
  // Fonte: ficha oficial Suzuki (globalsuzuki.com, GSX1300R 2021) e
  // manual de servico. Tudo o que a fisica usa sai daqui.
  var FICHA = {
    moto: 'Suzuki GSX1300R Hayabusa',
    ano: 2021,
    cc: 1340, cyl: 4, bore: 81.0, stroke: 65.0, taxa: 12.5,
    potCv: 188, potRpm: 9700,       // 138 kW @ 9.700 (188 cv)
    tqNm: 149, tqRpm: 7000,         // 149 Nm @ 7.000
    corte: 11000,                   // limitador (redline 11.000)
    lenta: 1150,
    massaMoto: 264,                 // kg em ordem de marcha (molhada)
    massaPiloto: 80,                // kg de piloto medio (somado)
    entreEixos: 1.480,              // m
    pneuTras: '190/50ZR17', pneuFrente: '120/70ZR17',
    // relacoes reais (cambio de 6): 2a a 6a medidas na ficha
    relacoes: [2.615, 1.937, 1.526, 1.285, 1.136, 1.043],
    primaria: 1.596, finalDrive: 43 / 18,   // 18/43 dentes, corrente 530
    vmaxEletronica: 299              // km/h — limitador de fabrica
  };

  // derivados: pneu pela medida real (aro 17" = 431,8 mm)
  var ARO = 0.4318;
  var R_TRAS = (ARO + 2 * (190 * 0.50 / 1000)) / 2;   // 0,3109 m
  var R_FRENTE = (ARO + 2 * (120 * 0.70 / 1000)) / 2; // 0,2999 m
  var FINAL_TOTAL = FICHA.primaria * FICHA.finalDrive; // 3,813
  var MASSA = FICHA.massaMoto + FICHA.massaPiloto;
  var CD_A = 0.30;                  // m² (moto + piloto deitado)
  var MU = 1.02;                    // aderencia pneu esportivo em asfalto seco
  var G = 9.81;

  // torque aproximado pela curva real: sobe ate 7.000 e cai ate o corte
  function torque(rpm) {
    if (rpm < 1200) rpm = 1200;
    if (rpm > FICHA.corte) rpm = FICHA.corte;
    var f;
    if (rpm <= FICHA.tqRpm) {
      // rampa de baixa: 60% em 2.000, 100% no pico
      var t = (rpm - 1200) / (FICHA.tqRpm - 1200);
      f = 0.58 + 0.42 * Math.pow(Math.max(0, Math.min(1, t)), 0.65);
    } else {
      var t2 = (rpm - FICHA.tqRpm) / (FICHA.corte - FICHA.tqRpm);
      f = 1 - 0.28 * Math.pow(Math.max(0, Math.min(1, t2)), 1.35);
    }
    return FICHA.tqNm * f;
  }

  // ---------------------------------------------------------------- ESTADO
  var S = {
    aberto: false, pronto: false,
    canvas: null, renderer: null, scene: null, camera: null,
    v: 0,            // m/s
    rpm: FICHA.lenta, marcha: 1,
    pedal: 0, freio: 0,
    dist: 0,         // m rodados
    lean: 0,         // rad (inclinacao)
    pitch: 0,        // rad (empinada)
    queda: 0,        // numero de quedas
    batiEm: 0,       // quando bateu (performance.now)
    vMax: 0,
    ultimoFrame: 0,
    som: { estado: 'off', pela: null, erro: null },
    fps: 0, _fn: 0, _ft: 0
  };

  var canvasGrid = null, hudEl = null, btnEl = null;
  var luzDir = null, sol = null, ceu = null;
  var estrada = null, faixas = [], postes = [], cerca = [], chaoTex = null;
  var veiculos = [];        // transito
  var rivais = [];          // pilotos fantasmas
  var moto = null;          // grupo devolvido pelo MOTO

  // ---------------------------------------------------------------- CENA
  var T = null;

  function criaCena() {
    T = window.THREE;
    S.scene = new T.Scene();
    // ROTA 66: deserto ao meio-dia. Ceu e neblina na mesma cor quente do horizonte,
    // senao o asfalto some no fim da reta (medido no print de 21/11 do modo nublado).
    S.scene.background = new T.Color(0xdcc096);
    S.scene.fog = new T.Fog(0xdcc096, 90, 560);

    S.camera = new T.PerspectiveCamera(72, 1, 0.05, 900);

    S.renderer = new T.WebGLRenderer({ canvas: S.canvas, antialias: true, alpha: false });
    S.renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    // Medido 21/11 no headless (placa emulada, render por software): 4 quadros/s
    // SEM sombra nenhuma. Ou seja o numero que justificou desligar sombra estava
    // contaminado pelo harness, nao pelo aparelho. Sombra volta, com mapa justo.
    S.renderer.shadowMap.enabled = true;
    S.renderer.shadowMap.type = T.PCFSoftShadowMap;
    // tone mapping: sem ele o ceu e o cromado estouram e a cena fica "lavada"
    if ('toneMapping' in S.renderer) {
      S.renderer.toneMapping = T.ACESFilmicToneMapping;
      S.renderer.toneMappingExposure = 0.88;
    }
    if ('outputEncoding' in S.renderer && T.sRGBEncoding !== undefined) S.renderer.outputEncoding = T.sRGBEncoding;
    // AQUECE O PASSE DE VELOCIDADE: compilar o shader e alocar a textura custou
    // 2.484 ms na primeira vez (medido no headless em 23/11). Fora do acelerador
    // do jogador, esse engasgo nao aparece.
    setTimeout(function () {
      if (window.VEL && window.VEL.aquece) { try { VEL.aquece(S.renderer, S.scene, S.camera); } catch (eAW) {} }
    }, 900);

    // Metal sem ambiente renderiza PRETO — foi o que aconteceu com o guard-rail
    // (metalness .8, roughness .45, sem env): virou uma faixa preta na pista no
    // print de 21/11. Um equirect procedural resolve sem baixar HDR nenhum.
    try {
      var cC = document.createElement('canvas'); cC.width = 256; cC.height = 128;
      var gC = cC.getContext('2d');
      var grC = gC.createLinearGradient(0, 0, 0, 128);
      grC.addColorStop(0, '#9db3ca'); grC.addColorStop(0.40, '#ccd6dc');
      grC.addColorStop(0.50, '#e8dcc0'); grC.addColorStop(1, '#8a7351');
      gC.fillStyle = grC; gC.fillRect(0, 0, 256, 128);
      gC.fillStyle = 'rgba(255,246,218,.95)';
      gC.beginPath(); gC.arc(74, 24, 13, 0, 7); gC.fill();
      var tC = new T.CanvasTexture(cC);
      tC.mapping = T.EquirectangularReflectionMapping;
      var pm = new T.PMREMGenerator(S.renderer);
      S.scene.environment = pm.fromEquirectangular(tC).texture;
      S.scene.environmentIntensity = 0.85;
      pm.dispose(); tC.dispose();
    } catch (eEnv) { console.warn('[moto] env map', eEnv); }

    // e ainda: HDR CC0 de verdade (Poly Haven, sol de 54x o branco). O gradiente
    // procedural acima e so fallback. Reflexo e luz saem do ceu real.
    if (window.HDRENV) {
      try {
        HDRENV.carrega('env/ceu.hdr', function (texH) {
          try {
            var pmH = new T.PMREMGenerator(S.renderer);
            var alvoH = pmH.fromEquirectangular(texH);
            S.scene.environment = alvoH.texture;
            if ('environmentIntensity' in S.scene) S.scene.environmentIntensity = 0.45;
            pmH.dispose();
            // ceu de verdade no fundo: a faixa laranja chapada com emenda no
            // horizonte era metade do "porco". Fog passa a casar com o horizonte.
            S.scene.background = texH;
            S.scene.fog.color.setHex(0xc9d2d4);
            S.scene.fog.near = 120; S.scene.fog.far = 700;
            (S.diag=S.diag||{}).hdr = 1;
          } catch (e2) { (S.diag=S.diag||{}).hdr = 0; console.warn('[moto] pmrem hdr', e2); }
        }, function (e1) { (S.diag=S.diag||{}).hdr = 0; console.warn('[moto] hdr', e1); });
      } catch (eH) { (S.diag=S.diag||{}).hdr = 0; }
    }

    // luz de deserto: sol alto quente, sombra dura, ceu lavado
    var hemi = new T.HemisphereLight(0xffe9c9, 0x8a6a44, 0.30);
    S.scene.add(hemi);
    luzDir = new T.DirectionalLight(0xfff0d4, 1.05);
    luzDir.position.set(-30, 40, 18);
    luzDir.castShadow = true;
    luzDir.shadow.mapSize.set(2048, 2048);
    luzDir.shadow.bias = -0.0009;
    luzDir.shadow.normalBias = 0.02;
    var d = 18;
    luzDir.shadow.camera.left = -d; luzDir.shadow.camera.right = d;
    luzDir.shadow.camera.top = d; luzDir.shadow.camera.bottom = -d;
    luzDir.shadow.camera.near = 1;
    luzDir.shadow.camera.far = 120;
    luzDir.shadow.camera.updateProjectionMatrix();
    S.scene.add(luzDir);
    // o mapa tem 36 m de lado: precisa andar junto com a moto, senao a sombra
    // so existe no comeco da pista
    S.alvoSol = new T.Object3D();
    S.scene.add(S.alvoSol);
    luzDir.target = S.alvoSol;

    // asfalto: textura de grão/rachadura gerada em canvas (custo zero, sem download)
    function texAsfalto() {
      var c = document.createElement('canvas'); c.width = c.height = 256;
      var g = c.getContext('2d');
      g.fillStyle = '#33373b'; g.fillRect(0, 0, 256, 256);
      for (var i = 0; i < 5200; i++) {
        var v = 40 + Math.random() * 46;
        g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',' + (0.25 + Math.random() * 0.5) + ')';
        g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
      // emenda central mais escura (a referencia tem a linha de junta do asfalto)
      g.fillStyle = 'rgba(20,22,24,.55)'; g.fillRect(126, 0, 3, 256);
      var t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(90, 3);
      t.anisotropy = 4;
      return t;
    }
    var asfalto = new T.PlaneGeometry(600, 16);
    var mAsf = new T.MeshStandardMaterial({ map: texAsfalto(), color: 0xffffff, roughness: 0.92, metalness: 0.03 });
    estrada = new T.Mesh(asfalto, mAsf);
    estrada.rotation.x = -Math.PI / 2;
    estrada.position.set(180, 0, 0);
    estrada.receiveShadow = true;
    S.scene.add(estrada);

    // deserto: areia com grão (era grama cinzenta — nao parecia Rota 66)
    function texAreia() {
      var c = document.createElement('canvas'); c.width = c.height = 128;
      var g = c.getContext('2d');
      g.fillStyle = '#b08e5c'; g.fillRect(0, 0, 128, 128);
      for (var i = 0; i < 2600; i++) {
        var v = Math.random();
        g.fillStyle = v > 0.5 ? 'rgba(196,168,120,.5)' : 'rgba(140,110,70,.45)';
        g.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
      var t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(60, 16);
      return t;
    }
    var chao = new T.Mesh(new T.PlaneGeometry(600, 320),   // mapa expandido nas laterais (dono, 23/11)
      new T.MeshStandardMaterial({ map: texAreia(), color: 0xffffff, roughness: 1 }));
    chao.rotation.x = -Math.PI / 2;
    chao.position.set(180, -0.03, 0);
    S.scene.add(chao);
    chaoTex = chao.material.map;

    // faixas centrais (3 pistas: z = -3,6 / 0 / +3,6)
    var matFaixa = new T.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.7 });
    for (var z of [-1.8, 1.8]) {
      for (var i = 0; i < 60; i++) {
        var f = new T.Mesh(new T.PlaneGeometry(3, 0.14), matFaixa);
        f.rotation.x = -Math.PI / 2;
        f.position.set(-80 + i * 10, 0.012, z);
        S.scene.add(f);
        faixas.push(f);
      }
    }
    // bordas solidas
    for (var zb of [-8.1, 8.1]) {
      var b = new T.Mesh(new T.PlaneGeometry(600, 0.2), matFaixa);
      b.rotation.x = -Math.PI / 2;
      b.position.set(180, 0.012, zb);
      S.scene.add(b);
    }

    // postes de luz a cada 40 m (reciclados)
    var matPoste = new T.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.6, metalness: 0.5 });
    var matLamp = new T.MeshStandardMaterial({ color: 0xffe9c0, emissive: 0xffcf8a, emissiveIntensity: 0.15 });
    for (var j = 0; j < 14; j++) {
      var g = new T.Group();
      var haste = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, 8, 6), matPoste);
      haste.position.y = 4; g.add(haste);
      var braco = new T.Mesh(new T.BoxGeometry(1.6, 0.12, 0.12), matPoste);
      braco.position.set(-0.8, 7.9, 0); g.add(braco);
      var lamp = new T.Mesh(new T.BoxGeometry(0.7, 0.12, 0.34), matLamp);
      lamp.position.set(-1.5, 7.8, 0); g.add(lamp);
      g.position.set(-60 + j * 40, 0, 9.4);
      S.scene.add(g);
      postes.push(g);
    }

    // SEM GUARD-RAIL: CANTEIRO DE VERDADE (dono, 23/11 — "tira o guardrail lateral e
    // faz como se fosse a parte fora da pista igual no mundo real no canteiro da rota 66,
    // expande as laterais do mapa"). O rail de aço saiu. No lugar dele: acostamento de
    // cascalho, terra batida, poste de madeira de verdade, arbusto seco e pedra — e o
    // mapa passou de 200 m para 320 m de largura. Nada de parede invisível colada no
    // asfalto: o limite agora fica a 26 m, no meio do deserto (ver DER.meiaPista).
    var matCascalho = new T.MeshStandardMaterial({ color: 0x9c8a6d, roughness: 1 });
    for (var zc of [-9.6, 9.6]) {
      var acost = new T.Mesh(new T.PlaneGeometry(600, 3.2), matCascalho);
      acost.rotation.x = -Math.PI / 2;
      acost.position.set(180, -0.005, zc);
      S.scene.add(acost);
    }
    // postes de madeira da beira da estrada (os de verdade da 66, sem lampada)
    var matMadeira = new T.MeshStandardMaterial({ color: 0x50392a, roughness: 0.95 });
    S.rola = [];      // pecas soltas que rolam com o mundo (ver rolaSolto)
    for (var zp of [-13.5, 13.5]) {
      for (var k = 0; k < 13; k++) {
        var ph = new T.Mesh(new T.CylinderGeometry(0.11, 0.14, 7.2, 6), matMadeira);
        ph.position.set(-40 + k * 45, 3.6, zp);
        S.scene.add(ph);
        var travessa = new T.Mesh(new T.BoxGeometry(0.12, 0.12, 1.5), matMadeira);
        travessa.position.set(-40 + k * 45, 6.7, zp);
        S.scene.add(travessa);
        // 13 postes x 45 m de espacamento = 585 m de volta
        S.rola.push({ o: ph, span: 585 }, { o: travessa, span: 585 });
      }
    }
    // --- BALIZAS DE BORDA: O QUE DÁ SENSACAO DE VELOCIDADE (dono, 23/11) ----------
    // O canteiro tem poste de madeira a cada 45 m: a 200 km/h isso pisca uma vez a cada
    // 0,8 s, lento demais pro olho medir velocidade. Baliza branca a cada 8 m passa a
    // 0,14 s e vira estrobo na periferia. Duas InstancedMesh (corpo + faixa vermelha)
    // = 2 draw calls para 156 balizas, zero KB de download.
    try {
      var passoBal = 8, xIni = -100, xFim = 520;
      var nb = Math.floor((xFim - xIni) / passoBal);
      var geoBal = new T.CylinderGeometry(0.055, 0.075, 0.95, 5);
      var geoFai = new T.BoxGeometry(0.11, 0.15, 0.11);
      var matBal = new T.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.75 });
      var matFai = new T.MeshStandardMaterial({ color: 0xb03024, roughness: 0.55 });
      var iBal = new T.InstancedMesh(geoBal, matBal, nb * 2);
      var iFai = new T.InstancedMesh(geoFai, matFai, nb * 2);
      var mtx = new T.Matrix4(), q0 = new T.Quaternion(), esc1 = new T.Vector3(1, 1, 1);
      var idxBal = 0;
      for (var bi = 0; bi < nb; bi++) {
        for (var sl = -1; sl <= 1; sl += 2) {
          var bx = xIni + bi * passoBal, bz = sl * 10.4;
          mtx.compose(new T.Vector3(bx, 0.475, bz), q0, esc1); iBal.setMatrixAt(idxBal, mtx);
          mtx.compose(new T.Vector3(bx, 0.86, bz), q0, esc1); iFai.setMatrixAt(idxBal, mtx);
          idxBal++;
        }
      }
      iBal.instanceMatrix.needsUpdate = true;
      iFai.instanceMatrix.needsUpdate = true;
      iBal.frustumCulled = false;
      iFai.frustumCulled = false;
      // BEIRA DA PISTA ANDA (corrigido 23/11): baliza cravada no chao enquanto a moto
      // faz 155 km/h era o defeito mais visivel do video de 11h18. Como as balizas sao
      // uniformes a cada 8 m, rolar o GRUPO por -(desloc % 8) custa 1 atribuicao por
      // quadro (zero setMatrixAt) e o padrao continua perfeito.
      var gBal = new T.Group();
      gBal.add(iBal); gBal.add(iFai);
      S.scene.add(gBal);
      S.balizas = { n: idxBal, passo: passoBal, g: gBal, ult: -1 };
    } catch (eBal) { window.__ERRO_BAL = String(eBal && eBal.message); }
    // arbusto seco e pedra espalhados no canteiro (instanciado por mesh reaproveitada)
    var matArb = new T.MeshStandardMaterial({ color: 0x6f6a44, roughness: 1 });
    var matPedra = new T.MeshStandardMaterial({ color: 0x8a8172, roughness: 1 });
    for (var n = 0; n < 90; n++) {
      var lado = (n % 2 === 0) ? 1 : -1;
      var zz = lado * (12 + Math.random() * 48);
      var xx = -80 + Math.random() * 560;
      if (n % 3 === 0) {
        var pedra = new T.Mesh(new T.DodecahedronGeometry(0.35 + Math.random() * 0.7, 0), matPedra);
        pedra.position.set(xx, 0.25, zz);
        pedra.rotation.set(Math.random(), Math.random(), Math.random());
        S.scene.add(pedra);
        S.rola.push({ o: pedra, span: 620 });
      } else {
        var arb = new T.Mesh(new T.IcosahedronGeometry(0.5 + Math.random() * 0.6, 0), matArb);
        arb.position.set(xx, 0.4, zz);
        arb.scale.set(1, 1.5 + Math.random(), 1);
        S.scene.add(arb);
        S.rola.push({ o: arb, span: 620 });
      }
    }
    // marcos de quilometragem brancos na beira do asfalto
    var matMarco = new T.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.8 });
    for (var mm = 0; mm < 12; mm++) {
      for (var zm of [-8.6, 8.6]) {
        var marco = new T.Mesh(new T.BoxGeometry(0.14, 0.7, 0.14), matMarco);
        marco.position.set(-60 + mm * 45, 0.35, zm);
        S.scene.add(marco);
        S.rola.push({ o: marco, span: 540 });
      }
    }

    // morros ao longe (silhueta)
    var matMorro = new T.MeshStandardMaterial({ color: 0x8d7150, roughness: 1 });
    for (var k = 0; k < 16; k++) {
      var mh = new T.Mesh(new T.ConeGeometry(26 + (k % 4) * 9, 15 + (k % 3) * 7, 5), matMorro);
      mh.position.set(-100 + k * 46, 0, -70 - (k % 3) * 22);
      S.scene.add(mh);
    }
    // mesas / buttes do deserto: silhueta distante, estática (nao recicla, e' horizonte)
    var matMesa = new T.MeshStandardMaterial({ color: 0x9c7d55, roughness: 1 });
    for (var q = 0; q < 10; q++) {
      var alt = 26 + (q % 4) * 17, rr = 30 + (q % 3) * 22;
      var t2 = new T.Mesh(new T.CylinderGeometry(rr * 0.72, rr, alt, 6, 1), matMesa);
      t2.position.set(-160 + q * 78, alt / 2 - 2, -150 - (q % 3) * 40);
      S.scene.add(t2);
    }

    // ---------------------------------------------------------- BEIRA DA PISTA
    // Rua infinita com poucos draw calls: mourão, tufo, pneu, cacto e poste vão
    // em InstancedMesh (1 draw para dezenas de peças). O que passou da câmera
    // volta para a frente, então a estrada nunca acaba.
    // Medido: versão com Mesh solto deu 4 fps no swiftshader (376 objetos);
    // instanciado devolve o quadro.
    var matMadeira = new T.MeshStandardMaterial({ color: 0x6b4f33, roughness: 0.95 });
    var matArame = new T.MeshStandardMaterial({ color: 0xb9b2a1, roughness: 0.7, metalness: 0.15 });
    var matCacto = new T.MeshStandardMaterial({ color: 0x4f6b46, roughness: 0.9 });
    var matMato = new T.MeshStandardMaterial({ color: 0x8f7c4e, roughness: 1 });
    var matPneu = new T.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.95 });

    var manequim = new T.Object3D();
    S.inst = {};        // lista: cada item {m, n, passo, dados:[{x,z,ry,s}]}

    function instancia(geo, mat, n) {
      var m = new T.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      m.frustumCulled = false;
      S.scene.add(m);
      return m;
    }
    function poeInst(item, i) {
      var d = item.dados[i];
      manequim.position.set(d.x, d.y || 0, d.z);
      manequim.rotation.set(0, d.ry || 0, 0);
      var s = d.s || 1; manequim.scale.set(s, s, s);
      manequim.updateMatrix();
      item.m.setMatrixAt(i, manequim.matrix);
      item.m.instanceMatrix.needsUpdate = true;
    }
    function criaInst(geo, mat, n, passo, gerar, slots) {
      var item = { m: instancia(geo, mat, n), n: n, passo: passo, dados: [], span: passo * (slots || n) };
      for (var i = 0; i < n; i++) item.dados.push(gerar(i, n));
      for (var j = 0; j < n; j++) poeInst(item, j);
      S.inst['l' + Object.keys(S.inst).length] = item;
      return item;
    }
    S.poeInst = poeInst;

    // mourões de cerca: a cada 6 m, 40 por lado (80 peças, 1 draw) + 2 fios
    var mouroes = criaInst(new T.CylinderGeometry(0.07, 0.09, 1.35, 5), matMadeira, 80, 6, function (i, n) {
      var lado = i < n / 2 ? -1 : 1, k = i % (n / 2);
      return { x: -70 + k * 6, y: 0.67, z: lado * 24, ry: 0 };   // cerca de fazenda longe: o canteiro fica aberto
    }, 40);
    // 3 fios finos em vez de 1 barra grossa: 1 fio de 3 cm em 360 m virava uma
    // faixa preta continua na tela (medido no print de 21/11)
    [-24, 24].forEach(function (zc) {   // fios foram para 24 m junto com os mourões
      for (var wi = 0; wi < 3; wi++) {
        var fio = new T.Mesh(new T.BoxGeometry(360, 0.014, 0.014), matArame);
        fio.position.set(110, 0.62 + wi * 0.26, zc);
        S.scene.add(fio);
        S.rola.push({ o: fio, span: 360 });   // rola exatamente o proprio comprimento
      }
    });

    // postes telefônicos de madeira: tronco + cruzeta instanciados (a cada 55 m)
    var madTronco = criaInst(new T.CylinderGeometry(0.14, 0.19, 8.6, 6), matMadeira, 8, 55, function (i) {
      return { x: -70 + i * 55, y: 4.3, z: -13.4, ry: 0 };
    });
    var madCruz = criaInst(new T.BoxGeometry(0.12, 0.12, 2.0), matMadeira, 8, 55, function (i) {
      return { x: -70 + i * 55, y: 7.9, z: -13.4, ry: 0 };
    });

    // cactos saguaro: tronco + 2 braços instanciados
    var cactoT = criaInst(new T.CylinderGeometry(0.26, 0.32, 3.4, 7), matCacto, 8, 48, function (i) {
      return { x: -70 + i * 48, y: 1.7, z: (i % 2 ? -1 : 1) * (17 + (i % 3) * 6), ry: i * 0.4 };
    });
    var cactoB = criaInst(new T.CylinderGeometry(0.15, 0.18, 1.15, 6), matCacto, 16, 48, function (i) {
      var k = Math.floor(i / 2), br = i % 2;
      return { x: -70 + k * 48, y: 1.75 + br * 0.55, z: (k % 2 ? -1 : 1) * (17 + (k % 3) * 6) + (br ? 0.42 : -0.42), ry: k * 0.4 };
    }, 8);

    // tufos de mato seco no acostamento (40 peças, 1 draw)
    var tufos = criaInst(new T.ConeGeometry(0.35, 0.55, 5), matMato, 40, 7, function (i) {
      return { x: -70 + i * 7, y: 0.26, z: (i % 2 ? 1 : -1) * (9.4 + (i % 4) * 0.9), ry: i };
    });

    // pilhas de pneus velhos na beira (12 pneus, 1 draw)
    var pneus = criaInst(new T.TorusGeometry(0.42, 0.17, 6, 10), matPneu, 12, 84, function (i) {
      var k = Math.floor(i / 3), q = i % 3;
      return { x: -70 + k * 84, y: 0.17 + q * 0.34, z: -10.2, ry: Math.PI / 2, s: 1 };
    });

    // placa ROUTE 66: canvas com o escudo, a cada 220 m
    function texPlaca() {
      var c = document.createElement('canvas'); c.width = 256; c.height = 192;
      var g = c.getContext('2d');
      g.fillStyle = '#e8e2d0'; g.fillRect(0, 0, 256, 192);
      g.strokeStyle = '#1e2a20'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 182);
      g.fillStyle = '#1e2a20'; g.font = 'bold 58px Georgia, serif'; g.textAlign = 'center';
      g.fillText('ROUTE', 128, 82);
      g.font = 'bold 74px Georgia, serif'; g.fillText('66', 128, 158);
      return new T.CanvasTexture(c);
    }
    var matPlaca = new T.MeshStandardMaterial({ map: texPlaca(), roughness: 0.8, side: T.DoubleSide });
    for (var pl = 0; pl < 5; pl++) {
      var gp3 = new T.Group();
      var face = new T.Mesh(new T.PlaneGeometry(1.66, 1.24), matPlaca);
      face.rotation.y = Math.PI / 2; face.position.set(0.06, 2.1, 0); gp3.add(face);
      var haste2 = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.5, 5), matMadeira);
      haste2.position.y = 0.75; gp3.add(haste2);
      gp3.position.set(-70 + pl * 220, 0, 12.6);
      S.scene.add(gp3);
      (S.placas = S.placas || []).push(gp3);
    }

    // moto do jogador
    moto = window.MOTO;
    if (moto && moto.init) moto.init(S.scene);
    // transito e queda/lean ficam no moto.js (mesma peca, mesma fisica)
  }

  // ---------------------------------------------------------------- FISICA
  // Forca na roda = torque * relacao total / raio. Limitada por aderencia e
  // pela empinada. Tudo com a ficha de fabrica acima.
  function ratioTotal(marcha) { return FICHA.relacoes[marcha - 1] * FINAL_TOTAL; }

  function rpmDaVelocidade(v, marcha) {
    var wRoda = v / R_TRAS;                    // rad/s
    return Math.max(FICHA.lenta, (wRoda * ratioTotal(marcha)) * 60 / (2 * Math.PI));
  }

  // ================= TREM DE FORCA REAL (cambio manual) =================
  // moto-fisica.js: embreagem de capacidade limitada + 6 marchas na mao.
  // REGRA DO DONO (21/11): nada de embreagem automatica. Aqui SEMPRE mandamos
  // embManual, entao o ramo 'auto' do modulo nunca roda.
  var MF = (window.MOTO_FIS && window.MOTO_FIS.cria) ? window.MOTO_FIS : null;
  var MFst = MF ? MF.cria() : null;
  var embPuxada = false;      // legado: ninguem mais segura a embreagem (borboleta)
  // CAMBIO BORBOLETA (dono, 23/11): "pra ficar mais simples agora na fase sem som:
  // deixa só como se fosse um cambio automatico tipo borboleta com a 'embreagem' no shift".
  // Como funciona: a caixa troca SOZINHA no corte (sobe) e ao cair de giro (desce); as
  // borboletas do jogador (SHIFT/E sobe, Q desce) mandam na hora e travam o automatico
  // por 2,5 s. A embreagem nao e' mais tecla: entra e sai dentro da troca (trocaT do
  // modulo) e desliza sozinha na largada (embAuto) — se fosse 100% engatada parada, morre.
  var CAMBIO_BORBOLETA = true;
  var borboletaT = -1e9;      // ultimo toque manual na borboleta (ms)
  var cambioAuto = 0;         // 1 = o automatico trocou neste quadro (diagnostico)
  var trocaArmada = true;     // trava de rearme: nao troca 2x com o giro ainda no corte
  var trocaArmadaT = -1e9;    // quando travou (0,7 s de espera entre trocas automaticas)
  // RELOGIO INJETAVEL (teste, 23/11): os portoes do cambio sao de TEMPO (0,15 s entre
  // descidas, 0,7 s de rearme, 2,5 s de trava da borboleta). Numa simulacao sincrona o
  // performance.now() nao anda, os portoes nunca liberam e o teste mediria um cambio morto
  // que nao existe no jogo. No jogo isto e' sempre performance.now().
  var agoraMs = function () { return performance.now(); };
  // CORPO DO PILOTO (23/11): o peso para tras e' do JOGADOR. Sem esta tecla a empinada
  // so' sairia de graca, porque a fisica precisa de 4162 N no pneu (1,23 g) para levantar.
  var corpoTras = false, corpoFrente = false;
  var trocaQ = 0;             // -1/+1 pedido de marcha, consumido no 1o sub-passo
  var alvoFaixa = null;       // faixa desejada vinda do mouse (metros), null = reto
  // PLANOS DE CAMERA (dono, 23/11: "coloca mais modos de cameras nos numeros").
  // O 0 e' o POV do piloto (quem calcula e' o moto.js: olho, tanque, capacete).
  // Do 1 ao 7 sao externos e o calculo fica aqui, no mesmo lugar do resto da camera.
  // Cada um responde uma pergunta diferente: 1 onde eu estou, 2 como sai a largada,
  // 3 a empinada de cima, 4 a moto VINDO de frente (a do rival / da chegada),
  // 5 rente ao asfalto (velocidade), 6 por cima do ombro (ve o piloto e o guidao)
  // e 7 girando devagar em volta da moto.
  var camModo = 1;
  var CAM_NOMES = ['PILOTO', 'PERSEGUICAO', 'LATERAL', 'DRONE',
                   'FRENTE', 'CHAO', 'OMBRO', 'ORBITA'];
  var CAM_FOV  = [0, 0, 0, 0, -2, 6, -8, 0];              // ajuste de campo por plano (graus)
  var CAM_ROLL = [1, 0.22, 0.22, 0.22, 0.10, 0.22, 0.30, 0.25]; // quanto o horizonte deita
  var camPos = null, camTgt = null;

  // EMBREAGEM AUTOMATICA (borboleta). A tecla nao abre mais nada: quem abre e fecha e'
  // este modelo. Parada ela desliza (senao a moto morre na largada) e acima de 9 km/h
  // fica 100% engatada — que e' o que faz a empinada existir de verdade em 1a.
  var EMB_PEGA = 4.5;   // m/s = 16 km/h
  function embAuto() {
    if (embPuxada) return 0;                            // reserva: se alguem ainda segurar
    // Abaixo de 16 km/h quem fecha a embreagem e' o PROPRIO MODULO: mandando null ele usa
    // o ramo 'auto', que limita o torque a 97% do limiar da empinada. Se a borboleta
    // mandasse emb=1 na largada, o motor a 11.000 rpm batia seco na embreagem e a moto
    // empinava sozinha (medido: 69 graus em 0,2 s, sem o jogador tocar em nada).
    // Com o ramo 'auto': 0,0 grau de angulo em toda a largada (medido em /tmp/dbg_largada.js).
    if (S.v < EMB_PEGA) return null;
    return 1;
  }

  // Ordem de troca do automatico. Roda UMA vez por quadro, antes dos sub-passos.
  // So troca quando o jogador nao esta' mandando nada nem tocou borboleta nos ultimos 2,5 s.
  function cambioBorboleta() {
    cambioAuto = 0;
    if (!CAMBIO_BORBOLETA || trocaQ) return;
    if (agoraMs() - borboletaT < 2500) return;
    // SO TROCA COM A EMBREAGEM JUNTA (medido em /tmp/cambio_final.js). Sem isto, depois
    // do shift a embreagem leva 1,1 s para fechar, o motor volta ao corte patinando e o
    // automatico pula 1->2->3->6 em 2 s (a moto ficava em 6a a 130 km/h, presa).
    // GIRO DE TROCA + TRAVA DE REARME (medido em /tmp/cambio_trava.js e no navegador).
    // O rpm da RODA sozinho nao serve: ele ignora o escorregamento do pneu (2-3% aqui),
    // entao na 3a a moto batia 10.945 rpm de motor com rpmDeRoda 10.680 — abaixo do
    // limiar — e nunca subia para a 4a (travava em 215 km/h). Ja o rpm de MOTOR sozinho
    // trocava 1->2->3->4->6 em 1 s, porque durante o shift (embreagem aberta) o motor
    // volta ao corte. Agora: gatilho no rpm do MOTOR + trava que so' rearma depois que
    // o giro CAIU (o motor desacoplou de verdade).
    // Trava de rearme por TEMPO (medido em /tmp/cambio_final.js): depois do shift o giro
    // NAO cai o suficiente para rearmar por rpm — com a embreagem travada no corte o motor
    // fica em 10.945 e a 2a travava em 171 km/h para sempre. Com 0,7 s de espera o shift
    // seguinte acontece quando a marcha realmente acaba, e nao da' tempo de pular 1->6.
    // DESCIDA (achado 23/11, com o autopiloto): parando de 5a, a moto ficava PARADA em 5a
    // e largava em 5a a 73 km/h de novo — a regra exigia S.v > 3 m/s (parado nunca descia)
    // e o rearme de 0,7 s gastava 3 s de 5a ate 1a.
    // E tem que vir ANTES do teste de embreagem: parado a embreagem esta' ABERTA (emb 0),
    // entao o portao "S.emb >= 0.95" matava toda descida com a moto parada — era o que
    // deixava a moto presa na 5a. Descer com a embreagem aberta e' exatamente o que a
    // caixa faz na vida real.
    var agoraC = agoraMs();
    // DESCIDA POR VELOCIDADE (dono, 23/11: "marchas não estão voltando sozinhas").
    // Era S.rpm < 3800. Medido no cambioSim: freando de 6a, a moto parava em 0,4 km/h com
    // a roda traseira girando a 88 km/h (w=78,6 rad/s, slip 2) e o motor preso em 4.368 rpm
    // — o rpm do MOTOR nunca caia abaixo de 3.800, entao a caixa ficava parada na 3a.
    // Agora o gatilho e' a velocidade que ESSA marcha teria com a embreagem travada
    // (rpmDaVelocidade): a roda pode patinar a' vontade que o numero continua honesto, e
    // a 1a volta sempre que a moto para (90 ms entre descidas parado, 150 ms andando).
    var rpmRoda = rpmDaVelocidade(S.v, S.marcha);
    if (S.marcha > 1 && (rpmRoda < 2600 || S.v < 1.2) && agoraC - trocaArmadaT > (S.v < 1.2 ? 90 : 150)) {
      trocaQ = -1; cambioAuto = -1; trocaArmadaT = agoraC; return;
    }
    if (S.emb !== undefined && S.emb < 0.95) return;
    if (agoraC - trocaArmadaT > 700) trocaArmada = true;
    if (!trocaArmada) return;
    if (S.marcha < 6 && S.rpm >= FICHA.corte - 250) {
      trocaQ = 1; cambioAuto = 1; trocaArmada = false; trocaArmadaT = agoraMs(); return;
    }
  }

  function passoFisica(dt) {
    if (MF && MFst) return passoFisicaReal(dt);
    var rpm = Math.max(FICHA.lenta, Math.min(FICHA.corte, S.rpm));
    var tq = torque(rpm) * S.pedal;
    var F = (tq * ratioTotal(S.marcha) / R_TRAS) * 0.92;      // 92% de rendimento

    // empinada: a frente sobe quando F*h passa de P*b (h=0,62 / b=0,74 medidos no desenho)
    var F_empina = (MASSA * G * 0.74) / 0.62;                 // ~4.030 N
    var alvo = (F - F_empina * 0.55) / (F_empina * 0.75);
    alvo = Math.max(0, Math.min(1, alvo)) * Math.max(0, 1 - S.v / 26);
    S.pitch += (alvo * 0.30 - S.pitch) * Math.min(1, dt * 6);

    var N = MASSA * G * (1 - 0.55 * (S.pitch / 0.30));        // normal cai empinando
    var Ftrac = MU * N * 1.18;                                // pneu 190 + transferencia
    var usando = Math.min(F, Ftrac);
    var patinando = F > Ftrac + 1;

    var arrasto = 0.5 * 1.2 * CD_A * S.v * S.v;
    var rolagem = 0.018 * MASSA * G;
    var freio = S.freio * MU * MASSA * G * 1.05;

    S.v = Math.max(0, S.v + ((usando - arrasto - rolagem - freio) / MASSA) * dt);

    // rpm pela roda; patinando sobe mais (pneu girando mais que a moto)
    var rpmAlvo = rpmDaVelocidade(S.v, S.marcha) + (patinando ? 900 * S.pedal : 0);
    if (S.pedal > 0.02) S.rpm += (rpmAlvo - S.rpm) * Math.min(1, dt * 7);
    else S.rpm += (FICHA.lenta - S.rpm) * Math.min(1, dt * 3.2);

    // cambio automatico no corte (quem esta na moto nao troca marcha na mao)
    if (S.rpm >= FICHA.corte - 130 && S.marcha < 6) {
      S.marcha++; S.rpm = rpmDaVelocidade(S.v, S.marcha) * 1.02;
    } else if (S.marcha > 1 && S.rpm < 4200 && S.v > 4) {
      S.marcha--; S.rpm = rpmDaVelocidade(S.v, S.marcha);
    }

    // limitador eletronico de fabrica
    if (S.v * 3.6 > FICHA.vmaxEletronica) S.v = FICHA.vmaxEletronica / 3.6;

    S.dist += S.v * dt;
    if (S.v * 3.6 > S.vMax) S.vMax = S.v * 3.6;
    return patinando;
  }

  // Fisica da moto em modulo testado (Node: 7 casos). A malha NAO manda nada:
  // so leitura. 'dado manda, malha obedece' vale aqui tambem.
  function passoFisicaReal(dt) {
    var st = MFst;
    try {
      MF.passo(st, dt, {
        gas: S.pedal,
        freio: S.freio,                     // pedal S: agora entra na fisica real
        trocar: trocaQ,
        alvoLane: alvoFaixa,
        steer: steer,                       // guidon continuo (-1..1)
        embManual: embAuto(),                // 1 = solta/engatada, 0 = no fundo
        // -0,5 = corpo para frente (levanta o limiar), 1 = peso todo atras (abaixa)
        puxar: corpoTras ? 1 : (corpoFrente ? -0.5 : 0),
        // APOIO DE APRENDIZADO (dono, 23/11): "na verdade melhor deixar por enquanto essa
        // trava no angulo atual da moto que voce implementou, parece aquele apoio que
        // colocam atras da moto quando a pessoa ta aprendendo a empinar".
        // MEDIDO em /tmp/apoio_on.js contra este mesmo moto-fisica.js:
        //   assist OFF -> largada+corpo vai a 68,8 graus e TOMBA em 1,42 s (sem apoio nenhum)
        //   assist ON  -> sobe ate 24,9 graus e a barreira SEGURA, volta pro chao sem tombar
        // Entao o apoio fica LIGADO por padrao (`!== false`): e' a roda de apoio que o dono
        // pediu. Desligar e' MOTO4.apoio(false) no console — a fisica pura volta a derrubar.
        assist: S.wheelieCtl !== false,
        nitro: !!(window.BRIGA && window.BRIGA.nitroAtivo())   // NITRO do item (dono, 23/11)
      });
      window.__ERROFIS = null;
    } catch (e) {
      // NUNCA engolir: se a física lançar, o HUD congela e o dono vê "rpm travado".
      window.__ERROFIS = (e && e.message ? e.message : String(e)) + ' @' +
                         ((e && e.stack) ? (e.stack.split('\n')[1] || '').trim() : '');
    }
    trocaQ = 0;
    S.v = st.v; S.rpm = MF.rpm(st); S.marcha = st.marcha; S.dist = st.dist;
    S.emb = (st.emb !== undefined) ? st.emb
           : (st.travada ? 1 : clamp(1 - Math.abs(st.slipClutch || 0) / 2.5, 0, 1));
    S.slipFis = st.slipClutch || 0; S.modoEmb = st.modoEmb;
    S.avisoFis = st.aviso || ''; S.quedouFis = st.quedou || 0;
    // suspensao: o desenho (moto.js) le daqui. dado manda, malha obedece.
    // EMPINADA (dono, 23/11): theta sai da fisica e vai para o desenho. Antes ficava
    // calculada e esquecida aqui dentro — era por isso que a moto nunca empinava na tela.
    S.susp = { sF: st.sF, sT: st.sT, pitch: st.pitchSusp, topou: st.topou, freio: st.freio,
               theta: st.theta, thetaP: st.thetaP, empinando: st.empinando || 0,
               thetaGraus: +(st.theta * 180 / Math.PI).toFixed(1) };
    S.theta = st.theta || 0; S.thetaP = st.thetaP || 0;   // o inclinometro le daqui
    try { window.__SUSP = S.susp; } catch (e) {}
    // marcha lenta protegida: sem isso a moto "morre" e o jogador fica preso
    if (MF.rpm(st) < FICHA.lenta * 0.55) {
      st.we = FICHA.lenta * 2 * Math.PI / 60;
      if (st.v < 1.5) S.morreu = performance.now();
    }
    if (S.v * 3.6 > FICHA.vmaxEletronica) { S.v = FICHA.vmaxEletronica / 3.6; st.v = S.v; }
    if (S.v * 3.6 > S.vMax) S.vMax = S.v * 3.6;
    return Math.abs(st.slipClutch || 0) > 0.35;
  }

  // QUEDA E RESPAWN NO CENTRO (pedido do dono, 23/11): "se ele erra a moto cai e ai o
  // piloto da respawn no centro da pista (por enquanto que ainda nao tem animacao da moto
  // e piloto caindo, nem piloto andando/correndo indo buscar a moto, levantando a moto,
  // igual no road rash)". Sem a animacao ainda: escurece 0,8 s, avisa e devolve o piloto
  // no CENTRO da pista, moto reta, parada, 1a marcha — a distancia percorrida continua,
  // senao o cenario salta.
  function respawn() {
    S.queda = 0;
    var st = MFst; if (!st) return;
    var dist = st.dist || 0, tempo = st.tempo || 0;
    var novo = MF.cria();
    for (var k in novo) { try { st[k] = novo[k]; } catch (e) {} }
    st.dist = dist; st.tempo = tempo;
    EMP.m = 0; EMP.x2 = false; EMP.on = false; EMP.dist = S.dist;
    S.v = 0; S.marcha = 1; S.theta = 0; S.thetaP = 0; S.rpm = FICHA.lenta;
    S.acc = 0; camPos = null; camTgt = null;
    try { if (window.HUD && HUD.mensagem) HUD.mensagem('DE VOLTA NA PISTA', 'ok', 1200); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('moto:respawn')); } catch (e) {}
  }

  // ---------------------------------------------------------------- ENTRADA
  var gas = false, freando = false;
  var esq = false, dir = false, steer = 0;
  var guiCmd = null;   // guidon por API (teste/mobile): -1..1
  window.__GU = function () { return { steer: steer, dir: dir, esq: esq, aberto: S.aberto, gui: guiCmd }; };   // guidon: liberdade lateral
  // ---------------------------------------------------------- UI GAMER
  // 1) barra de EMBREAGEM + marcha (o jogador precisa VER o ponto de engate)
  // 2) botao de CAMERA com menu vertical (padrao do GPT: 44x44, borda direita)
  // 3) TUTORIAL que abre junto com o modo moto — e' tambem o gesto que libera
  //    o AudioContext (autoplay policy): sem gesto o motor fica mudo.
  // ------------------------------------------------- INCLINOMETRO / ANGULOMETRO
  // PEDIDO DO DONO (23/11): "colocar um Angulometro um Inclinometro bem facil de
  // entender pro jogador tentar equilibrar no ponto de manter a moto empinada... ele
  // fica tentando deixar aquilo no centro que e' exatamente onde fica o ponto perfeito".
  // Onde fica o CENTRO da escala (contas no comentario do PONTO_EMPINADA).
  var ANG_MAX = 96;                       // escala em graus (a trava para em 80; tomba em 92,8)
  function equilGraus() {
    var e = (MF && MF.EMPINA && MF.EMPINA.equilibrio) ? MF.EMPINA.equilibrio * 180 / Math.PI : 51;
    return Math.round(e);
  }
  // CENTRO DA ESCALA = O EQUILIBRIO (~51 graus), NAO o apoio (dono, 23/11: "o apoio em 80
  // nao tem que ser o lugar verde... o apoio nao e' o que o piloto tem que atingir, e sim o
  // equilibrio fora do apoio, que e' justamente alcancado com a expertise no acelerador").
  // atan(XR/h) = 51 graus e' o ponto onde o CG passa por cima do contato traseiro: ali a moto
  // se sustenta com ajuste fino de gas. Acima disso nao existe estabilidade propria.
  // Os 80 graus continuam existindo, mas como TRAVA MECANICA marcada a parte na escala.
  function pontoGraus() { return equilGraus(); }
  var TRAVA_GRAUS = 80;                   // apoio/trava — referencia, NAO e' alvo

  function montaInclinometro() {
    if (S.inc) return;
    var cx = document.createElement('div');
    // POSICAO (23/11, medido no print 860x449 do dono): com `top:50%` + translateY(-50%) o
    // painel de 380 px sobrava para cima e o quadro ONLINE (outro modulo, fixo no canto
    // superior esquerdo) ficava POR CIMA dele — o rotulo "PERFEITO" saia cortado como
    // "EFEITO". Agora o painel ancora embaixo (acima da barra do HUD) e a escala encolhe
    // para 150 px: no viewport curto o topo do painel fica abaixo do ONLINE.
    // 2a medida (print 1280x577): ancorado embaixo ele caia POR CIMA do HUD (numero
    // grande de velocidade, MARCHA/RPM e as barras). O unico canto livre do jogo e' a
    // LATERAL DIREITA no meio da tela: CAM fica em cima, o velocimetro embaixo a direita.
    cx.style.cssText = 'position:fixed;right:14px;top:50%;transform:translateY(-50%);z-index:133;' +
      'width:96px;padding:7px 6px 6px;border-radius:12px;background:rgba(10,12,16,.82);' +
      'border:1px solid rgba(233,166,62,.35);pointer-events:none;opacity:0;transition:opacity .18s;' +
      'font:700 9.5px Mono,monospace;letter-spacing:.14em;color:#c9cdd4;text-align:center';
    var titulo = document.createElement('div');
    titulo.textContent = 'INCLINOMETRO';
    titulo.style.cssText = 'font-size:9px;letter-spacing:.18em;color:#e9a63e;margin-bottom:4px';
    var cv = document.createElement('canvas');
    cv.width = 168; cv.height = 300;                  // DPR 2 — mesma proporcao de antes
    cv.style.cssText = 'width:84px;height:150px;display:block';
    var num = document.createElement('div');
    num.style.cssText = 'margin-top:4px;font:700 17px Mono,monospace;color:#e6e8ec;letter-spacing:0' ;
    num.textContent = '0°';
    var stt = document.createElement('div');
    stt.style.cssText = 'margin-top:1px;font:700 8.5px Mono,monospace;letter-spacing:.1em;color:#8b939f';
    stt.textContent = 'NO CHAO';
    // CONTADOR DE METROS EMPINANDO (pedido do dono, 23/11): estilo gamer, soma os metros
    // andados de empinada e guarda o recorde. Fica no mesmo painel para o olho nao sair.
    var sep = document.createElement('div');
    sep.style.cssText = 'margin-top:6px;padding-top:5px;border-top:1px solid rgba(201,205,212,.16)';
    var rot = document.createElement('div');
    rot.textContent = 'EMPINADA'; rot.style.cssText = 'font-size:8px;letter-spacing:.18em;color:#e9a63e';
    var empM = document.createElement('div');
    empM.style.cssText = 'font:italic 800 21px Mono,monospace;line-height:1.02;color:#8b939f;letter-spacing:-.02em';
    empM.textContent = '0';
    var rodape = document.createElement('div');
    rodape.style.cssText = 'font-size:8px;letter-spacing:.1em;color:#8b939f;margin-top:1px';
    var empRec = document.createElement('span'); empRec.textContent = 'REC 0 m';
    var empX = document.createElement('span');
    empX.textContent = ' ×2';
    empX.style.cssText = 'color:#39d353;opacity:.25;font-weight:800';
    rodape.appendChild(empRec); rodape.appendChild(empX);
    sep.appendChild(rot); sep.appendChild(empM); sep.appendChild(rodape);
    cx.appendChild(titulo); cx.appendChild(cv); cx.appendChild(num); cx.appendChild(stt); cx.appendChild(sep);
    document.body.appendChild(cx);
    S.inc = { cx: cx, cv: cv, g: cv.getContext('2d'), num: num, stt: stt, ate: 0,
              empM: empM, empRec: empRec, empX: empX };
  }

  // CONTADOR DE METROS EMPINANDO — "bem estilo gamer... pra ele querer conseguir mais
  // metros empinando" (dono, 23/11). Soma metro a metro enquanto a roda dobra o angulo
  // minimo; na zona verde conta em DOBRO, que e' o empurrao pra ele buscar o ponto.
  var EMP = { m: 0, melhor: 0, novo: 0, dist: null, x2: false, on: false };
  try { EMP.melhor = +(localStorage.getItem('moto_empinada_rec') || 0) || 0; } catch (e) {}
  function metroEmpinada() {
    if (S.dist === undefined || S.dist === null) return;
    var dAnt = EMP.dist; EMP.dist = S.dist;
    if (dAnt === null || dAnt === undefined) return;
    var andou = Math.max(0, S.dist - dAnt);
    var ang = (S.theta || 0) * 180 / Math.PI;
    var p = pontoGraus();
    var naZona = (ang >= p - 9 && ang <= p + 9);
    if (ang >= 4) {
      if (!EMP.on) { EMP.on = true; EMP.m = 0; }
      EMP.x2 = naZona;
      EMP.m += andou * (naZona ? 2 : 1);
    } else if (EMP.on) {
      EMP.on = false; EMP.x2 = false;
      if (EMP.m > EMP.melhor + 0.5) {                  // recorde novo
        EMP.melhor = EMP.m;
        try { localStorage.setItem('moto_empinada_rec', String(Math.round(EMP.melhor))); } catch (e2) {}
      }
    }
    var i = S.inc; if (!i || !i.empM) return;
    i.empM.textContent = Math.floor(EMP.m);
    i.empM.style.color = EMP.x2 ? '#39d353' : (EMP.on ? '#e9a63e' : '#8b939f');
    // REC ao vivo = maior entre o recorde salvo e a empinada de agora. Antes o REC ficava
    // em 0 durante a empinada (so' gravava quando ela terminava) e o painel parecia quebrado.
    i.empRec.textContent = 'REC ' + Math.floor(Math.max(EMP.melhor, EMP.m)) + ' m';
    i.empX.style.opacity = (EMP.on && EMP.x2) ? '1' : '.25';
  }

  function desenhaInclinometro(agora) {
    if (!S.inc) return;
    try { metroEmpinada(); } catch (eM) { console.warn('[moto] metro empinada', eM); }
    var i = S.inc, g = i.g, W = i.cv.width, H = i.cv.height;
    var ang = (S.theta || 0) * 180 / Math.PI;
    var angP = (S.thetaP || 0);                        // rad/s
    // mostra quando empina ou quando o jogador esta puxando o corpo
    if (ang > 1.5 || corpoTras || angP > 0.15) i.ate = agora + 1800;
    var vivo = agora < i.ate;
    if (!vivo && i.cx.style.opacity !== '0') { i.cx.style.opacity = '0'; }
    if (!vivo) { if (!S.inc.ultimo) { S.inc.ultimo = true; } }
    if (!vivo) return;
    i.cx.style.opacity = '1';

    var eq = pontoGraus();
    var pad = 22, hh = H - pad * 2;
    var y = function (d) { return pad + hh - (Math.max(0, Math.min(ANG_MAX, d)) / ANG_MAX) * hh; };
    g.clearRect(0, 0, W, H);

    // FAIXAS (dono, 23/11): a faixa VERDE e' O EQUILIBRIO (~51), nao o apoio de 80.
    //   0 .. eq-9       neutro    frente ainda subindo, sem risco
    //   eq-9 .. eq+9    VERDE     equilibrio — o alvo de verdade, sustentado no gas
    //   eq+9 .. 80      ambar     passou do equilibrio: so' se sustenta corrigindo
    //   80 .. 96        vermelho  encostou na trava / caminho do tombar (92,8)
    var faixas = [[0, eq - 9, '#2b313b'], [eq - 9, eq + 9, '#1f7a37'],
                  [eq + 9, TRAVA_GRAUS, '#8a6a15'], [TRAVA_GRAUS, ANG_MAX, '#8f2b21']];
    faixas.forEach(function (f) {
      g.fillStyle = f[2];
      var y1 = y(f[1]), y0 = y(f[0]);
      g.fillRect(W / 2 - 13, y1, 26, y0 - y1);
    });
    // moldura
    g.strokeStyle = 'rgba(201,205,212,.35)'; g.lineWidth = 2;
    g.strokeRect(W / 2 - 13, y(ANG_MAX), 26, y(0) - y(ANG_MAX));
    // marcas de 10 em 10 graus + rotulos
    g.font = '700 15px Mono,monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (var d = 0; d <= ANG_MAX; d += 10) {
      g.fillStyle = 'rgba(201,205,212,.55)';
      g.fillRect(W / 2 + 15, y(d) - 1, d % 20 === 0 ? 12 : 7, 2);
      if (d % 20 === 0) { g.fillStyle = 'rgba(201,205,212,.7)'; g.fillText(d + '°', W / 2 + 30, y(d)); }
    }
    // linha do EQUILIBRIO (o alvo verde) + marca da TRAVA de 80 (referencia, nao alvo)
    g.strokeStyle = '#39d353'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(W / 2 - 26, y(eq)); g.lineTo(W / 2 + 26, y(eq)); g.stroke();
    g.fillStyle = '#39d353'; g.textAlign = 'right'; g.textBaseline = 'bottom';
    g.font = '700 13px Mono,monospace';
    g.fillText('EQ ' + eq + '°', W / 2 - 20, y(eq) - 3);
    // TRAVA MECANICA: linha tracejada laranja. Existe so' pra o jogador saber onde a moto
    // encosta e para — nao e' o ponto que ele deve buscar.
    g.strokeStyle = 'rgba(255,159,67,.85)'; g.lineWidth = 2;
    g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(W / 2 - 26, y(TRAVA_GRAUS)); g.lineTo(W / 2 + 26, y(TRAVA_GRAUS)); g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(255,159,67,.95)';
    g.fillText('APOIO ' + TRAVA_GRAUS + '°', W / 2 - 20, y(TRAVA_GRAUS) - 3);

    // marcador (bolinha + agulha) do angulo atual
    var yy = y(ang);
    var zona = (ang >= TRAVA_GRAUS - 1) ? '#ff9f43'
             : (ang >= eq - 9 && ang <= eq + 9) ? '#39d353'
             : (ang > eq + 9) ? '#e3b341' : '#8b939f';
    g.strokeStyle = zona; g.lineWidth = 3;
    g.beginPath(); g.moveTo(W / 2 - 30, yy); g.lineTo(W / 2 + 30, yy); g.stroke();
    g.fillStyle = zona;
    g.beginPath(); g.arc(W / 2, yy, 9, 0, Math.PI * 2); g.fill();
    // tendencia: a bolinha sobe/desce? triangulo apontando o sentido
    if (Math.abs(angP) > 0.06) {
      var dir = angP > 0 ? -1 : 1;                     // angulo crescendo = sobe na escala
      g.beginPath();
      g.moveTo(W / 2 + 34, yy); g.lineTo(W / 2 + 34, yy + 12 * -dir);
      g.lineTo(W / 2 + 42, yy + 6 * -dir); g.closePath(); g.fill();
    }

    // texto: numero grande + veredito curto
    i.num.textContent = Math.round(ang) + '°';
    i.num.style.color = zona;
    var txt, cor;
    if (ang < 4) { txt = 'NO CHAO'; cor = '#8b939f'; }
    // APOIO = trava mecanica. Existe pra segurar a moto quando ela passa, NAO e' o alvo.
    else if (ang >= TRAVA_GRAUS - 1) { txt = 'APOIO'; cor = '#ff9f43'; }
    // EQUILIBRIO = a faixa verde (~51). E' aqui que o piloto segura a moto no gas.
    else if (ang >= eq - 9 && ang <= eq + 9) { txt = 'EQUILIBRIO'; cor = '#39d353'; }
    else if (ang > eq + 9) { txt = angP > 0 ? 'PASSOU · ALAVANCA' : 'PASSOU'; cor = '#e3b341'; }
    else { txt = (angP > 0.12 ? 'SUBINDO' : angP < -0.12 ? 'DESCENDO' : 'FALTA ' + Math.round(eq - ang) + '°'); cor = '#e3b341'; }
    i.stt.textContent = txt;
    i.stt.style.color = cor;
  }

  function montaUIgamer() {
    if (S.uiPronta) return;
    S.uiPronta = true;

    var cx = document.createElement('div');
    cx.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:22px;z-index:130;' +
      'width:250px;display:none;flex-direction:column;gap:5px;pointer-events:none;' +
      'font:700 10px Mono,monospace;letter-spacing:.16em;color:#c9cdd4;text-transform:uppercase';
    cx.innerHTML = '<div style="display:flex;justify-content:space-between">' +
      '<span id="mEmbTxt">EMBR 0%</span><span id="mMarTxt">1a</span></div>';
    var trilho = document.createElement('div');
    trilho.style.cssText = 'height:7px;border:1px solid #2a2f38;background:rgba(16,18,23,.9);border-radius:4px;overflow:hidden';
    var barra = document.createElement('div');
    barra.style.cssText = 'height:100%;width:0%;background:linear-gradient(90deg,#e9a63e,#e0573e);transition:width .06s linear';
    trilho.appendChild(barra);
    cx.appendChild(trilho);
    document.body.appendChild(cx);
    S.painelEmb = cx; S.embBar = barra;
    S.embTxt = cx.querySelector('#mEmbTxt'); S.marTxt = cx.querySelector('#mMarTxt');

    // botao + menu de camera
    var b = document.createElement('div');
    b.setAttribute('role', 'button');
    b.style.cssText = 'position:fixed;top:66px;right:16px;z-index:131;width:44px;height:44px;' +
      'border:1px solid #2a2f38;background:rgba(16,18,23,.86);color:#c9cdd4;border-radius:10px;' +
      'display:none;align-items:center;justify-content:center;cursor:pointer;font:700 10px Mono,monospace';
    b.textContent = 'CAM';
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (S.menuCam) S.menuCam.style.display = (S.menuCam.style.display === 'block') ? 'none' : 'block';
    });
    document.body.appendChild(b);
    S.camBtn = b;

    var menu = document.createElement('div');
    // 8 planos agora (dono, 23/11): o menu tem que caber em 449 px de altura, entao
    // cada item e' mais baixo que antes (9px de padding -> 6px) e o bloco comeca em 108.
    menu.style.cssText = 'position:fixed;top:108px;right:16px;z-index:131;display:none;' +
      'flex-direction:column;gap:3px;font:700 10px Mono,monospace;letter-spacing:.12em';
    S.camItens = [];
    for (var i = 0; i < CAM_NOMES.length; i++) {
      (function (idx) {
        var it = document.createElement('div');
        it.style.cssText = 'padding:6px 10px;min-width:150px;border:1px solid #2a2f38;' +
          'background:rgba(16,18,23,.92);color:#c9cdd4;border-radius:7px;cursor:pointer;' +
          'display:flex;justify-content:space-between;gap:10px';
        it.innerHTML = '<span>' + CAM_NOMES[idx] + '</span><span>' + (idx + 1) + '</span>';
        it.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); trocaCam(idx); });
        menu.appendChild(it); S.camItens.push(it);
      })(i);
    }
    document.body.appendChild(menu);
    S.menuCam = menu;

    // ---- CONTROLE DE CAMERA COM SLIDE (pedido do dono, 23/11) ------------------------
    // No plano PILOTO (primeira pessoa) tres deslizantes mandam na camera: altura,
    // avanco e campo de visao. Antes so existia teclado ([ ] ; ' . ,) — o dono nao quer
    // decorar tecla para achar o POV do tanque. Cada slide grava na hora (localStorage).
    var pv = document.createElement('div');
    pv.style.cssText = 'position:fixed;right:16px;top:170px;z-index:132;display:none;' +
      'width:200px;padding:10px 12px 12px;border:1px solid #2a2f38;background:rgba(16,18,23,.93);' +
      'border-radius:10px;font:700 9px Mono,monospace;letter-spacing:.14em;color:#c9cdd4;' +
      'flex-direction:column;gap:9px;backdrop-filter:blur(2px)';
    // PESO (dono, 23/11): o quinto slide e' a inercia do acompanhamento horizontal.
    // 0% = a camera cola na moto (estado aprovado) | 100% = 1,20 s de atraso, o cockpit
    // para no meio do quadro e a moto sai pela borda — o comportamento de antes.
    // AVANÇO/RECUO vai de -3,00 (atras do eixo traseiro, camera de perseguicao) a 1,30.
    // O dono pediu -1,5 e -2,5 e o slide travava em 0,05 (dono, 23/11).
    var defs = [['alt', 'ALTURA', 0.85, 1.85, 0.01], ['av', 'AVANÇO / RECUO', -3.00, 1.30, 0.01],
                ['fov', 'CAMPO', -20, 30, 1], ['din', 'DINÂMICO', 0, 100, 1],
                ['peso', 'PESO (INÉRCIA)', 0, 100, 5]];
    var hPv = '<div style="color:#e9a63e;letter-spacing:.18em">CÂMERA 1ª PESSOA</div>';
    defs.forEach(function (d) {
      hPv += '<div><div style="display:flex;justify-content:space-between;margin-bottom:3px">' +
        '<span>' + d[1] + '</span><span id="pvV' + d[0] + '" style="color:#e9a63e">-</span></div>' +
        '<input id="pv' + d[0] + '" type="range" min="' + d[2] + '" max="' + d[3] + '" step="' + d[4] + '" ' +
        'style="width:100%;height:16px;accent-color:#e9a63e;cursor:pointer;margin:0"></div>';
    });
    pv.innerHTML = hPv;
    document.body.appendChild(pv);
    S.povPanel = pv;

    function lePov() {
      // PADRAO GLOBAL DO DONO (23/11, print do painel): 1,36 m · avanco 0,05 · campo 0°
      // · dinamico 49% · peso 5% (0,06 s). Este bloco so' vale se window.MOTO nao
      // responder — e' o espelho do POV de moto.js, tem que andar junto.
      var p = { x: 0.05, y: 1.36, fov: 0, din: 0.49, peso: 0.05 };
      try {
        if (window.MOTO && window.MOTO.pov) {
          var q = window.MOTO.pov();
          p = { x: q.x, y: q.y, fov: q.fov, din: (q.din === undefined ? 0.49 : q.din),
                peso: (q.peso === undefined ? 0.05 : q.peso) };
        }
      } catch (e) {}
      return p;
    }
    function pintaPov() {
      var p = lePov();
      var eA = pv.querySelector('#pvalt'), eV = pv.querySelector('#pvav'),
          eF = pv.querySelector('#pvfov'), eD = pv.querySelector('#pvdin');
      var tA = pv.querySelector('#pvValt'), tV = pv.querySelector('#pvVav'),
          tF = pv.querySelector('#pvVfov'), tD = pv.querySelector('#pvVdin');
      if (eA) { eA.value = p.y; tA.textContent = (+p.y).toFixed(2) + ' m'; }
      // avanco com o olho a frente do tanque; recuo quando vai para tras do banco
      if (eV) {
        eV.value = p.x;
        var ax = Math.abs(+p.x).toFixed(2);
        tV.textContent = ((+p.x) < -0.05 ? 'atr\u00e1s ' + ax : ((+p.x) <= 0.22 ? 'avan\u00e7o ' : 'recuo ') + ax) + ' m';
      }
      if (eF) { eF.value = p.fov; tF.textContent = (p.fov > 0 ? '+' : '') + Math.round(p.fov) + '\u00b0'; }
      if (eD) { eD.value = Math.round(p.din * 100); tD.textContent = Math.round(p.din * 100) + '%'; }
      // PESO: o numero que o dono pediu — a % E o atraso em segundos
      var eP = pv.querySelector('#pvpeso'), tP = pv.querySelector('#pvVpeso');
      if (eP) {
        eP.value = Math.round(p.peso * 100);
        // ROTULO IGUAL AO PRINT APROVADO (dono, 23/11): "5% · 0.06 s". O numero da
        // direita e' o atraso real em alta velocidade (peso x 1,2 s). Em baixa a camera
        // pesa mais sozinha, mas o painel mostra o valor que o slider manda.
        var tau = Math.round(p.peso * 120) / 100;
        tP.textContent = Math.round(p.peso * 100) + '% · ' + tau.toFixed(2) + ' s';
      }
    }
    function mandaPov() {
      var p = lePov();
      var eA = pv.querySelector('#pvalt'), eV = pv.querySelector('#pvav'),
          eF = pv.querySelector('#pvfov'), eD = pv.querySelector('#pvdin'),
          eP = pv.querySelector('#pvpeso');
      var novo = {
        y: eA ? +eA.value : p.y,
        x: eV ? +eV.value : p.x,
        fov: eF ? +eF.value : p.fov,
        din: eD ? (+eD.value / 100) : p.din,
        peso: eP ? (+eP.value / 100) : p.peso
      };
      try { if (window.MOTO && window.MOTO.ajustaPov) window.MOTO.ajustaPov(novo); } catch (e) {}
      pintaPov();
    }
    // pointerdown com stopPropagation: arrastar o slide nao pode virar gas/esterço
    ['pvalt', 'pvav', 'pvfov', 'pvdin', 'pvpeso'].forEach(function (id) {
      var el = pv.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      el.addEventListener('input', function (e) { e.stopPropagation(); mandaPov(); });
      el.addEventListener('change', function (e) { e.stopPropagation(); mandaPov(); });
    });
    S.povPinta = pintaPov;

    trocaCam(camModo);

    // tutorial de entrada
    var tut = document.createElement('div');
    tut.style.cssText = 'position:fixed;inset:0;z-index:200;display:none;align-items:center;' +
      'justify-content:center;background:rgba(8,9,12,.86);backdrop-filter:blur(3px)';
    var caixa = document.createElement('div');
    caixa.style.cssText = 'width:min(560px,92vw);background:#111318;border:1px solid #2a2f38;' +
      'border-radius:14px;padding:22px 24px;color:#e6e8ec;font:400 13px/1.55 system-ui,sans-serif';
    caixa.innerHTML =
      '<div style="font:700 11px Mono,monospace;letter-spacing:.24em;color:#e9a63e">MODO MOTO · SUZUKI HAYABUSA 1340</div>' +
      '<h2 style="margin:8px 0 14px;font:600 20px system-ui,sans-serif;color:#fff">Como pilotar</h2>' +
      '<table style="width:100%;border-collapse:collapse;font:400 12.5px/1.9 Mono,monospace;color:#c9cdd4">' +
      '<tr><td style="color:#e9a63e">\u2191</td><td>acelerar</td></tr>' +
      '<tr><td style="color:#e9a63e">\u2193</td><td>frear</td></tr>' +
      '<tr><td style="color:#e9a63e">SHIFT / E</td><td>borboleta acima \u2014 a embreagem entra sozinha</td></tr>' +
      '<tr><td style="color:#e9a63e">Q</td><td>borboleta abaixo</td></tr>' +
      '<tr><td style="color:#e9a63e">\u2190 \u2192</td><td>inclinar</td></tr>' +
      '<tr><td style="color:#e9a63e">A D</td><td>soco / chute (briga)</td></tr>' +
      '<tr><td style="color:#e9a63e">X</td><td>corpo pra tr\u00e1s \u2014 abaixa o limiar da empinada (segure)</td></tr>' +
      '<tr><td style="color:#e9a63e">Z</td><td>corpo pra frente \u2014 gruda a frente no ch\u00e3o (segure)</td></tr>' +
      '<tr><td style="color:#e9a63e">C / 1\u20138</td><td>c\u00e2mera: piloto, persegui\u00e7\u00e3o, lateral, drone, frente, ch\u00e3o, ombro, \u00f3rbita</td></tr>' +
      '<tr><td style="color:#e9a63e">N</td><td>nitro (com carga do item)</td></tr>' +
      '<tr><td style="color:#e9a63e">R</td><td>partida do motor</td></tr>' +
      '</table>' +
      '<p style="margin:14px 0 0;color:#9aa2ad;font-size:12.5px">Largada: s\u00f3 o acelerador. C\u00e2mbio borboleta \u2014 ' +
      'quem troca \u00e9 a caixa no corte, e Q/SHIFT trocam quando voc\u00ea quiser (a embreagem abre sozinha no shift). ' +
      'Empinada: a moto sobe com o acelerador e <b style="color:#e6e8ec">para na trava de 80\u00b0</b>. ' +
      'O alvo n\u00e3o \u00e9 a trava: \u00e9 o <b style="color:#7ee787">equil\u00edbrio em 48\u00b0</b>, na faixa verde do inclin\u00f4metro \u2014 ' +
      'segurar ali \u00e9 jogo de acelerador (alivia e volta). A frente s\u00f3 sobe com a moto embalada: ' +
      'acima de ~90 km/h em 1\u00aa, ou mais cedo se jogar o corpo atr\u00e1s (X). Medido: gas cravado leva ' +
      '1,58 s at\u00e9 45\u00b0 e 2,69 s at\u00e9 bater na trava. ' +
      '<b style="color:#e6e8ec">C\u00e2mbio borboleta: troca sozinho no corte e aceita Q/SHIFT a qualquer momento.</b></p>' +
      '<div id="mSom" style="margin-top:10px;font:400 11px Mono,monospace;color:#7ee787">som: verificando\u2026</div>';
    var bt = document.createElement('div');
    bt.setAttribute('role', 'button');
    bt.style.cssText = 'margin-top:18px;padding:12px 18px;background:#e9a63e;color:#0d0f13;' +
      'font:700 12px Mono,monospace;letter-spacing:.18em;border-radius:9px;cursor:pointer;' +
      'display:inline-block;text-align:center';
    bt.textContent = 'COME\u00c7AR';
    bt.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      // gesto do usuario: e' AQUI que o AudioContext destrava
      try { if (SND() && SND().ligaAudio) SND().ligaAudio(); } catch (eS) {}
      fecharTutorial();
    });
    caixa.appendChild(bt);
    tut.appendChild(caixa);
    document.body.appendChild(tut);
    S.tut = tut; S.tutSom = caixa.querySelector('#mSom');
  }

  function fecharTutorial() {
    if (S.tut && S.tut.style.display !== 'none') S.tut.style.display = 'none';
  }

  function mostraUI(v) {
    var d = v ? 'flex' : 'none';
    if (S.painelEmb) S.painelEmb.style.display = d;
    if (S.camBtn) S.camBtn.style.display = v ? 'flex' : 'none';
    if (!v && S.menuCam) S.menuCam.style.display = 'none';
    if (S.povPanel) S.povPanel.style.display = (v && camModo === 0) ? 'flex' : 'none';
    if (v && S.tut && !S.tutVisto) { S.tut.style.display = 'flex'; S.tutVisto = true; }
  }

  function tecla(e, down) {
    if (!S.aberto) return;
    // DIGITANDO NAO E' JOGO (dono, 23/11: "tentei escrever meu nome pra entrar online e
    // bugou"). O tecla() escuta em CAPTURA no window, entao rodava ANTES do input: o 'e'
    // trocava de marcha, o 'c' trocava de camera, o 'x' puxava o corpo — e como os ramos
    // chamam stopImmediatePropagation(), a letra nem chegava no campo (nome saia vazio).
    // Campo de texto e contenteditable ficam fora do jogo, sem excecao.
    var tg = e.target;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return;
    var k = e.key;
    // GAS e FREIO SO' NAS FLECHAS (dono, 23/11): W, S e espaco ficam livres para
    // golpe, corpo e cambio. Um bloco so' para as quatro maos: seta cima/baixo/esq/dir.
    if (k === 'ArrowUp') { gas = down; e.preventDefault(); e.stopImmediatePropagation(); }
    // SOCO E CHUTE (dono, 23/11, estilo Road Rash): A e D batem. Quem inclina agora e a seta.
    if (k === 'a' || k === 'A') {
      if (down && window.BRIGA) window.BRIGA.golpe(-1);
      e.preventDefault(); e.stopImmediatePropagation();
    }
    if (k === 'd' || k === 'D') {
      if (down && window.BRIGA) window.BRIGA.golpe(1);
      e.preventDefault(); e.stopImmediatePropagation();
    }
    if (k === 'ArrowLeft') { esq = down; e.preventDefault(); e.stopImmediatePropagation(); }
    window.__K = k;   // prova de que a tecla chegou
    if (k === 'ArrowRight') { dir = down; e.preventDefault(); e.stopImmediatePropagation(); }
    // NITRO: segura N. As cargas vem dos itens da pista.
    if (k === 'n' || k === 'N') { if (window.BRIGA) window.BRIGA.nitro(down); e.preventDefault(); e.stopImmediatePropagation(); }
    if (k === 'ArrowDown') { freando = down; e.preventDefault(); e.stopImmediatePropagation(); }
    // BORBOLETA (dono, 23/11): "cambio automatico tipo borboleta com a 'embreagem' no
    // shift". O SHIFT deixa de ser embreagem segurada e passa a ser a borboleta de
    // SUBIR marcha — a embreagem entra sozinha dentro do toque (ver cambio()/embAuto()).
    if (k === 'Shift') { if (down) { trocaQ = 1; borboletaT = agoraMs(); } e.preventDefault(); e.stopImmediatePropagation(); }
    // CORPO: X joga o peso para tras (empina), Z para frente (gruda a frente no chao).
    if (k === 'x' || k === 'X') { corpoTras = down; e.preventDefault(); e.stopImmediatePropagation(); }
    if (k === 'z' || k === 'Z') { corpoFrente = down; e.preventDefault(); e.stopImmediatePropagation(); }
    if (down && (k === 'q' || k === 'Q')) { trocaQ = -1; borboletaT = agoraMs(); e.preventDefault(); }
    if (down && (k === 'e' || k === 'E')) { trocaQ = 1; borboletaT = agoraMs(); e.preventDefault(); }
    if (down && (k === 'c' || k === 'C')) { trocaCam(camModo + 1); e.preventDefault(); }
    // 1..8 escolhe o plano direto (dono, 23/11: "coloca mais modos de cameras nos
    // numeros"). Antes o mapa ia so' ate 4; agora sao 8 planos, e o teste e' pelo
    // CAM_NOMES para nao existir tecla que nao leva a nada.
    if (down && k.length === 1 && k >= '1' && k <= '9' &&
        (parseInt(k, 10) - 1) < CAM_NOMES.length) { trocaCam(parseInt(k, 10) - 1); e.preventDefault(); }
    if (down && (k === 'r' || k === 'R')) {
      if (MFst) MFst.we = FICHA.lenta * 2 * Math.PI / 60;
      e.preventDefault();
    }
    if (down) fecharTutorial();
    if (k === 'Escape') { fecha(); }
  }

  function trocaCam(m) {
    var N = CAM_NOMES.length;
    var antes = camModo;
    camModo = ((m % N) + N) % N;
    // CORTE SECO NA TROCA: sem zerar o suavizador a camera voava da posicao do plano
    // antigo ate a do novo (nos planos novos — FRENTE/CHAO/OMBRO — a distancia entre
    // eles passa de 10 m e a travessia aparecia). Trocar de camera e' corte, nao zoom.
    if (camModo !== antes) { camPos = null; camTgt = null; }
    if (S.camBtn) S.camBtn.textContent = 'CAM ' + (camModo + 1);
    if (S.camHab) S.camHab.textContent = 'CAM ' + (camModo + 1) + ' ' + CAM_NOMES[camModo];
    if (S.camItens) for (var i = 0; i < S.camItens.length; i++) {
      S.camItens[i].style.borderColor = (i === camModo) ? '#e9a63e' : '#2a2f38';
      S.camItens[i].style.color = (i === camModo) ? '#e9a63e' : '#c9cdd4';
    }
    if (S.menuCam) S.menuCam.style.display = 'none';
    // os slides da camera so fazem sentido no plano do piloto (1a pessoa)
    if (S.povPanel) {
      S.povPanel.style.display = (camModo === 0 && S.aberto) ? 'flex' : 'none';
      if (camModo === 0 && S.povPinta) S.povPinta();
    }
  }

  // ---------------------------------------------------------------- SOM
  // O motor e' o .mr da Hayabusa no engine_sim: combustao calculada, nao WAV.
  function ligaSom() {
    if (!SND() || !SND().carrega) {
      S.som.estado = 'sem Som (abra dentro do jogo)';
      return;
    }
    try {
      // UM BOOT SO. Medido: tentaSom() chamava ligaSom() a cada 1,5 s e cada chamada
      // mandava um 'boot' novo no MESMO worker — a fila reiniciava antes de ficar pronta
      // e o motor nunca respondia ('motor nao ficou pronto em 12s' = som mudo). Agora o
      // boot e' pedido uma vez; as tentativas seguintes so religam o AudioWorklet.
      if (S.som.pedido) { try { SND().ligaAudio(); } catch (eL) {} return; }
      S.som.pedido = 1;
      S.som.t0 = performance.now();          // marca do início do boot (base do prazo do genérico)
      S.som.estado = 'carregando';
      // ORDEM: carrega() e' quem cria o worker do engine_sim. Chamar ligaAudio()
      // antes disso devolvia "sem boot" e a moto ficava muda — o estado dizia 'ok'
      // e nada saia no falante porque o AudioWorklet nunca era ligado.
      // Som.carrega resolve {ok, info} — nao rejeita. O .mr roda no Worker do engine_sim.
      var p = SND().carrega('engines/atg-video-1/04_hayabusa.mr', 'hayabusa_i4', FICHA.corte);
      try { SND().ligaAudio(); } catch (eA) {}
      p.then(function (r) {
          if (r && r.ok) {
            S.som.estado = 'ok';
            S.som.pela = (r.info && (r.info.pela || r.info.motor)) || 'engine_sim';
            // rede de seguranca: se o boot demorou mais que a espera do ligaAudio,
            // liga agora que o motor esta pronto
            try { SND().ligaAudio(); } catch (eA) {}
          } else {
            S.som.estado = 'falhou: ' + ((r && r.erro) || 'motor nao respondeu');
            S.som.pedido = 0;
          }
        })
        .catch(function (err) { S.som.estado = 'falhou: ' + (err && err.message); });
    } catch (e) { S.som.estado = 'falhou: ' + e.message; }
  }

  function tocaSom(dt) {
    if (!SND() || !SND().tick) return;
    try { SND().tick(S.rpm, S.pedal, FICHA.corte); } catch (e) {}
  }

  // o som.js entra na fila do carrega-jogo: se a moto abriu antes dele, tenta de novo
  function tentaSom() {
    // 1) boot do motor (.mr -> worker). Falha se o Som ainda nao existe.
    if (S.som.estado.indexOf('ok') !== 0 && S.som.estado !== 'carregando' &&
        (S.som.tentativas || 0) < 40 && SND() && SND().carrega &&
        performance.now() - S.som.ultima >= 1500) {
      S.som.ultima = performance.now();
      S.som.tentativas = (S.som.tentativas || 0) + 1;
      ligaSom();
    }
    // 2) AudioContext. ligaAudio() so funciona DEPOIS do boot pronto, entao o
    //    ligaSom() do clique falha (boot leva ~2 s) e ninguem religava -> ficava
    //    mudo. Aqui religa ate o ctx ficar 'running'.
    if (SND() && SND().ligaAudio && SND().estado) {
      var st = SND().estado();
      if (st && st.pronto && st.ctx !== 'running' &&
          (S.som.tentAudio || 0) < 60 && performance.now() - (S.som.ultAudio || 0) >= 1000) {
        S.som.tentAudio = (S.som.tentAudio || 0) + 1;
        S.som.ultAudio = performance.now();
        try { SND().ligaAudio(); } catch (e) {}
        if (S.som.estado === 'ok') S.som.estado = 'ok/ctx:' + (st.ctx || '?');
      }
    }
    // 3) SOM GENÉRICO — ordem do dono 22/11: "coloca um som genérico, modelo som é o
    //    último". Enquanto o .mr real não fica pronto, o motor é sintetizado: a moto
    //    nunca fica muda (o log de 22/11 mostrou 12 s sem pronto = som mudo). Quando o
    //    real assume ('ok'), o genérico sai em 0,35 s para não misturar dois motores.
    var okReal = S.som.estado.indexOf('ok') === 0;
    if (okReal) {
      if (GEN.on && !GEN.forcado) desligaGenerico();   // forcado = teste A/B do dono
    } else if (!GEN.on) {
      var esperou = performance.now() - (S.som.t0 || performance.now());
      var motivo = S.som.estado.indexOf('falhou') === 0 || esperou > 4000 || (S.som.tentativas || 0) >= 2;
      if (motivo && performance.now() - (GEN.ultima || 0) > 700) {
        GEN.ultima = performance.now();
        ligaGenerico();
      }
    }
  }

  // ----------------------------------------------------- SOM GENÉRICO (22/11)
  // ORDEM DO DONO (22/11, verbatim): "Coloca um som genérico, modelo som é o último".
  // Por quê: o .mr real da Hayabusa roda no wasm do engine_sim e no aparelho dele não
  // ficou pronto em 12 s — log 22/11 22:11: `falhou em som:ligaAudio: motor não ficou
  // pronto em 12s`. Enquanto o modelo não vem, o motor é SINTETIZADO aqui: osciladores
  // na frequência de explosão do 4 em linha (rpm/30), filtro que abre com o giro e
  // ruído de admissão com o pedal. Custo: 0 byte de download, som no primeiro quadro.
  // Quando o .mr fica pronto, o genérico sai em 0,35 s e o real assume (sem misturar).
  var GEN = { on: false, ctx: null, osc: [], ganho: null, filtro: null, ruido: null,
              rnGain: null, ana: null, freq: 0, rms: 0, buf: null, tentou: 0 };
  var CILINDROS = 4;                    // GSX1300R: 4 em linha (FICHA)

  function freqExplosao(rpm) {
    // 4 tempos: uma explosão por cilindro a cada 2 voltas -> rpm/60 * cil/2
    return Math.max(6, (rpm / 60) * (CILINDROS / 2));
  }

  function ligaGenerico() {
    if (GEN.on) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      var c = window.__ctxAudio || GEN.ctx || new AC({ latencyHint: 'interactive', sampleRate: 48000 });
      window.__ctxAudio = c; GEN.ctx = c;
      if (c.state === 'suspended' && c.resume) { try { c.resume(); } catch (eR) {} }
      if (c.state !== 'running') { GEN.tentou++; return false; }   // sem gesto ainda

      GEN.ganho = c.createGain(); GEN.ganho.gain.value = 0;
      GEN.filtro = c.createBiquadFilter();
      GEN.filtro.type = 'lowpass'; GEN.filtro.frequency.value = 420; GEN.filtro.Q.value = 0.9;
      GEN.ana = c.createAnalyser(); GEN.ana.fftSize = 1024;

      // 3 vozes: fundamental (explosão), 2ª harmônica (metade do volume) e sub
      var vozes = [
        { tipo: 'sawtooth', mult: 1, g: 1.00 },
        { tipo: 'sawtooth', mult: 2, g: 0.42 },
        { tipo: 'square',   mult: 0.5, g: 0.30 }
      ];
      GEN.osc = [];
      for (var i = 0; i < vozes.length; i++) {
        var o = c.createOscillator(), g2 = c.createGain();
        o.type = vozes[i].tipo; o.frequency.value = freqExplosao(FICHA.lenta) * vozes[i].mult;
        g2.gain.value = vozes[i].g;
        o.connect(g2); g2.connect(GEN.filtro);
        o.start();
        GEN.osc.push({ o: o, g: g2, mult: vozes[i].mult });
      }

      // ruído de admissão/escapamento: só com pedal
      var n = Math.floor(c.sampleRate * 0.5);
      GEN.buf = c.createBuffer(1, n, c.sampleRate);
      var d = GEN.buf.getChannelData(0);
      for (var k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * 0.6;
      GEN.ruido = c.createBufferSource(); GEN.ruido.buffer = GEN.buf; GEN.ruido.loop = true;
      var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7;
      GEN.rnGain = c.createGain(); GEN.rnGain.gain.value = 0;
      GEN.ruido.connect(bp); bp.connect(GEN.rnGain); GEN.rnGain.connect(GEN.filtro);
      GEN.ruido.start();

      GEN.filtro.connect(GEN.ganho); GEN.ganho.connect(GEN.ana); GEN.ganho.connect(c.destination);
      GEN.on = true;
      S.som.gen = 'genérico (sintetizado)';
      return true;
    } catch (e) { S.som.gen = 'falhou: ' + e.message; return false; }
  }

  function tocaGenerico(dt) {
    if (!GEN.on || !GEN.ctx) return;
    var c = GEN.ctx, agora = c.currentTime;
    var f = freqExplosao(S.rpm);
    GEN.freq = f;
    for (var i = 0; i < GEN.osc.length; i++) {
      var alvo = f * GEN.osc[i].mult;
      // setTarget: sem degrau, senão a moto "pula" de nota
      GEN.osc[i].o.frequency.setTargetAtTime(alvo, agora, 0.035);
    }
    var n = Math.min(1, S.rpm / FICHA.corte);
    GEN.filtro.frequency.setTargetAtTime(260 + 2400 * n + 1100 * S.pedal, agora, 0.05);
    var g = 0.055 + 0.145 * S.pedal + 0.085 * n;
    GEN.ganho.gain.setTargetAtTime(g, agora, 0.06);
    if (GEN.rnGain) GEN.rnGain.gain.setTargetAtTime(0.020 * S.pedal, agora, 0.08);
    // medicao real de saída (dBFS aproximado pelo RMS) — é o que prova o som no teste
    try {
      var arr = new Uint8Array(GEN.ana.fftSize);
      GEN.ana.getByteTimeDomainData(arr);
      var s2 = 0;
      for (var j = 0; j < arr.length; j++) { var v = (arr[j] - 128) / 128; s2 += v * v; }
      GEN.rms = Math.sqrt(s2 / arr.length);
    } catch (e) {}
  }

  function desligaGenerico() {
    if (!GEN.on || !GEN.ctx) return;
    var c = GEN.ctx;
    GEN.on = false;
    try { GEN.ganho.gain.setTargetAtTime(0, c.currentTime, 0.09); } catch (e) {}
    var meus = GEN.osc; GEN.osc = [];
    setTimeout(function () {
      for (var i = 0; i < meus.length; i++) { try { meus[i].o.stop(); } catch (e) {} }
      try { if (GEN.ruido) GEN.ruido.stop(); } catch (e) {}
      try { if (GEN.ganho) GEN.ganho.disconnect(); } catch (e) {}
    }, 350);
    S.som.gen = 'saiu de cena (real assumiu)';
  }

  // ---------------------------------------------------------------- MUNDO
  var desloc = 0;
  // reciclagem generica: o que passou da camera volta para a frente.
  // Assim a rua nao acaba nunca com poucos objetos (custo de quadro).
  function recicla(lista, passo) {
    if (!lista || !lista.length || !S.camera) return;
    var span = passo * lista.length;
    var cx = S.camera.position.x - passo;      // janela: comeca um passo atras do olho
    for (var i = 0; i < lista.length; i++) {
      var o = lista[i];
      var bx = o.userData.bx;
      if (bx === undefined) { bx = o.userData.bx = o.position.x; }
      var x = cx + mod(bx - desloc - cx, span);
      if (Math.abs(x - o.position.x) > 0.02) o.position.x = x;
    }
  }
  // MODULO positivo
  function mod(a, n) { return ((a % n) + n) % n; }

  // pecas soltas (poste de madeira, travessa, fio, marco, pedra, arbusto): cada uma
  // rola `desloc` e volta quando completa a propria volta. `bx` e' a posicao de projeto
  // e fica guardada em userData para nunca acumular erro.
  function rolaSolto() {
    if (!S.rola || !S.camera) return;
    var cx = S.camera.position.x - 20;
    for (var i = 0; i < S.rola.length; i++) {
      var it = S.rola[i], o = it.o;
      if (o.userData.bx === undefined) o.userData.bx = o.position.x;
      var x = cx + mod(o.userData.bx - desloc - cx, it.span);
      if (Math.abs(x - o.position.x) > 0.02) o.position.x = x;
    }
  }

  // BEIRA DA ESTRADA (corrigido 23/11): a versao antiga comparava com a posicao da
  // CAMERA, que e' fixa (-3,55 no modo moto) — o mundo nunca andava, entao mourão,
  // fio, cacto, pneu, arbusto e pedra ficavam PARADOS na tela enquanto a moto fazia
  // 155 km/h. O que anda por mundo e' o `desloc`; e' ele quem manda aqui agora.
  function reciclaInst(item) {
    if (!item || !S.camera || !S.poeInst) return;
    var span = item.span, cx = S.camera.position.x - item.passo;
    for (var i = 0; i < item.n; i++) {
      var d = item.dados[i];
      if (d.bx === undefined) d.bx = d.x;
      var x = cx + mod(d.bx - desloc - cx, span);
      if (Math.abs(x - d.x) > 0.02) { d.x = x; S.poeInst(item, i); }
    }
  }
  function rolaMundo(dt) {
    var ms = S.v;
    desloc += ms * dt;
    // faixas a cada 10 m e postes a cada 40 m: reciclam por modulo
    var oF = desloc % 10;
    for (var i = 0; i < faixas.length; i++) {
      faixas[i].position.x = -80 + i * 10 - oF;
    }
    var oP = desloc % 40;
    for (var j = 0; j < postes.length; j++) {
      postes[j].position.x = -60 + j * 40 - oP;
    }
    // beira da pista acompanha o mundo (antes era cenario parado: parecia foto)
    if (S.inst) for (var k2 in S.inst) reciclaInst(S.inst[k2]);
    rolaSolto();
    // BALIZAS: um atribuicao por quadro (grupo inteiro anda junto)
    if (S.balizas && S.balizas.g) {
      var oB = desloc % S.balizas.passo;
      if (Math.abs(oB - S.balizas.ult) > 0.005) {
        S.balizas.g.position.x = -oB;
        S.balizas.ult = oB;
      }
    }
    recicla(S.placas, 220);
    // textura do asfalto e da areia rolando: e' o que da a leitura de velocidade
    if (estrada && estrada.material && estrada.material.map) {
      estrada.material.map.offset.x = (desloc / 6.6) % 1;
    }
    if (chaoTex) chaoTex.offset.x = (desloc / 34) % 1;
  }

  // ---------------------------------------------------------------- CAMERA
  var camSm = { roll: 0, y: 0, pitch: 0 };
  function aplicaCamera(dt, tAbs) {
    if (!window.MOTO || !window.MOTO.cam) return;
    var c = null;
    try { c = window.MOTO.cam(dt, tAbs); } catch (e) { return; }
    // camModo 0 = POV do piloto: o piloto (capacete/tronco) sai da frente.
    if (window.MOTO.povAtivo) window.MOTO.povAtivo(camModo === 0);
    if (!c || !c.p) return;
    // intensidade do dinamico (slide "DINAMICO"): 0 = campo fixo, 1 = tunel maximo
    var dinCam = (c.din === undefined ? 0.55 : c.din);

    // ---- PLANOS DE CAMERA (alinhado com o GPT em 17/11: 4 planos, C alterna,
    // 1-4 escolhe direto). O POV do piloto fica sem cockpit desenhado — por isso
    // o padrao aqui e' PERSEGUICAO: no POV a moto some da tela.
    if (camModo !== 0) {
      // eixo da moto (c.fwd) quando existir: o alvo do POV vem desviado pela
      // inclinacao e jogava a moto para fora do quadro na curva
      // EIXO PELA DIRECAO DO OLHAR, nao pelo eixo do modelo: o GLB da Hayabusa tem a
      // frente no +Z local e a moto viaja no +X do mundo — usar getWorldDirection
      // punha a camera olhando de lado (a moto "sumia" na curva). Medido em 23/11.
      var fw = new T.Vector3(c.t.x - c.p.x, 0, c.t.z - c.p.z);
      if (fw.lengthSq() > 1e-6) {
        fw.normalize();
        // DISTANCIA CONSTANTE, ATRASO NA DIRECAO (dono, 23/11: "ta muito longe essas
        // cameras externas"). O que estava errado nao era o numero do plano — era ONDE o
        // atraso era aplicado: suavizando a POSICAO, a camera ficava para tras no MUNDO.
        // A 163 km/h = 45 m/s, 0,24 s de inercia valem 45 x 0,24 = 10,8 m de atraso; os
        // 5,0 m de projeto do CHAO viravam ~16 m de tela e a moto encolhia para 9% da
        // altura (medido no print dele). Agora o atraso vive na GUINADA: a direcao da
        // camera entra na curva com 0,24 s, mas a distancia e' exatamente a do plano em
        // qualquer velocidade — de 0 a 300 km/h a moto tem o mesmo tamanho no quadro.
        var tauExt = 0.24;
        try { if (window.MOTO && window.MOTO.pesoExt) tauExt = window.MOTO.pesoExt().atraso; } catch (ePE) {}
        S.tauExt = tauExt;
        var kD = tauExt <= 0.002 ? 1 : (1 - Math.exp(-(dt || 0.016) / tauExt));
        if (!S.fwdExt || Math.abs(camModo - (S.modoExt === undefined ? camModo : S.modoExt)) > 0.5) {
          S.fwdExt = { x: fw.x, z: fw.z };
        }
        S.modoExt = camModo;
        var fx2 = S.fwdExt.x + (fw.x - S.fwdExt.x) * kD;
        var fz2 = S.fwdExt.z + (fw.z - S.fwdExt.z) * kD;
        var fl = Math.sqrt(fx2 * fx2 + fz2 * fz2) || 1;
        S.fwdExt.x = fx2 / fl; S.fwdExt.z = fz2 / fl;
        fw = new T.Vector3(S.fwdExt.x, 0, S.fwdExt.z);
        var rv = new T.Vector3().crossVectors(fw, new T.Vector3(0, 1, 0));
        if (rv.lengthSq() < 1e-6) rv.set(1, 0, 0); else rv.normalize();
        var px = c.p.x, py = c.p.y, pz = c.p.z, gx, gy, gz, tx, ty, tz;
        if (camModo === 1) {                 // perseguicao
          // 23/11 (dono): "ta muito longe". 3,6 m -> 2,6 m e o alvo saiu de 6 m a frente
          // para 2,6 m: mirar longe encolhia a moto e a empurrava para a borda.
          gx = px - fw.x * 2.6; gy = py + 0.70; gz = pz - fw.z * 2.6;
          tx = px + fw.x * 2.6; ty = py - 0.35; tz = pz + fw.z * 2.6;
        } else if (camModo === 2) {          // lateral de arrancada
          // LATERAL: 4,8 m -> 3,4 m e alvo a 0,9 m (antes 2,4): a moto fica no meio do
          // quadro em vez de pequena na ponta.
          gx = px + rv.x * 3.4; gy = py + 0.30; gz = pz + rv.z * 3.4;
          tx = px + fw.x * 0.9; ty = py - 0.10; tz = pz + fw.z * 0.9;
        } else if (camModo === 3) {           // drone (mostra a empinada)
          // DRONE: 7,5 m atras / 5,4 m de altura -> 5,2 / 3,6. Mesma empinada, moto
          // o dobro do tamanho na tela.
          gx = px - fw.x * 5.2; gy = py + 3.6; gz = pz - fw.z * 5.2;
          tx = px + fw.x * 4.2; ty = py - 0.7; tz = pz + fw.z * 4.2;
        } else if (camModo === 4) {           // FRENTE: a moto vem para a camera
          // Plano do rival/da chegada (Plano 4). A camera fica 8,5 m na frente, na
          // altura do peito de quem esta de fora, e olha de volta para a moto — o
          // piloto ainda cabe no quadro a 260 km/h porque o alvo fica 1,5 m atras.
          // FRENTE: 8,5 m -> 6,2 m, alvo volta para -0,9 m (o piloto ocupa mais quadro).
          gx = px + fw.x * 6.2; gy = py + 1.05; gz = pz + fw.z * 6.2;
          tx = px - fw.x * 0.9; ty = py + 0.45; tz = pz - fw.z * 0.9;
        } else if (camModo === 5) {           // CHAO: rente ao asfalto
          // Medido em 23/11 no 1o teste: a 2,4 m atras a moto saiu CORTADA na borda
          // esquerda (a camera de 0,24 s de inercia + 1,5 m de troca de faixa = 32° fora
          // do eixo). Agora fica 5,0 m atras: o mesmo desvio lateral cai para ~17° e a
          // moto cabe no quadro. Altura ~0,4 m: chao passa raspando, moto contra o ceu.
          // CHAO: 5,0 m -> 4,2 m. Nao volta para 2,4 m: no 1o teste a moto saiu cortada
          // na borda (desvio de 1,5 m de faixa + inercia). Alvo a 4,5 m.
          gx = px - fw.x * 4.2 + rv.x * 0.45;
          gy = Math.max(0.18, py - 0.85);
          gz = pz - fw.z * 4.2 + rv.z * 0.45;
          tx = px + fw.x * 4.5; ty = py + 0.15; tz = pz + fw.z * 4.5;
        } else if (camModo === 6) {           // OMBRO: por cima do ombro direito
          // Medido em 23/11: com a camera a 1,22 m ACIMA do olho o alvo caia em
          // ndc y = -2,81 — a moto saia inteira do quadro por baixo. Agora ela fica
          // 2,2 m atras, 0,4 m acima do olho (1,74 m) e olha 6 m a frente na altura
          // do tanque: o piloto ocupa o canto e a moto aparece embaixo no quadro.
          // OMBRO: 3,0 m -> 2,4 m, alvo a 5 m: o piloto ocupa o canto e a moto aparece
          // inteira embaixo no quadro.
          gx = px - fw.x * 2.4 + rv.x * 0.62;
          gy = py + 0.50;
          gz = pz - fw.z * 2.4 + rv.z * 0.62;
          tx = px + fw.x * 5; ty = py - 1.00; tz = pz + fw.z * 5;
        } else {                              // ORBITA: gira devagar em volta
          // 0,00035 rad/ms = uma volta a cada ~18 s. Perto o bastante para ler o corpo
          // do piloto e a frente da moto, longe o bastante para ver a pista junto.
          var ang = (tAbs || 0) * 0.00035;
          var ca = Math.cos(ang), sa = Math.sin(ang);
          gx = px + (fw.x * ca + rv.x * sa) * 3.6;
          gz = pz + (fw.z * ca + rv.z * sa) * 3.6;
          gy = py + 1.25 + Math.sin(ang * 0.5) * 0.22;
          tx = px; ty = py + 0.55; tz = pz;
        }
        // SEM ATRASO NA POSICAO: o atraso agora esta' na guinada (acima). Antes o
        // suavizador aqui era o que afastava a moto em velocidade — a camera ficava
        // parada no mundo enquanto a moto seguia. Com distancia rigida, o alvo tambem
        // e' exato: a moto nao escorrega no quadro.
        if (!camPos) { camPos = { x: gx, y: gy, z: gz }; camTgt = { x: tx, y: ty, z: tz }; }
        camPos.x = gx; camPos.y = gy; camPos.z = gz;
        camTgt.x = tx; camTgt.y = ty; camTgt.z = tz;
        // PLANO A PLANO: o quanto o horizonte deita e o ajuste de campo vem das tabelas
        // CAM_ROLL/CAM_FOV. O CHAO quer campo mais aberto (sente velocidade) e o OMBRO
        // mais fechado (o piloto ocupa o quadro); a ORBITA deita menos porque ela gira e
        // rolagem em cima de giro embola a leitura.
        var rollF = (CAM_ROLL[camModo] === undefined ? 0.22 : CAM_ROLL[camModo]);
        var fovOff = CAM_FOV[camModo] || 0;
        c = { p: camPos, t: camTgt, roll: (c.roll || 0) * rollF,
              fov: (c.fov || 72) - 5 + fovOff, din: dinCam };
      }
    } else { camPos = null; camTgt = null; }

    // INERCIA DE CABECA: a camera persegue a moto com atraso. Sem isso o mundo
    // "cola" no piloto e a aceleracao nao e' sentida (o dono cobrou isso: o
    // referencia tem a cabeca pesando). k = resposta do pescoco, em 1/s.
    var kR = Math.min(1, dt * 4.2), kP = Math.min(1, dt * 3.4), kY = Math.min(1, dt * 7);
    camSm.roll += ((c.roll || 0) - camSm.roll) * kR;

    // empinar: a cabeca acompanha o quadro inclinando o olhar para cima
    var pitchMoto = 0;
    try { pitchMoto = window.MOTO.estado.pitch || 0; } catch (e) {}
    camSm.pitch += (pitchMoto - camSm.pitch) * kP;

    var vel = S.v || 0;
    var fT = Math.min(1, Math.max(0, vel / 72));     // 0..1 a partir de ~260 km/h

    // ---- SENSACAO DE VELOCIDADE (dono, 23/11: "ta faltando") ----------------
    // Antes tudo era fT^2: a 120 km/h (fT=0,46) sobrava 21% do efeito e o dono
    // nao sentia nada. Agora `a` conta a partir de 40 km/h e cresce quase
    // linear: a 120 km/h ja' esta em 0,37; a 200, em 0,73.
    var a = Math.min(1, Math.max(0, (vel - 11) / (72 - 11)));
    var aVel = Math.pow(a, 1.15);                    // curva do rastro

    // vento e motor: tremor cresce com o quadrado da velocidade
    var trem = (aVel * aVel * 0.060 * (0.55 + 0.9 * dinCam)) + (S.pedal > 0.45 ? 0.0040 : 0);
    var t2 = tAbs * 0.001;
    var sac = Math.sin(t2 * 37.1) * trem + Math.sin(t2 * 11.3) * trem * 0.6;

    // CANCELADO (dono, 23/11): "você estragou o balanço". O deslocamento no mundo entrava
    // no suavizador de posição e comia o contra-movimento da cabeça. Aqui NÃO se mexe mais
    // em p/t: a matemática da câmera voltou a ser exatamente a da versão aprovada (bike
    // 49° -> câmera 35°, atraso de 14° = o giro no sentido contrário que o dono gostou).

    S.camera.position.set(
      c.p.x + (Math.random() - 0.5) * trem * 0.5,
      c.p.y + sac,
      c.p.z + (Math.random() - 0.5) * trem
    );
    if (c.t) S.camera.lookAt(c.t.x, c.t.y, c.t.z);
    if (camSm.roll) S.camera.rotateZ(camSm.roll);
    if (camSm.pitch) S.camera.rotateX(-camSm.pitch * 0.42);

    // ---- CAMPO DE VISAO DINAMICO (dono, 23/11 — INVERTIDO) ----------------------
    // O QUE O DONO MEDIU: "quando eu estou em velocidade maxima e coloco o angulo de
    // visao no maximo ai sim parece que eu to muito rapido". O codigo fazia o OPOSTO
    // (fechava o campo: tunel = din*13, ate -13° a 260 km/h) — ou seja, tirava
    // velocidade justamente em cima. Agora a velocidade ABRE o campo, que e' o que
    // vende rapidez: a paralaxe dos postes cresce, o mundo estica na periferia.
    // Escala: din=1 -> +22° a 260 km/h; din=0,49 (padrao do dono) -> +10,8°;
    // din=0 -> campo fixo. O ajuste manual (teclas , e .) continua somando por cima.
    var din = dinCam;
    var abre = din * 22 * Math.pow(fT, 1.25);
    var fov = (c.fov || 72) + abre;
    if (Math.abs(S.camera.fov - fov) > 0.08) { S.camera.fov = fov; S.camera.updateProjectionMatrix(); }
    S.fovAgora = +fov.toFixed(1); S.tunel = +abre.toFixed(1);   // nome mantido: diagnostico
    S.camAgora = c;    // guarda o plano inteiro: olho, rolagem e cabeça (diagnóstico)

    // tremor de chassi/asfalto acompanha o tunel (um sem o outro nao cola)
    S.tremAgora = +trem.toFixed(4);

    // vinheta/linhas de fuga: fecham o centro e escurecem a periferia
    if (S.linhas) S.linhas.style.opacity = (0.10 + aVel * (0.45 + 0.35 * din)).toFixed(3);

    // ---- RASTRO RADIAL, VINHETA E VENTO (dono, 23/11) --------------------------
    // Saiu o `filter: blur()` no canvas inteiro: embaciava a moto e obrigava o
    // Safari a compor o quadro duas vezes. Entra o passe radial da velocidade.js
    // (rastro na direcao da fuga, centro nitido) + vinheta + vento.
    if (window.VEL) {
      try { VEL.set(aVel, vel * 3.6); } catch (eV) {}
    } else if (S.canvas && S._blur !== 'none') {
      S.canvas.style.filter = 'none'; S._blur = 'none';   // sem modulo: nada de blur cego
    }
    S.velAgora = +aVel.toFixed(3);
  }

  // ---------------------------------------------------------------- LACO
  function laco(t) {
    if (!S.aberto) return;
    requestAnimationFrame(laco);
    var dt = S.ultimoFrame ? (t - S.ultimoFrame) / 1000 : 0.016;
    S.ultimoFrame = t;
    dt = Math.max(0, Math.min(0.25, dt));

    S._fn++; S._ft += dt;
    if (S._ft > 0.5) { S.fps = S._fn / S._ft; S._fn = 0; S._ft = 0; }

    // pedal com rampa (sem salto de 0 a 1 no primeiro quadro)
    var alvoGas = gas ? 1 : (S.toque ? 1 : 0);
    // largada: antes do GO o acelerador nao pega
    if (corrida && !corrida.fim && performance.now() < corrida.t0) alvoGas = 0;
    S.pedal += (alvoGas - S.pedal) * Math.min(1, dt * 9);
    S.freio = freando ? 1 : 0;
    // guidon: -1 (esq) .. +1 (dir), com curso de 0,17 s
    var alvoSteer = (guiCmd !== null) ? guiCmd : ((dir ? 1 : 0) - (esq ? 1 : 0));
    steer += (alvoSteer - steer) * Math.min(1, dt * 6);

    // PASSO FIXO (1/120 s): a fisica nao pode andar em camera lenta so porque o
    // aparelho desenha a 10 quadros/s. MEDIDO em 21/11: com dt de quadro a moto
    // fez 7,5 km/h em 3 s de gas (2 quadros/s no navegador do teste).
    // borboleta: o automatico decide a marcha daqui pra baixo, uma vez por quadro
    cambioBorboleta();

    var FIXO = 1 / 120, passos = 0;
    S.acc = (S.acc || 0) + dt;
    while (S.acc >= FIXO && passos < 30) { passoFisica(FIXO); S.acc -= FIXO; passos++; }
    if (passos >= 30) S.acc = 0;
    S._nf = (S._nf || 0) + passos; S._df = (S._df || 0) + passos * FIXO; S._dtu = dt;

    // QUEDA: a fisica marca tombou (passou do ponto de nao volta) ou quedou (deitou).
    // "que trava a moto ali quase nos 90 graus ... e ai o piloto vai aprendendo a
    // encontrar o ponto da empinada na volta da moto pro chao" (dono, 23/11): nao trava,
    // avisa e respawna no centro.
    if (MFst && !S.queda && (MFst.tombou || (MFst.quedou || 0) > 0.001)) {
      S.queda = performance.now();
      try { if (window.HUD && HUD.mensagem) HUD.mensagem('QUEDOU · VOLTANDO PRA PISTA', 'bad', 1400); } catch (e) {}
    }
    if (S.queda && performance.now() - S.queda > 850) respawn();

    rolaMundo(dt);

    // rival (multiplayer) e fim de corrida
    if (rival) setRival(rival);
    if (corrida && !corrida.fim && S.dist >= corrida.dist) {
      corrida.fim = performance.now();
      if (cbFim) { try { cbFim({ et: (corrida.fim - corrida.t0) / 1000, dist: corrida.dist, top: S.vMax }); } catch (e) {} }
    }

    var kmh = S.v * 3.6;
    if (window.MOTO && window.MOTO.estado && window.MOTO.estado.on) {
      try {
        // INÉRCIA DE ROLAGEM (22/11, ordem do dono: "ajustes de suspensão e inércia no
        // modo"). Antes o lean ia do alvo direto para o desenho: a moto saltava de 0° a
        // 46° num quadro e "deitava". Aqui é massa-mola-amortecedor, como no lab
        // (_lab-inercia): ω = 16 rad/s (τ = 2/ω = 125 ms, tempo de uma supersport deitar),
        // ζ = 1,0 (criticamente amortecido → chega sem overshoot). O alvo continua sendo
        // o lean da física (MFst.lean) — a inércia não inventa ângulo, só dá massa.
        var leanAlvo = MFst ? MF.graus(MFst.lean) : 0;
        if (!S.IN) S.IN = { l: leanAlvo, dl: 0, alvo: leanAlvo };
        S.IN.alvo = leanAlvo;
        var wN = 16, zN = 1.0;
        // SUB-PASSO: com dt de quadro normal (16 ms) a integração explícita é estável,
        // mas em quadro lento (dt > 2/ω = 125 ms: aba em segundo plano, GC, headless)
        // ela EXPLODE e a moto passa a oscilar ±limite a cada leitura mesmo com
        // alvo = 0 (medido: lean ±49,2° com alvo 0,01). Integrar em passos de 4 ms
        // mantém ω·h = 0,064 « 2 em qualquer fps.
        var sobra = dt;
        while (sobra > 1e-6) {
          var hI = Math.min(sobra, 0.004); sobra -= hI;
          S.IN.dl += (wN * wN * (leanAlvo - S.IN.l) - 2 * zN * wN * S.IN.dl) * hI;
          S.IN.l += S.IN.dl * hI;
        }
        // TETO = LIMITE FÍSICO DA FICHA, não 55°. MEDIDO antes: a moto desenhava 55° de
        // inclinação (deitada na tela) porque o clamp era arbitrário; o limite real é
        // atan(mu)*0,92 ≈ 47° (moto-fisica.js:248). Acima disso a física já marca queda.
        var muL = (MF && MF.ficha && MF.ficha.mu) ? MF.ficha.mu : 1.02;
        var limL = Math.atan(muL) * 0.92 * 180 / Math.PI;
        if (S.IN.l > limL) { S.IN.l = limL; if (S.IN.dl > 0) S.IN.dl = 0; }
        if (S.IN.l < -limL) { S.IN.l = -limL; if (S.IN.dl < 0) S.IN.dl = 0; }
        // o painel de moto.js e' quem desenha: ele nao tem acesso ao gas/freio daqui
        window.MOTO.estado.freio = freando ? 1 : 0;
        window.MOTO.estado.pedal = S.pedal;
        window.MOTO.tick(dt, {
          kmh: kmh, rpm: S.rpm, gear: S.marcha,
          redline: FICHA.corte, throttle: S.pedal,
          lane: MFst ? MFst.lane : undefined,
          vlat: MFst ? MFst.vlat : undefined,
          psi: MFst ? MFst.psi : undefined,
          lean: S.IN.l
        });
      } catch (eT) { console.warn('[moto] tick', eT); }
      aplicaCamera(dt, t / 1000);
    }

    // HUD: embreagem + marcha (leitura do trem real) e estado do som
    if (S.embBar) {
      // EMBR = ACOPLAMENTO (100% = disco colado no volante, 0% = embreagem puxada).
      // Antes mostrava (1-emb), ou seja o ESCORREGAMENTO: com a embreagem travada
      // o painel dizia "EMBR 0%" e parecia que ela nunca acoplava.
      var acop = Math.round((S.emb === undefined ? 1 : S.emb) * 100);
      S.embBar.style.width = Math.max(2, acop) + '%';
      S.embBar.style.background = acop > 90 ? '#39d353' : (acop > 55 ? '#e3b341' : '#f85149');
      if (S.embTxt) S.embTxt.textContent = 'EMBR ' + acop + '%';
      if (S.marTxt) S.marTxt.textContent = S.marcha + 'a';
    }
    try { desenhaInclinometro(performance.now()); } catch (eI) { console.warn('[moto] inclinometro', eI); }
    if (S.tutSom && S.tut && S.tut.style.display !== 'none') {
      S.tutSom.textContent = 'som: ' + (S.som.estado || '?') +
        (GEN.on ? ' · GENÉRICO ' + GEN.rms.toFixed(3) + ' rms' : '');
      S.tutSom.style.color = (S.som.estado.indexOf('ok') === 0) ? '#7ee787' : '#e0573e';
    }

    tocaSom(dt);
    if (GEN.on) tocaGenerico(dt);     // modelo é o último: se o real não veio, o sintetizado toca
    tentaSom();
    // ESTADO DO SOM AO VIVO: o rotulo antigo ficava congelado ('sem Som') mesmo com o
    // motor tocando. Aqui o HUD diz o que o audio esta fazendo de fato: rms medido no
    // analisador do mestre. Se estiver 0.00 com o motor rodando, o problema e' no aparelho.
    // BOOT AUTO-REPARAVEL: tentaSom() desistia depois de N tentativas e a moto ficava
    // muda para sempre. Aqui o proprio laco pede o boot quando o Som aparece — uma vez.
    if (!S.som.pedido && SND() && SND().carrega) { try { ligaSom(); } catch (eB) {} }
    if (SND() && SND().estado) {
      try {
        var es = SND().estado();
        if (es.rodando) {
          var rr = SND().rms ? SND().rms() : 0;
          S.som.estado = 'ok ' + (es.pela || '') + ' rms ' + (rr || 0).toFixed(3);
        } else if (es.pronto) { S.som.estado = 'motor pronto, ligando audio'; }
        else if (es.falha) { S.som.estado = 'falhou: ' + es.falha; }
        else { S.som.estado = 'subindo motor'; }
      } catch (eS) {}
    }
    // 1x: marca quem projeta sombra (malha gigante so recebe) e passa a
    // mover o frustum do sol junto com a moto
    ligaSombra();
    if (S.alvoSol && S.camera) {
      var cx = S.camera.position.x, cz = S.camera.position.z;
      S.alvoSol.position.set(cx, 0, cz);
      luzDir.position.set(cx - 26, 38, cz + 16);
      S.alvoSol.updateMatrixWorld();
    }
    // RASTRO RADIAL (velocidade.js): com forca 0 isto e' so' renderer.render().
    if (S.renderer && S.scene && S.camera) {
      if (window.VEL) { try { VEL.desenha(S.renderer, S.scene, S.camera); } catch (eVd) { S.renderer.render(S.scene, S.camera); } }
      else S.renderer.render(S.scene, S.camera);
    }
    pintaInfo();
  }

  // ---------------------------------------------------------- SOMBRA (1x)
  // Dado manda: quem projeta sombra e malha de cena; malha gigante (chao, ceu)
  // so recebe, senao o mapa de 36 m vira um borrao.
  function ligaSombra() {
    if (S._sombraLigada) return;
    S._sombraLigada = 1;
    var proj = 0, recv = 0;
    S.scene.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      if (!o.geometry.boundingSphere) { try { o.geometry.computeBoundingSphere(); } catch (e) { } }
      var r = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 0;
      if (r > 60) { o.receiveShadow = true; recv++; return; }
      o.castShadow = true;
      o.receiveShadow = true;
      proj++;
    });
    S.diag = S.diag || {}; S.diag.sombraProj = proj; S.diag.sombraRecv = recv;
    console.log('[moto] sombra ligada: ' + proj + ' projetam, ' + recv + ' so recebem');
  }

  // ---------------------------------------------------------------- HUD EXTRA
  // linha de contexto no topo: modelo, rpm real e estado do som
  var infoEl = null;
  function pintaInfo() {
    if (!infoEl) return;
    // o painel de baixo ja mostra rpm/marcha/dist/max: aqui so' o contexto,
    // senao a tela repete o mesmo numero em dois lugares (print de 21/11)
    infoEl.textContent = 'HAYABUSA 1340 · ROTA 66';
  }

  // ---------------------------------------------------------------- CANVAS
  function criaCanvas() {
    if (S.canvas) return;
    var c = document.createElement('canvas');
    c.id = 'motoCanvas';
    c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:120;display:block;' +
      'touch-action:none;background:#0b0f16';
    document.body.appendChild(c);
    S.canvas = c;

    infoEl = document.createElement('div');
    infoEl.id = 'motoInfo';
    infoEl.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:54px;z-index:126;' +
      'font:700 10px Mono,monospace;letter-spacing:.18em;color:#2b323b;pointer-events:none;' +
      'text-transform:uppercase;text-shadow:0 1px 0 rgba(255,255,255,.55)';
    document.body.appendChild(infoEl);

    // guidon no celular: laterais da tela
    var zl = document.createElement('div'), zr = document.createElement('div');
    var zc = 'position:fixed;top:0;bottom:0;width:34%;z-index:124;touch-action:none;' +
      'background:transparent;display:block';
    zl.style.cssText = zc; zr.style.cssText = zc;
    zl.style.left = '0'; zr.style.right = '0';
    function liga(z, d) {
      z.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        if (window.MOTO && window.MOTO.dirigir) window.MOTO.dirigir(d);
        // S.toque não é mais setado por clique de mouse (só pointerType 'touch').
      });
      z.addEventListener('pointerup', function (e) {
        e.preventDefault();
        if (window.MOTO && window.MOTO.dirigir) window.MOTO.dirigir(0);
      });
      z.addEventListener('pointercancel', function () {
        if (window.MOTO && window.MOTO.dirigir) window.MOTO.dirigir(0);
      });
    }
    liga(zl, -1); liga(zr, 1);
    document.body.appendChild(zl); document.body.appendChild(zr);
    S.zonas = [zl, zr];

    // pedais na tela: de trackpad (ou celular) so com clique nao dava para
    // acelerar nem frear — o comando existia so no teclado
    function pedal(rot, lado, set) {
      var b = document.createElement('div');
      b.setAttribute('role', 'button');
      b.setAttribute('aria-label', rot);
      b.style.cssText = 'position:fixed;bottom:150px;z-index:129;width:84px;height:84px;' +
        'border:1px solid #2a2f38;background:rgba(16,18,23,.86);color:#c9cdd4;border-radius:50%;' +
        'display:none;align-items:center;justify-content:center;cursor:pointer;' +
        'user-select:none;-webkit-user-select:none;touch-action:none;' +
        'font:700 11px Mono,monospace;letter-spacing:.14em;text-transform:uppercase';
      b.style[lado] = '26px';
      b.textContent = rot;
      function aperta(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        set(true); b.style.borderColor = '#e9a63e'; b.style.color = '#e9a63e';
      }
      function solta(e) {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        set(false); b.style.borderColor = '#2a2f38'; b.style.color = '#c9cdd4';
      }
      b.addEventListener('pointerdown', aperta);
      b.addEventListener('pointerup', solta);
      b.addEventListener('pointercancel', solta);
      b.addEventListener('pointerleave', solta);
      document.body.appendChild(b);
      return b;
    }
    S.pedais = [
      pedal('FREIO', 'left', function (v) { freando = v; }),
      pedal('GAS', 'right', function (v) { gas = v; })
    ];
    // ARMA O MODO TOQUE SÓ EM TOQUE DE VERDADE. Medido no print/log de 22/11: no Mac
    // (log `toque: false/0`) um clique de mouse na lateral caía na zona do guidon,
    // marcava S.toque=true e a moto ganhava FREIO/GAS gigantes por cima do canvas —
    // porque abre() mostrava os pedais para todo mundo. Agora: pointerType 'touch' arma.
    if (!S.armaToque) {
      S.armaToque = true;
      window.addEventListener('pointerdown', function (e) {
        if (e && e.pointerType === 'touch' && !S.toque) {
          S.toque = true;
          if (S.aberto) {
            (S.zonas || []).forEach(function (z) { z.style.display = 'block'; });
            (S.pedais || []).forEach(function (b) { b.style.display = 'flex'; });
          }
        }
      }, { passive: true, capture: true });
    }
    montaUIgamer();
    montaInclinometro();

    // SENSACAO DE VELOCIDADE: desfoque nas bordas + vinheta que abrem com a
    // velocidade. backdrop-filter e' GPU e nao entra no loop do three.js.
    if (!S.linhas) {
      var lv = document.createElement('div');
      lv.setAttribute('aria-hidden', 'true');
      lv.style.cssText = 'position:fixed;inset:0;z-index:126;pointer-events:none;display:none;opacity:0;' +
        'background:radial-gradient(ellipse at center,rgba(0,0,0,0) 26%,rgba(12,9,4,.55) 92%);' +
        '-webkit-mask-image:radial-gradient(ellipse at center,transparent 28%,#000 80%);' +
        'mask-image:radial-gradient(ellipse at center,transparent 28%,#000 80%);';
      document.body.appendChild(lv);
      S.linhas = lv;
    }

    window.addEventListener('resize', resize);
    window.addEventListener('keydown', function (e) { tecla(e, true); }, true);
    window.addEventListener('keyup', function (e) { tecla(e, false); }, true);

    // ------------------------------------------------- ACELERADOR TRAVADO
    // DONO (23/11): "aqui eu apertei alguma coisa que travou o acelerador, nao sei o que foi".
    // MEDIDO no codigo: o modo moto nao tinha UM listener de blur/visibilitychange — quem
    // solta o gas e' o keyup. Se a janela perde o foco com a seta apertada (Cmd+Tab, clique
    // no menu do macOS, troca de aba, dialogo do Safari, sai da tela cheia), o keyup NUNCA
    // chega e `gas` fica latched em true: a moto acelera sozinha sem tecla nenhuma, e o
    // jogador jura que "travou o acelerador". O jogo de carro ja' tinha isso desde sempre
    // (jogo.js:2123, addEventListener('blur', teclasGas = 0)); o modo moto ficou sem.
    // Aqui solta TUDO que e' estado de tecla, e tambem desarma o visual dos pedais.
    window.soltaTudoMoto = soltaTudo;
    window.addEventListener('blur', soltaTudo);
    window.addEventListener('pagehide', soltaTudo);
    document.addEventListener('visibilitychange', function () { if (document.hidden) soltaTudo(); });
  }

  function soltaTudo() {
    gas = false; freando = false; esq = false; dir = false;
    corpoTras = false; corpoFrente = false; trocaQ = 0;
    if (S.pedais) {
      for (var i = 0; i < S.pedais.length; i++) {
        S.pedais[i].style.borderColor = '#2a2f38';
        S.pedais[i].style.color = '#c9cdd4';
      }
    }
    try { if (window.BRIGA && BRIGA.nitro) BRIGA.nitro(false); } catch (e) {}
  }

  function resize() {
    if (!S.renderer || !S.canvas) return;
    var w = window.innerWidth, h = window.innerHeight;
    S.renderer.setSize(w, h, false);
    S.camera.aspect = w / Math.max(1, h);
    S.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- ABRIR
  // O 3D do v4 carrega SOB DEMANDA (carrega-jogo.js). Se o dono tocar MOTO antes
  // do jogo abrir, o THREE ainda nao existe: pede o carregamento e espera.
  // A DICA DO RODAPE E' DO ARRANCADA DE CARRO (hud.js:258): no modo moto ela mentia —
  // mandava apertar ESPACO e trocar marcha com as setas. O dono acelera/freia nas setas
  // e troca marcha em Q/E desde 23/11. Aqui a dica passa a dizer os controles da moto e
  // volta ao texto do carro quando ele sai do modo.
  var DICA_CARRO = 'ESPAÇO acelera \u00b7 \u2191 \u2193 troca de marcha \u00b7 N nitro \u00b7 C c\u00e2mera \u00b7 ESC pausa';
  var DICA_MOTO = '\u2191 acelera \u00b7 \u2193 freia \u00b7 Q desce \u00b7 SHIFT/E sobe (borboleta) \u00b7 X Z corpo \u00b7 N nitro \u00b7 C c\u00e2mera';
  function dicaMoto(on) {
    var el = document.querySelector('.hud-dica');
    if (el) el.textContent = on ? DICA_MOTO : DICA_CARRO;
  }

  function abre() {
    if (S.aberto) return true;
    if (!window.THREE) {
      if (!S.pedindo) {
        S.pedindo = true;
        criaCanvas();
        if (infoEl) { infoEl.style.display = 'block'; infoEl.textContent = 'carregando motor 3d...'; }
        try { if (window.Jogo && window.Jogo.carrega) window.Jogo.carrega(); } catch (eC) {}
        var t0 = Date.now();
        var espera = function () {
          if (window.THREE) { S.pedindo = false; abre(); return; }
          if (Date.now() - t0 > 20000) {
            S.pedindo = false;
            if (infoEl) infoEl.textContent = '3d nao carregou — abra o jogo primeiro';
            return;
          }
          setTimeout(espera, 150);
        };
        setTimeout(espera, 150);
      }
      return false;
    }
    if (!window.MOTO || !window.MOTO.init) { console.warn('[moto] moto.js nao carregou'); return false; }
    criaCanvas();
    if (!S.scene) criaCena();
    soltaTudo();                 // entra sem tecla presa da sessao anterior
    S.aberto = true; S.pronto = true;
    window.__MOTO_ATIVO = true;   // jogo.js larga o Som e o render enquanto a moto roda
    S.v = 0; S.rpm = FICHA.lenta; S.marcha = 1; S.dist = 0; S.vMax = 0;
    S.lean = 0; S.pitch = 0; S.pedal = 0; S.freio = 0; S.ultimoFrame = 0;
    window.MOTO.ativar(true);
    S.canvas.style.display = 'block';
    if (infoEl) infoEl.style.display = 'block';
    if (S.toque) {          // só em toque real (ver armaToque no criaCanvas)
      (S.zonas || []).forEach(function (z) { z.style.display = 'block'; });
      (S.pedais || []).forEach(function (b) { b.style.display = 'flex'; });
    }
    mostraUI(true);
    dicaMoto(true);
    setTimeout(function () { if (S.aberto) dicaMoto(true); }, 800);  // hud.js pode montar depois
    if (S.linhas) S.linhas.style.display = 'block';
    trocaCam(camModo);      // já com S.aberto = true: os slides do POV aparecem se o plano for o piloto
    resize();
    ligaSom();
    pintaBotao();
    requestAnimationFrame(laco);
    return true;
  }

  function fecha() {
    if (!S.aberto) return false;
    S.aberto = false;
    window.__MOTO_ATIVO = false;
    if (window.MOTO && window.MOTO.ativar) window.MOTO.ativar(false);
    if (S.canvas) S.canvas.style.display = 'none';
    if (infoEl) infoEl.style.display = 'none';
    (S.zonas || []).forEach(function (z) { z.style.display = 'none'; });
    (S.pedais || []).forEach(function (b) { b.style.display = 'none'; });
    mostraUI(false);
    dicaMoto(false);
    if (S.linhas) { S.linhas.style.display = 'none'; S.linhas.style.opacity = 0; }
    // SAIR DA MOTO SOLTA TUDO (nao so' gas/freio): se o jogador sair com a seta apertada,
    // `tecla()` para de rodar (S.aberto=false) e o estado ficaria latched para a proxima
    // entrada. Mesmo motivo do blur — ver soltaTudo().
    soltaTudo();
    try { if (SND() && SND().silencia) SND().silencia(); } catch (e) {}
    pintaBotao();
    return true;
  }

  // ---------------------------------------------------------------- BOTAO
  function pintaBotao() {
    if (!btnEl) {
      btnEl = document.createElement('div');
      btnEl.id = 'motoBtn';
      btnEl.setAttribute('role', 'button');
      btnEl.setAttribute('tabindex', '0');
      btnEl.setAttribute('aria-label', 'Modo moto');
      btnEl.style.cssText = 'position:fixed;right:14px;top:14px;z-index:130;padding:10px 16px;' +
        'border:1px solid #2a2f38;background:rgba(16,18,23,.92);color:#c9cdd4;border-radius:3px;' +
        'cursor:pointer;font:700 11px Mono,monospace;letter-spacing:.16em;text-transform:uppercase;' +
        'user-select:none;-webkit-user-select:none';
      btnEl.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (S.aberto) fecha(); else abre();
      });
      document.body.appendChild(btnEl);
    }
    btnEl.textContent = S.aberto ? 'SAIR DA MOTO' : 'MODO MOTO';
    btnEl.style.borderColor = S.aberto ? '#e9a63e' : '#2a2f38';
    btnEl.style.color = S.aberto ? '#e9a63e' : '#c9cdd4';
  }

  // ---------------------------------------------------------------- ONLINE
  // O rival NAO tem fisica nossa: a posicao vem do servidor /rt (bancada-online).
  // Ele e' desenhado como moto fantasma no eixo x, na mesma formula do mundo:
  // delta = (dist do rival) - (minha dist). + = na frente, - = atras.
  var ghost = null, rival = null, corrida = null, cbFim = null;
  function criaGhost() {
    if (ghost || !S.scene) return ghost;
    var T2 = window.THREE, g = new T2.Group();
    var mC = new T2.MeshStandardMaterial({ color: 0x2f6bd8, roughness: 0.45, metalness: 0.25 });
    var corpo = new T2.Mesh(new T2.BoxGeometry(1.78, 0.66, 0.52), mC);
    corpo.position.y = 0.78; g.add(corpo);
    var piloto = new T2.Mesh(new T2.BoxGeometry(0.46, 0.64, 0.44),
      new T2.MeshStandardMaterial({ color: 0x14171c, roughness: 0.8 }));
    piloto.position.set(-0.08, 1.32, 0); g.add(piloto);
    var mR = new T2.MeshStandardMaterial({ color: 0x0d0f12, roughness: 0.9 });
    [-0.62, 0.62].forEach(function (dx) {
      var roda = new T2.Mesh(new T2.CylinderGeometry(0.32, 0.32, 0.16, 14), mR);
      roda.rotation.x = Math.PI / 2; roda.position.set(dx, 0.32, 0); g.add(roda);
    });
    g.visible = false;
    S.scene.add(g); ghost = g;
    return g;
  }

  function setRival(r) {
    rival = r ? { dist: Number(r.dist) || 0, kmh: Number(r.kmh) || 0 } : null;
    var g = criaGhost(); if (!g) return;
    if (!rival) { g.visible = false; return; }
    var d = rival.dist - S.dist;
    // Se o rival estiver em cima da camera (empate ou quase), a caixa do fantasma
    // engole a tela e vira um paredao preto: some com ele nessa faixa.
    var colado = Math.abs(d) < 5;
    g.visible = !colado && d > -50 && d < 420;
    g.position.set(Math.max(-50, Math.min(420, d)), 0, 0);
  }

  function entraCorrida(dist, startAt) {
    // o servidor manda startAt em epoch (Date.now()); o navegador conta por
    // performance.now(). Converter, senao a largada fica a 1,7 milhao de segundos.
    var st = Number(startAt) || 0;
    var t0;
    if (st > 1e12) t0 = performance.now() + (st - Date.now());
    else t0 = st > 0 ? st : performance.now() + 3000;
    corrida = { dist: Number(dist) || 1609, t0: t0, fim: 0 };
    S.dist = 0; S.v = 0; S.vMax = 0; S.rpm = FICHA.lenta; S.marcha = 1; S.acc = 0;
    rival = null;
    return corrida;
  }

  // ---------------------------------------------------------------- API
  function estado() {
    return {
      aberto: S.aberto, kmh: +(S.v * 3.6).toFixed(1), rpm: Math.round(S.rpm),
      marcha: S.marcha, emb: +(S.emb === undefined ? -1 : S.emb).toFixed(3), puxada: embPuxada, modoEmb: (S.emb === undefined ? 'off' : 'manual'), slipEmb: +(S.slipFis || 0).toFixed(2), dist: +S.dist.toFixed(1), vMax: +S.vMax.toFixed(1),
      leanF: S.IN ? +S.IN.l.toFixed(2) : null, leanAlvo: S.IN ? +S.IN.alvo.toFixed(2) : null,
      pedal: +S.pedal.toFixed(2), lean: window.MOTO ? +(window.MOTO.estado.lean || 0).toFixed(3) : 0,
      pitch: window.MOTO ? +(window.MOTO.estado.pitch || 0).toFixed(3) : 0,
      queda: window.MOTO ? window.MOTO.estado.queda : 0,
      fps: +S.fps.toFixed(1), som: S.som.estado, somPela: S.som.pela,
      dbg: { calls: S.renderer && S.renderer.info ? S.renderer.info.render.calls : -1, smap: !!(luzDir && luzDir.shadow && luzDir.shadow.map), quadros: S._nf || 0, somaDt: +(S._df || 0).toFixed(2), dtUltimo: +(S._dtu || 0).toFixed(4), hdr: (S.diag||{}).hdr, sombraProj: (S.diag||{}).sombraProj, sombraRecv: (S.diag||{}).sombraRecv, tm: S.renderer && S.renderer.toneMapping, exp: S.renderer && S.renderer.toneMappingExposure },
      ficha: FICHA, derivados: { rTras: +R_TRAS.toFixed(4), rFrente: +R_FRENTE.toFixed(4),
                                 finalTotal: +FINAL_TOTAL.toFixed(3), massa: MASSA },
      rival: rival ? { dist: +rival.dist.toFixed(1), kmh: rival.kmh } : null,
      corrida: corrida ? { dist: corrida.dist, faltam: +Math.max(0, corrida.dist - S.dist).toFixed(1),
                           andando: !corrida.fim && performance.now() >= corrida.t0,
                           et: corrida.fim ? +((corrida.fim - corrida.t0) / 1000).toFixed(2) : null } : null,
      conta: corrida && !corrida.fim ? Math.max(0, (corrida.t0 - performance.now()) / 1000) : 0
    };
  }

  window.addEventListener('load', function () { try { pintaBotao(); } catch (e) {} });

  return {
    abre: abre, fecha: fecha, estado: estado, ficha: FICHA,
    gas: function (on) { gas = !!on; },
    // guidon por API (-1 esq .. +1 dir): teste e direcao por toque
    guidon: function (v) { guiCmd = (v === null || v === undefined) ? null : Math.max(-1, Math.min(1, v)); },
    lane: function () { return MFst ? { lane: MFst.lane, vlat: MFst.vlat, lean: MF.graus(MFst.lean), psi: MFst.psi, bat: MFst.avisos, kmh: MFst.v * 3.6, sF: +MFst.sF.toFixed(4), sT: +MFst.sT.toFixed(4), pitchSusp: +MFst.pitchSusp.toFixed(4), empina: +(MFst.theta || 0).toFixed(3), nF: Math.round(MFst.nF), nR: Math.round(MFst.nR) } : null; },
    // CÂMERA (diagnóstico, 23/11): campo de visão efetivo, quanto o túnel já fechou,
    // tremor, desfoque e vinheta. É a prova de que o dinâmico responde à velocidade.
    // POSICAO DA CAMERA EM MUNDO (diagnostico 23/11): mostra onde a camera esta e
    // para onde olha, ao lado de onde a moto esta. Prova "a moto saiu do quadro".
    cameraWorld: function () {
      var cp = new T.Vector3(); S.camera.getWorldPosition(cp);
      var d = new T.Vector3(); S.camera.getWorldDirection(d);
      var m = new T.Vector3(); try { window.MOTO.corpoWorld(m); } catch (e) {}
      return { cam: camModo, pos: cp.toArray().map(function (v) { return +v.toFixed(2); }),
               dir: d.toArray().map(function (v) { return +v.toFixed(2); }),
               moto: m.toArray().map(function (v) { return +v.toFixed(2); }) };
    },
    camInfo: function () {
      return {
        fov: S.fovAgora === undefined ? null : S.fovAgora,
        tunel: S.tunel === undefined ? 0 : S.tunel,
        trem: S.tremAgora === undefined ? 0 : S.tremAgora,
        blur: S.blurAgora === undefined ? 0 : S.blurAgora,
        vinheta: S.linhas ? +(S.linhas.style.opacity || 0) : null,
        din: window.MOTO && window.MOTO.pov ? window.MOTO.pov().din : null,
        cam: camModo,
        // cabeça e rolagem: prova de que o piloto deita em alta e de que a câmera
        // acompanha a inclinação sem deixar a moto sair do quadro.
        olhoY: S.camAgora ? S.camAgora.olhoY : null,
        leanCam: S.camAgora ? S.camAgora.leanCam : null,
        roll: S.camAgora ? +(S.camAgora.roll * 180 / Math.PI).toFixed(1) : null
      };
    },
    freio: function (on) { freando = !!on; },
    // FÍSICA CRUA (diagnóstico): o estado inteiro do módulo, sem filtro do HUD.
    // É o que separa "a embreagem não acopla" de "o HUD mostra outro número".
    fisica: function () {
      if (!MFst) return null;
      return { we: +MFst.we.toFixed(2), w: +MFst.w.toFixed(2), rpm: +MF.rpm(MFst).toFixed(0),
               marcha: MFst.marcha, emb: +MFst.emb.toFixed(3), trocaT: +MFst.trocaT.toFixed(3),
               slipClutch: +(MFst.slipClutch || 0).toFixed(2), slipPneu: +(MFst.slip || 0).toFixed(2),
               travada: !!MFst.travada, noCorte: !!MFst.noCorte, cortando: !!MFst.cortando,
               kmh: +(MFst.v * 3.6).toFixed(1), fx: Math.round(MFst.fx || 0), nR: Math.round(MFst.nR || 0),
               yaw: +(MFst.psi || 0).toFixed(3), lane: +(MFst.lane || 0).toFixed(2),
               // empinada (23/11): theta em rad, puxar 0..1 (corpo do piloto) e a forca
               // que o motor pede no eixo — os tres numeros que explicam o wheelie
               theta: +(MFst.theta || 0).toFixed(4), puxar: +(MFst.puxar || 0).toFixed(2),
               fMotor: Math.round(MFst.fMotor || 0), assist: MFst.assist !== false,
               sF: +MFst.sF.toFixed(4), sT: +MFst.sT.toFixed(4), pitchSusp: +(MFst.pitchSusp || 0).toFixed(4),
               quedou: +(MFst.quedou || 0).toFixed(2), aviso: MFst.aviso || null,
               chamadas: MFst.__chamadas || 0, erro: window.__ERROFIS || null,
               micro: MFst.__microN || 0, erroMicro: MFst.__erroMicro || null };
    },
    // multiplayer (servidor /rt): posicao do rival e largada
    setRival: setRival,
    // DIAGNÓSTICO DO SOM: qual motor está tocando de fato (real x genérico) e o RMS medido
    somGenerico: function () {
      return { on: GEN.on, rms: GEN.rms, freq: GEN.freq, estado: S.som.estado,
               gen: S.som.gen || null, ctx: GEN.ctx ? GEN.ctx.state : null,
               toque: !!S.toque, tentou: GEN.tentou };
    },
    ligaGenericoAgora: function () { GEN.forcado = true; return ligaGenerico(); },
    desligaGenericoAgora: function () { GEN.forcado = false; desligaGenerico(); },
    // diagnostico: cena e camera para inspecao (nao muda nada no jogo)
    cena: function () { return S.scene; },
    camera: function () { return S.camera; },
    // INERCIA DA CAMERA EXTERNA (dono, 23/11): prova que o plano externo usa 20% de
    // peso (0,24 s) e que o POV usa o piso de 5% (0,06 s) em alta.
    camExt: function () {
      return { peso: 0.20, atraso: +(S.tauExt || 0).toFixed(2), camModo: camModo,
               pov: window.MOTO && window.MOTO.pov ? window.MOTO.pov() : null,
               pesoPov: window.MOTO && window.MOTO.pesoCam ? window.MOTO.pesoCam() : null };
    },
    // CÂMERA POR NÚMERO (dono, 23/11: "coloca mais modos de cameras nos numeros"):
    // sem argumento devolve o plano atual e a lista; com 1..8 escolhe o plano.
    // Serve para o dono mandar por número e para provar cada plano no navegador.
    camPlano: function (n) {
      if (n === undefined || n === null) {
        return { modo: camModo + 1, nome: CAM_NOMES[camModo], total: CAM_NOMES.length, nomes: CAM_NOMES };
      }
      trocaCam(n - 1);
      return { modo: camModo + 1, nome: CAM_NOMES[camModo], total: CAM_NOMES.length };
    },
    // DIAGNOSTICO DO MUNDO (23/11): prova que o cenario anda com a velocidade. `desloc`
    // e' a distancia percorrida pelo mundo; baliza/mourão/poste precisam andar junto.
    mundo: function () {
      var b = S.balizas || {}, r = (S.rola && S.rola[0]) || null, i0 = null;
      try {
        var k = S.inst ? Object.keys(S.inst)[0] : null;
        i0 = k && S.inst[k] ? { x: +S.inst[k].dados[0].x.toFixed(2), n: S.inst[k].n,
                                span: +S.inst[k].span.toFixed(0) } : null;
      } catch (e) {}
      return {
        v: +S.v.toFixed(2), kmh: +(S.v * 3.6).toFixed(0), desloc: +desloc.toFixed(2),
        balX: b.g ? +b.g.position.x.toFixed(2) : null,
        rola: r ? { x: +r.o.position.x.toFixed(2), span: r.span } : null,
        inst0: i0, foraPista: +(S.foraPista || 0).toFixed(2), tremor: +(S.tremor || 0).toFixed(2)
      };
    },
    // ---- TESTE (o dono pede numero, nao "confia") ----------------------------
    pontoEmpinada: function () { return pontoGraus(); },
    // APOIO: liga/desliga a roda de apoio de aprendizado (trava de 80 graus).
    // MOTO4.apoio(false) = fisica pura: a moto passa de 24 e tomba em ~1,4 s.
    apoio: function (on) { S.wheelieCtl = (on === undefined) ? !(S.wheelieCtl !== false) : !!on; return S.wheelieCtl !== false; },
    apoioLigado: function () { return S.wheelieCtl !== false; },
    // PROVA DO ACELERADOR: o dono pede numero. Le o estado cru das teclas. Depois de um
    // blur/visibilitychange tem que voltar {gas:false}. Ver /tmp/prova_gas.js.
    comandos: function () { return { gas: gas, freio: freando, esq: esq, dir: dir, corpoTras: corpoTras, aberto: !!S.aberto }; },
    empinada: function () { return { on: EMP.on, m: +EMP.m.toFixed(1), melhor: +EMP.melhor.toFixed(1), x2: EMP.x2 }; },
    inclinometro: function () {
      var st = MFst || {};
      return { ang: +(st.theta ? st.theta * 180 / Math.PI : 0).toFixed(1),
               angP: +(st.thetaP ? st.thetaP : 0).toFixed(2),
               ponto: pontoGraus(), tombou: st.tombou ? 1 : 0, queda: S.queda ? 1 : 0,
               rival: (window.BRIGA && BRIGA.rival) ? BRIGA.rival.length : -1 };
    },
    forcaQueda: function () { if (MFst) { MFst.theta = 1.30; MFst.tombou = 1; } return 'ok'; },
    entraCorrida: entraCorrida,
    saiCorrida: function () { corrida = null; rival = null; setRival(null); },
    aoFim: function (cb) { cbFim = cb; },
    // SIMULACAO DO CAMBIO (dono, 23/11: "marchas não estão voltando sozinhas").
    // Roda a MESMA ordem do laco(): cambioBorboleta 1x por quadro de 1/60 s + 2 sub-passos
    // de 1/120 s, so' que com relogio VIRTUAL. Sem isso o resultado depende do rAF: em aba
    // de segundo plano o laco congela e o teste mentiria "cambio morto".
    // Programa: [[segundos, gas, freio], ...]. Ex.: cambioSim([[8,1,0],[10,0,1]]).
    cambioSim: function (programa, zerar) {
      var prog = programa || [[8, 1, 0], [10, 0, 1]];
      var st = MFst;
      if (!st) return { erro: 'sem modulo de fisica' };
      if (zerar) {
        var novo = MF.cria();
        for (var kk in novo) { try { st[kk] = novo[kk]; } catch (e) {} }
        S.v = 0; S.marcha = 1; S.pedal = 0; S.freio = 0; S.theta = 0; S.rpm = FICHA.lenta;
        trocaQ = 0; trocaArmada = true; trocaArmadaT = -1e9; borboletaT = -1e9;
      }
      var real = agoraMs, tV = 0, dtq = 1 / 60;
      agoraMs = function () { return tV * 1000; };
      var tl = [], trocas = [], ant = st.marcha, d0 = st.dist || 0, parou = null;
      st.tombou = 0; st.quedou = 0;
      try {
        for (var pi = 0; pi < prog.length; pi++) {
          var dur = prog[pi][0], g = prog[pi][1], f = prog[pi][2] || 0;
          var nq = Math.round(dur / dtq);
          for (var i = 0; i < nq; i++) {
            S.pedal += (g - S.pedal) * Math.min(1, dtq * 9);   // mesma rampa do laco()
            S.freio = f;
            cambioBorboleta();
            passoFisica(1 / 120); passoFisica(1 / 120);
            tV += dtq;
            if (st.marcha !== ant) {
              trocas.push([+tV.toFixed(2), ant + '>' + st.marcha, cambioAuto]);
              ant = st.marcha;
            }
            if (i % 6 === 0) tl.push([+tV.toFixed(1), +(S.v * 3.6).toFixed(0), S.marcha,
                                      Math.round(S.rpm), +(S.emb === undefined ? -1 : S.emb).toFixed(2)]);
            if (st.tombou) { parou = 'tombou'; break; }
          }
          if (parou) break;
        }
      } finally {
        agoraMs = real; S.pedal = 0; S.freio = 0;
      }
      return { trocas: trocas, linhas: tl, parou: parou,
               fim: { kmh: +(S.v * 3.6).toFixed(0), marcha: S.marcha, rpm: Math.round(S.rpm),
                      emb: +(S.emb === undefined ? -1 : S.emb).toFixed(2), m: +(st.dist - d0).toFixed(0) },
               errofis: window.__ERROFIS };
    },
    // prova de que os portoes de tempo voltaram ao relogio real depois do teste
    relogio: function () { return agoraMs === null ? 'nulo' : (agoraMs.toString().indexOf('performance') >= 0 ? 'real' : 'virtual'); },
    // teste: roda a fisica N segundos com gas fixo, sem depender do relogio do navegador
    simula: function (seg, comGas) {
      var dt = 1 / 120, n = Math.round((seg || 1) / dt);
      var antes = { pedal: S.pedal };
      for (var i = 0; i < n; i++) {
        S.pedal = (comGas === false ? 0 : 1);
        passoFisica(dt);
      }
      S.pedal = antes.pedal;
      return estado();
    }
  };
})();
