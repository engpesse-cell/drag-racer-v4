/* ==========================================================================
   MOTO — modo moto do DRAG RACER (Suzuki GSX1300R Hayabusa, 3a geracao)
   --------------------------------------------------------------------------
   Tudo aqui e medido, nao estimado. Fonte dos numeros: Suzuki Digital Library
   (globalsuzuki.com, 2021 Hayabusa GSX1300R) + folheto oficial SUZUKI
   "Hayabusa 2021" (99999-A0021-221, fev/2021).

   O som NAO e gravacao: e o mesmo motor_sim do jogo rodando o .mr
   engines/atg-video-1/04_hayabusa.mr — que tem bore 81 mm / stroke 65 mm,
   exatamente a geometria do motor real. Giro, escape e ruido saem da fisica.

   Pecas separadas com pivo proprio: roda dianteira, roda traseira, garfo,
   guidonete, carenagem, tanque, banco/rabeta, motor, balanca, piloto.
   Sem isso nao existe roda que gira nem guidon que esterca.
   ========================================================================== */
window.MOTO = (function () {
  'use strict';

  // ---------------------------------------------------------------- DADOS REAIS
  // Suzuki GSX1300R Hayabusa (MY2021+), unidade SI
  var DADOS = {
    fonte: 'Suzuki Digital Library + folheto oficial 99999-A0021-221 (fev/2021)',
    motor: { tipo: '4 tempos, 4 cilindros em linha, DOHC, 16v, liquido', cc: 1340 },
    bore: 0.081, stroke: 0.065, curso: 0.065, taxa: 12.5,
    potenciaKw: 138, potenciaCv: 188, potenciaRpm: 9700,
    torqueNm: 149, torqueRpm: 7000, corte: 11000,
    comprimento: 2.180, largura: 0.735, altura: 1.165,
    entreEixos: 1.480, alturaSelim: 0.800, vaoLivre: 0.125,
    rakeGraus: 23, trail: 0.090,
    pesoMolhado: 264, tanque: 20.0,
    pneuFrente: '120/70ZR17', pneuTras: '190/50ZR17',
    relacoes: [2.615, 1.937, 1.526, 1.285, 1.136, 1.043],
    reducaoPrimaria: 1.596, relacaoFinal: 18 / 43
  };

  // ------------------------------------------------------------ DERIVADOS MEDIDOS
  // raio = (aro + 2 * flanco) / 2 ; aro 17" = 431.8 mm
  var ARO17 = 0.4318;
  var DER = {
    rFrente: (ARO17 + 2 * (0.120 * 0.70)) / 2,      // 0,2999 m
    rTras: (ARO17 + 2 * (0.190 * 0.50)) / 2,        // 0,3109 m
    largPneuFrente: 0.120,
    largPneuTras: 0.190,
    finalTotal: DADOS.reducaoPrimaria * DADOS.relacaoFinal,   // 3,813
    rpmPorKmh: 0,
    kmhNoCorte6: 0,
    limiteInclinacao: 46,      // grau — atan(mu), mu ~= 1,0 em pneu esportivo seco
    mi: 1.0,
    // LIMITE DA PISTA (23/11, corrigido): o asfalto mede 16 m (borda em 8,0 do eixo) e o
    // acostamento de cascalho vai ate 11,2. O 26 de antes nao era "canteiro aberto": era
    // o dono cruzando o cascalho inteiro e andando no deserto a 155 km/h sem nenhuma
    // consequencia (video de 23/11, 11h18). Agora a moto pode pisar no cascalho (8,0 a
    // 11,0, com arrasto de terra) e a 11,0 ela bate — mesma murreta da fisica.
    meiaPista: 10.9
  };
  // velocidade teorica no corte em 6a: rpm / (primaria * 6a * final)
  (function () {
    var rel = DADOS.reducaoPrimaria * DADOS.relacoes[5] * DADOS.relacaoFinal;
    var rodaRpm = DADOS.corte / rel;
    DER.kmhNoCorte6 = rodaRpm / 60 * 2 * Math.PI * DER.rTras * 3.6;
    DER.rpmPorKmh = DADOS.corte / DER.kmhNoCorte6;
  })();

  // ---------------------------------------------------------------- ESTADO
  var S = {
    on: false, three: null, scene: null,
    g: null, parts: {}, corpo: null, piloto: null, camPOV: null,
    lean: 0, leanT: 0, vlat: 0, lane: 0, pitch: 0, dist: 0,
    trav: [], rivais: [], queda: 0, bati: 0, bt: 0,
    hud: null, avisos: [], melhorDist: 0, ativo: false,
    ultimoKmh: 0, rpmAnterior: 0, vib: 0, freio: 0
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function mat(c, m, r, extra) {
    var o = { color: c, metalness: m, roughness: r, envMapIntensity: 1.15 };
    if (extra) for (var k in extra) o[k] = extra[k];
    return new THREE.MeshStandardMaterial(o);
  }

  var M = null;
  function materiais() {
    M = {
      pintura: mat(0x0d0f13, 0.55, 0.26),
      ouro: mat(0xb08b2e, 0.92, 0.28),
      metal: mat(0x9299a2, 0.95, 0.32),
      escuro: mat(0x1c1f24, 0.7, 0.55),
      borracha: mat(0x090a0c, 0.05, 0.95),
      vidro: new THREE.MeshStandardMaterial({ color: 0x2b3542, metalness: 0.2,
        roughness: 0.08, transparent: true, opacity: 0.42, side: THREE.DoubleSide }),
      couro: mat(0x14141a, 0.15, 0.85),
      led: new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffe9b0,
        emissiveIntensity: 2.2, roughness: 0.4 }),
      lanterna: new THREE.MeshStandardMaterial({ color: 0x8a0d0d, emissive: 0xd21b1b,
        emissiveIntensity: 1.6, roughness: 0.5 })
    };
  }

  // ---------------------------------------------------------------- RODA
  function roda(raio, larg, matRim) {
    var g = new THREE.Group();
    var pneu = new THREE.Mesh(new THREE.TorusGeometry(raio - larg * 0.34, larg * 0.34, 12, 32), M.borracha);
    pneu.castShadow = true;
    g.add(pneu);
    // aro
    var aro = new THREE.Mesh(new THREE.CylinderGeometry(raio - larg * 0.34, raio - larg * 0.34, larg * 0.72, 26), matRim);
    aro.rotation.x = Math.PI / 2;
    g.add(aro);
    // 7 raios (a Hayabusa 2021 usa roda de 7 raios)
    for (var i = 0; i < 7; i++) {
      var sp = new THREE.Mesh(new THREE.BoxGeometry(raio * 1.55, raio * 0.10, larg * 0.30), matRim);
      sp.rotation.z = (i / 7) * Math.PI * 2;
      g.add(sp);
    }
    // disco de freio
    var disco = new THREE.Mesh(new THREE.CylinderGeometry(raio * 0.62, raio * 0.62, 0.008, 24), M.metal);
    disco.rotation.x = Math.PI / 2;
    disco.position.z = larg * 0.5;
    g.add(disco);
    return g;
  }

  // ---------------------------------------------------------------- PILOTO
  // BONECO DO PILOTO (dono, 23/11: print do boneco em "caixas" em cima da moto). O
  // anterior era tronco em CAIXA, ombros em CAIXA, corcunda em bola e pernas em dois
  // blocos retos: de perto lia como amontoado de paralelepipedos, nao como gente.
  // Agora todo membro e' um CILINDRO CONICO entre duas juntas, com esfera em ombro,
  // cotovelo, punho e joelho: ~26 pecas de 8-12 lados (o mesmo custo de antes, nada de
  // GLB de gente) e silhueta de piloto de esportiva — tronco inclinado, cotovelos
  // abertos para fora do tanque, joelho encostado na carenagem.
  function osso(a, b, rA, rB, material, lados) {
    var d = new THREE.Vector3().subVectors(b, a);
    var len = Math.max(0.01, d.length());
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rA, rB, len, lados || 10), material);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return m;
  }
  function bola(p, r, material, sx, sy, sz) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), material);
    m.position.copy(p);
    if (sx !== undefined) m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    return m;
  }

  // ============================================================ PILOTO DE VERDADE (GLB)
  // O PILOTO DE CODIGO E' CAIXA (dono, 23/11 17:01: "o piloto em cima ta bem zoado" —
  // 13 primitivas soltas flutuando sobre a carenagem real da Hayabusa). Bloco de
  // primitiva nao vira pessoa: por isso o piloto passa a ser MALHA DE VERDADE
  // (models/piloto/piloto_sentado_v5.glb, rig Mixamo, 2 malhas skinned).
  //
  // A POSE ASSADA NAO SERVIA (medido 23/11 no jogo: maos 21 cm acima do manete e pes
  // 25 cm atras da pedaleira), mas o IK que recalculava a pose EM CIMA da malha ficou
  // PIOR: o dono viu "ta todo torto o piloto... nao tem articulacoes?" (print 17:23) —
  // tronco deitado no tanque, braco atravessando a carenagem, joelho dentro do motor.
  // Causas medidas no lab: (a) o tronco era forcado a 1,10 rad (63 graus) so' para o
  // braco alcancar o manete; (b) as tres vertebras miravam a MESMA direcao, somando
  // curvatura em vez de dividi-la; (c) a dobra de cotovelo/joelho era escolhida por
  // tentativa, sem plano anatomico — o otimizador achava solucao com o membro torcido.
  //
  // AGORA a pose e' NUMERO POR OSSO, assada a mao no lab _lab/pose.html (23/11) e
  // conferida de lado, de frente e em 3/4. O rig tem 70 ossos e articula de verdade:
  // o que estava torto era a rotacao que a gente escrevia neles.
  // Numeros da pose atual: mao a 4,2 cm do manete, pe' a 0,2 cm da pedaleira.
  // Eixos do jogo: +X frente, +Y cima, +Z lateral.
  var PILOTO = {
    sentar: { x: -0.17, y: 0.965, z: 0 },    // quadril do lab (lab z 0,17 -> jogo x -0,17)
    guidao: { x: 0.47, y: 1.00, z: 0.30 },   // manete do lab (lab z -0,47 -> jogo x 0,47)
    pedal:  { x: -0.214, y: 0.391, z: 0.192 },  // pedaleira: tornozelo no lab
    // graus, rotacao LOCAL somada sobre a pose de repouso do GLB
    pose: {
      // tronco: 27 graus no total, divididos nas 3 vertebras (antes era 1 osso mirando
      // 63 graus: o peito ia parar no tanque e o corpo lia como "deitado").
      Spine: [10, 0, 0], Spine1: [9, 0, 0], Spine2: [8, 0, 0],
      // pescoco e cabeca na pose de repouso: testado 6/14 e 16/22, o capacete afundava
      // entre os ombros. Zero le melhor, com o capacete a vista olhando a frente.
      // pernas: coxa para frente, joelho alto no tanque, canela descendo para a pedaleira.
      // (o repouso do GLB senta como cadeira: coxa apontando para tras — por isso o angulo
      // grande de 143 graus. Sem isso o pe' ficava 25 cm atras da pedaleira.)
      LeftUpLeg: [-143.75, 13.75, -7.5], LeftLeg: [-135, 0, 0],
      RightUpLeg: [-143.75, -11.25, 10], RightLeg: [-135, 0, 0],
      // pe's: -55 graus para o peito do pe' ficar deitado no pedal. Sem isso a bota
      // pendurava o bico 17 cm abaixo do tornozelo (perna de boneco largado).
      LeftFoot: [-55, 0, 0], RightFoot: [-55, 0, 0],
      LeftArm: [20, 43.75, -43.75], LeftForeArm: [38.75, 0, 10],
      RightArm: [40, 57.5, -25], RightForeArm: [-62.5, 0, -2.5]
    },
    extra: 0                                  // graus a mais no tronco (arrancada: peito no tanque)
  };
  var RESTQ = {};                             // quaternion de repouso -> a pose e' sempre relativa a ele
  function aplicaPose(corpo, B) {
    var e = new THREE.Euler(), q = new THREE.Quaternion();
    // ESQUECER OSSO E' DEFEITO: osso que sai da lista fica com a rotacao anterior e o
    // boneco sai assimetrico (medido no lab: mao direita a 19 cm e esquerda a 37 cm).
    Object.keys(B).forEach(function (n) { if (RESTQ[n]) B[n].quaternion.copy(RESTQ[n]); });
    Object.keys(PILOTO.pose).forEach(function (n) {
      var o = B[n], a = PILOTO.pose[n];
      if (!o || !RESTQ[n]) return;
      var rx = a[0] + (/^Spine/.test(n) ? PILOTO.extra : 0);
      e.set(rx * Math.PI / 180, a[1] * Math.PI / 180, a[2] * Math.PI / 180);
      o.quaternion.copy(RESTQ[n]).multiply(q.setFromEuler(e));
    });
    corpo.updateMatrixWorld(true);
  }

  function carregaPilotoGLB(corpo) {
    new THREE.GLTFLoader().load('/models/piloto/piloto_sentado_v5.glb?v=2', function (g) {
      var r = g.scene;
      r.traverse(function (o) {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        o.frustumCulled = false;              // skinned + frustum = piloto sumindo no quadro
        o.castShadow = true; o.receiveShadow = false;
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach(function (mt) {
          if (!mt) return;
          var visor = /visor/i.test((o.name || '') + ' ' + (mt.name || ''));
          mt.map = null; mt.aoMap = null; mt.emissiveMap = null; mt.normalMap = null;
          if (visor) { mt.color.set(0x05060a); mt.metalness = 0.55; mt.roughness = 0.12; }
          // couro escuro: no sol do deserto 0x15181e ainda lia cinza, igual a carenagem
          // prata. 0x0b0d11 + rugosidade alta separa a silhueta do piloto da moto.
          else { mt.color.set(0x0b0d11); mt.metalness = 0.06; mt.roughness = 0.66; }
          mt.needsUpdate = true;
        });
      });
      r.rotation.y = -Math.PI / 2;            // no lab a frente era -Z; no jogo e' +X
      corpo.add(r);
      corpo.updateMatrixWorld(true);
      var B = {};
      r.traverse(function (o) { if (o.name) B[o.name.replace(/^mixamorig:?/, '')] = o; });
      if (!B.Hips) { console.warn('[moto] piloto GLB sem osso Hips — fica o de codigo'); r.removeFromParent(); return; }
      // POSE DE REPOUSO guardada ANTES de qualquer rotacao: a pose final e' relativa a ela
      Object.keys(B).forEach(function (n) { RESTQ[n] = B[n].quaternion.clone(); });
      // encaixa o quadril no banco (translate apenas: a pose vem de aplicaPose)
      var q0 = B.Hips.getWorldPosition(new THREE.Vector3());
      var alvoQ = new THREE.Vector3(PILOTO.sentar.x, PILOTO.sentar.y, PILOTO.sentar.z).applyMatrix4(corpo.matrixWorld);
      r.position.add(alvoQ.sub(q0));
      corpo.updateMatrixWorld(true);
      aplicaPose(corpo, B);
      S.pilotoGLB = r;
      // O BONECO DE CAIXA NAO VOLTA MAIS: era ele que aparecia por cima da malha real
      // (o cam() reacendia S.piloto a cada quadro). Fica so' como fallback sem GLB.
      if (S.piloto) S.piloto.visible = false;
      var e = medePiloto(B);
      // bancada: repoem a pose com outro angulo de tronco sem recarregar a pagina.
      window.__POSA = function (graus) { PILOTO.extra = +graus || 0; aplicaPose(corpo, B); return medePiloto(B); };
      // RIG ABERTO PARA A BANCADA (23/11): as animacoes (pe' no chao, queda, levantar,
      // andar ate a moto, levantar a moto) precisam medir e posar osso por osso de fora do
      // modulo. Sem B e RESTQ expostos o console so' ve a pose ja' aplicada e nao consegue
      // nem medir quanto a perna alcanca.
      window.__RIG = { B: B, REST: RESTQ, corpo: corpo, aplica: function () { aplicaPose(corpo, B); }, mede: function () { return medePiloto(B); } };
      console.log('[moto] piloto GLB posado por IK: quadril ' + e.quadril.join(',') +
        ' | mao ' + (e.mao * 100).toFixed(1) + 'cm | pe ' + (e.pe * 100).toFixed(1) + 'cm | ' + e.malhas + ' malhas');
    }, undefined, function (err) {
      console.warn('[moto] piloto GLB falhou (fica o de codigo):', err && (err.message || err));
    });
  }
  // PROVA POR NUMERO (o dono cobra print + numero): distancia de cada mao ao manete e
  // de cada pe' a pedaleira, medida na cena depois do IK.
  function medePiloto(B) {
    var r = S.pilotoGLB;
    if (!r) return null;
    if (!B) { B = {}; r.traverse(function (o) { if (o.name) B[o.name.replace(/^mixamorig:?/, '')] = o; }); }
    var MW = S.corpo.matrixWorld;
    var alvo = function (x, y, z) { return new THREE.Vector3(x, y, z).applyMatrix4(MW); };
    var gp = function (o) { return o.getWorldPosition(new THREE.Vector3()); };
    var mao = 0, pe = 0, soma = 0;
    r.traverse(function (o) { if (o.isMesh || o.isSkinnedMesh) soma++; });
    // s=-1 e' o lado Left do rig: o alvo dele tem z NEGATIVO. Comparar Left com +z
    // dava 34 cm de "erro" que nao existia (o pe' estava exatamente na pedaleira).
    if (B.LeftHand) mao = Math.max(mao, gp(B.LeftHand).distanceTo(alvo(PILOTO.guidao.x, PILOTO.guidao.y, -PILOTO.guidao.z)));
    if (B.RightHand) mao = Math.max(mao, gp(B.RightHand).distanceTo(alvo(PILOTO.guidao.x, PILOTO.guidao.y, PILOTO.guidao.z)));
    if (B.LeftFoot) pe = Math.max(pe, gp(B.LeftFoot).distanceTo(alvo(PILOTO.pedal.x, PILOTO.pedal.y, -PILOTO.pedal.z)));
    if (B.RightFoot) pe = Math.max(pe, gp(B.RightFoot).distanceTo(alvo(PILOTO.pedal.x, PILOTO.pedal.y, PILOTO.pedal.z)));
    var h = B.Hips ? gp(B.Hips).applyMatrix4(new THREE.Matrix4().copy(MW).invert()) : null;
    var out = { quadril: h ? [+h.x.toFixed(3), +h.y.toFixed(3), +h.z.toFixed(3)] : null,
                mao: +mao.toFixed(3), pe: +pe.toFixed(3), malhas: soma };
    window.__PILOTO = out;
    return out;
  }

  function piloto(cor, corCap) {
    var g = new THREE.Group();
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
    // COURO NAO E' ESPELHO (medido no print de 23/11): com metalness 0,46 o macacao
    // pegava o ambiente claro do deserto e saia CINZA-BRANCO em cima da carenagem
    // prata — o dono viu "caixas cinzas". Couro: metalness baixa, rugosidade alta.
    var fato   = mat(cor, 0.05, 0.62);                 // couro do macacao
    var escuro = M.couro || mat(0x10151b, 0.55, 0.30); // luvas, botas, joelheira

    // ---- CABECA: casco oval, viseira escura por cima do rosto
    var capacete = new THREE.Mesh(new THREE.SphereGeometry(0.135, 22, 16), mat(corCap || 0x171c22, 0.18, 0.24));
    capacete.scale.set(1.10, 1.00, 0.94);   // comprido no eixo da moto, estreito na largura
    capacete.position.set(0.34, 1.26, 0);
    S.parts.capacete = capacete;   // POV: o proprio capacete tem que sumir (a camera nasce dentro dele)
    window.__CAP = capacete;       // referencia estavel: S.parts e' remontado no load do glTF
    g.add(capacete);
    // De dentro da viseira o lado interno dela pintava um paredao preto: FrontSide resolve.
    var viseira = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 12, 0, Math.PI * 1.15, 0.75, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x0a1018, metalness: 0.9, roughness: 0.12, side: THREE.FrontSide }));
    viseira.position.copy(capacete.position);
    window.__VISEIRA = viseira;
    viseira.rotation.y = -0.30;
    g.add(viseira);
    // pescoco: liga o casco ao tronco (antes o capacete flutuava sem ele)
    g.add(osso(V(0.22, 1.12, 0), V(0.30, 1.22, 0), 0.062, 0.055, fato, 10));

    // ---- TRONCO: conico, do quadril ao peito, inclinado para frente
    var quadril = V(-0.10, 0.87, 0), peito = V(0.17, 1.15, 0);
    g.add(osso(quadril, peito, 0.175, 0.155, fato, 14));
    // caixa toracica um pouco mais larga no ombro
    g.add(bola(V(0.15, 1.13, 0), 0.165, fato, 1.0, 0.72, 1.18));
    // corcunda de macacao de corrida: fica ENTRE as escapulas, nao vira mochila
    g.add(bola(V(0.01, 1.14, 0), 0.085, fato, 1.15, 0.80, 1.05));

    // ---- OMBROS E BRACOS: ombro -> cotovelo -> punho no manete
    [1, -1].forEach(function (lado) {
      var zSh = 0.175 * lado;
      var ombro = V(0.14, 1.12, zSh);
      var cotovelo = V(0.30, 1.02, 0.235 * lado);
      var punho = V(0.45, 0.985, 0.25 * lado);
      g.add(bola(ombro, 0.078, fato, 1.0, 0.92, 0.92));         // deltoide
      g.add(osso(ombro, cotovelo, 0.058, 0.048, fato, 10));     // braco
      g.add(bola(cotovelo, 0.052, escuro));                     // cotovelo (couro duplo)
      g.add(osso(cotovelo, punho, 0.048, 0.036, fato, 10));     // antebraco
      g.add(bola(punho, 0.055, escuro, 1.15, 0.9, 0.9));        // luva no manete
    });

    // ---- PERNAS: quadril -> joelho (para frente, contra o tanque) -> pe no pedaleiro
    [1, -1].forEach(function (lado) {
      var z = 0.135 * lado;
      var quad = V(-0.05, 0.86, z);
      var joelho = V(0.21, 0.70, 0.205 * lado);
      var pe = V(-0.02, 0.455, 0.245 * lado);
      g.add(osso(quad, joelho, 0.105, 0.085, fato, 12));        // coxa
      g.add(bola(joelho, 0.078, escuro, 1.1, 0.95, 1.0));       // joelheira de couro
      g.add(osso(joelho, pe, 0.078, 0.058, fato, 12));          // canela
      var bota = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.13), escuro);
      bota.position.set(-0.09, 0.44, 0.245 * lado);
      g.add(bota);
    });
    return g;
  }

  // ---------------------------------------------------------------- MOTO
  function construirMoto(cor) {
    materiais();
    var G = new THREE.Group();
    cor = cor === undefined ? 0x0d0f13 : cor;
    var corpo = new THREE.Group();          // tudo que inclina junto
    // ORDEM DE GIRO (dono, 23/11: "moto parece estar deslizando lateralmente"). Padrao do
    // three.js e' XYZ: o roll (inclinacao) seria aplicado sobre o eixo X do MUNDO e a moto
    // inclinaria torta quando ja' estivesse guinada. YXZ aplica PRIMEIRO a guinada (Y) e
    // depois a inclinacao no quadro ja' guinado — ordem de veiculo de verdade.
    corpo.rotation.order = 'YXZ';

    G.add(corpo);
    S.corpo = corpo;

    // ---- carenagem / bico (silhueta arredondada tipica da Hayabusa)
    var bico = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat(cor, 0.6, 0.24));
    bico.scale.set(0.52, 0.30, 0.33);
    bico.position.set(0.56, 0.74, 0);
    corpo.add(bico);
    var bicoB = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat(cor, 0.6, 0.24));
    bicoB.scale.set(0.30, 0.20, 0.24);
    bicoB.position.set(0.86, 0.70, 0);
    corpo.add(bicoB);
    // para-brisa
    var bolha = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), M.vidro);
    bolha.scale.set(0.30, 0.26, 0.26);
    bolha.position.set(0.50, 0.94, 0);
    bolha.userData.prov = true;            // provisorio: sai quando o GLB entra
    corpo.add(bolha);
    // farol
    var farol = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.40), M.led);
    farol.position.set(1.00, 0.74, 0);
    corpo.add(farol);
    // carenagem lateral (as duas laterais que "abraçam" o motor)
    [0.20, -0.20].forEach(function (z) {
      var lat = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat(cor, 0.6, 0.26));
      lat.scale.set(0.40, 0.26, 0.10);
      lat.position.set(0.30, 0.62, z);
      corpo.add(lat);
    });

    // ---- tanque
    var tanque = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat(cor, 0.65, 0.22));
    tanque.scale.set(0.42, 0.21, 0.27);
    tanque.position.set(0.10, 0.88, 0);
    corpo.add(tanque);
    var tampa = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 14), M.ouro);
    tampa.position.set(0.16, 1.02, 0);
    corpo.add(tampa);

    // ---- banco + rabeta
    var banco = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.30), M.couro);
    banco.position.set(-0.34, 0.80, 0);
    corpo.add(banco);
    var rabeta = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), mat(cor, 0.6, 0.26));
    rabeta.scale.set(0.38, 0.14, 0.17);
    rabeta.position.set(-0.66, 0.84, 0);
    corpo.add(rabeta);
    var lanterna = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.22), M.lanterna);
    lanterna.position.set(-0.98, 0.86, 0);
    corpo.add(lanterna);
    // lanterna acende: no escuro/faixa, o que vende o veiculo e o brilho de tras
    var luzTras = new THREE.PointLight(0xff2a2a, 0.6, 3.2);
    luzTras.position.set(-1.05, 0.86, 0);
    corpo.add(luzTras);

    // ---- motor (bloco visivel entre as carenagens)
    var bloco = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.40, 0.40), M.escuro);
    bloco.position.set(0.06, 0.46, 0);
    corpo.add(bloco);
    var tampaEmbreagem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 18), M.metal);
    tampaEmbreagem.rotation.x = Math.PI / 2;
    tampaEmbreagem.position.set(0.02, 0.40, 0.21);
    corpo.add(tampaEmbreagem);
    // radiador
    var radiador = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.26, 0.40), M.metal);
    radiador.position.set(0.44, 0.54, 0);
    corpo.add(radiador);

    // ---- coletores + escapamento duplo lateral
    [0.13, -0.13].forEach(function (z) {
      var coletor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.46, 10), M.metal);
      coletor.rotation.z = 1.15;
      coletor.position.set(0.22, 0.30, z);
      corpo.add(coletor);
      var cano = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.62, 10), M.metal);
      cano.rotation.z = Math.PI / 2;
      cano.position.set(-0.30, 0.32, z);
      corpo.add(cano);
      var muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.62, 16), mat(0x161a1f, 0.85, 0.28));
      muffler.rotation.z = Math.PI / 2;
      muffler.position.set(-0.62, 0.34, z * 1.6);
      corpo.add(muffler);
      var ponta = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.06, 16), M.metal);
      ponta.rotation.z = Math.PI / 2;
      ponta.position.set(-0.94, 0.34, z * 1.6);
      corpo.add(ponta);
    });

    // ---- balança (swingarm) ate o eixo traseiro
    [0.155, -0.155].forEach(function (z) {
      var br = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.075, 0.045), M.escuro);
      br.position.set(-0.42, 0.36, z);
      corpo.add(br);
    });

    // ---- pedaleiros
    [0.26, -0.26].forEach(function (z) {
      var ped = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), M.metal);
      ped.position.set(-0.18, 0.40, z);
      corpo.add(ped);
    });

    // ---- RODA TRASEIRA (pivo no eixo)
    var eixoTras = new THREE.Group();
    eixoTras.position.set(-DADOS.entreEixos / 2, DER.rTras, 0);
    var rt = roda(DER.rTras, DER.largPneuTras, M.escuro);
    eixoTras.add(rt);
    // RODA TRASEIRA DENTRO DO CORPO (23/11). Antes ela era filha de G: o corpo inclina
    // e desce com a suspensao (S.corpo.rotation.x / position.y), a roda nao acompanhava
    // e saia andando sozinha pela pista — o dono viu isso duas vezes. O pivo de contato
    // (hPivo) ja mantem a sola no chao; logo a roda tem de girar junto com o corpo.
    corpo.add(eixoTras);
    S.parts.rodaTras = eixoTras;

    // ---- GARFO: pivo de esterço no topo da coluna de direcao
    var rake = DADOS.rakeGraus * Math.PI / 180;
    var garfo = new THREE.Group();
    // coluna: sai do eixo dianteiro inclinado 23 graus para tras
    var topoX = DADOS.entreEixos / 2 - Math.sin(rake) * 0.62;
    var topoY = DER.rFrente + Math.cos(rake) * 0.62;
    garfo.position.set(topoX, topoY, 0);
    corpo.add(garfo);
    S.parts.garfo = garfo;

    var garfoInterno = new THREE.Group();
    garfoInterno.rotation.z = -rake;      // as tubes descem inclinadas
    garfo.add(garfoInterno);
    [0.105, -0.105].forEach(function (z) {
      var tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.030, 0.62, 12), M.ouro); // DLC dourado
      tubo.position.set(0, -0.31, z);
      garfoInterno.add(tubo);
      var tuboB = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.30, 12), M.metal);
      tuboB.position.set(0, -0.60, z);
      garfoInterno.add(tuboB);
    });
    // mesa / guidonete
    var mesa = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.05, 0.30), M.metal);
    garfoInterno.add(mesa);
    var barra = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.66, 12), M.escuro);
    barra.rotation.x = Math.PI / 2;
    barra.position.set(-0.05, 0.03, 0);
    garfoInterno.add(barra);
    [0.30, -0.30].forEach(function (z) {
      var punho = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.13, 10), M.couro);
      punho.rotation.x = Math.PI / 2;
      punho.position.set(-0.05, 0.03, z);
      garfoInterno.add(punho);
      var manete = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.012, 0.02), M.metal);
      manete.position.set(0.02, 0.045, z * 0.92);
      garfoInterno.add(manete);
      // retrovisor
      var haste = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.17, 8), M.escuro);
      haste.position.set(-0.02, 0.11, z * 0.85);
      haste.rotation.x = z > 0 ? -0.35 : 0.35;
      garfoInterno.add(haste);
      var espelho = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.075, 0.15), mat(cor, 0.6, 0.3));
      espelho.position.set(-0.04, 0.19, z * 1.0);
      espelho.userData.prov = true;        // retrovisor preto duplicado
      garfoInterno.add(espelho);
    });
    // painel (fica visivel no POV)
    var painel = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.22), M.escuro);
    painel.position.set(0.02, 0.075, 0);
    painel.rotation.z = -0.35;
    painel.userData.prov = true;         // quadro do painel duplicado
    garfoInterno.add(painel);
    var telaPainel = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.075),
      new THREE.MeshBasicMaterial({ color: 0x2b6f8a, transparent: true, opacity: 0.85 }));
    telaPainel.position.set(0.072, 0.088, 0);
    telaPainel.rotation.set(-Math.PI / 2, 0, 0);
    telaPainel.rotation.x = -Math.PI / 2 + 0.35;
    garfoInterno.add(telaPainel);

    // ---- RODA DIANTEIRA, filha do garfo (esterca junto)
    var eixoFrente = new THREE.Group();
    // posicao no mundo do eixo dianteiro, mas relativa ao garfo
    eixoFrente.position.set(-topoX + DADOS.entreEixos / 2, -topoY + DER.rFrente, 0);
    var rf = roda(DER.rFrente, DER.largPneuFrente, M.escuro);
    eixoFrente.add(rf);
    garfo.add(eixoFrente);
    S.parts.rodaFrente = eixoFrente;

    // ---- piloto
    // O dono (23/11): "sem roda, sem piloto". O GLB nao traz piloto nenhum, entao o
    // piloto de codigo volta a aparecer SEMPRE que a camera nao estiver dentro dele.
    // Macacao claro (0xd8d2c6) com capacete escuro: sobre a carenagem branca o boneco
    // escuro de antes virava uma mancha ("moto preta mesclada").
    // PILOTO no GLB (dono, 23/11): o GLB da Hayabusa nao traz piloto, e o de codigo com
    // macacao CLARO (0xd8d2c6) sumia em cima da carenagem prata/branca — virava uma
    // placa branca. Agora ele veste couro escuro com capacete claro: a silhueta se separa
    // da moto e o capacete passa a ser o ponto de leitura do piloto.
    var p = piloto(0x1d2530, 0xd9d4c8);
    // ENCAIXE no GLB (medido no print de 23/11): o boneco foi desenhado para a moto de
    // codigo. Na Hayabusa ele ficava 5 cm alto e um pouco largo — o quadril flutuava
    // acima do banco. 0,92 de escala e 5 cm para baixo assentam o quadril no banco.
    p.scale.setScalar(0.92);
    p.position.set(0.02, -0.05, 0);
    corpo.add(p);
    S.piloto = p;
    carregaPilotoGLB(corpo);   // malha de verdade; se falhar, o de codigo continua

    G.position.set(0, 0, 0);
    G.visible = false;
    trocaPorMalhaReal(corpo, cor);
    return G;
  }

  // ---------------------------------------------------------------- MALHA REAL
  // Os blobs de esfera sao o provisorio (o dono viu e chamou de amontoado). A
  // malha real da Hayabusa ja esta baixada em /models/hayabusa (26.014 faces,
  // 19 nos de roda). Regra do projeto: FISICA continua no rig de codigo (rodas,
  // garfo, eixos) — a malha e' so o visual, escalada pela ficha (2.190 mm de
  // comprimento, entre-eixos 1.480 mm). Se o GLB nao chegar, o provisorio fica.
  function trocaPorMalhaReal(corpo, cor, tent) {
    // THREE e GLTFLoader chegam DEPOIS (carrega-jogo.js carrega em serie). Um
    // <script> estatico do GLTFLoader no HTML quebrava com "Can't find variable:
    // THREE" (log do dono 21/11 01:47). Entao: espera o THREE, injeta o loader
    // e casa a malha. Se nada chegar, o provisorio fica — nunca tela vazia.
    tent = tent || 0;
    if (typeof THREE === 'undefined') {
      if (tent < 80) setTimeout(function () { trocaPorMalhaReal(corpo, cor, tent + 1); }, 400);
      return;
    }
    if (!THREE.GLTFLoader) {
      if (!trocaPorMalhaReal._pedindo) {
        trocaPorMalhaReal._pedindo = true;
        var sc = document.createElement('script');
        sc.src = '/models/GLTFLoader.js?v=malha2';
        document.head.appendChild(sc);
      }
      if (tent < 80) setTimeout(function () { trocaPorMalhaReal(corpo, cor, tent + 1); }, 400);
      return;
    }
    var blobs = [];
    corpo.traverse(function (o) {
      if (o.isMesh && o.geometry && o.geometry.type === 'SphereGeometry') {
        var mp = Array.isArray(o.material) ? o.material[0] : o.material;
        // o piloto (capacete/viseira) tambem e' esfera: nao some
        if (mp && (mp.transparent || mp.roughness === 0.22 || mp.name === 'vidro')) return;
        if (o.parent && /piloto/i.test(o.parent.name || '')) return;
        blobs.push(o);
      }
    });
    var L = 2.190;                                   // comprimento real (m)
    // FOTO DO PROVISORIO, antes do GLB entrar (dono, 23/11 — "a moto preta do modelo de
    // fisica esta mesclada com o 3D detalhado"): guardar a lista de pecas de codigo
    // AQUI e' o que permite esconder so' o provisorio depois. Marcar `prov` peca por
    // peca falhava: so' a bolha, o painel e os retrovisores tinham a marca; carenagem,
    // tanque, rabeta e bloco do motor continuavam aparecendo por baixo da malha real.
    var provisorio = corpo.children.slice();
    // NADA DE "MOTO PRETA GENÉRICA" NA TELA (dono, 23/11 — print com a moto de código
    // preta e o boneco branco em cima): o provisório não espera a falha, ele sai do
    // quadro JÁ. Ficam de pé só as peças que a física move (garfo = roda dianteira,
    // eixo traseiro = roda de trás). Se o GLB falhar de vez, o erro devolve o
    // provisório (nunca tela com moto invisível).
    var ficam = [S.parts && S.parts.garfo, S.parts && S.parts.rodaTras];
    var escondeProvisorio = function (lista) {
      lista.forEach(function (o) {
        if (!o) return;
        if (ficam.indexOf(o) >= 0) return;
        o.visible = false;
      });
    };
    escondeProvisorio(provisorio);
    console.log('[moto] malha: pedindo hayabusa.glb (provisorio escondido)');
    // UM ARQUIVO SÓ (23/11): o gltf+bin+2 texturas = 4 MB em 4 requisições e a malha
    // chegava depois do dono já estar andando (ele via o provisório por segundos).
    // O GLB empacotado (2,8 MB, texturas 1024 webp) é uma requisição e entra rápido.
    GLB.pedindo = true; GLB.ok = false; GLB.erro = null; GLB.pct = 0;
    new THREE.GLTFLoader().load('/models/hayabusa/hayabusa.glb?v=20261123', function (g) {
      GLB.pedindo = false; GLB.ok = true; GLB.pct = 100;
      var m = g.scene;
      // roda do GLB sai: quem gira e' a roda do rig de codigo
      m.traverse(function (o) {
        if (/wheel|roda|rim|tire|pneu|tyre|disc|brake/i.test(o.name || '')) o.visible = false;
      });
      var b = new THREE.Box3().setFromObject(m), s = new THREE.Vector3(); b.getSize(s);
      var comp = Math.max(s.x, s.z);
      var esc = L / comp;
      m.scale.setScalar(esc);
      if (s.z > s.x) m.rotation.y = Math.PI / 2;     // comprimento no eixo X
      b.setFromObject(m); b.getSize(s);
      // origem: centro do entre-eixos, sola no chao
      m.position.x = -(b.min.x + b.max.x) / 2;
      m.position.z = -(b.min.z + b.max.z) / 2;
      m.position.y = -b.min.y;
      m.traverse(function (o) {
        if (!o.isMesh) return;
        o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false;
        // CARROCERIA DE DUAS FACES (dono, 23/11): de dentro do cockpit a casca do GLB e'
        // single-side — olhando pra frente so' se via a pista, sem tanque nem painel.
        // Com DoubleSide o piloto ve o interior do proprio modelo, sem voltar o provisorio.
        var mm = Array.isArray(o.material) ? o.material : [o.material];
        mm.forEach(function (mt) { if (mt && mt.side !== undefined) mt.side = THREE.DoubleSide; });
      });
      corpo.add(m);
      S.malhaReal = m;   // marca: a malha real esta na cena (o piloto de codigo nao volta)
      // Ficam de pe' so' as pecas que a fisica move: garfo (esterco + roda dianteira
      // dentro) e eixo traseiro. O PILOTO DE CODIGO SAI TAMBEM (dono, 23/11): o GLB nao
      // traz piloto, e o boneco navalhado de 13 malhas sentado no meio da carenagem real
      // foi o que ele viu como "a moto preta mesclada com o modelo 3d". Com o GLB na
      // cena o piloto de codigo so' aparece se a malha falhar (fallback abaixo).
      escondeProvisorio(provisorio);
      // rede de seguranca: o que estiver marcado prov em qualquer profundidade tambem sai
      corpo.traverse(function (o) {
        if (o && o.userData && o.userData.prov) o.visible = false;
      });
      // BOLHA TRANSPARENTE: em alta o piloto baixa a cabeca e olha ATRAVES do vidro.
      // Se o material do GLB vier opaco, a tela fica cega quando ele se abaixa.
      m.traverse(function (o) {
        if (!o.isMesh || !o.material) return;
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        var ehVidro = /glass|bolha|windscreen|screen|visor|vidro|window|shield|transparen|cristal/i
          .test((o.name || '') + ' ' + (mats[0].name || ''));
        var jaTranslucido = mats[0].transparent && (mats[0].opacity !== undefined) && mats[0].opacity < 0.9;
        if (!ehVidro && !jaTranslucido) return;
        mats.forEach(function (mt) {
          mt.transparent = true; mt.opacity = 0.07; mt.depthWrite = false;
          mt.side = THREE.DoubleSide; mt.metalness = 0.0; mt.roughness = 0.08;
          // a bolha do GLB vem com textura/ambiente claros: vista de dentro ela lava o
          // horizonte (faixa leitosa no meio da tela). Sem mapa, sem env, tinta neutra.
          mt.map = null; mt.envMap = null; mt.envMapIntensity = 0;
          if (mt.color) mt.color.setHex(0x1e2a35);   // vidro escuro: sobre o céu claro não vira leite
          mt.needsUpdate = true;
        });
        o.renderOrder = 3;
      });
      blobs.forEach(function (o) { o.visible = false; });
      S.malhaReal = { faces: 0, escala: +esc.toFixed(3), origem: 'hayabusa.gltf' };
      m.traverse(function (o) { if (o.isMesh && o.geometry) S.malhaReal.faces += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
      S.malhaReal.faces = Math.round(S.malhaReal.faces);
    }, function (ev) {
      // progresso do download -> barra da capa (o dono espera na capa, nao na pista)
      if (ev && ev.total) GLB.pct = Math.round(ev.loaded / ev.total * 100);
      else if (ev && ev.loaded) GLB.pct = Math.min(95, Math.round(ev.loaded / 2800000 * 100));
    }, function (e) {
      GLB.pedindo = false; GLB.ok = true; GLB.erro = e && (e.message || String(e)) || 'erro';
      // ULTIMO RECURSO: se a malha nao chegar de jeito nenhum, o provisorio volta.
      // Escolha consciente (dono, 23/11): moto feia na tela e' melhor que moto nenhuma.
      console.warn('[moto] GLB falhou, fica o provisorio:', e && e.message || e);
      provisorio.forEach(function (o) { if (o) o.visible = true; });
      if (S.piloto) S.piloto.visible = true;
    });
  }

  // ---------------------------------------------------------------- CAPA DE CARREGAMENTO
  // REGRA DO DONO (23/11): "so' mostrar a pista pro jogador depois de carregar o modelo
  // GLB". Antes, o modo abria e ele via a pista com a moto de codigo/bicicleta na frente
  // (print 16:00). A capa e' opaca e cobre TUDO ate' o GLB entrar; se o GLB falhar, ela
  // tambem sai (moto feia na tela e' melhor que tela preta).
  var GLB = { pedindo: false, ok: false, erro: null, pct: 0 };
  window.__MOTO_GLB = GLB;
  var capa = null;
  function capaCarregando() {
    if (!capa) {
      capa = document.createElement('div');
      capa.id = 'motoCapa';
      capa.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:126;display:none;' +
        'background:#0a0c10;color:#c9cdd4;font:700 12px Mono,monospace;letter-spacing:.18em;' +
        'align-items:center;justify-content:center;flex-direction:column;gap:12px;text-align:center';
      capa.innerHTML =
        '<div id="motoCapaTxt">CARREGANDO MOTO</div>' +
        '<div style="width:200px;height:2px;background:#1d2129;overflow:hidden">' +
          '<div id="motoCapaBar" style="height:100%;width:0%;background:#e9a63e;transition:width .2s"></div>' +
        '</div>' +
        '<div id="motoCapaSub" style="color:#6f7783;font-weight:400;letter-spacing:.1em">hayabusa.glb</div>';
      document.body.appendChild(capa);
      window.__MOTO_CAPA = capa;
    }
    var aberto = !!(window.MOTO4 && window.MOTO4.estado && window.MOTO4.estado().aberto);
    var espera = aberto && !GLB.ok;
    capa.style.display = espera ? 'flex' : 'none';
    if (!espera) return;
    var bar = document.getElementById('motoCapaBar');
    var sub = document.getElementById('motoCapaSub');
    if (bar) bar.style.width = Math.max(6, Math.min(100, GLB.pct)) + '%';
    if (sub) sub.textContent = GLB.erro ? 'modelo nao carregou — usando o provisorio'
      : 'hayabusa.glb ' + (GLB.pct ? GLB.pct + '%' : '');
  }
  setInterval(function () { try { capaCarregando(); } catch (e) {} }, 120);

  // ---------------------------------------------------------------- TRANSITO
  var LANES = [-3.7, 0, 3.7];     // faixas da via (3 m de via util cada lado)

  function carroTrafego(tipo, cor) {
    var g = new THREE.Group();
    var corpo = new THREE.Group();
    g.add(corpo);
    var pintura = mat(cor, 0.5, 0.4);
    var vidro = new THREE.MeshStandardMaterial({ color: 0x121820, metalness: 0.6, roughness: 0.15 });
    var comp, alt, larg, cab;
    if (tipo === 'truck') { comp = 11.0; larg = 2.5; alt = 3.2; }
    else if (tipo === 'van') { comp = 5.2; larg = 2.0; alt = 2.1; }
    else { comp = 4.4; larg = 1.85; alt = 1.42; }

    if (tipo === 'truck') {
      var cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, larg), pintura);
      cab.position.set(comp / 2 - 1.4, 1.55, 0);
      corpo.add(cab);
      var bau = new THREE.Mesh(new THREE.BoxGeometry(8.0, 3.0, larg), mat(0xb9bcc0, 0.4, 0.55));
      bau.position.set(-1.6, 1.85, 0);
      corpo.add(bau);
    } else if (tipo === 'van') {
      var bv = new THREE.Mesh(new THREE.BoxGeometry(comp, alt, larg), pintura);
      bv.position.set(0, alt / 2 + 0.18, 0);
      corpo.add(bv);
      var vv = new THREE.Mesh(new THREE.BoxGeometry(comp * 0.42, alt * 0.42, larg * 1.01), vidro);
      vv.position.set(comp * 0.26, alt * 0.78, 0);
      corpo.add(vv);
    } else {
      var bc = new THREE.Mesh(new THREE.BoxGeometry(comp, alt * 0.58, larg), pintura);
      bc.position.set(0, alt * 0.42, 0);
      corpo.add(bc);
      var cap = new THREE.Mesh(new THREE.BoxGeometry(comp * 0.46, alt * 0.46, larg * 0.92), pintura);
      cap.position.set(-comp * 0.06, alt * 0.88, 0);
      corpo.add(cap);
      var vc = new THREE.Mesh(new THREE.BoxGeometry(comp * 0.40, alt * 0.30, larg * 0.94), vidro);
      vc.position.set(-comp * 0.06, alt * 0.90, 0);
      corpo.add(vc);
    }
    // rodas (4) — nos caminhoes 6
    var xw = tipo === 'truck' ? [comp / 2 - 1.8, -comp / 2 + 1.6] : [comp / 2 - 0.9, -comp / 2 + 0.8];
    var zw = tipo === 'truck' ? larg / 2 : larg / 2;
    xw.forEach(function (x) {
      [zw, -zw].forEach(function (z) {
        var w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 12), M.borracha);
        w.rotation.x = Math.PI / 2;
        w.position.set(x, 0.36, z);
        corpo.add(w);
      });
    });
    // lanternas traseiras: e o que aparece de noite na frente do piloto
    [0.62, -0.62].forEach(function (k) {
      var lt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.26), M.lanterna);
      lt.position.set(-comp / 2 - 0.02, 0.78, k * larg * 0.62);
      corpo.add(lt);
    });
    g.userData = { comp: comp, larg: larg, vel: 0, tipo: tipo };
    return g;
  }

  function montarTransito() {
    // PISTA SOLO (dono, 23/11: "so' mostrar a moto" + "tira esses outros motoqueiros da
    // pista... ja' deixa prontinho pra eu chamar o meu amigo renato"). Os 6 veiculos que
    // apareciam na pista sairam de circulacao: eram eles que batiam na moto (queda de 2 s
    // com aviso BATEU NO ...) e quebravam a linha de aprendizado da empinada. Pista limpa
    // agora e' a regra; se um dia voltar como opcao, e' por este mesmo ponto.
    S.solo = true;
    if (S.comTransito !== true) return;
    var cores = [0x2a3a52, 0x7d1b1b, 0xb9bcc0, 0x1b1b1e, 0x3f5b3a, 0x8a6a20];
    var tipos = ['sedan', 'sedan', 'van', 'truck', 'sedan', 'van'];
    for (var i = 0; i < 6; i++) {
      var v = carroTrafego(tipos[i], cores[i % cores.length]);
      v.visible = false;
      S.scene.add(v);
      S.trav.push({ g: v, x: 0, lane: 0, vel: 0, vivo: false, comp: v.userData.comp });
    }
  }

  function reaparece(t, xMin) {
    var faixa = LANES[Math.floor(Math.random() * 3)];
    t.lane = faixa;
    t.vel = (55 + Math.random() * 60) / 3.6;                  // 55 a 115 km/h
    t.x = xMin + 120 + Math.random() * 260;
    t.g.position.set(t.x, 0, faixa);
    t.g.visible = true;
    t.vivo = true;
  }

  // ---------------------------------------------------------------- INIT
  function init(scene) {
    if (S.g || !window.THREE) return S.g;
    S.scene = scene;
    S.g = construirMoto();
    scene.add(S.g);
    montarTransito();
    S.rivais = [];
    return S.g;
  }

  // ---------------------------------------------------------------- ATIVAR
  function ativar(on) {
    S.on = !!on;
    if (S.g) S.g.visible = S.on;
    S.trav.forEach(function (t) { t.g.visible = S.on && t.vivo; });
    if (S.on) {
      S.dist = 0; S.lean = 0; S.vlat = 0; S.lane = 0; S.pitch = 0; S.queda = 0; S.psiVis = 0;
      S.trav.forEach(function (t) { t.vivo = false; t.g.visible = false; });
      hud(); hudOn(true);
    } else {
      hudOn(false);
    }
  }

  // ---------------------------------------------------------------- ENTRADA
  var teclas = {};
  function onKey(e, down) {
    if (!S.on) return;
    var k = e.key;
    // A/D e setas laterais NAO podem chegar no app: la elas trocam cambio
    // automatico e giram a cabine. Na moto elas sao o guidon.
    var lateral = (k === 'a' || k === 'A' || k === 'ArrowLeft' || k === 'd' || k === 'D' || k === 'ArrowRight');
    if (k === 'a' || k === 'A' || k === 'ArrowLeft') {
      teclas.esq = down; e.preventDefault();   // deixa o v4 receber: guidon e' dele
    }
    if (k === 'd' || k === 'D' || k === 'ArrowRight') {
      teclas.dir = down; e.preventDefault();   // deixa o v4 receber: guidon e' dele
    }
    if (k === 'w' || k === 'W' || k === 'ArrowUp') { teclas.frente = down; e.preventDefault(); }
    if (k === 's' || k === 'S' || k === 'ArrowDown') { teclas.tras = down; e.preventDefault(); }
  }
  window.addEventListener('keydown', function (e) { onKey(e, true); }, true);
  window.addEventListener('keyup', function (e) { onKey(e, false); }, true);

  // ---------------------------------------------------------------- TICK
  // entrada: { kmh, rpm, gear, redline, throttle, noite }
  function tick(dt, ent) {
    if (!S.on || !S.g) return;
    dt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    var kmh = Math.max(0, ent.kmh || 0);
    var ms = kmh / 3.6;
    S.ultimoKmh = kmh;
    S.dist += ms * dt;                 // metro rodado na via (marcador de distancia)

    // guidon: liberdade lateral (sem trava de faixa, sem auto-centro)
    var st = (teclas.dir ? 1 : 0) - (teclas.esq ? 1 : 0);
    var rad = Math.PI / 180;
    if (ent.lane !== undefined && ent.lane !== null) {
      // modo v4: a fisica real (moto-fisica.js) manda
      S.lane = ent.lane; S.vlat = ent.vlat || 0;
      // GUINADA VISIVEL (dono, 23/11: "moto parece estar deslizando lateralmente").
      // A fisica ja' tinha o angulo de guinada (psi) e a moto andava de lado com ele
      // (lane += v*sin(psi)), MAS o modelo nunca era girado: ele atravessava a faixa
      // de lado, sempre apontado para frente, igual sabonete no vidro. Agora o modelo
      // aponta para onde vai. psi>0 = desvio para +Z (direita do quadro); girar +X
      // para +Z no three.js e' angulo NEGATIVO em Y.
      if (ent.psi !== undefined && ent.psi !== null && isFinite(ent.psi)) S.psiVis = -ent.psi;
      if (ent.lean !== undefined) { S.lean = ent.lean; S.leanT = ent.lean; }
    } else {
      // guidon: inclina, o angulo faz a moto virar (yaw) e ela sai da linha
      var lim = DER.limiteInclinacao * 0.85;
      var alvoLean = st * lim * clamp(ms / 6, 0, 1);
      S.lean += (alvoLean - S.lean) * (1 - Math.exp(-dt / 0.20));
      var vr = Math.max(ms, 2.5);
      S.psi = S.psi || 0;
      S.psi += (9.81 * Math.tan(S.lean * rad) / vr) / rad * dt;
      S.psi -= S.psi * 0.9 * dt;              // caster: solta o guidon, ela endireita
      S.vlat = vr * Math.sin(S.psi * rad);
      S.lane += S.vlat * dt;
      S.leanT = S.lean;
      // queda: passou da aderencia lateral
      if (Math.abs(S.lean) > DER.limiteInclinacao && ms > 8 && S.queda <= 0) {
        S.queda = 2.2; S.bati = 1; S.bt = performance.now();
        aviso('QUEDA · ' + Math.round(Math.abs(S.lean)) + '\u00b0 PASSOU DO LIMITE ' + DER.limiteInclinacao + '\u00b0', 'bad');
        S.vlat = 0;
      }
    }
    // CANTEIRO (dono, 23/11): acabou a murreta colada no asfalto. O limite agora e' a
    // beirada do mapa, a 26 m, e passar do asfalto ja' e' chao de terra — por isso o
    // aviso mudou: nao e' mais "bateu na murreta", e' "saiu da pista".
    var meia = DER.meiaPista;
    if (Math.abs(S.lane) > meia) {
      S.lane = (S.lane > 0 ? 1 : -1) * meia;
      S.psi = 0; S.vlat = 0; S.lean *= 0.4;
      if (S.bateu !== true) { aviso('SAIU DA PISTA \u00b7 ' + Math.round(ms * 3.6) + ' km/h', 'bad'); }
      S.bateu = true; S.bati = 1; S.bt = performance.now();
    } else if (S.bateu && Math.abs(S.lane) < meia - 0.6) { S.bateu = false; }
    if (S.queda > 0) S.queda -= dt;

    // ---------------- empinada (wheelie) com dado real, nao com "senso"
    // referencial: puxar o pneu dianteiro exige torque na roda maior que
    // peso * (a_horizontal / g) * entreEixos... basta comparar aceleracao
    var accel = (kmh - S.__kmhAnt || 0) / 3.6 / dt;
    S.__kmhAnt = kmh;
    var aFilt = (S.accF === undefined ? 0 : S.accF) * 0.85 + accel * 0.15;
    S.accF = aFilt;
    var alvoPitch = (aFilt > 8.4 && ent.gear <= 2 && (ent.throttle || 0) > 0.75)
      ? clamp((aFilt - 8.4) * 0.035, 0, 0.30) : 0;
    S.pitch += (alvoPitch - S.pitch) * (1 - Math.exp(-dt / (alvoPitch > S.pitch ? 0.25 : 0.5)));

    // ---------------- desenho das pecas
    var rad = Math.PI / 180;
    // PIVÔ NA LINHA DE CONTATO (22/11 — ordem do dono: "implementar aqueles ajustes de
    // suspensão e inércia no modo moto"). MEDIDO no código velho: a moto era girada sobre
    // o próprio centro (rotation.x = lean) e só descia |sin(lean)|*0.03 = 2,2 cm a 46°.
    // Girar sobre o centro empurra o pneu de baixo PARA DENTRO do asfalto e levanta o de
    // cima — é isso que na tela fazia a moto "deitar" e a roda parecer solta do corpo.
    // Um corpo que inclina gira sobre a LINHA DE CONTATO com o chão: o centro desce
    // h*(1-cos) e escorrega h*sin para fora. Compensando os dois, o pneu fica no chão e
    // a moto inclina de verdade em vez de tombar.
    var thLean = (S.lean || 0) * rad;
    var hPivo = DER.rTras;                                  // 0,3109 m
    S.corpo.rotation.y = S.psiVis || 0;                      // guinada: a moto aponta para onde vai
    S.corpo.rotation.x = thLean;
    S.corpo.position.z = S.lane + hPivo * Math.sin(thLean); // contato na faixa, não fora
    // SUSPENSAO: dado vem da fisica (moto-v4 grava window.__SUSP). Garfo afunda mais que o
    // amortecedor = nariz para baixo; os dois comprimem = corpo desce. O sag agora vem da
    // FICHA (fonte única em moto-fisica.js) em vez de constante repetida aqui.
    var susp = window.__SUSP;
    var fic = (window.MOTO_FIS && window.MOTO_FIS.ficha) || null;
    var sagF = fic ? fic.sagF : 0.030, sagT = fic ? fic.sagT : 0.032;
    var dySusp = susp ? -0.5 * ((susp.sF - sagF) + (susp.sT - sagT)) : 0;
    dySusp = clamp(dySusp, -0.075, 0.020);                  // curso real: não afunda no chão
    // EMPINADA VEM DA FISICA (dono, 23/11). O giro e' em torno do CONTATO TRASEIRO, nao
    // do centro: girando no centro o pneu de tras afundava 0,74*sin(theta) = 30 cm no
    // asfalto a 24 graus. Compensando o y, a roda de tras fica plantada e a frente sobe.
    var thetaW = (susp && susp.theta !== undefined) ? susp.theta : 0;
    var rabeira = 0.74;                                      // centro -> eixo traseiro
    S.corpo.position.y = dySusp - hPivo * (1 - Math.cos(thLean)) + rabeira * Math.sin(thetaW);
    S.corpo.rotation.z = (thetaW || S.pitch) + (susp ? susp.pitch : 0);   // empinada + pitch da suspensao
    // roda: gira pela velocidade real
    var wF = (ms / DER.rFrente) * dt, wT = (ms / DER.rTras) * dt;
    S.parts.rodaFrente.children[0].rotation.z -= wF;
    S.parts.rodaTras.children[0].rotation.z -= wT;
    // as rodas do modelo real (pivo proprio, ver bloco do GLTF) giram junto. O sinal
    // e' o mesmo das rodas de codigo: o GLB so' foi girado em Y, entao o eixo da roda
    // continua sendo Z e o sentido nao inverte.
    if (S.parts.rodaFrenteGLB) S.parts.rodaFrenteGLB.rotation.z -= wF;
    if (S.parts.rodaTrasGLB) S.parts.rodaTrasGLB.rotation.z -= wT;
    // garfo esterça um pouco no sentido da mudança de faixa
    S.parts.garfo.rotation.y = clamp(-S.vlat * 0.055, -0.16, 0.16);

    // tremor: ordem do motor + rodagem (a moto vibra mais que o carro)
    var rpmN = clamp((ent.rpm || 0) / (ent.redline || 11000), 0, 1.2);
    S.vib = 0.0016 + rpmN * rpmN * 0.0055 + clamp(kmh / 260, 0, 1) * 0.004;

    // ---------------- transito
    var pLane = S.lane;
    for (var i = 0; i < S.trav.length; i++) {
      var t = S.trav[i];
      if (!t.vivo) { reaparece(t, 0); continue; }
      // velocidade relativa: no X do mundo o objeto anda -X conforme o piloto avanca
      var relv = Math.max(0, ms - t.vel);
      t.x -= relv * dt;
      t.g.position.x = t.x;
      t.g.position.z = t.lane;
      if (t.x < -40) reaparece(t, 0);
      // colisao: caixa do veiculo contra a moto (1,0 m de meia-frente, 0,55 de meia-largura)
      var meiaF = t.comp / 2 + 1.05;
      if (Math.abs(t.x) < meiaF && Math.abs(t.lane - pLane) < 1.45 && S.queda <= 0) {
        S.queda = 2.0; S.bati = 1;
        aviso('BATEU NO ' + (t.g.userData.tipo || 'VEICULO').toUpperCase() + ' · ' + Math.round(kmh) + ' KM/H', 'bad');
      }
    }

    // ---------------- rivais (IA e online)
    atualizarRivais(dt, ms);

    // ---------------- HUD
    pintarHud(kmh, ent);
  }

  function aviso(txt, kind) {
    S.avisos.push({ t: txt, k: kind || 'ok', at: performance.now(), dur: 2400 });
    if (S.avisos.length > 3) S.avisos.shift();
  }

  // rivais: fantasmas com velocidade propria (IA) + o amigo do online
  function atualizarRivais(dt, ms) {
    for (var i = 0; i < S.rivais.length; i++) {
      var r = S.rivais[i];
      if (!r.g) {
        // construirMoto() grava em S.corpo/S.piloto. Sem devolver os do jogador, o
        // primeiro rival da pista rouba o corpo: o lean/empinada do jogador passava a
        // animar a moto do rival e o piloto da POV escondia o errado. Dono, 23/11.
        var corpoMeu = S.corpo, pilotoMeu = S.piloto;
        r.g = construirMoto(0x8a1c1c);
        S.corpo = corpoMeu; S.piloto = pilotoMeu;
        r.g.visible = false;
        S.scene.add(r.g);
      }
      if (!r.ativo) { r.g.visible = false; continue; }
      r.g.visible = true;
      // posicao relativa em X: 0 = na minha frente/lado
      r.g.position.set(r.relX || 0, 0, r.lane || 0);
      // inclinacao do rival
      r.g.children[0].rotation.x = (r.lean || 0) * Math.PI / 180;
      // roda girando
      var v = (r.kmh || 0) / 3.6;
      try { r.g.children[1].children[0].rotation.z -= (v / DER.rTras) * dt; } catch (eR) {}
    }
  }

  function setRival(id, o) {
    var r = null;
    for (var i = 0; i < S.rivais.length; i++) if (S.rivais[i].id === id) r = S.rivais[i];
    if (!r) { r = { id: id, ativo: true }; S.rivais.push(r); }
    if (o === null) { r.ativo = false; if (r.g) r.g.visible = false; return; }
    r.ativo = true;
    r.relX = o.relX || 0;
    r.lane = o.lane || 0;
    r.kmh = o.kmh || 0;
    r.lean = o.lean || 0;
  }

  // ---------------------------------------------------------------- CAMERA POV
  // POV REGULAVEL (22/11): o dono pediu para ajustar o olho do tanque. Antes era
  // 0,46/1,30 cravado no codigo; agora sai de POV e o ajuste fica salvo no aparelho.
  // POV REGULAVEL (22/11, ampliado 23/11): x = avanco/recuo (0,05 colado no garfo …
  // 1,30 atras do banco), y = altura do olho, fov = ajuste manual do campo.
  // din = quanto o campo fecha com a velocidade (0 = fixo, 1 = tunel maximo).
  // PADRAO GLOBAL DEFINIDO PELO DONO (23/11, print do painel): altura 1,36 m ·
  // avanco 0,05 m · campo 0° · dinamico 49% · peso 5% (0,06 s). Vale para TODOS os
  // jogadores no modo primeira pessoa e para a alta velocidade:
  //   "deixa esses numeros como padrao para todos os jogadores no modo primeira pessoa
  //    da moto e para a alta velocidade".
  // CAMERA EXTERNA: peso/inercia em 20% (0,24 s) — ver CAM_EXT_PESO. Nao mexer sem ordem.
  var POV = { x: 0.05, y: 1.36, fov: 0, din: 0.49, peso: 0.05 };
  // PESO (dono, 23/11): inercia do acompanhamento HORIZONTAL, so' no POV. 0 = a camera
  // fica colada na moto; 1 = 1,2 s de atraso, o cockpit para no meio do quadro e a moto
  // sai pela borda — o comportamento de antes. O tempo de atraso e' o numero que aparece
  // no painel, entao o dono enxerga o que esta pedindo.
  var PESO_TAU = 1.20;   // segundos de atraso com o peso no maximo
  var POV_VIS = true;   // true = a camera em uso e' a do piloto (moto-v4 avisa)
  // chave v3: a v2 guardava o ajuste antigo (dinamico 55%, peso 0) e sobrescrevia o
  // padrao novo do dono em qualquer aparelho que ja tivesse aberto o jogo. Trocando a
  // chave, o default aprovado vale de verdade — e o ajuste dele continua salvando.
  // chave v4: os aparelhos que ja' tinham aberto o jogo guardavam o padrao ANTIGO
  // (1,45 / 30% / 35%) e ele sobrescrevia o padrao novo em localStorage. Trocando a
  // chave, o padrao global do dono vale de verdade em todo mundo — e o ajuste manual
  // dele continua salvando por cima.
  function povChave() { return 'moto_pov4'; }
  try {
    var _pv = JSON.parse(localStorage.getItem(povChave()) || 'null');
    if (_pv && _pv.x !== undefined && _pv.y) {
      POV = { x: +_pv.x, y: +_pv.y, fov: +(_pv.fov || 0),
              din: _pv.din === undefined ? 0.49 : +_pv.din,
              peso: _pv.peso === undefined ? 0.05 : +_pv.peso };
    }
  } catch (e) {}
  function salvaPov() { try { localStorage.setItem(povChave(), JSON.stringify(POV)); } catch (e) {} }
  function tipPov() {
    var d = document.getElementById('motoPovTip');
    if (!d) {
      d = document.createElement('div'); d.id = 'motoPovTip';
      d.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:130;' +
        'padding:6px 12px;border-radius:8px;background:rgba(8,10,14,.82);color:#e8edf5;' +
        'font:12px/1.4 "JetBrains Mono",monospace;letter-spacing:.06em;pointer-events:none;' +
        'border:1px solid rgba(255,255,255,.14)';
      document.body.appendChild(d);
    }
    d.textContent = 'POV  altura ' + POV.y.toFixed(2) + 'm  ·  ' + (POV.x < -0.05 ? 'atras ' + Math.abs(POV.x).toFixed(2) : (POV.x <= 0.22 ? 'avanco ' : 'recuo ') + POV.x.toFixed(2)) + 'm  ·  fov ' + POV.fov + '\u00b0  ·  dinamico ' + Math.round(POV.din * 100) + '%';
    d.style.display = 'block';
    clearTimeout(tipPov._t); tipPov._t = setTimeout(function () { d.style.display = 'none'; }, 1400);
  }
  window.addEventListener('keydown', function (ev) {
    if (!S.ativo && !window.__MOTO_ATIVO) return;
    var k = ev.key, mexeu = false;
    if (k === ']') { POV.y = Math.min(1.85, +(POV.y + 0.02).toFixed(2)); mexeu = true; }
    else if (k === '[') { POV.y = Math.max(0.85, +(POV.y - 0.02).toFixed(2)); mexeu = true; }
    else if (k === ';') { POV.x = Math.min(1.30, +(POV.x + 0.02).toFixed(2)); mexeu = true; }
    else if (k === "'") { POV.x = Math.max(-3.00, +(POV.x - 0.02).toFixed(2)); mexeu = true; }
    else if (k === '.') { POV.fov = Math.min(30, POV.fov + 2); mexeu = true; }
    else if (k === ',') { POV.fov = Math.max(-20, POV.fov - 2); mexeu = true; }
    if (mexeu) { salvaPov(); tipPov(); }
  });

  function cam(dt, tAcc) {
    // POV: o piloto nao aparece (voce E' o piloto). So' quando a camera em uso e' a
    // do piloto — o aplicaCamera chama cam() em TODOS os planos, entao quem decide
    // e' o povAtivo(). Sem isso o piloto sumia tambem na perseguicao.
    var ocultar = POV_VIS;
    // PILOTO DE CODIGO: fora de cena sempre que o GLB esta' carregado (dono, 23/11 — o
    // boneco navy lido como "moto preta mesclada"). Sem GLB ele volta, inclusive na
    // perseguicao. Por isso a trava tem dois termos e nao so' o POV.
    // PILOTO (dono, 23/11: "nao ta carregando o piloto" — o print do painel mostrava a
    // Hayabusa do GLB andando SOZINHA). O GLB nao traz piloto; o de codigo era escondido
    // assim que a malha real entrava (trava `!S.malhaReal`). Agora ele fica de pe' no
    // GLB tambem: some so' no POV, que e' quando a camera esta dentro do capacete.
    if (S.piloto) S.piloto.visible = !ocultar && !S.pilotoGLB;
    if (S.pilotoGLB) S.pilotoGLB.visible = !ocultar;
    if (S.parts && S.parts.capacete) S.parts.capacete.visible = !ocultar && !S.pilotoGLB;
    if (window.__CAP) window.__CAP.visible = !ocultar && !S.pilotoGLB;
    if (window.__VISEIRA) window.__VISEIRA.visible = !ocultar && !S.pilotoGLB;
    if (S.corpo) S.corpo.visible = true;
    var rad = Math.PI / 180;
    var leanR = S.lean * rad;
    var kmh = S.ultimoKmh;
    var spdN = clamp(kmh / 260, 0, 1);
    // CABECA ACOMPANHA MAS NAO COLA (dono, 23/11): a cabeca tem inercia propria e atrasa
    // o movimento da moto — e' isso que ele viu no video, mas exagerado. Antes a camera
    // copiava 92% da inclinacao e o olho ia 1,06 m para o lado a 49 graus: a moto saia
    // pela borda direita e a camera nao ia junto. Agora a inclinacao da camera e'
    // filtrada (atraso de ~0,12 s) e o deslocamento lateral do olho fica em 45% do
    // fisico — a cabeca "vira" com o tanque, a moto continua no quadro.
    var alvoLean = S.lean;
    S.leanCam = (S.leanCam === undefined) ? alvoLean
      : S.leanCam + (alvoLean - S.leanCam) * Math.min(1, (dt || 0.016) * 8);
    // EM ALTA O PILOTO SE ABAIXA ATRAS DA BOLHA; parado, senta alto e relaxado (prints
    // 1 e 2 do dono). O slide DINAMICO manda na intensidade: 0 = alto sempre, 1 = deitado.
    var baixaCabeca = POV.din * spdN * 0.38;
    var olhoY = Math.max(0.78, POV.y - baixaCabeca);
    var olho = { x: POV.x, y: olhoY, z: 0 };
    // OLHO PRESO AO QUADRO DA MOTO (dono, 23/11): no video dele, inclinar para a direita
    // faz a camera "rodar" no anti-horario — e' o piloto inclinando a cabeca JUNTO com a
    // moto. Entao olho e alvo giram com o quadro em volta da linha de contato: o cockpit
    // fica sempre no mesmo lugar do enquadramento (antes ele saia do quadro e so' sobrava
    // asfalto) e quem gira e' o mundo. O atraso do leanCam da o contra-movimento.
    // O OLHO NAO GIRA JUNTO: se olho e alvo giram, o lookAt() mantem o "up" do mundo e
    // o horizonte fica RETO (testado: 49 graus de lean, horizonte nivelado). O giro que
    // o dono viu e' o da CABECA — entra como roll da camera, sem mexer no olho, entao o
    // cockpit fica sempre no mesmo lugar do quadro.
    // VOLTADO AO QUE O DONO APROVOU NO VIDEO 01.14 (23/11): "ta bem legal o balanco da
    // camera". O olho cai e desliza para o lado com a inclinacao e a camera rola 72% —
    // e' esse conjunto que da o contra-movimento quando ele joga a moto pro lado.
    // (As tentativas de prender o olho no quadro por localToWorld achatavam o horizonte
    // com lean 49 e o cockpit saia do quadro: desfeitas.)
    var cy = olho.y * Math.cos(leanR), cz = olho.y * Math.sin(leanR) * 0.45;
    // vibracao: motor + asfalto. Sem isso o POV fica de video game velho.
    var v = S.vib || 0.002;
    var ph = (tAcc || 0) * 60;
    var jx = Math.sin(ph * 1.7) * v, jy = Math.cos(ph * 2.3) * v * 0.8;
    // na queda a camera vai para o chao
    var queda = S.queda > 0 ? clamp(S.queda / 2.2, 0, 1) : 0;
    var p = new THREE.Vector3(
      olho.x + jx,
      (cy + jy) * (1 - queda * 0.62),
      cz + Math.sin(leanR) * 0.05
    );
    var t = new THREE.Vector3(28 + spdN * 14, 0.86 - queda * 0.7, -S.vlat * 0.35 + cz * 0.25);
    // CÂNCELADO (dono, 23/11): mover p e t para o mundo AQUI estragou o balanço — o
    // suavizador de posição (camPos) passou a filtrar também o deslocamento da moto e o
    // contra-movimento da cabeça sumiu. O deslocamento horizontal entra DEPOIS do
    // suavizador, no moto-v4 (aplicaCamera), onde não encosta no balanço aprovado.
    // A CAMERA ACOMPANHA A MOTO NA HORIZONTAL (dono, 23/11): "a camera nao ta voltando no
    // sentido horizontal pra acompanhar a posicao final da moto na pista". p e t sao
    // coordenadas LOCAIS do quadro, mas a camera e' posta no MUNDO: quando a moto muda de
    // faixa (S.corpo.position.z = S.lane) o olho continuava plantado em z = 0, o cockpit
    // escorregava para a borda do quadro e nao voltava ao centro.
    // Entra SO' A TRANSLACAO do corpo. Nada de localToWorld girando olho/alvo: a direcao
    // do olhar e o roll ficam exatamente como no video aprovado (moto 49 -> camera 35,
    // atraso de 14 graus = o contra-movimento). Em linha reta bw = 0, entao o balanco
    // aprovado nao muda nem um pouco.
    var bw = new THREE.Vector3();
    try { S.corpo.getWorldPosition(bw); } catch (eB) {}
    // PESO DO ACOMPANHAMENTO (dono, 23/11: "na inercia pra camera seguir a moto no
    // movimento horizontal ... do peso absoluto que ela fica igual estava antes que
    // parava no meio e nao acompanhava a moto ate o peso zero").
    // peso 0  -> k = 1 -> a camera acompanha a moto no MESMO quadro (colada)
    // peso 1  -> atraso de 1,2 s -> a camera chega atrasada, o cockpit para no meio do
    //            quadro e a moto sai pela borda: exatamente o comportamento anterior.
    // PESO DINAMICO (dono, 23/11): "em baixas velocidades ele fica mais pesado, conforme vai
    // aumentando a velocidade a camera fica mais alinhada a moto, chegando a no maximo esses
    // 5% de leveza". Entao o slider vira o PISO: e' o valor que vale em alta velocidade. Nas
    // baixas a camera pesa ate' 0,60 (0,72 s) e vai aliviando ate' o piso em ~110 km/h.
    // Se o slider ja' estiver acima de 0,60, ele manda sozinho (nada de aliviar sem querer).
    var pesoPiso = POV.peso || 0;
    var vPeso = clamp((kmh - 8) / 102, 0, 1);
    vPeso = vPeso * vPeso * (3 - 2 * vPeso);
    var pesoEf = pesoPiso + Math.max(0, 0.60 - pesoPiso) * (1 - vPeso);
    var pesoTau = pesoEf * PESO_TAU;
    S.pesoEf = pesoEf; S.vPeso = vPeso;
    if (S.leadX === undefined) { S.leadX = bw.x; S.leadY = bw.y; S.leadZ = bw.z; }
    var kLead = pesoTau <= 0.002 ? 1 : (1 - Math.exp(-(dt || 0.016) / pesoTau));
    S.leadX += (bw.x - S.leadX) * kLead;
    S.leadY += (bw.y - S.leadY) * kLead;
    S.leadZ += (bw.z - S.leadZ) * kLead;
    if (isFinite(S.leadX)) {
      p.x += S.leadX; p.y += S.leadY; p.z += S.leadZ;
      t.x += S.leadX; t.y += S.leadY; t.z += S.leadZ;
    }
    // EIXO DA MOTO EM MUNDO: sem isso o perseguidor se posiciona usando um alvo
    // desviado (a cabeca olha "para dentro" da curva) e o corpo sai do quadro.
    var fwd = new THREE.Vector3();
    try { S.corpo.getWorldDirection(fwd); } catch (eF) {}
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(1, 0, 0);
    fwd.normalize();
    return {
      p: p, t: t,
      fov: 62 + POV.fov, din: POV.din, spdN: spdN,
      fwd: { x: fwd.x, y: fwd.y, z: fwd.z },
      olhoY: +olhoY.toFixed(3), leanCam: +S.leanCam.toFixed(1),
      peso: +pesoEf.toFixed(2), pesoPiso: +pesoPiso.toFixed(2),
      atrasoPeso: +(PESO_TAU * pesoEf).toFixed(2),
      lead: { x: +(S.leadX || 0).toFixed(2), z: +(S.leadZ || 0).toFixed(2) },
      // a camera rola 72% da inclinacao (com o atraso acima): a moto fica visivel no
      // quadro em vez de sair pela borda. Antes eram 92% e ela fugia da tela.
      // A CABECA INCLINA COM A MOTO (dono, 23/11): inclinar para a direita faz o mundo
      // rodar no anti-horario. Antes eram 72% e o cockpit saia do quadro; agora e' o
      // angulo da propria moto, com o atraso do leanCam dando o contra-movimento.
      roll: (S.leanCam * 0.72 + (queda ? 18 : 0)) * rad
    };
  }

  // ---------------------------------------------------------------- HUD
  function hud() {
    if (S.hud) return S.hud;
    var d = document.createElement('div');
    d.id = 'motoHud';
    d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:0;z-index:128;' +
      'pointer-events:none;display:none;font-family:"JetBrains Mono",monospace';
    d.innerHTML =
      '<div id="mhL" style="position:absolute;left:18px;bottom:16px;color:#e7ecf1;text-shadow:0 2px 12px #000">' +
        '<div style="font-size:9px;letter-spacing:.28em;color:#8b939c">MOTO · HAYABUSA 1340</div>' +
        '<div><span id="mhKmh" style="font-size:56px;font-weight:700;letter-spacing:-.03em">0</span>' +
        '<span style="font-size:11px;letter-spacing:.2em;color:#8b939c"> KM/H</span></div>' +
        '<div style="font-size:10px;letter-spacing:.16em;color:#cfd6dd">MARCHA <b id="mhGear" style="color:#e9a63e">N</b>' +
          ' · <b id="mhRpm">0</b> RPM · <span id="mhVia">0 m</span></div>' +
        // conta-giros: barra com zona vermelha a partir de 9.000 rpm
        '<div style="width:190px;height:5px;background:#1a1e24;border:1px solid #2b3138;position:relative;margin-top:6px">' +
          '<div id="mhTac" style="position:absolute;top:0;bottom:0;left:0;width:0;background:#e9a63e"></div>' +
          '<div style="position:absolute;top:0;bottom:0;left:81.8%;width:18.2%;background:rgba(210,27,27,.35)"></div>' +
        '</div>' +
      '</div>' +
      '<div id="mhR" style="position:absolute;right:18px;bottom:16px;text-align:right;color:#e7ecf1;text-shadow:0 2px 12px #000">' +
        '<div style="font-size:9px;letter-spacing:.28em;color:#8b939c">INCLINAÇÃO</div>' +
        '<div><span id="mhLean" style="font-size:34px;font-weight:700">0</span><span style="font-size:12px;color:#8b939c">°</span></div>' +
        '<div style="width:150px;height:6px;background:#1a1e24;border:1px solid #2b3138;position:relative;margin-left:auto">' +
          '<div id="mhBar" style="position:absolute;top:0;bottom:0;left:50%;width:0;background:#3fb950"></div>' +
          '<div style="position:absolute;top:-4px;bottom:-4px;right:0;width:1px;background:#d21b1b"></div>' +
          '<div style="position:absolute;top:-4px;bottom:-4px;left:0;width:1px;background:#d21b1b"></div>' +
        '</div>' +
        '<div style="font-size:9px;letter-spacing:.14em;color:#8b939c;margin-top:4px">LIMITE <b style="color:#d21b1b">46°</b> · QUEDAS <b id="mhQueda">0</b></div>' +
      '</div>' +
      '<div id="mhC" style="position:absolute;left:50%;transform:translateX(-50%);bottom:14px;' +
        'width:250px;text-align:center;color:#e7ecf1;text-shadow:0 2px 12px #000">' +
        '<div style="font-size:8px;letter-spacing:.3em;color:#8b939c">GÁS · FREIO</div>' +
        '<div style="display:flex;gap:5px;margin-top:4px">' +
          '<div style="flex:1;height:7px;background:#1a1e24;border:1px solid #2b3138;position:relative">' +
            '<div id="mhGas" style="position:absolute;top:0;bottom:0;left:0;width:0;background:#e9a63e"></div></div>' +
          '<div style="flex:1;height:7px;background:#1a1e24;border:1px solid #2b3138;position:relative">' +
            '<div id="mhFreio" style="position:absolute;top:0;bottom:0;left:0;width:0;background:#d21b1b"></div></div>' +
        '</div>' +
        '<div style="font-size:9px;letter-spacing:.14em;color:#cfd6dd;margin-top:5px">EMPINADO <b id="mhPitch" style="color:#e9a63e">0°</b>' +
          ' · MÁX <b id="mhMax">0</b> KM/H</div>' +
      '</div>' +
      '<div id="mhAviso" style="position:absolute;left:50%;transform:translateX(-50%);bottom:120px;' +
        'font-size:13px;letter-spacing:.18em;color:#e7ecf1;text-align:center"></div>';
    document.body.appendChild(d);
    S.hud = d;
    return d;
  }

  function hudOn(on) { hud().style.display = on ? 'block' : 'none'; }

  var _ultAviso = 0;
  function pintarHud(kmh, ent) {
    if (!S.hud) return;
    var g = function (id) { return document.getElementById(id); };
    var k = g('mhKmh'); if (k) k.textContent = Math.round(kmh);
    var gg = g('mhGear'); if (gg) gg.textContent = ent.gear ? String(ent.gear) : 'N';
    var rp = g('mhRpm'); if (rp) rp.textContent = Math.round((ent.rpm || 0) / 10) * 10;
    var vi = g('mhVia'); if (vi) vi.textContent = Math.round(S.dist) + ' m';
    // conta-giros: 0..corte, zona vermelha marcada na barra
    var tac = g('mhTac');
    if (tac) {
      var ft = clamp((ent.rpm || 0) / (ent.redline || 11000), 0, 1);
      tac.style.width = (ft * 100).toFixed(1) + '%';
      tac.style.background = ft > 0.86 ? '#d21b1b' : (ft > 0.7 ? '#e9a63e' : '#3fb950');
    }
    var gp = g('mhGas'); if (gp) gp.style.width = (clamp(S.pedal || 0, 0, 1) * 100).toFixed(0) + '%';
    var fp = g('mhFreio'); if (fp) fp.style.width = (clamp(S.freio || 0, 0, 1) * 100).toFixed(0) + '%';
    var pi = g('mhPitch');
    if (pi) {
      var gr = Math.round((S.pitch || 0) * 180 / Math.PI);
      pi.textContent = gr + '°';
      pi.style.color = gr > 25 ? '#d21b1b' : (gr > 10 ? '#e9a63e' : '#3fb950');
    }
    S.__max = Math.max(S.__max || 0, kmh);
    var mx = g('mhMax'); if (mx) mx.textContent = Math.round(S.__max);
    var ln = g('mhLean'); if (ln) ln.textContent = Math.round(Math.abs(S.lean));
    var bar = g('mhBar');
    if (bar) {
      var f = clamp(Math.abs(S.lean) / DER.limiteInclinacao, 0, 1);
      var w = f * 50;
      bar.style.width = w + '%';
      bar.style.left = (S.lean >= 0 ? 50 : 50 - w) + '%';
      bar.style.background = f > 0.86 ? '#d21b1b' : (f > 0.62 ? '#e9a63e' : '#3fb950');
    }
    var q = g('mhQueda'); if (q) q.textContent = String(S.queda > 0 && S.bati ? (S.__q || 0) : (S.__q || 0));
    // avisos
    var av = g('mhAviso');
    if (av) {
      var now = performance.now();
      var vivo = null;
      for (var i = S.avisos.length - 1; i >= 0; i--) {
        if (now - S.avisos[i].at < S.avisos[i].dur) { vivo = S.avisos[i]; break; }
      }
      av.textContent = vivo ? vivo.t : '';
      av.style.color = vivo && vivo.k === 'bad' ? '#ff5a5a' : '#7ee787';
    }
  }

  // ---------------------------------------------------------------- API
  return {
    dados: DADOS, derivados: DER, lanes: LANES,
    init: init, ativar: ativar, tick: tick, cam: cam, setRival: setRival,
    estado: S,
    // guidon por toque (celular): -1 esquerda, +1 direita, 0 solto
    dirigir: function (d) { teclas.esq = d < 0; teclas.dir = d > 0; },
    relaReal: function () { return { gears: DADOS.relacoes.slice(), final: DER.finalTotal, tire: DER.rTras }; },
    // POV do tanque: leitura e ajuste (o teclado usa [ ] ; ' , .)
    povAtivo: function (on) { POV_VIS = !!on; },
    pov: function () { return { x: POV.x, y: POV.y, fov: POV.fov, din: POV.din, peso: POV.peso }; },
    // CAMERA EXTERNA (dono, 23/11): "quando no modo camera externa, o peso/inercia vai
    // pra 20%". 20% de PESO_TAU = 0,24 s de atraso — o dobro do POV em alta, mas bem
    // menos que o 1,2 s do peso maximo. O moto-v4 le' isso em aplicaCamera().
    pesoExt: function () { return { peso: 0.20, atraso: +(PESO_TAU * 0.20).toFixed(2) }; },
    ajustaPov: function (o) {
      o = o || {};
      // RECUO NEGATIVO (dono, 23/11): ele pediu -1,5 e -2,5 e o slide nao ia. O limite
      // era 0,05 — a camera so' podia ir do garfo ao banco. Agora vai 3 m para tras do
      // eixo traseiro: vira camera de perseguicao baixa, com a moto inteira no quadro.
      if (o.x !== undefined) POV.x = Math.max(-3.00, Math.min(1.30, +o.x));
      if (o.y !== undefined) POV.y = Math.max(0.85, Math.min(1.85, +o.y));
      if (o.fov !== undefined) POV.fov = Math.max(-20, Math.min(30, +o.fov));
      if (o.din !== undefined) POV.din = Math.max(0, Math.min(1, +o.din));
      if (o.peso !== undefined) POV.peso = Math.max(0, Math.min(1, +o.peso));
      salvaPov(); tipPov();
      return { x: POV.x, y: POV.y, fov: POV.fov, din: POV.din, peso: POV.peso };
    },
    info: function () {
      return 'Hayabusa 1340 · ' + Math.round(DER.kmhNoCorte6) + ' km/h no corte em 6a · ' +
        'pneu ' + DADOS.pneuTras + ' (r ' + DER.rTras.toFixed(3) + ' m)';
    },
    // PROVA DA RODA TRASEIRA (23/11): posicao da roda no espaco do CORPO. Se a roda
    // esta presa ao corpo, esta tripla NAO muda quando a moto inclina. Se muda, ela
    // soltou (era o defeito: roda filha de G enquanto o corpo inclinava).
    // ARVORE DO CORPO (diagnostico 23/11): o que esta de fato na cena, visivel ou nao,
    // com caixa em metros. Serve para provar "um modelo so" e achar peca solta.
    corpoWorld: function (v3) { S.corpo.getWorldPosition(v3); return v3; },
    arvore: function () {
      var out = [];
      S.corpo.children.forEach(function (o) {
        var n = 0;
        o.traverse(function (q) { if (q.isMesh) n++; });
        var caixa = null;
        try {
          var bx = new THREE.Box3().setFromObject(o);
          if (isFinite(bx.min.x)) {
            caixa = { min: [+bx.min.x.toFixed(2), +bx.min.y.toFixed(2), +bx.min.z.toFixed(2)],
                      max: [+bx.max.x.toFixed(2), +bx.max.y.toFixed(2), +bx.max.z.toFixed(2)] };
          }
        } catch (eC) {}
        out.push({ nome: o.name || o.type, vis: o.visible, malhas: n, caixa: caixa });
      });
      return { malhaReal: S.malhaReal || null, filhos: out };
    },
    // medicao do peso dinamico da camera (dono, 23/11): piso (alta) x efetivo
    pesoCam: function () { return { piso: +(POV.peso || 0).toFixed(2), efetivo: +(S.pesoEf || 0).toFixed(2), vN: +(S.vPeso || 0).toFixed(2), atraso: +(PESO_TAU * (S.pesoEf || 0)).toFixed(2) }; },
    rodaInfo: function () {
      if (!S.parts || !S.parts.rodaTras || !S.corpo) return null;
      var w = new THREE.Vector3();
      S.parts.rodaTras.getWorldPosition(w);
      var local = S.corpo.worldToLocal(w.clone());
      return {
        pai: (S.parts.rodaTras.parent === S.corpo) ? 'corpo' : 'FORA DO CORPO',
        local: { x: +local.x.toFixed(3), y: +local.y.toFixed(3), z: +local.z.toFixed(3) },
        mundo: { x: +w.x.toFixed(3), y: +w.y.toFixed(3), z: +w.z.toFixed(3) },
        lean: +((S.corpo.rotation.x || 0) * 180 / Math.PI).toFixed(1),
        // rodas do modelo real (pivo proprio): angulo em graus e quantas malhas foram
        // agrupadas. Se isto vier null, o repivote do GLTF nao achou a roda e a roda de
        // codigo continua em cena — e' o sinal de que o giro voltou a ficar parado.
        glb: {
          frente: S.parts.rodaFrenteGLB ? {
            malhas: S.parts.rodaFrenteGLB.children.length,
            ang: +((S.parts.rodaFrenteGLB.rotation.z || 0) * 180 / Math.PI).toFixed(1)
          } : null,
          tras: S.parts.rodaTrasGLB ? {
            malhas: S.parts.rodaTrasGLB.children.length,
            ang: +((S.parts.rodaTrasGLB.rotation.z || 0) * 180 / Math.PI).toFixed(1)
          } : null
        }
      };
    }
  };
})();
