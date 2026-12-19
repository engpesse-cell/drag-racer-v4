/* =====================================================================
   THE MASTER SHIFTER — dinamômetro virtual
   Física e som: Engine Simulator (AngeTheGreat, MIT) em WebAssembly.
   Carro, cela de dinamômetro, câmera, raio-x, escape, falhas e interface: nossos.
   ===================================================================== */
(function () {
  'use strict';

  var LBFT_TO_KGFM = 0.138255;
  var HP_TO_CV = 1.01387;

  // câmbio: as relações que vão para o simulador + diferencial final
  var GEARS = [2.97, 2.07, 1.43, 1.00, 0.84, 0.56];
  var FINAL = 3.42;
  var TIRE_R = 0.335;

  // ---------------------------------------------------------------- frota
  // Motorização FIEL: cada carro usa o motor dele de verdade (arquivo do
  // Engine Simulator), com curso/diâmetro e corte reais do motor original.
  // ============================================================== CATALOGO
  // A frota sai do que a comunidade ja simulou: cada carro usa o .mr de um
  // motor que EXISTE no repositorio do Engine Simulator. Nada de motor
  // inventado. price = preco na garagem; lvl = nivel minimo pra poder comprar.
  // semModelo = motor existe e roda no dinamometro, mas ainda falta a carroceria.
  var CARS = [
    // ---------------- INICIAIS (um sai de graca na primeira conta)
    { id: 'civic', badge: 'I4', nome: 'Honda Civic Si', sub: '1.6 VTEC', disp: '1.6 L',
      node: 'honda_vtec_i4', mr: 'engines/atg-video-1/05_honda_vtec.mr', redline: 8400,
      paint: 0xb8bcc0, price: 9000, lvl: 2, semModelo: true, tank: 45, kg: 1180,
      cfg: { cyl: 4, banks: 1, angle: 0, bore: 0.081, sp: 0.077 } },
    { id: 'ej25', badge: 'H4', nome: 'Subaru Impreza EJ25', sub: '2.5 boxer-4 turbo', disp: '2.5 L',
      node: 'subaru_ej25', mr: 'engines/atg-video-2/01_subaru_ej25_eh.mr', redline: 6500,
      paint: 0x123a44, price: 26000, lvl: 3, tank: 60, kg: 1400,
      cfg: { cyl: 4, banks: 2, angle: 180, bore: 0.0995, sp: 0.079 } },
    { id: 'vr6', badge: 'V6', nome: 'Golf VR6 2.8', sub: '2.8 V6 15°', disp: '2.8 L',
      node: 'v6_60', mr: 'engines/atg-video-2/04_60_degree_v6.mr', redline: 5500,
      paint: 0x2a4a2a, price: 14000, lvl: 2, semModelo: true, tank: 55, kg: 1280,
      cfg: { cyl: 6, banks: 2, angle: 60, bore: 0.082, sp: 0.090 } },

    // ---------------- ENTRADA (baratos, todo mundo comeca aqui)
    // ---------------- INICIAIS GRATIS: os motores mais mansos do kit
    { id: 'kohler', badge: 'V2', nome: 'Kart Kohler CH750', sub: '0.75 V-twin', disp: '0.75 L',
      node: 'kohler_ch750', mr: 'engines/atg-video-1/02_kohler_ch750.mr', redline: 3600,
      paint: 0x7a5a12, price: 0, lvl: 1, start: true, semModelo: true, tank: 8, kg: 180,
      cfg: { cyl: 2, banks: 2, angle: 90, bore: 0.083, sp: 0.079 } },
    { id: 'opala', badge: 'V6', nome: 'Chevrolet Opala 3.8', sub: '3.8 V6 odd-fire', disp: '3.8 L',
      node: 'odd_fire_v6_90', mr: 'engines/atg-video-2/05_odd_fire_v6.mr', redline: 5500,
      paint: 0x6a5a3a, price: 0, lvl: 1, start: true, semModelo: true, tank: 70, kg: 1450,
      cfg: { cyl: 6, banks: 2, angle: 90, bore: 0.095, sp: 0.089 } },
    { id: 'trx', badge: 'I2', nome: 'Honda TRX520 Quad', sub: '0.5 single', disp: '0.5 L',
      node: 'honda_trx520', mr: 'engines/atg-video-1/01_honda_trx520.mr', redline: 5000,
      paint: 0x8a1a10, price: 0, lvl: 1, start: true, semModelo: true, tank: 14, kg: 250,
      cfg: { cyl: 2, banks: 1, angle: 0, bore: 0.096, sp: 0.070 } },
    { id: 'shovel', badge: 'V2', nome: 'Harley Shovelhead', sub: '1.2 V-twin', disp: '1.2 L',
      node: 'harley_davidson_shovelhead', mr: 'engines/atg-video-1/03_harley_davidson_shovelhead.mr',
      redline: 5000, paint: 0x14161a, price: 22000, lvl: 2, semModelo: true, tank: 18, kg: 260,
      cfg: { cyl: 2, banks: 2, angle: 45, bore: 0.089, sp: 0.096 } },
    { id: 'busa', badge: 'I4', nome: 'Suzuki Hayabusa', sub: '1.3 inline-4', disp: '1.3 L',
      node: 'hayabusa_i4', mr: 'engines/atg-video-1/04_hayabusa.mr', redline: 11000,
      paint: 0x1b1b2a, price: 34000, lvl: 3, semModelo: true, tank: 16, kg: 220,
      cfg: { cyl: 4, banks: 1, angle: 0, bore: 0.081, sp: 0.063 } },

    // ---------------- ESPORTIVOS (com carroceria ja modelada)
    { id: 'bmw', badge: 'I6', nome: 'BMW E36 M52B28', sub: '2.8 inline-6', disp: '2.8 L',
      node: 'M52B28', mr: 'engines/bmw/M52B28.mr', redline: 6500, paint: 0x1b2430,
      price: 32000, lvl: 2, tank: 62, kg: 1320,
      cfg: { cyl: 6, banks: 1, angle: 0, bore: 0.084, sp: 0.084 } },
    { id: 'audi', badge: 'I5', nome: 'Audi Quattro B2', sub: '2.2 inline-5 turbo', disp: '2.2 L',
      node: 'audi_i5_2_2L', mr: 'engines/audi/i5.mr', redline: 7500, paint: 0x2e3a45,
      price: 38000, lvl: 2, tank: 70, kg: 1290,
      cfg: { cyl: 5, banks: 1, angle: 0, bore: 0.081, sp: 0.0864 } },
    { id: 'c10', badge: 'V8', nome: 'Chevy C10 454', sub: '7.4 V8 big-block', disp: '7.4 L',
      node: 'chevy_454', mr: 'engines/chevrolet/chev_truck_454.mr', redline: 5500,
      paint: 0x4a3a1a, price: 42000, lvl: 2, semModelo: true, tank: 95, kg: 1900,
      cfg: { cyl: 8, banks: 2, angle: 90, bore: 0.108, sp: 0.101 } },
    { id: 'ls', badge: 'V8', nome: 'Corvette C5 LS1', sub: '5.7 V8 90°', disp: '5.7 L',
      node: 'ls_v8', mr: 'engines/atg-video-2/07_gm_ls.mr', redline: 6200, paint: 0x4a2c12,
      price: 48000, lvl: 3, tank: 68, kg: 1450,
      cfg: { cyl: 8, banks: 2, angle: 90, bore: 0.099, sp: 0.092 } },
    { id: '2jz', badge: 'I6', nome: 'Toyota Supra 2JZ-GTE', sub: '3.0 inline-6 biturbo', disp: '3.0 L',
      node: 't2jz', mr: 'engines/atg-video-2/03_2jz.mr', redline: 7000, paint: 0x3a1a1a,
      price: 56000, lvl: 3, tank: 60, kg: 1500,
      cfg: { cyl: 6, banks: 1, angle: 0, bore: 0.086, sp: 0.086 } },
    { id: 'ej22b', badge: 'H4', nome: 'Impreza 22B STi', sub: '2.5 boxer turbo', disp: '2.5 L',
      node: 'subaru_ej25', mr: 'engines/atg-video-2/01_subaru_ej25_eh.mr', redline: 6800,
      paint: 0x1a3a8f, price: 62000, lvl: 3, tank: 50, kg: 1270,
      cfg: { cyl: 4, banks: 2, angle: 180, bore: 0.0995, sp: 0.079 } },

    // ---------------- EXOTICOS
    { id: 'radial5', badge: 'R5', nome: 'Avião Radial 5', sub: 'radial de 5', disp: '4.6 L',
      node: 'radial_5', mr: 'engines/atg-video-1/08_radial_5.mr', redline: 3000,
      paint: 0x6a6a5a, price: 90000, lvl: 5, semModelo: true, tank: 200, kg: 900,
      cfg: { cyl: 5, banks: 1, angle: 0, bore: 0.120, sp: 0.120 } },
    { id: 'radial9', badge: 'R9', nome: 'Avião Radial 9', sub: 'radial de 9', disp: '9.0 L',
      node: 'radial_9', mr: 'engines/atg-video-2/09_radial_9.mr', redline: 3000,
      paint: 0x51544a, price: 130000, lvl: 6, semModelo: true, tank: 350, kg: 1400,
      cfg: { cyl: 9, banks: 1, angle: 0, bore: 0.140, sp: 0.140 } },
    { id: 'ferrari', badge: 'V8', nome: 'Ferrari 458 Italia', sub: '4.5 V8 90°', disp: '4.5 L',
      // nosso .mr corrigido: camara 48.9 cc (12.5:1), massas reais, plenum e
      // comando medidos no banco. O original da comunidade fica no acervo pra
      // comparar (engines/atg-video-2/08_ferrari_f136_v8.mr).
      node: 'f136_v8', mr: 'engines/ferrari/f136_v8.mr', redline: 9000,
      paint: 0x8a1010, price: 148000, lvl: 7, tank: 86, kg: 1485, layout: 'mid',
      cfg: { cyl: 8, banks: 2, angle: 90, bore: 0.094, sp: 0.081 } },
    { id: 'lfa', badge: 'V10', nome: 'Lexus LFA', sub: '4.8 V10 72°', disp: '4.8 L',
      node: 'lr_gue_v10', mr: 'engines/atg-video-2/10_lfa_v10.mr', redline: 9000,
      paint: 0xd8d8d0, price: 175000, lvl: 8, semModelo: true, tank: 70, kg: 1480,
      cfg: { cyl: 10, banks: 2, angle: 72, bore: 0.088, sp: 0.079 } },
    { id: 'merlin', badge: 'V12', nome: 'P-51 Mustang Merlin', sub: '27 L V12', disp: '27 L',
      node: 'merlin_v12', mr: 'engines/atg-video-2/11_merlin_v12.mr', redline: 3000,
      paint: 0x5a5f4a, price: 260000, lvl: 9, semModelo: true, tank: 600, kg: 4500,
      cfg: { cyl: 12, banks: 2, angle: 60, bore: 0.140, sp: 0.152 } },
    { id: 'f1', badge: 'V12', nome: 'Ferrari 412 T2 (F1)', sub: '3.0 V12 F1', disp: '3.0 L',
      node: 'ferrari_412_t2_v12', mr: 'engines/atg-video-2/12_ferrari_412_t2.mr', redline: 18000,
      paint: 0x9a1a10, price: 340000, lvl: 10, semModelo: true, tank: 200, kg: 505,
      cfg: { cyl: 12, banks: 2, angle: 65, bore: 0.080, sp: 0.050 } }
  ];



  var st = {
    screen: 'garage', car: null, env: 'dyno',
    rpm: 0, torque: 0, power: 0, throttle: 0, redline: 7500, cyls: 0,
    pulling: false, pullStart: 0, bins: {}, peakT: null, peakP: null,
    angle: 0, heat: 0, loading: false, xray: 0, xrayT: 0,
    gear: 0, auto: true, shiftAt: 0, shiftAlvo: null, shiftT0: 0, brake: 10, wRpm: 0, starting: false,
    tune: { timing: 0, afr: 12.5, cam: 0, afrStock: 12.5 },
    fuel: { cap: 45, level: 45, rate: 0, lastMoles: -1, lastT: 0, dry: false },
    shake: true, cutFx: true, cine: 0, cam: 'auto', orbit: { yaw: 0.62, pitch: 0.30, dist: 5.2 },
    exh: { len: 0, prim: 0, dia: 0, flowPct: 100, decay: 0, side: 'ambos',
           stock: { len: 6, prim: 254, dia: 100, flow: 0.0064, decay: 0.5 } },
    faults: { ign: 1, mis: 0, rev: 0 }
  };

  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (t) { return t * t * (3 - 2 * t); };
  var BUILD = "202611151111";
  window.__BUILD = BUILD;
  // GUARDA DE CACHE: o index.html diz qual build deve rodar. Se o app.js veio do
  // cache (build diferente), recarrega uma vez com endereco novo.
  (function guardBuild() {
    var want = (document.querySelector('meta[name="build"]') || {}).content;
    if (!want || want === BUILD) return;
    try {
      if (sessionStorage.getItem('fixBuild') === want) return;
      sessionStorage.setItem('fixBuild', want);
    } catch (eG) {}
    location.replace(location.pathname + '?v=' + want + location.hash);
  })();
  try { var bt = document.getElementById('buildTag'); if (bt) bt.textContent = 'build ' + BUILD; } catch (eB) {}
  var isMobile = window.matchMedia('(max-width: 760px), (max-height: 520px)').matches;
  var QS = new URLSearchParams(location.search);
  var NO_RENDER = QS.get('t') === 'audio';
  // FISICA DE MASSA E O PADRAO AGORA. Sem ela o giro e comandado por servo e o
  // carro nunca anda: no dinamometro o peso dos roletes nao existia de fato e na
  // rua nao havia peso nenhum. ?m=servo volta ao modelo antigo para comparar.
  // ATENCAO: o modelo de massa ainda segura o motor na lenta (medido: 900 rpm
  // com pedal no fundo, nas duas pistas). Fica atras de ?m=massa ate fechar.
  var MASS = QS.get('m') === 'massa';
  // o motor roda num Worker (thread proprio). ?w=0 desliga para comparar.
  // DESLIGADO por padrao enquanto a ligacao com o worklet nao estiver estavel.
  // Para testar: ?w=1. O thread separado funciona (medido: 7500 rpm, torque
  // oscilando 68-275 dentro do worker), falta a fila de audio nao afogar.
  // Worker LIGADO por padrao. Se a maquina nao der conta (o proprio worker mede e
  // reporta), o app recarrega uma vez sem ele e lembra na sessao — sem o dono
  // precisar entender nada. ?w=0 desliga, ?w=1 forca.
  // Worker: pronto e funcional, mas LIGADO SOB DEMANDA (?w=1). Nesta maquina de
  // 4 nucleos com 8 servicos ele ficou mais lento que o thread principal (47,9 ms
  // por bloco contra 17,6), entao nao entra como padrao — no Mac do dono deve
  // sobrar nucleo, mas eu nao troco o que funciona por aposta.
  var WORKER = (typeof Worker !== 'undefined') && QS.get('w') === '1';   // modo teste: só física e áudio
  // qualidade: 'auto' cai de degrau sozinho se o aparelho não der conta
  var Q = { level: (QS.get('q') || 'auto'), step: 0, pr: 1, shadow: !isMobile, bloom: 1, lights: 1 };

  // ================================================================ RENDER
  var canvas = $('gl');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.4 : 1.6));
  Q.pr = renderer.getPixelRatio();
  renderer.shadowMap.enabled = !isMobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  var ENV_BENCH = null;
  scene.background = new THREE.Color(0x06070a);
  scene.fog = new THREE.FogExp2(0x06070a, 0.115);
  var camera = new THREE.PerspectiveCamera(isMobile ? 46 : 36, 1, 0.06, 2200);

  (function buildEnv() {
    var pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    var s = new THREE.Scene();
    s.background = new THREE.Color(0x090b0d);
    function panel(w, h, x, y, z, rx, ry, col, k) {
      var m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide });
      var mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
      mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, 0);
      s.add(mesh);
    }
    panel(11, 3.4, 0, 4.8, 0, Math.PI / 2, 0, 0xfff0dc, 0.52);
    panel(8, 5, -6.2, 1.2, -1.6, 0, Math.PI / 2.4, 0x6f95ad, 0.38);
    panel(7, 4.5, 6.0, 0.5, 1.2, 0, -Math.PI / 2.6, 0xffb066, 0.30);
    panel(14, 10, 0, -3.4, 0, -Math.PI / 2, 0, 0x121820, 0.5);
    var rt = pmrem.fromScene(s, 0.03);
    scene.environment = rt.texture;
    ENV_BENCH = rt.texture;
    pmrem.dispose();
  })();

  var key = new THREE.DirectionalLight(0xfff4e2, 1.55);
  key.position.set(4.0, 6.4, 3.0);
  if (!isMobile) {
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -4; key.shadow.camera.right = 4;
    key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
    key.shadow.bias = -0.0014;
  }
  scene.add(key);
  var rim = new THREE.DirectionalLight(0x7fb0ff, 1.15); rim.position.set(-5.4, 2.2, -4.2); scene.add(rim);
  var back = new THREE.DirectionalLight(0xbcd8ff, 1.05); back.position.set(-3.0, 3.4, -5.2); scene.add(back);
  var fill = new THREE.DirectionalLight(0xbfd2dc, 0.34); fill.position.set(-2.0, 0.8, 4.2); scene.add(fill);
  var heatL = new THREE.PointLight(0xff5a1e, 0, 3.4, 2); heatL.position.set(0.9, 0.35, -0.9); scene.add(heatL);
  var flashL = new THREE.PointLight(0xffd9a0, 0, 1.6, 2); scene.add(flashL);
  var EXTRA_LIGHTS = [];   // preenchido depois que todas as luzes existem
  var gantry1 = new THREE.SpotLight(0xe8f0ff, 1.35, 9, 0.62, 0.55, 1.4);
  gantry1.position.set(0.4, 3.0, 0.2); gantry1.target.position.set(0.6, 0.4, 0); scene.add(gantry1); scene.add(gantry1.target);
  var gantry2 = new THREE.SpotLight(0xffc98a, 0.85, 8, 0.7, 0.6, 1.5);
  gantry2.position.set(-2.0, 2.6, 0.6); gantry2.target.position.set(-1.2, 0.3, 0); scene.add(gantry2); scene.add(gantry2.target);

  // ---------------------------------------------------------------- materiais
  function makeGrain(size) {
    var c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d'); var img = g.createImageData(size, size);
    for (var i = 0; i < size * size; i++) {
      var v = 168 + (Math.random() * 2 - 1) * 46;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2.6, 2.6);
    return t;
  }
  var GRAIN = makeGrain(256);

  var M = {
    block: new THREE.MeshStandardMaterial({ color: 0x0e1114, metalness: 0.6, roughness: 0.62, envMapIntensity: 0.32 }),
    alu: new THREE.MeshStandardMaterial({ color: 0x5b6268, metalness: 1, roughness: 0.52, roughnessMap: GRAIN, bumpMap: GRAIN, bumpScale: 0.0035, envMapIntensity: 0.42 }),
    aluDark: new THREE.MeshStandardMaterial({ color: 0x3a4147, metalness: 1, roughness: 0.58, roughnessMap: GRAIN, bumpMap: GRAIN, bumpScale: 0.0035, envMapIntensity: 0.45 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xa9b0b7, metalness: 1, roughness: 0.32, roughnessMap: GRAIN, bumpMap: GRAIN, bumpScale: 0.0035, envMapIntensity: 0.5 }),
    copper: new THREE.MeshStandardMaterial({ color: 0x4a2a18, metalness: 1, roughness: 0.44, emissive: 0xff3a08, emissiveIntensity: 0, envMapIntensity: 0.55 }),
    black: new THREE.MeshStandardMaterial({ color: 0x090b0d, metalness: 0.45, roughness: 0.75, envMapIntensity: 0.35 }),
    bore: new THREE.MeshStandardMaterial({ color: 0x030406, metalness: 0.3, roughness: 0.92, envMapIntensity: 0.3 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0a0b0c, metalness: 0.1, roughness: 0.95, envMapIntensity: 0.2 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0d1418, metalness: 0.9, roughness: 0.12, transparent: true, opacity: 0.72, envMapIntensity: 1.1 }),
    paint: null,
    floor: new THREE.MeshStandardMaterial({ color: 0x05070a, metalness: 0.86, roughness: 0.26, envMapIntensity: 0.34 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x090b0d, metalness: 0.12, roughness: 0.92, envMapIntensity: 0.1 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x22282d, metalness: 1, roughness: 0.55, envMapIntensity: 0.5 }),
    hazard: new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.2, roughness: 0.7, emissive: 0x2a1f00, emissiveIntensity: 1 }),
    emit: new THREE.MeshBasicMaterial({ color: 0xfff2d6 }),
    emitAmber: new THREE.MeshBasicMaterial({ color: 0xe9a63e }),
    emitRed: new THREE.MeshBasicMaterial({ color: 0xd33a2c })
  };

  // ================================================================ CELA
  var cell = new THREE.Group(); scene.add(cell);

  var floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), M.floor);
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0; floor.receiveShadow = true; cell.add(floor);

  // piso pintado da bancada
  (function paintFloor() {
    var hazard = new THREE.MeshStandardMaterial({ color: 0xb39422, metalness: 0.15, roughness: 0.8, emissive: 0x120d00, emissiveIntensity: 1 });
    var pad = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 7.0),
      new THREE.MeshStandardMaterial({ color: 0x05070a, metalness: 0.55, roughness: 0.48, envMapIntensity: 0.12 }));
    pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.004, 0); cell.add(pad);
    [-2.75, 2.75].forEach(function (x) {
      var s = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 7.0), hazard);
      s.rotation.x = -Math.PI / 2; s.position.set(x, 0.006, 0); cell.add(s);
    });
    [-3.45, 3.45].forEach(function (z) {
      var s = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.12), hazard);
      s.rotation.x = -Math.PI / 2; s.position.set(0, 0.006, z); cell.add(s);
    });
  })();

  (function walls() {
    var back = new THREE.Mesh(new THREE.PlaneGeometry(22, 7), M.concrete);
    back.position.set(0, 3.5, -6.0); cell.add(back);
    var left = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), M.concrete);
    left.rotation.y = Math.PI / 2; left.position.set(-7.0, 3.5, 0); cell.add(left);
    var right = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), M.concrete);
    right.rotation.y = -Math.PI / 2; right.position.set(7.0, 3.5, 0); cell.add(right);

    // faixa de perigo no pé da parede do fundo
    var hz = new THREE.Mesh(new THREE.PlaneGeometry(22, 0.16), M.hazard);
    hz.position.set(0, 0.09, -5.98); cell.add(hz);
    // faixa de LED alta na parede do fundo
    var led = new THREE.Mesh(new THREE.PlaneGeometry(20, 0.03), M.emitAmber);
    led.position.set(0, 2.62, -5.97); cell.add(led);
    // placa luminosa com o nome
    var boxSign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 0.06), M.steelDark);
    boxSign.position.set(3.6, 3.4, -5.95); cell.add(boxSign);
    var sign = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 0.4), new THREE.MeshBasicMaterial({ color: 0x1b2027 }));
    sign.position.set(3.6, 3.4, -5.91); cell.add(sign);
  })();

  // ---------------------------------------------------------------- dinamômetro
  var dyno = { rollers: [], rollerSpin: 0, straps: [], fan: null };
  (function buildDyno() {
    var frame = new THREE.Group(); cell.add(frame); dyno.frame = frame;
    var lamp = new THREE.MeshStandardMaterial({ color: 0x2a3036, metalness: 1, roughness: 0.5, envMapIntensity: 0.6 });

    // dois roletes por lado, tocando o pneu traseiro
    [-1, 1].forEach(function (sz) {
      [-0.26, 0.26].forEach(function (dx) {
        var r = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 3.1, 34), M.steelDark);
        r.rotation.x = Math.PI / 2;
        r.position.set(-1.30 + dx, 0.165, 0);
        r.castShadow = !isMobile; r.receiveShadow = !isMobile;
        // frisos: mostram o giro
        for (var s = 0; s < 8; s++) {
          var stp = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.336, 0.055), lamp);
          stp.position.set(0.162, 0, 0);
          var gg = new THREE.Group(); gg.rotation.y = (s / 8) * Math.PI * 2; gg.add(stp);
          r.add(gg);
        }
        frame.add(r); dyno.rollers.push(r);
      });
    });

    // quadro da bancada
    var rail = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 3.4), lamp);
    rail.position.set(-1.30, 0.03, 0); frame.add(rail);
    [-1.62, 1.62].forEach(function (z) {
      var ch = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 0.14), lamp);
      ch.position.set(-1.30, 0.09, z); frame.add(ch);
      var hz = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 0.015), M.hazard);
      hz.position.set(-1.30, 0.16, z * 0.995); frame.add(hz);
    });

    // ventoinha de arrefecimento à frente
    var stand = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.10, 1.55, 12), lamp);
    stand.position.set(3.9, 0.78, -1.75); frame.add(stand);
    var housing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 10, 36), lamp);
    housing.position.set(3.9, 1.55, -1.75); housing.rotation.y = Math.PI / 2; frame.add(housing);
    var fan = new THREE.Group();
    for (var b = 0; b < 6; b++) {
      var blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.36, 0.16), M.aluDark);
      blade.position.set(0, 0.21, 0); blade.rotation.y = 0.44;
      var bg = new THREE.Group(); bg.rotation.x = (b / 6) * Math.PI * 2; bg.add(blade);
      fan.add(bg);
    }
    fan.position.set(3.9, 1.55, -1.75); fan.rotation.z = Math.PI / 2;
    frame.add(fan); dyno.fan = fan;

    // cintas sobre o pneu traseiro
    [-1, 1].forEach(function (sz) {
      var strap = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.014, 1.06), M.black);
      strap.position.set(-1.30, 0.36, sz * 0.86);
      strap.rotation.x = sz * 0.16;
      frame.add(strap); dyno.straps.push(strap);
    });
  })();

  // monitor na parede com o gráfico real
  var monCanvas = document.createElement('canvas');
  monCanvas.width = 640; monCanvas.height = 360;
  var monCtx = monCanvas.getContext('2d');
  var monTex = new THREE.CanvasTexture(monCanvas);
  (function monitor() {
    var housing = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.16, 0.07), M.black);
    housing.position.set(-3.4, 2.05, -5.9); cell.add(housing);
    var screen = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.06),
      new THREE.MeshBasicMaterial({ map: monTex, toneMapped: false }));
    screen.position.set(-3.4, 2.05, -5.85); cell.add(screen);
  })();

  // partículas
  var DUST = isMobile ? 200 : 420;
  var dustGeo = new THREE.BufferGeometry();
  var dpos = new Float32Array(DUST * 3), dspd = new Float32Array(DUST);
  for (var d = 0; d < DUST; d++) {
    dpos[d * 3] = (Math.random() - 0.5) * 10;
    dpos[d * 3 + 1] = Math.random() * 3.2;
    dpos[d * 3 + 2] = (Math.random() - 0.5) * 10;
    dspd[d] = 0.004 + Math.random() * 0.016;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  cell.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xc8d2d9, size: 0.008, transparent: true, opacity: 0.22, depthWrite: false,
    blending: THREE.AdditiveBlending, sizeAttenuation: true
  })));

  // ================================================================ MOTOR
  var rodGeo = new THREE.CylinderGeometry(0.019, 0.019, 1, 8, 1, true);
  var UP = new THREE.Vector3(0, 1, 0);
  var motor = null, motorScale = 1, refs = { pistons: [], rods: [], headers: [], cyls: [] };

  function box(w, h, dp, mat) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), mat); }
  function cyl(rt, rb, h, seg, mat) { return new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); }

  function plate(w, h, holes, thick, mat) {
    var sh = new THREE.Shape();
    sh.moveTo(-w / 2, -h / 2); sh.lineTo(w / 2, -h / 2); sh.lineTo(w / 2, h / 2); sh.lineTo(-w / 2, h / 2); sh.lineTo(-w / 2, -h / 2);
    (holes || []).forEach(function (ho) {
      var p = new THREE.Path();
      if (ho.rect) {
        p.moveTo(ho.x - ho.rect[0] / 2, ho.y - ho.rect[1] / 2);
        p.lineTo(ho.x + ho.rect[0] / 2, ho.y - ho.rect[1] / 2);
        p.lineTo(ho.x + ho.rect[0] / 2, ho.y + ho.rect[1] / 2);
        p.lineTo(ho.x - ho.rect[0] / 2, ho.y + ho.rect[1] / 2);
        p.lineTo(ho.x - ho.rect[0] / 2, ho.y - ho.rect[1] / 2);
      } else { p.absarc(ho.x, ho.y, ho.r, 0, Math.PI * 2, true); }
      sh.holes.push(p);
    });
    return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 22 }), mat);
  }

  function buildEngine(cfg) {
    var G = new THREE.Group();
    var perBank = cfg.cyl / cfg.banks;
    var sp = cfg.sp, len = (perBank - 1) * sp;
    var angles = cfg.banks === 1 ? [0] : [cfg.angle, -cfg.angle];
    var R = 0.125, L = 0.60, WALL_H = 0.26;

    refs = { pistons: [], rods: [], fly: null, butterfly: null, headers: [], cyls: [] };

    var base = box(len + 0.58, 0.22, 0.30, M.block); base.position.y = -0.19; G.add(base);
    var pan = box(len + 0.46, 0.16, 0.22, M.black); pan.position.y = -0.33; G.add(pan);
    for (var bl = 0; bl < 6; bl++) {
      var bolt = cyl(0.018, 0.018, 0.026, 6, M.steel);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(-len / 2 - 0.10 + bl * (len + 0.20) / 5, -0.14, 0.152);
      G.add(bolt);
    }

    var shaft = cyl(0.055, 0.055, len + 0.94, 16, M.steel);
    shaft.rotation.z = Math.PI / 2; G.add(shaft);

    var fly = new THREE.Group();
    fly.position.x = -(len / 2 + 0.47);
    var flyDisc = cyl(0.19, 0.19, 0.045, 40, M.alu); flyDisc.rotation.z = Math.PI / 2; fly.add(flyDisc);
    var flyRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 10, 40), M.aluDark); flyRim.rotation.y = Math.PI / 2; fly.add(flyRim);
    for (var s = 0; s < 8; s++) {
      var spoke = box(0.028, 0.022, 0.32, M.aluDark);
      spoke.position.set(0, Math.cos(s * Math.PI / 4) * 0.088, Math.sin(s * Math.PI / 4) * 0.088);
      spoke.rotation.x = s * Math.PI / 4; fly.add(spoke);
    }
    var mark = box(0.048, 0.016, 0.05, M.steel); mark.position.set(0, 0.155, 0); fly.add(mark);
    G.add(fly); refs.fly = fly;

    angles.forEach(function (aDeg, bi) {
      var a = aDeg * Math.PI / 180;
      var bg = new THREE.Group(); bg.rotation.x = a; G.add(bg);

      [1, -1].forEach(function (sg) {
        var wp = plate(len + 0.50, WALL_H, [{ x: 0, y: 0.02, rect: [len + 0.16, 0.15] }], 0.045, M.aluDark);
        wp.position.set(0, WALL_H / 2 - 0.03, sg * 0.155); bg.add(wp);
      });

      for (var hi = 0; hi < perBank; hi++) {
        var liner = new THREE.Mesh(new THREE.CylinderGeometry(cfg.bore * 1.09, cfg.bore * 1.09, 0.38, 24, 1, true), M.alu);
        liner.position.set(-len / 2 + hi * sp, 0.21, 0);
        liner.material.side = THREE.DoubleSide;
        bg.add(liner);
        var lip = new THREE.Mesh(new THREE.TorusGeometry(cfg.bore * 1.09, 0.008, 8, 28), M.steel);
        lip.rotation.x = Math.PI / 2; lip.position.set(-len / 2 + hi * sp, 0.40, 0); bg.add(lip);
      }

      for (var i = 0; i < perBank; i++) {
        var x = -len / 2 + i * sp;
        var curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(x, 0.30, 0.14),
          new THREE.Vector3(x, 0.24, 0.26),
          new THREE.Vector3(x, 0.02, 0.31),
          new THREE.Vector3(x, -0.16, 0.31),
          new THREE.Vector3(len / 2 + 0.26, -0.22, 0.30),
          new THREE.Vector3(len / 2 + 0.44, -0.26, 0.22)
        ]);
        var tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.028, 8, false), M.copper);
        bg.add(tube); refs.headers.push(tube);

        var piston = cyl(cfg.bore * 0.97, cfg.bore * 0.97, 0.17, 22, M.aluDark);
        var crown = cyl(cfg.bore * 0.99, cfg.bore * 0.99, 0.020, 22, M.steel);
        crown.position.y = 0.085; piston.add(crown);
        bg.add(piston);

        var rod = new THREE.Mesh(rodGeo, M.steel); bg.add(rod);

        // brilho de combustão dentro do cilindro (só aparece no raio-x / puxada)
        var spark = new THREE.Mesh(new THREE.SphereGeometry(cfg.bore * 0.55, 12, 10),
          new THREE.MeshBasicMaterial({ color: 0xffb457, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
        spark.position.set(x, 0.36, 0);
        bg.add(spark);

        var phase = (i * (Math.PI * 2 / perBank)) + (bi * Math.PI / perBank);
        var idx = bi * perBank + i;
        refs.pistons.push({ m: piston, x: x, phase: phase, a: a });
        refs.rods.push({ m: rod, x: x });
        refs.cyls.push({ mesh: spark, x: x, phase: phase, a: a, idx: idx });
      }
    });

    var tb = cyl(0.068, 0.068, 0.11, 18, M.aluDark);
    tb.rotation.z = Math.PI / 2; tb.position.set(len / 2 + 0.30, 0.10, 0.28); G.add(tb);
    var bf = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.010, 18), M.steel);
    bf.rotation.x = Math.PI / 2; bf.position.set(len / 2 + 0.355, 0.10, 0.28); G.add(bf);
    refs.butterfly = bf;

    [-1, 1].forEach(function (sgn) {
      var mnt = box(0.13, 0.14, 0.28, M.black);
      mnt.position.set(sgn * (len / 2 + 0.12), -0.24, 0); G.add(mnt);
    });

    G.traverse(function (n) { if (n.isMesh) { n.castShadow = !isMobile; n.receiveShadow = !isMobile; } });
    return G;
  }

  // ================================================================ CARRO
  var carObj = new THREE.Group();
  scene.add(carObj);

  // carrocerias CC0 (Kenney, via pack car-kit): corpo e rodas em nós separados
  // Kenney/KayKit: CC0. Ferrari 458 Italia: modelo de vicent091036 (Sketchfab).
  var MODEL_CFG = {
    // Audi Quattro B2 REAL (Sketchfab). O arquivo e Z-up com frente em Y:
    // rotX poe de pe, rotY aponta a frente para +X. 4 rotas de pneu por material.
    // SÓ modelos reais (Sketchfab). Os caixotes genéricos do Kenney saíram do jogo.
    // A orientação é medida no próprio arquivo: se o comprimento vem em Y o carro
    // é deitado (rotX); se vem em Z, gira (rotY). Assim unidade (m, cm, mm) e eixo
    // não importam — o que vale é a caixa do modelo.
    audi:    { file: 'audi/scene', ext: '.gltf', rotX: -Math.PI / 2, rotY: Math.PI / 2,
               len: 4.30, squash: [1, 1, 1], real: true },
    bmw:     { file: 'bmw/scene', ext: '.gltf', len: 4.43, squash: [1, 1, 1], real: true },
    '2jz':   { file: 'supra/scene', ext: '.gltf', rotX: -Math.PI / 2, rotY: Math.PI / 2,
               len: 4.62, squash: [1, 1, 1], real: true },
    ls:      { file: 'ls/scene', ext: '.gltf', rotX: -Math.PI / 2, rotY: Math.PI / 2,
               len: 4.50, squash: [1, 1, 1], real: true },
    ej25:    { file: 'impreza/scene', ext: '.gltf', rotY: Math.PI / 2,
               len: 4.35, squash: [1, 1, 1], real: true },
    ej22b:   { file: 'impreza/scene', ext: '.gltf', rotY: Math.PI / 2,
               len: 4.35, squash: [1, 1, 1], real: true },
    ferrari: { file: 'ferrari', rotY: -Math.PI / 2, len: 4.50, squash: [1, 1, 1], real: true, draco: true, ao: true }
  };
  var GLB = { loader: null, draco: null, cache: {}, cur: null, wheels: [], spin: [], bodyMats: [], cabinMats: [], ready: false,
    shellMats: [], glassMats: [], interiorMats: [] };
  if (typeof THREE.GLTFLoader === 'function') {
    GLB.loader = new THREE.GLTFLoader();
    if (THREE.DRACOLoader) {
      var dl = new THREE.DRACOLoader();
      dl.setDecoderPath('models/draco/');
      GLB.loader.setDRACOLoader(dl);
    }
    if (typeof THREE.DRACOLoader === 'function') {
      GLB.draco = new THREE.DRACOLoader();
      GLB.draco.setDecoderPath('models/draco/');
      GLB.loader.setDRACOLoader(GLB.draco);
    }
  }

  // carrocerias geradas ficam registradas para poderem ser removidas
  window.__GERADOS = window.__GERADOS || [];
  function limparGerados() {
    (window.__GERADOS || []).forEach(function (g) {
      try { if (g.parent) g.parent.remove(g); } catch (e) {}
    });
    window.__GERADOS = [];
    if (GLB.gen) {
      try { if (GLB.gen.parent) GLB.gen.parent.remove(GLB.gen); } catch (e) {}
      GLB.gen = null;
    }
  }

  function placeModel(car) {
    if (!GLB.loader || NO_RENDER) return;
    limparGerados();
    // CARRO SEM CARROCERIA: motor roda no dinamometro, mas nao inventa modelo
    // de outro carro (era o bug de "escolhi X e apareceu Y").
    var cfg = MODEL_CFG[car.id];
    if (!cfg) {
      // SEM MALHA IMPORTADA: gera a carroceria em codigo (corpo.js).
      if (GLB.cur) { scene.remove(GLB.cur); GLB.cur = null; }
      if (GLB.gen) { scene.remove(GLB.gen); GLB.gen = null; }
      GLB.wheels = []; GLB.spin = [];
      if (false && typeof window.buildBody === 'function') {
        var G2 = window.buildBody(car);
        // assenta no chao pela caixa real (rodas no piso, nao afundadas)
        var b2 = new THREE.Box3().setFromObject(G2);
        G2.position.y = 0.015 - b2.min.y;
        G2.position.x = -(b2.min.x + b2.max.x) / 2;
        scene.add(G2);
        GLB.gen = G2; GLB.cur = G2; window.__GERADOS.push(G2);
        st.semCarroceria = false;
        // interior do gerador tambem serve de cockpit
        GLB.cock = null;
        console.log('[3d] carroceria gerada: ' + (window.BODY_TIPOS[car.id] || 'sedan') + ' ' + car.nome);
      } else {
        st.semCarroceria = true;
      }
      return;
    }
    st.semCarroceria = false;
    var name = cfg.file;
    var done = function (root) {
      if (GLB.cur) { scene.remove(GLB.cur); }
      GLB.wheels = []; GLB.bodyMats = []; GLB.cabinMats = []; GLB.spin = []; GLB.wheelSpin = [];
      GLB.shellMats = []; GLB.glassMats = []; GLB.interiorMats = []; GLB.glassMat = null;
      var fs = root.userData.fitScale || 1;
      var sq = root.userData.squash || [1, 1, 1];
      root.scale.set(fs * sq[0], fs * sq[1], fs * sq[2]);
      // ORIENTACAO MEDIDA, nao palpite: olha a caixa do modelo e deita/endireita.
      // (o gltf do Sketchfab pode vir Z-up ou Y-up; o eixo longo diz qual e qual)
      var bx0 = new THREE.Box3().setFromObject(root), sz0 = bx0.getSize(new THREE.Vector3());
      if (sz0.y > Math.max(sz0.x, sz0.z) * 1.15) { root.rotateX(root.userData.rotX || -Math.PI / 2); }
      root.updateMatrixWorld(true);
      bx0.setFromObject(root); sz0 = bx0.getSize(new THREE.Vector3());
      // comprimento tem de estar em X (frente e traseira no eixo da bancada)
      if (sz0.z > sz0.x * 1.15) root.rotateY(root.userData.rotY || -Math.PI / 2);
      root.updateMatrixWorld(true);
      var bb = new THREE.Box3().setFromObject(root);
      var sz = bb.getSize(new THREE.Vector3());
      // assenta nos roletes: o pneu traseiro encosta nos dois roletes
      var lift = 0;
      var rear = null;
      root.updateMatrixWorld(true);
      root.traverse(function (o) {
        if (o.name && /^(wheel|rim)/i.test(o.name)) {
          GLB.wheels.push(o);
          var wb = new THREE.Box3().setFromObject(o);
          var ws = wb.getSize(new THREE.Vector3());
          o.userData.r = Math.max(ws.y, ws.x) * 0.5;
          // EIXO DE GIRO MEDIDO: cada roda do gltf tem o pivo com uma rotacao
          // propria, entao girar sempre em rotation.x deixava algumas rodas
          // paradas (giram em torno do eixo errado). Aqui o eixo lateral do
          // MUNDO (z) e convertido para o espaco local da roda.
          var isBrake = /brake|caliper|disc|disk|rotor|pin[cç]a|hub/i.test(o.name || '');
          var siz = ws.clone();
          var roundish = Math.abs(siz.y - siz.z) < Math.max(siz.y, siz.z) * 0.35;
          if (!isBrake) {
            var wq = new THREE.Quaternion();
            o.getWorldQuaternion(wq);
            var ax = new THREE.Vector3(0, 0, 1).applyQuaternion(wq.invert()).normalize();
            o.userData.spinAxis = ax;
            if (roundish) {
              GLB.spin.push(o);
            }
          }
          if (!rear || o.getWorldPosition(new THREE.Vector3()).x < rear.x) {
            rear = o.getWorldPosition(new THREE.Vector3());
            rear.userData = o.userData;
          }
        }
      });
      var R = rear ? rear.userData.r : 0.32;
      lift = 0.165 + Math.sqrt(Math.max(0, Math.pow(R + 0.165, 2) - 0.26 * 0.26)) - R * 0.82;
      // assenta no piso: o pneu toca o chao (os roletes ficam no poco, rentes)
      var bbS = new THREE.Box3().setFromObject(root);
      root.position.set(
        -(bbS.min.x + bbS.max.x) / 2,
        0.015 - bbS.min.y,
        -(bbS.min.z + bbS.max.z) / 2);
      root.userData.lift = root.position.y;
      GLB.rearAxle = rear ? { x: rear.x, y: rear.y + root.position.y, r: R } : null;
      upgradeCarMaterials(root);
      GLB.__internoOk = null; GLB.__tudoVisivel = null; GLB.__dentro = null;
      // LOD DO CARRO — o interior so existe para a camera de dentro.
      // Medido no ferrari.glb: interior_light 52.534 + leather 21.960 +
      // interior_dark 19.939 + volante/carpete/parafusos = 113.942 triangulos,
      // 32% do carro, desenhados em TODA camera — inclusive na de fora, onde
      // ninguem ve. Fora do cockpit (e sem raio-x) esses nos ficam ocultos.
      GLB.interior = [];
      GLB.exteriorFino = [];
      root.traverse(function (o) {
        if (!o.isMesh) return;
        var nm = (o.name || '').toLowerCase();
        if (/interior|leather|carpet|steering|nuts/.test(nm)) GLB.interior.push(o);
        // SO o que fica FORA do carro e nao aparece pelo vidro do motorista:
        // lanterna (brakes/lights_red), grade e pisca. Cromado, plastico e
        // carbono ficam de fora desta lista porque APARECEM no cockpit do 458.
        if (/^(brakes|lights_red|grills|leds)$/.test(nm)) GLB.exteriorFino.push(o);
      });
      if (PERF.step >= 3) simplificarCarro(root);
      // SOMBRA DE CONTATO: sem isso o carro parece flutuar sobre os roletes
      if (GLB.shadow) { scene.remove(GLB.shadow); GLB.shadow.geometry.dispose(); }
      var bs = new THREE.Box3().setFromObject(root);
      var sx = (bs.max.x - bs.min.x) * 0.52, sz = (bs.max.z - bs.min.z) * 0.52;
      var shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true,
        opacity: 0.26, depthWrite: false });
      GLB.shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40), shadowMat);
      GLB.shadow.rotation.x = -Math.PI / 2;
      GLB.shadow.scale.set(sx, sz, 1);
      GLB.shadow.position.set((bs.min.x + bs.max.x) / 2, 0.012, (bs.min.z + bs.max.z) / 2);
      scene.add(GLB.shadow);
      if (QS.get('dbgmat') === '1') {
        var tops = [];
        root.updateMatrixWorld(true);
        root.traverse(function (o) {
          if (!o.isMesh || !o.visible) return;
          var bb = new THREE.Box3().setFromObject(o);
          tops.push({ y: bb.max.y, nm: ((o.material && o.material.name) || '?'), m: o.material });
        });
        tops.sort(function (x, y) { return y.y - x.y; });
        console.log('TOPO ' + tops.slice(0, 6).map(function (t) {
          return t.nm.replace('vehicle_exterior_mm_', '') + '@' + t.y.toFixed(2);
        }).join(' | '));
        console.log('MATINFO ' + tops.slice(0, 5).map(function (t) {
          var m = t.m;
          if (!m) return 'vazio';
          var col = m.color ? m.color.getHexString() : 'semcor';
          return t.nm.replace('vehicle_exterior_mm_', '') + ':' + m.type + ':#' + col +
                 (Array.isArray(t.m) ? '(arr)' : '');
        }).join(' | '));
      }
      scene.add(root);
      GLB.cur = root;
      (GLB.roots = GLB.roots || []).push(root);
      console.log('[3d] modelos na cena: ' + GLB.roots.length);
      if (QS.get('dbg3d') === '1') {
        var b3 = new THREE.Box3().setFromObject(root), s3 = b3.getSize(new THREE.Vector3());
        console.log('DBG3D size ' + s3.x.toFixed(2) + ' x ' + s3.y.toFixed(2) + ' x ' + s3.z.toFixed(2) +
          ' min ' + b3.min.x.toFixed(2) + ',' + b3.min.y.toFixed(2) + ',' + b3.min.z.toFixed(2) +
          ' rods ' + GLB.wheels.length + ' rotX ' + (root.userData.rotX || 0).toFixed(3) +
          ' q ' + root.quaternion.toArray().map(function (v) { return v.toFixed(2); }).join(',') +
          ' s ' + root.scale.x.toFixed(2) + ' rotX0 ' + (root.userData.rotX || 0).toFixed(2));
      }
      // sombra de contato propria: elipse suave que assenta o carro no piso
      if (!GLB.contact) {
        GLB.contact = new THREE.Mesh(
          new THREE.PlaneGeometry(5.2, 2.9),
          new THREE.MeshBasicMaterial({ map: contactTex(), transparent: true, opacity: 1.0,
            color: 0x000000, depthWrite: false, blending: THREE.NormalBlending })
        );
        GLB.contact.rotation.x = -Math.PI / 2;
        GLB.contact.position.set(0, 0.009, 0);
        GLB.contact.renderOrder = 1;
        scene.add(GLB.contact);
      }
      // assenta pela CAIXA do carro: a caixa das rodas pega o aro, nao o pneu,
      // e o carro ficava suspenso com o para-lama vazio
      buildCockpit(root);
      // bocais de escape: frente em +X, entao o escape fica no menor X
      var bx = new THREE.Box3().setFromObject(root);
      FX.tips = [
        new THREE.Vector3(bx.min.x + 0.04, root.position.y + 0.30, 0.34),
        new THREE.Vector3(bx.min.x + 0.04, root.position.y + 0.30, -0.34)
      ];
      if (cfg.ao && !GLB.aoPlane) {
        var bb2 = new THREE.Box3().setFromObject(root);
        var s2 = bb2.getSize(new THREE.Vector3());
        var aoTex = new THREE.TextureLoader().load('models/ferrari_ao.png');
        var aoMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(s2.x * 1.16, s2.z * 1.30),
          new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.75,
            depthWrite: false, blending: THREE.NormalBlending, color: 0x000000 })
        );
        aoMesh.rotation.x = -Math.PI / 2;
        aoMesh.position.set(0, 0.012, 0);
        aoMesh.renderOrder = 1;
        scene.add(aoMesh);
        GLB.aoPlane = aoMesh;
      }
      GLB.ready = true;
      // roletes debaixo do eixo traseiro: medido na caixa do carro (frente = +X).
      // O eixo traseiro fica ~0,95 m a frente do para-choque de tras.
      if (dyno.frame) {
        dyno.frame.position.y = -0.17;
        // eixo traseiro medido nas proprias rodas (as de fora, nao a do volante)
        // eixo traseiro pela caixa: as rodas do gltf vem com matriz torta e
        // davam 1,22 enquanto o eixo real estava mais atras
        var bbD = new THREE.Box3().setFromObject(root);
        var rearX = bbD.min.x + 0.88;
        dyno.frame.position.x = rearX + 1.30;    // roletes ficam em local x=-1.30
        dyno.frame.position.z = 0;
        console.log('[3d] eixo traseiro x=' + rearX.toFixed(2));
      }
      carObj.visible = false;          // a carroceria procedural sai de cena
    };
    // limpa o carro anterior ANTES de carregar: se o novo falhar, nao pode
    // continuar o outro na cena (era o que mostrava a Ferrari ao escolher o Audi)
    // reset duro: se sobrar um modelo antigo, os dois ficam sobrepostos na cena
    (GLB.roots || []).forEach(function (r) { try { scene.remove(r); } catch (e) {} });
    GLB.roots = [];
    ['contact', 'aoPlane', 'cock', 'wheelGroup'].forEach(function (k) {
      if (GLB[k]) { try { scene.remove(GLB[k]); } catch (e) {} GLB[k] = null; }
    });
    if (GLB.cur) { scene.remove(GLB.cur); }
    GLB.cur = null; GLB.ready = false;
    if (GLB.cache[name]) { done(GLB.cache[name].clone(true)); return; }
    console.log('[3d] carregando ' + name + (cfg.ext || '.glb') + ' para ' + car.id);
    GLB.loader.load('models/' + name + (cfg.ext || '.glb') + '?v=' + (window.__BUILD || '1'), function (g) {
      var root = g.scene;
      var bb = new THREE.Box3().setFromObject(root);
      var size = bb.getSize(new THREE.Vector3());
      var cfg0 = MODEL_CFG[car.id] || MODEL_CFG.bmw;
      // o comprimento pode estar em X ou Z dependendo do arquivo
      var longAxis = Math.max(size.x, size.y, size.z);
      root.userData.fitScale = cfg0.len / Math.max(0.001, longAxis);
      root.userData.rotY = cfg0.rotY;
      root.userData.rotX = cfg0.rotX || 0;
      root.userData.squash = cfg0.squash;
      GLB.cache[name] = root;
      done(root.clone(true));
    }, undefined, function (e) {
      console.warn('[3d] falhou modelo ' + name, e);
      GLB.ready = false;
      GLB.cur = null;
      carObj.visible = true;           // mantém a carroceria própria
      var av = document.getElementById('modelWarn');
      if (!av) {
        av = document.createElement('div');
        av.id = 'modelWarn';
        av.style.cssText = 'position:fixed;left:50%;top:76px;transform:translateX(-50%);z-index:60;' +
          'padding:8px 14px;background:#3a0f0a;border:1px solid #ff5f4a;color:#ffb3a4;' +
          'font-family:"JetBrains Mono",monospace;font-size:10px;letter-spacing:.1em;border-radius:2px';
        document.body.appendChild(av);
      }
      av.textContent = 'MODELO NÃO CARREGOU: ' + name + (cfg.ext || '.glb');
      setTimeout(function () { if (av) av.style.display = 'none'; }, 9000);
    });
  }
  var carRefs = { wheels: [], hood: null, body: null, tips: [], lights: [] };

  function buildCar(car) {
    while (carObj.children.length) {
      var ch = carObj.children.pop();
      ch.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    }
    carRefs.wheels.length = 0; carRefs.tips.length = 0; carRefs.lights.length = 0;

    var paint = new THREE.MeshStandardMaterial({
      color: car.paint, metalness: 0.32, roughness: 0.36, envMapIntensity: 0.3
    });
    M.paint = paint;
    var dark = new THREE.MeshStandardMaterial({ color: 0x0a0c0f, metalness: 0.5, roughness: 0.7, envMapIntensity: 0.3 });
    var G = new THREE.Group(); carObj.add(G);

    var HALF = 0.86, W = HALF * 2, FLOOR = 0.27;

    function extrude(points, width, mat, bevel) {
      var sh = new THREE.Shape();
      sh.moveTo(points[0][0], points[0][1]);
      for (var i = 1; i < points.length; i++) sh.lineTo(points[i][0], points[i][1]);
      sh.lineTo(points[0][0], points[0][1]);
      var geo = new THREE.ExtrudeGeometry(sh, {
        depth: width, bevelEnabled: !!bevel,
        bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: bevel ? 3 : 1,
        curveSegments: 10
      });
      geo.translate(0, 0, -width / 2);
      var m = new THREE.Mesh(geo, mat);
      m.castShadow = !isMobile; m.receiveShadow = !isMobile;
      return m;
    }

    // --- traseira + cabine (fastback)
    var tub = extrude([
      [-2.24, FLOOR],
      [-2.28, 0.70],
      [-2.16, 0.84],
      [-1.94, 0.90],
      [-1.20, 1.23],
      [-0.34, 1.26],
      [0.20, 0.98],
      [0.30, 0.90],
      [0.30, FLOOR]
    ], W, paint, 0.035);
    G.add(tub); carRefs.body = tub;

    // --- frente (chassi baixo: o vão do motor fica aberto)
    var front = extrude([
      [0.30, FLOOR],
      [2.14, FLOOR],
      [2.26, 0.44],
      [2.22, 0.62],
      [1.86, 0.70],
      [1.86, 0.60],
      [0.30, 0.60]
    ], W, paint, 0.035);
    G.add(front);

    // --- para-lamas (laterais do vão, com arco de roda)
    [-1, 1].forEach(function (sz) {
      var fender = extrude([
        [0.28, 0.28],
        [1.92, 0.28],
        [2.12, 0.50],
        [2.00, 0.80],
        [0.28, 0.86]
      ], 0.055, paint, 0.02);
      fender.position.z = sz * (HALF - 0.028);
      G.add(fender);
      // parede interna do vão (escura, para o olhar não atravessar o carro)
      var inner = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.34, 0.02), dark);
      inner.position.set(1.08, 0.46, sz * (HALF - 0.075));
      G.add(inner);
      // farol
      var hl = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.09, 0.30), M.emit);
      hl.position.set(2.20, 0.60, sz * 0.58); G.add(hl); carRefs.lights.push(hl);
      // lanterna
      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.34), M.emitRed);
      tl.position.set(-2.26, 0.72, sz * 0.54); G.add(tl);
      // saia lateral
      var skirt = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.10, 0.06), dark);
      skirt.position.set(-0.55, 0.30, sz * (HALF - 0.01)); G.add(skirt);
    });

    // --- capô aberto
    var hood = new THREE.Group();
    var hoodMesh = extrude([
      [0.0, 0.0],
      [1.36, 0.0],
      [1.40, -0.05],
      [0.0, -0.05]
    ], W - 0.10, paint, 0.02);
    hoodMesh.position.y = 0.0;
    hood.add(hoodMesh);
    var under = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.02, 0.14), dark);
    under.position.set(0.8, -0.05, 0); hood.add(under);
    hood.position.set(0.34, 0.90, 0);
    hood.rotation.z = 0.30;
    G.add(hood); carRefs.hood = hood;

    // --- vidros (faixa escura em volta da cabine)
    var glassShape = new THREE.Shape();
    glassShape.moveTo(-1.16, 0.94);
    glassShape.lineTo(-1.18, 1.20);
    glassShape.lineTo(0.16, 1.235);
    glassShape.lineTo(0.32, 0.98);
    glassShape.lineTo(-1.16, 0.94);
    var glassGeo = new THREE.ExtrudeGeometry(glassShape, { depth: W - 0.06, bevelEnabled: false });
    glassGeo.translate(0, 0, -(W - 0.06) / 2);
    var glass = new THREE.Mesh(glassGeo, M.glass);
    G.add(glass);

    // --- traseira: aerofólio, difusor
    var wing = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.03, W - 0.16), dark);
    wing.position.set(-2.10, 1.00, 0); wing.rotation.z = -0.10; G.add(wing);
    [-1, 1].forEach(function (sz) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.04), M.steelDark);
      leg.position.set(-2.08, 0.92, sz * 0.52); G.add(leg);
    });
    var diff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, W - 0.10), dark);
    diff.position.set(-2.22, 0.40, 0); G.add(diff);

    // --- rodas
    var tireGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.235, 32);
    var rimGeo = new THREE.CylinderGeometry(0.215, 0.215, 0.175, 26);
    var spokeGeo = new THREE.BoxGeometry(0.05, 0.20, 0.045);
    [[1.36, 1], [1.36, -1], [-1.30, 1], [-1.30, -1]].forEach(function (pp) {
      var wg = new THREE.Group();
      var tire = new THREE.Mesh(tireGeo, M.rubber);
      tire.rotation.x = Math.PI / 2; tire.castShadow = !isMobile; wg.add(tire);
      var rim = new THREE.Mesh(rimGeo, M.alu);
      rim.rotation.x = Math.PI / 2; wg.add(rim);
      for (var k = 0; k < 5; k++) {
        var spk = new THREE.Mesh(spokeGeo, M.alu);
        spk.position.y = 0.095;
        var hg = new THREE.Group(); hg.rotation.x = (k / 5) * Math.PI * 2; hg.add(spk); wg.add(hg);
      }
      var disc = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.02, 20), M.steelDark);
      disc.rotation.x = Math.PI / 2; wg.add(disc);
      wg.position.set(pp[0], 0.33, pp[1] * (HALF - 0.06));
      G.add(wg); carRefs.wheels.push(wg);
      // caixa de roda escura
      var arch = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.26, 20, 1, true), dark);
      arch.rotation.x = Math.PI / 2;
      arch.position.set(pp[0], 0.33, pp[1] * (HALF - 0.10));
      arch.material.side = THREE.DoubleSide;
      G.add(arch);
    });

    // --- saídas de escape
    [-1, 1].forEach(function (sz) {
      var pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.16, 16, 1, true), M.alu);
      pipe.rotation.z = Math.PI / 2; pipe.material.side = THREE.DoubleSide;
      pipe.position.set(-2.30, 0.42, sz * 0.36); G.add(pipe);
      var tip = new THREE.Mesh(new THREE.CircleGeometry(0.045, 16),
        new THREE.MeshBasicMaterial({ color: 0x120805 }));
      tip.rotation.y = -Math.PI / 2; tip.position.set(-2.38, 0.42, sz * 0.36);
      G.add(tip); carRefs.tips.push(tip);
    });

    return G;
  }

  // motor dentro do vão, ajustado ao tamanho do bloco
  function setMotor(car) {
    if (motor) { scene.remove(motor); motor.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    motor = buildEngine(car.cfg);
    var bb = new THREE.Box3().setFromObject(motor);
    var size = bb.getSize(new THREE.Vector3());
    var s = Math.min(0.95, 1.05 / Math.max(0.001, size.x), 0.62 / Math.max(0.001, size.y));
    motor.scale.setScalar(s);
    motorScale = s;
    var cx = (bb.min.x + bb.max.x) / 2;
    // VAO DO MOTOR POR LAYOUT. Antes todo carro caia no vao DIANTEIRO e o V8 do
    // Ferrari 458 (central-traseiro de verdade) aparecia em cima do capo, dentro
    // do cockpit. Agora a posicao sai do layout do carro, medida na caixa do
    // modelo: fracao do comprimento contada da TRASEIRA (min.x) para a frente.
    //   front = entre parachoque e parabrisa        (Audi, BMW, Supra, LS, Impreza)
    //   mid   = atras dos bancos, na frente do eixo traseiro  (458 Italia)
    //   rear  = em cima do eixo traseiro            (motor traseiro classico)
    var carBB = new THREE.Box3();
    if (GLB.cur) carBB.setFromObject(GLB.cur);
    var x0 = isFinite(carBB.min.x) ? carBB.min.x : -2.25;
    var x1 = isFinite(carBB.max.x) ? carBB.max.x : 2.25;
    var compr = Math.max(0.10, x1 - x0);
    var layout = car.layout || 'front';
    var FRAC = { front: 0.79, mid: 0.36, rear: 0.20 };   // medido de min.x
    var ALT = { front: 0.36, mid: 0.52, rear: 0.44 };    // altura do vao
    var alvoX = x0 + compr * FRAC[layout];
    var bayY = (GLB.cur ? GLB.cur.position.y : 0) + ALT[layout];
    motor.position.set(alvoX - cx * s, bayY - bb.min.y * s, -0.02);
    motor.userData.layout = layout;
    motor.userData.alvoX = alvoX;
    motor.userData.vaoY = bayY;
    motor.userData.comprimento = compr;
    console.log('[motor] ' + (car && car.id) + ' layout=' + layout + ' alvoX=' + alvoX.toFixed(2) +
                ' y=' + bayY.toFixed(2) + ' compr=' + compr.toFixed(2));
    motor.visible = false;          // aparece no raio-x / camera do motor
    scene.add(motor);
    buildTacho(car);
    buildCar(car);
    placeModel(car);
  }

  // ================================================================ ACABAMENTO ULTRA
  // Carro PBR de verdade: verniz, vidro, borracha, roda de liga. Textura preservada.
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  function radialTex(paradas) {
    var c = cv(128, 128), g = c.getContext('2d');
    var gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    paradas.forEach(function (p) { gr.addColorStop(p[0], p[1]); });
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  var CONTACT_TEX = (function () {
    var c = cv(256, 256), g = c.getContext('2d');
    var gr = g.createRadialGradient(128, 128, 8, 128, 128, 124);
    gr.addColorStop(0, 'rgba(0,0,0,0.96)');
    gr.addColorStop(0.42, 'rgba(0,0,0,0.62)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.save(); g.translate(128, 128); g.scale(1, 0.62); g.translate(-128, -128);
    g.fillRect(0, 0, 256, 256); g.restore();
    return new THREE.CanvasTexture(c);
  })();
  function contactTex() { return CONTACT_TEX; }

  var FLAME_WHITE = radialTex([[0, 'rgba(255,252,236,1)'], [0.35, 'rgba(255,196,96,0.85)'],
    [0.7, 'rgba(240,86,10,0.35)'], [1, 'rgba(120,20,0,0)']]);
  var FLAME_CORE = radialTex([[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,152,40,0.7)'],
    [1, 'rgba(180,30,0,0)']]);
  var SMOKE_TEX = radialTex([[0, 'rgba(168,176,188,0.5)'], [0.55, 'rgba(90,98,110,0.22)'],
    [1, 'rgba(10,12,16,0)']]);
  var SHAFT_TEX = (function () {
    var c = cv(8, 128), g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,240,214,0)');
    gr.addColorStop(0.35, 'rgba(255,236,206,0.30)');
    gr.addColorStop(1, 'rgba(255,228,196,0.85)');
    g.fillStyle = gr; g.fillRect(0, 0, 8, 128);
    return new THREE.CanvasTexture(c);
  })();


  // ---------------------------------------------------------------- RODAS
  // As rodas do gltf do Sketchfab vem com a suspensao estendida e nao caem no
  // para-lama. Aqui elas sao desenhadas no entre-eixos medido na carroceria.
  // ---------------------------------------------------------------- COCKPIT
  // O interior do gltf do Sketchfab e cru (e branco). Aqui o painel e o volante
  // sao construidos e colocados na posicao do motorista: o POV passa a ler como
  // cockpit de jogo em vez de olhar para dentro de uma maquete.
  // COCKPIT POR CARRO: interior.js tem a geometria de cada um (comeca pelo E36).
  // Se o carro nao tem interior proprio, cai no cockpit procedural generico.
  function cockpitDoCarro(root) {
    if (!st.car || typeof window.buildInterior !== 'function') return false;
    var G3 = null;
    try { G3 = window.buildInterior(st.car); } catch (e) { G3 = null; }
    if (!G3) return false;
    var bb = new THREE.Box3().setFromObject(root);
    var L = bb.max.x - bb.min.x;
    // A geometria ja vem medida a partir do OLHO (origem = olho do motorista).
    // Entao basta colocar o grupo exatamente onde a camera do POV fica.
    var H = bb.max.y - bb.min.y;
    // olho do motorista medido na caixa: 46% do comprimento a partir da traseira
    // (onde fica a base do para-brisa) e 78% da altura. O vidro do modelo nao
    // serve de referencia: ele e a ponta da peca, nao o assento.
    var olhoX = bb.min.x + L * 0.46;
    var olhoY = bb.min.y + H * 0.78;
    var olhoZ = -L * 0.075;
    G3.position.set(olhoX, olhoY, olhoZ);
    GLB.cockEye = { x: olhoX, y: olhoY, z: olhoZ };
    G3.scale.setScalar(1.0);
    G3.visible = false;
    scene.add(G3);
    GLB.cock = G3;
    GLB.cockWheel = G3.userData.volante || null;
    GLB.cockBox = bb;
    console.log('[3d] interior proprio: ' + (G3.userData.nome || st.car.nome));
    try { loadPovFix(); } catch (e) {}
    return true;
  }

  function buildCockpit(root) {
    // O MODELO JA TEM INTERIOR? Entao nao constroi NADA por cima.
    // Defeito medido (dono, 14/11: "ta todo bugado a interna"): o cockpit
    // procedural (painel + 2 mostradores + volante de toro) era desenhado DENTRO
    // do 458, que ja tem interior modelado — aparecia um painel flutuante e um
    // volante solto atravessando o banco e o painel de verdade. O ferrari.glb tem
    // 113.942 triangulos de interior real (interior_light, leather, interior_dark,
    // steering_*, carpet, carbono). Esse e o interior que o dono quer ver.
    var pecasInternas = 0;
    root.traverse(function (o) {
      if (!o.isMesh) return;
      var nm = (((o.material && o.material.name) || '') + ' ' + (o.name || '')).toLowerCase();
      if (/interior|leather|carpet|steering|seat|banco/.test(nm)) pecasInternas++;
    });
    GLB.temInterior = pecasInternas >= 3;
    if (GLB.temInterior) {
      if (GLB.cock) { scene.remove(GLB.cock); GLB.cock = null; }
      GLB.cockWheel = null;
      console.log('[3d] interior do modelo usado (' + pecasInternas + ' pecas) — cockpit procedural desligado');
      return;
    }
    if (QS.get('int') === '1' && cockpitDoCarro(root)) return;
    if (GLB.cock) { scene.remove(GLB.cock); GLB.cock = null; }
    var bb = new THREE.Box3().setFromObject(root);
    var L = bb.max.x - bb.min.x, H = bb.max.y - bb.min.y;
    var G = new THREE.Group();
    var dashMat = new THREE.MeshStandardMaterial({ color: 0x0b0e11, metalness: 0.35, roughness: 0.72 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, metalness: 0.85, roughness: 0.35 });
    var glowMat = new THREE.MeshBasicMaterial({ color: 0xe9a63e });
    var greenMat = new THREE.MeshBasicMaterial({ color: 0x57e0c4 });

    // painel: acompanha a largura interna do carro
    var dash = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.20, 1.36), dashMat);
    G.add(dash);
    // carenagem do painel de instrumentos (a frente do motorista)
    var bin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.42), trimMat);
    bin.position.set(-0.10, 0.10, -0.30);
    G.add(bin);
    // duas rodelas de instrumento
    [-0.12, 0.12].forEach(function (dz) {
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.008, 8, 22), trimMat);
      ring.position.set(-0.18, 0.10, -0.30 + dz);
      ring.rotation.y = Math.PI / 2;
      G.add(ring);
      var face = new THREE.Mesh(new THREE.CircleGeometry(0.058, 20),
        new THREE.MeshBasicMaterial({ color: 0x0a0d10 }));
      face.position.set(-0.182, 0.10, -0.30 + dz);
      face.rotation.y = -Math.PI / 2;
      G.add(face);
    });
    // faixa de LED do painel
    var led = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 1.10), glowMat);
    led.position.set(-0.195, 0.012, 0);
    G.add(led);
    // console central
    var cons = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.22), dashMat);
    cons.position.set(0.02, -0.10, 0.02);
    G.add(cons);
    var screen = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.10),
      new THREE.MeshBasicMaterial({ color: 0x123033 }));
    screen.position.set(-0.15, 0.02, 0.02);
    screen.rotation.y = -Math.PI / 2;
    G.add(screen);

    // volante
    var wheel = new THREE.Group();
    var rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 10, 30), trimMat);
    wheel.add(rim);
    for (var i = 0; i < 3; i++) {
      var sp = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.022), trimMat);
      sp.rotation.x = (i / 3) * Math.PI;
      sp.position.set(0, 0, 0);
      wheel.add(sp);
    }
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), dashMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(hub);
    wheel.position.set(0.06, 0.02, -0.30);
    wheel.rotation.y = Math.PI / 2;
    wheel.rotation.z = 0.18;
    G.add(wheel);
    GLB.cockWheel = wheel;

    // posiciona no carro: coluna entre o painel e o banco
    var wb = GLB.windBox;
    if (wb) G.position.set(wb.x - 0.34, wb.y - 0.20, -L * 0.075);
    else G.position.set(bb.min.x + L * 0.44, bb.min.y + H * 0.545, -L * 0.075);
    G.rotation.z = 0.02;
    G.visible = false;
    scene.add(G);
    GLB.cock = G;
    GLB.cockBox = bb;
  }

  function buildWheels(root) {
    if (GLB.wheelGroup) { scene.remove(GLB.wheelGroup); GLB.wheelGroup = null; }
    // GABARITO: as rodas do modelo, mesmo escondidas, marcam exatamente onde está
    // o para-lama. Chutar entre-eixos pela caixa errava a posição da roda.
    root.updateMatrixWorld(true);
    var cl = { FL: null, FR: null, RL: null, RR: null }, R = 0;
    (GLB.wheels || []).forEach(function (w) {
      var nm = (((w.material && w.material.name) || '') + ' ' + (w.name || '')).toLowerCase();
      if (!/tyre|tire|pneu|wheel/.test(nm)) return;            // ignora disco de freio
      var b = new THREE.Box3().setFromObject(w);
      if (!isFinite(b.min.x)) return;
      var c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
      var rad = Math.max(sz.y, sz.z) * 0.5;
      if (rad < 0.12 || rad > 0.6) return;
      var k = (c.x >= 0 ? 'F' : 'R') + (c.z >= 0 ? 'L' : 'R');
      if (!cl[k]) cl[k] = { x: 0, y: 0, z: 0, n: 0 };
      cl[k].x += c.x; cl[k].y += c.y; cl[k].z += c.z; cl[k].n++;
      R = Math.max(R, rad);
    });
    var bb = new THREE.Box3().setFromObject(root);
    var L = bb.max.x - bb.min.x;
    if (!R) R = 0.325;
    console.log('[3d] rodas r=' + R.toFixed(3) + ' ' + ['FL','FR','RL','RR'].map(function (k) {
      var q = cl[k]; return k + '=' + (q && q.n ? (q.x / q.n).toFixed(2) + '/' + (q.y / q.n).toFixed(2) + '/' + (q.z / q.n).toFixed(2) : 'n/d');
    }).join(' ') + ' carro x[' + bb.min.x.toFixed(2) + ',' + bb.max.x.toFixed(2) + '] z[' +
      bb.min.z.toFixed(2) + ',' + bb.max.z.toFixed(2) + '] y[' + bb.min.y.toFixed(2) + ',' + bb.max.y.toFixed(2) + ']');
    var G = new THREE.Group();
    var tyreMat = new THREE.MeshStandardMaterial({ color: 0x171a1d, metalness: 0.10,
      roughness: 0.82, envMapIntensity: 0.55 });
    var rimMat = new THREE.MeshStandardMaterial({ color: 0x7b8187, metalness: 0.92,
      roughness: 0.36, envMapIntensity: 0.85 });
    var spokeMat = new THREE.MeshStandardMaterial({ color: 0x8d9399, metalness: 0.95,
      roughness: 0.32, envMapIntensity: 0.9 });
    var backMat = new THREE.MeshStandardMaterial({ color: 0x101215, metalness: 0.4, roughness: 0.8 });
    var capMat = new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: 0.9, roughness: 0.5 });
    GLB.wheelSpin = [];
    ['FL', 'FR', 'RL', 'RR'].forEach(function (k) {
      var p = cl[k];
      var x, z;
      if (p && p.n) { x = p.x / p.n; z = p.z / p.n; }
      else { x = (k[0] === 'F' ? bb.max.x - L * 0.215 : bb.min.x + L * 0.205); z = (k[1] === 'L' ? 0.72 : -0.72); }
      var w = 0.19, r = R;
      var wg = new THREE.Group();
      wg.position.set(x, r + 0.01, z);
      var tyre = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 32, 1), tyreMat);
      tyre.rotation.x = Math.PI / 2;
      tyre.castShadow = !isMobile;
      wg.add(tyre);
      var back = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, w * 0.92, 20, 1), backMat);
      back.rotation.x = Math.PI / 2; wg.add(back);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.63, r * 0.07, 8, 24), rimMat);
      wg.add(rim);
      for (var i = 0; i < 5; i++) {
        var sp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.95, r * 1.05, 0.05), spokeMat);
        sp.rotation.x = Math.PI / 2;
        sp.rotation.z = (i / 5) * Math.PI * 2;
        wg.add(sp);
      }
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.14, r * 0.14, w * 0.95, 12), capMat);
      cap.rotation.x = Math.PI / 2; wg.add(cap);
      var spin = new THREE.Group();
      while (wg.children.length) spin.add(wg.children[0]);
      wg.add(spin);
      GLB.wheelSpin.push(spin);
      G.add(wg);
    });
    G.position.y = 0;      // mundo: o pneu fica no chao
    scene.add(G);
    GLB.wheelGroup = G;
  }

  // ================================================================ MATERIAIS DO CARRO
  // DEFEITO QUE ISTO CONSERTA (dono, 14/11: "banco transparente sem ser modo raio-x,
  // ai ativa o raio-x a carroceria fica transparente e o banco solido... ta todo
  // bugado a interna"). Duas causas medidas no ferrari.glb:
  //  1) todo material vindo do glTF era RECRIADO branco (a cor do arquivo era
  //     jogada fora), entao carpete, carbono e cromado apareciam como manchas
  //     brancas e a carroceria era, na verdade, um material branco repintado;
  //  2) material marcado transparent:true sem opacidade controlada entra na fila
  //     de transparencia (ordenada por distancia) e o interior se desenha um por
  //     cima do outro — e literalmente o "banco transparente".
  // REGRA NOVA: o material NASCE do glTF (cor, metal, rugosidade, mapa, normal).
  // O UNICO material transparente do carro e o vidro. O raio-x apaga SO o casco
  // (pintura) e o vidro; banco, painel, volante, carpete e carbono continuam
  // solidos — que e exatamente o que se quer ver no raio-x.
  var RE_INTERNO = /interior|carpet|carpete|leather|couro|seat|banco|steering|volante|dash|painel|console|cinto|belt/;
  var RE_LUZ     = /light|lamp|farol|lantern|\bleds?\b|pisca/;
  var RE_VIDRO   = /glass|window|vidro|windshield|windscreen|parabrisa/;
  var RE_PNEU    = /tyre|tire|pneu/;
  var RE_RODA    = /rim|wheel|alloy|jante|rotor|brake|caliper|disc|disco|hub|\baro\b/;
  var RE_CASCO   = /body|paint|exterior|carrosserie|shell|panel|door|hood|fender|quarter|bumper|roof|teto/;
  var RE_ESCONDE = /^(brakes?|rotor|disc|caliper|hub)$/;   // trocados pelas nossas rodas

  function papelDaPeca(nome) {
    if (RE_INTERNO.test(nome)) return 'interno';   // ganha de tudo: 'interior_light' nao e farol
    if (RE_LUZ.test(nome)) return 'luz';
    if (RE_VIDRO.test(nome)) return 'vidro';
    if (RE_PNEU.test(nome)) return 'pneu';
    if (RE_RODA.test(nome)) return 'roda';
    if (RE_CASCO.test(nome)) return 'casco';
    return 'interno';
  }

  function materialDoPapel(src, papel, nome, cache) {
    var chave = papel + '|' + (src.uuid || src.name || 'x');
    if (cache.has(chave)) return cache.get(chave);
    var map = src.map || null;
    if (map) { map.encoding = THREE.sRGBEncoding; map.anisotropy = 4; map.needsUpdate = true; }

    // ---- VIDRO: um material so para todos os vidros do carro
    if (papel === 'vidro') {
      var g = new THREE.MeshPhysicalMaterial({ color: 0x0a1016, metalness: 0.0, roughness: 0.20,
        clearcoat: 0.30, clearcoatRoughness: 0.18, envMapIntensity: 0.45,
        transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide,
        name: 'vidro' });
      cache.set(chave, g);
      GLB.glassMat = g; GLB.glassMats.push(g);
      return g;
    }

    // ---- BASE: o material do arquivo. Sem isto o carro sem textura (a Ferrari
    // nao tem nenhuma imagem) ficava branco em tudo que nao era carroceria.
    var cor = src.color ? src.color.clone() : new THREE.Color(0x2a2d31);
    var props = {
      color: cor, map: map,
      normalMap: src.normalMap || null,
      roughnessMap: src.roughnessMap || null,
      metalnessMap: src.metalnessMap || null,
      aoMap: src.aoMap || null,
      side: src.side !== undefined ? src.side : THREE.FrontSide,
      roughness: src.roughness != null ? src.roughness : 0.55,
      metalness: src.metalness != null ? src.metalness : 0.25,
      envMapIntensity: 0.8,
      name: src.name || ''
    };
    var m = new THREE.MeshStandardMaterial(props);
    m.transparent = false; m.opacity = 1; m.depthWrite = true;

    if (papel === 'casco') {
      // carroceria pintada: o verniz e o que faz o carro parecer caro
      m = new THREE.MeshPhysicalMaterial(props);
      m.clearcoat = 0.9; m.clearcoatRoughness = 0.10; m.metalness = 0.55;
      m.roughness = 0.28; m.envMapIntensity = 1.0;
      m.transparent = false; m.opacity = 1; m.depthWrite = true;
    } else if (papel === 'pneu') {
      m.color.setHex(0x0e1012); m.metalness = 0.04; m.roughness = 0.90; m.envMapIntensity = 0.30;
    } else if (papel === 'roda') {
      m.metalness = Math.max(m.metalness, 0.78); m.roughness = Math.min(m.roughness, 0.40);
      m.envMapIntensity = 0.9;
    } else if (papel === 'luz') {
      m.emissive = (m.color || cor).clone();
      m.emissiveIntensity = 1.15; m.metalness = 0.30; m.roughness = 0.18;
    } else {
      // interno/trim: brilho contido, sem estourar branco no reflexo do estudio
      m.metalness = Math.min(m.metalness, 0.35);
      m.roughness = Math.max(m.roughness, 0.50);
      m.envMapIntensity = 0.35;
      // CORRECAO DE PLACEHOLDER: o export do modelo perdeu as texturas e deixou
      // carpet e carbono no branco 0.8. Carpet e carbono de 458 sao escuros.
      if (/carbon/.test(nome)) { m.color.setHex(0x171a1e); m.metalness = 0.45; m.roughness = 0.34; }
      else if (/carpet|carpete|floor/.test(nome)) { m.color.setHex(0x0d0f11); m.metalness = 0.05; m.roughness = 0.95; }
      else if (/chrome/.test(nome)) { m.metalness = 0.95; m.roughness = 0.16; m.envMapIntensity = 1.0; }
    }
    if (src.aoMap) m.aoMapIntensity = 1;
    cache.set(chave, m);
    return m;
  }

  // A COR DO CARRO VEM DO CATALOGO — mas so no CASCO. (Antes a regra pintava
  // qualquer material claro, e o cromado do 458 virava vermelho.)
  function pinturaDoCarro() {
    var c = st.car && st.car.paint;
    return (c != null) ? c : 0x3a4249;
  }

  function upgradeCarMaterials(root) {
    var cache = new Map();
    GLB.shellMats = []; GLB.glassMats = []; GLB.interiorMats = [];
    GLB.bodyMats = GLB.shellMats; GLB.cabinMats = GLB.glassMats;   // compatibilidade
    GLB.glassMat = null; GLB.windBox = null;
    var maiorMesh = null, maiorTri = -1;

    root.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = !isMobile; o.receiveShadow = !isMobile;
      var g = o.geometry;
      var tri = g ? (g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0)) : 0;
      var ehArr = Array.isArray(o.material);
      var srcs = ehArr ? o.material : [o.material];
      var out = [], papelPrincipal = null;

      for (var i = 0; i < srcs.length; i++) {
        var src = srcs[i] || {};
        var nome = ((src.name || '') + ' ' + (o.name || '')).toLowerCase();
        var papel = papelDaPeca(nome);
        var m = materialDoPapel(src, papel, nome, cache);
        out.push(m);
        if (i === 0) papelPrincipal = papel;
        if (papel === 'casco') { if (GLB.shellMats.indexOf(m) < 0) GLB.shellMats.push(m); }
        else if (papel !== 'vidro') { if (GLB.interiorMats.indexOf(m) < 0) GLB.interiorMats.push(m); }
      }
      o.material = ehArr ? out : out[0];

      // disco/pinca do modelo: trocados pelas nossas rodas
      if (RE_ESCONDE.test((o.name || '').toLowerCase())) o.visible = false;

      // vidro: guarda a janela mais a frente do carro (fallback do POV antigo)
      if (papelPrincipal === 'vidro') {
        var gb = new THREE.Box3().setFromObject(o);
        if (isFinite(gb.min.x)) {
          var gc = gb.getCenter(new THREE.Vector3());
          if (!GLB.windBox || gc.x > GLB.windBox.x) GLB.windBox = { x: gc.x, y: gc.y, z: gc.z };
        }
      }
      // a maior malha do carro e a carroceria (nao existe carro sem pele de fora):
      // serve de reserva para modelo cujo material nao tem nome reconhecivel
      if (papelPrincipal !== 'vidro' && papelPrincipal !== 'pneu' && tri > maiorTri) {
        maiorTri = tri; maiorMesh = o;
      }
    });

    if (!GLB.shellMats.length && maiorMesh && maiorMesh.material) {
      var mats = Array.isArray(maiorMesh.material) ? maiorMesh.material : [maiorMesh.material];
      mats.forEach(function (m) {
        if (!m || !m.color) return;
        if ('clearcoat' in m) { m.clearcoat = 0.9; m.clearcoatRoughness = 0.10; }
        m.metalness = 0.55; m.roughness = 0.28;
        GLB.shellMats.push(m);
      });
      console.log('[3d] carroceria por volume: ' + (maiorMesh.name || '?'));
    }
    // pintura do catalogo no casco (e SO nele)
    var alvo = pinturaDoCarro();
    GLB.shellMats.forEach(function (m) { if (m.color) { m.color.setHex(alvo); m.needsUpdate = true; } });
    console.log('[3d] materiais: ' + GLB.shellMats.length + ' casco / ' +
      GLB.glassMats.length + ' vidro / ' + GLB.interiorMats.length + ' interno');

    // ============================================================ RODAS
    // REGRA DURA, depois do bug das pecas girando junto com o motor (bancos,
    // lanternas, dutos de freio): so gira o que e RODA e esta CENTRADO NO EIXO
    // de uma das 4 rodas. Nome sozinho nao basta — o "brake_duct" do modelo
    // da Ferrari tem "brake" no nome e virava um leque girando na traseira.
    root.updateMatrixWorld(true);
    var NAO_GIRA = /caliper|pin[cç]a|duct|duto|light|lantern|farol|tail|head|seat|banco|belt|cinto|hose|mangueira|line|linha|sensor|exhaust|escape|logo|badge|plate|placa|mirror|retrovisor|steering|volante|strut|spring|mola|arm|bra[cç]o|shaft|eixo[s]?[^r]/;
    var CAIXA = [];
    root.traverse(function (o) {
      if (!o.isMesh) return;
      var nm = (((o.material && o.material.name) || '') + ' ' + (o.name || '')).toLowerCase();
      if (!/tyre|tire|wheel|rim|rotor|brake|pneu|aro|jante/.test(nm)) return;
      if (NAO_GIRA.test(nm)) return;
      var bb = new THREE.Box3().setFromObject(o);
      if (!isFinite(bb.min.x)) return;
      var sz = bb.getSize(new THREE.Vector3());
      if (Math.max(sz.x, sz.y, sz.z) > 1.6) return;         // peca grande nao e roda
      var c = bb.getCenter(new THREE.Vector3());
      CAIXA.push({ o: o, c: c, sz: sz, nm: nm, bb: bb });
    });

    // 1) centros das rodas: so pneu/aro (nome forte). Agrupa por quadrante.
    var centros = [];
    CAIXA.forEach(function (k) {
      if (!/tyre|tire|wheel|rim|pneu|aro|jante/.test(k.nm)) return;
      var achou = null;
      for (var i = 0; i < centros.length; i++) {
        if (Math.abs(centros[i].c.x - k.c.x) < 0.55 && Math.abs(centros[i].c.z - k.c.z) < 0.55) { achou = centros[i]; break; }
      }
      if (achou) { achou.c.lerp(k.c, 0.35); achou.n++; }
      else centros.push({ c: k.c.clone(), n: 1 });
    });

    // 2) aceita: pneu/aro sempre; rotor/disco só se estiver no centro de uma roda
    //    E for pequeno e redondo (disco). Nada de duto, lanterna ou banco.
    //    A regra que fecha o caso: a peca tem de estar BAIXA (altura de roda) e
    //    alinhada com um dos 4 eixos. E o que tira quadro de banco do giro.
    var bbCarro = new THREE.Box3().setFromObject(root);
    var altCarro = bbCarro.max.y - bbCarro.min.y;
    var yMaxRoda = bbCarro.min.y + altCarro * 0.42;
    GLB.wheels.length = 0;
    if (!GLB.spin) GLB.spin = [];
    GLB.spin.length = 0;
    CAIXA.forEach(function (k) {
      var forte = /tyre|tire|wheel|rim|pneu|aro|jante/.test(k.nm);
      var perto = null;
      for (var i = 0; i < centros.length; i++) {
        var d = centros[i].c.distanceTo(k.c);
        if (d < 0.16) { perto = centros[i]; break; }
      }
      if (!forte && !perto) return;
      // altura: nada acima de 42% do carro gira (banco, painel, quadro, capo)
      if (k.c.y > yMaxRoda) return;
      // alinhamento: tem de estar dentro da faixa de um dos eixos de roda
      var alinhada = false;
      for (var j = 0; j < centros.length; j++) {
        if (Math.abs(k.c.x - centros[j].c.x) < 0.55 && Math.abs(k.c.z - centros[j].c.z) < 0.40) { alinhada = true; break; }
      }
      if (!alinhada) return;
      if (!forte && perto) {
        // disco: precisa ser chato (uma dimensao bem menor) e redondo
        var eixos = [k.sz.x, k.sz.y, k.sz.z].sort(function (a, b) { return a - b; });
        if (eixos[2] > 0.85) return;
        if (Math.abs(eixos[0] - eixos[1]) > 0.14) return;
      }
      GLB.wheels.push(k.o);
      if (!k.o.userData.spinAxis) {
        var wq2 = new THREE.Quaternion();
        k.o.getWorldQuaternion(wq2);
        k.o.userData.spinAxis = new THREE.Vector3(0, 0, 1).applyQuaternion(wq2.invert()).normalize();
        GLB.spin.push(k.o);
      }
    });
    console.log('[3d] rodas girando: ' + GLB.spin.length + ' pecas em ' + centros.length + ' rodas');
  }

  // ================================================================ FOGO NO ESCAPE
  var FX = { tips: [], flames: [], smoke: [], flash: 0, lastThr: 0 };

  var fireL = new THREE.PointLight(0xff7a22, 0, 2.6, 2); scene.add(fireL);

  (function initFX() {
    var N = isMobile ? 12 : 24;
    for (var i = 0; i < N; i++) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: i % 2 ? FLAME_CORE : FLAME_WHITE, blending: THREE.AdditiveBlending,
        transparent: true, depthWrite: false, opacity: 0, color: 0xffffff
      }));
      s.visible = false;
      s.userData = { life: 0, max: 1, v: new THREE.Vector3(), sz: 0.3 };
      scene.add(s); FX.flames.push(s);
    }
    var S = isMobile ? 8 : 16;
    for (var j = 0; j < S; j++) {
      var p = new THREE.Sprite(new THREE.SpriteMaterial({
        map: SMOKE_TEX, transparent: true, depthWrite: false, opacity: 0, color: 0x9aa2ae
      }));
      p.visible = false;
      p.userData = { life: 0, max: 1, v: new THREE.Vector3() };
      scene.add(p); FX.smoke.push(p);
    }
  })();

  function fxPop(count, power) {
    if (QS.get('dbg') === '1') console.log('FX pop ' + count + ' tips=' + FX.tips.length);
    if (!FX.tips.length) return;
    for (var k = 0; k < count; k++) {
      var tip = FX.tips[k % FX.tips.length];
      var s = null;
      for (var i = 0; i < FX.flames.length; i++) if (!FX.flames[i].visible) { s = FX.flames[i]; break; }
      if (s) {
        s.visible = true; s.material.opacity = 1;
        s.position.copy(tip);
        var u = s.userData;
        u.life = 0; u.max = 0.16 + Math.random() * 0.30;
        u.v.set(-(2.6 + Math.random() * 2.4) * power, 0.22 + Math.random() * 0.55,
          (tip.z > 0 ? 1 : -1) * Math.random() * 0.18);
        u.sz = 0.34 + Math.random() * 0.26;
        s.scale.setScalar(u.sz * 0.4);
        s.material.rotation = Math.random() * 6.28;
      }
      if (k % 2 === 0) {
        var p = null;
        for (var j = 0; j < FX.smoke.length; j++) if (!FX.smoke[j].visible) { p = FX.smoke[j]; break; }
        if (p) {
          p.visible = true; p.material.opacity = 0;
          p.position.copy(tip);
          p.userData.life = 0;
          p.userData.max = 0.6 + Math.random() * 0.8;
          p.userData.v.set(-(0.8 + Math.random() * 0.8), 0.45 + Math.random() * 0.5,
            (Math.random() - 0.5) * 0.5);
          p.scale.setScalar(0.16 + Math.random() * 0.12);
        }
      }
    }
    FX.flash = Math.min(1.6, FX.flash + 0.7 * power);
  }

  function updateFX(dt, tAcc) {
    var thr = st.throttle;
    if (QS.get('dbg') === '1' && FX.__t !== thr) { FX.__t = thr; console.log('FX thr=' + thr.toFixed(2) + ' rpm=' + st.rpm.toFixed(0)); }
    // backfire classico: alivia o pedal com o motor alto
    if (FX.lastThr > 0.55 && thr < 0.12 && st.rpm > 3000) fxPop(isMobile ? 5 : 8, 1.3);
    // no corte de giro: gasolina crua acende no coletor
    var lim = Math.min(st.redline || 7500, (st.faults && st.faults.rev) || 7500);
    if (st.rpm > lim * 0.985 && Math.random() < 0.10) fxPop(1, 0.65);
    // falha de ignicao ligada no painel
    if (st.faults && st.faults.ign === false && Math.random() < 0.05) fxPop(1, 0.5);
    FX.lastThr = thr;

    for (var i = 0; i < FX.flames.length; i++) {
      var s = FX.flames[i];
      if (!s.visible) continue;
      var u = s.userData;
      u.life += dt;
      var t01 = u.life / u.max;
      if (t01 >= 1) { s.visible = false; s.material.opacity = 0; continue; }
      s.position.addScaledVector(u.v, dt);
      u.v.y += dt * 2.2;
      s.scale.setScalar(u.sz * (0.4 + t01 * 1.9));
      s.material.opacity = (1 - t01) * (1 - t01);
      s.material.rotation += dt * 3.2;
    }
    for (var j = 0; j < FX.smoke.length; j++) {
      var p = FX.smoke[j];
      if (!p.visible) continue;
      var v = p.userData;
      v.life += dt;
      var s01 = v.life / v.max;
      if (s01 >= 1) { p.visible = false; p.material.opacity = 0; continue; }
      p.position.addScaledVector(v.v, dt);
      p.scale.setScalar(p.scale.x + dt * 0.55);
      p.material.opacity = Math.sin(Math.PI * Math.min(1, s01 * 1.35)) * 0.30;
    }
    FX.flash *= Math.exp(-dt / 0.085);
    if (FX.tips.length) {
      fireL.position.copy(FX.tips[0]);
      fireL.position.y += 0.05;
      fireL.intensity = FX.flash * 7.0;
    }
  }

  // ================================================================ HALO DAS LUMINARIAS
  // Cone de luz volumétrica em three.js vira triangulo chapado. Halo suave no
  // ponto da luminaria le como lampada de estudio e nao como recorte.
  (function halos() {
    var tex = radialTex([[0, 'rgba(255,246,228,0.95)'], [0.25, 'rgba(255,232,196,0.35)'],
      [0.6, 'rgba(255,210,150,0.08)'], [1, 'rgba(0,0,0,0)']]);
    [[0.4, 3.05, 0.2, 1.5], [-2.1, 2.95, 0.6, 1.1], [2.0, 2.95, -0.6, 1.0]].forEach(function (c) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending,
        transparent: true, depthWrite: false, opacity: isMobile ? 0.35 : 0.5 }));
      s.position.set(c[0], c[1], c[2]);
      s.scale.setScalar(c[3]);
      cell.add(s);
    });
  })();

  // ================================================================ BRILHO DE PISO
  (function lightPool() {
    var pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9),
      new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(255,214,150,0.055)'],
        [0.45, 'rgba(255,170,90,0.018)'], [1, 'rgba(0,0,0,0)']]),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.4, 0.007, 0);
    pool.material.opacity = 0.55;
    cell.add(pool);
  })();

  // ================================================================ POST FX
  var post = { rt: null, brt: null };
  var quadGeo = new THREE.PlaneGeometry(2, 2);
  var screenCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  post.brightMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2() }, thr: { value: 1.12 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader: [
      'precision highp float;', 'uniform sampler2D tDiffuse; uniform vec2 texel; uniform float thr;', 'varying vec2 vUv;',
      'void main(){ vec3 c = vec3(0.0);',
      '  for(int i=0;i<12;i++){ float f = float(i); float ang = f*2.39996; float r = (0.7 + 0.34*f);',
      '    vec2 off = vec2(cos(ang), sin(ang)) * r * texel;',
      '    c += max(texture2D(tDiffuse, vUv + off).rgb - vec3(thr), 0.0); }',
      '  gl_FragColor = vec4(c/12.0, 1.0); }'
    ].join('\n')
  });

  post.compMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: null }, tBloom: { value: null }, uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 }, uPulse: { value: 0 }, uBloom: { value: 0.42 }, uExposure: { value: 0.52 },
      uFade: { value: 0 }, uXray: { value: 0 }, uSpeed: { value: 0 }
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader: [
      'precision highp float;', 'uniform sampler2D tScene; uniform sampler2D tBloom;',
      'uniform vec2 uRes; uniform float uTime, uPulse, uBloom, uExposure, uFade, uXray, uSpeed;', 'varying vec2 vUv;',
      'vec3 aces(vec3 x){ float a=2.51,b=0.03,c=2.43,d=0.59,e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.0,1.0); }',
      'void main(){',
      '  vec2 uv = vUv; float d = length(uv - 0.5);',
      '  vec2 dir = normalize(uv - 0.5 + vec2(1e-5));',
      '  float ca = (0.00052 + uPulse*0.0024) * (0.35 + d*1.6);',
      '  vec3 col;',
      '  col.r = texture2D(tScene, uv - dir*ca).r;',
      '  col.g = texture2D(tScene, uv).g;',
      '  col.b = texture2D(tScene, uv + dir*ca).b;',
      '  col += texture2D(tBloom, uv).rgb * uBloom * (1.0 - d*0.5);',
      // MOTION BLUR RADIAL: arrasta a imagem para fora do centro conforme a velocidade
      '  if (uSpeed > 0.004) {',
      '    vec3 acc = col; float wsum = 1.0;',
      '    for (int i = 1; i <= 7; i++) {',
      '      float f = float(i) / 7.0;',
      '      vec2 off = dir * (d * 0.085 * uSpeed * f);',
      '      acc += texture2D(tScene, uv - off).rgb; wsum += 1.0;',
      '    }',
      '    col = mix(col, acc / wsum, clamp(uSpeed * 0.9, 0.0, 0.85));',
      '  }',
      '  col = aces(col * uExposure);',
      '  col = pow(col, vec3(0.4545));',
      '  float lum = dot(col, vec3(0.299,0.587,0.114));',
      '  col = mix(col, col * vec3(0.86,0.97,1.16), (1.0-lum)*0.55);',
      '  col = mix(col, col * vec3(1.14,1.02,0.90), lum*0.45);',
      '  col = clamp((col - 0.5) * 1.13 + 0.5, 0.0, 1.0);',
      '  col *= 1.0 - 0.62 * pow(d*1.414, 2.1);',
      '  float scan = smoothstep(0.0, 0.05, abs(fract(uv.y*1.0 - uTime*0.34) - 0.5));',
      '  col += vec3(0.05,0.20,0.17) * (1.0-scan) * uXray * 0.55;',
      '  float g = fract(sin(dot(uv*uRes + uTime, vec2(12.9898, 78.233))) * 43758.5453);',
      '  col += (g - 0.5) * 0.014;',
      '  col *= 1.0 - uFade;',
      '  gl_FragColor = vec4(col, 1.0); }'
    ].join('\n')
  });

  var brightScene = new THREE.Scene(); brightScene.add(new THREE.Mesh(quadGeo, post.brightMat));
  var compScene = new THREE.Scene(); compScene.add(new THREE.Mesh(quadGeo, post.compMat));

  function applyQuality(step) {
    Q.step = step;
    if (Q.level === 'high') step = 0;
    if (Q.level === 'low') step = 3;
    // RETINA: dpr 2 num Mac significa 4x os pixels. Teto de 1.5 e, nos niveis
    // baixos, fracao dele. Era o maior peso no Mac do dono (dpr 2.00).
    var prBase = Math.min(window.devicePixelRatio || 1, isMobile ? 1.3 : 1.5);
    Q.pr = prBase * [1, 0.85, 0.70, 0.55][Math.min(3, step)];
    renderer.setPixelRatio(Q.pr);
    renderer.shadowMap.enabled = (!isMobile) && step < 1;
    // bloom so em ULTRA/ALTO: nos outros dois o pos-processamento inteiro sai
    // do caminho e o desenho vai direto para a tela.
    Q.bloom = [1, 0.85, 0, 0][Math.min(3, step)];
    Q.posprocesso = step < 2;
    Q.lights = step < 2 ? 1 : 0;
    [fill, gantry2, flashL].forEach(function (l) { if (l) l.visible = !!Q.lights; });
    resize();
  }
  window.__q = applyQuality;

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    var pr = renderer.getPixelRatio();
    var bwi = Math.max(2, Math.floor(w * pr)), bhi = Math.max(2, Math.floor(h * pr));
    if (!post.rt) {
      post.rt = new THREE.WebGLRenderTarget(bwi, bhi, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
      post.brt = new THREE.WebGLRenderTarget(Math.max(2, bwi >> 1), Math.max(2, bhi >> 1), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
    } else {
      post.rt.setSize(bwi, bhi);
      post.brt.setSize(Math.max(2, bwi >> 1), Math.max(2, bhi >> 1));
    }
    post.brightMat.uniforms.texel.value.set(1 / bwi, 1 / bhi);
    post.compMat.uniforms.uRes.value.set(w, h);
  }
  window.addEventListener('resize', resize);

  // ================================================================ ÁUDIO
  var AUD = { ctx: null, node: null, mod: null, ptr: 0, level: 0, ready: false, gen: 0, timer: null, err: null, queued: 0, underruns: 0,
    mode: isMobile ? 'celular' : 'notebook' };
  var BLOCK = 1024;
  // o build vem do carimbo unico no topo do arquivo (BUILD); nao sobrescrever
  if (QS.get('dbg') === '1') {
    window.AUD = AUD; window.st = st;
    window.__dbgCar = function (i) { enterBench(CARS[i || 0]); };
    window.__dbgList = function () { return CARS.map(function (c) { return c.id + ' ' + c.nome; }); };
    // superficie de teste: sem isso nao da para medir roda, ambiente e camera
    window.__dbg = function () {
      return { scene: scene, camera: camera, CULL: CULL, renderer: renderer, COCK: COCK, PERF: PERF, applyPerf: applyPerf, GLB: GLB, setEnv: setEnv, RIT: RIT, NITRO: NITRO, LOCK: LOCK, abrirCarro: abrirCarro, CARS: CARS, RUAW: (typeof RUAW !== 'undefined' ? RUAW : null),
               motor: motor,
               cell: (typeof cell !== 'undefined' ? cell : null), GAME: GAME, COCK: COCK };
    };
  }

  function bootAudio() {
    if (AUD.ctx) return Promise.resolve();
    var AC = window.AudioContext || window.webkitAudioContext;
    try { AUD.ctx = new AC({ latencyHint: 'interactive', sampleRate: 48000 }); }
    catch (e) { AUD.ctx = new AC({ latencyHint: 'interactive' }); }
    return AUD.ctx.audioWorklet.addModule('worklet.js?v='+(window.__BUILD||'2')).then(function () {
      AUD.node = new AudioWorkletNode(AUD.ctx, 'dyno-player', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
      AUD.node.connect(AUD.ctx.destination);
      AUD.node.port.postMessage({ type: 'mode', mode: AUD.mode });
      AUD.node.port.onmessage = function (e) {
        var m = e.data;
        if (m.type === 'telemetry') onTelemetry(m.info);
        else if (m.type === 'stats') { AUD.level = m.level; AUD.queued = m.queued; AUD.underruns = m.underruns;
          if (WORKER && AUD.worker) AUD.worker.postMessage({ cmd: 'q', n: m.queued }); }
      };
      if (AUD.ctx.state === 'suspended') AUD.ctx.resume();
    });
  }


  // ---------------------------------------------------------------- WORKER
  // Em vez de reescrever as ~39 chamadas espalhadas pelo app, o proprio `mod`
  // passa a ser um cano para o Worker: tudo que o app manda vai por postMessage.
  // O contrato de leitura (redline, cilindros, nome) vem da resposta 'loaded'.
  var workerStub = {
    cache: {},
    FS: {
      chdir: function () {},
      writeFile: function (p, c) {
        if (AUD.worker) AUD.worker.postMessage({ cmd: 'fs', path: p, content: c });
      }
    },
    _malloc: function () { return 0; },
    ccall: function (fn, ret, types, args) {
      if (fn === 'es_load') return 1;                   // ja carregado no worker
      if (Object.prototype.hasOwnProperty.call(workerStub.cache, fn)) {
        return workerStub.cache[fn];
      }
      if (AUD.worker) AUD.worker.postMessage({ cmd: 'call', fn: fn, ret: ret, types: types || [], args: args || [] });
      return ret === 'number' ? 0 : (ret === 'string' ? '' : null);
    }
  };

  function startWorker(car, gen) {
    return new Promise(function (resolve) {
      var w = new Worker('worker.js?v=' + (window.__BUILD || '2'));
      AUD.worker = w;
      w.onmessage = function (e) {
        var d = e.data || {};
        if (d.type === 'loaded') {
          workerStub.cache = { es_redline: d.redline, es_cylinders: d.cyls, es_name: d.name, es_error: d.err };
          if (d.ok) w.postMessage({ cmd: 'start' });
          resolve(d);
        } else if (d.type === 'block') {
          onWorkerBlock(d);
        } else if (d.type === 'err') {
          AUD.err = d.msg;
          console.warn('worker:', d.msg);
        }
      };
      w.onerror = function (er) {
        console.error('worker erro:', er.message || er);
        resolve({ ok: 0, err: 'worker: ' + (er.message || 'falhou') });
      };
      var src = 'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + car.mr + '"\nuse_default_theme()\nset_engine(' + car.node + '())\n';
      w.postMessage({ cmd: 'load', mr: car.mr, script: src, v: window.__BUILD || '2' });
    });
  }

  // bloco de audio vindo do Worker: entrega ao worklet e atualiza a telemetria
  function onWorkerBlock(d) {
    var pcm = d.pcm;
    if (pcm && AUD.node) {
      AUD.node.port.postMessage({ type: 'push', pcm: pcm, info: d.info }, [pcm.buffer]);
    }
    if (d.info) {
      if (d.info.ms) AUD.msBlock = AUD.msBlock ? AUD.msBlock * 0.85 + d.info.ms * 0.15 : d.info.ms;
      onTelemetry({
        rpm: d.info.rpm,
        torque: d.info.torque * LBFT_TO_KGFM,
        power: d.info.power * HP_TO_CV,
        redline: d.info.redline,
        veh: d.info.veh
      });
      // PAINEL ES: come o mesmo bloco, sem custo extra de wasm.
      if (window.ESDASH) {
        window.ESDASH.audio(pcm);
        window.ESDASH.setPerf({
          fps: PERF.fps, ms: (d.info.ms || AUD.msBlock || 0),
          queue: AUD.queued || 0,
          latency: 50 + (AUD.queued || 0) * ((AUD.msBlock || 21) / 1024 * 1000) / 1000,
          speed: (d.info.ms ? 1000 / d.info.ms : 0)
        });
        window.ESDASH.feed(d.info);
      }
    }
  }

  function loadCar(car) {
    var gen = ++AUD.gen;
    AUD.ready = false; st.loading = true;
    if (AUD.node) AUD.node.port.postMessage({ type: 'flush' });

    return bootAudio().then(function () {
      if (WORKER) {
        return startWorker(car, gen).then(function () { return workerStub; });
      }
      return createEngineSim({ print: function () {}, printErr: function (s) { console.warn(s); },
        locateFile: function (p) { return p + '?v=' + (window.__BUILD || '2'); } });
    }).then(function (mod) {
      if (gen !== AUD.gen) return null;
      mod.FS.chdir('/');
      var src = 'import "engine_sim.mr"\nimport "themes/default.mr"\nimport "' + car.mr + '"\nuse_default_theme()\nset_engine(' + car.node + '())\n';
      mod.FS.writeFile('/assets/web_main.mr', src);
      var ok = mod.ccall('es_load', 'number', ['string', 'string'], [car.mr, '/assets/web_main.mr']);
      try {
        var mf = (location.search.match(/[?&]f=(\d+)/) || [])[1];
        var fq = parseInt(mf || '4500', 10);
        if (fq >= 2000 && fq <= 40000 && typeof mod._es_set_sim_freq === 'function') {
          st.mod = mod;
          mod.ccall('es_set_sim_freq', 'number', ['number'], [fq]);
          st.simFreq = fq;
        }
      } catch (eSf) { st.simFreq = 0; }
      if (!ok) {
        AUD.err = mod.ccall('es_error', 'string', [], []);
        console.error('es_load falhou:', AUD.err);
        // PACKAGE RETRY (17/11): o erro "compile failed" é o pacote engine_sim.data truncado no
        // cache do navegador. Uma vez só: força download novo e recarrega o motor.
        if (!st.__pkgRetry) {
          st.__pkgRetry = 1;
          console.warn('engine_sim.data suspeito — baixando de novo e reiniciando o motor');
          fetch('/engine_sim.data', { cache: 'reload' }).then(function () {
            AUD.mod = null; AUD.ptr = 0; AUD.ready = false;
            st.loading = false;
            loadCar(car);
          }).catch(function () { st.loading = false; });
          return null;
        }
        st.loading = false;
        return null;
      }
      AUD.ptr = mod._malloc(BLOCK * 4);
      AUD.mod = mod;
      st.redline = Math.round(mod.ccall('es_redline', 'number', [], [])) || car.redline;
      st.cyls = mod.ccall('es_cylinders', 'number', [], []);
      // PAINEL ES: identidade e escala do motor que acabou de subir
      if (window.ESDASH) {
        window.ESDASH.setEngine({
          name: mod.ccall('es_name', 'string', [], []),
          cyls: st.cyls, redline: st.redline,
          dispM3: (typeof mod._es_displacement === 'function')
            ? mod.ccall('es_displacement', 'number', [], []) : 0,
          build: (window.__BUILD || '—')
        });
        window.ESDASH.msg(car.id + ' · ' + car.node + ' · ' + st.cyls + ' cil · ' + st.redline + ' rpm');
      }
      $('footMsg').textContent = 'pronto: ' + mod.ccall('es_name', 'string', [], []) + ' · ' + st.cyls + ' cilindros';
      AUD.ready = true;
      st.loading = false;
      readExhaust();
      readTune();
      buildCylGrid();
      buildFuelChips();
      syncFaultUI();
      st.fuel.lastMoles = -1;
      st.fuel.level = st.fuel.cap;
      paintFuel();
      if (AUD.timer === null) AUD.timer = setInterval(tick, 8);
      return mod;
    }).catch(function (e) {
      console.error(e); AUD.err = String(e); st.loading = false;
    });
  }

  // Telemetria do painel ES no modo padrao (sem worker): le direto do wasm.
  // Cada campo e um export real; se o wasm for antigo, o campo some e o painel
  // mostra o que existe em vez de inventar.
  function esPanelInfo(mod, base) {
    var o = base;
    function n(fn, types, args) {
      if (typeof mod['_' + fn] !== 'function') return undefined;
      try { return mod.ccall(fn, 'number', types || [], args || []); } catch (e) { return undefined; }
    }
    o.map = n('es_map_pa');
    o.vac = n('es_manifold_inhg');
    o.mapT = n('es_map_temp_c');
    o.scfm = n('es_air_scfm');
    o.ve = n('es_ve');
    o.afr = n('es_afr_mass');
    o.o2 = n('es_exhaust_o2', ['number'], [0]);
    o.exMol = n('es_exhaust_now', ['number'], [0]);
    o.fuelKg = n('es_fuel_burned');
    o.timing = n('es_get_timing');
    o.cam = n('es_get_cam');
    o.misfire = n('es_get_misfire');
    o.angle = n('es_cycle_angle');
    o.freq = n('es_get_sim_freq');
    o.cyls = st.cyls;
    o.torqueNm = n('es_torque_nm');
    o.powerKw = n('es_power_kw');
    if (mod && mod.ccall && typeof mod._es_cylinder_ok === 'function') {
      var cut = [];
      for (var c = 0; c < (st.cyls || 0) && c < 16; c++) {
        var ok = n('es_cylinder_ok', ['number'], [c]);
        cut.push(ok === undefined ? 1 : ok);
      }
      o.cut = cut;
    }
    return o;
  }

  function pushBlock() {
    var mod = AUD.mod;
    if (st.pulling) {
      var prog = clamp((performance.now() - st.pullStart) / 7600, 0, 1);
      var alvo = 1200 + (Math.min(st.redline * 0.98, st.faults.rev || 1e9) - 1200) * smooth(prog);
      mod.ccall('es_set_throttle', null, ['number'], [1]);
      mod.ccall('es_set_dyno', null, ['number', 'number'], [1, alvo]);
      if (prog >= 1) {
        st.pulling = false;
        ES('es_set_dyno', null, ['number', 'number'], [0, 0]);
        ES('es_set_brake', null, ['number'], [st.brake]);
      }
      if (st.auto && st.rpm > st.redline * 0.965 && st.gear < 6) gearUp(false);
    } else {
      // FREIO: o dinamômetro resiste com um limite de torque. O giro sobe conforme
      // o torque do motor contra a inércia — não é rotação comandada.
      if (!st.starting && MASS) {
        // ---- MODO MASSA (fisica real)
        // O giro nao e comandado: o motor arrasta 1.597 kg pelo cambio com uma
        // embreagem de atrito que transmite ate um limite e escorrega. No corte
        // de giro o torque cai, a massa continua girando e PUXA o motor para
        // baixo — o ponteiro cai. Servo nao faz isso; embreagem faz.
        if (typeof st.mod !== 'undefined' && st.mod.ccall && typeof st.mod._es_set_soft_cut === 'function') {
          st.mod.ccall('es_set_soft_cut', null, ['number'], [1]);
        }
        var tAgora = performance.now();
        var podeTrocar = !st.lastShift || (tAgora - st.lastShift) > 900;
        if (st.auto && podeTrocar && st.rpm > st.redline * 0.96) {
          if (st.gear === 0) { st.gear = 1; st.lastShift = tAgora; try { paintGear(); } catch (ePg) {} }
          else if (st.gear < 6) { gearUp(false); st.lastShift = tAgora; }
        }
        // changeGear() ZERA a velocidade da massa girante — chamar todo quadro
        // impedia o carro de ganhar velocidade (medido: 0 km/h com o motor vivo).
        // So manda quando a marcha realmente muda.
        if (st.__gearEnviada !== st.gear) {
          ES('es_set_gear', 'number', ['number'], [st.gear]);
          st.__gearEnviada = st.gear;
        }
        if (st.gear === 0) {
          // MOTOR DESLIGADO: nada de segurar giro. O servo do dinamometro e que
          // mantinha o motor "ligado" ao entrar (a Ferrari nascia em 800 rpm e
          // nao se ouvia partida). Sem ignicao, giro vai a zero e o arranque
          // e quem gira o motor.
          if (!IGN.on) {
            ES('es_set_dyno', 'number', ['number', 'number'], [0, 0]);
            mod.ccall('es_set_throttle', null, ['number'], [0]);
            if (st.rpm < 5) st.rpm = 0;
            return;
          }
          // neutro: embreagem aberta e o servo segura a marcha lenta. Sem o servo
          // o virabrequim nao tem grau de liberdade e o motor simplesmente nao gira.
          // neutro acelera livre: o servo segue o pedal (como no modo bancada),
          // e o acoplamento com a massa so acontece quando engata a marcha
          var alvoN = 900 + st.throttle * ((st.faults.rev || st.redline) - 900);
          mod.ccall('es_set_dyno', null, ['number', 'number'], [1, Math.max(900, alvoN)]);
          ES('es_set_roller', null, ['number', 'number', 'number'], [0, 0, 0]);
          st.clutch = 0;
          ES('es_set_clutch', null, ['number'], [0]);
          st.__dyno = 'neutro (servo)';
        } else {
          // rampa de acoplamento: engatar de uma vez mata o motor, como na vida real
          // O pe do motorista: a capacidade da embreagem sobe com o giro. Fechar
          // tudo de uma vez transmite torque que o motor nao tem e mata ele.
          // capacidade da embreagem ~ 1,25x o torque que o motor esta fazendo:
          // escorrega (patina) em vez de travar e matar. E o pe do motorista.
          var tNm = Math.max(0, st.torque) * 9.80665;
          // Depois de sair, o pe sai do pedal: embreagem solta (acoplada). Calculada
          // pelo torque instantaneo ela ficava travando em ~100 N.m e o carro
          // empacava a 33 km/h com o motor a 3.590 (medido no traco).
          var alvoC = 0.55;
          // O pe do motorista: sem isto o motor e arrastado para fora da faixa de
          // torque e morre (medido: 6.700 -> 1.200 rpm e 0 km/h). Abaixo de 2.200
          // o pe alivia, o giro volta, e ele aperta de novo. E o que a mao faz.
          // Ponto de patinacao: abaixo de 1.800 rpm o motor nao tem torque para
          // vencer a massa refletida (0,19 kg.m2 contra 2,06) e morre. O pe segura
          // a embreagem aberta ate o giro subir — e exatamente o que a mao faz.
          if (st.rpm < 1800) alvoC = 0;
          else if (st.rpm < 2400) alvoC = Math.min(alvoC, 0.06);
          if (st.throttle < 0.05) alvoC = Math.min(alvoC, 0.02);
          st.clutch = st.clutch === undefined ? 0 : st.clutch;
          // soltar a embreagem e rapido: e isso que da o solavanco de marcha
          // entrando com o motor alto — o giro desaba contra a massa parada
          // soltar devagar: 0,006 por quadro = ~0,36/s. De uma vez (0,02) o giro
          // desaba antes de a combustao reagir e o motor apaga.
          st.clutch += clamp(alvoC - st.clutch, -0.006, 0.006);
          if (QS.get('dbg') === '1' && (!st.__dbgT || performance.now() - st.__dbgT > 300)) {
            st.__dbgT = performance.now();
            console.log('DBG rpm=' + st.rpm.toFixed(0) + ' T=' + st.torque.toFixed(1) +
              ' alvoC=' + alvoC.toFixed(3) + ' clutch=' + st.clutch.toFixed(3) +
              ' gear=' + st.gear + ' veh=' + (st.veh * 3.6).toFixed(1) + ' thr=' + st.throttle.toFixed(2));
          }
          ES('es_set_clutch', null, ['number'], [st.clutch]);
          // TAMBOR: o virabrequim ganha inercia propria e o dinamometro fica so
          // como ancora (alvo = giro atual, sem empurrar nem frear). Assim o motor
          // continua queimando depois do tranco, em vez de morrer como acontecia
          // quando a bancada era desligada.
          // changeGear ja calcula a inercia refletida do carro (massa x relacao^2):
          // sobrescrever aqui brigava com ela. So define o tambor no neutro.
          if (QS.get('drum') === '1') ES('es_set_drum_inertia', null, ['number'], [0.85]);
          ES('es_dyno_soft', 'number', ['number', 'number'], [0.04, 0.008]);
          // ANCORA = FREIO DE ATRITO: alvo zero e limite pequeno. Ela dá o grau de
          // liberdade ao virabrequim (sem ela o motor para de queimar) mas nao
          // governa o giro: sao 20 N.m de atrito contra os ~400 N.m do motor.
          // Com alvo "no giro atual" ela virava governador e o motor nunca subia.
          // ANCORA NO TAMBOR, nao no virabrequim.
          // O dinamometro e uma restricao de VELOCIDADE: se o alvo for o giro do
          // motor, ele governa (o motor nunca sobe e as marchas nao pesam). Se o
          // alvo for o TAMBOR (a massa), ele apenas da o grau de liberdade e deixa
          // o motor livre: o giro passa a ser consequencia do torque contra a
          // inercia refletida da marcha. Um mecanismo resolve os tres pedidos:
          // marcha com peso, tranco de embreagem e rolete com massa.
          var relAnc = st.gear > 0 ? GEARS[st.gear - 1] * FINAL : 0;
          var fAnc = relAnc > 0 ? TIRE_R / relAnc : 0;
          var rpmTambor = fAnc > 0 ? (st.veh / fAnc) * (60 / (2 * Math.PI)) : 0;
          // O freio do MOTOR sai (era ele que mandava no giro). Quem ancora agora e
          // o freio do ROLETE, no corpo da massa: o virabrequim fica livre atraves
          // da embreagem e o giro passa a ser consequencia.
          // MANCAL, nao servo: alvo = giro ATUAL e autoridade de 15 N.m. Da o grau
          // de liberdade ao virabrequim (sem ele o solver nao resolve o giro e ele
          // vai a zero em um quadro), sem governar nem frear o motor.
          ES('es_set_anchor', null, ['number', 'number'], [st.rpm, 15]);
          // ---- AMBIENTE MANDA NA CARGA ----
          // BANCADA: os roletes tem peso e seguram a roda. O carro nao anda; quem
          // resiste ao motor e o tambor (mola macia 0,25 + freio de bancada).
          // RUA: nao existe rolete. O peso e o do proprio carro no chao: a massa
          // vem da inercia refletida da marcha e a resistencia e a estrada
          // (arrasto com o quadrado da velocidade + atrito de rolamento).
          var ehRua = (st.env === 'rua');
          if (QS.get('nroller') === '1') {
            ES('es_set_roller', null, ['number', 'number', 'number'], [0, 0, 0]);
          } else if (ehRua) {
            var kmhA = Math.abs(st.veh || 0) * 3.6;
            // N.m de resistencia na roda: arrasto + rolamento + rampa zero
            var cargaEstrada = 18 + 0.75 * kmhA + 0.035 * kmhA * kmhA;
            ES('es_roller_soft', 'number', ['number', 'number'], [0.05, 0.004]);
            ES('es_set_roller', null, ['number', 'number', 'number'],
               [1, Math.max(0, rpmTambor), cargaEstrada]);
            st.__carga = 'estrada ' + cargaEstrada.toFixed(0);
          } else {
            ES('es_roller_soft', 'number', ['number', 'number'], [0.25, 0.02]);
            ES('es_set_roller', null, ['number', 'number', 'number'],
               [1, Math.max(0, rpmTambor), Math.max(60, st.brake * 6)]);
            st.__carga = 'rolete ' + Math.max(60, st.brake * 6).toFixed(0);
          }
          st.__dyno = 'rolete ' + Math.round(rpmTambor) + ' / motor ' + Math.round(st.rpm);
          st.__dyno = 'massa ' + (st.clutch || 0).toFixed(2) +
            ' I=' + (ES('es_get_drum_inertia', 'number', [], []) || 0).toFixed(2);
        }
        mod.ccall('es_set_throttle', null, ['number'], [st.throttle > 0.02 ? 1 : 0]);
      } else if (!st.starting) {
        if (st.mod && st.mod.ccall && typeof st.mod._es_set_soft_cut === 'function') {
          st.mod.ccall('es_set_soft_cut', null, ['number'], [0]);
        }
        // alvo acima do corte de propósito: é assim que o limitador entra em ação
      // alvo do dinamometro e o proprio corte: o motor chega no limite, a centelha
      // corta, o torque cai e volta — e o braap. Alvo acima do corte escondia isso.
      var topo = Math.min(st.redline, st.faults.rev || st.redline);
        var alvoPedal;
        // O servo segura APENAS a marcha lenta. Acima disso o alvo e o giro atual:
        // a restricao existe para dar grau de liberdade ao virabrequim, mas nao
        // empurra nem freia. Quem acelera e o motor — e no corte ele cai sozinho.
        // PADRAO (verificado com o dono: audio limpo, corte quicando): o alvo do
        // giro segue o pedal. Subir por marcha exige inercia de verdade no laco —
        // o modelo abaixo (?fis=1) ainda nao esta calibrado e NAO entra por padrao.
        if (QS.get('fis') !== '0') {   // inercial e o padrao desde 12/11
          // ---- GIRO POR FISICA (experimental): a = (torque - carga) / inercia
          if (st.rpmPhys === undefined) st.rpmPhys = 900;
          if (st.wRad === undefined) st.wRad = 0;
          var relG = st.gear > 0 ? (GEARS[st.gear - 1] * FINAL) : 0;
          // O ESTADO CONTINUO E O ROLETE (a roda), nao o motor. Giro do motor =
          // giro do rolete x relacao. E por isso que trocar de marcha faz o
          // ponteiro CAIR na subida (mesma velocidade de rolete, relacao menor) e
          // SUBIR na reducao. Integrar o giro do motor nunca daria isso.
          var Tmot = st.throttle * 350;
          if (st.rpmPhys >= topo) st.__cortando = true;
          else if (st.rpmPhys < topo - 220) st.__cortando = false;
          if (st.__cortando) Tmot = 0;
          var dtF = st.dtFrame || 0.016;
          if (relG > 0) {
            // motor -> roda pela relacao; resistencia = rolagem + freio + arrasto
            var Tw = Tmot * relG * 0.92;
            var Tload = 70 + st.brake * 0.9 + Math.abs(st.wRad) * 1.1;
            var Icar = 1050 * TIRE_R * TIRE_R;          // inercia do conjunto na roda (arrancada)
            if (st.brake > 40) Tload += (st.brake - 40) * 4;
            st.wRad = Math.max(0, st.wRad + ((Tw - Tload) / Icar) * dtF);
            var rpmRoda = st.wRad * relG * (60 / (2 * Math.PI));
            st.rpmPhys = clamp(rpmRoda, 750, topo);
            st.wRpm = rpmRoda / relG;                   // rolete em rpm (HUD e 3D)
          } else {
            // neutro: so o virabrequim, inercia propria — sobe livre
            var Iref = 0.21;
            var dRpm = ((Tmot - 6) / Iref) * (60 / (2 * Math.PI)) * dtF;
            st.rpmPhys = Math.min(topo, Math.max(750, st.rpmPhys + dRpm));
            if (st.rpm < 200) st.rpmPhys = 900;
            st.wRad = 0; st.wRpm = 0;
          }
          alvoPedal = clamp(st.rpmPhys, 800, topo);
          if (QS.get('dbg') === '1' && (!st.__pz || performance.now() - st.__pz > 400)) {
            st.__pz = performance.now();
            console.log('FIS geo=' + st.gear + ' rpm=' + st.rpm.toFixed(0) + ' phys=' + st.rpmPhys.toFixed(0) +
              ' wRad=' + (st.wRad || 0).toFixed(2) + ' thr=' + st.throttle.toFixed(2) + ' dt=' + (st.dtFrame || 0).toFixed(3) +
              ' start=' + st.starting + ' MASS=' + MASS);
          }
          st.__alvo = alvoPedal; st.__Iref = relG > 0 ? 1597 * Math.pow(TIRE_R / relG, 2) : 0.21;
        } else {
          var alvoBase = st.rpm < 200 ? 900 : 900 + st.throttle * (topo - 900);
          // ------------------------------------------------------------------
          // EMBREAGEM DESACOPLA DE VERDADE.
          // Marcha engatada com o pe no pedal NAO pode puxar o carro: o motor
          // gira livre e o cambio esta apenas "selecionado". O acoplamento so
          // acontece quando o pedal volta e cruza o PONTO — e ai entra a rampa
          // (quanto mais alto o pedal, menos torque passa).
          var acopla = (CLT.lvl <= CLT.ponto);
          st.__acopla = acopla;
          if (st.gear > 0 && !acopla) {
            // solto do cambio: giro livre pelo pedal, sem alvo de rolete
            alvoBase = st.rpm < 200 ? 900 : 900 + st.throttle * (topo - 900);
            st.shiftAlvo = null;
            st.wRpm = 0;
          } else if (st.gear > 0) {
            // TRANCO DE MARCHA: trocar de marcha pesa. O rolete (a massa) continua
            // na mesma velocidade e o giro do motor passa a ser rolete x nova relacao
            // -> o ponteiro CAI na subida e SOBE na reducao. Depois reacelera.
            if (st.shiftAlvo !== null && st.shiftT0) {
              var dS = (performance.now() - st.shiftT0) / 1000;
              if (dS > 1.25) st.shiftAlvo = null;
              else {
                var kS = dS < 0.28 ? 0 : clamp((dS - 0.28) / 0.95, 0, 1);
                alvoBase = st.shiftAlvo + (alvoBase - st.shiftAlvo) * smooth(kS);
              }
            }
            st.wRpm = st.rpm / (GEARS[st.gear - 1] * FINAL);   // rolete segue o motor
          }
          alvoPedal = clamp(alvoBase, 800, topo);
        }

        // A carga do freio E o limite de torque que a bancada pode aplicar. Se
        // esse limite for maior que o torque do motor, o servo segura o giro e o
        // corte de giro nao aparece. Com o limite na carga real, quem decide o
        // giro e o motor — e no corte o ponteiro cai.
        ES('es_set_brake', null, ['number'], [420]);   // limite alto: quem regula e o ks do servo
        // carga do freio define a firmeza do acoplamento: mais carga = sobe mais devagar
        // servo FRACO de proposito: ele existe so para dar grau de liberdade ao
        // virabrequim. Forte, ele repoe o giro que o corte acabou de derrubar e o
        // ponteiro trava no limite. Fraco, quem manda e o torque do motor e o
        // atrito: no corte o giro cai de verdade e volta — o quique.
        // Firme embaixo (pega a marcha lenta e sobe), solto no topo: a partir de
        // 93% do corte o servo quase nao puxa, entao o corte de centelha derruba
        // o giro de verdade e ele volta — o quique.
        // MOTOR DESLIGADO: o servo do dinamometro nao pode segurar giro. Sem esta
        // guarda o carro nascia em 800 rpm (parecia ligado) e o arranque nem era
        // ouvido. Desligado: bancada solta, ignicao cortada, acelerador zero.
        if (!IGN.on) {
          mod.ccall('es_set_dyno', null, ['number', 'number'], [0, 0]);
          mod.ccall('es_ignition', null, ['number'], [0]);
          mod.ccall('es_set_throttle', null, ['number'], [0]);
          st.rpm = 0; st.veh = 0;
        } else {
        var ks = (st.rpm > st.redline * 0.93)
          ? 0.03
          : 9.0 / (1.0 + st.brake / 45.0);
        ES('es_dyno_soft', 'number', ['number', 'number'], [ks, ks * 0.13]);
        // Em aceleracao plena o dinamometro e SOLTO. Segurando a rotacao por servo,
        // o corte de centelha nao aparece: o servo repoe e o ponteiro fica cravado
        // no limite. Solto, quem manda e o torque do motor — ele passa do corte, a
        // centelha corta, o giro cai e volta: o quique do limitador.
        // No corte, o servo nao pode puxar: com o alvo acima do limite ele repoe
        // o giro que a centelha acabou de derrubar e o ponteiro fica cravado.
        // Perto do limite o alvo passa a ser o giro atual (erro zero), entao quem
        // freia o virabrequim e o atrito do motor — e o giro cai de verdade.
        if (QS.get('hold') === '0') {   // diagnostico: bancada fora
          mod.ccall('es_set_dyno', null, ['number', 'number'], [0, 0]); st.__dyno = 'solto';
        } else {
          mod.ccall('es_set_dyno', null, ['number', 'number'], [1, alvoPedal]); st.__dyno = 'segura ' + Math.round(alvoPedal);
        }
      }
      mod.ccall('es_set_throttle', null, ['number'], [st.throttle > 0.02 ? 1 : (st.faults.ign ? 0.10 : 0)]);
        }
    }

    var tCpu = performance.now();
    // WORKER: os comandos acima ja foram enviados; o bloco vem do outro
    // thread, que se auto-regula pela fila do worklet.
    if (WORKER && AUD.worker) return;
    var n = mod.ccall('es_render', 'number', ['number', 'number'], [AUD.ptr, BLOCK]);
    var msB = performance.now() - tCpu;
    AUD.msBlock = AUD.msBlock ? AUD.msBlock * 0.85 + msB * 0.15 : msB;
    if (n <= 0) return;

    var pcm = new Float32Array(mod.HEAPF32.buffer, AUD.ptr, BLOCK).slice();
    var info = {
      rpm: mod.ccall('es_rpm', 'number', [], []),
      veh: (function () { try { return mod.ccall('es_speed', 'number', [], []); } catch (eV) { return 0; } })(),
      torque: mod.ccall('es_torque', 'number', [], []) * LBFT_TO_KGFM,
      power: mod.ccall('es_power', 'number', [], []) * HP_TO_CV,
      redline: st.redline
    };
    if (window.ESDASH) {
      window.ESDASH.audio(pcm);
      window.ESDASH.setPerf({
        fps: PERF.fps, ms: msB,
        queue: AUD.queued || 0,
        latency: 40 + (AUD.queued || 0) * 21.3,
        speed: msB > 0 ? 1000 / msB : 0
      });
      window.ESDASH.feed(esPanelInfo(mod, info));
    }
    AUD.node.port.postMessage({ type: 'push', pcm: pcm, info: info }, [pcm.buffer]);
  }

  // produtor auto-corrigido: mantém ~3 blocos na fila
  function tick() {
    if (!AUD.ready) return;
    // fila de ~10 blocos (≈230 ms): o thread principal pode engasgar sem furar o áudio
    var target = AUD.queued < 4 ? 4 : (AUD.queued < 10 ? 1 : 0);
    for (var i = 0; i < target; i++) pushBlock();
  }

  function onTelemetry(m) {
    st.rpm = m.rpm;
    // ------------------------------------------------------------------
    // ACOPLAMENTO: com a embreagem solta (pedal abaixo do PONTO) e marcha
    // engatada, a velocidade do carro passa a ser a da roda, que vem do giro:
    //   v = (rpm / relacao) * 2pi/60 * raio_do_pneu
    // Com o pedal pisado o carro fica DESACOPLADO — e desacoplado NAO quer dizer
    // parado: ele rola com a propria inercia. Antes eu reescrevia st.veh com o
    // veh do wasm (que vai a zero sem carga) e o velocimetro despencava de
    // 96 km/h para 0 no mesmo quadro em que o dono pisava a embreagem — 28 vezes
    // no log de 13/11. Agora o carro so perde velocidade devagar (arrasto).
    var vehWasm = m.veh || 0;
    var agoraT = performance.now();
    var dtT = st.__tTel ? clamp((agoraT - st.__tTel) / 1000, 0.004, 0.25) : 0.023;
    st.__tTel = agoraT;
    st.__acopla = false;
    if (st.gear > 0 && IGN.on && CLT.lvl <= CLT.ponto) {
      var relA = GEARS[st.gear - 1] * FINAL;
      var vRoda = (st.rpm / relA) * (2 * Math.PI / 60);
      st.veh = vRoda * TIRE_R;
      st.__acopla = true;
    } else {
      // desacoplado: arrasto de rolagem (constante de tempo ~12 s) e nunca
      // abaixo do que o proprio wasm informa
      st.veh = Math.max(vehWasm, st.veh * Math.exp(-dtT / 12));
      if (st.veh < 0.15) st.veh = vehWasm;
    }
    st.torque = m.torque > 0 ? m.torque : 0;
    st.power = m.power > 0 ? m.power : 0;
    if (m.redline) st.redline = m.redline;
    // A curva do dinamometro nao depende mais de apertar "puxada": qualquer
    // carga acima de 10% com o motor girando alimenta o mesmo histograma de
    // 100 em 100 rpm. O bin fica com memoria curta (decai 15% a cada 40
    // amostras), entao a linha acompanha a medicao mais recente.
    if (m.rpm > 400 && (st.pulling || (st.throttle || 0) > 0.10)) {
      var faixa = Math.round(m.rpm / 100) * 100;
      var b = st.bins[faixa] || (st.bins[faixa] = { t: 0, p: 0, n: 0 });
      if (b.n > 40) { b.t *= 0.85; b.p *= 0.85; b.n *= 0.85; }
      b.t += m.torque; b.p += m.power; b.n++;
    }
  }

  // chamada tolerante: se o wasm em cache nao tiver a funcao, o app continua de pe
  function ES(fn, ret, args, vals) {
    try { return AUD.mod.ccall(fn, ret, args || [], vals || []); }
    catch (e) { return ret === 'number' ? 0 : ''; }
  }

  var IDLE = 0.10;

  // ============================================================ RITMO (pedal)
  // O acelerador tem duas formas de ser apertado:
  //  - 'pedal': mouse/dedo direto na faixa (pressao pela altura do cursor)
  //  - 'ritmo': TOQUE NO ESPACO. Cada toque bombeia pressao no pe; a pressao
  //    vaza com o tempo. Para segurar 100% o jogador tem que manter o ritmo
  //    ate o fim. Carro caro/elite pede menos toques; carro barato, peca
  //    gasta ou cambio avariado pedem mais toques por segundo.
  // ============================================================ EMBREAGEM (SHIFT)
  // MUNDO REAL, como o dono descreveu:
  //  - PISAR: instantaneo. Ninguem aperta embreagem devagar — Shift e o pedal
  //    vai a 100% no mesmo quadro.
  //  - 1a MARCHA (parado): o segredo e SOLTAR. Solta devagar, acha o ponto,
  //    vence a inercia. Soltou de uma vez: afoga.
  //  - 2a EM DIANTE (andando): pisa, engata e solta TUDO junto. O que decide a
  //    qualidade e a SINCRONIA entre o Shift e o numero da marcha — milissegundos.
  var CLT = { lvl: 0, holding: false, ponto: 0.42, peso: 1.0, afogou: 0, liberouEm: 0 };
  var SYNC = { pisoEm: 0, engatouEm: 0, ultimo: null, combo: 0, melhor: 0, janelas: { perfeito: 90, bom: 200, ok: 380 } };
  var CLUTCH_CAR = {
    kohler:  { peso: 0.7, ponto: 0.30 }, trx: { peso: 0.8, ponto: 0.33 },
    opala:   { peso: 1.0, ponto: 0.44 }, civic: { peso: 0.9, ponto: 0.40 },
    vr6:     { peso: 1.0, ponto: 0.42 }, shovel: { peso: 1.2, ponto: 0.50 },
    busa:    { peso: 0.8, ponto: 0.34 }, c10: { peso: 1.35, ponto: 0.55 },
    bmw:     { peso: 1.0, ponto: 0.43 }, audi: { peso: 0.95, ponto: 0.41 },
    ls:      { peso: 1.15, ponto: 0.48 }, '2jz': { peso: 1.0, ponto: 0.42 },
    ej25:    { peso: 1.05, ponto: 0.45 }, ej22b: { peso: 0.95, ponto: 0.40 },
    ferrari: { peso: 0.85, ponto: 0.36 }, lfa: { peso: 0.85, ponto: 0.36 },
    f1:      { peso: 0.6, ponto: 0.26 }, merlin: { peso: 1.4, ponto: 0.58 },
    radial5: { peso: 1.3, ponto: 0.52 }, radial9: { peso: 1.35, ponto: 0.54 }
  };
  function clutchSetup() {
    var c = (st.car && CLUTCH_CAR[st.car.id]) || { peso: 1.0, ponto: 0.42 };
    CLT.peso = c.peso; CLT.ponto = c.ponto;
  }

  // PISOU: instantaneo
  function clutchDown() {
    CLT.holding = true;
    CLT.lvl = 1;
    st.clutch = 1;
    ES('es_set_clutch', null, ['number'], [1]);
    SYNC.pisoEm = performance.now();
    SYNC.engatouEm = 0;
    paintClutch();
  }

  // SOLTOU: 1a devagar (ponto), 2a+ instantaneo
  function clutchUp() {
    CLT.holding = false;
    CLT.liberouEm = performance.now();
    if (st.gear >= 2) {
      // marcha alta andando: solta junto, sem espera
      CLT.lvl = 0; st.clutch = 0;
      ES('es_set_clutch', null, ['number'], [0]);
      // NOTA SO EXISTE SE HOUVE ENGATE. Antes, soltar o pe sem ter conseguido
      // engatar (marcha raspou) gerava nota LENTO 9999/9999 ms e ainda tirava
      // 28% de aceleracao. Era o "TRACA LENTO 9999ms" que o dono viu na tela.
      if (SYNC.engatouEm) avaliarSincronia(); else SYNC.pisoEm = 0;
    }
    // na 1a (ou neutro) o lvl desce devagar pelo clutchTick
    paintClutch();
  }

  // NOTA DA TROCA: o que decide e o tempo entre pisar e engatar, e o tempo
  // entre engatar e soltar. Tudo junto = perfeito.
  function avaliarSincronia() {
    var agora = performance.now();
    if (!SYNC.pisoEm) return;
    var dPisar = SYNC.engatouEm ? (SYNC.engatouEm - SYNC.pisoEm) : 9999;
    var dSoltar = SYNC.engatouEm ? (agora - SYNC.engatouEm) : 9999;
    var J = SYNC.janelas;
    var nota, cor, perda = 0;
    if (dPisar <= J.perfeito && dSoltar <= J.perfeito) { nota = 'PERFEITO'; cor = 'ok'; SYNC.combo++; }
    else if (dPisar <= J.bom && dSoltar <= J.bom) { nota = 'BOM'; cor = 'ok'; SYNC.combo++; perda = 0.05; }
    else if (dPisar <= J.ok && dSoltar <= J.ok * 1.6) { nota = 'PASSOU'; cor = 'warn'; SYNC.combo = 0; perda = 0.14; }
    else { nota = 'LENTO'; cor = 'bad'; SYNC.combo = 0; perda = 0.28; }
    // perda de tracao proporcional: o carro "morre" um pouco na troca
    if (perda > 0) {
      st.throttle = clamp(st.throttle * (1 - perda), 0, 1);
      st.thrTarget = clamp(st.thrTarget * (1 - perda), 0, 1);
      GAME.dmg.cambio = Math.min(100, GAME.dmg.cambio + (perda > 0.2 ? 4 : 1));
    }
    SYNC.ultimo = { nota: nota, dPisar: Math.round(dPisar), dSoltar: Math.round(dSoltar), t: agora };
    SYNC.melhor = Math.max(SYNC.melhor, SYNC.combo);
    gameMsg('TROCA ' + nota + ' · ' + Math.round(dPisar) + 'ms · combo ' + SYNC.combo, cor, 1300);
    // XP pela mao boa
    if (nota === 'PERFEITO') addXp(12, 'troca perfeita');
    else if (nota === 'BOM') addXp(6, 'troca boa');
    paintSync();
    SYNC.pisoEm = 0;
  }

  function paintSync() {
    var el = $('syncTxt');
    if (!el) return;
    if (!SYNC.ultimo) { el.textContent = '—'; el.className = ''; return; }
    var u = SYNC.ultimo;
    el.textContent = u.nota + ' ' + u.dPisar + '/' + u.dSoltar + 'ms';
    el.className = (u.nota === 'PERFEITO' || u.nota === 'BOM') ? 'bom' : (u.nota === 'PASSOU' ? 'medio' : 'ruim');
  }

  function clutchTick(dt) {
    var agora = performance.now();
    var dtReal = CLT.tAnt ? Math.min(0.12, (agora - CLT.tAnt) / 1000) : dt;
    CLT.tAnt = agora;
    var lvlAntes = CLT.lvl;
    if (!CLT.holding) {
      // soltura da 1a: devagar de proposito (e aqui que se aprende o ponto).
      // Usa tempo REAL: se o quadro cair, o pedal nao fica grudado.
      var rate = (st.gear === 1 || st.gear === 0) ? (0.80 / CLT.peso) : 12.0;
      var d = -CLT.lvl;
      if (Math.abs(d) > 0.001) {
        CLT.lvl = clamp(CLT.lvl + clamp(d, -rate * dtReal, rate * dtReal), 0, 1);
        st.clutch = CLT.lvl;
        ES('es_set_clutch', null, ['number'], [CLT.lvl]);   // 1 = pedal no fundo (desacoplada)
      }
    }
    // ---- REGRA DA 1ª MARCHA (mundo real) ----
    // Pode estar com o pé no fundo na embreagem E no acelerador. O que decide
    // e a SOLTURA: soltar de uma vez com acelerador embaixo = o motor morre.
    // Soltar controlando = sai patinando, mas sai.
    if (st.gear === 1 && !CLT.holding) {
      var taxaSolta = (lvlAntes - CLT.lvl) / Math.max(0.001, dtReal);   // por segundo
      var peEmbaixo = st.throttle > 0.45;
      if (peEmbaixo && taxaSolta > 2.2 && CLT.lvl < CLT.ponto * 1.25 && IGN.on && st.rpm < 2200) {
        CLT.afogou += 2;
      } else if (peEmbaixo && taxaSolta <= 2.2 && CLT.lvl > CLT.ponto * 0.6 && CLT.lvl < 0.95) {
        // patinando: roda girando mais que o carro
        st.spin = Math.min(1, (st.spin || 0) + dtReal * 1.6);
      }
    }
    if (CLT.lvl > 0.97 || CLT.holding) st.spin = Math.max(0, (st.spin || 0) - dtReal * 1.2);

    // AFOGAR: soltou tudo na 1a com o motor sem giro
    if (st.gear === 1 && CLT.lvl < CLT.ponto * 0.8 && st.rpm > 0 && st.rpm < 520 && IGN.on) {
      CLT.afogou++;
      if (CLT.afogou > 6) {
        IGN.on = false; paintIgn();
        ES('es_ignition', 'number', ['number'], [0]);
        gameMsg('MORREU — soltou a embreagem de uma vez', 'bad', 2600);
        if (typeof logEvento === 'function') logEvento('morreu', 'rpm=' + Math.round(st.rpm) + ' marcha=' + st.gear + ' pedal=' + st.throttle.toFixed(2));
        CLT.afogou = 0;
      }
    } else if (st.gear !== 1) CLT.afogou = 0;
    paintClutch();
  }

  function paintClutch() {
    var f = $('cltFill'), p = $('cltPonto'), n = $('cltNeed'), box = $('cltBox');
    if (f) f.style.height = (CLT.lvl * 100).toFixed(0) + '%';
    if (p) p.style.bottom = (CLT.ponto * 100).toFixed(0) + '%';
    if (n) n.textContent = CLT.holding ? 'PEDAL' : (CLT.lvl > 0.02 ? 'soltando' : 'solto');
    if (box) {
      box.classList.toggle('pegando', CLT.lvl >= CLT.ponto && CLT.lvl < 0.9);
      box.classList.toggle('ok', CLT.lvl >= 0.92);
    }
  }

  // ============================================================== XP / PERFIL
  // XP sobe jogando; investimento e a soma do que ja foi comprado em pecas.
  // Nada disso vale dinheiro: a carteira e do servidor.
  function xpLevel(xp) { return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 120)) + 1); }
  function xpNext(lv) { return Math.round(120 * Math.pow(Math.max(1, lv), 2)); }
  function addXp(n, motivo) {
    GAME.xp = Math.max(0, (GAME.xp || 0) + n);
    var lv = xpLevel(GAME.xp);
    if (lv > (GAME.level || 1)) {
      GAME.level = lv;
      gameMsg('NIVEL ' + lv + ' — ' + motivo, 'ok', 2200);
    }
    saveProfile(); paintOnl(); paintPlayerCard();
  }
  function addInvest(v) { GAME.invested = (GAME.invested || 0) + v; saveProfile(); }
  function saveProfile() {
    try {
      localStorage.setItem('perfil', JSON.stringify({
        xp: GAME.xp || 0, invested: GAME.invested || 0, races: GAME.races || 0,
        car: (st.car && st.car.id) || null, nitro: GAME.nitro || 0, lockLvl: LOCK.lvl || 0
      }));
    } catch (e) {}
    onlSendProfile();
  }
  function loadProfile() {
    loadOwned();
    try {
      var p = JSON.parse(localStorage.getItem('perfil') || '{}');
      GAME.xp = p.xp || 0; GAME.invested = p.invested || 0; GAME.races = p.races || 0;
      GAME.nitro = p.nitro || 0;
      GAME.level = xpLevel(GAME.xp);
    } catch (e) {}
  }

  var RIT = { lvl: 0, taps: [], cps: 0, need: 3.0, mode: 'ritmo' };
  st.thrMode = 'ritmo';
  st.rit = 0;

  function ritNeed() {
    // base 3 toques/s no carro de elite inteiro
    var tier = 0;
    var c = st.car || {};
    if (c.tier != null) tier = c.tier;
    else tier = clamp((7000 - (st.redline || 7000)) / 1200, 0, 2.2);
    var dmg = ((GAME.dmg.cambio + GAME.dmg.embreagem + GAME.dmg.motor) || 0) / 100;
    var broken = GAME.boxBroken ? 1.4 : 0;
    var ups = (GAME.upg || 0) * 0.35;
    return clamp(2.4 + tier * 0.7 + dmg * 1.4 + broken - ups, 2.2, 6.5);
  }

  function ritPump() {
    var t = performance.now();
    RIT.taps.push(t);
    while (RIT.taps.length && t - RIT.taps[0] > 2000) RIT.taps.shift();
    RIT.cps = RIT.taps.length / 2;
    // cada toque vale o que uma "janela" de ritmo precisa: manter o pe em 1.0
    // exige ~ ritNeed() toques por segundo
    RIT.lvl = clamp(RIT.lvl + 0.30, 0, 1);
    st.rit = RIT.lvl;
  }

  // =================================================== HABILIDADE: TRAVAR O PE
  // Comprada na loja (e com upgrade de duracao). Durante a trava o pe NAO
  // vaza: guarda a pressao do instante e devolve ao terminar. Depois entra em
  // recarga — senao a corrida inteira viraria um aperto infinito.
  var LOCK = { owned: false, lvl: 0, t: 0, cd: 0, held: 0, max: 5, endsAt: 0, cdEndsAt: 0 };
  function lockTime() { return 3.0 + LOCK.lvl * 1.6; }
  function lockCooldown() { return 6.0 + LOCK.lvl * 0.8; }

  function tryLockSkill() {
    if (!LOCK.owned) { gameMsg('TRAVAR O PE: compre na loja', 'bad', 1500); return; }
    if (LOCK.t > 0) return;
    if (LOCK.cd > 0) { gameMsg('trava recarregando ' + LOCK.cd.toFixed(1) + 's', 'warn', 1000); return; }
    // vale a pressao que estiver no pe agora (pedal do mouse ou nivel do ritmo)
    var agora = Math.max(st.throttle || 0, RIT.lvl || 0);
    if (agora < 0.15) { gameMsg('pise primeiro: a trava guarda a pressao', 'warn', 1400); return; }
    LOCK.held = agora;
    LOCK.endsAt = performance.now() + lockTime() * 1000;
    LOCK.t = lockTime();
    gameMsg('PE TRAVADO ' + lockTime().toFixed(1) + 's', 'ok', 1000);
  }

  function lockTick(dt) {
    var agora = performance.now();
    // RELOGIO DE PAREDE: se o quadro cair, o tempo da trava continua correndo
    if (LOCK.endsAt > agora) {
      LOCK.t = (LOCK.endsAt - agora) / 1000;
      st.rit = LOCK.held;
      RIT.lvl = LOCK.held;
      st.thrTarget = LOCK.held;
    } else if (LOCK.endsAt > 0) {
      LOCK.endsAt = 0; LOCK.t = 0;
      LOCK.cdEndsAt = agora + lockCooldown() * 1000;
      gameMsg('trava soltou — volte ao ritmo', 'warn', 1200);
    }
    LOCK.cd = LOCK.cdEndsAt > agora ? (LOCK.cdEndsAt - agora) / 1000 : 0;
    paintLockSkill();
  }

  function paintLockSkill() {
    var b = $('lockSkill'), f = $('lockSkillFill'), n = $('lockSkillLvl');
    if (!b) return;
    var ativo = LOCK.t > 0;
    b.classList.toggle('on', ativo);
    b.classList.toggle('cd', !ativo && LOCK.cd > 0);
    b.classList.toggle('sem', !LOCK.owned);
    if (n) n.textContent = LOCK.owned ? (LOCK.lvl + '/' + LOCK.max) : 'loja';
    if (f) {
      var pct = ativo ? (LOCK.t / lockTime()) * 100
        : LOCK.cd > 0 ? (1 - LOCK.cd / lockCooldown()) * 100 : 100;
      f.style.width = clamp(pct, 0, 100) + '%';
    }
  }

  function ritTick(dt) {
    if (st.thrMode !== 'ritmo') return;
    // pe travado pela habilidade: nao vaza
    if (performance.now() < LOCK.endsAt) { RIT.need = ritNeed(); paintRit(); return; }
    RIT.need = ritNeed();
    // vazao: para segurar 1.0 voce tem que repor 0.30 * need por segundo
    RIT.lvl = clamp(RIT.lvl - dt * 0.30 * RIT.need, 0, 1);
    st.rit = RIT.lvl;
    var t = performance.now();
    while (RIT.taps.length && t - RIT.taps[0] > 2000) RIT.taps.shift();
    RIT.cps = RIT.taps.length / 2;
    st.thrTarget = RIT.lvl;
    paintRit();
    if (st.visit && (performance.now() % 500) < 40) paintVisitBar();
  }

  function paintRit() {
    var f = $('ritFill'), l = $('ritCps'), n = $('ritNeed');
    if (f) f.style.width = (RIT.lvl * 100).toFixed(0) + '%';
    if (l) l.textContent = RIT.cps.toFixed(1) + '/s';
    if (n) n.textContent = RIT.need.toFixed(1) + '/s';
    var box = $('ritBox');
    if (box) {
      var ok = RIT.cps >= RIT.need;
      box.classList.toggle('ok', ok);
      box.classList.toggle('slow', !ok && RIT.lvl < 0.35);
    }
  }
  // PEDAL = alvo + pe. setThrottle guarda o alvo; o laco leva o pedal ate la
  // numa rampa (nao pula de 0 a 100), porque pe de verdade nao teleporta.
  st.thrTarget = 0;
  function setThrottle(v, instant) {
    st.thrTarget = clamp(v, 0, 1);
    if (instant) st.throttle = st.thrTarget;
    applyThrottle();
  }
  function applyThrottle() {
    var t = Math.max(st.throttle, (st.rpm > 300 && st.faults.ign ? IDLE : 0));
    if (AUD.mod) AUD.mod.ccall('es_set_throttle', null, ['number'], [t]);
  }
  function throttleRamp(dt) {
    var alvo = clamp(st.thrTarget || 0, 0, 1);
    // VISITA: sem teste pago o pedal nao passa de 18% (marcha lenta e blip)
    if (st.visit && !visitaPaga()) alvo = Math.min(alvo, 0.18);
    var d = alvo - st.throttle;
    if (Math.abs(d) < 0.002) { st.throttle = alvo; return; }
    // sobe mais devagar que desce: e assim que o pe se comporta
    var rate = d > 0 ? 1.6 : 3.2;
    var step = rate * dt;
    st.throttle = clamp(st.throttle + clamp(d, -step, step), 0, 1);
    applyThrottle();
  }

  // ================================================================ ESCAPE / FALHAS
  // presets em múltiplos do escape original de cada motor (7 motores diferentes)
  var PRESETS = [
    { k: 'original',  label: 'original',          m: [1, 1, 1, 1, 1],       ir: null },
    { k: 'esportivo', label: 'esportivo',         m: [2.2, 1.25, 1.1, 1.5, 0.75], ir: 'archive/test_engine_15_eq_adjusted_16.wav' },
    { k: 'direto',    label: 'tubo direto',       m: [0.9, 0.55, 1.05, 2.3, 0.45], ir: 'smooth/smooth_47.wav' },
    { k: 'silencioso', label: 'silencioso pesado', m: [6, 2.4, 0.75, 0.55, 1.6], ir: 'smooth/smooth_01.wav' },
    { k: 'stacks',    label: 'stacks curtos',     m: [0.55, 0.25, 0.85, 2.6, 0.25], ir: 'smooth/smooth_16.wav' },
    { k: 'metalico',  label: 'metálico',          m: [1.4, 0.7, 0.95, 2.1, 0.5], ir: 'smooth/smooth_49.wav' }
  ];
  var curPreset = 'original';
  var applyTimer = null, lastApply = 0;

  function readExhaust() {
    if (!AUD.mod) return;
    var n = ES('es_exhaust_count', 'number');
    if (n < 1) return;
    var len = ES('es_exhaust_length', 'number', ['number'], [0]);
    var prim = ES('es_exhaust_primary', 'number', ['number'], [0]);
    var area = ES('es_exhaust_area', 'number', ['number'], [0]);
    var flow = ES('es_exhaust_flow', 'number', ['number'], [0]);
    var decay = ES('es_exhaust_decay', 'number', ['number'], [0]);
    st.exh.stock = { len: len, prim: prim * 1000, dia: Math.sqrt(area * 4 / Math.PI) * 1000, flow: flow, decay: decay };
    st.exh.len = len;
    st.exh.prim = prim * 1000;
    st.exh.dia = st.exh.stock.dia;
    st.exh.flowPct = 100;
    st.exh.decay = decay;
    $('r-len').value = clamp(st.exh.len, 1, 60);
    $('r-prim').value = clamp(st.exh.prim, 40, 800);
    $('r-dia').value = clamp(st.exh.dia, 30, 160);
    $('r-flow').value = 100;
    $('r-decay').value = clamp(decay, 0, 1);
    paintExhaustOut();
    $('p-escape-sides').style.display = n > 1 ? '' : 'none';
  }

  function paintExhaustOut() {
    $('o-len').textContent = st.exh.len.toFixed(1) + ' m';
    $('o-prim').textContent = Math.round(st.exh.prim) + ' mm';
    $('o-dia').textContent = Math.round(st.exh.dia) + ' mm';
    $('o-flow').textContent = Math.round(st.exh.flowPct) + '% do original';
    $('o-decay').textContent = st.exh.decay.toFixed(2);
  }

  function applyExhaust(opts) {
    if (!AUD.mod) return;
    var o = opts || {};
    var n = ES('es_exhaust_count', 'number');
    var area = Math.PI / 4 * Math.pow(st.exh.dia / 1000, 2);
    var primM = st.exh.prim / 1000;
    var flow = (st.exh.stock.flow || 0.0064) * st.exh.flowPct / 100;
    for (var i = 0; i < n; i++) {
      var vol = i === 0 ? 1.0 : 0.8;
      if (st.exh.side === 'esquerda' && i > 0) vol = 0;
      if (st.exh.side === 'direita' && i === 0) vol = 0;
      ES('es_set_exhaust', 'number',
        ['number', 'number', 'number', 'number', 'number', 'number', 'number'],
        [i, st.exh.len, primM, area, flow, st.exh.decay, vol]);
    }
    if (o.ir) {
      for (var j = 0; j < n; j++) ES('es_set_ir', 'number', ['number', 'string'], [j, o.ir]);
    }
    // o som e a curva mudam: limpa a fila e o gráfico para não manter dado velho
    var now = performance.now();
    if (now - lastApply > 420) {
      if (AUD.node) AUD.node.port.postMessage({ type: 'flush' });
      st.bins = {}; st.peakT = null; st.peakP = null;
    }
    lastApply = now;
  }

  function choosePreset(key) {
    var p = null;
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].k === key) p = PRESETS[i];
    if (!p || !st.exh.stock) return;
    curPreset = key;
    var sk = st.exh.stock;
    st.exh.len = clamp(sk.len * p.m[0], 1, 60);
    st.exh.prim = clamp(sk.prim * p.m[1], 40, 800);
    st.exh.dia = clamp(sk.dia * p.m[2], 30, 160);
    st.exh.flowPct = clamp(p.m[3] * 100, 10, 250);
    st.exh.decay = clamp(sk.decay * p.m[4], 0, 1);
    $('r-len').value = st.exh.len;
    $('r-prim').value = st.exh.prim;
    $('r-dia').value = st.exh.dia;
    $('r-flow').value = st.exh.flowPct;
    $('r-decay').value = st.exh.decay;
    paintExhaustOut();
    applyExhaust({ ir: p.ir || undefined });
    paintPresets();
  }

  function paintPresets() {
    var box = $('p-escape-presets');
    box.className = 'grp chips';
    box.innerHTML = '';
    PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = p.label;
      if (p.k === curPreset) b.className = 'on';
      b.addEventListener('click', function () { choosePreset(p.k); });
      box.appendChild(b);
    });
    var sides = $('p-escape-sides');
    sides.className = 'grp chips';
    sides.innerHTML = '';
    [['ambos', 'dois escapes'], ['esquerda', 'só um lado (esq.)'], ['direita', 'só um lado (dir.)']].forEach(function (s2) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = s2[1];
      if (st.exh.side === s2[0]) b.className = 'on';
      b.addEventListener('click', function () { st.exh.side = s2[0]; applyExhaust(); paintPresets(); });
      sides.appendChild(b);
    });
  }

  // ---------------------------------------------------------------- preparação
  var FUEL_DENSITY = 0.745;     // kg/L gasolina

  function knockRisk() {
    var t = st.tune.timing, a = st.tune.afr;
    return (t - 9.0) * 0.55 + Math.max(0, a - st.tune.afrStock) * 7.0;
  }

  function applyMisfire() {
    if (!AUD.mod) return;
    var risk = knockRisk();
    st.knock = risk > 3 ? clamp((risk - 3) * 0.035, 0, 0.30) : 0;
    var dry = st.fuel.level <= 0;
    var mis = Math.max(st.faults.mis, st.knock, dry ? 0.95 : 0);
    ES('es_set_misfire', null, ['number'], [mis]);
  }

  function applyTune() {
    if (!AUD.mod) return;
    ES('es_set_timing', null, ['number'], [st.tune.timing]);
    ES('es_set_afr', null, ['number'], [st.tune.afr]);
    ES('es_set_cam', null, ['number'], [st.tune.cam]);
    applyMisfire();
    st.bins = {}; st.peakT = null; st.peakP = null;
  }

  function readTune() {
    if (!AUD.mod) return;
    var a = ES('es_get_afr', 'number');
    if (a > 2) { st.tune.afrStock = a; st.tune.afr = a; }
    $('r-afr').min = (st.tune.afrStock * 0.82).toFixed(1);
    $('r-afr').max = (st.tune.afrStock * 1.36).toFixed(1);
    $('r-afr').value = st.tune.afr;
    paintTune();
  }

  function paintTune() {
    $('o-timing').textContent = (st.tune.timing > 0 ? '+' : '') + st.tune.timing.toFixed(1) + '°';
    $('o-afr').textContent = st.tune.afr.toFixed(1);
    $('o-cam').textContent = (st.tune.cam > 0 ? '+' : '') + st.tune.cam.toFixed(1) + '°';
    var note = $('knockNote');
    if (st.knock > 0.02) {
      note.textContent = 'DETONAÇÃO: ' + Math.round(st.knock * 100) + '% dos fogos perdidos. Recue o ponto ou enriqueça a mistura.';
      note.style.borderLeftColor = '#cc3a2c';
      note.style.color = '#e08b7f';
    } else {
      note.textContent = 'Avançar o ponto dá torque até o limite da queima; passar disso detona. Mistura pobre ajuda a potência e esquenta — e detona antes.';
      note.style.borderLeftColor = 'rgba(233,166,62,.4)';
      note.style.color = '';
    }
  }

  // ---------------------------------------------------------------- tanque
  // Consumo ancorado no que a bancada mede: potência no freio + curva de BSFC.
  // (a contabilidade interna de combustível do modelo está em unidade fora de
  //  escala — 0,00025 J em 4 s a 200 cv — então não serve para o tanque.)
  function fuelRateLph() {
    var kW = Math.max(0, st.power) * 0.7355;
    var picoCv = (st.peakP && st.peakP.p > 5) ? st.peakP.p : Math.max(40, st.redline * 0.03);
    var load = clamp(kW / Math.max(1, picoCv * 0.7355), 0, 1.1);
    var bsfc = 0.28 + 0.44 * (1 - Math.min(1, load));    // kg/kWh: pior fora do ponto
    var lph = kW * bsfc / FUEL_DENSITY;
    if (st.rpm > 200) lph = Math.max(lph, 0.75);          // piso de marcha lenta
    return lph;
  }

  function fuelTick() {
    if (!AUD.mod) return;
    var now = performance.now();
    var dt = (now - st.fuel.lastT) / 1000;
    if (st.fuel.lastT > 0 && dt > 0.05) {
      var lph = fuelRateLph();
      st.fuel.rate = st.fuel.rate * 0.55 + lph * 0.45;
      if (st.fuel.level > 0) st.fuel.level = Math.max(0, st.fuel.level - (lph / 3600) * dt);
    }
    st.fuel.lastT = now;
    var wasDry = st.fuel.dry;
    st.fuel.dry = st.fuel.level <= 0.02;
    if (st.fuel.dry !== wasDry) applyMisfire();
    paintFuel();
  }

  function paintFuel() {
    var pct = clamp(st.fuel.level / st.fuel.cap, 0, 1);
    $('fuelVal').innerHTML = st.fuel.level.toFixed(1) + '<u>L</u>';
    $('fuelFill').style.width = (pct * 100).toFixed(0) + '%';
    $('fuelCell').classList.toggle('low', pct < 0.15);
    $('o-tank').textContent = st.fuel.level.toFixed(1) + ' L de ' + st.fuel.cap + ' L';
    $('tankFill').style.width = (pct * 100).toFixed(0) + '%';
    $('o-rate').textContent = st.fuel.rate.toFixed(1) + ' L/h';
    var rng = st.fuel.rate > 1 ? (st.fuel.level / st.fuel.rate * 60) : 0;
    $('o-range').textContent = rng > 0 ? Math.round(rng) + ' min neste ritmo' : (st.fuel.level > 0 ? 'parado' : 'vazio');
  }

  function refuel(l) {
    st.fuel.level = clamp(st.fuel.level + l, 0, st.fuel.cap);
    st.fuel.dry = st.fuel.level <= 0;
    if (!st.fuel.dry) applyMisfire();
    paintFuel();
  }

  function buildFuelChips() {
    var box = $('fuelChips');
    box.className = 'grp chips';
    box.innerHTML = '';
    [['+ 5 L', 5], ['+ 20 L', 20], ['encher', 999]].forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = c[0];
      b.addEventListener('click', function () { refuel(c[1]); });
      box.appendChild(b);
    });
  }

  function buildCylGrid() {
    var g = $('cylGrid');
    g.innerHTML = '';
    var n = st.cyls || 4;
    g.style.gridTemplateColumns = 'repeat(' + Math.min(6, n) + ',1fr)';
    for (var i = 0; i < n; i++) {
      (function (idx) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = String(idx + 1);
        b.dataset.idx = idx;
        b.addEventListener('click', function () {
          if (!AUD.mod) return;
          var on = b.classList.contains('cut') ? 1 : 0;
          AUD.mod.ccall('es_cut_cylinder', null, ['number', 'number'], [idx, on]);
          b.classList.toggle('cut', on === 0);
          paintCylOut();
        });
        g.appendChild(b);
      })(i);
    }
    paintCylOut();
  }

  function paintCylOut() {
    var cut = document.querySelectorAll('#cylGrid button.cut').length;
    $('o-cyls').textContent = cut === 0 ? 'todos' : cut + ' cortado' + (cut > 1 ? 's' : '');
  }

  function syncFaultUI() {
    if (!AUD.mod) return;
    $('r-rev').max = Math.round(st.redline);
    if (!st.faults.rev || st.faults.rev > st.redline) st.faults.rev = Math.round(st.redline);
    $('r-rev').value = st.faults.rev;
    $('o-rev').textContent = Math.round(st.faults.rev) + ' rpm';
    ES('es_set_rev_limit', null, ['number'], [st.faults.rev]);
    ES('es_set_misfire', null, ['number'], [st.faults.mis]);
    ES('es_ignition', null, ['number'], [st.faults.ign]);
    $('sw-ign').classList.toggle('on', !!st.faults.ign);
  }

  // ================================================================ HUD
  var TACH = { cx: 150, cy: 150, r: 118, a0: 145, a1: 395, max: 8000, limit: 7500 };
  var needle = null;

  function polar(cx, cy, r, deg) {
    var a = deg * Math.PI / 180;
    return [cx + r * Math.cos(a), cy - r * Math.sin(a)];
  }
  function arcPath(cx, cy, r, s, e) {
    var p0 = polar(cx, cy, r, s), p1 = polar(cx, cy, r, e);
    var large = Math.abs(e - s) > 180 ? 1 : 0;
    return 'M' + p0[0].toFixed(2) + ',' + p0[1].toFixed(2) + ' A' + r + ',' + r + ' 0 ' + large + ' 0 ' + p1[0].toFixed(2) + ',' + p1[1].toFixed(2);
  }
  function angleOf(v) { return TACH.a0 + clamp(v / TACH.max, 0, 1) * (TACH.a1 - TACH.a0); }

  function buildTacho(car) {
    var limit = car.redline;
    TACH.limit = limit;
    var step = limit > 12000 ? 2000 : limit > 6000 ? 1000 : 500;
    TACH.max = Math.ceil((limit + step * 0.6) / step) * step;
    var cx = TACH.cx, cy = TACH.cy, r = TACH.r;
    var s = '';
    s += '<path d="' + arcPath(cx, cy, r, TACH.a0, TACH.a1) + '" fill="none" stroke="#1c2126" stroke-width="1.2"/>';
    s += '<path d="' + arcPath(cx, cy, r - 1, angleOf(limit), TACH.a1) + '" fill="none" stroke="#cc3a2c" stroke-width="4" opacity="0.9"/>';
    // arco de progresso
    s += '<path id="tachoFill" d="" fill="none" stroke="#e9a63e" stroke-width="5" stroke-linecap="round" opacity="0.95"/>';
    s += '<path d="' + arcPath(cx, cy, r - 15, TACH.a0, TACH.a1) + '" fill="none" stroke="#12161a" stroke-width="0.8"/>';
    for (var v = 0; v <= TACH.max + 1; v += step / 2) {
      var major = Math.abs(v % step) < 1;
      var p1 = polar(cx, cy, r - 3, angleOf(v));
      var p2 = polar(cx, cy, r - (major ? 16 : 9), angleOf(v));
      s += '<line x1="' + p1[0].toFixed(2) + '" y1="' + p1[1].toFixed(2) + '" x2="' + p2[0].toFixed(2) + '" y2="' + p2[1].toFixed(2) +
        '" stroke="' + (major ? (v >= limit ? '#cc3a2c' : '#7b838a') : '#333b42') + '" stroke-width="' + (major ? 1.6 : 1) + '"/>';
      if (major && v > 0) {
        var p3 = polar(cx, cy, r - 30, angleOf(v));
        s += '<text x="' + p3[0].toFixed(1) + '" y="' + (p3[1] + 4).toFixed(1) + '" fill="#8b9299" font-family="Mono" font-size="11" text-anchor="middle">' + (v / 1000) + '</text>';
      }
    }
    s += '<g id="needle"><line x1="' + cx + '" y1="' + (cy + 24) + '" x2="' + cx + '" y2="' + (cy - 98) + '" stroke="#e9a63e" stroke-width="2.4" stroke-linecap="round"/>' +
      '<line x1="' + cx + '" y1="' + (cy + 24) + '" x2="' + cx + '" y2="' + (cy - 30) + '" stroke="#cc3a2c" stroke-width="2.4" opacity="0.5"/></g>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="6.5" fill="#0e1114" stroke="#3a4249" stroke-width="1"/>';
    $('tachoSvg').innerHTML = s;
    needle = document.getElementById('needle');
    tachoFill = document.getElementById('tachoFill');
  }
  var tachoFill = null;

  // shift lights
  var SHIFT = 12;
  (function buildShift() {
    var box = $('shift');
    for (var i = 0; i < SHIFT; i++) box.appendChild(document.createElement('span'));
  })();
  function paintShift(frac) {
    var spans = $('shift').children;
    var on = Math.round(clamp((frac - 0.72) / 0.28, 0, 1) * SHIFT);
    for (var i = 0; i < SHIFT; i++) {
      var lit = i < on;
      var col = i > SHIFT - 4 ? '#e0412f' : (i > SHIFT - 7 ? '#e9a63e' : '#7bd66b');
      spans[i].style.background = lit ? col : '#1a1f24';
      spans[i].style.boxShadow = lit ? '0 0 9px 1px ' + col : 'none';
    }
    $('shift').classList.toggle('on', frac > 0.55);
  }

  // gráfico
  var chart = $('dyno'), cg = chart.getContext('2d');
  function chartSeries() {
    var serie = [];
    Object.keys(st.bins).map(Number).sort(function (a, b) { return a - b; }).forEach(function (rpm) {
      var b = st.bins[rpm];
      serie.push({ rpm: rpm, t: b.t / b.n, p: b.p / b.n });
    });
    if (serie.length > 4) {
      var sm = [];
      for (var q = 0; q < serie.length; q++) {
        var a0 = Math.max(0, q - 1), a1 = Math.min(serie.length - 1, q + 1);
        var st_ = 0, sp_ = 0, cnt = 0;
        for (var w = a0; w <= a1; w++) { st_ += serie[w].t; sp_ += serie[w].p; cnt++; }
        sm.push({ rpm: serie[q].rpm, t: st_ / cnt, p: sp_ / cnt });
      }
      serie = sm;
    }
    return serie;
  }

  function drawChart(target, W, H, compact) {
    var g = target;
    var padL = compact ? 8 : 44, padR = compact ? 8 : 44, padT = compact ? 26 : 18, padB = compact ? 16 : 26;
    g.clearRect(0, 0, W, H);
    var serie = chartSeries();
    if (serie.length) {
      var bt = serie[0], bp = serie[0];
      serie.forEach(function (q) { if (q.t > bt.t) bt = q; if (q.p > bp.p) bp = q; });
      st.peakT = { rpm: bt.rpm, t: bt.t };
      st.peakP = { rpm: bp.rpm, p: bp.p };
    }
    var maxRpm = Math.max(1000, st.redline);
    var xMaxT = 10, xMaxP = 10;
    serie.forEach(function (q) { if (q.t > xMaxT) xMaxT = q.t; if (q.p > xMaxP) xMaxP = q.p; });
    xMaxT = Math.max(xMaxT * 1.15, 20); xMaxP = Math.max(xMaxP * 1.15, 20);

    var X = function (rpm) { return padL + (rpm / maxRpm) * (W - padL - padR); };
    var Yt = function (t) { return H - padB - (t / xMaxT) * (H - padT - padB); };
    var Yp = function (p) { return H - padB - (p / xMaxP) * (H - padT - padB); };

    g.fillStyle = 'rgba(204,58,44,.10)';
    g.fillRect(X(st.redline), padT, Math.max(0, W - padR - X(st.redline)), H - padT - padB);

    if (!compact) {
      g.strokeStyle = '#191e22'; g.lineWidth = 1;
      var rpmStep = maxRpm > 12000 ? 3000 : maxRpm > 6000 ? 2000 : 1000;
      g.font = '11px Mono, monospace'; g.fillStyle = '#5c646b'; g.textAlign = 'center';
      for (var rp = 0; rp <= maxRpm; rp += rpmStep) {
        g.beginPath(); g.moveTo(X(rp), padT); g.lineTo(X(rp), H - padB); g.stroke();
        g.fillText(String(rp / 1000), X(rp), H - 8);
      }
      g.textAlign = 'left'; g.fillText('x1000 rpm', padL, padT - 6);
    }

    if (serie.length > 1) {
      g.beginPath();
      serie.forEach(function (q, i) { var x = X(q.rpm), y = Yt(q.t); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.strokeStyle = '#e9a63e'; g.lineWidth = compact ? 3 : 2.2; g.lineJoin = 'round'; g.stroke();

      g.beginPath();
      serie.forEach(function (q, i) { var x = X(q.rpm), y = Yp(q.p); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.strokeStyle = '#e9e5db'; g.lineWidth = compact ? 3 : 2.2; g.lineJoin = 'round'; g.stroke();

      if (st.peakT) { g.fillStyle = '#e9a63e'; g.beginPath(); g.arc(X(st.peakT.rpm), Yt(st.peakT.t), compact ? 5 : 3.5, 0, 7); g.fill(); }
      if (st.peakP) { g.fillStyle = '#e9e5db'; g.beginPath(); g.arc(X(st.peakP.rpm), Yp(st.peakP.p), compact ? 5 : 3.5, 0, 7); g.fill(); }
    } else if (!compact) {
      g.fillStyle = '#3a4249'; g.font = '12px Mono, monospace'; g.textAlign = 'center';
      g.fillText('faça uma puxada para levantar a curva', W / 2, H / 2);
    }
    if (!compact) {
      g.fillStyle = '#8b9299'; g.font = '11px Mono, monospace';
      g.textAlign = 'right'; g.fillText(xMaxT.toFixed(0) + ' kgfm', padL - 6, padT + 4); g.fillText('0', padL - 6, H - padB + 4);
      g.textAlign = 'left'; g.fillText(xMaxP.toFixed(0) + ' cv', W - padR + 6, padT + 4);
    }
  }

  function paintMonitor() {
    var W = monCanvas.width, H = monCanvas.height;
    monCtx.fillStyle = '#07090b'; monCtx.fillRect(0, 0, W, H);
    monCtx.fillStyle = '#0e1216'; monCtx.fillRect(0, 0, W, 46);
    monCtx.fillStyle = '#e9a63e'; monCtx.font = '700 22px "Cond", sans-serif';
    monCtx.fillText('DINAMÔMETRO', 20, 32);
    monCtx.fillStyle = '#5c646b'; monCtx.font = '13px Mono, monospace';
    monCtx.textAlign = 'right';
    monCtx.fillText((st.car ? st.car.nome : '') + '   ' + Math.round(st.rpm) + ' rpm', W - 20, 32);
    monCtx.textAlign = 'left';
    monCtx.save(); monCtx.translate(0, 46);
    drawChart(monCtx, W, H - 46, false);
    monCtx.restore();
    monTex.needsUpdate = true;
  }

  // ================================================================ JOGO DA TROCA
  // Trocar a marcha no timing certo. Fora da janela a marcha NAO ENTRA e o
  // cambio sofre; quebrado, tem que pagar para consertar. A dificuldade (tolerancia
  // da janela e exigencia de embreagem) vem dos botoes de FISICA do rodape.
  var GAME = {
    money: 6000, combo: 0, best: 0, points: 0, nitro: 0, upg: 0, dist: 402,
    lockLvl: 0, hasLock: false, xp: 0, level: 1, invested: 0, races: 0, owned: [],
    dmg: { cambio: 0, embreagem: 0, motor: 0 },
    level: 2,            // 0 leve ... 4 maximo (padrao)
    clutch: false,       // pe na embreagem (nivel maximo)
    gears: {},           // marchas quebradas
    boxBroken: false, motorBroken: false,
    msgT: 0, lastT: 0
  };
  // rpm ideal para SAIR de cada marcha (subir), e tolerancia por dificuldade
  // Drag Racer V3: a luz de troca fica colada no corte e a janela é curta. Aqui
  // a troca é um toque entre ~88% e o limite — passar disso mói a engrenagem.
  var SHIFT_AT = [7050, 7000, 6950, 6900, 6850, 0];
  var SHIFT_TOL = [900, 620, 420, 260, 140];
  var SHIFT_LEVEL_NAME = ['leve', 'médio', 'padrão', 'alto', 'máximo'];
  var REPAIR = { cambio: 2500, embreagem: 900, motor: 3200 };

  function gameTol() { return SHIFT_TOL[GAME.level] || 700; }

  function gameMsg(txt, kind, hold) {
    var el = document.getElementById('gFlash');
    if (!el) return;
    el.textContent = txt;
    el.style.color = kind === 'ok' ? '#8ef08a' : (kind === 'warn' ? '#e9a63e' : '#ff5f4a');
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%,-50%) scale(1)';
    GAME.msgT = performance.now() + (hold || 1100);
    GAME.lastKind = kind;
  }

  function gameDamage(which, amount, why) {
    if (GAME[which === 'cambio' ? 'boxBroken' : (which === 'motor' ? 'motorBroken' : 'x')]) return;
    GAME.dmg[which] = Math.min(100, GAME.dmg[which] + amount);
    if (GAME.dmg[which] >= 100) {
      if (which === 'cambio') { GAME.boxBroken = true; gameMsg('CÂMBIO QUEBRADO', 'bad', 2600); }
      else if (which === 'motor') { GAME.motorBroken = true; gameMsg('MOTOR FOI PRO ESPAÇO', 'bad', 2600); }
      else { gameMsg('EMBREAGEM NO FERRO', 'bad', 2200); }
    } else if (why) gameMsg(why + ' · ' + which.toUpperCase() + ' ' + Math.round(GAME.dmg[which]) + '%', 'warn', 900);
  }

  // devolve true se a marcha entra
  function gameTryShift(dir) {
    // EMBREAGEM PISADA E OBRIGATORIA: com o pedal solto a marcha raspa.
    if (CLT.lvl < 0.85) {
      gameMsg('PISE A EMBREAGEM (SHIFT) PARA TROCAR', 'bad', 1500);
      GAME.dmg.cambio = Math.min(100, GAME.dmg.cambio + 3);
      paintGame();
      return false;
    }
    // marca o instante do engate: e o que mede a sincronia com o Shift
    SYNC.engatouEm = performance.now();
    if (GAME.boxBroken) { gameMsg('CÂMBIO QUEBRADO — REPARE', 'bad', 1200); return false; }
    if (GAME.motorBroken && dir > 0) { gameMsg('MOTOR FALHANDO — REPARE', 'bad', 1200); return false; }
    var target = st.gear + dir;
    if (target < 0 || target > 6) return false;
    // sair do neutro para a 1a (ou voltar pro neutro): sempre entra
    if (st.gear === 0 && dir > 0) { GAME.combo = 0; return true; }
    if (target === 0) return true;

    var tol = gameTol();
    var mustClutch = GAME.level >= 4;

    if (mustClutch && !GAME.clutch) {
      gameDamage('embreagem', 14, 'PÉ FORA DA EMBREAGEM');
      return false;
    }

    if (dir > 0) {
      var ideal = SHIFT_AT[st.gear - 1] || 6600;
      var err = st.rpm - ideal;
      if (Math.abs(err) <= tol) {
        GAME.combo++; GAME.best = Math.max(GAME.best, GAME.combo);
        GAME.points += 100 + GAME.combo * 20;
        if (mustClutch) GAME.dmg.embreagem = Math.min(100, GAME.dmg.embreagem + 1);
        gameMsg('ENCAIXOU' + (GAME.combo > 1 ? '  +' + GAME.combo : ''), 'ok', 750);
        return true;
      }
      if (Math.abs(err) <= tol * 1.45) {
        GAME.combo = 0;
        gameDamage('cambio', 11, err > 0 ? 'RASPOU (tarde)' : 'RASPOU (cedo)');
        return true;                       // entra, mas moe a engrenagem
      }
      GAME.combo = 0;
      gameDamage('cambio', 24, err > 0 ? 'NÃO ENTROU (tarde)' : 'NÃO ENTROU (cedo)');
      return false;
    }

    // reducao: o giro depois de engatar e o do rolete x relacao da marcha nova
    var relNew = GEARS[target - 1] * FINAL;
    var rpmAfter = st.wRpm * relNew;
    var lim = Math.min(st.redline, (st.faults.rev || st.redline));
    if (rpmAfter > lim * 1.02) {
      GAME.combo = 0;
      gameDamage('motor', 30, 'GIRO ALTO DEMAIS — MOTOR');
      gameDamage('cambio', 10);
      return false;
    }
    if (rpmAfter < 1100) {
      GAME.combo = 0;
      gameDamage('cambio', 8, 'REDUÇÃO SEM GIRO');
      return false;
    }
    GAME.combo++; GAME.best = Math.max(GAME.best, GAME.combo);
    GAME.points += 80 + GAME.combo * 15;
    gameMsg('REDUZIU LIMPO' + (GAME.combo > 1 ? '  +' + GAME.combo : ''), 'ok', 700);
    return true;
  }

  function gameRepair() {
    var total = 0, any = false;
    ['cambio', 'embreagem', 'motor'].forEach(function (k) {
      if (GAME[k === 'cambio' ? 'boxBroken' : (k === 'motor' ? 'motorBroken' : 'zz')] || GAME.dmg[k] > 0) {
        total += Math.round(REPAIR[k] * Math.max(0.15, GAME.dmg[k] / 100) * (GAME.dmg[k] >= 100 ? 1 : 1));
        any = true;
      }
    });
    if (!any) { gameMsg('NADA PARA CONSERTAR', 'ok', 900); return; }
    if (GAME.money < total) { gameMsg('SEM DINHEIRO — R$ ' + total, 'bad', 1500); return; }
    GAME.money -= total;
    GAME.dmg = { cambio: 0, embreagem: 0, motor: 0 };
    GAME.boxBroken = false; GAME.motorBroken = false;
    gameMsg('CONSERTADO · -R$ ' + total, 'ok', 1600);
    paintGame();
  }

  function paintGame() {
    var xp = GAME.xp || 0, lv = xpLevel(xp);
    var gx = $('gXp'), gn = $('gNv'), gb = $('gXpBar');
    if (gx) gx.textContent = xp + ' xp';
    if (gn) gn.textContent = 'N' + lv;
    if (gb) {
      var piso = 120 * Math.pow(lv - 1, 2), topo = 120 * lv * lv;
      gb.style.width = Math.max(0, Math.min(100, (xp - piso) / Math.max(1, topo - piso) * 100)).toFixed(0) + '%';
    }
    var nb = $('nitroVal'), nbox = $('nitroBox');
    if (nb) nb.textContent = String(GAME.nitro || 0);
    if (nbox) nbox.classList.toggle('has', (GAME.nitro || 0) > 0);
    var m = document.getElementById('gMoney');
    if (!m) return;
    m.textContent = 'R$ ' + GAME.money.toLocaleString('pt-BR');
    [['gCambio', 'cambio'], ['gEmb', 'embreagem'], ['gMotor', 'motor']].forEach(function (p) {
      var bar = document.getElementById(p[0]);
      if (!bar) return;
      var v = Math.round(GAME.dmg[p[1]]);
      bar.style.width = v + '%';
      bar.style.background = v > 80 ? '#ff5f4a' : (v > 45 ? '#e9a63e' : '#7fd88a');
      var lbl = document.getElementById(p[0] + 'T');
      if (lbl) lbl.textContent = p[1] === 'cambio' ? 'CÂMBIO' : (p[1] === 'embreagem' ? 'EMBREAGEM' : 'MOTOR');
    });
    var c = document.getElementById('gCombo');
    if (c) c.textContent = GAME.combo > 0 ? ('x' + GAME.combo + ' · ' + GAME.points + ' pts') : (GAME.points + ' pts');
    var lv = document.getElementById('gLevel');
    if (lv) lv.textContent = SHIFT_LEVEL_NAME[GAME.level].toUpperCase();
    var cl = document.getElementById('gClutch');
    if (cl) cl.style.opacity = GAME.level >= 4 ? (GAME.clutch ? '1' : '0.35') : '0.15';
  }

  // janela de troca desenhada em cima do conta-giros
  function updateGate() {
    var bar = document.getElementById('gGate');
    if (!bar || !st.redline) return;
    var tol = gameTol(), lim = Math.min(st.redline, (st.faults.rev || st.redline));
    var ideal = st.gear > 0 ? (SHIFT_AT[st.gear - 1] || lim * 0.9) : lim * 0.9;
    var x = clamp(st.rpm / lim, 0, 1);
    var lo = clamp((ideal - tol) / lim, 0, 1), hi = clamp((ideal + tol) / lim, 0, 1);
    var w = bar.querySelector('.gWin');
    if (w) { w.style.left = (lo * 100) + '%'; w.style.width = Math.max(2, (hi - lo) * 100) + '%'; }
    var n = bar.querySelector('.gNeedle');
    if (n) {
      n.style.left = (x * 100) + '%';
      var inside = Math.abs(st.rpm - ideal) <= tol;
      n.style.background = inside ? '#8ef08a' : '#ff5f4a';
    }
    var t = document.getElementById('gIdeal');
    if (t) t.textContent = st.gear > 0 ? ('troca em ' + Math.round(ideal) + ' ±' + tol) : 'engate a 1ª';
  }

  function uiGameVisible(on) {
    // CAIXA (carteira e desgaste) fica sempre visivel na bancada.
    var e = document.getElementById('gHud');
    if (e) e.style.display = on ? 'block' : 'none';
    if (!on) uiTreeVisible(false);
  }

  // Arvore de largada, janela de troca e aviso: SO existem durante o racha.
  // Antes ficavam na tela o tempo todo e cobriam o botao REPARAR.
  function uiTreeVisible(on) {
    ['dTree', 'gGate', 'gIdeal'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e) e.style.display = on ? 'block' : 'none';
    });
    var s = document.getElementById('dSlip');
    if (s && !on) s.style.display = 'none';
    var g = document.getElementById('gGate');
    if (g) g.style.display = on ? 'block' : 'none';
  }

  function gameHud() {
    if (document.getElementById('gMoney')) return;
    var box = document.createElement('div');
    box.id = 'gHud';
    box.style.cssText = 'position:fixed;left:14px;top:84px;z-index:40;width:206px;padding:10px 11px;' +
      'background:rgba(8,10,13,.86);border:1px solid rgba(233,166,62,.28);border-radius:3px;' +
      'font-family:"JetBrains Mono",monospace;font-size:10px;letter-spacing:.06em;color:#cfd6dd;' +
      'backdrop-filter:blur(6px);pointer-events:auto';
    box.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px">' +
        '<span style="color:#e9a63e;font-size:11px;letter-spacing:.16em">CAIXA</span>' +
        '<b id="gMoney" style="color:#f3f6f9;font-size:12px">R$ 6.000</b></div>' +
      '<div id="gXpLine" style="display:flex;justify-content:space-between;color:#8b939c;margin-bottom:4px">' +
        '<span id="gXp">0 xp</span><span id="gNv">N1</span></div>' +
      '<div style="height:4px;background:rgba(255,255,255,.08);border-radius:2px;overflow:hidden;margin-bottom:7px">' +
        '<div id="gXpBar" style="height:100%;width:0%;background:#e9a63e;transition:width .3s"></div></div>' +
      '<div style="display:flex;justify-content:space-between;color:#7c858f"><span id="gCombo">0 pts</span>' +
        '<span id="gLevel">PADRÃO</span></div>' +
      [['gCambio'], ['gEmb'], ['gMotor']].map(function (p) {
        return '<div style="margin-top:7px"><div id="' + p[0] + 'T" style="color:#8b939c;margin-bottom:3px">—</div>' +
          '<div style="height:5px;background:rgba(255,255,255,.08);border-radius:3px;overflow:hidden">' +
          '<div id="' + p[0] + '" style="height:100%;width:0%;background:#7fd88a;transition:width .18s"></div></div></div>';
      }).join('') +
      '<div id="gClutch" style="margin-top:9px;color:#e9a63e">EMBREAGEM [C]</div>' +
      '<button id="gRepair" style="margin-top:10px;width:100%;padding:7px;background:#e9a63e;color:#08090b;' +
        'border:0;border-radius:2px;font:inherit;font-weight:700;letter-spacing:.1em;cursor:pointer">REPARAR</button>';
    document.body.appendChild(box);

    // janela no conta-giros
    var gate = document.createElement('div');
    gate.id = 'gGate';
    // a janela de troca fica COLADA no conta-giros, nao solta no meio da tela
    gate.style.cssText = 'position:fixed;left:22px;bottom:284px;z-index:39;' +
      'width:190px;height:10px;background:rgba(8,10,13,.82);border:1px solid rgba(233,166,62,.22);' +
      'border-radius:2px';
    gate.innerHTML = '<div class="gWin" style="position:absolute;top:0;bottom:0;background:rgba(126,216,138,.34);' +
      'border-left:1px solid #8ef08a;border-right:1px solid #8ef08a"></div>' +
      '<div class="gNeedle" style="position:absolute;top:-4px;width:3px;height:20px;background:#ff5f4a;' +
      'box-shadow:0 0 8px rgba(255,95,74,.8)"></div>';
    document.body.appendChild(gate);

    var lbl = document.createElement('div');
    lbl.id = 'gIdeal';
    lbl.style.cssText = 'position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:39;' +
      'font-family:"JetBrains Mono",monospace;font-size:9.5px;letter-spacing:.14em;color:#8b939c';
    document.body.appendChild(lbl);

    var flash = document.createElement('div');
    flash.id = 'gFlash';
    flash.style.cssText = 'position:fixed;left:50%;top:44%;transform:translate(-50%,-50%);z-index:41;' +
      'font-family:"Barlow Condensed",sans-serif;font-size:44px;font-weight:700;letter-spacing:.1em;' +
      'text-transform:uppercase;opacity:0;transition:opacity .18s;text-shadow:0 4px 30px rgba(0,0,0,.9);' +
      'pointer-events:none;white-space:nowrap';
    document.body.appendChild(flash);

    document.getElementById('gRepair').addEventListener('click', gameRepair);
    paintGame();
  }

  // dificuldade vem dos botoes de FISICA do rodape (leve ... maximo)
  function bindDifficulty() {
    var names = ['leve', 'médio', 'padrão', 'alto', 'máximo'];
    Array.prototype.forEach.call(document.querySelectorAll('button'), function (b) {
      var t = (b.textContent || '').trim().toLowerCase();
      var i = names.indexOf(t);
      if (i < 0) return;
      if (b.dataset.gameBound) return;
      b.dataset.gameBound = '1';
      b.addEventListener('click', function () {
        GAME.level = i;
        GAME.clutch = false;
        gameMsg('JANELA ' + SHIFT_LEVEL_NAME[i].toUpperCase() +
          ' · ±' + SHIFT_TOL[i] + (i >= 4 ? ' · COM EMBREAGEM' : ''), 'ok', 1500);
        paintGame();
      });
    });
  }

  function gameTick(dt) {
    if (GAME.msgT && performance.now() > GAME.msgT) {
      GAME.msgT = 0;
      var el = document.getElementById('gFlash');
      if (el) { el.style.opacity = '0'; el.style.transform = 'translate(-50%,-50%) scale(1.06)'; }
    }
    updateGate();
    // sobrevivencia: o caixa quebrado impede a troca (tratado em gameTryShift)
    if (!GAME.__painted || performance.now() - GAME.__painted > 400) {
      GAME.__painted = performance.now();
      paintGame();
    }
  }

  // ================================================================ ARRANCADA
  // Moldura de Drag Racer: arvore de largada, shift light, passada de 1/4 milha
  // com time slip (reacao, 0-100, 402 m, velocidade final). A fisica e a mesma
  // da bancada: rolete e marcha. Aqui so mede e cronometra.
  var DRAG = {
    phase: 'idle',      // idle | staging | ambers | green | run | done
    t: 0, seq: 0, seqT: 0, greenT: 0, react: null,
    dist: 0, t100: null, top: 0, et: null, red: false, prize: 0,
    best: null, runs: 0, lights: [0, 0, 0, 0, 0, 0, 0]
  };
  // 1/8 milha (201 m), 1/4 (402), 1/2 (804), milha cheia (1609)
  var DRAG_M = 402.0;
  var DISTS = [201, 402, 804, 1609];
  function distLabel(m) {
    return m === 201 ? '1/8 milha' : m === 402 ? '1/4 milha' : m === 804 ? '1/2 milha' : 'milha';
  }
  function setDist(m) {
    DRAG_M = DISTS.indexOf(Number(m)) >= 0 ? Number(m) : 402;
    GAME.dist = DRAG_M;
    try { localStorage.setItem('dist', DRAG_M); } catch (e) {}
    paintOnl();
    gameMsg('ARRANCADA: ' + distLabel(DRAG_M), 'ok', 1200);
  }

  function dragSpeed() {      // m/s a partir do rolete (roda)
    var w = (st.wRpm || 0) * 2 * Math.PI / 60;
    return Math.abs(w) * TIRE_R;
  }

  function dragLights(a, b, c, d, e, f, g) {
    DRAG.lights = [a, b, c, d, e, f, g];
    paintDragTree();
  }

  function paintDragTree() {
    var box = document.getElementById('dTree');
    if (!box) return;
    var bulbs = box.querySelectorAll('.dBulb');
    var cols = ['#3a1010', '#3a2a10', '#3a2a10', '#3a2a10', '#103a14', '#2a2010', '#2a2010'];
    var on = ['#ff4433', '#ffb020', '#ffb020', '#ffb020', '#37e05a', '#ffd27a', '#ffd27a'];
    for (var i = 0; i < bulbs.length; i++) {
      var lit = DRAG.lights[i];
      bulbs[i].style.background = lit ? on[i] : cols[i];
      bulbs[i].style.boxShadow = lit ? ('0 0 14px ' + on[i] + ', 0 0 26px ' + on[i]) : 'none';
    }
  }

  function dragArm() {
    if (DRAG.phase === 'staging' || DRAG.phase === 'ambers' || DRAG.phase === 'run') return;
    uiTreeVisible(true);
    DRAG.phase = 'staging'; DRAG.t = 0; DRAG.seqT = 0; DRAG.red = false;
    DRAG.dist = 0; DRAG.t100 = null; DRAG.top = 0; DRAG.et = null; DRAG.react = null;
    DRAG.finished = false;
    DRAG.prize = 0;
    // pista limpa: volta para o neutro para o piloto largar de 1a
    st.gear = 0; paintGear();
    dragLights(0, 0, 0, 0, 0, 1, 0);
    gameMsg('PRÉ-LARGADA', 'warn', 700);
    setTimeout(function () { if (DRAG.phase === 'staging') { dragLights(0, 0, 0, 0, 0, 1, 1); gameMsg('PRONTO', 'ok', 500); } }, 700);
    var espera = 900 + Math.random() * 1300;
    setTimeout(function () {
      if (DRAG.phase !== 'staging') return;
      DRAG.phase = 'ambers'; DRAG.seqT = 0;
      dragLights(0, 1, 0, 0, 0, 1, 1);
    }, 700 + espera);
  }

  function dragGreen() {
    DRAG.phase = 'run'; DRAG.greenT = performance.now(); DRAG.dist = 0;
    dragLights(0, 0, 0, 0, 1, 1, 1);
    gameMsg('VAI!', 'ok', 500);
  }

  function dragTick(dt) {
    if (DRAG.phase === 'idle' || DRAG.phase === 'done') { paintSlip(); return; }

    if (DRAG.phase === 'ambers') {
      DRAG.seqT += dt;
      // tres ambar, 400 ms cada (padrao de arvore de arrancada)
      if (DRAG.seqT > 0.40 && DRAG.lights[2] === 0) dragLights(0, 0, 1, 0, 0, 1, 1);
      if (DRAG.seqT > 0.80 && DRAG.lights[3] === 0) dragLights(0, 0, 0, 1, 0, 1, 1);
      if (DRAG.seqT > 1.20) dragGreen();
      return;
    }

    if (DRAG.phase === 'staging' || DRAG.phase === 'run') {
      var spd = dragSpeed();
      // queimou a largada: acelerou antes do verde
      if (DRAG.phase === 'staging' && st.throttle > 0.3 && !DRAG.red) {
        DRAG.red = true;
        dragLights(1, 1, 1, 1, 0, 1, 1);
        gameMsg('QUEIMOU A LARGADA', 'bad', 1800);
        GAME.money = Math.max(0, GAME.money - 250);
        paintGame();
      }
      if (DRAG.phase !== 'run') return;

      // reacao: do verde ao primeiro toque no pedal
      if (DRAG.react === null && st.throttle > 0.25) {
        DRAG.react = (performance.now() - DRAG.greenT) / 1000;
      }
      DRAG.dist += spd * dt;
      var kmh = spd * 3.6;
      if (kmh > DRAG.top) DRAG.top = kmh;
      if (DRAG.t100 === null && kmh >= 100) DRAG.t100 = DRAG.et || (performance.now() - DRAG.greenT) / 1000;
      DRAG.et = (performance.now() - DRAG.greenT) / 1000;
      if (ONL.room && (!DRAG.__tickAt || performance.now() - DRAG.__tickAt > 250)) {
        DRAG.__tickAt = performance.now();
        onlSend({ type: 'tick', room: ONL.room, dist: DRAG.dist,
          kmh: spd * 3.6, broken: !!(GAME.boxBroken || GAME.motorBroken) });
        paintRace();
      }
      // patinacao no rolete: pedal cheio e giro alto com pouca velocidade
      if (st.throttle > 0.8 && st.rpm > 5200 && kmh < 45) {
        var pf = document.getElementById('dSpin');
        if (pf) pf.style.opacity = '1';
      } else {
        var pf2 = document.getElementById('dSpin');
        if (pf2) pf2.style.opacity = '0';
      }
      if (DRAG.dist >= DRAG_M && !DRAG.finished) {
        DRAG.finished = true;
        DRAG.phase = 'done';
        // premio: base + bonus por tempo (1/4 milha de rua ~13 s)
        DRAG.prize = Math.max(200, Math.round(2400 - (DRAG.et - 11.5) * 260));
        GAME.money += DRAG.prize; paintGame();
        DRAG.runs++;
        if (!DRAG.best || DRAG.et < DRAG.best.et) DRAG.best = { et: DRAG.et, top: DRAG.top, react: DRAG.react, prize: DRAG.prize };
        gameMsg('PASSADA ' + DRAG.et.toFixed(2) + ' s', 'ok', 2600);
        var sp = document.getElementById('dSlip');
        if (sp) sp.style.display = 'block';
        // RACHA ONLINE: envia o resultado pro servidor decidir e pagar a aposta
        if (ONL.room) {
          onlSend({ type: 'result', room: ONL.room, et: DRAG.et,
            react: DRAG.react === null ? 2.5 : DRAG.react, top: DRAG.top,
            broken: !!(GAME.boxBroken || GAME.motorBroken) });
        }
      }
      paintSlip();
    }
  }

  function paintSlip() {
    var g = function (id) { return document.getElementById(id); };
    if (g('dDist')) g('dDist').textContent = Math.round(Math.min(DRAG.dist, DRAG_M)) + ' m';
    if (g('dEt')) g('dEt').textContent = DRAG.et ? DRAG.et.toFixed(2) : '—';
    if (g('dSpeed')) g('dSpeed').textContent = Math.round(dragSpeed() * 3.6) + ' km/h';
    if (g('dReact')) g('dReact').textContent = DRAG.react !== null ? DRAG.react.toFixed(3) : '—';
    if (g('dTop')) g('dTop').textContent = Math.round(DRAG.top) + ' km/h';
    if (g('d100')) g('d100').textContent = DRAG.t100 ? DRAG.t100.toFixed(2) : '—';
    if (g('dPrize')) g('dPrize').textContent = 'R$ ' + DRAG.prize;
    if (g('dBest')) g('dBest').textContent = DRAG.best ? (DRAG.best.et.toFixed(2) + ' s') : '—';
    var bar = g('dProg');
    if (bar) bar.style.width = Math.min(100, (DRAG.dist / DRAG_M) * 100) + '%';
  }

  function dragHud() {
    if (document.getElementById('dTree')) return;
    var tree = document.createElement('div');
    tree.id = 'dTree';
    // a arvore de largada so existe durante o racha, e entra DEBAIXO da caixa
    tree.style.cssText = 'position:fixed;left:14px;top:auto;bottom:calc(298px + env(safe-area-inset-bottom));z-index:40;width:206px;padding:10px 11px;' +
      'background:rgba(8,10,13,.86);border:1px solid rgba(233,166,62,.28);border-radius:3px;' +
      'font-family:"JetBrains Mono",monospace;font-size:9.5px;letter-spacing:.12em;color:#8b939c';
    tree.innerHTML = '<div style="display:flex;justify-content:space-between;margin-bottom:8px">' +
        '<span style="color:#e9a63e;letter-spacing:.16em">ÁRVORE</span><span id="dBest">—</span></div>' +
      '<div style="display:flex;flex-direction:column;align-items:center;gap:5px">' +
        [0, 1, 2, 3, 4].map(function (i) {
          return '<div class="dBulb" style="width:26px;height:26px;border-radius:50%;background:#3a1010;' +
            'transition:background .08s,box-shadow .08s"></div>';
        }).join('') +
      '</div>' +
      '<div style="display:flex;gap:4px;margin-top:7px;justify-content:center">' +
        '<div class="dBulb" style="width:14px;height:14px;border-radius:50%;background:#2a2010"></div>' +
        '<div class="dBulb" style="width:14px;height:14px;border-radius:50%;background:#2a2010"></div>' +
      '</div>' +
      '<button id="dArm" style="margin-top:9px;width:100%;padding:7px;background:#e9a63e;color:#08090b;' +
        'border:0;border-radius:2px;font:inherit;font-weight:700;letter-spacing:.12em;cursor:pointer">LARGADA</button>' +
      '<div id="dSpin" style="margin-top:6px;color:#ff5f4a;opacity:0;transition:opacity .1s">PATINANDO</div>' +
      '<div style="margin-top:7px;height:4px;background:rgba(255,255,255,.08);border-radius:3px;overflow:hidden">' +
        '<div id="dProg" style="height:100%;width:0%;background:#e9a63e"></div></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:5px">' +
        '<span id="dDist">0 m</span><span id="dEt">—</span><span id="dSpeed">0 km/h</span></div>';
    document.body.appendChild(tree);
    document.getElementById('dArm').addEventListener('click', dragArm);

    // o time slip some junto com a arvore
    var slipHide = function () { uiTreeVisible(false); };
    window.addEventListener('keydown', function (e2) {
      if (e2.code === 'Escape' && DRAG.phase === 'idle') slipHide();
    });

    var slip = document.createElement('div');
    slip.id = 'dSlip';
    slip.style.cssText = 'display:none;position:fixed;right:18px;bottom:196px;z-index:40;width:206px;' +
      'padding:11px 12px;background:rgba(8,10,13,.92);border:1px solid rgba(233,166,62,.35);' +
      'border-radius:3px;font-family:"JetBrains Mono",monospace;font-size:10px;color:#cfd6dd;' +
      'letter-spacing:.06em';
    slip.innerHTML = '<div style="color:#e9a63e;letter-spacing:.16em;margin-bottom:7px">TIME SLIP</div>' +
      [['REAÇÃO', 'dReact'], ['0-100', 'd100'], ['402 m', 'dEt'], ['FINAL', 'dTop'], ['PRÊMIO', 'dPrize']]
        .map(function (r) {
          return '<div style="display:flex;justify-content:space-between;margin:3px 0">' +
            '<span style="color:#8b939c">' + r[0] + '</span><b id="' + r[1] + '">—</b></div>';
        }).join('');
    document.body.appendChild(slip);
    paintDragTree(); paintSlip();
  }

  // ================================================================ MUNDO DA RUA
  // Modo rua = carro fixo no centro e a PAISAGEM passando: pista rolando, postes
  // e predios reciclando na frente. A vibracao da camera entra por cima — sem
  // pista passando, shake e so tremor de foto tremida.
  var RUAW = { on: false, grp: null, road: null, tex: null, props: [], far: [], dist: 0, lamps: [] };

  function roadTexture() {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var g = c.getContext('2d');
    // asfalto
    g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, 512, 256);
    for (var i = 0; i < 2600; i++) {
      var v = 12 + Math.random() * 26;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 2) + ',0.5)';
      g.fillRect(Math.random() * 512, Math.random() * 256, 2, 1);
    }
    // asfalto puro: as faixas sao meshes proprios (alinham certo e dao velocidade)
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }

  function buildRuaWorld() {
    if (RUAW.grp) return;
    var G = new THREE.Group();
    G.visible = false;
    scene.add(G);
    RUAW.grp = G;

    // pista: 700 m ao longo de X, 26 m de largura
    var tex = roadTexture();
    tex.repeat.set(700 / 16, 1);
    var road = new THREE.Mesh(new THREE.PlaneGeometry(700, 26),
      new THREE.MeshStandardMaterial({ map: tex, color: 0x1a1d21, roughness: 0.86,
        metalness: 0.08, envMapIntensity: 0.25 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(230, 0, 0);
    road.receiveShadow = !isMobile;
    G.add(road);
    RUAW.road = road; RUAW.tex = tex;
    buildSky(G);

    // FAIXAS: um mesh por linha, rolando junto com a pista
    var dashC = document.createElement('canvas'); dashC.width = 64; dashC.height = 64;
    var dg = dashC.getContext('2d');
    dg.fillStyle = '#e8e4d8'; dg.fillRect(0, 0, 64, 34);
    var dashTex = new THREE.CanvasTexture(dashC);
    dashTex.wrapS = dashTex.wrapT = THREE.RepeatWrapping;
    dashTex.repeat.set(700 / 9, 1);
    dashTex.anisotropy = 4;
    RUAW.lanes = [];
    [[-1.85, 0.26, 0xd9d5c8], [1.85, 0.26, 0xd9d5c8], [-5.6, 0.20, 0xe9a63e], [5.6, 0.20, 0xe9a63e]].forEach(function (L) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(700, L[1]),
        new THREE.MeshBasicMaterial({ map: dashTex.clone(), color: L[2], transparent: true,
          opacity: 0.85, depthWrite: false }));
      m.material.map.needsUpdate = true;
      m.rotation.x = -Math.PI / 2;
      m.position.set(230, 0.012, L[0]);
      G.add(m);
      RUAW.lanes.push(m);
    });

    // marcadores refletivos nas bordas (o que mais vende velocidade)
    var refMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    RUAW.refs = [];
    for (var r2 = 0; r2 < 40; r2++) {
      var rr = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.22), refMat);
      rr.position.set(-60 + r2 * 9, 0.15, (r2 % 2 ? 1 : -1) * 7.2);
      rr.userData.x0 = rr.position.x;
      G.add(rr); RUAW.refs.push(rr);
    }

    // luz da rua embaixo do carro (sem isso ele some no asfalto)
    var poolR = new THREE.Mesh(new THREE.PlaneGeometry(13, 13),
      new THREE.MeshBasicMaterial({ map: radialTex([[0, 'rgba(255,214,150,0.16)'],
        [0.5, 'rgba(255,170,90,0.05)'], [1, 'rgba(0,0,0,0)']]),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    poolR.rotation.x = -Math.PI / 2;
    poolR.position.set(0.6, 0.02, 0);
    G.add(poolR);

    // acostamento / barro dos dois lados
    var side = new THREE.MeshStandardMaterial({ color: 0x0b0d0f, roughness: 0.96 });
    [1, -1].forEach(function (s) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(700, 60), side);
      m.rotation.x = -Math.PI / 2;
      m.position.set(230, -0.02, s * 43);
      G.add(m);
    });

    // postes de luz, reciclando na frente do carro
    var postMat = new THREE.MeshStandardMaterial({ color: 0x24282c, metalness: 0.7, roughness: 0.55 });
    var bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    for (var i = 0; i < 32; i++) {
      var s2 = (i % 2) ? 1 : -1;
      var g2 = new THREE.Group();
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 7.2, 8), postMat);
      pole.position.y = 3.6; g2.add(pole);
      var arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.10, 0.10), postMat);
      arm.position.set(-0.8 * s2, 7.05, 0); g2.add(arm);
      var bulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.24), bulbMat);
      bulb.position.set(-1.55 * s2, 6.98, 0); g2.add(bulb);
      var haloTex = radialTex([[0, 'rgba(255,236,200,0.95)'], [0.3, 'rgba(255,206,140,0.35)'],
        [0.7, 'rgba(255,170,90,0.08)'], [1, 'rgba(0,0,0,0)']]);
      var halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
      halo.position.set(-1.55 * s2, 6.98, 0);
      halo.scale.setScalar(3.4);
      g2.add(halo);
      g2.position.set(-95 + i * 10.5, 0, s2 * 8.4);
      G.add(g2);
      RUAW.props.push(g2);
    }

    // silhuetas de predios ao fundo
    var bMat = new THREE.MeshStandardMaterial({ color: 0x0e1114, roughness: 0.9 });
    for (var b = 0; b < 26; b++) {
      var w = 8 + Math.random() * 16, h = 8 + Math.random() * 26, d = 8 + Math.random() * 14;
      var bx = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat);
      bx.position.set(-120 + Math.random() * 620, h / 2 - 1, (Math.random() < 0.5 ? -1 : 1) * (58 + Math.random() * 55));
      G.add(bx);
      RUAW.far.push(bx);
    }

    // faiscas de velocidade (linhas aditivas que passam rapido)
    var spMat = new THREE.MeshBasicMaterial({ color: 0xe9a63e, transparent: true,
      opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    for (var k = 0; k < 26; k++) {
      var ln = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + Math.random() * 2.4, 0.035), spMat.clone());
      ln.position.set(-40 + Math.random() * 260, 0.4 + Math.random() * 2.4,
        (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 7));
      G.add(ln);
      RUAW.lamps.push(ln);
    }
  }

  // ================================================================ AMBIENTE
  // Dois lugares: a bancada (dinamometro) e a rua. A camera e escolha separada,
  // entao da para andar na rua e trocar de angulo sem sair da rua.
  function setEnv(env) {
    // 'painel' nao e um lugar: e a tela do dinamometro por cima do lugar atual.
    if (env === 'painel') {
      var liga = !(window.ESDASH && window.ESDASH.isOn());
      if (window.ESDASH) { if (liga) window.ESDASH.show(); else window.ESDASH.hide(); }
      paintEnvSwitch();
      gameMsg(liga ? 'PAINEL ES — brinque com o dinamômetro' : 'PAINEL ES fechado', 'ok', 1200);
      if (typeof logEvento === 'function') logEvento('painel', liga ? 'on' : 'off');
      return;
    }
    if (window.ESDASH) window.ESDASH.hide();
    st.env = (env === 'rua' || env === 'noite') ? env : 'dyno';
    try { localStorage.setItem('env', st.env); } catch (e) {}
    // angulos que so existem na bancada caem para 'auto' quando vai pra rua
    var varonlyBench = ['célula', 'roletes', 'motor', 'escape', 'frente'];
    if (st.env !== 'dyno' && varonlyBench.indexOf(st.cam) >= 0) st.cam = 'auto';
    setRuaMode(st.env !== 'dyno');
    aplicaNoite(st.env === 'noite');
    try { aplicaNevoa(); } catch (e) {}
    if (st.env === 'rua' && st.gear === 0 && !st.auto) { /* rua livre: pode andar em N parado */ }
    paintEnvSwitch();
    paintCamChips();
    gameMsg(st.env === 'rua' ? 'RUA — troque o angulo quando quiser' : 'BANCADA', 'ok', 1000);
    if (typeof logEvento === 'function') logEvento('ambiente', st.env);
  }
  function paintEnvSwitch() {
    var box = $('envSw');
    if (!box) return;
    [].forEach.call(box.children, function (b) {
      if (b.dataset.env === 'painel') {
        b.classList.toggle('on', !!(window.ESDASH && window.ESDASH.isOn()));
        return;
      }
      b.classList.toggle('on', b.dataset.env === st.env);
    });
  }

  function setRuaMode(on) {
    if (RUAW.on === on) return;
    RUAW.on = on;
    buildRuaWorld();
    RUAW.grp.visible = on;
    cell.visible = !on;                    // some a bancada, fica a rua
    if (GLB.contact) { GLB.contact.visible = true; GLB.contact.material.opacity = on ? 0.55 : 1.0; }
    if (GLB.wheelGroup) GLB.wheelGroup.visible = true;
    scene.fog.density = on ? 0.0016 : 0.115;
    if (on) scene.fog.color.setHex(0x3a2230); else scene.fog.color.setHex(0x06070a);
    scene.background = new THREE.Color(on ? 0x2a1622 : 0x06070a);
    scene.environment = on ? buildRuaEnv() : ENV_BENCH;
    RUAW.carEnv = on;
    if (on) { st.wRad = st.wRad || 0; RUAW.dist = 0; }
    else { cell.visible = true; if (GLB.contact) GLB.contact.visible = true; }
  }

  function updateRuaWorld(dt, kmh) {
    if (!RUAW.on || !RUAW.grp) return;
    var v = Math.max(0, kmh) / 3.6;              // m/s
    RUAW.dist += v * dt;
    // pista rolando: 1 tile = 16 m
    RUAW.tex.offset.x = -(RUAW.dist / 16) % 1;
    updateSky(dt);
    // faixas rolando
    if (RUAW.lanes) RUAW.lanes.forEach(function (L) { L.material.map.offset.x = -(RUAW.dist / 9) % 1; });
    // marcadores refletivos: reciclam mais rapido que os postes (leem perto)
    if (RUAW.refs) for (var q = 0; q < RUAW.refs.length; q++) {
      var rf = RUAW.refs[q];
      var rx = rf.userData.x0 - (RUAW.dist % 360);
      if (rx < -70) rx += 360;
      rf.position.x = rx;
    }
    // postes: recicla a cada 330 m
    for (var i = 0; i < RUAW.props.length; i++) {
      var p = RUAW.props[i];
      var x = p.userData.x0 === undefined ? (p.userData.x0 = p.position.x) : p.userData.x0;
      var nx = x - (RUAW.dist % 330);
      if (nx < -95) nx += 330;
      p.position.x = nx;
    }
    // risco de velocidade: aparece a partir de 60 km/h
    var k = clamp((kmh - 60) / 160, 0, 1);
    for (var j = 0; j < RUAW.lamps.length; j++) {
      var ln = RUAW.lamps[j];
      ln.material.opacity = k * (isMobile ? 0.18 : 0.34);
      ln.position.x -= v * dt * (1.4 + (j % 3) * 0.5);
      if (ln.position.x < -60) {
        ln.position.x = 200 + Math.random() * 60;
        ln.position.y = 0.4 + Math.random() * 2.2;
        ln.position.z = (Math.random() < 0.5 ? -1 : 1) * (5 + Math.random() * 7);
      }
    }
  }

  // ================================================================ CÉU DE PÔR DO SOL
  // Esfera com gradiente + sol baixo + nuvens em camadas + silhueta de serra +
  // avião cruzando. Cada camada anda em paralaxe diferente: é isso que dá
  // profundidade (e o avião passando devagar vende o tamanho do cenário).
  var SKY = { grp: null, sun: null, clouds: [], plane: null, planeT: 0, strobe: 0 };

  function cloudTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 128;
    var g = c.getContext('2d');
    for (var i = 0; i < 26; i++) {
      var x = 40 + Math.random() * 176, y = 40 + Math.random() * 48;
      var r = 18 + Math.random() * 42;
      var gr = g.createRadialGradient(x, y, 1, x, y, r);
      gr.addColorStop(0, 'rgba(255,236,214,0.55)');
      gr.addColorStop(0.55, 'rgba(255,190,150,0.20)');
      gr.addColorStop(1, 'rgba(255,150,120,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
    return new THREE.CanvasTexture(c);
  }

  function ridgeTexture(seed) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 128;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = '#000';
    g.beginPath(); g.moveTo(0, 128);
    var y = 74 + Math.random() * 16;
    for (var x = 0; x <= 512; x += 16) {
      y += (Math.random() - 0.5) * 15;
      y = Math.max(38, Math.min(104, y));
      g.lineTo(x, y);
    }
    g.lineTo(512, 128); g.closePath(); g.fill();
    return new THREE.CanvasTexture(c);
  }

  function buildRuaEnv() {
    if (RUAW.env) return RUAW.env;
    var pm = new THREE.PMREMGenerator(renderer);
    pm.compileEquirectangularShader();
    var s = new THREE.Scene();
    var c = document.createElement('canvas'); c.width = 64; c.height = 128;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0.0, '#1b2340');
    gr.addColorStop(0.42, '#6b3a5a');
    gr.addColorStop(0.62, '#c2563c');
    gr.addColorStop(0.74, '#ff9a52');
    gr.addColorStop(1.0, '#2a1a20');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    var tex = new THREE.CanvasTexture(c);
    var sky = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }));
    s.add(sky);
    // sol baixo: ponto quente que reflete no verniz
    var sun = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff0cc }));
    sun.position.set(26, 4, -14);
    s.add(sun);
    var rt = pm.fromScene(s, 0.02);
    pm.dispose();
    RUAW.env = rt.texture;
    return RUAW.env;
  }

  function buildSky(G) {
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        cTop: { value: new THREE.Color(0x101832) },
        cMid: { value: new THREE.Color(0x5b3358) },
        cHor: { value: new THREE.Color(0xff7a35) },
        cSun: { value: new THREE.Color(0xffd79a) }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'precision highp float; varying vec3 vP;',
        'uniform vec3 cTop, cMid, cHor, cSun;',
        'void main(){',
        '  vec3 d = normalize(vP);',
        '  float h = d.y;',
        '  vec3 col = mix(cHor, cMid, smoothstep(-0.02, 0.30, h));',
        '  col = mix(col, cTop, smoothstep(0.26, 0.92, h));',
        '  vec3 sp = normalize(vec3(0.82, 0.085, -0.42));',
        '  float sd = max(dot(d, sp), 0.0);',
        '  col += cSun * pow(sd, 340.0) * 2.6;',       // disco
        '  col += cSun * pow(sd, 9.0) * 0.34;',        // halo
        '  col += cSun * pow(sd, 2.2) * 0.10;',        // brilho no horizonte
        '  gl_FragColor = vec4(col, 1.0);',
        '}'
      ].join('\n')
    });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(820, 32, 18), skyMat);
    sky.position.set(0, 0, 0);
    G.add(sky);
    SKY.grp = sky;

    // sol como sprite atrás do gradiente (dá o "estouro" quente)
    var sunTex = radialTex([[0, 'rgba(255,246,220,1)'], [0.16, 'rgba(255,206,140,0.85)'],
      [0.45, 'rgba(255,140,70,0.28)'], [1, 'rgba(255,90,40,0)']]);
    var sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95, fog: false }));
    sun.scale.setScalar(230);
    sun.position.set(640, 62, -330);
    G.add(sun);
    SKY.sun = sun;

    // luz do pôr do sol batendo no carro
    var sunL = new THREE.DirectionalLight(0xff9a58, 0.55);
    sunL.position.set(9, 2.2, -4);
    G.add(sunL); G.add(sunL.target);
    SKY.sunLight = sunL;
    var fillR = new THREE.DirectionalLight(0x8fb4d8, 0.45);
    fillR.position.set(-6, 3.5, 6);
    G.add(fillR); G.add(fillR.target);

    // nuvens em camadas (paralaxe diferente por camada)
    var ctex = cloudTexture();
    for (var i = 0; i < 12; i++) {
      var camada = i % 3;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(240 + camada * 90, 70 + camada * 26),
        new THREE.MeshBasicMaterial({ map: ctex, transparent: true, opacity: 0.55 - camada * 0.13,
          depthWrite: false, fog: false, color: 0xffc8a8 }));
      m.position.set(-360 + i * 92, 92 + camada * 34 + Math.random() * 40,
        -430 + camada * 90 + Math.random() * 60);
      m.userData.v = 1.2 + camada * 1.6;
      G.add(m); SKY.clouds.push(m);
    }

    // silhueta de serra (duas fileiras, uma mais clara)
    [[-390, 0x2a1a2a, 0.95, 1.0], [-300, 0x18121e, 0.8, 1.35]].forEach(function (R) {
      var mt = new THREE.Mesh(new THREE.PlaneGeometry(1500, 150),
        new THREE.MeshBasicMaterial({ map: ridgeTexture(), transparent: true, opacity: R[2],
          color: R[1], depthWrite: false, fog: false }));
      mt.position.set(120, R[3] * 26, R[0]);
      mt.rotation.y = R[0] > -350 ? 0 : 0;
      G.add(mt);
    });

    // AVIÃO cruzando o céu em paralaxe
    var pl = new THREE.Group();
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1418, metalness: 0.4, roughness: 0.7 });
    var body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 1.2, 26, 8), darkMat);
    body.rotation.z = Math.PI / 2; pl.add(body);
    var wing = new THREE.Mesh(new THREE.BoxGeometry(6, 0.8, 34), darkMat);
    wing.position.set(1, 0, 0); pl.add(wing);
    var tail = new THREE.Mesh(new THREE.BoxGeometry(4, 5, 0.7), darkMat);
    tail.position.set(-12, 2.4, 0); pl.add(tail);
    var strobe = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xff3b2a }));
    strobe.position.set(-12, 3.2, 0); pl.add(strobe);
    pl.position.set(-500, 190, -520);
    pl.rotation.y = 0.12;
    pl.scale.setScalar(1.6);
    G.add(pl);
    SKY.plane = pl; SKY.strobe = strobe;
    SKY.planeT = 0;
  }

  function updateSky(dt) {
    if (!SKY.grp) return;
    for (var i = 0; i < SKY.clouds.length; i++) {
      var c = SKY.clouds[i];
      c.position.x += c.userData.v * dt * 2.2;
      if (c.position.x > 700) c.position.x = -700;
    }
    if (SKY.plane) {
      SKY.planeT += dt;
      var px = SKY.plane.position.x + dt * 26;
      if (px > 900) px = -900;
      SKY.plane.position.x = px;
      // farol de navegação piscando
      SKY.strobe.visible = (Math.floor(SKY.planeT * 1.6) % 2) === 0;
    }
  }

  // ================================================================ MODO RUA
  // Carro parado no centro da tela. Quem da a sensacao de velocidade e a VIBRACAO
  // que o motorista sente no banco: ordem de explosao do motor (rpm x cilindros),
  // rolagem com a velocidade do rolete e, se o cambio esta ferrado, chacoalha feio.
  var RUA = { shake: 0, jolt: 0, roll: 0, fov: 44, seed: Math.random() * 10 };

  // POV do cockpit: olho do motorista. Usa a caixa do carro para achar o banco e
  // a vibracao do motor/rodagem (a mesma do modo rua) para a camera sentir o carro.
  // POV: o olho anda de verdade. depth = quanto ENTRA (frente/tras),
  // up = altura da cabeca, yaw = olhar para os lados. Tudo salvo no navegador
  // porque cada jogador senta diferente no banco.
  // INTENSIDADE DA VIBRACAO: cada pessoa sente diferente (e cada monitor
  // tambem). 0 = mudo, 1 = como ajustado, 2 = exagerado. Salvo no navegador.
  var VIB = { k: 0.55 };
  try {
    var vk = parseFloat(localStorage.getItem('vib.k'));
    if (isFinite(vk)) VIB.k = clamp(vk, 0, 2);
  } catch (e) {}
  function setVib(k, salvar) {
    VIB.k = clamp(k, 0, 2);
    if (salvar !== false) { try { localStorage.setItem('vib.k', VIB.k.toFixed(2)); } catch (e) {} }
    var o = $('o-vib'); if (o) o.textContent = Math.round(VIB.k * 100) + '%';
    var r = $('r-vib'); if (r) r.value = VIB.k;
  }

  var COCK = { p: new THREE.Vector3(0.2, 0.95, -0.32), t: new THREE.Vector3(3.4, 0.62, -0.18),
    yaw: 0, yawT: 0, dist: -0.46, depth: 0.46, up: 0, back: false };
  try {
    var ds = parseFloat(localStorage.getItem('cockpit.dist'));
    if (isFinite(ds)) COCK.depth = ds;
    var us = parseFloat(localStorage.getItem('cockpit.up'));
    if (isFinite(us)) COCK.up = us;
  } catch (e) {}

  function cockpitCam(dt, t) {
    if (GLB.cockEye) {
      // se existe interior proprio, o olho e o dele (camera e geometria juntas)
      COCK.p.set(GLB.cockEye.x, GLB.cockEye.y, GLB.cockEye.z);
      COCK.t.set(GLB.cockEye.x + 14, GLB.cockEye.y - 0.10, GLB.cockEye.z - 0.02);
    } else if (GLB.cur) {
      if (!GLB._bbCarro || GLB._bbCarroCar !== GLB.cur) {
        GLB._bbCarro = new THREE.Box3().setFromObject(GLB.cur);
        GLB._bbCarroCar = GLB.cur;
      }
      var bb0 = GLB._bbCarro;
      var L0 = bb0.max.x - bb0.min.x, H0 = bb0.max.y - bb0.min.y;
      // ANCORA NO VOLANTE (medido no proprio modelo): o olho fica 0,55 m atras
      // e 0,28 m acima do centro do volante. Funciona em qualquer carro — e no
      // 458 o volante existe como no 'steering_wheel'. Sem volante cai na
      // fracao por layout abaixo.
      if (GLB.cockOlho === undefined || GLB._olhoCar !== GLB.cur) {
        GLB._olhoCar = GLB.cur; GLB.cockOlho = null;
        // o volante do 458 nao tem uma malha chamada 'steering_wheel': ele e o
        // conjunto steering_leather/carbon/trim/metal/centre. A caixa da UNIAO
        // dessas pecas da o centro do volante.
        var vbUniao = new THREE.Box3();
        var achouVol = false;
        GLB.cur.traverse(function (o) {
          if (!o.isMesh) return;
          var nm2 = (o.name || '').toLowerCase();
          if (/^steering_(leather|carbon|trim|metal|centre)$/.test(nm2)) {
            vbUniao.union(new THREE.Box3().setFromObject(o)); achouVol = true;
          }
        });
        if (achouVol) {
          var vbc = vbUniao.getCenter(new THREE.Vector3());
          GLB.cockOlho = { x: vbc.x - 0.58, y: vbc.y + 0.18, z: vbc.z + 0.05 };
        }
      }
      // OLHO POR LAYOUT DO CARRO (reserva). Com 40% do comprimento fixo, o 458
      // (central-traseiro, habitaculo a frente do meio) jogava o olho em
      // x = -0,45 m — atras do encosto, dentro da tampa do motor.
      var layCar = (st.car && st.car.layout) || 'front';
      var fracOlho = layCar === 'mid' ? 0.535 : (layCar === 'rear' ? 0.44 : 0.40);
      var altOlho = layCar === 'mid' ? 0.75 : 0.72;
      // limite: o olho tem de ficar DENTRO do carro (nunca no capo ou atras)
      var ex = clamp(bb0.min.x + L0 * fracOlho + (COCK.depth - 0.46) * 0.6,
                     bb0.min.x + L0 * (fracOlho - 0.09), bb0.max.x - L0 * 0.18);
      var ey = clamp(bb0.min.y + H0 * altOlho + (COCK.up || 0),
                     bb0.min.y + H0 * 0.40, bb0.max.y - H0 * 0.10);
      if (GLB.cockOlho) {
        ex = GLB.cockOlho.x + (COCK.depth - 0.46) * 0.6 + (POVF.x || 0);
        ey = GLB.cockOlho.y + (COCK.up || 0) + (POVF.y || 0);
      }
      var ez = clamp(-L0 * 0.060 + (POVF.z || 0), bb0.min.z + 0.20, bb0.max.z - 0.20);
      if (GLB.cockOlho) ez = clamp(GLB.cockOlho.z + (POVF.z || 0), bb0.min.z + 0.20, bb0.max.z - 0.20);
      var esc = POVF.s || 1;
      COCK.p.set(ex, ey, ez);
      COCK.t.set(ex + 12 * esc, ey - (0.16 + (POVF.r || 0)) * esc, ez - L0 * 0.01);
    } else if (GLB.cur && GLB.bbox) {
      // OLHO NO ENCOSTO: medido na caixa do carro (nao no vidro, que e a ponta
      // da peca). 42% do comprimento a partir da traseira, 80% da altura,
      // deslocado para o lado do motorista. Olhando para a frente do carro.
      var bb0 = GLB.bbox;
      var L0 = bb0.max.x - bb0.min.x, H0 = bb0.max.y - bb0.min.y;
      var ex = bb0.min.x + L0 * 0.40 + (COCK.depth - 0.46) * 0.6 + (POVF.x || 0);
      var ey = bb0.min.y + H0 * 0.72 + (COCK.up || 0) + (POVF.y || 0);
      var ez = -L0 * 0.060 + (POVF.z || 0);
      var esc = POVF.s || 1;
      COCK.p.set(ex, ey, ez);
      // olhando para a frente do carro (nariz levemente abaixo da linha do olho)
      COCK.t.set(ex + 12 * esc, ey - (0.16 + (POVF.r || 0)) * esc, ez - L0 * 0.01);
    } else if (GLB.cur) {
      var bb = GLB.bbox || (GLB.bbox = new THREE.Box3().setFromObject(GLB.cur));
      var L = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
      if (GLB.windBox) {
        // ancora no para-brisa; COCK.depth e o quanto entra para dentro do carro
        COCK.dist = -COCK.depth;
        COCK.p.set(GLB.windBox.x + COCK.dist, GLB.windBox.y + 0.19 + (COCK.up || 0), -L * 0.075);
        COCK.t.set(bb.max.x + 14, GLB.windBox.y + 0.02, -L * 0.06);
      } else {
        COCK.p.set(bb.min.x + L * 0.46, bb.min.y + h * 0.60 + (COCK.up || 0), -L * 0.075);
        COCK.t.set(bb.max.x + 14, bb.min.y + h * 0.52, -L * 0.06);
      }
    }
    var lim = st.redline || 7500;
    var rpmN = clamp(st.rpm / lim, 0, 1.2);
    var kmh = Math.abs(st.wRpm || 0) * 2 * Math.PI / 60 * TIRE_R * 3.6;
    var spdN = clamp(kmh / 200, 0, 1);
    var hz = (st.rpm / 60) * ((AUD.cyls || 5) / 2);
    // VIBRACAO DA CABECA — calibrada para NAO parecer "o carro treme e a cabeca
    // fica parada". Tres camadas, cada uma com a sua frequencia e peso:
    //   1) corpo: o carro inteiro oscila devagar (4-9 Hz) — a cabeca acompanha
    //   2) motor: tremor rapido, MAS amortecido pela espuma do banco (~1/4)
    //   3) rodagem: so aparece com velocidade de verdade
    // Motor intacto em neutro: quase nada. Dano e que faz tremer de verdade.
    var dmg = ((GAME.dmg.cambio + GAME.dmg.motor) / 200);
    var ampCorpo = (0.0004 + rpmN * 0.0009 + spdN * spdN * 0.0016 + dmg * 0.006 + (GAME.boxBroken ? 0.009 : 0)) * VIB.k;
    var ampMotor = (0.0002 + rpmN * 0.0007 + dmg * 0.008 + (GAME.boxBroken ? 0.012 : 0)) * VIB.k;
    var hzCorpo = Math.max(3.5, Math.min(9, hz * 0.14));
    var ph = t * 2 * Math.PI * hzCorpo;
    var phM = t * 2 * Math.PI * Math.max(6, hz * 0.55);
    var vx = Math.sin(ph) * 0.85 + Math.sin(ph * 1.7) * 0.18 + Math.sin(phM) * 0.22;
    var vy = Math.cos(ph * 0.97) * 0.75 + Math.sin(ph * 1.63) * 0.16 + Math.cos(phM * 1.03) * 0.18;
    var amp = ampCorpo;
    // OLHAR: alvo gira em torno do olho (yaw). A/D ou setas; R olha pra tras
    var yaw = COCK.yaw + (COCK.back ? Math.PI : 0);
    var dx = Math.cos(yaw), dz = Math.sin(yaw);
    var look = 12;
    // AJUSTE DO POV DO JOGADOR (frente/tras, altura, lado): vale sempre
    COCK.p.x = (COCK.p.x || 0);   // base calculada acima
    var pfx = (typeof POVF !== 'undefined' ? POVF.x : 0) || 0;
    var pfy = (typeof POVF !== 'undefined' ? POVF.y : 0) || 0;
    var pfz = (typeof POVF !== 'undefined' ? POVF.z : 0) || 0;
    return {
      p: new THREE.Vector3(COCK.p.x + pfx + vx * ampCorpo,
                           COCK.p.y + pfy + vy * ampCorpo,
                           COCK.p.z + pfz + vx * ampCorpo * 0.5 + Math.sin(phM) * ampMotor * 0.5),
      t: new THREE.Vector3(COCK.p.x + pfx + dx * look, COCK.t.y + pfy + vy * amp * 0.8, COCK.p.z + pfz + dz * look),
      fov: (isMobile ? 64 : 58) + spdN * 10,
      // rolagem = o que mais da sensacao de vibracao sem enjoar (graus, nao metros)
      roll: (vx * 0.55 * (0.35 + spdN) + (dmg > 0.1 ? Math.sin(phM) * 0.8 * dmg : 0)) * VIB.k
    };
  }

  function ruaCam(dt, t) {
    var lim = st.redline || 7500;
    var rpmN = clamp(st.rpm / lim, 0, 1.2);
    var kmh = Math.abs((st.wRpm || 0)) * 2 * Math.PI / 60 * TIRE_R * 3.6;
    var spdN = clamp(kmh / 200, 0, 1);
    var cyl = (AUD.cyls || 5);
    // frequencia de explosao: rpm/60 * cilindros/2 (4 tempos)
    var hz = (st.rpm / 60) * (cyl / 2);
    var dmg = (GAME.dmg.cambio + GAME.dmg.motor) / 200;
    // amplitude: motor + rodagem + avaria
    var amp = 0.0022 + rpmN * rpmN * 0.011 + spdN * spdN * 0.010 + dmg * 0.026
      + (GAME.boxBroken ? 0.03 : 0) + (GAME.motorBroken ? 0.022 : 0);
    var w = 2 * Math.PI * Math.max(4, hz);
    var ph = t * w + RUA.seed;
    // ordem 1 e 2 do motor + ruido de rodagem
    var vx = Math.sin(ph) * 0.62 + Math.sin(ph * 2.03) * 0.26 + Math.sin(t * 7.3) * 0.12;
    var vy = Math.cos(ph * 0.98) * 0.55 + Math.sin(ph * 1.97) * 0.22 + Math.cos(t * 5.1) * 0.12;
    // solavanco de falha: quando o motor corta, o carro treme de uma vez
    if (FX.flash > 0.15) RUA.jolt = Math.min(1, RUA.jolt + FX.flash * 0.5);
    RUA.jolt *= Math.exp(-dt / 0.12);
    var j = RUA.jolt * 0.05;

    var base = new THREE.Vector3(-4.35, 1.28, 2.25);
    var target = new THREE.Vector3(1.15, 0.60, 0.0);
    // aproxima um pouco conforme a velocidade (sensacao de avancar)
    base.z -= spdN * 0.55;
    base.y -= spdN * 0.10;
    return {
      p: new THREE.Vector3(base.x + vx * amp + (Math.random() - 0.5) * j,
                           base.y + vy * amp + (Math.random() - 0.5) * j * 0.8,
                           base.z + vx * amp * 0.35),
      t: new THREE.Vector3(target.x + vx * amp * 0.5, target.y + vy * amp * 0.7, target.z),
      fov: RUA.fov + spdN * 8 + rpmN * 2.5,
      roll: (vx * 0.35 + (Math.random() - 0.5) * RUA.jolt) * (0.6 + spdN)
    };
  }

  // ================================================================ ENTRADA
  // Modal de entrada: nick, o que e o som (fisica, nao gravacao) e as regras.
  function introModal() {
    if (document.getElementById('intro')) return;
    var nick = '';
    try { nick = localStorage.getItem('bancada.nick') || ''; } catch (e) {}
    var m = document.createElement('div');
    m.id = 'intro';
    m.style.cssText = 'position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;' +
      'background:radial-gradient(90% 80% at 50% 40%,rgba(6,7,9,.86),rgba(4,5,6,.97));' +
      'font-family:"Mono",monospace;color:#e9e5db;backdrop-filter:blur(3px)';
    m.innerHTML =
      '<div style="width:min(660px,92vw);padding:26px 28px;background:rgba(9,11,13,.94);' +
        'border:1px solid rgba(233,166,62,.3);border-radius:3px">' +
      '<div style="font-family:Racing,sans-serif;font-size:13px;letter-spacing:.34em;color:#e9a63e">THE MASTER SHIFTER</div>' +
      '<div style="font-family:Race,sans-serif;font-style:italic;font-weight:700;font-size:40px;line-height:.95;' +
        'text-transform:uppercase;margin:6px 0 14px">Dinamômetro de verdade</div>' +
      '<p style="font-size:12.5px;line-height:1.65;color:#b9c0c7;margin:0 0 12px">' +
        'O som que você vai ouvir <b style="color:#e9a63e">não é trilha gravada</b>. É o motor de combustão ' +
        'calculando cada explosão: pistão, biela, virabrequim, comando, gases e escape. Cada bloco de áudio ' +
        'sai de um passo de física — se você cortar um cilindro, o som muda porque a física mudou.</p>' +
      '<p style="font-size:12.5px;line-height:1.65;color:#b9c0c7;margin:0 0 14px">' +
        'Motor: <b style="color:#e9e5db">Audi 2.2 turbo, 5 cilindros</b> · 7.500 rpm de corte. ' +
        'A marcha entra na janela do conta-giros. Errar custa peça — e peça custa dinheiro.</p>' +
      '<div style="display:flex;gap:10px;align-items:center;margin-top:4px">' +
        '<input id="inNick" maxlength="14" placeholder="SEU NICK" value="' + nick + '" ' +
          'style="flex:1;padding:11px 13px;background:#0d0f12;border:1px solid rgba(233,166,62,.28);' +
          'color:#e9e5db;font:600 14px/1 Mono,monospace;letter-spacing:.16em;border-radius:2px;text-transform:uppercase">' +
        '<button id="inGo" style="padding:12px 20px;background:#e9a63e;color:#08090b;border:0;border-radius:2px;' +
          'font:700 13px/1 Race,sans-serif;font-style:italic;letter-spacing:.18em;cursor:pointer">ENTRAR</button>' +
      '</div>' +
      '<div style="margin-top:12px;font-size:10px;letter-spacing:.12em;color:#5c646b">' +
        'ESPAÇO acelera · E sobe marcha · Q desce · C embreagem no nível máximo</div>' +
      '</div>';
    document.body.appendChild(m);
    var go = function () {
      var n = (document.getElementById('inNick').value || 'PILOTO').trim().toUpperCase().slice(0, 14);
      try { localStorage.setItem('bancada.nick', n); } catch (e) {}
      GAME.nick = n;
      m.style.transition = 'opacity .35s'; m.style.opacity = '0';
      setTimeout(function () { m.remove(); }, 360);
      gameMsg('BEM-VINDO, ' + n, 'ok', 1400);
      setTimeout(onlConnect, 400);
    };
    document.getElementById('inGo').addEventListener('click', go);
    document.getElementById('inNick').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') go();
    });
  }

  // ================================================================ ONLINE
  // Presença, intimação e racha de 402 m com aposta. O servidor guarda a carteira
  // (não o navegador), então aposta não se resolve no cliente.
  var ONL = { ws: null, id: null, nick: null, list: [], room: null, rival: null,
    wager: 0, state: 'off', last: null, wins: 0, bestEt: null };

  function onlUrl() {
    var proto = (location.protocol === 'https:') ? 'wss://' : 'ws://';
    return proto + location.host + '/rt';
  }

  function onlSend(o) {
    if (ONL.ws && ONL.ws.readyState === 1) ONL.ws.send(JSON.stringify(o));
  }

  function onlShow() {
    var b = document.getElementById('onlBox');
    if (b) b.style.display = 'block';
  }

  function onlConnect() {
    if (ONL.kicked) return;                      // nick em outra janela: nao brigar
    if (ONL.ws && (ONL.ws.readyState === 0 || ONL.ws.readyState === 1)) return;
    try { ONL.ws = new WebSocket(onlUrl()); } catch (e) { ONL.state = 'off'; return; }
    ONL.state = 'conectando';
    ONL.ws.onopen = function () {
      ONL.state = 'on';
      ONL.kicked = false;
      onlSend({ type: 'hello', nick: GAME.nick || 'PILOTO', car: (st.car && st.car.id) || 'audi',
        profile: { xp: GAME.xp || 0, invested: GAME.invested || 0, races: GAME.races || 0,
                   power: Math.round(st.peakP ? st.peakP.p : (st.power || 0)),
                   torque: Math.round(st.peakT ? st.peakT.t : (st.torque || 0)) } });
      onlShow();
      paintOnl();
      // batimento: sem isso o socket morre calado em rede movel e a presenca
      // "aparece e some" para o outro lado
      clearInterval(ONL.beat);
      ONL.beat = setInterval(function () {
        if (!ONL.ws || ONL.ws.readyState !== 1) return;
        ONL.lastPong = Date.now();
        onlSend({ type: 'ping', t: Date.now() });
        // se ficou 45 s sem conexao viva, derruba pra reconectar
        if (ONL.lastBeat && Date.now() - ONL.lastBeat > 45000) { try { ONL.ws.close(); } catch (e) {} }
        ONL.lastBeat = Date.now();
      }, 20000);
    };
    ONL.ws.onclose = function () {
      ONL.state = 'off'; ONL.id = null;
      clearInterval(ONL.beat);
      paintOnl();
      if (!ONL.kicked) setTimeout(onlConnect, 3000);   // volta sozinho
    };
    ONL.ws.onerror = function () { ONL.state = 'off'; paintOnl(); };
    ONL.ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.type === 'welcome') {
        ONL.id = m.id; ONL.nick = m.nick; ONL.wins = m.wins;
        if (m.best) ONL.bestEt = m.best.et;
        GAME.money = m.money; paintGame();
      } else if (m.type === 'online') {
        ONL.list = m.list; paintOnl();
      } else if (m.type === 'profile') {
        onlProfileCard(m);
      } else if (m.type === 'ranking') {
        onlRanking(m);
      } else if (m.type === 'invite') {
        onlInviteModal(m);
      } else if (m.type === 'invited') {
        gameMsg('INTIMOU ' + m.to + ' · R$ ' + m.wager, 'ok', 1600);
      } else if (m.type === 'race_start') {
        if (m.dist) setDist(m.dist);
        ONL.room = m.room; ONL.rival = m.rival; ONL.wager = m.wager;
        ONL.rivalDist = 0; ONL.rivalKmh = 0; onlRaceHud(); paintRace();
        addXp(10, 'racha iniciado');
        gameMsg('RACHA CONTRA ' + m.rival + ' · R$ ' + m.wager, 'ok', 2400);
        var falta = Math.max(0, m.startAt - Date.now());
        setTimeout(function () {
          dragArm();
          gameMsg('PREPARA — ' + DRAG_M + ' m', 'warn', 2200);
        }, Math.max(0, falta - 1200));
        paintOnl();
      } else if (m.type === 'race_result') {
        ONL.room = null; paintRace();
        var venceu = (m.winner === ONL.nick);
        var eu = m.results[ONL.nick] || {};
        ONL.last = 'RACHA: ' + (venceu ? 'VOCÊ GANHOU' : m.winner + ' ganhou') +
          ' · seu tempo ' + (eu.et || 0).toFixed(2) + ' s';
        GAME.money = m.money; paintGame();
        if (venceu) { GAME.points += 250; ONL.wins++; }
        GAME.races = (GAME.races || 0) + 1;
        addXp(venceu ? 120 + Math.round((m.wager || 0) / 50) : 40, venceu ? 'racha ganho' : 'racha perdido');
        // melhor tempo por distancia vai pro perfil
        onlSendProfile();
        gameMsg(venceu ? 'GANHOU O RACHA' : 'PERDEU O RACHA', venceu ? 'ok' : 'bad', 2600);
        paintOnl();
      } else if (m.type === 'rival') {
        ONL.rivalDist = m.dist; ONL.rivalKmh = m.kmh;
        paintRace();
      } else if (m.type === 'declined') {
        gameMsg(m.by + ' RECUSOU', 'warn', 1800);
      } else if (m.type === 'race_abandoned') {
        ONL.room = null; gameMsg((m.by || 'RIVAL') + ' SAIU DA PISTA', 'warn', 2000); paintOnl();
      } else if (m.type === 'err') {
        gameMsg(String(m.msg || 'ERRO').toUpperCase(), 'bad', 2000);
      } else if (m.type === 'kicked') {
        ONL.kicked = true;
        try { ONL.ws.close(); } catch (e) {}
        gameMsg('NICK EM USO EM OUTRA JANELA', 'bad', 4000);
      }
    };
  }

  // ============================================================ PERFIL / RANKING
  // O lobby mostra nick. Clicar pede o perfil ao servidor, que devolve xp,
  // nivel, dinheiro, quanto ja foi investido em pecas, potencia medida e
  // melhor tempo. Nada disso trafega do cliente para o cliente: vem do servidor.
  function modalBase(titulo) {
    var old = document.getElementById('oModal');
    if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'oModal';
    d.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:70;' +
      'width:min(420px,92vw);max-height:76vh;overflow:auto;padding:16px 18px 18px;' +
      'background:linear-gradient(180deg,rgba(11,13,16,.98),rgba(7,8,10,.99));' +
      'border:1px solid rgba(233,166,62,.3);border-radius:4px;' +
      'box-shadow:0 30px 80px rgba(0,0,0,.85);font-family:Mono,monospace;font-size:11px;' +
      'letter-spacing:.04em;color:#cfd6dd';
    d.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">' +
        '<b style="font-family:Race,sans-serif;font-style:italic;font-size:15px;letter-spacing:.1em;color:#e9a63e">' +
        titulo + '</b>' +
        '<button id="oClose" style="background:none;border:1px solid rgba(255,255,255,.2);color:#cfd6dd;' +
        'border-radius:2px;padding:4px 9px;cursor:pointer;font:inherit">fechar</button></div>' +
      '<div id="oBody"></div>';
    document.body.appendChild(d);
    document.getElementById('oClose').onclick = function () { d.remove(); };
    return document.getElementById('oBody');
  }

  function linha(rot, val, cor) {
    return '<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;' +
      'border-bottom:1px solid rgba(255,255,255,.05)">' +
      '<span style="color:#8b939c">' + rot + '</span>' +
      '<b style="color:' + (cor || '#f2efe6') + ';text-align:right">' + val + '</b></div>';
  }

  ONL.viewNick = null;
  function onlProfileCard(m) {
    if (m.err) { gameMsg(String(m.err).toUpperCase(), 'bad', 1600); return; }
    var b = modalBase('PERFIL · ' + (m.of || '?'));
    ONL.viewNick = m.of;
    var lv = m.level || 1;
    var piso = (m.base != null) ? m.base : Math.round(120 * Math.pow(lv - 1, 2));
    var prox = m.next || xpNext(lv);
    var pct = Math.min(100, Math.max(0, ((m.xp || 0) - piso) / Math.max(1, prox - piso) * 100));
    var jogos = m.races || ((m.wins || 0) + (m.losses || 0));
    var aprov = jogos ? Math.round((m.wins || 0) / jogos * 100) : 0;
    var bests = m.bests || {};
    var linhasBest = Object.keys(bests).sort(function (a, b2) { return Number(a) - Number(b2); })
      .map(function (d) { return linha(d + ' m', bests[d].et.toFixed(2) + ' s', '#57e0c4'); }).join('');
    b.innerHTML =
      '<div style="display:flex;gap:10px;align-items:baseline;margin-bottom:10px">' +
        '<span style="font:700 18px Race,sans-serif;font-style:italic;color:#f2efe6">' + (m.of || '?') + '</span>' +
        '<span style="color:' + (m.online ? '#57e0c4' : '#7c858f') + ';font-size:9.5px">' +
          (m.online ? 'ONLINE' : 'OFFLINE') + '</span>' +
        '<span style="margin-left:auto;color:#e9a63e;font-weight:700">NIVEL ' + lv + '</span></div>' +
      (m.rank ? '<div style="color:#7c858f;font-size:9.5px;margin-bottom:8px">#' + m.rank + ' de ' +
        (m.ofTotal || '?') + ' no ranking geral</div>' : '') +
      '<div style="height:6px;background:rgba(255,255,255,.08);border-radius:3px;overflow:hidden;margin-bottom:4px">' +
        '<div style="height:100%;width:' + pct.toFixed(0) + '%;background:#e9a63e"></div></div>' +
      '<div style="display:flex;justify-content:space-between;color:#7c858f;font-size:9.5px;margin-bottom:12px">' +
        '<span>' + (m.xp || 0) + ' xp</span><span>proximo nivel: ' + prox + ' xp</span></div>' +
      linha('carro', m.car || '—') +
      linha('potencia medida', (m.power || 0) + ' cv') +
      linha('torque medido', (m.torque || 0) + ' kgfm') +
      linha('investido em pecas', 'R$ ' + (m.invested || 0), '#e9a63e') +
      linha('carteira', 'R$ ' + (m.money || 0)) +
      linha('rachas disputados', jogos) +
      linha('vitorias', (m.wins || 0), '#7bd66b') +
      linha('derrotas', (m.losses || 0), '#ff6a55') +
      linha('aproveitamento', aprov + '%') +
      linha('sequencia atual', (m.streak || 0) + ' (recorde ' + (m.bestStreak || 0) + ')') +
      linha('ganho em apostas', 'R$ ' + (m.wonStake || 0), '#7bd66b') +
      linha('perdido em apostas', 'R$ ' + (m.lostStake || 0), '#ff6a55') +
      (linhasBest ? '<div style="margin-top:12px;color:#8b939c;font-size:9.5px;letter-spacing:.14em">' +
        'MELHORES TEMPOS</div>' + linhasBest : '') +
      ((m.online && m.of !== ONL.nick) ?
        '<button id="oInv" style="margin-top:14px;width:100%;padding:9px;background:#e9a63e;color:#08090b;' +
        'border:0;border-radius:2px;font:700 11px Race,sans-serif;font-style:italic;letter-spacing:.12em;' +
        'cursor:pointer">INTIMAR ' + m.of + '</button>' : '');
    var inv = document.getElementById('oInv');
    if (inv) inv.onclick = function () {
      var c = ONL.list.filter(function (x) { return x.nick === m.of; })[0];
      var box = document.getElementById('oModal'); if (box) box.remove();
      if (c) onlInviteTo(c.id, c.nick);
    };
  }

  // cartao do proprio jogador (atualiza quando muda xp/pecas)
  function paintPlayerCard() {
    var d = document.getElementById('oModal');
    if (!d || !ONL.viewNick || ONL.viewNick !== (ONL.nick || null)) return;
    onlSend({ type: 'profile_get', nick: ONL.viewNick });
  }

  function onlRanking(m) {
    var b = modalBase('RANKING');
    var aba = ONL.rankTab || 'xp';
    var dados = aba === 'xp' ? m.xp : aba === 'tempo' ? m.tempo : m.carteira;
    var valor = function (p) {
      if (aba === 'xp') return (p.xp || 0) + ' xp';
      if (aba === 'tempo') return (p.best.et || 0).toFixed(2) + ' s';
      return 'R$ ' + (p.money || 0);
    };
    var sub = function (p) {
      if (aba === 'tempo') return (p.car || '—') + ' · ' + (p.power || 0) + ' cv';
      return 'N' + (p.level || 1) + ' · ' + (p.wins || 0) + 'v/' + (p.losses || 0) + 'd';
    };
    var tabs = [['xp', 'EXPERIENCIA'], ['tempo', 'ARRANCADA'], ['carteira', 'CARTEIRA']]
      .map(function (t) {
        return '<button data-tab="' + t[0] + '" style="flex:1;padding:6px;cursor:pointer;font:700 9px Race,' +
          'sans-serif;font-style:italic;letter-spacing:.1em;border:1px solid rgba(233,166,62,' +
          (aba === t[0] ? '.6)' : '.22)') + ';border-radius:2px;background:' +
          (aba === t[0] ? '#e9a63e' : 'transparent') + ';color:' + (aba === t[0] ? '#08090b' : '#e9a63e') +
          '">' + t[1] + '</button>';
      }).join('');
    var rows = (dados || []).map(function (p, i) {
      var eu = (p.nick === ONL.nick);
      return '<div style="display:flex;gap:9px;align-items:center;padding:6px 0;' +
        'border-bottom:1px solid rgba(255,255,255,.05)">' +
        '<b style="width:22px;color:' + (i < 3 ? '#e9a63e' : '#7c858f') + '">' + (i + 1) + '</b>' +
        '<span style="flex:1;min-width:0;color:' + (eu ? '#57e0c4' : '#f2efe6') + '">' + p.nick +
          '<br><span style="color:#5c646b;font-size:9px">' + sub(p) + '</span></span>' +
        '<b style="color:#e9a63e">' + valor(p) + '</b></div>';
    }).join('') || '<div style="color:#5c646b;padding:14px 0">sem dados ainda</div>';
    b.innerHTML = '<div style="display:flex;gap:6px;margin-bottom:12px">' + tabs + '</div>' +
      rows + '<div style="margin-top:10px;color:#5c646b;font-size:9px">' +
      (m.total || 0) + ' jogadores no banco · ' + (m.xp || []).length + ' no quadro</div>';
    Array.prototype.forEach.call(b.querySelectorAll('[data-tab]'), function (btn) {
      btn.onclick = function () { ONL.rankTab = btn.dataset.tab; onlRanking(m); };
    });
  }

  // manda pro servidor o retrato do jogador (xp, carro, pecas, potencia)
  function onlSendProfile() {
    if (!ONL.ws || ONL.ws.readyState !== 1) return;
    try {
      ONL.ws.send(JSON.stringify({
        type: 'profile',
        profile: {
          xp: GAME.xp || 0,
          car: (st.car && st.car.nome) || null,
          invested: GAME.invested || 0,
          power: Math.round(st.peakP ? st.peakP.p : (st.power || 0)),
          torque: Math.round(st.peakT ? st.peakT.t : (st.torque || 0)),
          races: GAME.races || 0
        }
      }));
    } catch (e) {}
  }

  // barra do racha: onde eu estou e onde ele esta na distancia escolhida
  function onlRaceHud() {
    if (document.getElementById('onlRace')) return;
    var d = document.createElement('div');
    d.id = 'onlRace';
    d.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:41;display:none;' +
      'width:min(560px,84vw);padding:8px 12px 10px;background:rgba(8,10,13,.86);' +
      'border:1px solid rgba(233,166,62,.28);border-radius:3px;font-family:"Mono",monospace;' +
      'font-size:10px;letter-spacing:.08em;color:#cfd6dd';
    d.innerHTML = '<div style="display:flex;justify-content:space-between;margin-bottom:6px">' +
        '<span id="onlDelta" style="font-family:Race,sans-serif;font-style:italic;font-size:15px;' +
        'letter-spacing:.06em;color:#57e0c4">—</span>' +
        '<span id="onlRv" style="color:#8b939c">rival —</span></div>' +
      '<div style="position:relative;height:6px;background:rgba(255,255,255,.08);border-radius:3px">' +
        '<div id="onlMine" style="position:absolute;top:-3px;width:4px;height:12px;background:#57e0c4;' +
        'box-shadow:0 0 8px #57e0c4"></div>' +
        '<div id="onlTheirs" style="position:absolute;top:-3px;width:4px;height:12px;background:#ff5f4a;' +
        'box-shadow:0 0 8px #ff5f4a"></div>' +
      '</div>';
    document.body.appendChild(d);
  }

  function paintRace() {
    var d = document.getElementById('onlRace');
    if (!d) return;
    if (!ONL.room) { d.style.display = 'none'; return; }
    d.style.display = 'block';
    var mine = Math.min(DRAG.dist, DRAG_M), theirs = Math.min(ONL.rivalDist || 0, DRAG_M);
    var el = document.getElementById('onlMine'), et = document.getElementById('onlTheirs');
    if (el) el.style.left = (mine / DRAG_M * 100) + '%';
    if (et) et.style.left = (theirs / DRAG_M * 100) + '%';
    var dif = mine - theirs;
    var lab = document.getElementById('onlDelta');
    if (lab) {
      if (Math.abs(dif) < 1.5) { lab.textContent = 'LADO A LADO'; lab.style.color = '#e9a63e'; }
      else if (dif > 0) { lab.textContent = 'VOCÊ +' + dif.toFixed(0) + ' m'; lab.style.color = '#57e0c4'; }
      else { lab.textContent = Math.abs(dif).toFixed(0) + ' m ATRÁS'; lab.style.color = '#ff5f4a'; }
    }
    var rv = document.getElementById('onlRv');
    if (rv) rv.textContent = 'rival ' + Math.round(ONL.rivalKmh || 0) + ' km/h · ' +
      Math.round(theirs) + ' m';
  }

  function onlInviteModal(m) {
    if (document.getElementById('onlInv')) return;
    var d = document.createElement('div');
    d.id = 'onlInv';
    d.style.cssText = 'position:fixed;inset:0;z-index:85;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(4,5,6,.72);font-family:"Mono",monospace;color:#e9e5db';
    d.innerHTML = '<div style="width:min(420px,90vw);padding:22px 24px;background:rgba(9,11,13,.97);' +
      'border:1px solid rgba(233,166,62,.4);border-radius:3px;text-align:center">' +
      '<div style="font-family:Racing,sans-serif;letter-spacing:.3em;font-size:11px;color:#e9a63e">INTIMAÇÃO</div>' +
      '<div style="font-family:Race,sans-serif;font-style:italic;font-size:30px;text-transform:uppercase;margin:8px 0">' +
        m.fromNick + '</div>' +
      '<div style="font-size:12px;color:#b9c0c7;line-height:1.6">te chamou pra um racha de <b>402 m</b><br>' +
        'aposta de <b style="color:#e9a63e">R$ ' + m.wager + '</b></div>' +
      '<div style="display:flex;gap:10px;margin-top:16px">' +
      '<button id="onlNo" style="flex:1;padding:10px;background:#1a1d21;color:#cfd6dd;border:1px solid #2c3137;' +
        'border-radius:2px;font:700 12px Race,sans-serif;font-style:italic;letter-spacing:.14em;cursor:pointer">RECUSAR</button>' +
      '<button id="onlYes" style="flex:1;padding:10px;background:#e9a63e;color:#08090b;border:0;border-radius:2px;' +
        'font:700 12px Race,sans-serif;font-style:italic;letter-spacing:.14em;cursor:pointer">ACEITAR</button></div></div>';
    document.body.appendChild(d);
    document.getElementById('onlYes').onclick = function () {
      d.remove(); onlSend({ type: 'accept', from: m.from, wager: m.wager });
    };
    document.getElementById('onlNo').onclick = function () {
      d.remove(); onlSend({ type: 'decline', from: m.from });
    };
  }

  function onlInviteTo(id, nick) {
    var el = document.getElementById('onlWager');
    var w = el ? Math.max(0, Math.round(Number(el.value) || 0)) : 0;
    if (w > GAME.money) { gameMsg('APOSTA MAIOR QUE SUA CAIXA', 'bad', 1800); return; }
    onlSend({ type: 'invite', to: id, wager: w, dist: DRAG_M });
  }

  function onlHud() {
    if (document.getElementById('onlBox')) { onlShow(); return; }
    var b = document.createElement('div');
    b.id = 'onlBox';
    b.style.cssText = 'position:fixed;right:70px;top:84px;z-index:40;width:220px;padding:10px 11px;' +
      'background:rgba(8,10,13,.86);border:1px solid rgba(233,166,62,.22);border-radius:3px;' +
      'font-family:"Mono",monospace;font-size:10px;letter-spacing:.05em;color:#cfd6dd;display:none';
    b.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:7px">' +
        '<span style="color:#e9a63e;letter-spacing:.16em">ONLINE</span><span id="onlState">—</span></div>' +
      '<div id="onlList" style="max-height:150px;overflow:auto"></div>' +
      '<div style="display:flex;gap:6px;margin-top:8px;align-items:center">' +
        '<span style="color:#8b939c">aposta</span>' +
        '<input id="onlWager" value="500" inputmode="numeric" ' +
          'style="flex:1;width:60px;padding:5px 7px;background:#0d0f12;border:1px solid rgba(233,166,62,.25);' +
          'color:#e9e5db;font:600 11px Mono,monospace;border-radius:2px">' +
      '</div>' +
      '<div id="onlFoot" style="display:flex;gap:6px;margin-top:8px"></div>' +
      '<div id="onlLast" style="margin-top:7px;color:#8b939c;font-size:9.5px;line-height:1.5"></div>';
    document.body.appendChild(b);
  }

  function paintOnl() {
    var box = document.getElementById('onlBox');
    if (!box) return;
    var stEl = document.getElementById('onlState');
    if (stEl) {
      stEl.textContent = ONL.state === 'on' ? (ONL.list.length + ' na pista')
        : (ONL.state === 'conectando' ? 'conectando…' : 'off');
      stEl.style.color = ONL.state === 'on' ? '#57e0c4' : '#8b939c';
    }
    var list = document.getElementById('onlList');
    if (list) {
      var outros = ONL.list.filter(function (c) { return c.id !== ONL.id; });
      if (!outros.length) {
        list.innerHTML = '<div style="color:#5c646b;padding:6px 0">ninguém online. manda o link pro amigo.</div>';
      } else {
        list.innerHTML = outros.map(function (c) {
          var lv = c.level || 1;
          return '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 0;' +
            'border-top:1px solid rgba(255,255,255,.05)">' +
            '<span data-prof="' + c.id + '" style="cursor:pointer;min-width:0">' +
              '<b style="color:#e9e5db">' + c.nick + '</b>' +
              ' <span style="color:#e9a63e;font-size:9px">N' + lv + '</span>' +
              '<br><span style="color:#5c646b;font-size:9px">' +
                (c.car ? c.car + ' · ' : '') + (c.power ? c.power + ' cv · ' : '') +
                (c.xp ? c.xp + ' xp' : 'R$ ' + c.money) + '</span></span>' +
            '<button data-inv="' + c.id + '" data-nick="' + c.nick + '" style="padding:5px 8px;background:#e9a63e;' +
            'color:#08090b;border:0;border-radius:2px;font:700 9.5px Race,sans-serif;font-style:italic;' +
            'letter-spacing:.1em;cursor:pointer">INTIMAR</button></div>';
        }).join('');
        Array.prototype.forEach.call(list.querySelectorAll('button[data-inv]'), function (btn) {
          btn.onclick = function () { onlInviteTo(btn.dataset.inv, btn.dataset.nick); };
        });
        Array.prototype.forEach.call(list.querySelectorAll('[data-prof]'), function (el) {
          el.onclick = function () { onlSend({ type: 'profile_get', pid: el.dataset.prof }); };
        });
      }
    }
    var foot = document.getElementById('onlFoot');
    if (foot) {
      foot.innerHTML = '<button id="onlRank" style="flex:1;padding:6px;background:rgba(233,166,62,.14);' +
        'color:#e9a63e;border:1px solid rgba(233,166,62,.35);border-radius:2px;font:700 9px Race,sans-serif;' +
        'font-style:italic;letter-spacing:.1em;cursor:pointer">RANKING</button>' +
        '<button id="onlDist" style="flex:1;padding:6px;background:rgba(87,224,196,.12);color:#57e0c4;' +
        'border:1px solid rgba(87,224,196,.3);border-radius:2px;font:700 9px Race,sans-serif;font-style:italic;' +
        'letter-spacing:.1em;cursor:pointer">' + distLabel(DRAG_M).toUpperCase() + '</button>';
      var rb = document.getElementById('onlRank');
      if (rb) rb.onclick = function () { onlSend({ type: 'ranking_get' }); };
      var db = document.getElementById('onlDist');
      if (db) db.onclick = function () {
        var i = DISTS.indexOf(DRAG_M);
        setDist(DISTS[(i + 1) % DISTS.length]);
      };
    }
    var last = document.getElementById('onlLast');
    if (last) {
      last.textContent = ONL.last || (ONL.room ? ('racha em andamento · R$ ' + ONL.wager) : '');
    }
  }

  // ================================================================ CÂMERA
  // Plano = pose A -> pose B com easing. Corte seco entre planos (crossfade de
  // posicao le como slide de apresentacao, nao como camera de cinema). No celular
  // afasta tudo, porque o campo de visao util e menor.
  var SHOTS = [
    { n: 'célula', dur: 7.0, ha: 0.9,
      a: { p: [5.35, 1.62, 5.05], t: [0.05, 0.62, 0], fov: 34, roll: -2.1 },
      b: { p: [3.95, 1.15, 4.05], t: [0.35, 0.58, 0], fov: 41, roll: 0.9 } },
    { n: 'frente', dur: 5.4, ha: 1.5,
      a: { p: [3.20, 0.36, 2.15], t: [1.45, 0.48, 0.10], fov: 47, roll: 3.1 },
      b: { p: [4.05, 0.72, 2.95], t: [0.95, 0.55, 0.00], fov: 39, roll: -1.2 } },
    { n: 'roletes', dur: 6.0, ha: 1.2,
      a: { p: [-2.85, 0.40, 2.55], t: [-1.95, 0.44, 0], fov: 45, roll: -2.2 },
      b: { p: [-3.95, 0.78, 3.25], t: [-1.45, 0.40, 0], fov: 37, roll: 1.1 } },
    { n: 'motor', dur: 4.6, ha: 0.7,
      a: { p: [1.35, 3.05, 2.75], t: [1.05, 0.70, 0], fov: 36, roll: 0.6 },
      b: { p: [0.95, 2.35, 2.15], t: [1.05, 0.72, 0], fov: 42, roll: -0.6 } },
    { n: 'escape', dur: 5.2, ha: 1.8,
      a: { p: [-2.90, 0.20, 0.80], t: [-1.90, 0.30, 0.26], fov: 42, roll: 2.0 },
      b: { p: [-2.10, 0.34, 1.35], t: [-1.85, 0.33, 0.18], fov: 35, roll: -1.5 } },
    { n: 'alto', dur: 6.4, ha: 0.8,
      a: { p: [1.25, 4.95, 5.55], t: [0.00, 0.58, 0], fov: 30, roll: -3.2 },
      b: { p: [0.35, 3.55, 4.15], t: [0.10, 0.62, 0], fov: 35, roll: 0.4 } }
  ];
  var CAMF = isMobile ? 1.30 : 1.0;   // afasta no celular

  var camNow = { p: new THREE.Vector3(4.3, 1.75, 4.6), t: new THREE.Vector3(0.2, 0.72, 0), fov: 36, roll: 0 };
  var camShot = 0, camT = 0, camHand = { x: 0, y: 0, z: 0 };

  function easeInOutCubic(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }

  function nextShot() {
    // com o motor berrando, corta para o escape/roletes: a camera reage ao som
    var loud = st.throttle > 0.5 && st.rpm > 3200;
    if (loud && Math.random() < 0.45) return Math.random() < 0.6 ? 4 : 2;
    if (st.xray && Math.random() < 0.5) return 3;
    var n = camShot;
    for (var k = 0; k < 6; k++) {
      n = (n + 1) % SHOTS.length;
      if (n !== camShot) break;
    }
    return n;
  }

  function poseOf(sh, u) {
    var e = easeInOutCubic(clamp(u, 0, 1));
    return {
      p: [lerp(sh.a.p[0], sh.b.p[0], e) * CAMF,
          lerp(sh.a.p[1], sh.b.p[1], e) * (isMobile ? 1.10 : 1),
          lerp(sh.a.p[2], sh.b.p[2], e) * CAMF],
      t: [lerp(sh.a.t[0], sh.b.t[0], e), lerp(sh.a.t[1], sh.b.t[1], e), lerp(sh.a.t[2], sh.b.t[2], e)],
      fov: lerp(sh.a.fov, sh.b.fov, e),
      roll: lerp(sh.a.roll || 0, sh.b.roll || 0, e)
    };
  }

  // A CAMERA DO MOTOR SEGUE O VAO MEDIDO. O plano 'motor' foi escrito para o vao
  // dianteiro (mira em x = 1,05). No 458, que é central-traseiro, ela filmava o
  // capo vazio enquanto o V8 roncava atras dos bancos. Aqui a mira vem do motor.
  function poseMotor(q) {
    if (!motor) return q;
    var mx = motor.position.x;
    var dx = mx - 1.05;                     // distancia que o vao saiu do previsto
    return {
      p: [q.p[0] + dx, q.p[1] + 0.30, q.p[2] * 0.92],
      t: [mx, 0.80, 0],
      fov: q.fov + 3,
      roll: q.roll
    };
  }

  function directorCam(dt, tAcc) {
    camT += dt;
    var sh = SHOTS[camShot];
    if (camT > sh.dur) { camT = 0; camShot = nextShot(); sh = SHOTS[camShot]; }
    var q = poseOf(sh, camT / sh.dur);
    if (sh.n === 'motor') q = poseMotor(q);
    // mao livre: tres senos de frequencias primas, amplitude por plano
    var h = (sh.ha || 1) * (isMobile ? 0.6 : 1);
    camHand.x = (Math.sin(tAcc * 1.31) * 0.6 + Math.sin(tAcc * 3.70) * 0.28 + Math.sin(tAcc * 7.10) * 0.12) * 0.013 * h;
    camHand.y = (Math.sin(tAcc * 1.73) * 0.6 + Math.sin(tAcc * 4.30) * 0.26 + Math.sin(tAcc * 8.30) * 0.10) * 0.011 * h;
    camNow.p.set(q.p[0] + camHand.x, q.p[1] + camHand.y, q.p[2] + camHand.x * 0.5);
    camNow.t.set(q.t[0], q.t[1] + camHand.y * 0.6, q.t[2]);
    camNow.fov = q.fov;
    camNow.roll = q.roll + Math.sin(tAcc * 0.9) * 0.35 * h;
    return camNow;
  }

  function orbitCam() {
    var o = st.orbit;
    var cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
    var tx = 0.05, ty = 0.72, tz = 0;
    return {
      p: new THREE.Vector3(tx + Math.sin(o.yaw) * cp * o.dist, ty + sp * o.dist, tz + Math.cos(o.yaw) * cp * o.dist),
      t: new THREE.Vector3(tx, ty, tz),
      fov: isMobile ? 46 : 40
    };
  }

  if (QS.get('cam')) st.cam = QS.get('cam');
  // Camera nao e ambiente. Onde o carro esta (bancada ou rua) e outra decisao,
  // escolhida no topo da tela. Aqui so o angulo.
  var camBtn = [['auto', 'direção auto'], ['cockpit', 'POV cockpit'], ['célula', 'célula'], ['frente', 'frente'], ['roletes', 'roletes'], ['motor', 'motor'], ['escape', 'escape'], ['livre', 'livre (arraste)']];

  function paintCamChips() {
    if (typeof logEvento === 'function') logEvento('camera', st.cam);
    var box = $('camChips'); box.innerHTML = '';
    camBtn.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = c[1];
      if (st.cam === c[0]) b.className = 'on';
      b.addEventListener('click', function () {
        st.cam = c[0];
        if (c[0] === 'livre') { st.orbit.yaw = 0.7; st.orbit.pitch = 0.28; st.orbit.dist = 5.0; }
        camT = 0;
        if (c[0] !== 'auto' && c[0] !== 'livre') {
          camShot = Math.max(0, SHOTS.findIndex(function (s) { return s.n === c[0]; }));
        }
        paintBrake();
  paintCamChips();
      });
      box.appendChild(b);
    });
  }

  // ================================================================ RAIO-X
  function applyXray(on) {
    st.xray = on ? 1 : 0;
    $('xray').classList.toggle('on', !!on);
    var bodyMats = [];
    carObj.traverse(function (o) {
      if (o.isMesh && (o.material === M.paint || o.material === M.glass)) bodyMats.push(o.material);
    });
    bodyMats.forEach(function (m) {
      m.transparent = true;
      m.opacity = on ? 0.13 : (m === M.glass ? 0.72 : 1);
      m.depthWrite = !on;
      m.needsUpdate = true;
    });
    [M.block, M.alu, M.aluDark, M.black].forEach(function (m) {
      m.transparent = !!on || m.transparent;
      m.opacity = on ? 0.42 : 1;
      m.depthWrite = !on;
      m.needsUpdate = true;
    });
    M.copper.emissiveIntensity = on ? 0.5 : M.copper.emissiveIntensity;
  }

  // ================================================================ UI WIRING
  function openPanel(name) {
    var abriu = false;
    ['prepara', 'escape', 'falhas', 'tanque', 'cam', 'audio'].forEach(function (k) {
      var p = $('p-' + k);
      var on = (k === name) && !p.classList.contains('on');
      p.classList.toggle('on', on);
      p.setAttribute('aria-hidden', on ? 'false' : 'true');
      var btn = document.querySelector('[data-panel="' + k + '"]');
      if (btn) btn.classList.toggle('on', on);
      if (on) abriu = true;
    });
    document.body.classList.toggle('panels-on', abriu);
  }
  function closePanels() {
    ['prepara', 'escape', 'falhas', 'tanque', 'cam', 'audio'].forEach(function (k) {
      $('p-' + k).classList.remove('on');
      $('p-' + k).setAttribute('aria-hidden', 'true');
      var btn = document.querySelector('[data-panel="' + k + '"]');
      if (btn) btn.classList.remove('on');
    });
    document.body.classList.remove('panels-on');
  }
  document.querySelectorAll('#dock [data-panel]').forEach(function (b) {
    b.addEventListener('click', function () { openPanel(b.dataset.panel); });
  });
  // ---- AJUSTE FINO DO POV (por carro): move o interior e o olho juntos
  var POVF = { x: 0, y: 0, z: 0, s: 1, r: 0 };
  function povKey() { return 'pov.' + ((st.car && st.car.id) || 'x'); }
  function loadPovFix() {
    POVF = { x: 0, y: 0, z: 0, s: 1, r: 0 };
    try {
      var j = JSON.parse(localStorage.getItem(povKey()) || '{}');
      if (typeof j.x === 'number') POVF = j;
    } catch (e) {}
    [['x', 'r-povx', 'o-povx'], ['y', 'r-povy', 'o-povy'], ['z', 'r-povz', 'o-povz'],
     ['s', 'r-povs', 'o-povs'], ['r', 'r-povr', 'o-povr']].forEach(function (p2) {
      var el = $(p2[1]); if (el) el.value = POVF[p2[0]];
      var o = $(p2[2]); if (o) o.textContent = (+POVF[p2[0]]).toFixed(2);
    });
    applyPovFix();
  }
  function savePov() {
    try { localStorage.setItem(povKey(), JSON.stringify(POVF)); } catch (e) {}
    gameMsg('POV ' + (POVF.x >= 0 ? '+' : '') + POVF.x.toFixed(2) + ' · altura ' +
      (POVF.y >= 0 ? '+' : '') + POVF.y.toFixed(2), 'ok', 700);
  }
  function applyPovFix() {
    // Se existe interior proprio, move o conjunto com ele. Se NAO existe (o
    // padrao hoje), o ajuste vale para a CAMERA do POV — era por isso que os
    // controles pareciam mortos: eles saiam cedo quando nao havia interior.
    if (GLB.cock && GLB.cockEye) {
      GLB.cock.position.set(GLB.cockEye.x + POVF.x, GLB.cockEye.y + POVF.y, GLB.cockEye.z + POVF.z);
      GLB.cock.scale.setScalar(POVF.s);
      GLB.cock.rotation.z = POVF.r;
    }
    st.povFixDirty = true;
  }
  [['r-povx', 'o-povx', 'x'], ['r-povy', 'o-povy', 'y'], ['r-povz', 'o-povz', 'z'],
   ['r-povs', 'o-povs', 's'], ['r-povr', 'o-povr', 'r']].forEach(function (p3) {
    var el = $(p3[0]);
    if (!el) return;
    el.addEventListener('input', function () {
      POVF[p3[2]] = parseFloat(el.value);
      var o = $(p3[1]); if (o) o.textContent = POVF[p3[2]].toFixed(2);
      applyPovFix();
    });
  });
  var rVib = $('r-vib');
  if (rVib) {
    setVib(parseFloat(rVib.value) || VIB.k, false);
    rVib.addEventListener('input', function () { setVib(parseFloat(rVib.value)); });
  }

  var povR = $('povReset');
  if (povR) povR.addEventListener('click', function () {
    POVF = { x: 0, y: 0, z: 0, s: 1, r: 0 };
    applyPovFix(); savePov();
    [['x', 'r-povx', 'o-povx'], ['y', 'r-povy', 'o-povy'], ['z', 'r-povz', 'o-povz'],
     ['s', 'r-povs', 'o-povs'], ['r', 'r-povr', 'o-povr']].forEach(function (p4) {
      var el = $(p4[1]); if (el) el.value = POVF[p4[0]];
      var o = $(p4[2]); if (o) o.textContent = (+POVF[p4[0]]).toFixed(2);
    });
  });

  var povS = $('povSave');
  if (povS) povS.addEventListener('click', function () {
    try { localStorage.setItem(povKey(), JSON.stringify(POVF)); } catch (e) {}
    gameMsg('POV SALVO PARA ' + ((st.car && st.car.nome) || 'ESTE CARRO'), 'ok', 1600);
  });

  // teto de quadro desde o inicio: 30 fps em todos os niveis
  try { applyPerf(2, true); } catch (eAP) {}

  $('xray').addEventListener('click', function () { applyXray(!st.xray); });

  // ponte para o painel ES: ele so escreve aqui, quem fala com o wasm e o app
  window.JOGO = {
    setThrottle: function (v) { setThrottle(v); },
    throttle: function () { return st.throttle || 0; },
    state: function () { return { rpm: st.rpm, throttle: st.throttle, veh: st.veh, gear: st.gear }; },
    // LOAD SCRIPT do painel: escolher motor na garagem (nao "proximo da fila")
    openGarage: function () { if (window.ESDASH) window.ESDASH.hide(); backToGarage(); },
    // painel esconde a HUD, entao partida e ignicao precisam estar nele
    starter: function () { darPartida(); },
    ignition: function () {
      if (IGN.cranking) return 'cranking';
      if (IGN.on) {
        IGN.on = false;
        try { ES('es_ignition', 'number', ['number'], [0]); } catch (e) {}
        paintIgn();
        if (typeof logEvento === 'function') logEvento('ignicao', 'off');
        return 'off';
      }
      darPartida();
      return 'on';
    },
    running: function () { return !!(IGN.on && st.rpm > 200); },
    // sem gesto do usuario o navegador deixa o AudioContext suspenso: o painel
    // precisa acordar o audio no primeiro clique
    resumeAudio: function () {
      try { if (AUD.ctx && AUD.ctx.state !== 'running') AUD.ctx.resume(); } catch (e) {}
    }
  };

  // ================================================================ PAINEL ES
  // Os botoes do print viram acao de verdade: EXIT volta pra bancada, RELOAD
  // recarrega o motor, LOAD SCRIPT passa pro proximo da frota.
  if (window.ESDASH) {
    window.ESDASH.onExit = function () {
      window.ESDASH.hide(); st.env = 'dyno'; setEnv('dyno');
    };
    window.ESDASH.onReload = function () {
      if (!st.car) { window.ESDASH.msg('nenhum motor carregado'); return; }
      window.ESDASH.msg('recarregando ' + st.car.nome + '...');
      loadCar(st.car).then(function (m) {
        window.ESDASH.msg(m ? ('recarregado · ' + st.car.nome) : ('falhou: ' + (AUD.err || '?')));
      });
    };
    window.ESDASH.setCars(CARS.map(function (c) { return c.id; }), function (id) {
      var car = null;
      for (var i = 0; i < CARS.length; i++) if (CARS[i].id === id) car = CARS[i];
      if (!car) return;
      window.ESDASH.setCars(CARS.map(function (c) { return c.id; }), null, car.id);
      abrirCarro(car);
      window.ESDASH.msg('script: ' + car.node + ' · ' + car.mr);
    }, st.car ? st.car.id : '');
  }
  var envSw = $('envSw');
  if (envSw) {
    [].forEach.call(envSw.children, function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); setEnv(b.dataset.env); });
    });
    try { var ev0 = localStorage.getItem('env'); if (ev0 === 'rua') st.env = 'rua'; } catch (e) {}
  }

  // escape sliders — aplica com freio curto: re-inicializar a cada pixel estala
  function queueApply() {
    clearTimeout(applyTimer);
    applyTimer = setTimeout(function () { applyExhaust(); }, 170);
  }
  [['len', 'len'], ['prim', 'prim'], ['dia', 'dia'], ['flow', 'flowPct'], ['decay', 'decay']].forEach(function (pair) {
    $('r-' + pair[0]).addEventListener('input', function (e) {
      st.exh[pair[1]] = parseFloat(e.target.value);
      paintExhaustOut();
      curPreset = null;
      paintPresets();
      queueApply();
    });
  });

  // preparação
  [['timing', 'r-timing'], ['afr', 'r-afr'], ['cam', 'r-cam']].forEach(function (pair) {
    $(pair[1]).addEventListener('input', function (e) {
      st.tune[pair[0]] = parseFloat(e.target.value);
      paintTune();
      applyTune();
    });
  });

  // carga do freio do dinamômetro
  $('r-brake').addEventListener('input', function (e) {
    st.brake = parseFloat(e.target.value);
    paintBrake();
    if (!st.pulling) ES('es_set_brake', null, ['number'], [st.brake]);
  });

  // falhas
  $('r-mis').addEventListener('input', function (e) {
    st.faults.mis = parseFloat(e.target.value);
    $('o-mis').textContent = Math.round(st.faults.mis * 100) + '%';
    applyMisfire();
  });
  $('r-rev').addEventListener('input', function (e) {
    st.faults.rev = parseFloat(e.target.value);
    $('o-rev').textContent = Math.round(st.faults.rev) + ' rpm';
    if (AUD.mod) ES('es_set_rev_limit', null, ['number'], [st.faults.rev]);
  });
  $('sw-ign').addEventListener('click', function () {
    st.faults.ign = st.faults.ign ? 0 : 1;
    $('sw-ign').classList.toggle('on', !!st.faults.ign);
    if (AUD.mod) ES('es_ignition', null, ['number'], [st.faults.ign]);
    if (st.faults.ign) { setThrottle(st.throttle); }
  });
  $('sw-start').addEventListener('click', function () {
    if (!AUD.mod) return;
    $('sw-start').classList.add('on');
    AUD.mod.ccall('es_starter', null, ['number'], [1]);
    setTimeout(function () { if (AUD.mod) AUD.mod.ccall('es_starter', null, ['number'], [0]); $('sw-start').classList.remove('on'); }, 1200);
  });

  // áudio: três cadeias medidas
  var AUDIO_MODES = [
    ['fone', 'fone / caixa boa'],
    ['notebook', 'falante de notebook'],
    ['celular', 'falante de celular']
  ];
  function setAudioMode(m) {
    AUD.mode = m;
    if (AUD.node) AUD.node.port.postMessage({ type: 'mode', mode: m });
    paintAudioModes();
  }
  function paintAudioModes() {
    var box = $('audioModes');
    if (!box) return;
    box.innerHTML = '';
    AUDIO_MODES.forEach(function (mm) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = mm[1];
      if (AUD.mode === mm[0]) b.className = 'on';
      b.addEventListener('click', function () { setAudioMode(mm[0]); });
      box.appendChild(b);
    });
  }
  $('sw-shake').addEventListener('click', function () { st.shake = !st.shake; $('sw-shake').classList.toggle('on', st.shake); });
  $('sw-cut').addEventListener('click', function () { st.cutFx = !st.cutFx; $('sw-cut').classList.toggle('on', st.cutFx); });

  // ================================================================ CONTROLES DE PONTEIRO
  var pedalEl = $('pedal'), pedalFill = $('pedalFill'), pedalLbl = $('pedalLbl');
  var pedalDrag = false, locked = false;
  // PEDAL: hover graduado + trava no pe.
  //  - mouse em cima da faixa = pe no pedal, na altura do cursor (0-100%).
  //  - sair da faixa = tira o pe (a menos que esteja travado).
  //  - segurar SHIFT (ou clicar FIXAR) trava o pedal onde esta e libera o mouse
  //    para camera, nitro, botoes: o pe fica pisado enquanto a tecla estiver.
  var pedalHold = false;     // Shift pressionado = pe travado
  var pedalHover = false;    // cursor dentro da faixa

  function pedalFromEvent(e) {
    var r = pedalEl.getBoundingClientRect();
    var v = 1 - (e.clientY - r.top) / r.height;
    return clamp(v, 0, 1);
  }
  function paintPedalLock() {
    var on = pedalHold || locked;
    pedalEl.classList.toggle('travado', !!on);
    var ind = $('pedalLock');
    if (ind) ind.style.opacity = on ? '1' : '0';
  }
  pedalEl.addEventListener('pointerenter', function () { pedalHover = true; });
  pedalEl.addEventListener('pointerleave', function () {
    pedalHover = false;
    if (!pedalHold && !locked && !pedalDrag) setThrottle(0);
  });
  // REGRA DO PEDAL (pedido do dono):
  //  - TOQUE CURTO (menos de 0,2 s) = "quero esta forca": o pedal vai para a
  //    altura do dedo e la fica.
  //  - APERTAR E SEGURAR (mais de 0,2 s) = "estou enfiando o pe": o pedal vai
  //    ao fundo e fica pisado enquanto o dedo estiver na tela.
  var PEDAL_HOLD_MS = 200;
  var pedalHoldTimer = null, pedalToFloor = false;
  pedalEl.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    pedalDrag = true; pedalEl.classList.add('grab');
    try { pedalEl.setPointerCapture(e.pointerId); } catch (err) {}
    if (pedalHold || locked) return;
    pedalToFloor = false;
    var valorToque = pedalFromEvent(e);
    if (pedalHoldTimer) { clearTimeout(pedalHoldTimer); pedalHoldTimer = null; }
    // enquanto segura, mantem a forca do toque (o dedo controla a pressao)
    setThrottle(valorToque);
    pedalHoldTimer = setTimeout(function () {
      pedalToFloor = true;
      pedalEl.classList.add('fundo');
      setThrottle(1, true);
      gameMsg('PE NO FUNDO', 'ok', 700);
    }, PEDAL_HOLD_MS);
  });
  pedalEl.addEventListener('pointermove', function (e) {
    if (pedalHold || locked) return;         // pe travado ignora o mouse
    if (!pedalDrag && !pedalHover) return;
    e.preventDefault();
    if (pedalToFloor) return;                // pe no fundo: dedo nao mexe mais
    setThrottle(pedalFromEvent(e));
  });
  function pedalUp(e) {
    if (!pedalDrag) return;
    pedalDrag = false; pedalEl.classList.remove('grab');
    pedalEl.classList.remove('fundo');
    if (pedalHoldTimer) { clearTimeout(pedalHoldTimer); pedalHoldTimer = null; }
    // soltou: se foi toque curto, a pressao fica onde o dedo deixou;
    // se enfiou o pe, sai do fundo mas mantem o que estava
    if (!locked && !pedalHold && !pedalHover && !pedalToFloor) setThrottle(0);
    pedalToFloor = false;
  }
  pedalEl.addEventListener('pointerup', pedalUp);
  pedalEl.addEventListener('pointercancel', pedalUp);
  paintPedalLock();
  $('gearUp').addEventListener('click', function (e) { e.stopPropagation(); gearUp(true); });
  $('gearDn').addEventListener('click', function (e) { e.stopPropagation(); gearDn(true); });
  $('gearBox').addEventListener('click', function (e) { if (e.target.id !== 'gearUp' && e.target.id !== 'gearDn') toggleAuto(); });

  var lockBtn = $('lockSkill');
  if (lockBtn) lockBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if (!LOCK.owned) {
      if (GAME.money < 2000) { gameMsg('SEM DINHEIRO — trava custa R$ 2.000', 'bad', 1500); return; }
      GAME.money -= 2000; LOCK.owned = true; LOCK.lvl = 1;
      gameMsg('TRAVAR O PE comprado — ALT na corrida', 'ok', 1800);
    } else if (LOCK.lvl < LOCK.max) {
      var preco = 1500 + LOCK.lvl * 700;
      if (GAME.money < preco) { gameMsg('SEM DINHEIRO — evolucao custa R$ ' + preco, 'bad', 1500); return; }
      GAME.money -= preco; LOCK.lvl++;
      gameMsg('TRAVA nivel ' + LOCK.lvl + ' — ' + lockTime().toFixed(1) + 's', 'ok', 1600);
    } else {
      gameMsg('TRAVA no maximo', 'warn', 1000);
    }
    paintLockSkill(); paintGame();
  });

  var nitBtn = $('nitroBox');
  if (nitBtn) nitBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    if ((GAME.nitro || 0) > 0) { fireNitro(); paintGame(); return; }
    if (GAME.money < 1200) { gameMsg('SEM DINHEIRO — nitro custa R$ 1.200', 'bad', 1500); return; }
    GAME.money -= 1200; GAME.nitro = (GAME.nitro || 0) + 1;
    gameMsg('NITRO COMPRADO — 1 acionamento', 'ok', 1400);
    paintGame();
  });

  var logB = $('logBtn');
  if (logB) logB.addEventListener('click', function (e) {
    e.stopPropagation();
    if (LOG.on) logBaixar(); else logInicia();
  });

  var tutB = $('tutBtn');
  if (tutB) tutB.addEventListener('click', function (e) { e.stopPropagation(); tutStartMode(); });

  var ignB = $('ignBtn');
  if (ignB) ignB.addEventListener('click', function (e) { e.stopPropagation(); darPartida(); });

  $('lock').addEventListener('click', function () {
    locked = !locked;
    $('lock').classList.toggle('on', locked);
    $('lock').textContent = locked ? 'soltar' : 'fixar';
    paintPedalLock();
    if (!locked && !pedalHold) setThrottle(pedalHover ? st.thrTarget : 0);
  });

  // arrastar na cena = orbit
  var drag = { on: false, x: 0, y: 0 };
  canvas.addEventListener('pointerdown', function (e) {
    drag.on = true; drag.x = e.clientX; drag.y = e.clientY;
    if (st.cam !== 'livre') { st.cam = 'livre'; paintCamChips(); }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag.on) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    st.orbit.yaw -= dx * 0.006;
    st.orbit.pitch = clamp(st.orbit.pitch + dy * 0.004, 0.04, 1.15);
  });
  window.addEventListener('pointerup', function () { drag.on = false; });
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    st.orbit.dist = clamp(st.orbit.dist + e.deltaY * 0.0022, 2.4, 9);
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (st.screen !== 'bench') return;
    // SHIFT = EMBREAGEM: pisa INSTANTANEAMENTE (como na vida real)
    if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      if (!CLT.holding) {
        clutchDown();
        if (!st.__shiftWarn) { st.__shiftWarn = 1; gameMsg('EMBREAGEM PISADA — engate a marcha', 'ok', 1500); }
      }
    }
    // CMD (Mac) = trava o pe onde esta (libera o mouse para camera/nitro)
    if ((e.key === 'Meta' || e.code === 'MetaLeft' || e.code === 'MetaRight' || e.code === 'OSLeft' || e.code === 'OSRight') && !pedalHold) {
      pedalHold = true; paintPedalLock();
      gameMsg('PE TRAVADO em ' + Math.round(st.throttle * 100) + '% — mouse livre', 'ok', 900);
    }
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      if (st.thrMode === 'ritmo') ritPump();
      else setThrottle(1, true);
    }
    // N = nitro (unidade comprada na loja, 1 acionamento por unidade)
    if (e.code === 'KeyN') { e.preventDefault(); fireNitro(); }
    // ALT = habilidade "travar o pe" (comprada, com duracao e recarga)
    if (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault(); tryLockSkill();
    }
    if (e.code === 'ArrowDown') { e.preventDefault(); setThrottle(0); }
    if (e.code === 'KeyX') applyXray(!st.xray);
    // E = sobe marcha, Q = desce (pedido do dono, 12/11). Estava invertido.
    // PageUp/PageDown continuam como atalho secundario.
    if (e.code === 'KeyE' || e.code === 'PageUp') { e.preventDefault(); gearUp(true); }
    if (e.code === 'KeyQ' || e.code === 'PageDown') { e.preventDefault(); gearDn(true); }
    // MARCHAS NO TECLADO NUMERICO: 1..6 engata direto, 0 volta ao neutro
    if (/^Digit[0-6]$/.test(e.code)) {
      e.preventDefault();
      setGearNum(Number(e.code.slice(5)));
    }
    if (e.code === 'Minus' || e.code === 'Equal') {
      e.preventDefault();
      setVib(VIB.k + (e.code === 'Equal' ? 0.1 : -0.1));
      gameMsg('VIBRACAO ' + Math.round(VIB.k * 100) + '%', 'ok', 700);
    }
    if (e.code === 'KeyP') { e.preventDefault(); cicloQualidade(e.shiftKey ? -1 : 1); }
    if (e.code === 'KeyA') toggleAuto();
    if (e.code === 'KeyR') pull();
    if (e.code === 'Escape') {
      if (document.body.classList.contains('panels-on')) { closePanels(); return; }
      backToGarage();
    }
    if (e.code === 'ArrowLeft') st.orbit.yaw -= 0.08;
    if (e.code === 'ArrowRight') st.orbit.yaw += 0.08;
  });
  window.addEventListener('keyup', function (e) {
    if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      clutchUp();
    }
    if ((e.key === 'Meta' || e.code === 'MetaLeft' || e.code === 'MetaRight' || e.code === 'OSLeft' || e.code === 'OSRight') && pedalHold) {
      pedalHold = false; paintPedalLock();
      if (!locked) setThrottle(pedalHover ? st.thrTarget : 0);
    }
    if (e.code === 'Space' || e.code === 'ArrowUp') {
      if (st.thrMode !== 'ritmo' && !locked && !pedalHold) setThrottle(0);
    }
  });
  window.addEventListener('blur', function () {
    pedalDrag = false; pedalHover = false;
    if (!locked && !pedalHold) setThrottle(0);
  });
  // EMBREAGEM (nivel maximo): segurar C e obrigatorio para a marcha entrar
  window.addEventListener('keydown', function (e) {
    if (e.code === 'KeyC' && !locked) { GAME.clutch = true; paintGame(); }
    // OLHAR NO POV: A/D e setas (mao esquerda cobre Q-W-E, A/D ficam no anelar)
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') { COCK.yawT = 0.95; e.preventDefault(); }
    if (e.code === 'KeyD' || e.code === 'ArrowRight') { COCK.yawT = -0.95; e.preventDefault(); }
    if (e.code === 'KeyR') { COCK.back = true; e.preventDefault(); }
    // ajuste fino da posicao do POV: [ e ] empurram o olho pra frente/tras
    // POV: com interior proprio, as teclas mexem o BANCO (frente/tras e altura)
    var temInterior = !!(typeof GLB !== 'undefined' && GLB.cock);
    if (e.code === 'BracketLeft') {
      if (temInterior) { POVF.x = clamp(POVF.x + 0.04, -1.2, 1.2); applyPovFix(); savePov(); }
      else { COCK.depth = clamp(COCK.depth + 0.05, 0.10, 0.95); saveCock(); }
    }
    if (e.code === 'BracketRight') {
      if (temInterior) { POVF.x = clamp(POVF.x - 0.04, -1.2, 1.2); applyPovFix(); savePov(); }
      else { COCK.depth = clamp(COCK.depth - 0.05, 0.10, 0.95); saveCock(); }
    }
    if (e.code === 'Home' || e.code === 'KeyI') {
      if (temInterior) { POVF.y = clamp(POVF.y + 0.03, -0.6, 0.6); applyPovFix(); savePov(); }
      else { COCK.up = clamp((COCK.up || 0) + 0.03, -0.28, 0.30); saveCock(true); }
      e.preventDefault();
    }
    if (e.code === 'End' || e.code === 'KeyK') {
      if (temInterior) { POVF.y = clamp(POVF.y - 0.03, -0.6, 0.6); applyPovFix(); savePov(); }
      else { COCK.up = clamp((COCK.up || 0) - 0.03, -0.28, 0.30); saveCock(true); }
      e.preventDefault();
    }
    // frente/tras pelo teclado: , e . (virgula/ponto) empurram o banco
    if (e.code === 'Comma') { COCK.depth = clamp(COCK.depth - 0.04, 0.10, 0.95); saveCock(); }
    if (e.code === 'Period') { COCK.depth = clamp(COCK.depth + 0.04, 0.10, 0.95); saveCock(); }
  });
  function saveCock(silent) {
    if (!silent) gameMsg('POV ' + Math.round(COCK.depth * 100) + '% dentro', 'ok', 600);
    try {
      localStorage.setItem('cockpit.dist', COCK.depth);
      localStorage.setItem('cockpit.up', COCK.up || 0);
    } catch (e) {}
  }
  window.addEventListener('keyup', function (e) {
    if (['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) COCK.yawT = 0;
    if (e.code === 'KeyR') COCK.back = false;
  });
  // arrastar o mouse no POV tambem olha para os lados
  window.addEventListener('wheel', function (e) {
    if (st.cam !== 'cockpit') return;
    e.preventDefault();
    COCK.depth = clamp(COCK.depth + (e.deltaY > 0 ? 0.04 : -0.04), 0.10, 0.95);
    saveCock();
  }, { passive: false });
  // ARRASTO NO POV: horizontal olha para os lados, vertical sobe/desce a cabeca.
  var cockDragY = null;
  // helper: o ponteiro esta sobre um controle da interface?
  function sobreUI(e) {
    var t = e.target;
    if (!t || !t.closest) return false;
    return !!t.closest('.panel, #top, #hud, #dock, #tutBox, #tutIntro, #visitBar, #garage, input, button, select, textarea, .chip, #perfPill');
  }
  window.addEventListener('mousemove', function (e) {
    if (st.cam !== 'cockpit') return;
    // arrastar um slider/controle NAO pode girar a camera (era o que acontecia
    // no ajuste do POV: o arrasto do mouse em cima do slide virava "olhar")
    if (e.target && e.target.closest && e.target.closest('.panel, #top, #hud, #dock, #tutBox, #tutIntro, input, button, .chip')) return;
    if (!e.buttons) { cockDragY = null; return; }
    COCK.yawT = clamp((e.clientX / window.innerWidth - 0.5) * -3.2, -1.5, 1.5);
    // vertical: cada 260 px de arrasto = 25 cm de altura de cabeca
    if (cockDragY === null) cockDragY = e.clientY;
    var dy = (cockDragY - e.clientY);
    if (Math.abs(dy) > 2) {
      COCK.up = clamp((COCK.up || 0) + dy * 0.00095, -0.28, 0.30);
      cockDragY = e.clientY;
      saveCock(true);
    }
  });
  window.addEventListener('keyup', function (e) {
    if (e.code === 'KeyC') { GAME.clutch = false; paintGame(); }
  });
  $('pedal').addEventListener('keydown', function (e) {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); setThrottle(1); }
    if (e.code === 'ArrowUp') { e.preventDefault(); setThrottle(clamp(st.throttle + 0.1, 0, 1)); }
    if (e.code === 'ArrowDown') { e.preventDefault(); setThrottle(clamp(st.throttle - 0.1, 0, 1)); }
  });

  function wheelRpm() { return st.gear ? st.rpm / (GEARS[st.gear - 1] * FINAL) : 0; }
  function speedKmh() { return (st.wRpm / 60) * 2 * Math.PI * TIRE_R * 3.6; }

  // ================================================================= NITRO
  // Nao e "turbo magico": o acionamento avanca o ponto e enriquece a mistura
  // por 4 s, e o motor SIMULADO responde com mais torque. Gasta uma unidade.
  var NITRO = { t: 0, on: false, base: null, endsAt: 0 };
  function fireNitro() {
    if ((GAME.nitro || 0) <= 0) { gameMsg('SEM NITRO — compre na loja', 'bad', 1400); return; }
    if (NITRO.on) return;
    GAME.nitro--;
    NITRO.on = true; NITRO.t = 4.0; NITRO.endsAt = performance.now() + 4000;
    NITRO.base = { timing: st.timing || 0, afr: st.afr || 12.5 };
    ES('es_set_timing', 'number', ['number'], [clamp((NITRO.base.timing || 0) + 7, -12, 18)]);
    ES('es_set_afr', 'number', ['number'], [11.2]);
    if (typeof fxPop === 'function') fxPop(8, 1.2);
    gameMsg('NITRO', 'ok', 900);
    paintGame();
  }
  function nitroTick(dt) {
    if (!NITRO.on) return;
    NITRO.t = Math.max(0, (NITRO.endsAt - performance.now()) / 1000);
    if (NITRO.t <= 0) {
      NITRO.on = false;
      ES('es_set_timing', 'number', ['number'], [NITRO.base.timing || 0]);
      ES('es_set_afr', 'number', ['number'], [NITRO.base.afr || 12.5]);
      gameMsg('nitro acabou', 'warn', 900);
    }
  }

  function paintGear() {
    $('gearVal').textContent = st.gear ? String(st.gear) : 'N';
    $('gearLbl').textContent = st.auto ? 'marcha auto' : 'marcha';
    $('gearBox').classList.toggle('auto', !!st.auto);
    if (typeof paintGate === 'function') paintGate();
  }
  function shiftTranco(relOld, relNew) {
    // giro do motor depois de engatar = giro do rolete x nova relacao
    if (!(relOld > 0) || st.rpm < 700) { st.shiftAlvo = null; return; }
    st.shiftAlvo = clamp(st.rpm * (relNew / relOld), 750, st.redline * 0.99);
    st.shiftT0 = performance.now();
    if (QS.get('dbg') === '1') console.log('TRANCO rpm=' + st.rpm.toFixed(0) + ' relOld=' + relOld.toFixed(2) +
      ' relNew=' + relNew.toFixed(2) + ' alvo=' + st.shiftAlvo.toFixed(0) + ' gear=' + st.gear);
  }
  function gearUp(manual) {
    if (manual) st.auto = false;
    if (st.gear < 6) {
      if (manual && !gameTryShift(1)) { paintGear(); return; }
      var rO = st.gear > 0 ? GEARS[st.gear - 1] : 0;
      st.gear++; st.shiftAt = performance.now();
      if (typeof logEvento === 'function') logEvento('marcha', '+' + st.gear + ' rpm=' + Math.round(st.rpm) + ' sync=' + JSON.stringify(SYNC.ultimo || {}));
      shiftTranco(rO * FINAL, GEARS[st.gear - 1] * FINAL);
    }
    paintGear();
  }
  function gearDn(manual) {
    if (manual) st.auto = false;
    if (st.gear > 0) {
      if (manual && !gameTryShift(-1)) { paintGear(); return; }
      var rO2 = st.gear > 0 ? GEARS[st.gear - 1] : 0;
      st.gear--; st.shiftAt = performance.now();
      if (typeof logEvento === 'function') logEvento('marcha', '-' + st.gear + ' rpm=' + Math.round(st.rpm));
      shiftTranco(rO2 * FINAL, st.gear > 0 ? GEARS[st.gear - 1] * FINAL : 0);
    }
    paintGear();
  }
  function toggleAuto() { st.auto = !st.auto; paintGear(); }

  // engata direto a marcha pedida (0 = neutro). Manual: passa pela janela do jogo.
  function setGearNum(n) {
    st.auto = false;
    if (n === 0) {
      st.gear = 0; st.shiftAt = performance.now();
      ES('es_set_gear', 'number', ['number'], [0]);
      ES('es_set_clutch', null, ['number'], [0]);
      CLT.lvl = 0; st.clutch = 0; paintGear(); paintClutch();
      return;
    }
    if (n === st.gear) return;
    if (!gameTryShift(n > st.gear ? 1 : -1)) { paintGear(); return; }
    var rO = st.gear > 0 ? GEARS[st.gear - 1] : 0;
    st.gear = n; st.shiftAt = performance.now();
    shiftTranco(rO * FINAL, GEARS[n - 1] * FINAL);
    paintGear(); paintGate();
  }

  // ============================================================== DESENHO DO CAMBIO
  // Cada carro tem o seu: H de 5 ou 6 marchas, grelha vintage (metal com
  // rasgos) para os antigos, sequencial para moto e F1.
  function gateType(car) {
    if (!car) return 'h5';
    if (['shovel', 'busa', 'f1', 'kohler', 'trx'].indexOf(car.id) >= 0) return 'seq';
    if (['c10', 'opala', 'merlin'].indexOf(car.id) >= 0) return 'vintage';
    return (car.cfg && car.cfg.cyl >= 8) ? 'h6' : 'h5';
  }

  function buildGate() {
    var svg = $('gateSvg');
    if (!svg) return;
    var tipo = gateType(st.car);
    var W = 112, H = 104;
    var html = '';
    var n = (tipo === 'seq') ? 6 : (tipo === 'h6' ? 6 : 5);

    if (tipo === 'seq') {
      // moto/F1: alavanca sobe e desce numa linha
      html += '<line class="rail" x1="56" y1="16" x2="56" y2="88"/>';
      for (var i = 0; i < n; i++) {
        var y = 88 - (i * (72 / (n - 1)));
        html += '<circle class="slot" data-g="' + (i + 1) + '" cx="56" cy="' + y.toFixed(1) + '" r="7"/>';
        html += '<text class="num" data-gt="' + (i + 1) + '" x="56" y="' + (y + 3).toFixed(1) + '">' + (i + 1) + '</text>';
      }
      html += '<circle class="slot n" data-g="0" cx="56" cy="8" r="5"/>';
    } else {
      // H pattern: 3 colunas x 2 linhas (5/6) — a ré fica na ultima coluna
      var cols = [24, 56, 88], yTop = 26, yBot = 82;
      cols.forEach(function (x) { html += '<line class="rail" x1="' + x + '" y1="' + yTop + '" x2="' + x + '" y2="' + yBot + '"/>'; });
      html += '<line class="rail" x1="' + cols[0] + '" y1="54" x2="' + cols[2] + '" y2="54"/>';
      var mapa = (n === 6) ? [[1, 2], [3, 4], [5, 6]] : [[1, 2], [3, 4], [5, 0]];
      mapa.forEach(function (par, ci) {
        [0, 1].forEach(function (ri) {
          var g = par[ri];
          var y = ri === 0 ? yTop : yBot;
          var rot = (g === 0) ? 'R' : String(g);
          html += '<circle class="slot' + (g === 0 ? ' n' : '') + '" data-g="' + g + '" cx="' + cols[ci] + '" cy="' + y + '" r="8"/>';
          html += '<text class="num" data-gt="' + g + '" x="' + cols[ci] + '" y="' + (y + 3.2) + '">' + rot + '</text>';
        });
      });
      if (tipo === 'vintage') {
        // moldura de metal com rasgos (cambio de grelha dos antigos)
        html = '<rect class="frame" x="6" y="10" width="100" height="86" rx="6"/>' + html;
      }
    }
    html += '<circle class="slot n" data-g="n" cx="' + (tipo === 'seq' ? 56 : 56) + '" cy="' + (tipo === 'seq' ? 100 : 100) + '" r="0"/>';
    svg.innerHTML = html;
    paintGate();
  }

  function paintGate() {
    var svg = $('gateSvg');
    if (!svg) return;
    var g = st.gear || 0;
    Array.prototype.forEach.call(svg.querySelectorAll('[data-g]'), function (el) {
      var v = el.dataset.g;
      var on = (v === 'n') ? (g === 0) : (String(g) === v);
      el.classList.toggle('on', on);
    });
    Array.prototype.forEach.call(svg.querySelectorAll('[data-gt]'), function (el) {
      var on = String(g) === el.dataset.gt;
      el.classList.toggle('on', on);
    });
  }

  // ================================================================ LOG DE SESSÃO
  // Grava o que acontece enquanto o jogador dirige: fps, ms por quadro, draw
  // calls, triangulos ocultos, rpm, pedal, embreagem, marcha, km/h, custo do
  // bloco de audio, fila, underruns, qualidade, ambiente, camera — mais os
  // EVENTOS (partida, morte, patinada, troca, erro de JS). Serve para eu ver
  // o que aconteceu de verdade na maquina dele, em vez de adivinhar.
  var LOG = {
    on: false, t0: 0, n: 0, max: 14000, buf: [], ev: [],
    fpsMin: 999, fpsSoma: 0, dcSoma: 0, piorFrame: 0, tUlt: 0
  };

  function logInicia() {
    LOG.on = true; LOG.t0 = performance.now(); LOG.n = 0; LOG.buf = []; LOG.ev = [];
    LOG.fpsMin = 999; LOG.fpsSoma = 0; LOG.dcSoma = 0; LOG.piorFrame = 0;
    var b = $('logBtn');
    if (b) { b.textContent = 'logando'; b.classList.add('on'); }
    gameMsg('LOG LIGADO — jogando... (aperte de novo para baixar)', 'ok', 2600);
    logEvento('inicio', 'tutorial=' + (TUT.mode ? 1 : 0) + ' env=' + st.env +
      ' carro=' + ((st.car && st.car.nome) || '-') +
      ' dpr=' + (window.devicePixelRatio || 1).toFixed(2) +
      ' nivel=' + PERF_NOMES[PERF.step] + ' cap=' + PERF.cap +
      ' tela=' + window.innerWidth + 'x' + window.innerHeight +
      ' gpu=' + gpuNome());
    setTimeout(function () {
      logEvento('carro', ((st.car && st.car.nome) || '-') + ' | cam=' + st.cam + ' env=' + st.env +
        ' marcha=' + st.gear + ' rpm=' + Math.round(st.rpm || 0));
    }, 2500);
  }

  function gpuNome() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl');
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var s2 = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/d';
      return String(s2).slice(0, 60);
    } catch (e) { return 'n/d'; }
  }

  function logEvento(tipo, det) {
    if (!LOG.on) return;
    var t = ((performance.now() - LOG.t0) / 1000).toFixed(2);
    LOG.ev.push(t + ' ' + tipo + ' | ' + det);
    if (LOG.ev.length > 4000) LOG.ev.shift();
  }

  function logAmostra(now) {
    if (!LOG.on) return;
    if (now - LOG.tUlt < 100) return;            // 10 amostras por segundo
    var dtF = LOG.tUlt ? now - LOG.tUlt : 100;
    LOG.tUlt = now;
    // PERF.fps vem da contagem real de quadros por segundo (perfTick).
    // Antes eu dividia pelo intervalo de amostragem (100 ms) e todo mundo
    // aparecia com "9 fps" — era o proprio log limitando a medida.
    var fpsInst = PERF.fps || (1000 / Math.max(1, dtF));
    LOG.fpsSoma += fpsInst; LOG.dcSoma += (PERF.calls || 0);
    if (fpsInst < LOG.fpsMin) LOG.fpsMin = fpsInst;
    if (dtF > LOG.piorFrame) LOG.piorFrame = dtF;
    LOG.buf.push([
      ((now - LOG.t0) / 1000).toFixed(2),
      Math.round(fpsInst),
      Math.round(dtF),
      PERF.calls || 0,
      PERF.tris || 0,
      CULL.fora || 0,
      Math.round(st.rpm || 0),
      (st.throttle || 0).toFixed(2),
      (st.clutch || 0).toFixed(2),
      st.gear || 0,
      ((st.veh || 0) * 3.6).toFixed(1),
      Math.round((AUD.msBlock || 0) * 10) / 10,
      AUD.q || 0,
      AUD.underruns || 0,
      PERF.step,
      st.env,
      st.cam,
      (st.spin || 0).toFixed(2),
      (GAME.dmg ? GAME.dmg.cambio : 0),
      (GAME.dmg ? GAME.dmg.motor : 0)
    ].join(';'));
    LOG.n++;
    if (LOG.buf.length > LOG.max) LOG.buf.shift();
  }

  // texto completo do log (usado para baixar E para enviar ao servidor)
  function logTexto() {
    var cab = 'ON-LOG v1 build=' + (window.__BUILD || '?') + ' amostras=' + LOG.buf.length +
      ' eventos=' + LOG.ev.length + '\n' +
      'colunas: t;fps;ms_quadro;draw_calls;triangulos;ocultos;rpm;pedal;embreagem;marcha;kmh;ms_audio;fila;underruns;nivel;ambiente;camera;spin;dano_cambio;dano_motor\n';
    return cab + LOG.ev.join('\n') + '\n--- amostras ---\n' +
      't;fps;ms_quadro;draw_calls;triangulos;ocultos;rpm;pedal;embreagem;marcha;kmh;ms_audio;fila;underruns;nivel;ambiente;camera;spin;dano_cambio;dano_motor\n' +
      LOG.buf.join('\n') + '\n--- resumo ---\n' +
      'fps_min=' + Math.round(LOG.fpsMin) +
      ' pior_quadro_ms=' + Math.round(LOG.piorFrame) +
      ' fps_medio=' + Math.round(LOG.fpsSoma / Math.max(1, LOG.n)) +
      ' dc_medio=' + Math.round(LOG.dcSoma / Math.max(1, LOG.n)) + '\n';
  }

  // ENVIA para o servidor: assim o arquivo cai no disco da bancada e eu leio
  // direto, sem depender do jogador baixar e mandar.
  function logEnvia(final) {
    try {
      var nick = (GAME && GAME.nick ? GAME.nick : 'anon').replace(/[^\w\-]/g, '').slice(0, 20);
      var nome = 'bancada-' + nick + '-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') +
                 (final ? '-final' : '-auto') + '.txt';
      var corpo = logTexto();
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/log?nome=' + encodeURIComponent(nome),
          new Blob([corpo], { type: 'text/plain;charset=utf-8' }));
      } else {
        fetch('/log?nome=' + encodeURIComponent(nome), { method: 'POST', body: corpo });
      }
      LOG.ultimoEnvio = performance.now();
      if (final) gameMsg('LOG ENVIADO PARA O SERVIDOR', 'ok', 2600);
    } catch (e) {}
  }

  function logBaixar() {
    LOG.on = false;
    var b = $('logBtn');
    if (b) { b.textContent = 'log'; b.classList.remove('on'); }
    logEnvia(true);
    var txt = logTexto();
    try {
      var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      var d = new Date();
      a.download = 'bancada-log-' + d.toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.txt';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      gameMsg('LOG BAIXADO (' + LOG.buf.length + ' amostras) — me manda o arquivo', 'ok', 4000);
    } catch (e) { gameMsg('falhou baixar o log: ' + e.message, 'bad', 3000); }
  }

  window.__log = {
    on: logInicia, off: logBaixar,
    info: function () {
      return { amostras: LOG.buf.length, eventos: LOG.ev.length, fpsMin: Math.round(LOG.fpsMin),
               frames: LOG.n, ativo: LOG.on };
    },
    evento: logEvento
  };

  // ============================================================== CULLING
  // O que o desenvolvedor falou e FRUSTUM CULLING: cada objeto tem uma esfera
  // que o envolve; se essa esfera nao cruza o campo de visao da camera, o
  // objeto nao entra no desenho naquele quadro. Barato (uma conta por objeto)
  // e derruba draw call de tudo que esta fora da tela — cidade atras do carro,
  // poste que voce ja passou, casa do outro lado da rua.
  var CULL = { itens: [], fr: new THREE.Frustum(), m: new THREE.Matrix4(), t: 0,
               dentro: 0, fora: 0, longe: 0, ativo: true, alcance: 260 };

  // NEVOEIRO: nao e enfeite, e orcamento de desenho. O que esta no fundo do
  // nevo e invisivel — entao nem precisa ser desenhado. Cada nivel de qualidade
  // paga um alcance menor (mais nevoa), e a noite paga menos ainda.
  // NOITE: mesma pista, luz baixa. Dois ganhos: metade dos props fica fora do
  // alcance (nevo escuro) e a sombra pode cair — e o que faz rodar liso em Mac.
  function aplicaNoite(noite) {
    st.noite = !!noite;
    var k = noite ? 0.32 : 1.0;
    try {
      if (typeof key !== 'undefined' && key) key.intensity = 1.55 * k;
      if (typeof rim !== 'undefined' && rim) rim.intensity = 1.15 * (noite ? 0.5 : 1);
      if (typeof fill !== 'undefined' && fill) fill.intensity = 0.34 * (noite ? 0.4 : 1);
      if (typeof hemi !== 'undefined' && hemi) hemi.intensity = (noite ? 0.22 : 0.55);
      renderer.toneMappingExposure = noite ? 0.42 : 0.64;
      renderer.shadowMap.enabled = !noite && PERF.step < 2;
    } catch (e) {}
    document.body.classList.toggle('noite', !!noite);
  }

  function aplicaNevoa() {
    var nivel = PERF.step;
    var noite = (st.env === 'noite');
    var alcance = [300, 240, 180, 120][nivel] * (noite ? 0.65 : 1);
    CULL.alcance = alcance;
    var cor = noite ? 0x0a0e14 : 0xb9c3cc;
    scene.fog = new THREE.Fog(cor, alcance * 0.35, alcance);
    if (typeof renderer !== 'undefined' && renderer) renderer.setClearColor(cor, 1);
    st.__alcance = alcance;
  }
  window.__nevoa = aplicaNevoa;

  function cullRegistrar(o, raio) {
    if (!o) return;
    if (!o.geometry && !o.isMesh) {
      // grupo: usa a caixa dele
      var b = new THREE.Box3().setFromObject(o);
      if (!isFinite(b.min.x)) return;
      var c = b.getCenter(new THREE.Vector3());
      var r = b.getSize(new THREE.Vector3()).length() / 2;
      CULL.itens.push({ o: o, c: c, r: r * 1.02 });
    } else {
      CULL.itens.push({ o: o, c: null, r: raio || 4 });
    }
    o.frustumCulled = true;
  }

  // recolhe o cenario da rua (postes, predios, faixas) e a bancada
  function cullMontar() {
    CULL.itens.length = 0;
    (RUAW.props || []).forEach(function (o) { cullRegistrar(o); });
    (RUAW.far || []).forEach(function (o) { cullRegistrar(o); });
    (RUAW.lamps || []).forEach(function (o) { cullRegistrar(o); });
    console.log('[cull] ' + CULL.itens.length + ' objetos no teste de campo de visao');
  }

  function cullTick(now) {
    if (!CULL.ativo || !CULL.itens.length) return;
    if (now - CULL.t < 60) return;          // roda ~16x/s, nao todo quadro
    CULL.t = now;
    CULL.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    CULL.fr.setFromProjectionMatrix(CULL.m);
    var dentro = 0, fora = 0;
    for (var i = 0; i < CULL.itens.length; i++) {
      var it = CULL.itens[i];
      var c = it.c;
      if (!c) { it.o.visible = true; dentro++; continue; }
      var s2 = new THREE.Sphere(c, it.r);
      var d2 = camera.position.distanceTo(c);
      // CORTE POR DISTANCIA: passou do alcance do nevo, nao desenha
      if (d2 - it.r > CULL.alcance) { it.o.visible = false; fora++; CULL.longe++; continue; }
      if (CULL.fr.intersectsSphere(s2)) { it.o.visible = true; dentro++; }
      else { it.o.visible = false; fora++; }
    }
    CULL.dentro = dentro; CULL.fora = fora;
  }

  // ============================================================== DESEMPENHO
  // O jogo tem dois relogios: a FISICA/AUDIO (roda no bloco de audio, nao
  // depende do quadro) e o DESENHO 3D (roda no quadro). Limitar o quadro a 30
  // nao deixa a fisica mais leve — ela ja roda no tempo dela —, mas corta
  // metade do trabalho de 3D e devolve o thread principal para o audio, que e
  // de onde vinha o engasgo. Os niveis abaixo mexem no que realmente pesa.
  var PERF = { cap: 60, step: 0, auto: true, fps: 0, msInst: 0, frames: 0, t0: 0, ruim: 0, bom: 0, simples: false };
  var PERF_NOMES = ['ULTRA', 'ALTO', 'MEDIO', 'LEVE'];
  var PERF_CAPS = [30, 30, 30, 30];   // teto unico: 30 fps em todos os niveis

  function applyPerf(step, auto) {
    step = clamp(step, 0, 3);
    PERF.step = step;
    PERF.cap = PERF_CAPS[step];
    if (auto !== undefined) PERF.auto = !!auto;
    if (typeof applyQuality === 'function') applyQuality(step);
    // no nivel mais leve: material leve e sem environment map
    if (step >= 3) simplifyMaterials();
    try { if (typeof aplicaNevoa === 'function') aplicaNevoa(); } catch (e) {}
    paintPerf();
  }

  // CICLO DE QUALIDADE (tecla P e pastilha do HUD).
  // Antes era (step+1)%4 com auto=false: estando em LEVE (3), a tecla pulava para
  // ULTRA (o mais pesado de todos) e DESLIGAVA o automatico. Foi exatamente o que
  // aconteceu no log do dono de 13/11 — 170 s em ULTRA a 18-23 fps com o auto
  // morto. Agora satura no fim da escala e o automatico continua no comando;
  // Shift+P anda para o lado pesado.
  function cicloQualidade(dir) {
    var alvo = clamp(PERF.step + (dir < 0 ? -1 : 1), 0, 3);
    if (alvo === PERF.step) {
      gameMsg('QUALIDADE JA NO TOPO: ' + PERF_NOMES[PERF.step], 'ok', 1200);
      return;
    }
    applyPerf(alvo, true);
    gameMsg('QUALIDADE: ' + PERF_NOMES[PERF.step] + ' · auto ligado', 'ok', 1400);
  }

  // troca material fisico por um barato mantendo a cor (ganho grande em GPU fraca)
  function simplifyMaterials() {
    if (PERF.simples) return;
    PERF.simples = true;
    var cache = new Map();
    scene.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      var out = mats.map(function (m) { return materialBarato(m, cache); });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    scene.environment = null;
    console.log('[perf] materiais simplificados');
  }

  // Um material fisico vira Lambert guardando cor, mapa, opacidade e emissivo.
  function materialBarato(m, cache) {
    if (!m || !m.isMeshStandardMaterial) return m;
    if (cache.has(m)) return cache.get(m);
    var sm = new THREE.MeshLambertMaterial({
      color: m.color ? m.color.clone() : new THREE.Color(0x888888),
      transparent: !!m.transparent, opacity: m.opacity != null ? m.opacity : 1,
      map: m.map || null, side: m.side
    });
    if (m.emissive) { sm.emissive = m.emissive.clone(); sm.emissiveIntensity = m.emissiveIntensity != null ? m.emissiveIntensity : 1; }
    if (m.emissiveMap) sm.emissiveMap = m.emissiveMap;
    cache.set(m, sm);
    return sm;
  }

  // CARRO QUE CHEGA DEPOIS DO NIVEL CAIR PARA LEVE: o simplifyMaterials roda uma
  // vez so (PERF.simples) e o carregador devolvia o carro novo em MeshPhysical —
  // o mais caro de todos — justamente na maquina fraca. Aqui o carro paga o
  // mesmo tratamento na hora em que entra na cena.
  function simplificarCarro(root) {
    if (!root || typeof materialBarato !== 'function') return;
    var cache = new Map();
    root.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      var out = mats.map(function (m) { return materialBarato(m, cache); });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    root.updateMatrixWorld(true);
  }

  var _infoT = 0;
  function infoPerf(now) {
    if (now - _infoT < 900) return;
    _infoT = now;
    if (!renderer || !renderer.info) return;
    PERF.calls = renderer.info.render.calls;
    PERF.tris = renderer.info.render.triangles;
    PERF.culled = CULL.fora;
    paintPerf();
  }

  function paintPerf() {
    var el0 = $('perfPill');
    if (el0 && !el0.__wired) {
      el0.__wired = 1;
      el0.addEventListener('click', function (e) {
        e.stopPropagation();
        cicloQualidade(e.shiftKey ? -1 : 1);
      });
    }
    var el = $('perfPill');
    if (!el) return;
    var extra = ' /' + PERF.cap + (PERF.calls ? ' · ' + PERF.calls + ' dc' : '') +
                (PERF.culled ? ' · ' + PERF.culled + ' ocultos' : '');
    el.textContent = Math.round(PERF.fps) + ' fps · ' + PERF_NOMES[PERF.step] + extra + (PERF.auto ? ' · auto' : '');
    el.classList.toggle('ruim', PERF.fps > 0 && PERF.fps < 40);
  }

  // mede fps e, no modo auto, desce um nivel quando o quadro nao acompanha
  function perfTick(now) {
    if (PERF.tPrev) PERF.msInst = now - PERF.tPrev;
    PERF.tPrev = now;
    PERF.frames++;
    if (!PERF.t0) PERF.t0 = now;
    if (now - PERF.t0 >= 1000) {
      PERF.fps = PERF.frames * 1000 / (now - PERF.t0);
      PERF.frames = 0; PERF.t0 = now;
      paintPerf();
      infoPerf(now);
      if (PERF.auto) {
        if ((PERF.fps < 26 || PERF.msInst > 38) && PERF.step < 3) {
          if (++PERF.ruim >= 2) { PERF.ruim = 0; PERF.bom = 0; applyPerf(PERF.step + 1, true);
            gameMsg('BAIXEI PARA ' + PERF_NOMES[PERF.step] + ' (' + Math.round(PERF.fps) + ' fps)', 'warn', 1600); }
        } else if (PERF.fps > 31 && PERF.msInst < 20 && PERF.step > 0) {
          if (++PERF.bom >= 6) { PERF.bom = 0; PERF.ruim = 0; applyPerf(PERF.step - 1, true); }
        } else { PERF.ruim = 0; PERF.bom = 0; }
      }
    }
  }

  // =============================================================== TUTORIAL
  // Ensina o fluxo inteiro na ordem em que o carro exige: partida, embreagem,
  // marcha, ponto de embreagem, acelerador, troca. Cada passo avanca sozinho
  // quando o jogador FAZ o que ele pede — nao e texto para ler, e botoes.
  var TUT = { i: 0, on: false };
  var TUT_PASSOS = [
    { t: 'LIGUE O MOTOR', d: 'Clique em DAR PARTIDA no cartão do conta-giros. Você vai ouvir o arranque girando o motor.',
      cam: 'frente', ok: function () { return IGN.on; } },
    { t: 'PISE A EMBREAGEM', d: 'Segure SHIFT. O pedal vai a 100% no mesmo instante — ninguém aperta embreagem devagar.',
      cam: 'cockpit', ok: function () { return CLT.lvl > 0.9; } },
    { t: 'ENGATE A 1ª', d: 'Com a embreagem pisada, aperte a tecla 1. O desenho do câmbio mostra a marcha engatada.',
      cam: 'cockpit', ok: function () { return st.gear === 1; } },
    { t: 'SOLTE DEVAGAR (1ª)', d: 'Na primeira marcha o segredo é SOLTAR: devagar, até cruzar a linha âmbar (o PONTO). É aí que o carro vence a inércia e começa a andar.',
      cam: 'cockpit', ok: function () { return st.gear === 1 && CLT.lvl < CLT.ponto; } },
    { t: 'ACELERE', d: 'Espaço (ou o pedal na tela) acelera. No modo RITMO, toque no ritmo que a barra pede.',
      cam: 'auto', ok: function () { return st.throttle > 0.25 || st.rpm > 2000; } },
    { t: 'TROQUE PARA 2ª (sincronia)', d: 'Andando, é tudo junto: pisa o SHIFT, aperta 2 e solta — no mesmo instante. O tempo entre os três é o que separa PERFEITO de LENTO, e é o que ganha racha por milésimos.',
      cam: 'side', ok: function () { return st.gear === 2; } }
  ];

  function tutShow() {
    var b = $('tutBox');
    if (!b) return;
    var p = TUT_PASSOS[TUT.i];
    if (!p) { tutEnd(); return; }
    TUT.on = true;
    if (TUT.mode && p.cam) { try { st.cam = p.cam; } catch (e) {} }
    b.style.display = 'block';
    b.innerHTML =
      '<div class="tt">' + p.t + '</div>' +
      '<div class="td">' + p.d + '</div>' +
      '<div class="tf"><span class="dots">' +
        TUT_PASSOS.map(function (_, i) { return '<i class="' + (i === TUT.i ? 'on' : (i < TUT.i ? 'feito' : '')) + '"></i>'; }).join('') +
      '</span><button id="tutSkip">pular</button></div>';
    var sk = document.getElementById('tutSkip');
    if (sk) sk.onclick = function () { tutEnd(); };
  }

  function tutTick() {
    if (!TUT.on) return;
    var p = TUT_PASSOS[TUT.i];
    if (p && p.ok()) {
      TUT.i++;
      if (TUT.i >= TUT_PASSOS.length) { tutEnd(); return; }
      gameMsg('PASSOU', 'ok', 700);
      tutShow();
    }
  }

  function tutEnd() {
    TUT.on = false;
    TUT.intro = false;
    TUT.mode = false;
    var ib = $('tutIntro'); if (ib) ib.style.display = 'none';
    var b = $('tutBox');
    if (b) b.style.display = 'none';
    try { localStorage.setItem('tutorial', 'ok'); } catch (e) {}
    gameMsg('BOM RACHA', 'ok', 1200);
  }

  // ---------------------------------------------------------------- MODO TUTORIAL
  // Entra num modo proprio: cenario RUA, Ferrari 458 liberada (nao precisa
  // comprar), intro com camera passeando pelo carro e depois os passos.
  TUT.mode = false;
  TUT.camT = 0;
  TUT.intro = false;

  function tutStartMode() {
    var ferrari = null;
    for (var i = 0; i < CARS.length; i++) if (CARS[i].id === 'ferrari') ferrari = CARS[i];
    if (!ferrari) return;
    TUT.mode = true;
    TUT.i = 0;
    try { if (typeof logInicia === 'function' && !LOG.on) logInicia(); } catch (e) {}
    GAME.__tutOwned = true;                 // libera a Ferrari SO no tutorial
    VISITA.car = null; st.visit = false;
    var vb = $('visitBar'); if (vb) vb.style.display = 'none';
    // liga o carro e o ambiente
    enterBench(ferrari);
    setTimeout(function () { setEnv('rua'); }, 900);
    // intro cinematografica
    TUT.intro = true; TUT.camT = 0;
    st.cam = 'livre';
    st.orbit.yaw = 2.35; st.orbit.pitch = 0.38; st.orbit.dist = 7.2;
    var b = $('tutIntro');
    if (b) {
      b.style.display = 'flex';
      b.innerHTML =
        '<div class="card">' +
          '<div class="k">TUTORIAL</div>' +
          '<h2>DIRIGIR DE VERDADE</h2>' +
          '<p>Motor de física, embreagem de verdade e troca de marcha com sincronia. ' +
             'Aqui você aprende na ordem em que o carro exige — e a Ferrari 458 está liberada.</p>' +
          '<ul>' +
            '<li><b>SHIFT</b> = embreagem (pisa na hora, solta no ponto)</li>' +
            '<li><b>1..6</b> = marcha · <b>ESPAÇO</b> = acelerador · <b>CMD</b> = trava o pé</li>' +
            '<li>Trocar de marcha é <b>sincronia</b>: pisar, engatar e soltar juntos</li>' +
          '</ul>' +
          '<button id="tutGo">COMEÇAR</button>' +
        '</div>';
      var go = document.getElementById('tutGo');
      if (go) go.onclick = function () { b.style.display = 'none'; TUT.intro = false; tutShow(); };
    }
    gameMsg('TUTORIAL — FERRARI LIBERADA', 'ok', 2200);
  }

  // camera do tutorial: passeio suave pelo carro enquanto a intro esta aberta
  function tutCamTick(dt) {
    if (!TUT.intro) return;
    TUT.camT += dt;
    var k = TUT.camT;
    st.orbit.yaw = 2.35 - Math.min(1, k / 6) * 1.55;
    st.orbit.pitch = 0.38 - Math.min(1, k / 6) * 0.22;
    st.orbit.dist = 7.2 - Math.min(1, k / 6) * 2.0;
  }

  function tutStart() {
    TUT.i = 0;
    tutShow();
  }

  // ============================================================== IGNICAO
  // Botao na tela: gira o arranque (som de partida), o motor pega e entra em
  // lenta. Motor desligado nao sobe giro — e a primeira coisa que o jogador faz.
  var IGN = { on: false, cranking: false };
  function paintIgn() {
    var b = $('ignBtn');
    if (!b) return;
    b.classList.toggle('girando', IGN.cranking);
    b.classList.toggle('ligado', IGN.on && !IGN.cranking);
    b.textContent = IGN.cranking ? 'dando partida' : (IGN.on ? 'motor ligado' : 'dar partida');
  }

  function darPartida() {
    if (!AUD.mod || IGN.cranking) return;
    if (IGN.on) { gameMsg('O MOTOR JA ESTA LIGADO', 'warn', 1200); return; }
    IGN.cranking = true; paintIgn();
    st.starting = true;
    var mod = AUD.mod;
    // arranque de verdade: o motor eletrico gira o virabrequim e a ignicao pega
    ES('es_ignition', 'number', ['number'], [1]);
    mod.ccall('es_set_throttle', null, ['number'], [0.30]);
    mod.ccall('es_starter', null, ['number'], [1]);
    ES('es_set_brake', null, ['number'], [420]);
    ES('es_set_dyno', 'number', ['number', 'number'], [1, 760]);
    gameMsg('PARTIDA', 'ok', 900);
    setTimeout(function () {
      if (!AUD.mod) return;
      AUD.mod.ccall('es_starter', null, ['number'], [0]);
      IGN.cranking = false; IGN.on = true; st.starting = false;
      ES('es_set_dyno', 'number', ['number', 'number'], [1, 900]);
      ES('es_dyno_soft', 'number', ['number', 'number'], [9, 1.1]);
      setThrottle(0);
      paintIgn();
      $('estado').classList.add('vivo');
      $('estadoTxt').textContent = 'em marcha lenta';
      gameMsg('MOTOR LIGADO', 'ok', 1200);
      if (typeof logEvento === 'function') logEvento('partida', 'rpm=' + Math.round(st.rpm));
    }, 1300);
  }

  function paintBrake() {
    var el = $('brakeVal');
    if (el) el.textContent = Math.round(st.brake) + ' N·m';
    var sl = $('r-brake');
    if (sl && Math.abs(parseFloat(sl.value) - st.brake) > 0.5) sl.value = st.brake;
  }

  function pull() {
    if (!AUD.ready) return;
    st.bins = {}; st.peakT = null; st.peakP = null; st.pullStart = performance.now(); st.pulling = true;
    setThrottle(1);
    if (AUD.mod) AUD.mod.ccall('es_set_dyno', null, ['number', 'number'], [1, 1200]);
    ES('es_set_brake', 'number', ['number'], [0]);
  }

  // faixa de preco -> cenario (1 puxadinho, 2 garagem de rua, 3 showroom)
  function tierOf(car) {
    var p = car.price || 0;
    if (p === 0) return 1;
    if (p <= 30000) return 3 - 1;
    return 3;
  }
  function paintTier(car) {
    var t = String(tierOf(car || st.car || CARS[0]));
    var g = $('garage');
    if (g) g.dataset.tier = t;
    document.body.dataset.tier = t;
  }

  // ================================================================ GARAGEM
  function renderGarage() {
    var box = $('cars');
    box.innerHTML = '';
    var curTier = 0;
    CARS.slice().sort(function (a, b) { return (a.price || 0) - (b.price || 0) || a.nome.localeCompare(b.nome); })
      .forEach(function (car) {
      var b = document.createElement('button');
      b.className = 'car'; b.type = 'button';
      var tem = jaTem(car);
      var escolhaInicial = (!tem && car.price === 0 && (!GAME.owned || GAME.owned.length === 0));
      var lv = xpLevel(GAME.xp || 0);
      var bloqueadoNivel = (car.lvl || 1) > lv;
      var precoEfetivo = car.price === 0 ? 2500 : (car.price || 0);
      var podePagar = (GAME.money || 0) >= precoEfetivo;
      var tagPreco = tem ? '<span class="preco ok">SEU</span>'
        : escolhaInicial ? '<span class="preco free">ESCOLHA GRATIS</span>'
        : car.price === 0 ? '<span class="preco' + (podePagar ? '' : ' nao') + '">R$ 2.500</span>'
        : '<span class="preco' + (podePagar && !bloqueadoNivel ? '' : ' nao') + '">R$ ' +
          precoEfetivo.toLocaleString('pt-BR') + '</span>';
      var tagNivel = bloqueadoNivel ? '<span class="lvlReq">N' + car.lvl + '</span>' : '';
      var tagSem = car.semModelo ? '<span class="semModelo">carroceria em producao</span>' : '';
      var cor = '#' + ('000000' + (car.paint || 0x3a4249).toString(16)).slice(-6);
      b.innerHTML = '<span class="poster" style="--paint:' + cor + '">' +
          '<i></i></span>' +
        '<span class="tipo">' + car.sub + '</span>' +
        '<span class="badge">' + car.badge.replace(/(\d+)/, '<s>$1</s>') + '</span>' +
        '<span class="nome">' + car.nome + '</span>' +
        '<span class="specs"><span><b>' + car.disp + '</b> · ' + car.cfg.cyl + ' cil</span>' +
        '<span>corte <b>' + (car.redline / 1000).toFixed(1) + 'k</b></span></span>' +
        '<span class="meta">' + tagPreco + tagNivel + tagSem + '</span>';
      b.classList.toggle('travado', !tem && !escolhaInicial && (bloqueadoNivel || !podePagar));
      b.addEventListener('mouseenter', function () { previewCar(car); });
      b.addEventListener('focus', function () { previewCar(car); });
      b.addEventListener('click', function () { abrirCarro(car); });
      b.dataset.tier = String(tierOf(car));
      if (curTier !== tierOf(car)) {
        curTier = tierOf(car);
        var head = document.createElement('div');
        head.className = 'carSection';
        head.innerHTML = '<b>' + (curTier === 1 ? 'PUXADINHO' : curTier === 2 ? 'GARAGEM DE RUA' : 'SHOWROOM') +
          '</b><i></i><span>' + (curTier === 1 ? 'comeca aqui' : curTier === 2 ? 'carro de verdade' : 'sonho') + '</span>';
        box.appendChild(head);
      }
      box.appendChild(b);
    });
    paintTier(CARS[0]);
    if (st.screen === 'garage') document.body.classList.add('in-garage');
  }

  var previewed = null;
  function previewCar(car) {
    if (previewed === car.id) return;
    previewed = car.id;
    paintTier(car);
    setMotor(car);
    st.redline = car.redline;
    buildTacho(car);
  }

  // ============================================================ GARAGEM / POSSE
  // owned: carros que o jogador ja tem. Comeca vazio: o primeiro clique num
  // carro inicial de graca vira a escolha dele. Os outros dois iniciais ficam
  // baratos (R$ 2.500) e o resto custa o preco do catalogo.
  function jaTem(car) {
    if (!GAME.owned) GAME.owned = [];
    if (GAME.__tutOwned && car && car.id === 'ferrari') return true;   // tutorial
    return GAME.owned.indexOf(car.id) >= 0;
  }
  // pode entrar agora? dono OU (inicial e o jogador ainda nao escolheu nenhum)
  function owned(car) {
    if (!GAME.owned) GAME.owned = [];
    if (jaTem(car)) return true;
    return (car.price === 0) && GAME.owned.length === 0;
  }
  function saveOwned() {
    try { localStorage.setItem('owned', JSON.stringify(GAME.owned || [])); } catch (e) {}
    saveProfile();
  }
  function loadOwned() {
    try { GAME.owned = JSON.parse(localStorage.getItem('owned') || '[]') || []; } catch (e) { GAME.owned = []; }
  }
  function ehInicial(car) { return car.price === 0; }

  // TESTE PAGO: quem ainda nao tem o carro entra na VISITA — ve, ouve a marcha
  // lenta e pode pagar um teste curto no dinamometro. Acelerar de verdade e
  // so comprando (ou pagando o teste).
  var VISITA = { car: null, paidUntil: 0, fee: 200, secs: 30 };
  function visitando(car) { return VISITA.car === car.id && !jaTem(car); }
  function visitaPaga() { return performance.now() < VISITA.paidUntil; }

  function abrirCarro(car) {
    if (owned(car)) { escolherEEntrar(car); return; }
    // nao tem: entra em modo visita (marcha lenta + teste pago)
    VISITA.car = car.id;
    VISITA.paidUntil = 0;
    escolherEEntrar(car);
    st.visit = true;
    gameMsg('MODO VISITA — so marcha lenta. TESTAR libera acelerar.', 'warn', 2600);
    paintVisitBar();
  }

  function pagarTeste() {
    var car = st.car;
    if (!car || !visitando(car)) return;
    if (visitaPaga()) return;
    if ((GAME.money || 0) < VISITA.fee) {
      gameMsg('TESTE CUSTA R$ ' + VISITA.fee + ' — voce tem R$ ' + (GAME.money || 0), 'bad', 2200); return;
    }
    GAME.money -= VISITA.fee;
    VISITA.paidUntil = performance.now() + VISITA.secs * 1000;
    paintGame();
    gameMsg('TESTE LIBERADO — ' + VISITA.secs + ' s de acelerador', 'ok', 2000);
    paintVisitBar();
  }

  function comprarDaVisita() {
    var car = st.car;
    if (!car || !visitando(car)) return;
    var preco = ehInicial(car) ? 2500 : (car.price || 0);
    if ((GAME.money || 0) < preco) {
      gameMsg('FALTA DINHEIRO — ' + car.nome + ' custa R$ ' + preco.toLocaleString('pt-BR'), 'bad', 2200); return;
    }
    GAME.money -= preco;
    GAME.owned.push(car.id);
    VISITA.car = null; st.visit = false;
    addInvest(preco); addXp(60, 'carro novo: ' + car.nome);
    saveOwned(); paintGame(); paintVisitBar();
    gameMsg(car.nome + ' E SEU — R$ ' + preco.toLocaleString('pt-BR'), 'ok', 2400);
  }

  function paintVisitBar() {
    var bar = $('visitBar');
    if (!bar) return;
    var car = st.car;
    var on = !!(car && visitando(car) && st.screen === 'bench');
    bar.style.display = on ? 'flex' : 'none';
    if (!on) return;
    var paid = visitaPaga();
    var preco = ehInicial(car) ? 2500 : (car.price || 0);
    var restante = paid ? Math.max(0, (VISITA.paidUntil - performance.now()) / 1000) : 0;
    bar.innerHTML =
      '<span style="color:#e9a63e;font-weight:700">MODO VISITA</span>' +
      '<span style="color:#8b939c">' + car.nome + ' nao e seu' +
        (paid ? ' · teste ' + restante.toFixed(0) + 's' : ' · so marcha lenta') + '</span>' +
      '<span style="flex:1"></span>' +
      '<button id="vTest" style="padding:6px 10px;background:rgba(87,224,196,.16);color:#57e0c4;' +
        'border:1px solid rgba(87,224,196,.4);border-radius:2px;font:700 9.5px Race,sans-serif;' +
        'font-style:italic;letter-spacing:.1em;cursor:pointer">' +
        (paid ? 'TESTANDO' : 'TESTAR 30s · R$ ' + VISITA.fee) + '</button>' +
      '<button id="vBuy" style="padding:6px 10px;background:#e9a63e;color:#08090b;border:0;' +
        'border-radius:2px;font:700 9.5px Race,sans-serif;font-style:italic;letter-spacing:.1em;' +
        'cursor:pointer">COMPRAR R$ ' + preco.toLocaleString('pt-BR') + '</button>';
    var vt = document.getElementById('vTest');
    if (vt) vt.onclick = function (e) { e.stopPropagation(); pagarTeste(); };
    var vb = document.getElementById('vBuy');
    if (vb) vb.onclick = function (e) { e.stopPropagation(); comprarDaVisita(); };
  }

  function escolherEEntrar(car) {
    if (ehInicial(car) && (!GAME.owned || GAME.owned.length === 0)) {
      GAME.owned = [car.id]; saveOwned();
      gameMsg('CARRO INICIAL: ' + car.nome, 'ok', 2000);
    }
    enterBench(car);
  }

  function enterBench(car) {
    st.car = car;
    setMotor(car);
    $('carName').textContent = car.nome + (car.semModelo ? ' · carroceria em producao' : ' · motor real');
    $('carSpec').textContent = car.sub + ' · ' + car.disp + ' · ' + car.cfg.cyl + ' cilindros';
    $('garage').classList.add('hidden');
    document.body.classList.remove('in-garage');
    st.screen = 'bench';
    uiGameVisible(true);
    uiTreeVisible(false);
    onlShow(); paintOnl();
    st.bins = {}; st.peakT = null; st.peakP = null;
    st.faults = { ign: 1, mis: 0, rev: car.redline };
    // no modo teste o cambio fica em neutro: com marcha engatada e sem massa na
    // roda, o motor recebe o peso de um carro que nao existe e morre
    // modo massa: comeca em NEUTRO (o servo segura a marcha lenta e o motor sobe
    // livre no acelerador) com cambio automatico ligado — quando o giro chega no
    // corte ele engata 1a e a embreagem acopla a massa. E o solavanco, de verdade.
    if (NO_RENDER) { st.gear = 0; st.auto = MASS; } else { st.gear = 0; st.auto = false; }
    paintGear();
    $('r-mis').value = 0; $('o-mis').textContent = '0%';
    drawChart(cg, chart.width, chart.height, false);
    camT = 0; camShot = 0;
    loadCar(car).then(function () {
      if (!AUD.ready) return;
      $('estado').classList.add('vivo');
      $('estadoTxt').textContent = 'em marcha lenta';
      // motor NASCENDO DESLIGADO: ignicao cortada e servo do dinamometro solto.
      // Sem isto o motor ja aparecia em lenta ao entrar (a bancada segurava 900).
      IGN.on = false; IGN.cranking = false; paintIgn();
      try {
        if (AUD.mod) {
          AUD.mod.ccall('es_ignition', null, ['number'], [0]);
          AUD.mod.ccall('es_set_dyno', null, ['number', 'number'], [0, 0]);
          AUD.mod.ccall('es_set_throttle', null, ['number'], [0]);
        }
      } catch (eIg) {}
      buildGate(); clutchSetup(); paintClutch();
      try {
        if (localStorage.getItem('tutorial') !== 'ok') setTimeout(tutStart, 1200);
      } catch (e) { setTimeout(tutStart, 1200); }
      if (false && AUD.mod) {
        // 1) o dinamômetro gira o motor (é assim que se põe motor em bancada)
        // 2) motor pega e entra em lenta  3) o dinamômetro vira FREIO e o giro
        //    passa a depender do torque contra a inércia
        st.starting = true;
        AUD.mod.ccall('es_set_throttle', null, ['number'], [0.35]);
        ES('es_set_brake', null, ['number'], [420]);           // torque máximo da bancada
        ES('es_set_dyno', 'number', ['number', 'number'], [1, 760]);
        setTimeout(function () {
          if (!AUD.mod) return;
          if (st.rpm < 250) { ES('es_set_dyno', 'number', ['number', 'number'], [1, 900]); return; }
          st.starting = false;
          // entra em regime: acoplamento macio, alvo = lenta, carga = freio
          ES('es_set_dyno', 'number', ['number', 'number'], [1, 900]);
          ES('es_dyno_soft', 'number', ['number', 'number'], [9, 1.1]);
          paintBrake();
          setThrottle(0);
        }, 2200);
      }
    });
  }

  function backToGarage() {
    st.visit = false; VISITA.car = null; VISITA.paidUntil = 0;
    var vb0 = $('visitBar'); if (vb0) vb0.style.display = 'none';
    $('garage').classList.remove('hidden');
    document.body.classList.add('in-garage');
    uiGameVisible(false); uiTreeVisible(false);
    st.screen = 'garage';
    uiGameVisible(false);
    if (locked) { locked = false; $('lock').classList.remove('on'); $('lock').textContent = 'fixar'; }
    setThrottle(0);
    if (AUD.node) AUD.node.port.postMessage({ type: 'flush' });
    if (AUD.mod) AUD.mod.ccall('es_set_dyno', null, ['number', 'number'], [0, 0]);
    st.pulling = false;
    $('estado').classList.remove('vivo');
    $('estadoTxt').textContent = 'parado';
    ['prepara', 'escape', 'falhas', 'tanque', 'cam', 'audio'].forEach(function (k) {
      $('p-' + k).classList.remove('on');
      var btn = document.querySelector('[data-panel="' + k + '"]');
      if (btn) btn.classList.remove('on');
    });
  }
  $('back').addEventListener('click', backToGarage);

  // HUD do jogo: espera o DOM da HUD principal existir
  if (!NO_RENDER) setTimeout(function () { gameHud(); bindDifficulty(); dragHud(); onlHud(); uiGameVisible(false); onlShow(); introModal(); loadProfile(); paintGame(); }, 900);

  // ================================================================ LOOP
  var last = performance.now(), tAcc = 0, lastChart = 0, lastMon = 0;
  var fpsAcc = 0.02, fpsN = 0;

  var _ultimoQuadro = 0;
  function frame(now) {
    // TRAVA DE QUADRO: se ainda nao deu o intervalo de 1/cap, sai fora AGORA —
    // sem atualizar cena, sem mandar comando, sem desenhar. Antes eu so pulava
    // o render e a logica continuava rodando a 60/120 Hz (que e o que o dono
    // viu como "passou de 30 fps"): gastava CPU do mesmo jeito.
    var intervalo = 1000 / (PERF.cap || 30);
    if (now - _ultimoQuadro < intervalo - 1.0) {
      PERF.pulados = (PERF.pulados || 0) + 1;   // quadros descartados pela trava
      requestAnimationFrame(frame);
      return;
    }
    PERF.processados = (PERF.processados || 0) + 1;
    _ultimoQuadro = now;
    perfTick(now);
    if (NO_RENDER) {
      var rawN = (now - last) / 1000;
      var dtN = Math.min(0.05, rawN);
      st.dtFrame = dtN;
      last = now; tAcc += dtN;
      // a roda continua integrando: é dela que sai o alvo de giro
      var relN = st.gear > 0 ? GEARS[st.gear - 1] * FINAL : 1;
      var corteN = Math.min(st.redline * 1.05, (st.faults.rev || st.redline) * 1.05);
      st.wRpm += (st.throttle * (corteN / relN) - st.wRpm) * (1 - Math.exp(-dtN / 0.85));
      // TRAÇO a 150 ms (?dbg=1): rpm, velocidade do carro, marcha, embreagem,
      // inercia do tambor e alvo do dinamometro — para achar o instante exato em
      // que o tambor para de acelerar.
      if (QS.get('dbg') === '1' && (!st.__tr || tAcc - st.__tr > 0.15)) {
        st.__tr = tAcc;
        var trI = -1;
        try { trI = st.mod ? st.mod.ccall('es_get_drum_inertia', 'number', [], []) : -1; } catch (eTr) {}
        console.log('TR ' + tAcc.toFixed(2) + ' rpm=' + Math.round(st.rpm) +
          ' kmh=' + ((st.veh || 0) * 3.6).toFixed(1) + ' M=' + st.gear +
          ' cl=' + (st.clutch || 0).toFixed(3) + ' I=' + trI.toFixed(2) +
          ' thr=' + st.throttle.toFixed(2) + ' ' + (st.__dyno || '-'));
      }
      if (tAcc - lastFuel > 0.25) { lastFuel = tAcc; fuelTick(); }
      if (tAcc - lastDiag > 0.5) {
        lastDiag = tAcc;
        // ---- CONTROLE ADAPTATIVO
        // O custo varia com a maquina (termica, segundo plano). Em vez de um
        // numero fixo, mede a saude da fila a cada 2 s e sobe ou desce um degrau
        // ate achar o mais alto que sustenta. Assim nunca trava e nunca perde
        // timbre que a maquina podia entregar.
        var LAD = [2250, 3000, 3750, 4500, 6000];
        if (!st.__ad) st.__ad = { t: tAcc, u: AUD.underruns, i: LAD.indexOf(st.simFreq || 4500), ok: 0 };
        var AD = st.__ad; if (AD.i < 0) AD.i = 3;
        if (tAcc - AD.t > 2) {
          var dU = AUD.underruns - AD.u;
          var sofre = (AUD.queued < 2 || dU > 4);
          if (sofre && AD.i > 0) {
            AD.i--; AD.ok = 0;
            try { if (st.mod) { st.mod.ccall('es_set_sim_freq', 'number', ['number'], [LAD[AD.i]]); st.simFreq = LAD[AD.i]; } } catch (eAd) {}
          } else if (!sofre && AUD.queued > 4 && dU === 0) {
            AD.ok++;
            if (AD.ok >= 5 && AD.i < LAD.length - 1) {
              AD.i++; AD.ok = 0;
              try { if (st.mod) { st.mod.ccall('es_set_sim_freq', 'number', ['number'], [LAD[AD.i]]); st.simFreq = LAD[AD.i]; } } catch (eAd2) {}
            }
          } else { AD.ok = 0; }
          AD.t = tAcc; AD.u = AUD.underruns;
        }
        var orcN = (BLOCK / 48000) * 1000, msN = AUD.msBlock || 0, rzN = msN / orcN;
        // guarda: se o worker nao fecha o tempo real, volta para o thread principal
        if (WORKER && rzN > 1.05) {
          st.__lento = (st.__lento || 0) + 1;
          if (st.__lento >= 6) {
            try { sessionStorage.setItem('semWorker', '1'); } catch (eSw) {}
            var q2 = location.search.replace(/[?&]w=\d/, '');
            location.search = q2 + (q2 ? '&' : '?') + 'w=0';
          }
        } else if (st.__lento) { st.__lento = 0; }
        $('diag').innerHTML = 'nível <b>' + (AUD.level * 100).toFixed(0) + '%</b> · falhas <b>' + AUD.underruns + '</b>' +
          '<br>motor: <b style="color:' + (rzN > 1 ? '#cc3a2c' : '#57e0c4') + '">' + msN.toFixed(1) + ' ms</b> por bloco de ' + orcN.toFixed(1) + ' ms (' + rzN.toFixed(2) + '×)' +
          (AUD.err ? '<br><b style="color:#cc3a2c">erro: ' + String(AUD.err).slice(0,90) + '</b>' : '') + '<br>real <b>' + (st.veh * 3.6).toFixed(0) + ' km/h</b> · pedal <b>' + Math.round(st.throttle*100) + '%</b> · dyno <b>' + (st.__dyno || '?') + '</b> · fila <b>' + AUD.queued + '</b> · <b>' + (st.simFreq || 0) + ' Hz</b> sim · auto-freio ' + ((st.__au && st.__au.baixou) || 0) + '× · build ' + (window.__BUILD || '?');
      }
      $('rpmVal').innerHTML = Math.round(st.rpm / 10) * 10 + '<u>rpm</u>';
      $('torqueVal').innerHTML = st.torque.toFixed(0) + '<u>kgfm</u>';
      $('powerVal').innerHTML = st.power.toFixed(0) + '<u>cv</u>';
      $('speedVal').innerHTML = Math.round(speedKmh()) + '<u>km/h</u>';
      $('gearVal').textContent = st.gear ? String(st.gear) : 'N';
      requestAnimationFrame(frame);
      return;
    }
    var raw = (now - last) / 1000;
    var dt = Math.min(0.05, raw);
    last = now; tAcc += dt;

    if (Q.level === 'auto' && !AUD.loading) {
      fpsAcc = fpsAcc * 0.9 + Math.min(0.4, raw) * 0.1;   // média móvel
      fpsN++;
      if (fpsN > 40 && fpsAcc > 0.045 && Q.step < 3) { applyQuality(Q.step + 1); fpsN = 0; fpsAcc = 0.02; }
    }

    // O passo da FISICA e o bloco (pushBlock), nao o quadro: aqui so informamos o
    // dt do quadro. Antes existiam dois integradores de roda brigando — no 3D o
    // giro nao subia nada com o pedal no fundo.
    st.dtFrame = dt;
    // vidro: 30% de opacidade normal, 6% no POV (voce olha ATRAVES do para-brisa)
    if (GLB.glassMat) {
      GLB.glassMat.opacity = (st.cam === 'cockpit') ? 0.05 : 0.30;
      GLB.glassMat.side = (st.cam === 'cockpit') ? THREE.BackSide : THREE.DoubleSide;
      GLB.glassMat.depthWrite = false;
    }
    if (GLB.cock) GLB.cock.visible = (st.cam === 'cockpit');
    if (GLB.cockWheel) GLB.cockWheel.rotation.x = (st.angle || 0) * 0.5;
    setRuaMode(st.env !== 'dyno');
    aplicaNoite(st.env === 'noite');
    try { aplicaNevoa(); } catch (e) {}
    if (RUAW.on) updateRuaWorld(dt, Math.abs(st.wRpm || 0) * 2 * Math.PI / 60 * TIRE_R * 3.6);

    var n = clamp(st.rpm / Math.max(800, st.redline), 0, 1.25);
    st.heat += ((n > 0.02 && st.faults.ign ? 0.35 + n * 1.15 : 0) - st.heat) * (1 - Math.exp(-dt / 1.3));
    st.angle += (st.rpm / 60) * Math.PI * 2 * dt;

    // pistões pelo ângulo real
    var th = st.angle, R = 0.125, L = 0.60;
    for (var i = 0; i < refs.pistons.length; i++) {
      var p = refs.pistons[i];
      var phi = th + p.phase;
      var pinY = R * Math.cos(phi - p.a);
      var pinZ = R * Math.sin(phi - p.a);
      var top = pinY + Math.sqrt(Math.max(0.0004, L * L - pinZ * pinZ));
      var y = 0.22 + (top - L);
      p.m.position.set(p.x, y, 0);
      var rod = refs.rods[i].m;
      var a1 = new THREE.Vector3(p.x, pinY, pinZ);
      var b1 = new THREE.Vector3(p.x, y, 0);
      rod.position.copy(a1).add(b1).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(UP, b1.clone().sub(a1).normalize());
      rod.scale.set(1, a1.distanceTo(b1), 1);
    }
    // explosões por cilindro (fases locais)
    var best = -1, bestV = 0;
    for (var c = 0; c < refs.cyls.length; c++) {
      var cy = refs.cyls[c];
      var ang = (th + cy.phase) % (Math.PI * 4);
      // TDC de compressão: perto de 0 no ciclo de 720°
      var d = Math.abs(((ang + Math.PI) % (Math.PI * 4)) - Math.PI);
      var fire = Math.max(0, 1 - d / 0.55);
      var amp = fire * fire * clamp(0.25 + st.heat * 0.9, 0, 1) * (st.xrayT > 0.4 || n > 0.55 ? 1 : 0.25);
      cy.mesh.material.opacity = amp * 0.85;
      cy.mesh.scale.setScalar(0.8 + amp * 0.5);
      if (amp > bestV) { bestV = amp; best = c; }
    }
    if (refs.fly) refs.fly.rotation.x = th;
    if (refs.butterfly) refs.butterfly.rotation.y = -st.throttle * 1.35 + 0.15;

    if (best >= 0 && bestV > 0.15) {
      var bc = refs.cyls[best];
      flashL.position.set(motor.position.x + bc.x * motorScale, motor.position.y + 0.40 * motorScale, 0);
      flashL.intensity = bestV * 3.2;
    } else flashL.intensity *= 0.85;

    M.copper.emissiveIntensity = clamp(st.heat * 0.42, 0, 0.95);
    heatL.intensity = st.heat * 5.0;
    updateFX(dt, tAcc);
    // o motor so aparece quando faz sentido: raio-x ou camera do motor
    if (motor) {
      // o bloco do motor so aparece no raio-x ou na camera do motor, e NUNCA
      // quando nao existe carro na cena (era o "motor gigante no meio da rua").
      // O bloco do motor e um modelo PROCEDURAL de bancada: so aparece no
      // raio-x/na camera do motor, na bancada, e apenas se existe carroceria
      // (sem carro ele ficava pendurado no ar, gigante, no meio da rua).
      var temCarro = !!GLB.cur && !st.semCarroceria;
      motor.visible = temCarro && st.env !== 'rua' && (st.xrayT > 0.25 || st.cam === 'motor');
      // LOD DO CARRO POR CAMERA (medido no ferrari.glb, 358.788 triangulos):
      // de fora esconde o interior (110.688 tri, 31%) — invisivel atras do vidro.
      // O detalhe externo (cromado, grade, lanterna, carbono) NAO e escondido de
      // dentro: no 458 o carbono e o cromado aparecem no cockpit, e cortar isso
      // seria trocar fps por peca faltando na tela do dono.
      // INTERIOR SEMPRE VISIVEL (decisao 14/11). O LOD antigo escondia o interior
      // fora do cockpit: de fora o carro ficava com a cabine VAZIA — o dono olhava
      // pelo vidro e nao via banco nem painel ("ta todo bugado a interna"). O
      // interior tambem era escondido no RAIO-X, que e exatamente quando ele tem
      // de aparecer. Custo real: 113.942 tri a mais por quadro (o corpo do carro
      // sozinho tem 245 mil) — irrelevante numa GPU e inaceitavel como defeito.
      if (GLB.cur && (GLB.interior || GLB.exteriorFino)) {
        if (GLB.__tudoVisivel !== GLB.cur) {
          GLB.__tudoVisivel = GLB.cur;
          (GLB.interior || []).forEach(function (o) { o.visible = true; });
          (GLB.exteriorFino || []).forEach(function (o) { o.visible = true; });
        }
      }
    }
    gameTick(dt);
    dragTick(dt);
    lockTick(dt);
    clutchTick(dt);
    tutTick();
    tutCamTick(dt);
    if (RUAW.on && !CULL.itens.length) { cullMontar(); aplicaNevoa(); }
    cullTick(now);
    logAmostra(now);
    if (LOG.on && now - (LOG.ultimoEnvio || 0) > 30000) logEnvia(false);
    ritTick(dt);
    nitroTick(dt);
    throttleRamp(dt);
    dyno.rollerSpin += (wheelRpm() / 60) * 2 * Math.PI * dt * 0.5;
    dyno.rollers.forEach(function (r) { r.rotation.y = dyno.rollerSpin; });
    // ---- RODAS: giram pela velocidade real do carro (rolete), cada uma no
    // seu proprio eixo. Antes era rotation.x em todas: nas rodas cujo pivo tem
    // rotacao propria isso girava em torno do eixo errado e parecia parada.
    // O CARRO VIBRA: motor em carga sacode a carroceria (o motorista sente, mas
    // a cabeca amortecida quase nao acompanha — por isso a camera mexe pouco).
    if (GLB.cur && st.cam !== 'cockpit') {
      var rpmNv = clamp((st.rpm || 0) / (st.redline || 7500), 0, 1.15);
      var dmgV = ((GAME.dmg.cambio + GAME.dmg.motor) / 200);
      var vib = 0.0012 + rpmNv * rpmNv * 0.0045 + dmgV * 0.012 + (GAME.boxBroken ? 0.016 : 0);
      var hzV = Math.max(4, Math.min(16, ((st.cylcs || st.cyls || 5) * (st.rpm || 0)) / 120));
      var pv = performance.now() / 1000;
      if (!GLB._baseRot) GLB._baseRot = { x: GLB.cur.rotation.x, y: GLB.cur.rotation.y, z: GLB.cur.rotation.z,
                                          py: GLB.cur.position.y };
      GLB.cur.rotation.x = GLB._baseRot.x + Math.sin(pv * 2 * Math.PI * hzV) * vib * 0.35;
      GLB.cur.rotation.z = GLB._baseRot.z + Math.cos(pv * 2 * Math.PI * hzV * 1.13) * vib * 0.45;
      GLB.cur.position.y = GLB._baseRot.py + Math.sin(pv * 2 * Math.PI * hzV * 0.5) * vib;
    } else if (GLB.cur && GLB._baseRot) {
      // POV: carroceria parada em relacao a camera (e assim na vida real —
      // quem treme e a vista, nao o painel)
      GLB.cur.rotation.x = GLB._baseRot.x;
      GLB.cur.rotation.z = GLB._baseRot.z;
      GLB.cur.position.y = GLB._baseRot.py;
    }

    // PATINANDO: a roda passa a girar acima da velocidade do carro
    var spinExtra = 1 + (st.spin || 0) * 2.6;
    var dSpin = (st.wRpm > 0 ? st.wRpm : wheelRpm()) / 60 * 2 * Math.PI * dt * spinExtra;
    if (GLB.gen && GLB.gen.userData && GLB.gen.userData.rodas) {
      GLB.gen.userData.rodas.forEach(function (w) { w.rotateZ(-dSpin); });
    }
    if (GLB.spin && GLB.spin.length) {
      for (var wi = 0; wi < GLB.spin.length; wi++) {
        var wnode = GLB.spin[wi];
        var wax = wnode.userData.spinAxis;
        if (wax) wnode.rotateOnAxis(wax, -dSpin);
        else wnode.rotation.x -= dSpin;
      }
    } else if (GLB.wheels.length) {
      GLB.wheels.forEach(function (w) {
        if (w.userData.spinAxis) w.rotateOnAxis(w.userData.spinAxis, -dSpin);
        else w.rotation.x -= dSpin;
      });
    }
    dyno.fan.rotation.x += dt * (2 + n * 26);
    var vib = n * n * 0.004;
    dyno.straps.forEach(function (s, k) {
      s.position.y = 0.30 + Math.sin(tAcc * 90 + k) * vib;
    });

    // ============================================================ RAIO-X
    // REGRA (dono, 14/11): com o raio-x LIGADO a CARROCERIA fica transparente e o
    // INTERNO (banco, painel, volante, carpete, carbono) continua SOLIDO. Com o
    // raio-x DESLIGADO nada do carro e transparente — nem o banco.
    // O que mudou: antes o ajuste rodava sobre "bodyMats"/"cabinMats", listas que
    // vinham do classificador quebrado (o banco caia no casco e o interior caia no
    // grupo que ia a 3% de opacidade). Agora o casco e o vidro sao listas medidas
    // no proprio modelo (GLB.shellMats) e todo o resto NUNCA e tocado.
    st.xrayT += ((st.xray ? 1 : 0) - st.xrayT) * (1 - Math.exp(-dt / 0.22));
    if (GLB.ready) {
      var xr = st.xrayT * st.xrayT * (3 - 2 * st.xrayT);        // ease suave
      var modoMotor = (st.cam === 'motor');
      var opCasco = 1 - xr * (modoMotor ? 0.92 : 0.86);          // 1 -> 0,14
      GLB.shellMats.forEach(function (m) {
        if (Math.abs(m.opacity - opCasco) > 0.004 || (m.transparent !== (opCasco < 0.995))) {
          m.opacity = opCasco;
          m.transparent = opCasco < 0.995;
          m.depthWrite = opCasco > 0.985;
          m.needsUpdate = true;
        }
      });
      if (GLB.glassMat) {
        var gOp = (st.cam === 'cockpit') ? 0.05 : Math.max(0.04, 0.30 - xr * 0.26);
        GLB.glassMat.opacity = gOp;
      }
      // o interno fica soldado: garante opacidade 1 e fila opaca mesmo se algum
      // material ja tiver vindo transparente do arquivo (era o "banco transparente")
      if (!GLB.__internoOk) {
        GLB.__internoOk = GLB.cur;
        GLB.interiorMats.forEach(function (m) {
          if (m.transparent || m.opacity < 1) { m.transparent = false; m.opacity = 1; m.depthWrite = true; m.needsUpdate = true; }
        });
      }
    }
    post.compMat.uniforms.uXray.value = st.xrayT;

    var pos = dustGeo.attributes.position;
    for (var k2 = 0; k2 < DUST; k2++) {
      var yy = pos.array[k2 * 3 + 1] + dspd[k2] * (0.4 + n * 3.2) * dt * 60 / 60;
      if (yy > 3) yy = -0.3;
      pos.array[k2 * 3 + 1] = yy;
    }
    pos.needsUpdate = true;

    // câmera
    var cam;
    COCK.yaw += (COCK.yawT - COCK.yaw) * (1 - Math.exp(-dt / 0.16));
    if (st.cam === 'cockpit') cam = cockpitCam(dt, tAcc);
    else if (st.env === 'rua') {
      // na rua os angulos de bancada (roletes, escape, celula) nao existem:
      // livre continua livre, o resto usa a camera de rua.
      cam = (st.cam === 'livre') ? orbitCam() : ruaCam(dt, tAcc);
    }
    else if (st.cam === 'auto') cam = directorCam(dt, tAcc);
    else if (st.cam === 'livre') cam = orbitCam();
    else {
      var sh = SHOTS.find(function (s) { return s.n === st.cam; }) || SHOTS[0];
      var qq = poseOf(sh, 0.42);
      if (sh.n === 'motor') qq = poseMotor(qq);
      cam = { p: new THREE.Vector3(qq.p[0], qq.p[1], qq.p[2]),
              t: new THREE.Vector3(qq.t[0], qq.t[1], qq.t[2]), fov: qq.fov, roll: qq.roll };
    }
    var shake = st.shake ? n * n * 0.012 : 0;
    camera.position.set(
      cam.p.x + Math.sin(tAcc * 61) * shake,
      cam.p.y + Math.sin(tAcc * 73) * shake * 0.8,
      cam.p.z + Math.cos(tAcc * 67) * shake
    );
    camera.lookAt(cam.t.x, cam.t.y, cam.t.z);
    if (cam.roll) camera.rotateZ(cam.roll * Math.PI / 180);
    if (Math.abs(camera.fov - cam.fov) > 0.05) { camera.fov = lerp(camera.fov, cam.fov, 0.06); camera.updateProjectionMatrix(); }

    var kmhNow = Math.abs(st.wRpm || 0) * 2 * Math.PI / 60 * TIRE_R * 3.6;
    post.compMat.uniforms.uSpeed.value = (RUAW.on ? 1 : 0.35) * clamp(kmhNow / 210, 0, 1);
    post.compMat.uniforms.uTime.value = tAcc;
    post.compMat.uniforms.uPulse.value = n * 0.22;
    post.compMat.uniforms.uBloom.value = (0.4 + n * 0.42) * Q.bloom;
    post.compMat.uniforms.uFade.value = st.cutFx ? clamp((tAcc - lastCut) * 4, 0, 1) * 0 : 0;

    renderer.setRenderTarget(post.rt);
    // TETO DE QUADRO: se ainda nao chegou a hora do proximo desenho, pula as
    // passadas de render (o que pesa). A fisica/audio seguem no relogio deles.
    if (renderer.info) { renderer.info.autoReset = false; renderer.info.reset(); }
    var podeDesenhar = (now - (PERF.lastDraw || 0)) >= (1000 / PERF.cap) - 1;
    if (podeDesenhar) PERF.lastDraw = now;
    if (podeDesenhar && Q.posprocesso === false) {
      // caminho leve: uma passada so, direto na tela.
      // PRECISO soltar o render target: o quadro anterior deixou o post.rt
      // ligado e o desenho ia para o buffer de fora da tela (tela preta).
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      if (renderer.info) {
        PERF.calls = renderer.info.render.calls;
        PERF.tris = renderer.info.render.triangles;
        PERF.culled = CULL.fora;
      }
    } else if (podeDesenhar) renderer.render(scene, camera);
    if (Q.posprocesso === false) { /* sem pos-processamento */ }
    else post.brightMat.uniforms.tDiffuse.value = post.rt.texture;
    if (Q.posprocesso !== false) renderer.setRenderTarget(post.brt);
    if (podeDesenhar && Q.posprocesso !== false) renderer.render(brightScene, screenCam);
    post.compMat.uniforms.tScene.value = post.rt.texture;
    post.compMat.uniforms.tBloom.value = post.brt.texture;
    renderer.setRenderTarget(null);
    if (podeDesenhar && Q.posprocesso !== false) {
      renderer.render(compScene, screenCam);
      if (renderer.info) {
        PERF.calls = renderer.info.render.calls;      // total do quadro (todas as passadas)
        PERF.tris = renderer.info.render.triangles;
        PERF.culled = CULL.fora;
      }
    }

    // leituras
    $('rpmVal').innerHTML = Math.round(st.rpm / 10) * 10 + '<u>rpm</u>';
    $('torqueVal').innerHTML = st.torque.toFixed(0) + '<u>kgfm</u>';
    $('powerVal').innerHTML = st.power.toFixed(0) + '<u>cv</u>';
    $('speedVal').innerHTML = Math.round(speedKmh()) + '<u>km/h</u>';
    pedalFill.style.height = (st.throttle * 100).toFixed(0) + '%';
    if (pedalLbl) pedalLbl.textContent = Math.round(st.throttle * 100) + '% ped';
    $('torqueVal').classList.toggle('hot', st.torque > 25);
    if (AUD.ready && !st.pulling) {
      var stt;
      if (st.fuel.level <= 0) stt = 'sem combustível';
      else if (st.knock > 0.02) stt = 'detonando';
      else if (!st.faults.ign) stt = 'ignição desligada';
      else if (st.rpm > Math.min(st.redline, st.faults.rev) * 0.95) stt = 'no corte';
      else if (st.rpm > 1400) stt = 'acelerando';
      else stt = 'em marcha lenta';
      if ($('estadoTxt').textContent !== stt) $('estadoTxt').textContent = stt;
    }
    if (needle) needle.setAttribute('transform', 'rotate(' + (90 - angleOf(st.rpm)).toFixed(2) + ' 150 150)');
    if (tachoFill) {
      var frac = clamp(st.rpm / TACH.max, 0, 1);
      tachoFill.setAttribute('d', frac > 0.002 ? arcPath(150, 150, 118, TACH.a0, angleOf(st.rpm)) : '');
    }
    paintShift(st.rpm / Math.max(1000, st.redline));

    if (tAcc - lastChart > 0.14) {
      lastChart = tAcc;
      drawChart(cg, chart.width, chart.height, false);
      if (st.peakT || st.peakP) {
        var t1 = st.peakT ? '<span>torque máx <b>' + st.peakT.t.toFixed(0) + ' kgfm</b> <em>@ ' + Math.round(st.peakT.rpm) + '</em></span>' : '';
        var p1 = st.peakP ? '<span>potência máx <b>' + st.peakP.p.toFixed(0) + ' cv</b> <em>@ ' + Math.round(st.peakP.rpm) + '</em></span>' : '';
        $('pico').innerHTML = t1 + (t1 && p1 ? ' · ' : '') + p1;
      }
    }
    if (tAcc - lastMon > 0.35) { lastMon = tAcc; paintMonitor(); }
    if (tAcc - lastFuel > 0.25) { lastFuel = tAcc; fuelTick(); }

    // diagnóstico de áudio (o que estava "bugado" no celular)
    if (tAcc - lastDiag > 0.5) {
      lastDiag = tAcc;
      $('diag').innerHTML = 'nível <b>' + (AUD.level * 100).toFixed(0) + '%</b> · fila <b>' + AUD.queued +
        '</b> · falhas de buffer <b>' + AUD.underruns + '</b><br>modo: ' + (AUD.mode === 'fone' ? 'faixa cheia (fone)' : AUD.mode === 'notebook' ? 'falante de notebook' : 'falante de celular') +
        '<br>ctx ' + (AUD.ctx ? Math.round(AUD.ctx.sampleRate) + ' Hz' : '—');
    }

    requestAnimationFrame(frame);
  }
  var lastDiag = 0, lastCut = 0, lastFuel = 0;

  // ================================================================ BOOT
  if (NO_RENDER) {
    // ATENCAO: nada de declarar `var cv` aqui. `var` sobe para o escopo da IIFE e
    // sobrescreve a funcao cv(w,h) usada por radialTex/buildSky — indo para a RUA
    // no modo ?t=audio dava "cv is not a function" em setEnv.
    var glCanvasN = document.getElementById('gl');
    if (glCanvasN) { glCanvasN.style.display = 'none'; }
    document.getElementById('vignette').style.display = 'none';
    var av = document.createElement('div');
    av.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:99;' +
      'padding:6px 12px;background:#1a1206;border:1px solid #e9a63e;border-radius:2px;' +
      'font:700 11px Mono,monospace;letter-spacing:.2em;color:#e9a63e;text-transform:uppercase';
    av.textContent = 'modo teste: somente fisica';
    var thb = document.createElement('div');
    thb.textContent = 'segure para acelerar';
    thb.style.cssText = 'position:fixed;right:22px;bottom:16px;z-index:130;' +
      'padding:18px 30px;background:#e9a63e;color:#140f04;border-radius:4px;cursor:pointer;' +
      'font:700 14px Mono,monospace;letter-spacing:.18em;text-transform:uppercase;' +
      'touch-action:none;-webkit-user-select:none;user-select:none;box-shadow:0 6px 20px rgba(0,0,0,.5)';
    function thOn(e) { e.preventDefault(); thb.style.background = '#fff1cf'; setThrottle(1); }
    function thOff(e) { e.preventDefault(); thb.style.background = '#e9a63e'; setThrottle(0); }
    thb.addEventListener('pointerdown', thOn);
    thb.addEventListener('pointerup', thOff);
    thb.addEventListener('pointercancel', thOff);
    thb.addEventListener('pointerleave', thOff);
    document.body.appendChild(thb);
    // escada de qualidade da fisica: o dono escolhe pelo ouvido, com o custo na tela
    var qbar = document.createElement('div');
    qbar.style.cssText = 'position:fixed;right:22px;bottom:76px;z-index:130;display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:46vw';
    [[2250,'leve'],[3000,'médio'],[3750,'padrão'],[4500,'alto'],[6000,'máximo']].forEach(function (q) {
      var bt2 = document.createElement('div');
      bt2.textContent = q[1];
      bt2.style.cssText = 'padding:8px 12px;background:#15171c;border:1px solid #2a2f38;color:#c9cdd4;' +
        'border-radius:3px;cursor:pointer;font:700 11px Mono,monospace;letter-spacing:.14em;text-transform:uppercase';
      bt2.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (!st.mod || !st.mod.ccall) return;
        try { st.mod.ccall('es_set_sim_freq', 'number', ['number'], [q[0]]); st.simFreq = q[0]; } catch (eQ) {}
        if (st.__ad) { st.__ad.i = [2250, 3000, 3750, 4500, 6000].indexOf(q[0]); st.__ad.ok = 0; st.__ad.t = performance.now(); }
        [].forEach.call(qbar.children, function (c2) { c2.style.borderColor = '#2a2f38'; c2.style.color = '#c9cdd4'; });
        bt2.style.borderColor = '#e9a63e'; bt2.style.color = '#e9a63e';
      });
      qbar.appendChild(bt2);
    });
    var qlb = document.createElement('div');
    qlb.textContent = 'física';
    qlb.style.cssText = 'padding:8px 4px 8px 0;color:#6b7280;font:700 10px Mono,monospace;letter-spacing:.16em;text-transform:uppercase';
    qbar.insertBefore(qlb, qbar.firstChild);
    document.body.appendChild(qbar);
    // nunca ficar sem som: qualquer toque retoma o contexto de audio
    document.addEventListener('pointerdown', function () {
      try { if (AUD.ctx && AUD.ctx.state === 'suspended') AUD.ctx.resume(); } catch (eR) {}
    }, true);
    document.addEventListener('pointerdown', function () {
      try { if (AUD.ctx && AUD.ctx.state === 'suspended') AUD.ctx.resume(); } catch (eR) {}
    }, true);
    // no modo teste o pedal precisa de cambio em neutro: com marcha engatada o
    // alvo do giro vem da roda, e a roda esta parada no rolete
    st.gear = 0;
    st.auto = false;   // sem cambio automatico: em neutro o corte de giro aparece
    setTimeout(function () { try { paintGear(); } catch (eG) {} }, 600);
    document.body.appendChild(av);
    applyQuality(3);
  } else applyQuality(Q.level === 'low' ? 3 : 0);
  renderGarage();
  setMotor(CARS[0]);
  st.redline = CARS[0].redline;
  paintCamChips();
  paintPresets();
  paintAudioModes();
  paintGear();
  drawChart(cg, chart.width, chart.height, false);
  paintMonitor();
  requestAnimationFrame(function (t) { last = t; frame(t); });

  setTimeout(function () { var b = $('boot'); if (b) b.classList.add('gone'); }, 2400);
  var bootPct = 0;
  var bootTimer = setInterval(function () {
    bootPct = Math.min(100, bootPct + 14 + Math.random() * 18);
    $('bootBar').style.width = bootPct + '%';
    $('bootPct').textContent = Math.round(bootPct) + '%';
    if (bootPct >= 100) {
      clearInterval(bootTimer);
      setTimeout(function () { $('boot').classList.add('gone'); }, 200);
    }
  }, 130);

  // hooks de teste
  window.__b = {
    st: st, cars: CARS, aud: AUD, refs: function () { return refs; },
    enter: enterBench, back: backToGarage, throttle: setThrottle, pull: pull,
    applyXray: applyXray, preset: choosePreset, exh: applyExhaust,
    fault: function (k, v) {
      st.faults[k] = v;
      if (AUD.mod) {
        if (k === 'mis') AUD.mod.ccall('es_set_misfire', null, ['number'], [v]);
        if (k === 'rev') AUD.mod.ccall('es_set_rev_limit', null, ['number'], [v]);
        if (k === 'ign') AUD.mod.ccall('es_ignition', null, ['number'], [v]);
      }
    },
    cut: function (i, on) { if (AUD.mod) AUD.mod.ccall('es_cut_cylinder', null, ['number', 'number'], [i, on]); },
    cam: function (m) { st.cam = m; camT = 0; },
    gear: function (g, manual) {
      if (g === undefined) return { gear: st.gear, auto: st.auto, kmh: speedKmh(), wheel: wheelRpm() };
      if (g > st.gear) { for (var i = st.gear; i < g; i++) gearUp(manual !== false); }
      else { for (var j = st.gear; j > g; j--) gearDn(manual !== false); }
      return { gear: st.gear, auto: st.auto, kmh: speedKmh(), wheel: wheelRpm() };
    },
    audioMode: function (m) { setAudioMode(m); },
    tune: function (k, v) { st.tune[k] = v; paintTune(); applyTune(); return st.tune; },
    fuel: function (l) { if (l !== undefined) refuel(l); return { level: st.fuel.level, rate: st.fuel.rate, dry: st.fuel.dry }; },
    kg: function () { return ES('es_fuel_burned', 'number'); },
    ready: function () { return AUD.ready; }
  };
})();
