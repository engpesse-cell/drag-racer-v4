/* motor_view.js — motor em RAIO X para o lab.
 *
 * Casca (bloco/cabeçotes) TRANSPARENTE com arestas acesas; o que interessa fica sólido e
 * brilhando por dentro: pistões, bielas, virabrequim e volante. O movimento vem do ângulo real
 * do virabrequim (es_cycle_angle) — geometria biela-manivela, não animação solta.
 *
 *   MotorView.monta(container, { cilindros: 8, bancos: 2, anguloBanco: 45 })
 *   MotorView.atualiza({ rpm, pedal, corte, angulo })
 */
window.MotorView = (function () {
  'use strict';
  var T = null, scene = null, camera = null, renderer = null, raiz = null;
  var pistons = [], rods = [], fly = null, borboleta = null, heatLight = null, glow = null;
  var cfg = { cilindros: 8, bancos: 2, anguloBanco: 45 };
  var R = 0.052, L = 0.150;
  var montado = false, ultimoFrame = 0, anguloMotor = 0, calor = 0;
  var UP = null, MAT = {};

  function mats() {
    // CASCA EM RAIO X: quase invisível, mas com as arestas acesas
    MAT.casca = new T.MeshStandardMaterial({
      color: 0x9fd8ff, metalness: 0.2, roughness: 0.35,
      transparent: true, opacity: 0.10, depthWrite: false, side: T.DoubleSide,
      emissive: 0x1d3a52, emissiveIntensity: 0.9,
    });
    // INTERNO SÓLIDO E BRILHANTE (é o que se vê atravessando a casca)
    MAT.pistao = new T.MeshStandardMaterial({ color: 0xdfe8ef, metalness: 1.0, roughness: 0.18,
      emissive: 0x334455, emissiveIntensity: 0.55 });
    MAT.biela = new T.MeshStandardMaterial({ color: 0xffb457, metalness: 0.95, roughness: 0.25,
      emissive: 0xff7a18, emissiveIntensity: 0.85 });
    MAT.virabrequim = new T.MeshStandardMaterial({ color: 0xffd08a, metalness: 1.0, roughness: 0.2,
      emissive: 0xff8a20, emissiveIntensity: 0.7 });
    MAT.volante = new T.MeshStandardMaterial({ color: 0xcfe4f5, metalness: 1.0, roughness: 0.15,
      emissive: 0x2a4a66, emissiveIntensity: 0.6 });
    MAT.aroCalor = new T.MeshStandardMaterial({ color: 0x2a2f34, metalness: 1, roughness: 0.3,
      emissive: 0xe9a63e, emissiveIntensity: 0.4 });
    MAT.aresta = new T.LineBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.55 });
    MAT.arestaQuente = new T.LineBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.65 });
  }

  function box(w, h, d, m) { return new T.Mesh(new T.BoxGeometry(w, h, d), m); }
  function cyl(rt, rb, h, seg, m) { return new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg), m); }

  // arestas acesas por cima de qualquer sólido (dá a leitura de "desenho técnico" do raio X)
  function comArestas(mesh, material) {
    var e = new T.LineSegments(new T.EdgesGeometry(mesh.geometry, 28), material || MAT.aresta);
    mesh.add(e);
    return mesh;
  }

  function monta(container, opcoes) {
    if (montado) return true;
    T = window.THREE;
    if (!T) return false;
    if (opcoes) for (var k in opcoes) cfg[k] = opcoes[k];
    UP = new T.Vector3(0, 1, 0);
    mats();

    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    container.appendChild(renderer.domElement);

    scene = new T.Scene();
    scene.background = new T.Color(0x05070a);
    scene.fog = new T.FogExp2(0x05070a, 0.45);

    camera = new T.PerspectiveCamera(32, 1, 0.05, 60);
    camera.position.set(1.15, 0.62, 1.42);
    camera.lookAt(0, 0.10, 0);

    var key = new T.DirectionalLight(0xcfe9ff, 1.35); key.position.set(2.2, 3.0, 2.4); scene.add(key);
    var rim = new T.DirectionalLight(0x7fb0d8, 1.6); rim.position.set(-2.6, 1.4, -2.0); scene.add(rim);
    var fill = new T.DirectionalLight(0xbfd2dc, 0.30); fill.position.set(0, 0.6, 3.0); scene.add(fill);
    heatLight = new T.PointLight(0xff7a20, 0.6, 1.4, 2);
    heatLight.position.set(0, -0.16, 0);
    scene.add(heatLight);

    raiz = new T.Group();
    scene.add(raiz);
    construir();
    montado = true;
    redimensiona(container);
    return true;
  }

  function construir() {
    var nCil = cfg.cilindros, porBanco = Math.ceil(nCil / cfg.bancos), passo = 0.115;

    // ---- CASCA: bloco + cabeçotes (transparentes) ----
    var bloco = box(passo * porBanco + 0.10, 0.26, 0.30, MAT.casca);
    bloco.position.y = 0.02;
    comArestas(bloco);
    raiz.add(bloco);

    for (var b = 0; b < cfg.bancos; b++) {
      var sinal = (b === 0 ? 1 : -1);
      var cab = box(passo * porBanco + 0.10, 0.07, 0.12, MAT.casca);
      cab.position.set(0, 0.17, sinal * 0.075);
      cab.rotation.x = sinal * cfg.anguloBanco * Math.PI / 180;
      comArestas(cab);
      raiz.add(cab);
    }
    // cárter em raio X
    var carter = box(passo * porBanco + 0.06, 0.06, 0.20, MAT.casca);
    carter.position.y = -0.14;
    comArestas(carter);
    raiz.add(carter);

    // ---- VIRABREQUIM (sólido, brilhando) ----
    var crank = cyl(0.014, 0.014, passo * porBanco + 0.14, 12, MAT.virabrequim);
    crank.rotation.z = Math.PI / 2;
    var cg = comArestas(crank, MAT.arestaQuente);
    raiz.add(cg);

    // munhões (as manivelas aparecem como discos deslocados)
    for (var c2 = 0; c2 < porBanco; c2++) {
      var xc = (c2 - (porBanco - 1) / 2) * passo;
      var man = cyl(R, R, 0.016, 18, MAT.virabrequim);
      man.rotation.z = Math.PI / 2;
      man.position.x = xc;
      man.userData.manivela = true;
      raiz.add(comArestas(man, MAT.arestaQuente));
      if (!window.__manivelas) window.__manivelas = [];
      window.__manivelas.push({ m: man, x: xc, base: (c2 % 2 ? Math.PI : 0) });
    }

    // ---- VOLANTE ----
    fly = new T.Group();
    var disco = cyl(0.105, 0.105, 0.010, 44, MAT.volante);
    disco.rotation.z = Math.PI / 2;
    fly.add(comArestas(disco));
    var aro = new T.Mesh(new T.TorusGeometry(0.105, 0.005, 8, 48), MAT.aroCalor);
    aro.rotation.y = Math.PI / 2; aro.position.x = 0.008;
    fly.add(aro);
    // dentes: leitura de volante girando
    for (var d2 = 0; d2 < 24; d2++) {
      var ang = d2 / 24 * Math.PI * 2;
      var dente = box(0.008, 0.012, 0.012, MAT.volante);
      dente.position.set(0.004, Math.cos(ang) * 0.112, Math.sin(ang) * 0.112);
      fly.add(dente);
    }
    fly.position.x = -(passo * porBanco + 0.14) / 2 - 0.014;
    raiz.add(fly);

    // ---- BORBOLETA ----
    borboleta = box(0.05, 0.005, 0.05, MAT.pistao);
    borboleta.position.set(0.02, 0.215, 0.0);
    raiz.add(comArestas(borboleta));

    // ---- PISTÕES + BIELAS ----
    var geoPistao = new T.CylinderGeometry(0.031, 0.031, 0.05, 22);
    var geoBiela = new T.CylinderGeometry(0.0075, 0.0075, 1, 10, 1, true);
    for (var i = 0; i < nCil; i++) {
      var banco = i % cfg.bancos;
      var col = Math.floor(i / cfg.bancos);
      var x = (col - (porBanco - 1) / 2) * passo;
      var angBanco = (banco === 0 ? 1 : -1) * cfg.anguloBanco * Math.PI / 180;

      var pistao = new T.Mesh(geoPistao, MAT.pistao);
      comArestas(pistao);
      raiz.add(pistao);

      var biela = new T.Mesh(geoBiela, MAT.biela);
      biela.add(new T.LineSegments(new T.EdgesGeometry(geoBiela, 40), MAT.arestaQuente));
      raiz.add(biela);

      pistons.push({ m: pistao, x: x, fase: (col + banco * 0.5) * (Math.PI * 2 / porBanco), ang: angBanco });
      rods.push({ m: biela });
    }
  }

  function atualiza(est) {
    if (!montado) return;
    var now = performance.now();
    var dt = ultimoFrame ? Math.min(0.05, (now - ultimoFrame) / 1000) : 0.016;
    ultimoFrame = now;

    var rpm = est.rpm || 0, pedal = est.pedal || 0;
    if (typeof est.angulo === 'number' && isFinite(est.angulo) && est.angulo > 0) anguloMotor = est.angulo;
    else anguloMotor += (rpm / 60) * Math.PI * 2 * dt;

    for (var i = 0; i < pistons.length; i++) {
      var p = pistons[i];
      var phi = anguloMotor + p.fase;
      var pinY = R * Math.cos(phi), pinZ = R * Math.sin(phi);
      var top = pinY + Math.sqrt(Math.max(0.0004, L * L - pinZ * pinZ));
      var desl = (top - L);
      var px = p.x, py = 0.05 + desl * Math.cos(p.ang), pz = desl * Math.sin(p.ang);
      p.m.position.set(px, py, pz);
      p.m.rotation.x = p.ang;

      var a1 = new T.Vector3(p.x, pinY * 0.35, pinZ * 0.35);
      var b1 = new T.Vector3(px, py - 0.020, pz);
      var biela = rods[i].m;
      biela.position.copy(a1).add(b1).multiplyScalar(0.5);
      biela.quaternion.setFromUnitVectors(UP, b1.clone().sub(a1).normalize());
      biela.scale.set(1, a1.distanceTo(b1), 1);
    }

    // manivelas acompanham o virabrequim
    var mans = window.__manivelas || [];
    for (var m2 = 0; m2 < mans.length; m2++) {
      var phi2 = anguloMotor + mans[m2].base;
      mans[m2].m.position.y = R * 0.35 * Math.cos(phi2);
      mans[m2].m.position.z = R * 0.35 * Math.sin(phi2);
    }

    if (fly) fly.rotation.x = anguloMotor * 2;
    if (borboleta) borboleta.rotation.z = -pedal * 1.2 + 0.1;

    var alvo = est.corte ? 0.10 : Math.min(1, (rpm / 7000) * 0.8 + pedal * 0.5);
    calor += (alvo - calor) * (1 - Math.exp(-dt / 0.4));
    MAT.biela.emissiveIntensity = 0.55 + calor * 0.9;
    MAT.virabrequim.emissiveIntensity = 0.45 + calor * 0.8;
    MAT.aroCalor.emissiveIntensity = 0.2 + calor * 1.1;
    MAT.casca.emissiveIntensity = 0.55 + calor * 0.7;
    if (heatLight) heatLight.intensity = 0.4 + calor * 1.6;

    // enquadramento: o motor tem de PREENCHER o painel (antes ficava pequeno no meio)
    var orb = 0.55 + Math.sin(now * 0.00011) * 0.18;
    var dist = 0.92 - (rpm / 7000) * 0.06;
    var shake = Math.pow(rpm / 7000, 2) * 0.004;
    camera.position.set(Math.cos(orb) * dist + Math.sin(now * 0.06) * shake,
                        0.34 + Math.sin(now * 0.00021) * 0.015 + Math.sin(now * 0.07) * shake,
                        Math.sin(orb) * dist + Math.cos(now * 0.05) * shake);
    camera.lookAt(0, 0.05, 0);

    renderer.render(scene, camera);
  }

  function redimensiona(container) {
    if (!renderer) return;
    var w = container.clientWidth || 320, h = container.clientHeight || 240;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  return { monta: monta, atualiza: atualiza, redimensiona: redimensiona,
           get montado() { return montado; } };
})();
