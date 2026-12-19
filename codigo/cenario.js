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

// ORDEM LIVRE (21/11): o jogo puxa o 3D sob demanda (carrega-jogo.js). Este arquivo pode
// chegar antes do three.min.js — nesse caso espera o THREE aparecer e só então se define.
// defCenario() é idempotente (__pronto): carregar duas vezes não monta dois mundos.
function defCenario() {
if (window.Cenario && window.Cenario.__pronto) return;
window.Cenario = (function () {
  var T = THREE;
  var S = {
    on: false, sc: null, rd: null,
    beira: [], pistas: [], transito: [], modelos: {}, carregando: false,
    poeira: [], poeiraAtiva: false, ultimaPoeira: 0, hdr: 0, ceuTex: null,
    // RUA LIVRE (21/11): chao, morros e mesas guardados para o deserto nao acabar
    morros: [], mesas: [],
    // C1 (21/11): as 4 peças que só a ROTA 66 tem. MEDIDO 21/11 16:0x — separadas em
    // DOIS grupos porque não têm o mesmo alcance: remendo/junta são verdade de qualquer
    // asfalto (estrada remendada é genérica); cascalho e mourão de ombreira branca são
    // deserto (mourão a 5 m numa praia lê como cerca de estacionamento).
    c1: [], c1Piso: [], c1Ombro: [], c1On: true,
    flagsEleitos: { piso: true, ombro: true }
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

  // ---------------------------------------------------------------- C1: texturas
  // ACOSTAMENTO DE CASCALHO (palco 21/11). Uma peça = 12 m x 3,95 m. No canvas o topo é o
  // lado do ASFALTO (corte reto) e o pé é a OMBREIRA, ondulada por senos de período inteiro
  // (2, 5 e 9 ciclos na largura) — por isso emenda peça com peça sem degrau.
  // Todo desenho é OPACO: o material usa alphaTest (cutout), então alpha parcial seria
  // descartado e a ombreira ficaria "comida".
  function texCascalho() {
    var W = 512, H = 192;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    function borda(x) {
      var t = x / W * Math.PI * 2;
      return 126 + 15 * Math.sin(t * 2) + 9 * Math.sin(t * 5 + 1.3) + 5 * Math.sin(t * 9 + 2.7);
    }
    g.save();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0);
    for (var x = W; x >= 0; x -= 4) g.lineTo(x, borda(x));
    g.closePath(); g.clip();
    // cascalho socado junto ao asfalto, solto e claro no fim da ombreira
    var grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#6f6552'); grd.addColorStop(0.26, '#948871');
    grd.addColorStop(0.7, '#a89b81'); grd.addColorStop(1, '#93866b');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // pedrisco: 2.600 seixos com brilho e sombra
    for (var i = 0; i < 2600; i++) {
      var px = Math.random() * W, py = Math.random() * H;
      var r = 0.6 + Math.random() * 2.2, v = Math.random();
      g.fillStyle = v > 0.74 ? '#cec5b2' : v > 0.42 ? '#968c78' : '#60584a';
      g.beginPath(); g.ellipse(px, py, r, r * 0.72, Math.random() * 3, 0, 7); g.fill();
    }
    // graxa e poeira na junta com o asfalto + faixa clara de desgaste
    g.fillStyle = '#4a453a'; g.fillRect(0, 0, W, 13);
    g.fillStyle = 'rgba(255,248,230,1)'; g.globalAlpha = 0.16; g.fillRect(0, 13, W, 9); g.globalAlpha = 1;
    // torrões soltos: a ombreira nunca é fita
    for (var b = 0; b < 120; b++) {
      var bx = Math.random() * W, by = borda(bx) - Math.random() * 26;
      g.fillStyle = 'rgb(' + (92 + Math.random() * 44 | 0) + ',' + (82 + Math.random() * 34 | 0) + ',62)';
      g.beginPath(); g.ellipse(bx, by, 1.4 + Math.random() * 3.6, 1 + Math.random() * 2.2, 0, 0, 7); g.fill();
    }
    g.restore();
    var t = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  }
  // REMENDO: chapa de asfalto novo com costura de piche — o desenho que faz o asfalto
  // parecer usado (não um plano pintado). Contorno irregular gerado por senos.
  function texRemendo() {
    var W = 256, H = 176;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    var cx = W / 2, cy = H / 2, pts = [], N = 26;
    for (var i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2;
      var rr = 0.80 + 0.13 * Math.sin(a * 3 + 0.7) + 0.07 * Math.sin(a * 7 + 2.1);
      pts.push([cx + Math.cos(a) * W * 0.46 * rr, cy + Math.sin(a) * H * 0.46 * rr]);
    }
    function caminho() {
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (var k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]);
      g.closePath();
    }
    caminho(); g.fillStyle = '#22262b'; g.fill();
    // grão do asfalto novo
    g.save(); caminho(); g.clip();
    for (var j = 0; j < 1800; j++) {
      var v = 28 + Math.random() * 26;
      g.fillStyle = 'rgb(' + (v + 4 | 0) + ',' + (v + 6 | 0) + ',' + (v + 9 | 0) + ')';
      g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    // bordinha mais clara (material fresco) e costura escura de piche
    g.strokeStyle = '#31363c'; g.lineWidth = 5; caminho(); g.stroke();
    // trincas saindo do remendo
    g.strokeStyle = '#101317'; 
    for (var t2 = 0; t2 < 5; t2++) {
      g.lineWidth = 1 + Math.random() * 1.6;
      var px = 10 + Math.random() * (W - 20), py = 10 + Math.random() * (H - 20);
      g.beginPath(); g.moveTo(px, py);
      for (var s = 0; s < 4; s++) { px += (Math.random() - 0.5) * 34; py += (Math.random() - 0.5) * 26; g.lineTo(px, py); }
      g.stroke();
    }
    g.restore();
    caminho(); g.strokeStyle = '#14171a'; g.lineWidth = 4; g.stroke();
    var t = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }
  // JUNTA: costura transversal de piche atravessando a pista (placa x 13,8 m de largura).
  function texJunta() {
    var W = 96, H = 512;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    // faixa gasta em volta da costura
    g.fillStyle = '#2a2e33'; g.fillRect(18, 0, 60, H);
    // costura: linha escura ondulada, largura variável
    g.strokeStyle = '#0b0d10'; g.lineWidth = 13; g.beginPath();
    for (var y = 0; y <= H; y += 16) g.lineTo(48 + 3.4 * Math.sin(y / 47), y);
    g.stroke();
    // piche brilhante no centro da costura
    g.strokeStyle = '#33383e'; g.lineWidth = 3; g.beginPath();
    for (var y2 = 0; y2 <= H; y2 += 16) g.lineTo(48 + 3.4 * Math.sin(y2 / 47), y2);
    g.stroke();
    // serrilha do corte (o asfalto quebrou, não foi serrado)
    for (var k = 0; k < 90; k++) {
      var yy = Math.random() * H, lado = Math.random() > 0.5 ? 1 : -1;
      g.fillStyle = '#15181c';
      g.fillRect(48 + lado * (6 + Math.random() * 9), yy, 1 + Math.random() * 3, 1 + Math.random() * 5);
    }
    var t = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }
  // MOURÃO DE OMBREIRA: poste pintado de branco com faixa refletiva vermelha.
  function texMourao() {
    var W = 64, H = 128;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = '#e4dfd2'; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 700; i++) {   // cal e madeira aparecendo
      g.fillStyle = Math.random() > 0.5 ? '#d3ccbb' : '#f1ece1';
      g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }
    g.fillStyle = '#8e2b20'; g.fillRect(0, 20, W, 13);      // refletivo vermelho (perto do topo)
    g.fillStyle = '#1a1d20'; g.fillRect(0, 33, W, 5);       // sombra da fita
    g.fillStyle = '#6b6355'; g.fillRect(0, H - 22, W, 22);  // barro no pé
    g.fillStyle = '#7d7466'; g.fillRect(0, H - 26, W, 4);
    var t = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }

  // ---------------------------------------------------------------- instancing
  function instancia(scene, geo, mat, n) {
    var m = new T.InstancedMesh(geo, mat, n);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  }
  // Uma matriz só para "dado -> matriz": usada na montagem E na reciclagem, senão a peça
  // muda de forma no primeiro salto (bug clássico de InstancedMesh reciclado).
  // d.sx/sy/sz opcionais: a ombreira do cascalho precisa de largura própria por peça.
  function aplicaD(o, d) {
    o.position.set(d.x, d.y || 0, d.z);
    o.rotation.set(0, d.ry || 0, 0);
    var s = d.s || 1;
    if (d.sx || d.sy || d.sz) o.scale.set(s * (d.sx || 1), s * (d.sy || 1), s * (d.sz || 1));
    else o.scale.set(s, s, s);
    o.updateMatrix();
    return o.matrix;
  }
  function criaInst(scene, geo, mat, n, passo, gerar, slots) {
    var m = instancia(scene, geo, mat, n);
    var item = { m: m, n: n, passo: passo, span: passo * (slots || n), dados: [], ini: [] };
    var o = new T.Object3D();
    for (var i = 0; i < n; i++) {
      var d = gerar(i, n);
      item.dados.push(d);
      item.ini.push({ x: d.x, z: d.z });
      m.setMatrixAt(i, aplicaD(o, d));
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

    // ============================================================ C1 — ROTA 66 (palco 21/11)
    // O dono cobrou: "não existem 3 mundos, existe 1 mundo pintado de 3 cores". A Rota 66
    // ganha o que a chapa de asfalto não tem:
    //   1. ACOSTAMENTO DE CASCALHO com ombreira irregular (peça de 12 m, largura própria
    //      por peça: nunca é fita lisa; a borda de fora é ondulada na textura).
    //   2. REMENDO (2,9 x 1,95 m, a cada 21 m) + JUNTA (costura transversal, a cada 26 m):
    //      no pior caso uma marca distinta a cada 21 m — o critério pede 1 a cada 50 m.
    //   3. MOURÃO DE OMBREIRA branco com refletivo, a cada 6 m nos dois lados
    //      (densidade 1 a cada 6 m; o critério pede >= 1 a cada 10 m nos 30 m iniciais).
    // Toda peça entra em S.beira -> o laço de `atualiza` empurra um `span` para a frente
    // quando o carro passa. Isso é o que faz a marca continuar lá nos 402 m da corrida
    // E nos 2 km de rua livre. 1 draw call por tipo de peça (InstancedMesh).
    var matCasc = new T.MeshStandardMaterial({ map: texCascalho(), roughness: 1, alphaTest: 0.45 });
    var geoCasc = new T.PlaneGeometry(12, 3.95);
    geoCasc.rotateX(-Math.PI / 2);
    geoCasc.translate(0, 0, 3.95 - 0.06);       // borda de dentro 6 cm sob o asfalto (sem fresta)
    var itCasc = criaInst(scene, geoCasc, matCasc, 60, 12, function (i, n) {
      var lado = i < n / 2 ? 1 : -1, k = i % (n / 2);
      return {
        x: X0 + k * 12, y: -0.008,
        z: lado > 0 ? 2.3 : -11.3,                     // começa na borda do asfalto
        ry: lado > 0 ? 0 : Math.PI,                    // gira a ombreira irregular para fora
        sz: 0.86 + ((k * 37) % 29) / 100               // 0,86 a 1,14 -> ombreira irregular
      };
    }, 30);
    itCasc.nome = 'cascalho';

    var matRemendo = new T.MeshStandardMaterial({ map: texRemendo(), roughness: 0.98, alphaTest: 0.5,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    var geoRem = new T.PlaneGeometry(2.9, 1.95);
    geoRem.rotateX(-Math.PI / 2);
    var itRem = criaInst(scene, geoRem, matRemendo, 20, 21, function (i) {
      var h = (i * 2654435761) % 1000;                 // espalhamento determinístico
      return {
        x: X0 + i * 21 + (h % 7) * 0.4,
        y: 0.018,                                      // acima do divisor (0,004) e das linhas (0,012)
        z: -10.7 + ((i * 7) % 19) * 0.72,              // cruza as duas faixas
        ry: -0.30 + (h % 11) * 0.06,
        s: 0.62 + (h % 13) * 0.055                     // remendo grande e pequeno: cada um é um
      };
    }, 20);
    itRem.nome = 'remendo';

    var matJunta = new T.MeshStandardMaterial({ map: texJunta(), roughness: 0.95, alphaTest: 0.45,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    var geoJun = new T.PlaneGeometry(0.42, 13.8);
    geoJun.rotateX(-Math.PI / 2);
    var itJun = criaInst(scene, geoJun, matJunta, 18, 26, function (i) {
      return { x: X0 + i * 26 + (i % 3) * 1.1, y: 0.021, z: -4.5 };
    }, 18);
    itJun.nome = 'junta';

    var matMourao = new T.MeshStandardMaterial({ map: texMourao(), roughness: 0.9 });
    var itMou = criaInst(scene, new T.CylinderGeometry(0.055, 0.075, 1.28, 6), matMourao, 120, 6, function (i, n) {
      var lado = i < n / 2 ? 1 : -1, k = i % (n / 2);
      // fora do guard-rail (+3,4) e do muro de fora (-12,4): o poste aparece no acostamento
      return { x: X0 + k * 6, y: 0.64, z: lado > 0 ? 5.55 : -13.2, ry: k * 0.7 };
    }, 60);
    itMou.nome = 'mourao';
    S.c1 = [itCasc.m, itRem.m, itJun.m, itMou.m];
    // dois grupos, dois alcances: PISO (remendo+junta, vale em qualquer asfalto) e
    // OMBRO (cascalho+mourão, só deserto). S.c1 fica os 4 juntos para a medição de custo.
    S.c1Piso = [itRem.m, itJun.m];
    S.c1Ombro = [itCasc.m, itMou.m];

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
        // Salto de UM span (a fase é preservada), mas com catch-up: se o carro der um
        // tranco maior que o span (queda de quadro, teleporte da rua livre, volta do menu),
        // a peça anda os spans que faltarem. Com `if` simples o acostamento abria buraco.
        if (d.x < x - 90) {
          d.x += it.span * Math.max(1, Math.ceil((x - 90 - d.x) / it.span));
          mudou = true;
        }
        if (mudou) it.m.setMatrixAt(j, aplicaD(o, d));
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

  // PROVA C1 (palco 21/11): o maior vão, em metros, até a PRÓXIMA peça de cada tipo à
  // frente, varrendo 0 -> 2.000 m (402 m da corrida + rua livre). A conta é a mesma da
  // reciclagem: o que ficou atrás do carro volta `span` para a frente, então a distância
  // de uma peça em x é ((d.x - x) mod span). Se o pior vão do remendo passar de 50 m, a
  // marca some no meio da reta — e é isso que este número denuncia.
  function inventario() {
    var tipos = {}, piores = {}, amostras = 0, passoVar = 5;
    for (var i = 0; i < S.beira.length; i++) {
      var it = S.beira[i];
      if (!it.nome) continue;
      tipos[it.nome] = { n: it.n, passo_m: it.passo, span_m: it.span, draw_calls: 1 };
    }
    for (var nome in tipos) piores[nome] = { vao_m: -1, em_m: null };
    for (var x = 0; x <= 2000; x += passoVar) {
      amostras++;
      for (var k = 0; k < S.beira.length; k++) {
        var item = S.beira[k];
        if (!item.nome) continue;
        var prox = 1e9;
        for (var j = 0; j < item.n; j++) {
          var dd = ((((item.dados[j].x - x) % item.span) + item.span) % item.span);
          if (dd < prox) prox = dd;
        }
        if (prox > piores[item.nome].vao_m) piores[item.nome] = { vao_m: +prox.toFixed(2), em_m: x };
      }
    }
    for (var nom in tipos) { tipos[nom].pior_vao_m = piores[nom].vao_m; tipos[nom].pior_em_m = piores[nom].em_m; }
    return { varredura_m: 2000, amostras: amostras, passo_amostra_m: passoVar, tipos: tipos };
  }

  function pecas() {
    return { on: S.on, beira: S.beira.length, transito: S.transito.length, hdr: S.hdr, poeira: S.poeira.length, leve: !!S.leve,
             c1: S.c1.length, c1On: S.c1On,
             flags: { piso: !!S.flagsEleitos.piso, ombro: !!S.flagsEleitos.ombro },
             visiveis: { cascalho: !!S.c1Ombro[0] && S.c1Ombro[0].visible,
                         mourão:   !!S.c1Ombro[1] && S.c1Ombro[1].visible,
                         remendo:  !!S.c1Piso[0]  && S.c1Piso[0].visible,
                         junta:    !!S.c1Piso[1]  && S.c1Piso[1].visible } };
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
    // `leve(false)` religa TODA a beira — inclusive as peças do C1 que a pista elegeu
    // desligar (ombro do Litoral, tudo do Aeroporto). Sem esta linha o modo leve ressuscita
    // mourão branco na praia.
    aplicaFlags(S.flagsEleitos);
    return { leve: S.leve, beira: S.beira.length, transito: S.transito.length };
  }

  // ---------------------------------------------------------------- pistas
  // A escolha de pista do fluxo (fluxo-largada.js) tem de MUDAR a cena, não só o
  // rótulo do card. Três presets reais — deserto ao meio-dia, aeroporto à noite,
  // litoral no fim de tarde — mexendo em céu/neblina, sol, luz de ambiente e chão.
  // C1 em DOIS flags (medido 21/11, ordem do regente): `piso` = remendo+junta (asfalto
  // remendado é verdade genérica, serve em qualquer pista de asfalto); `ombro` = cascalho +
  // mourão de ombreira branco, que é DESERTO e não pode aparecer na praia. Aeroporto é
  // concreto limpo: nem piso nem ombro. Litoral entra com ombro:false até o C4 trazer
  // guard-rail de um lado e talude do outro.
  var PISTAS = {
    rota66:    { fog: 0xc9d2d4, near: 150, far: 760, hemi: 0xffe9c9, hemiI: 0.55,
                 sol: 0xfff0d4, solI: 1.50, chao: 0xffffff, expo: 1.00, pos: [-60, 90, 40],
                 piso: true,  ombro: true },
    aeroporto: { fog: 0x0d1219, near: 90,  far: 560, hemi: 0x27364a, hemiI: 0.42,
                 sol: 0x9fc0e8, solI: 1.15, chao: 0x3a4048, expo: 1.15, pos: [-30, 70, 30],
                 piso: false, ombro: false },
    litoral:   { fog: 0xe8b98b, near: 140, far: 820, hemi: 0xffd9b0, hemiI: 0.70,
                 sol: 0xffb070, solI: 1.90, chao: 0xfff2df, expo: 1.05, pos: [-160, 34, 60],
                 piso: true,  ombro: false }
  };
  // Liga/desliga os dois grupos do C1 e guarda o eleito em S.flagsEleitos, para que
  // `leve()` e a medição devolvam o estado da pista, não um "tudo ligado".
  function aplicaFlags(fl) {
    var i;
    fl = fl || {};
    for (i = 0; i < S.c1Piso.length; i++)  S.c1Piso[i].visible  = !!fl.piso;
    for (i = 0; i < S.c1Ombro.length; i++) S.c1Ombro[i].visible = !!fl.ombro;
    S.flagsEleitos = { piso: !!fl.piso, ombro: !!fl.ombro };
    S.c1On = !!(fl.piso || fl.ombro);
    return S.flagsEleitos;
  }
  function pista(id) {
    var p = PISTAS[id] || PISTAS.rota66;
    var nome = PISTAS[id] ? id : 'rota66';
    if (S.sc && S.sc.fog) { S.sc.fog.color.setHex(p.fog); S.sc.fog.near = p.near; S.sc.fog.far = p.far; }
    // Sem esta separação "escolher pista" continua sendo trocar filtro de cor. O Aeroporto
    // é concreto limpo (0 peças); o Litoral tem asfalto remendado mas NÃO tem ombreira de
    // cascalho nem mourão branco; a Rota 66 tem as 4.
    aplicaFlags(p);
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

  // Liga/desliga SÓ o C1 (cascalho/remendo/junta/mourão). Serve para provar, no mesmo
  // quadro e com a mesma luz, quanto do print é Rota 66 e quanto é chapa de asfalto.
  function c1(on) {
    S.c1On = !!on;
    var n = 0;
    for (var i = 0; i < S.c1.length; i++) { S.c1[i].visible = S.c1On; n++; }
    return { c1On: S.c1On, pecas: n };
  }

  // ---- AUTO-MONTA (21/11) -------------------------------------------------------
  // Motivo medido: o jogo.js atual (12:39, outra sessao) monta só Pista e nao chama mais
  // Cenario.aplica(...). Sem isso o deserto/beira/C1 nao entra no build. Este adaptador
  // pendura o cenario no PRIMEIRO render que passar e segue chamando atualiza() com o x
  // do carro (window.JOGO.carro.x). Fica todo dentro de cenario.js: jogo.js nao e' tocado.
  // Desliga com window.CENARIO_OFF = true antes do primeiro quadro.
  function auto() {
    if (S.auto) return S.auto;
    S.auto = 'esperando renderer';
    var t0 = Date.now();
    var id = setInterval(function () {
      var r = window.__renderer;
      if (!r || !r.render) {
        if (Date.now() - t0 > 30000) { clearInterval(id); S.auto = 'sem renderer'; }
        return;
      }
      clearInterval(id);
      if (window.CENARIO_OFF) { S.auto = 'desligado'; return; }
      var orig = r.render, mont = false, tAnt = 0;
      r.render = function (sc, cam) {
        S.cam = cam || S.cam;
        if (!mont) {
          mont = true;
          try {
            if (S.on) { S.auto = 'ja montado por jogo.js'; }   // nao monta duas vezes
            else { aplica(sc, r, {}); S.auto = 'montado'; S.autoManda = true; }
          }
          catch (e) { S.auto = 'erro: ' + (e && e.message); try { console.warn('[cenario] auto', e); } catch (e2) {} }
        }
        if (S.autoManda && window.JOGO && window.JOGO.carro) {
          var t = (window.performance && performance.now) ? performance.now() : Date.now();
          var j = window.JOGO.carro;
          var dt = tAnt ? Math.min(0.1, (t - tAnt) / 1000) : 0.016;
          tAnt = t;
          try { atualiza(dt, +j.x || 0, 0); } catch (e3) {}
        }
        return orig.call(this, sc, cam);
      };
    }, 150);
    return S.auto;
  }

  // MEDIÇÃO LIMPA (21/11): desenha DUAS VEZES o MESMO estado (C1 on / C1 off) e lê o
  // renderer.info de cada desenho. Sem quadro no meio, a diferença é o custo real do C1 —
  // não a variação de quem entra/sai do frustum enquanto o carro anda.
  function medir() {
    if (!S.on || !S.sc || !S.cam || !S.rd) return { erro: 'sem cena/camera' };
    var r = S.rd, antes = { piso: S.flagsEleitos.piso, ombro: S.flagsEleitos.ombro };
    function le() { var i = r.info.render; return { calls: i.calls, tri: i.triangles }; }
    c1(true);  r.render(S.sc, S.cam); var a = le();
    c1(false); r.render(S.sc, S.cam); var b = le();
    aplicaFlags(antes);   // devolve a pista eleita, não "tudo ligado"
    return { com_c1: a, sem_c1: b, d_calls: a.calls - b.calls, d_tri: a.tri - b.tri };
  }

  // Mesma ideia para a PISTA: desenha o mesmo quadro com dois presets e devolve as duas
  // leituras. É a prova de que Rota 66 e Aeroporto não são o mesmo mundo pintado.
  function medirPista(a, b) {
    if (!S.on || !S.sc || !S.cam || !S.rd) return { erro: 'sem cena/camera' };
    var r = S.rd;
    function le() { var i = r.info.render; return { calls: i.calls, tri: i.triangles }; }
    pista(a); r.render(S.sc, S.cam); var x = le();
    pista(b); r.render(S.sc, S.cam); var y = le();
    return { [a]: x, [b]: y, d_calls: x.calls - y.calls, d_tri: x.tri - y.tri };
  }

  return { aplica: aplica, transito: transito, atualiza: atualiza, colide: colide, pecas: pecas, leve: leve, poeira: poeira, soltaPoeira: soltaPoeira, pista: pista, inventario: inventario, c1: c1, auto: auto, medir: medir, medirPista: medirPista };
})();
  try { window.Cenario.__pronto = true; } catch (e) {}
}  // fim defCenario

(function () {
  if (window.THREE) { try { defCenario(); } catch (e) { console.warn('[cenario]', e); } return; }
  var n = 0, iv = setInterval(function () {
    if (window.THREE) { clearInterval(iv); try { defCenario(); } catch (e) { console.warn('[cenario]', e); } }
    else if (++n > 200) { clearInterval(iv); console.warn('[cenario] three.min.js nao chegou em 20 s'); }
  }, 100);
})();

// PLUGADO POR PADRAO (21/11): este arquivo existe para montar o mundo da arrancada.
// Se o jogo.js da vez chamar Cenario.aplica(), o adaptador so' percebe e sai do caminho.
// MEDIDO (21/11, duas vezes): ligar o auto() aqui degrada o jogo — em software GL a
// montagem do deserto come a thread e o carro do jogador nunca termina de carregar
// (diag: tris 1, calls 1, HUD "CARREGANDO OS CARROS" por 30 s+). Fica DESLIGADO por
// padrão: quem quiser o cenário completo liga window.CENARIO_ON antes do primeiro quadro.
(function plugaAuto(n) {
  try {
    if (window.CENARIO_ON && window.Cenario && Cenario.auto) { Cenario.auto(); return; }
  } catch (e) {}
  if ((n || 0) < 300) setTimeout(function () { plugaAuto((n || 0) + 1); }, 50);
})();
