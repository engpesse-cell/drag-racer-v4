// cenario.js — o MAPA NOVO (Rota 66 / deserto) aplicado à pista de arrancada.
//
// PORTE DIRETO do cenário que existia no modo moto (moto-v4.js, linhas 88-392):
//   * céu HDR CC0 de verdade (env/ceu.hdr) + PMREM  -> reflexo e sombra coerentes
//   * tone mapping ACES + exposição (sem isso o cromado estoura e a cena fica lavada)
//   * areia com grão, morros e mesas (buttes) ao longe
//   * beira de estrada instanciada: mourão, arame, poste telefônico, cacto,
//     tufo de mato seco, pilha de pneu, placa ROUTE 66   (1 draw call por peça)
//   * TRÂNSITO: carros andando na pista (o jogador alcança e desvia com A/D)
//   * efeitos: poeira levantada pelo pneu em alta, marcas de pneu, farol do trânsito
//
// Regra da casa: nada de blur/glow. Só contraste, textura e luz.
//
// API:
//   Cenario.aplica(scene, renderer, opts)   -> monta o mundo (idempotente)
//   Cenario.transito(scene, opts)           -> carros na pista (async, GLBs leves)
//   Cenario.atualiza(dt, x, zJog)           -> recicla beira, move trânsito, poeira
//   Cenario.colide(x, z, larg)              -> devolve o carro de trânsito atingido ou null
//   Cenario.pecas()                         -> diag {beira, transito, hdr}

window.Cenario = (function () {
  var T = THREE;
  var S = {
    on: false, sc: null, rd: null,
    beira: [], pistas: [], transito: [], modelos: {}, carregando: false,
    poeira: [], poeiraAtiva: false, ultimaPoeira: 0, hdr: 0, ceuTex: null,
    // RUA LIVRE (21/11): chao, morros e mesas guardados para o deserto nao acabar
    morros: [], mesas: []
  };
  var SPAN = 360;      // comprimento de uma volta da beira
  var X0 = -70;        // onde a beira começa

  // ---------------------------------------------------------------- texturas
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
    // MEDIDO 21/11 08:12: sem encoding sRGB o three (r14x) le' o canvas como LINEAR e a
    // areia #b08e5c renderizava em RGB (242,238,229) — branca. E' a mesma regra do
    // ambientes.js:24. Agora a cor chega na tela com o tan certo.
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(60, 16);
    return t;
  }
  function texPlaca66() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 192;
    var g = c.getContext('2d');
    g.fillStyle = '#e8e2d0'; g.fillRect(0, 0, 256, 192);
    g.strokeStyle = '#1e2a20'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 182);
    g.fillStyle = '#1e2a20'; g.font = 'bold 58px Georgia, serif'; g.textAlign = 'center';
    g.fillText('ROUTE', 128, 82);
    g.font = 'bold 74px Georgia, serif'; g.fillText('66', 128, 158);
    var tp = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tp.encoding = T.sRGBEncoding;
    return tp;
  }
  function texPoeira() {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    var rad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    rad.addColorStop(0, 'rgba(224,205,170,.85)');
    rad.addColorStop(0.55, 'rgba(206,184,146,.35)');
    rad.addColorStop(1, 'rgba(206,184,146,0)');
    g.fillStyle = rad; g.fillRect(0, 0, 64, 64);
    var tq = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tq.encoding = T.sRGBEncoding;
    return tq;
  }

  // ---------------------------------------------------------------- instancing
  function instancia(scene, geo, mat, n) {
    var m = new T.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }
  function criaInst(scene, geo, mat, n, passo, gerar, slots) {
    var m = instancia(scene, geo, mat, n);
    var item = { m: m, n: n, passo: passo, span: passo * (slots || n), dados: [], ini: [] };
    var o = new T.Object3D();
    for (var i = 0; i < n; i++) {
      var d = gerar(i, n);
      item.dados.push(d);
      item.ini.push({ x: d.x, z: d.z });
      o.position.set(d.x, d.y || 0, d.z);
      o.rotation.set(0, d.ry || 0, 0);
      var s = d.s || 1; o.scale.set(s, s, s);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    S.beira.push(item);
    return item;
  }

  // ---------------------------------------------------------------- aplica mundo
  function aplica(scene, renderer, opts) {
    if (S.on) return S.diag;
    opts = opts || {};
    S.on = true; S.sc = scene; S.rd = renderer;

    // ---- céu: deserto ao meio-dia. Névoa na cor do horizonte, senão o
    // asfalto some no fim da reta (medido no print de 21/11 do modo nublado).
    scene.background = new T.Color(0xdcc096);
    scene.fog = new T.Fog(0xdcc096, 120, 720);
    scene.fog.near = 120; scene.fog.far = 720;

    // ---- tone mapping: a pista já vem com ACES ligado pelo jogo; aqui só
    // corrigimos a exposição para o sol do deserto (céu claro estoura o padrão).
    if (renderer) {
      if ('toneMapping' in renderer) {
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.92;
      }
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
    }

    // ---- env map procedural (metal sem ambiente renderiza PRETO)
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
      var pm = new T.PMREMGenerator(renderer);
      scene.environment = pm.fromEquirectangular(tC).texture;
      if ('environmentIntensity' in scene) scene.environmentIntensity = 0.85;
      pm.dispose(); tC.dispose();
    } catch (e) { console.warn('[cenario] env', e); }

    // ---- HDR CC0 de verdade (fallback acima fica se falhar)
    if (window.HDRENV && renderer) {
      try {
        HDRENV.carrega('env/ceu.hdr', function (texH) {
          try {
            var pmH = new T.PMREMGenerator(renderer);
            var alvo = pmH.fromEquirectangular(texH);
            scene.environment = alvo.texture;
            if ('environmentIntensity' in scene) scene.environmentIntensity = 0.45;
            pmH.dispose();
            scene.background = texH;
            S.ceuTex = texH;
            scene.fog.color.setHex(0xc9d2d4);
            scene.fog.near = 150; scene.fog.far = 760;
            S.hdr = 1;
            console.log('[cenario] HDR ok');
          } catch (e2) { S.hdr = 0; console.warn('[cenario] pmrem hdr', e2); }
        }, function () { S.hdr = 0; console.warn('[cenario] hdr falhou'); });
      } catch (eH) { S.hdr = 0; }
    }

    // ---- chão de areia em volta da pista (o vazio escuro virava "papel de parede")
    var chao = new T.Mesh(new T.PlaneGeometry(1400, 400),
      new T.MeshStandardMaterial({ map: texAreia(), roughness: 1 }));
    chao.rotation.x = -Math.PI / 2;
    // MEDIDO 21/11 08:00 (print final_paisagem.png): a areia ficava em y=-0,05 e o
    // pista.js pinta as areas externas em y=-0,04 (0x171a1c) por cima dela — o deserto
    // so' aparecia depois de 150 m, ja' comido pela nevoa: areia medida em RGB
    // (175,179,179), cinza, contra o tan (176,142,92) da textura. Agora a areia fica
    // ACIMA das areas externas e ABAIXO do asfalto (y=0), entao ela e' o chao do lado
    // da pista e o asfalto continua em cima.
    chao.position.set(400, -0.03, -40);
    chao.receiveShadow = true;
    chao.userData.cenario = 'areia';
    scene.add(chao);
    S.chao = chao;

    // ---- morros + mesas (horizonte, estático)
    var matMorro = new T.MeshStandardMaterial({ color: 0x8d7150, roughness: 1 });
    for (var k = 0; k < 16; k++) {
      var mh = new T.Mesh(new T.ConeGeometry(26 + (k % 4) * 9, 15 + (k % 3) * 7, 5), matMorro);
      mh.position.set(-100 + k * 90, 0, -160 - (k % 3) * 30);
      scene.add(mh);
      S.morros.push(mh);
    }
    var matMesa = new T.MeshStandardMaterial({ color: 0x9c7d55, roughness: 1 });
    for (var q = 0; q < 10; q++) {
      var alt = 26 + (q % 4) * 17, rr = 30 + (q % 3) * 22;
      var t2 = new T.Mesh(new T.CylinderGeometry(rr * 0.72, rr, alt, 6, 1), matMesa);
      t2.position.set(-160 + q * 150, alt / 2 - 2, -260 - (q % 3) * 40);
      scene.add(t2);
      S.mesas.push(t2);
    }

    // ---- beira de estrada instanciada (1 draw por peça)
    var matMadeira = new T.MeshStandardMaterial({ color: 0x6b4f33, roughness: 0.95 });
    var matArame = new T.MeshStandardMaterial({ color: 0xb9b2a1, roughness: 0.7, metalness: 0.15 });
    var matCacto = new T.MeshStandardMaterial({ color: 0x4f6b46, roughness: 0.9 });
    var matMato = new T.MeshStandardMaterial({ color: 0x8f7c4e, roughness: 1 });
    var matPneu = new T.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.95 });

    // mourões de cerca dos dois lados (80 peças, 1 draw)
    criaInst(scene, new T.CylinderGeometry(0.07, 0.09, 1.35, 5), matMadeira, 80, 6, function (i, n) {
      var lado = i < n / 2 ? -1 : 1, k2 = i % (n / 2);
      return { x: X0 + k2 * 6, y: 0.67, z: lado > 0 ? 12.2 : -15.6 };
    }, 40);
    // postes telefônicos de madeira
    criaInst(scene, new T.CylinderGeometry(0.14, 0.19, 8.6, 6), matMadeira, 8, 55, function (i) {
      return { x: X0 + i * 55, y: 4.3, z: -16.8 };
    });
    criaInst(scene, new T.BoxGeometry(0.12, 0.12, 2.0), matMadeira, 8, 55, function (i) {
      return { x: X0 + i * 55, y: 7.9, z: -16.8 };
    });
    // cactos saguaro (tronco + braços)
    criaInst(scene, new T.CylinderGeometry(0.26, 0.32, 3.4, 7), matCacto, 8, 48, function (i) {
      return { x: X0 + i * 48, y: 1.7, z: (i % 2 ? -1 : 1) * (20 + (i % 3) * 6), ry: i * 0.4 };
    });
    criaInst(scene, new T.CylinderGeometry(0.15, 0.18, 1.15, 6), matCacto, 16, 48, function (i) {
      var kk = Math.floor(i / 2), br = i % 2;
      return { x: X0 + kk * 48, y: 1.75 + br * 0.55, z: (kk % 2 ? -1 : 1) * (20 + (kk % 3) * 6) + (br ? 0.42 : -0.42), ry: kk * 0.4 };
    }, 8);
    // tufos de mato seco
    criaInst(scene, new T.ConeGeometry(0.35, 0.55, 5), matMato, 40, 7, function (i) {
      return { x: X0 + i * 7, y: 0.26, z: (i % 2 ? 1 : -1) * (10.6 + (i % 4) * 0.9), ry: i };
    });
    // pilhas de pneu velho
    criaInst(scene, new T.TorusGeometry(0.42, 0.17, 6, 10), matPneu, 12, 84, function (i) {
      var kk = Math.floor(i / 3), qq = i % 3;
      return { x: X0 + kk * 84, y: 0.17 + qq * 0.34, z: -18.4, ry: Math.PI / 2 };
    });
    // fios da cerca (3 finos, senão vira faixa preta contínua)
    [-15.6, 12.2].forEach(function (zc) {
      for (var wi = 0; wi < 3; wi++) {
        var fio = new T.Mesh(new T.BoxGeometry(SPAN, 0.014, 0.014), matArame);
        fio.position.set(X0 + SPAN / 2, 0.62 + wi * 0.26, zc);
        scene.add(fio);
      }
    });
    // placas ROUTE 66
    var matPlaca = new T.MeshStandardMaterial({ map: texPlaca66(), roughness: 0.8, side: T.DoubleSide });
    for (var pl = 0; pl < 5; pl++) {
      var gp = new T.Group();
      var face = new T.Mesh(new T.PlaneGeometry(1.66, 1.24), matPlaca);
      face.rotation.y = Math.PI / 2; face.position.set(0.06, 2.1, 0); gp.add(face);
      var h2 = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 1.5, 5), matMadeira);
      h2.position.y = 0.75; gp.add(h2);
      gp.position.set(X0 + pl * 220, 0, 13.8);
      scene.add(gp);
      S.pistas.push(gp);
    }

    // ---- luz de deserto: sol alto quente, contraste firme
    var hemi = new T.HemisphereLight(0xffe9c9, 0x8a6a44, 0.55);
    hemi.userData.cenario = 'luz';
    scene.add(hemi);
    var sol = new T.DirectionalLight(0xfff0d4, 1.5);
    sol.position.set(-60, 90, 40);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.bias = -0.0009;
    sol.shadow.normalBias = 0.02;
    var d = 22;
    sol.shadow.camera.left = -d; sol.shadow.camera.right = d;
    sol.shadow.camera.top = d; sol.shadow.camera.bottom = -d;
    sol.shadow.camera.near = 1; sol.shadow.camera.far = 220;
    sol.shadow.camera.updateProjectionMatrix();
    sol.userData.cenario = 'sol';
    S.sol = sol; S.alvoSol = new T.Object3D();
    S.hemi = hemi;
    scene.add(S.alvoSol);
    scene.add(sol);
    sol.target = S.alvoSol;

    S.diag = { beira: S.beira.length, transito: 0, hdr: S.hdr };
    console.log('[cenario] deserto aplicado · pecas beira ' + S.beira.length);
    return S.diag;
  }

  // ---------------------------------------------------------------- trânsito
  // Carros de rua na faixa do jogador, andando devagar. A moto/carro alcança
  // e precisa desviar com A/D — é o que dá função ao volante na reta.
  var CARROS = [
    { url: 'sedan-sports.glb', vel: 20, cor: 0xb8bec6 },
    { url: 'hatchback-sports.glb', vel: 17, cor: 0x8f2f28 },
    { url: 'suv-luxury.glb', vel: 22, cor: 0x2d3a44 }
  ];
  function transito(scene, opts) {
    opts = opts || {};
    if (S.carregando || S.transito.length) return;
    if (!window.THREE || !THREE.GLTFLoader && !window.GLTFLoader) return;
    S.carregando = true;
    var loader = new (window.GLTFLoader || THREE.GLTFLoader)();
    var n = 0, total = CARROS.length;
    CARROS.forEach(function (cfg, idx) {
      loader.load('/models/' + cfg.url, function (gltf) {
        S.modelos[idx] = gltf.scene;
        n++;
        console.log('[cenario] transito modelo ' + cfg.url + ' ok');
        if (n === total) montaTransito(scene, opts);
      }, undefined, function (e) { console.warn('[cenario] transito falhou ' + cfg.url, e); n++; if (n === total) montaTransito(scene, opts); });
    });
  }
  function montaTransito(scene, opts) {
    S.carregando = false;
    var zJog = (opts.zJog === undefined ? 0 : opts.zJog);
    var N = opts.n || 4;
    for (var i = 0; i < N; i++) {
      var idx = i % CARROS.length;
      var src = S.modelos[idx];
      var g = new T.Group();
      if (src) {
        var m = src.clone(true);
        // escala: comprimento alvo 4,4 m (medido no bbox, sem chutar)
        var bx = new T.Box3().setFromObject(m);
        var sz = bx.getSize(new T.Vector3());
        var comp = Math.max(sz.x, sz.z);
        if (comp > 0.01) { var k = 4.4 / comp; m.scale.setScalar(k); }
        bx.setFromObject(m); m.position.y -= bx.min.y;
        g.add(m);
      } else {
        var box = new T.Mesh(new T.BoxGeometry(4.4, 1.5, 1.9),
          new T.MeshStandardMaterial({ color: CARROS[idx].cor, roughness: 0.4, metalness: 0.4 }));
        box.position.y = 0.75; box.castShadow = true; g.add(box);
      }
      var x0 = 150 + i * 190 + Math.random() * 40;
      g.position.set(x0, 0, zJog + (i % 2 ? 1.6 : -1.6) * 0.35);
      g.rotation.y = Math.PI / 2;      // frente para +X
      scene.add(g);
      S.transito.push({ g: g, vel: CARROS[idx].vel + Math.random() * 4, x: x0, z: zJog, idx: idx });
    }
    S.diag.transito = S.transito.length;
    console.log('[cenario] transito na pista: ' + S.transito.length + ' carros');
  }

  // ---------------------------------------------------------------- efeitos
  function poeira(scene) {
    if (S.poeiraAtiva) return;
    S.poeiraAtiva = true;
    var tex = texPoeira();
    for (var i = 0; i < 24; i++) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
      s.scale.set(1.2, 1.2, 1);
      s.visible = false;
      s.userData.vida = 0;
      scene.add(s);
      S.poeira.push(s);
    }
    S.poeiraTex = tex;
  }
  function soltaPoeira(x, z, forca) {
    if (!S.poeiraAtiva) return;
    for (var i = 0; i < S.poeira.length; i++) {
      var s = S.poeira[i];
      if (s.userData.vida > 0) continue;
      s.position.set(x + (Math.random() - 0.5) * 0.8, 0.25, z + (Math.random() - 0.5) * 1.2);
      s.userData.vida = 0.65 + Math.random() * 0.35;
      s.userData.vy = 0.5 + Math.random() * 0.8;
      s.userData.vx = -2 - Math.random() * forca;
      s.visible = true;
      s.material.opacity = 0.55;
      s.scale.setScalar(0.8 + Math.random() * 0.9);
      return;
    }
  }

  // ---------------------------------------------------------------- tick
  var ultSol = 0;
  function atualiza(dt, x, z) {
    if (!S.on) return;
    // beira: o que passou da câmera volta para a frente (estrada infinita)
    var volta = 0;
    for (var i = 0; i < S.beira.length; i++) {
      var it = S.beira[i], o = new T.Object3D(), mudou = false;
      for (var j = 0; j < it.n; j++) {
        var d = it.dados[j];
        if (d.x < x - 90) { d.x += it.span; mudou = true; }
        if (mudou) {
          o.position.set(d.x, d.y || 0, d.z);
          o.rotation.set(0, d.ry || 0, 0);
          var sc = d.s || 1; o.scale.set(sc, sc, sc);
          o.updateMatrix(); it.m.setMatrixAt(j, o.matrix);
        }
      }
      if (mudou) { it.m.instanceMatrix.needsUpdate = true; volta++; }
    }
    // RUA LIVRE (21/11): o deserto nao acaba.
    // A areia e' uma chapa de 1.400 m e os morros/mesas sao estaticos: no modo livre
    // (sem meta) o carro sai do mundo depois de ~1 km. A areia anda com o carro em
    // saltos de UM periodo da textura (1.400/60 = 23,33 m) — mesma fase, desenho
    // parado no mundo; morros e mesas voltam para a frente quando ficam para tras.
    if (S.chao) {
      var perAreia = 1400 / 60;
      var kAreia = Math.round(x / perAreia) * perAreia;
      S.chao.position.x = 400 + kAreia;
    }
    for (var mi = 0; mi < S.morros.length; mi++) {
      if (S.morros[mi].position.x < x - 300) S.morros[mi].position.x += 16 * 90;
    }
    for (var si = 0; si < S.mesas.length; si++) {
      if (S.mesas[si].position.x < x - 400) S.mesas[si].position.x += 10 * 150;
    }
    // sombra anda junto com o jogador (mapa de 44 m de lado)
    if (S.sol) {
      S.alvoSol.position.set(x + 20, 0, z || 0);
      S.sol.position.set(x - 40, 90, 40);
      S.sol.target.updateMatrixWorld();
    }
    // trânsito
    for (var k = 0; k < S.transito.length; k++) {
      var t = S.transito[k];
      t.x += t.vel * dt;
      if (t.x < x - 60) t.x += 900;        // recicla muito à frente
      t.g.position.x = t.x;
    }
    // poeira
    for (var p = 0; p < S.poeira.length; p++) {
      var sp = S.poeira[p];
      if (sp.userData.vida <= 0) continue;
      sp.userData.vida -= dt;
      sp.position.x += sp.userData.vx * dt;
      sp.position.y += sp.userData.vy * dt;
      sp.userData.vy *= 0.96;
      sp.material.opacity = Math.max(0, sp.userData.vida * 0.6);
      sp.scale.multiplyScalar(1 + dt * 1.4);
      if (sp.userData.vida <= 0) { sp.visible = false; sp.material.opacity = 0; }
    }
    return volta;
  }

  // colisão simples: caixa em x/z contra cada carro de trânsito
  function colide(x, z, larg) {
    for (var i = 0; i < S.transito.length; i++) {
      var t = S.transito[i];
      if (Math.abs(t.x - x) < 2.4 && Math.abs(t.g.position.z - z) < (larg || 0.9)) return t;
    }
    return null;
  }

  function pecas() {
    return { on: S.on, beira: S.beira.length, transito: S.transito.length, hdr: S.hdr, poeira: S.poeira.length, leve: !!S.leve };
  }

  // MODO LEVE (21/11 — QA e celular fraco): esconde o que custa quadro.
  // Medido no headless: cenario completo = 1 fps (software); leve = 30+.
  function leve(on) {
    S.leve = !!on;
    var i;
    for (i = 0; i < S.beira.length; i++) {
      if (S.beira[i] && S.beira[i].mesh) S.beira[i].mesh.visible = !S.leve;
    }
    for (i = 0; i < S.transito.length; i++) {
      if (S.transito[i] && S.transito[i].g) S.transito[i].g.visible = !S.leve;
    }
    for (i = 0; i < S.poeira.length; i++) S.poeira[i].visible = !S.leve;
    return { leve: S.leve, beira: S.beira.length, transito: S.transito.length };
  }

  // ---------------------------------------------------------------- pistas
  // A escolha de pista do fluxo (fluxo-largada.js) tem de MUDAR a cena, não só o
  // rótulo do card. Três presets reais — deserto ao meio-dia, aeroporto à noite,
  // litoral no fim de tarde — mexendo em céu/neblina, sol, luz de ambiente e chão.
  var PISTAS = {
    rota66:    { fog: 0xc9d2d4, near: 150, far: 760, hemi: 0xffe9c9, hemiI: 0.55,
                 sol: 0xfff0d4, solI: 1.50, chao: 0xffffff, expo: 1.00, pos: [-60, 90, 40] },
    aeroporto: { fog: 0x0d1219, near: 90,  far: 560, hemi: 0x27364a, hemiI: 0.42,
                 sol: 0x9fc0e8, solI: 1.15, chao: 0x3a4048, expo: 1.15, pos: [-30, 70, 30] },
    litoral:   { fog: 0xe8b98b, near: 140, far: 820, hemi: 0xffd9b0, hemiI: 0.70,
                 sol: 0xffb070, solI: 1.90, chao: 0xfff2df, expo: 1.05, pos: [-160, 34, 60] }
  };
  function pista(id) {
    var p = PISTAS[id] || PISTAS.rota66;
    var nome = PISTAS[id] ? id : 'rota66';
    if (S.sc && S.sc.fog) { S.sc.fog.color.setHex(p.fog); S.sc.fog.near = p.near; S.sc.fog.far = p.far; }
    if (S.hemi) { S.hemi.color.setHex(p.hemi); S.hemi.intensity = p.hemiI; }
    if (S.sol) {
      S.sol.color.setHex(p.sol); S.sol.intensity = p.solI;
      S.sol.position.set(p.pos[0], p.pos[1], p.pos[2]);
    }
    if (S.chao && S.chao.material && S.chao.material.color) S.chao.material.color.setHex(p.chao);
    if (S.rd) S.rd.toneMappingExposure = p.expo;
    S.pistaId = nome;
    console.log('[cenario] pista ' + nome);
    return nome;
  }

  return { aplica: aplica, transito: transito, atualiza: atualiza, colide: colide, pecas: pecas, leve: leve, poeira: poeira, soltaPoeira: soltaPoeira, pista: pista };
})();
