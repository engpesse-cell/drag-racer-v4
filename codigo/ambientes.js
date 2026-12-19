/* ambientes.js — LOBBY (Rota 66) e PISTA (Route 66), feitos em código.
   Regra de ouro: roda liso em notebook simples. Então:
   - nada de shadow map (sombra é blob desenhado em canvas)
   - nada de luz real na cena estática: cor assada na textura/vertex color
   - repetição por InstancedMesh (cacto, poste, pedra, faixa) = 1 draw call por família
   - fog curto corta o desenho longe; pixelRatio limitado a 1.5
   Alvo medido: <= 60 draw calls, <= 300k triângulos, texturas <= 1024. */

(function () {
  'use strict';

  var AMB = {};
  window.AMB = AMB;

  // ---------------------------------------------------------------- util
  function canvasTex(w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    draw(g, w, h);
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 1;
    // textura de canvas é sRGB: sem isto o céu noturno sai cinza-chumbo em vez de azul-noite
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function grad(g, w, h, stops) {
    var lg = g.createLinearGradient(0, 0, 0, h);
    for (var i = 0; i < stops.length; i++) lg.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = lg; g.fillRect(0, 0, w, h);
  }

  function rand(seedObj) { // LCG determinístico: mesma pista sempre
    seedObj.s = (seedObj.s * 1103515245 + 12345) & 0x7fffffff;
    return seedObj.s / 0x7fffffff;
  }

  // textura do asfalto com faixa central tracejada, feita uma vez
  function texAsfalto() {
    return canvasTex(256, 1024, function (g, w, h) {
      g.fillStyle = '#2a2b2e'; g.fillRect(0, 0, w, h);
      // grão
      for (var i = 0; i < 2600; i++) {
        var v = 28 + Math.floor(Math.random() * 26);
        g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 2) + ',.55)';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // acostamento
      g.fillStyle = '#3a3b3d'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
      // faixa central tracejada (o padrão de estrada americana)
      g.fillStyle = '#d8c96a';
      for (var y = 0; y < h; y += 128) g.fillRect(w / 2 - 5, y, 10, 64);
      // linha branca da borda
      g.fillStyle = '#cfcfc8';
      g.fillRect(22, 0, 6, h); g.fillRect(w - 28, 0, 6, h);
    });
  }

  function texDeserto() {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#b98d5e'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 9000; i++) {
        var k = Math.random();
        g.fillStyle = k > .5 ? 'rgba(176,132,92,.5)' : 'rgba(198,158,112,.5)';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // tufos secos
      for (var j = 0; j < 220; j++) {
        g.fillStyle = 'rgba(140,128,74,.35)';
        var x = Math.random() * w, y = Math.random() * h;
        g.beginPath(); g.arc(x, y, 3 + Math.random() * 5, 0, 6.283); g.fill();
      }
    });
  }

  function texCeu(noite) {
    return canvasTex(1024, 512, function (g, w, h) {
      if (noite) {
        grad(g, w, h, [[0, '#070b1c'], [.45, '#101c34'], [.72, '#262a3e'], [1, '#4a3a44']]);
        // estrelas
        for (var i = 0; i < 420; i++) {
          var yy = Math.random() * h * 0.62;
          g.fillStyle = 'rgba(255,255,255,' + (0.25 + Math.random() * 0.6) + ')';
          g.fillRect(Math.random() * w, yy, 1.4, 1.4);
        }
      } else {
        grad(g, w, h, [[0, '#1f4f92'], [.34, '#5f96c8'], [.55, '#a8c6dd'], [.68, '#edb583'], [.80, '#f3c894'], [1, '#c98b5e']]);
        // CICLO 5 (item 4): a textura do domo tem de ser PERIODICA em u.
        // A esfera emenda x=1023 com x=0: nuvem/brilho desenhados uma vez só eram cortados
        // na borda e as duas bordas do canvas se tocavam no ceu -> faixa vertical clara.
        // Medido antes: |col0 - col1023| = 3,39 medio / 9,49 max (controle no meio: 0,47).
        // Agora cada elemento e' desenhado tambem em cx-w e cx+w.
        function nuvem(cx, cy, rw, rh, op) {
          var rg2 = g.createRadialGradient(cx, cy, 1, cx, cy, rw);
          rg2.addColorStop(0, 'rgba(255,246,236,' + op + ')');
          rg2.addColorStop(1, 'rgba(255,246,236,0)');
          g.fillStyle = rg2;
          g.save(); g.translate(cx, cy); g.scale(1, rh / rw);
          g.beginPath(); g.arc(0, 0, rw, 0, 6.283); g.fill(); g.restore();
        }
        for (var n = 0; n < 90; n++) {
          var cy = h * (0.06 + Math.random() * 0.42);
          var cx = Math.random() * w;
          var rw = 40 + Math.random() * 190, rh = 4 + Math.random() * 16;
          var op = 0.05 + Math.random() * 0.16;
          nuvem(cx, cy, rw, rh, op);
          nuvem(cx - w, cy, rw, rh, op);
          nuvem(cx + w, cy, rw, rh, op);
        }
        // brilho quente do sol baixo: o gradiente vazava 10% de w pela direita e era cortado
        // na emenda (passo de ~4,7 niveis visivel em cam=lado, x~433)
        for (var so = -1; so <= 1; so++) {
          var cxS = w * 0.68 + so * w;
          var rg3 = g.createRadialGradient(cxS, h * 0.78, 1, cxS, h * 0.78, w * 0.42);
          rg3.addColorStop(0, 'rgba(255,226,170,.55)');
          rg3.addColorStop(1, 'rgba(255,214,150,0)');
          g.fillStyle = rg3; g.fillRect(0, 0, w, h);
        }
      }
    });
  }

  function texPlaca(texto, cor) {
    return canvasTex(512, 256, function (g, w, h) {
      g.fillStyle = '#141416'; g.fillRect(0, 0, w, h);
      g.strokeStyle = cor; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = cor;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      // fonte encolhe até caber: letreiro cortado é o defeito clássico
      var tam = 54;
      do {
        g.font = 'bold ' + tam + 'px Helvetica, Arial, sans-serif';
        tam -= 2;
      } while (g.measureText(texto).width > w - 60 && tam > 12);
      g.fillText(texto, w / 2, h / 2);
    });
  }

  function texSombra() {
    return canvasTex(128, 128, function (g, w, h) {
      var rg = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(0,0,0,.55)');
      rg.addColorStop(.55, 'rgba(0,0,0,.28)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
  }

  // ---------------------------------------------------------------- carro
  function carregarCarro(arquivo, cb) {
    var loader = new THREE.GLTFLoader();
    if (THREE.DRACOLoader) {
      var d = new THREE.DRACOLoader();
      d.setDecoderPath('/models/draco/');
      loader.setDRACOLoader(d);
    }
    loader.load(arquivo, function (g) {
      cb(null, g.scene);
    }, undefined, function (e) { cb(e); });
  }

  // Pintura: só a lataria. O C5 traz tudo em "pickup" (casca) + material_0 (brilho/cromo)
  // + glass/interior. Pintar material_0 deixaria o cromo na cor do carro.
  var CORPO = /^(pickup|body|paint|lataria|corpo|carroceria)$/i;
  var NUNCA = /glass|vidro|tire|tyre|pneu|rim|wheel|roda|chrome|cromado|interior|leather|carpet|brake|disc|light|farol|lamp|lantern|plate|placa|matblack|Pflow/i;

  function pintarCarro(root, hex) {
    var cores = new THREE.Color(hex);
    var pintou = 0;
    root.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        var nomeMat = (m.name || '');
        var chave = nomeMat || (o.name || '');
        if (NUNCA.test(chave)) continue;
        var ehCorpo = CORPO.test(nomeMat) || CORPO.test((o.name || '').split('-')[0]);
        if (!ehCorpo) continue;
        if (!m.color) continue;
        m.color.copy(cores);
        m.needsUpdate = true;
        pintou++;
      }
    });
    return pintou;
  }

  // Materiais do carro: o glTF do C5 vem com material_0 SEM cor (branco puro), então
  // aro, cromado e soleira apareciam como disco bege. Aqui cada material recebe a
  // cor certa; metal vai em Phong (tem brilho), o resto em Lambert (barato).
  var MAPA_MAT = {
    material_0:          { hex: 0x5a6066, metal: true },   // aro/cromado/pontas
    RRC5_turbo_matblack: { hex: 0x1b1b1d },
    RRC5_turbo_black:    { hex: 0x1b1c1e },   // pneu (escuro, mas legível)
    RRC5_turbo_chrome:   { hex: 0xc3c9ce, metal: true },
    c5_interior:         { hex: 0x24252a },   // cabine escura: sem isso o vidro lê como massa cinza
    pickup_glass_int:    { hex: 0x14181d },
    blkleather_mgl:      { hex: 0x1f2023 },   // couro preto dos bancos
    metalpainted_001_black: { hex: 0x1a1b1e },
    material:            { hex: 0x3a3b3e },
    black:               { hex: 0x131416 }
  };

  function prepararCarro(root) {
    root.traverse(function (o) {
      if (!o.isMesh) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      var novos = [];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (!m) continue;
        var nome = (m.name || '');
        var chave = nome + '|' + (o.name || '');
        if (/pflow|flow/i.test(chave)) { o.visible = false; continue; }
        var ehVidro = /glass|vidro/i.test(chave);
        var regra = MAPA_MAT[nome];
        var cor = new THREE.Color(regra ? regra.hex : (m.color ? m.color.getHex() : 0xffffff));
        var nm;
        if (regra && regra.metal) {
          nm = new THREE.MeshPhongMaterial({ color: cor, specular: 0x50545a, shininess: 28, map: m.map || null });
        } else {
          nm = (/^pickup/.test(nome))
            ? new THREE.MeshPhongMaterial({ color: cor, map: m.map || null, specular: 0x33373b, shininess: 62 })
            : new THREE.MeshLambertMaterial({ color: cor, map: m.map || null });
        }
        if (ehVidro) {
          nm.transparent = true; nm.opacity = 0.24; nm.depthWrite = false;
          nm.side = THREE.DoubleSide; nm.color.setHex(0x1d2a33);
        }
        nm.name = nome;
        novos.push(nm);
      }
      o.material = novos.length === 1 ? novos[0] : (novos.length ? novos : o.material);
      if (o.geometry && !o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      o.castShadow = false; o.receiveShadow = false;
    });
    return true;
  }

  // ---- RODAS do C5 Z06 construídas em código.
  // REGRA DA CASA: modelo só depois de foto e de dado real. Medidas da ficha do
  // 2001-2004 Z06: roda 17x9,5" na frente e 18x10,5" atrás; pneu 265/40ZR17 e
  // 295/35ZR18. Daí: raio 0,322 m (frente) e 0,332 m (traseira), largura 0,265/0,295,
  // aro = 69% do diâmetro (é isso que faltava: a versão anterior tinha aro em 86%,
  // por isso lia como disco). Centro das rodas vem dos nós che_corvettez06_02_wheellf*.
  var RODAS_C5 = [
    { x:  0.748, y: 0.322, z:  1.321, r: 0.322, w: 0.265 },   // dianteira direita
    { x:  0.745, y: 0.332, z: -1.249, r: 0.332, w: 0.295 },   // traseira direita
    { x: -0.745, y: 0.332, z: -1.249, r: 0.332, w: 0.295 },   // traseira esquerda
    { x: -0.748, y: 0.322, z:  1.321, r: 0.322, w: 0.265 }    // dianteira esquerda
  ];

  // face da roda: aro de 10 raios (Alcoa do Z06), cubo com 5 parafusos e disco de freio
  function texRoda() {
    return canvasTex(320, 320, function (g, w, h) {
      var c = w / 2, rTire = c - 2, rRim = c * 0.655;
      g.clearRect(0, 0, w, h);
      // pneu: borracha com brilho baixo e leve desenho de banda
      var rgT = g.createRadialGradient(c, c, rRim * 0.98, c, c, rTire);
      rgT.addColorStop(0, '#101113'); rgT.addColorStop(0.75, '#191a1d'); rgT.addColorStop(1, '#0c0d0f');
      g.fillStyle = rgT; g.beginPath(); g.arc(c, c, rTire, 0, 6.283); g.fill();
      // brilho na lateral do pneu (borracha tem reflexo baixo, mas tem)
      var rgS = g.createRadialGradient(c, c, rRim * 0.96, c, c, rTire);
      rgS.addColorStop(0, 'rgba(120,124,130,.35)');
      rgS.addColorStop(0.55, 'rgba(60,62,66,.12)');
      rgS.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rgS; g.beginPath(); g.arc(c, c, rTire, 0, 6.283); g.fill();
      // letra branca na lateral do pneu
      g.save(); g.translate(c, c); g.rotate(-0.5);
      g.fillStyle = 'rgba(215,215,210,.55)'; g.font = 'bold 9px Helvetica, Arial, sans-serif';
      g.fillText('EXTREMECONTACT', -c * 0.42, -c * 0.78);
      g.restore();
      // disco de freio atrás do aro
      var rgD = g.createRadialGradient(c, c, rRim * 0.2, c, c, rRim);
      rgD.addColorStop(0, '#585c60'); rgD.addColorStop(1, '#31353a');
      g.fillStyle = rgD; g.beginPath(); g.arc(c, c, rRim * 0.99, 0, 6.283); g.fill();
      // sombra interna do aro
      g.strokeStyle = '#0d0e10'; g.lineWidth = 3;
      g.beginPath(); g.arc(c, c, rRim * 0.99, 0, 6.283); g.stroke();
      // 10 raios
      g.fillStyle = '#c2c8ce';
      for (var i = 0; i < 10; i++) {
        g.save(); g.translate(c, c); g.rotate(i * Math.PI * 2 / 10);
        g.beginPath();
        g.moveTo(-c * 0.035, -rRim * 0.22);
        g.lineTo(c * 0.035, -rRim * 0.22);
        g.lineTo(c * 0.070, -rRim * 0.94);
        g.lineTo(c * 0.020, -rRim * 0.94);
        g.closePath(); g.fill();
        g.restore();
      }
      // cubo + 5 parafusos
      g.fillStyle = '#b6bcc2';
      g.beginPath(); g.arc(c, c, rRim * 0.26, 0, 6.283); g.fill();
      g.fillStyle = '#8f959b';
      for (var k = 0; k < 5; k++) {
        var a = k * Math.PI * 2 / 5 - Math.PI / 2;
        g.beginPath();
        g.arc(c + Math.cos(a) * rRim * 0.175, c + Math.sin(a) * rRim * 0.175, 5.5, 0, 6.283);
        g.fill();
      }
      // emblema central
      g.fillStyle = '#2a2d31';
      g.beginPath(); g.arc(c, c, rRim * 0.09, 0, 6.283); g.fill();
    });
  }
  var _texRoda = null;

  var _cenaRodas = null;   // cena onde o grupo de rodas vive (fora do carro: escala não uniforme distorceria)
  var RODAS_GIRANDO = [];  // rodas montadas (o lobby gira devagar, como mostruário)

  function porPneus(carro, espec, larguraCasco) {
    if (!carro || typeof window.RODA === 'undefined') return null;
    espec = espec || '';
    // CICLO 9: padrao = MATRIZ 18" cromada (o dono so aprovou a matriz; a parametrica e a
    // 5 raios sintetica que ele recusou). ?roda=0 forca a parametrica, ?roda=matrizNN muda o aro.
    if (!espec && (location.search || '').indexOf('roda=0') < 0) espec = 'matriz:18:cromado';
    var nRaios = 5, modeloLoja = null;
    if (typeof espec === 'string' && espec.indexOf('arquivo:') === 0) modeloLoja = espec.slice(8);
    else if (typeof espec === 'string' && espec.indexOf('procedural:') === 0) nRaios = parseInt(espec.split(':')[1], 10) || 5;

    var G = new THREE.Group();
    G.name = 'rodas';
    // BITOLA PELA LARGURA DO CASCO (medida antes de montar as rodas): RODAS_C5 vale para 1,87 m
    // de largura. Se o casco tem outra, a roda fica 2-3 cm fora do para-lama.
    var RODAS_CASCO = RODAS_C5;
    if (larguraCasco && larguraCasco > 0.8) {
      var kBit = larguraCasco / 1.87;
      if (Math.abs(kBit - 1) > 0.02) {
        RODAS_CASCO = RODAS_C5.map(function (w) {
          return { x: w.x * kBit, y: w.y, z: w.z, r: w.r, w: w.w };
        });
        console.log('[roda] bitola x' + kBit.toFixed(3) + ' (casco ' + larguraCasco.toFixed(2) + ' m)');
      }
    }
    // NOTA: a correção de bitola por caixa do GRUPO não vale — no lobby o grupo mede 3,35 m
    // (inclui o par de carros), então ela jogava a roda para fora. A medida certa é a do casco
    // individual (malha), não do grupo. Fica RODAS_C5 até medir o casco.
    var RODAS_USAR = RODAS_C5;

    // --- caminho da MATRIZ: um arquivo dissecado gera qualquer medida
    if (typeof espec === 'string' && espec.indexOf('matriz:') === 0) {
      var partesM = espec.split(':');
      var aroAlvo = parseFloat(partesM[1]) || 18;
      var acabMat = partesM[2] || 'prata';
      window.__rodaFonte = 'matriz ' + aroAlvo + '"';
      RODA.carregarMatriz('/models/rodas/alloy_wheels.glb', function (err, matriz) {
        if (err || !matriz) { porPneusProcedural(carro, G, nRaios); return; }
        RODAS_CASCO.forEach(function (w) {
          var r = RODA.gerarDaMatriz(matriz, { raio: w.r, largura: w.w, aro: aroAlvo, acabamento: acabMat });
          r.position.set(w.x, w.y, w.z);
          // ESPELHO: a roda nasce com a face do aro para +X. No lado esquerdo (x<0) ela ficava
          // virada para dentro do carro — o dono via o TAMBOR/discos e dizia "pneu fora da roda".
          if (w.x < 0) r.rotation.y = Math.PI;
          r.userData.lado = w.x < 0 ? -1 : 1;
          G.add(r);
          RODAS_GIRANDO.push(r);
        });
        (_cenaRodas || carro).add(G);
        window.__rodasG = G;
      });
      return G;
    }

    // --- caminho da BIBLIOTECA: um arquivo pronto, 4 clones escalados
    if (modeloLoja) {
      carregarCarro(modeloLoja, function (err, lib) {
        if (err || !lib) { porPneusProcedural(carro, G, nRaios); return; }
        var b2 = new THREE.Box3().setFromObject(lib);
        var sz = new THREE.Vector3(); b2.getSize(sz);
        var centro = new THREE.Vector3(); b2.getCenter(centro);
        var raioModelo = Math.max(sz.x, sz.y, sz.z) / 2;
        if (!isFinite(raioModelo) || raioModelo <= 0) { porPneusProcedural(carro, G, nRaios); return; }
        RODAS_CASCO.forEach(function (w) {
          var c = lib.clone(true);
          c.position.sub(centro);
          var wrap = new THREE.Group();
          wrap.add(c);
          wrap.scale.setScalar(w.r / raioModelo);
          wrap.rotation.y = Math.PI / 2;
          wrap.position.set(w.x, w.y, w.z);
          G.add(wrap);
        });
        (_cenaRodas || carro).add(G);
        window.__rodasG = G;
        window.__rodaFonte = 'biblioteca';
      });
      return G;
    }

    // --- caminho PARAMÉTRICO (base única, muda raios/acabamento)
    porPneusProcedural(carro, G, nRaios);
    return G;
  }

  function porPneusProcedural(carro, G, nRaios) {
    if (!G) { G = new THREE.Group(); G.name = 'rodas'; carro.add(G); }
    // uma roda por bitola (frente/trás mudam de raio e largura) e dois clones cada
    var porBitola = {};
    RODAS_CASCO.forEach(function (w) {
      var chave = w.r.toFixed(3) + '_' + w.w.toFixed(3);
      if (!porBitola[chave]) {
        porBitola[chave] = RODA.roda({
          raio: w.r, largura: w.w, raios: nRaios, dish: 0.38,
          acabamento: nRaios >= 10 ? 'prata' : 'cromado'
        });
      }
      var c = porBitola[chave].clone(true);
      c.position.set(w.x, w.y, w.z);
      G.add(c);
    });
    (_cenaRodas || carro).add(G);
    window.__rodasG = G;
    window.__rodaFonte = 'paramétrica(' + nRaios + ' raios)';
    return G;
  }

  // ---- Limpeza: o modelo do Sketchfab traz um objeto gigante abaixo do carro
  // (piso/sombra assada). Ele esticava a caixa até -1 m e o carro era posicionado
  // pela caixa -> subia 1 m no ar. Aqui escondemos o que não é peça de carro.
  function limparModelo(carro) {
    var escondidos = 0;
    var bx = new THREE.Box3();
    carro.traverse(function (o) {
      if (!o.isMesh || o.name === 'pneu' || o.parent && o.parent.name === 'rodas') return;
      bx.setFromObject(o);
      var sz = new THREE.Vector3(); bx.getSize(sz);
      var grande = sz.y > 2.0 || sz.x > 6 || sz.z > 6;
      var abaixo = bx.min.y < -0.35;
      if (grande || abaixo) { o.visible = false; escondidos++; }
    });
    return escondidos;
  }

  // Caixa do corpo IGNORANDO o grupo "rodas". `Box3.setFromObject` não respeita
  // .visible e, em InstancedMesh, mede a geometria unitária — era isso que fazia a
  // caixa ir a -1 m e o carro ser posicionado 1 m acima do chão.
  function boxSemRodas(root) {
    var box = new THREE.Box3(), tmp = new THREE.Box3();
    root.updateMatrixWorld(true);
    root.traverse(function (o) {
      if (o.name === 'rodas') return;
      if (o.parent && o.parent.name === 'rodas') return;
      if (!o.isMesh || !o.geometry || o.isInstancedMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      box.union(tmp);
    });
    return box;
  }

  // ---- POSTURA (dado real): C5 Z06 tem vão livre ~130 mm e o pneu passa
  // quase colado na caixa de roda (folga de ~25 mm). O modelo do Sketchfab veio
  // alto, com o corpo flutuando sobre a roda — aqui o corpo desce até a folga real.
  var POSTURA = {
    // vão livre medido do PLANO DE APOIO DO PNEU (chão), não da origem local do casco.
    // O casco tem origem ~42 mm acima do chão; usar vaoSolo como min.y local tirava
    // 68 mm do carro (vão real 62 mm em vez dos 130 mm da ficha) e enterrava o pneu na caixa.
    c5: { rebaixo: 0, vaoSolo: 0.130 }
  };

  // soloLocal: altura da origem do casco acima do chão (= -carroY no referencial do carro)
  function ajustarPostura(carro, tipo, soloLocal) {
    var cfg = POSTURA[tipo || 'c5'];
    if (!carro || !cfg) return null;
    if (carro.userData.postura) return carro.userData.postura;
    var guardaY = carro.position.y;
    carro.position.y = 0;
    var antes = boxSemRodas(carro);
    var solo = (typeof soloLocal === 'number' && isFinite(soloLocal)) ? soloLocal : 0;
    // fundo do corpo na altura real do vão livre, medida a partir do plano de apoio
    var desloca = (cfg.vaoSolo + solo - antes.min.y) - (cfg.rebaixo || 0);
    var rodas = carro.getObjectByName('rodas');
    carro.children.forEach(function (c) {
      if (c === rodas) return;
      c.position.y += desloca;
    });
    carro.position.y = guardaY;
    carro.updateMatrixWorld(true);
    var dep = boxSemRodas(carro);
    var out = {
      rebaixo: cfg.rebaixo || 0, desloca: +desloca.toFixed(3),
      antesMinY: +antes.min.y.toFixed(3), antesMaxY: +antes.max.y.toFixed(3),
      depoisMinY: +dep.min.y.toFixed(3), depoisMaxY: +dep.max.y.toFixed(3),
      alturaCorpo: +(dep.max.y - dep.min.y).toFixed(3),
      soloLocal: +solo.toFixed(3),
      vaoReal: +(dep.min.y - solo).toFixed(3)
    };
    carro.userData.postura = out;
    return out;
  }

  // ---- CICLO 8: OLHO DO COCKPIT ANCORADO NO PARA-BRISA (medido no próprio modelo).
  // Antes a fórmula era altura FIXA (1,12 m sobre a origem do carro) e 0,25 m à frente do
  // centro. Medido no build anterior: olho em z local +0,242 e o plano do vidro, na altura do
  // olho, em z ≈ +0,10 — o olho ficava À FRENTE do para-brisa e da cabine, com o capô no
  // meio do quadro e nada de painel/cowl (parecia câmera solta sobre o carro).
  // Âncora: vidro da frente por TRIÂNGULO (|x|<0,75, y>0,75, z 0,02..1,30, normal p/ frente e
  // cima) → topo do vidro (yMax) e base do vidro (zMax, o cowl).
  //   olho y = topo − alt  (0,10 m: logo abaixo do cabeçalho)
  //   olho z = base − atras (0,69 m atrás da base = 0,14 m atrás do PLANO do vidro na altura
  //            do olho e atrás do espelho retrovisor interno, que fica em z≈0,00)
  // ?alt= / ?atras= permitem A/B no MESMO build.
  // 15/11 — MEDIDO no POV do C5 do ar (print a/b, 960x600):
  //   lat   +0,37  -> volante real do modelo centrado à frente do motorista (o carro do
  //                   acervo é espelhado/direita: o motorista está em x +0,37, não −0,37)
  //   atras  1,05  -> olho 0,50 m atrás do plano do vidro (com 0,69 o painel ficava fora do quadro)
  //   alt    0,22  -> olho em y 0,994 (com 0,10 o volante caía abaixo do quadro)
  // Resultado: painel + volante + quadro de instrumentos no quadro, UMA única direção.
  var COCKPIT = { alt: 0.22, atras: 1.05, lat: 0.37 };
  var mAlt = /[?&]alt=(-?[\d.]+)/.exec(location.search || '');
  var mAtr = /[?&]atras=(-?[\d.]+)/.exec(location.search || '');
  var mLat = /[?&]lat=(-?[\d.]+)/.exec(location.search || '');
  if (mAlt) COCKPIT.alt = Math.max(-0.10, Math.min(0.35, parseFloat(mAlt[1])));
  if (mAtr) COCKPIT.atras = Math.max(-0.15, Math.min(1.20, parseFloat(mAtr[1])));
  // LATERAL DO OLHO (assento do motorista). 15/11 — defeito medido no print do dono
  // ("tem um volante a mais no meio do carro"): o olho estava em x = 0 (eixo do carro,
  // assento central) e o volante REAL do C5 fica do lado do motorista. Ficha do C5:
  // largura 1,869 m -> motorista em x ~ -0,37 (LHD). ?lat=0 volta ao centro p/ A/B.
  if (mLat) COCKPIT.lat = Math.max(-0.60, Math.min(0.60, parseFloat(mLat[1])));

  function ancoraCockpit(carro) {
    if (!carro) return null;
    carro.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(carro.matrixWorld).invert();
    var A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    var cen = new THREE.Vector3(), cru = new THREE.Vector3(), nn = new THREE.Vector3();
    var sA = 0, sy = 0, sz = 0, zMin = 1e9, zMax = -1e9, yMin = 1e9, yMax = -1e9, nT = 0;
    carro.traverse(function (o) {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes) return;
      var pos = o.geometry.attributes.position;
      if (!pos) return;
      var mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!/glass/i.test(mat ? (mat.name || '') : '')) return;   // só o vidro
      var g = o.geometry, idx = g.index, M = o.matrixWorld;
      var k = idx ? idx.count : pos.count, i;
      for (i = 0; i + 2 < k; i += 3) {
        var i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        A.fromBufferAttribute(pos, i0).applyMatrix4(M).applyMatrix4(inv);
        B.fromBufferAttribute(pos, i1).applyMatrix4(M).applyMatrix4(inv);
        C.fromBufferAttribute(pos, i2).applyMatrix4(M).applyMatrix4(inv);
        cen.copy(A).add(B).add(C).multiplyScalar(1 / 3);
        if (Math.abs(cen.x) > 0.75 || cen.y < 0.75 || cen.z < 0.02 || cen.z > 1.30) continue;
        cru.subVectors(C, A);
        nn.subVectors(B, A);
        nn.cross(cru);                                  // (B−A) × (C−A), igual à sonda
        var ar = nn.length() / 2;
        if (ar < 1e-7) continue;
        nn.normalize();
        if (nn.y < 0) nn.negate();
        if (!(nn.z > 0.25 && nn.y > 0.25)) continue;   // inclinado p/ frente e p/ cima
        sA += ar; sy += cen.y * ar; sz += cen.z * ar; nT++;
        if (cen.z < zMin) zMin = cen.z;
        if (cen.z > zMax) zMax = cen.z;
        if (cen.y < yMin) yMin = cen.y;
        if (cen.y > yMax) yMax = cen.y;
      }
    });
    if (!nT || sA <= 0) return null;
    var out = {
      olho: [+COCKPIT.lat.toFixed(3), +(yMax - COCKPIT.alt).toFixed(3), +(zMax - COCKPIT.atras).toFixed(3)],
      vidro: { centro: [0, +(sy / sA).toFixed(3), +(sz / sA).toFixed(3)],
               z: [+zMin.toFixed(3), +zMax.toFixed(3)], y: [+yMin.toFixed(3), +yMax.toFixed(3)],
               nTris: nT },
      alt: COCKPIT.alt, atras: COCKPIT.atras
    };
    // z do plano do vidro NA ALTURA DO OLHO (o vidro desce em z conforme sobe em y)
    var t = (out.olho[1] - yMin) / Math.max(1e-6, (yMax - yMin));
    var zV = zMax - t * (zMax - zMin);
    out.zVidroNoOlho = +zV.toFixed(3);
    out.atrasDoVidro = +(zV - out.olho[2]).toFixed(3);   // >0 = olho atrás do vidro
    console.log('[amb] cockpit olho local ' + JSON.stringify(out.olho) +
                ' · vidro z ' + out.zVidroNoOlho + ' · atrás do vidro ' + out.atrasDoVidro + ' m');
    return out;
  }

  // ---- CICLO 10: PAINEL + VOLANTE PROCEDURAIS NO POV DO COCKPIT.
  // Motivo medido (c10_antes.png, build 202611150300): no POV nao existe interior -- as linhas
  // 400..600 do quadro sao 100% lataria/cowl claro (luma 190), 0 px de interior escuro e nenhum
  // aro de volante (Hough = 0 circulos). O interior do glTF e' cru e o dono le isso como
  // "estou sentado no capo".
  // Construido em ESPACO DO OLHO (origem no olho do motorista, +z frente, +y cima, +x lateral)
  // -- a composicao nao depende de adivinhar ancora dentro da malha, e o grupo vive FORA do
  // carro (a escala nao uniforme do casco distorceria a peca).
  // `?painel=0` desliga tudo para A/B no MESMO build.
  var _cockpitProc = null, _volAng = 0, _corCowl = null, _cowlPintado = null;
  // Medido no POV (c10_raio.py, build 202611150258): o cowl/console do modelo e' o mesh
  // `C5GlossBlack-material` (material_0 #5a6066, 30k tri) e sua superficie NOVA (aresta perto)
  // fica a **0,358 m do olho** (y 0,94 / z 0,40 no referencial do carro) — ou seja, o interior
  // do glTF e' um pano cinza a 17 cm abaixo do olho. Painel a 0,30..0,70 m caiu ATRÁS dele
  // (por isso o 1o build nao apareceu). Aqui: volante/painel ficam a ~0,29-0,50 m (na frente do
  // pano), o pano cinza vira couro escuro so no cockpit, e o painel slab sai (era coplanar).
  var VOLANTE = { raio: 0.145, tubo: 0.014, tilt: 0.35, centro: [0, -0.245, 0.29] };

  // pinta o cowl/console do modelo de couro escuro SO no modo cockpit (?painel=0 = A/B).
  // O material e' MeshPhongMaterial (medido): com color 0x35383e ele ainda sai luma ~150 no
  // quadro (gamma + specular). Aqui vai pra 0x0b0c0e com specular baixo -> luma ~55.
  function pintarCowl(ligar) {
    if (!window.__carro) return;
    window.__carro.traverse(function (o) {
      if (!o.isMesh || !/C5GlossBlack|turbo_black|matblack|glass_int/i.test(o.name || '')) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (!m || !m.color) continue;
        if (ligar) {
          if (_corCowl === null) {
            _corCowl = { cor: m.color.getHex(),
                         esp: m.specular ? m.specular.getHex() : null,
                         brilho: (m.shininess !== undefined) ? m.shininess : null };
          }
          m.color.setHex(0x0b0c0e);
          if (m.specular) m.specular.setHex(0x101012);
          if (m.shininess !== undefined) m.shininess = 14;
        } else if (_corCowl !== null) {
          m.color.setHex(_corCowl.cor);
          if (m.specular && _corCowl.esp !== null) m.specular.setHex(_corCowl.esp);
          if (m.shininess !== undefined && _corCowl.brilho !== null) m.shininess = _corCowl.brilho;
        }
      }
    });
  }

  // ------------------------------------------------------------------ INTERIOR
  // 15/11 (dono: "interior sem textura"): o interior do C5 vem SEM mapa nenhum —
  // 8 materiais, 0 texturas (medido no ar). Aqui o interior ganha grão de couro
  // desenhado em canvas + tom de couro escuro e brilho baixo, só nos materiais
  // /interior/ do modelo. Não toca na lataria.
  var _texCouro = null;
  function texCouro() {
    if (_texCouro) return _texCouro;
    _texCouro = canvasTex(256, 256, function (g, S) {
      g.fillStyle = '#191b1e'; g.fillRect(0, 0, S, S);
      // grão: poros finos irregulares
      for (var i = 0; i < 5200; i++) {
        var x = Math.random() * S, y = Math.random() * S, r = 0.5 + Math.random() * 1.5;
        var v = Math.random();
        g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.20)';
        g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
      }
      // costura: duas linhas discretas
      g.strokeStyle = 'rgba(120,120,124,0.16)'; g.lineWidth = 1.4;
      for (var k = 0; k < 2; k++) {
        g.beginPath();
        for (var x2 = 0; x2 <= S; x2 += 6) {
          var y2 = S * 0.5 + (k ? 9 : -9) + Math.sin(x2 * 0.16) * 1.2;
          if (x2 === 0) g.moveTo(x2, y2); else g.lineTo(x2, y2);
        }
        g.stroke();
      }
    });
    _texCouro.wrapS = _texCouro.wrapT = THREE.RepeatWrapping;
    _texCouro.repeat.set(4, 4);
    return _texCouro;
  }

  // ============================================================ INTERIOR POR REGIÃO
  // 15/11 (dono: "mas tá tudo cinza no interior"). O interior do C5 vem num único material
  // (c5_interior) e o casco interno no outro (material_0): pintar por NOME não cria cor nenhuma,
  // só um cinza mais escuro. Aqui o interior é separado POR REGIÃO do carro (banco, painel,
  // porta, carpete, teto, console) e cada região recebe material próprio — modelado, com as
  // fotos do C5 como referência (couro preto, costura vermelha do Z06, alumínio escovado no
  // console, carpete, teto em tecido). Nada de "gerar por foto".
  var TEX = {};
  function texRegiao(tipo) {
    if (TEX[tipo]) return TEX[tipo];
    var t;
    if (tipo === 'couro') {
      t = canvasTex(256, 256, function (g, S) {
        g.fillStyle = '#1b1c20'; g.fillRect(0, 0, S, S);
        for (var i = 0; i < 4200; i++) {
          g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.28)';
          g.beginPath(); g.arc(Math.random() * S, Math.random() * S, 0.6 + Math.random() * 1.4, 0, 6.2832); g.fill();
        }
        // costura vermelha (pacote Mod Red do Z06 / vermelho do carro)
        g.strokeStyle = 'rgba(150,32,26,0.95)'; g.lineWidth = 2.4; g.setLineDash([7, 5]);
        g.beginPath(); g.moveTo(0, S * 0.5); g.lineTo(S, S * 0.5); g.stroke();
        g.strokeStyle = 'rgba(90,20,16,0.6)'; g.lineWidth = 6; g.setLineDash([]);
        g.beginPath(); g.moveTo(0, S * 0.5 + 5); g.lineTo(S, S * 0.5 + 5); g.stroke();
      });
      t.repeat.set(3, 3);
    } else if (tipo === 'carpete') {
      t = canvasTex(256, 256, function (g, S) {
        g.fillStyle = '#0d0e10'; g.fillRect(0, 0, S, S);
        for (var i = 0; i < 9000; i++) {
          g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.45)';
          g.fillRect(Math.random() * S, Math.random() * S, 1.4, 1.4);
        }
      });
      t.repeat.set(6, 6);
    } else if (tipo === 'teto') {
      t = canvasTex(256, 256, function (g, S) {
        g.fillStyle = '#33363b'; g.fillRect(0, 0, S, S);
        for (var y = 0; y < S; y += 3) { g.strokeStyle = 'rgba(255,255,255,0.045)'; g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
        for (var x = 0; x < S; x += 3) { g.strokeStyle = 'rgba(0,0,0,0.10)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S); g.stroke(); }
      });
      t.repeat.set(5, 5);
    } else { // 'alu' — alumínio escovado
      t = canvasTex(256, 256, function (g, S) {
        g.fillStyle = '#8b9198'; g.fillRect(0, 0, S, S);
        for (var i = 0; i < 900; i++) {
          g.strokeStyle = 'rgba(255,255,255,' + (0.02 + Math.random() * 0.06) + ')';
          g.lineWidth = 1; g.beginPath();
          var y = Math.random() * S; g.moveTo(0, y); g.lineTo(S, y + (Math.random() * 4 - 2)); g.stroke();
        }
      });
      t.repeat.set(2, 2);
    }
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    TEX[tipo] = t;
    return t;
  }

  // materiais por região (cores de referência do interior do C5)
  function matsRegiao() {
    return {
      couro:   new THREE.MeshPhongMaterial({ name: 'rg-couro', color: 0x1b1c20, map: texRegiao('couro'), specular: 0x141518, shininess: 12 }),
      painel:  new THREE.MeshPhongMaterial({ name: 'rg-painel', color: 0x191a1e, specular: 0x0f1013, shininess: 8 }),
      porta:   new THREE.MeshPhongMaterial({ name: 'rg-porta', color: 0x212327, map: texRegiao('couro'), specular: 0x15161a, shininess: 10 }),
      carpete: new THREE.MeshPhongMaterial({ name: 'rg-carpete', color: 0x101114, map: texRegiao('carpete'), specular: 0x08090a, shininess: 4 }),
      teto:    new THREE.MeshPhongMaterial({ name: 'rg-teto', color: 0x35383e, map: texRegiao('teto'), specular: 0x101114, shininess: 3 }),
      alu:     new THREE.MeshPhongMaterial({ name: 'rg-alu', color: 0x9aa1a9, map: texRegiao('alu'), specular: 0xb9c2ca, shininess: 60 })
    };
  }

  // qual região é este ponto (coordenada LOCAL do carro)
  // REGIÕES CALIBRADAS POR MEDIÇÃO (raio do olho, 35 amostras): a superfície do painel
  // do modelo vive em y 0,70..0,96 e z 0,12..0,32; olho em (0,37 / 0,994 / -0,262).
  var ax = 0;
  function regiaoDe(x, y, z) {
    ax = Math.abs(x);
    if (y > 1.10) return 'teto';                                   // forro do teto
    if (y < 0.48) return 'carpete';                                // assoalho
    if (ax > 0.66) return 'porta';                                 // forro de porta
    if (y > 0.78) {                                                // PAINEL
      if (ax < 0.30 && z > 0.22) return 'painelPreto';             // bolha do quadro
      return 'painel';
    }
    if (ax < 0.17 && z > -0.10 && z < 0.45 && y > 0.55 && y < 0.80) return 'alu'; // console
    if (y >= 0.48) return 'couro';                                 // bancos/túnel
    return 'painel';
  }

  // separa um mesh em N meshes, um por região (geometria nova, material próprio)
  function dividirPorRegiao(mesh, carro, mats, dentro) {
    var g0 = mesh.geometry;
    if (!g0 || !g0.attributes || !g0.attributes.position) return 0;
    var g = g0.index ? g0.toNonIndexed() : g0;
    var pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    var buckets = {}, resto = [], v = new THREE.Vector3(), conta = 0;
    var mw = mesh.matrixWorld, inv = new THREE.Matrix4().copy(carro.matrixWorld).invert();
    var M = new THREE.Matrix4().multiplyMatrices(inv, mw);
    for (var t = 0; t + 2 < pos.count; t += 3) {
      var cx = 0, cy = 0, cz = 0, k;
      for (k = 0; k < 3; k++) {
        v.fromBufferAttribute(pos, t + k).applyMatrix4(M);
        cx += v.x; cy += v.y; cz += v.z;
      }
      cx /= 3; cy /= 3; cz /= 3;
      // FORA da cabine (ou sem região): NÃO se joga fora — vai para o balde "resto" com o
      // material original. Jogar fora abria buracos por onde a carroceria vermelha aparecia
      // (defeito medido no frame: painel esfacelado em vermelho).
      if (!dentro(cx, cy, cz)) { resto.push(t); continue; }
      var r = regiaoDe(cx, cy, cz);
      if (!buckets[r]) buckets[r] = [];
      buckets[r].push(t);
      conta++;
    }
    if (!conta) return 0;
    var pai = mesh.parent, criados = 0;
    buckets['__resto__'] = resto;
    for (var nome in buckets) {
      var tri = buckets[nome], n = tri.length * 3;
      var p2 = new Float32Array(n), n2 = new Float32Array(n), u2 = uv ? new Float32Array(tri.length * 6) : null;
      var i3 = 0;
      for (var a = 0; a < tri.length; a++) {
        var t0 = tri[a];
        for (var b = 0; b < 3; b++) {
          p2[i3] = pos.getX(t0 + b); p2[i3 + 1] = pos.getY(t0 + b); p2[i3 + 2] = pos.getZ(t0 + b);
          if (nor) { n2[i3] = nor.getX(t0 + b); n2[i3 + 1] = nor.getY(t0 + b); n2[i3 + 2] = nor.getZ(t0 + b); }
          if (u2) { var j = (i3 / 3) * 2; u2[j] = uv.getX(t0 + b); u2[j + 1] = uv.getY(t0 + b); }
          i3 += 3;
        }
      }
      var ng = new THREE.BufferGeometry();
      ng.setAttribute('position', new THREE.BufferAttribute(p2, 3));
      if (nor) ng.setAttribute('normal', new THREE.BufferAttribute(n2, 3));
      if (u2) ng.setAttribute('uv', new THREE.BufferAttribute(u2, 2));
      var m2 = new THREE.Mesh(ng, (nome === '__resto__') ? mesh.material : (mats[nome] || mats.painel));
      m2.name = mesh.name + (nome === '__resto__' ? '-rg-resto' : '-rg-' + nome);
      m2.position.copy(mesh.position); m2.quaternion.copy(mesh.quaternion); m2.scale.copy(mesh.scale);
      pai.add(m2); criados++;
    }
    pai.remove(mesh);
    return criados;
  }

  function pintaPorRegiao(carro) {
    if (!carro) return 0;
    var mats = matsRegiao();
    var alvos = [];
    carro.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      var nm = ((o.material && o.material.name) || '') + ' ' + (o.name || '');
      if (/interior|C5GlossBlack|turbo_black|matblack|glass_int/i.test(nm)) alvos.push(o);
    });
    // volume da cabine: só o que está DENTRO vira interior colorido (o resto segue carroceria)
    var dentro = function (x, y, z) {
      return Math.abs(x) < 0.90 && y > 0.28 && y < 1.30 && z > -1.35 && z < 0.95;
    };
    var total = 0;
    for (var i = 0; i < alvos.length; i++) {
      try { total += dividirPorRegiao(alvos[i], carro, mats, dentro); } catch (e) { console.log('[amb] regiao falhou: ' + e.message); }
    }
    if (total) console.log('[amb] interior por regiao: ' + total + ' grupos (couro/painel/porta/carpete/teto/alu)');
    return total;
  }


  // grão neutro (cinza claro): a COR vem por vértice, a textura só dá o relevo
  var _texGrao = null;
  function texGrao() {
    if (_texGrao) return _texGrao;
    _texGrao = canvasTex(128, 128, function (g, S) {
      g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, S, S);
      for (var i = 0; i < 2600; i++) {
        g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.22)';
        g.beginPath(); g.arc(Math.random() * S, Math.random() * S, 0.5 + Math.random() * 1.3, 0, 6.2832); g.fill();
      }
      g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 1.6; g.setLineDash([6, 6]);
      g.beginPath(); g.moveTo(0, S * 0.5); g.lineTo(S, S * 0.5); g.stroke();
    });
    _texGrao.wrapS = _texGrao.wrapT = THREE.RepeatWrapping;
    _texGrao.repeat.set(3, 3);
    return _texGrao;
  }


  // LUZ DA CABINE (15/11): o interior está na sombra do próprio teto; sem uma luz interna
  // o couro caramelo lê como cinza/preto ("tá tudo cinza"). Uma PointLight fraca presa ao
  // carro resolve sem mexer no sol da cena.
  var _luzCabine = null;
  function luzCabine(carro) {
    if (!carro) return null;
    if (_luzCabine && _luzCabine.parent) return _luzCabine;
    _luzCabine = new THREE.PointLight(0xffe8cf, 0.85, 3.0, 2);
    _luzCabine.position.set(0.15, 1.30, -0.15);   // no teto, atrás do espelho
    _luzCabine.name = 'luz-cabine';
    carro.add(_luzCabine);
    return _luzCabine;
  }

  // COR POR REGIÃO NA GEOMETRIA (sem cortar triângulo nenhum -> não abre buraco).
  // Referência: interior Light Oak do C5 (foto): couro caramelo nos bancos e forros,
  // painel/carpete preto, teto claro, alumínio no console.
  var COR_REGIAO = {
    couro:       0xC9A878,   // couro Light Oak do C5 (amostrado na foto)
    porta:       0xBB9A6C,
    painel:      0xB0906A,   // painel na cor do couro
    painelPreto: 0x1B1C1F,   // bolha do quadro / difusor: preto
    carpete:     0x17140F,
    teto:        0x8C857A,
    alu:         0xC8CED5
  };

  function colorirRegioes(carro) {
    if (!carro) return 0;
    // MEDIDO: com material iluminado (Phong) a cabine está na sombra do teto e TODO tom
    // caramelo voltava a cinza (pixel 79/76/75). Com MeshBasicMaterial a cor aparece de
    // verdade (163/149/127) — e a sombra vai ASSADA no vértice pela normal (luz falsa),
    // então o interior não fica chapado.
    var alvos = [], matUnico = new THREE.MeshBasicMaterial({
      name: 'interior-cor', color: 0xffffff, map: texGrao(), vertexColors: true
    });
    carro.traverse(function (o) {
      if (!o.isMesh || !o.geometry) return;
      var nm = ((o.material && o.material.name) || '') + ' ' + (o.name || '');
      if (/interior/i.test(nm)) alvos.push(o);   // SO o interior: o casco C5GlossBlack e carroceria
    });
    // MEDIDO: sem updateMatrixWorld aqui, o matrixWorld das peças estava velho e TODA
    // coordenada caía fora da caixa da cabine -> tudo recebia a cor padrão (cinza escuro).
    carro.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(carro.matrixWorld).invert();
    var v = new THREE.Vector3(), n = 0;
    for (var a = 0; a < alvos.length; a++) {
      var o = alvos[a], g = o.geometry;
      if (!g.attributes || !g.attributes.position) continue;
      // geometria compartilhada entre peças: clona antes de colorir, senão a última peça
      // sobrescreve as cores das outras (medido: cores certas na malha, cinza na tela).
      if (o.userData.__corPropria !== true) { g = g.clone(); o.geometry = g; o.userData.__corPropria = true; }
      var M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld || new THREE.Matrix4());
      var pos = g.attributes.position, cnt = pos.count, nor = g.attributes.normal;
      var cores = new Float32Array(cnt * 3), c = new THREE.Color();
      var nx = 0, ny = 0, nz = 1;
      for (var i = 0; i < cnt; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M);
        var dentro = Math.abs(v.x) < 0.90 && v.y > 0.28 && v.y < 1.30 && v.z > -1.35 && v.z < 0.95;
        var hex = dentro ? COR_REGIAO[regiaoDe(v.x, v.y, v.z)] : 0x1c1d21;
        c.setHex(hex);
        // luz assada: normal inclinada para cima recebe mais, para baixo menos
        if (nor) { nx = nor.getX(i); ny = nor.getY(i); nz = nor.getZ(i); }
        var luzFake = 0.86 + 0.14 * Math.max(0, ny) + 0.04 * Math.max(0, nz);
        // leve gradiente: fundo da cabine um pouco mais escuro que o alto
        luzFake *= 0.92 + 0.10 * Math.min(1, Math.max(0, (v.y - 0.35) / 0.85));
        cores[i * 3] = Math.min(1, c.r * luzFake);
        cores[i * 3 + 1] = Math.min(1, c.g * luzFake);
        cores[i * 3 + 2] = Math.min(1, c.b * luzFake);
        n++;
      }
      if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
      else g.attributes.color.copyArray(cores);
      g.attributes.color.needsUpdate = true;
      o.material = matUnico;
    }
    console.log('[amb] cor por regiao: ' + n + ' vertices (couro/porta/painel/carpete/teto/alu)');
    return n;
  }

  // ================================================== INTERIOR MODELADO DO C5 (peças)
  // Peças construídas em geometria própria, medidas no referencial do carro a partir da foto
  // interior do C5 (Light Oak): tampa do painel caramelo com saídas de ar redondas, painel
  // frontal preto, console central em alumínio com alavanca e freio de mão, forros de porta
  // com apoio de braço e alto-falante, bancos de couro, carpete e teto em tecido.
  function kitInteriorC5(carro, olho) {
    if (!carro) return null;
    var velho = carro.getObjectByName('kit-interior');
    if (velho) carro.remove(velho);

    var grao   = texGrao();
    var couro  = new THREE.MeshPhongMaterial({ name: 'kit-couro',  color: 0xC9A878, map: grao, specular: 0x2a2118, shininess: 12 });
    var couroE = new THREE.MeshPhongMaterial({ name: 'kit-couro2', color: 0xB79767, map: grao, specular: 0x2a2118, shininess: 10 });
    var preto  = new THREE.MeshPhongMaterial({ name: 'kit-preto',  color: 0x1B1C1F, specular: 0x0e0f11, shininess: 20 });
    var alu    = new THREE.MeshPhongMaterial({ name: 'kit-alu',    color: 0xB9C0C7, map: texRegiao('alu'), specular: 0xd8dee4, shininess: 70 });
    var tecido = new THREE.MeshPhongMaterial({ name: 'kit-tecido', color: 0x8C857A, map: texRegiao('teto'), specular: 0x101114, shininess: 4 });
    var carpet = new THREE.MeshPhongMaterial({ name: 'kit-carpete',color: 0x17140F, map: texRegiao('carpete'), specular: 0x08090a, shininess: 3 });
    var cromo  = new THREE.MeshPhongMaterial({ name: 'kit-cromo',  color: 0xD6DCE1, specular: 0xffffff, shininess: 120 });

    var G = new THREE.Group(); G.name = 'kit-interior';
    function cx(w, h, d, mat, x, y, z, rx) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); if (rx) m.rotation.x = rx;
      G.add(m); return m;
    }
    function cyl(r, h, mat, x, y, z, rx) {
      var m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), mat);
      m.position.set(x, y, z); if (rx) m.rotation.x = rx;
      G.add(m); return m;
    }

    // PAINEL — tudo 2-4 cm À FRENTE do casco do modelo (senão o casco cobre a peça):
    // a superfície do painel do modelo está em z ~0,30 medida por raio do olho.
    cx(1.70, 0.050, 0.15, couro, 0, 0.900, 0.330, -0.15);         // tampa do painel (caramelo)
    cx(1.70, 0.26, 0.05, preto, 0, 0.800, 0.322);                  // painel frontal (preto)
    cx(1.70, 0.045, 0.07, preto, 0, 0.700, 0.315);                 // friso inferior
    [[-0.52, 0.855], [-0.18, 0.862], [0.62, 0.845]].forEach(function (pz) {
      cyl(0.058, 0.026, couro, pz[0], pz[1], 0.312, Math.PI / 2);
      cyl(0.045, 0.030, preto, pz[0], pz[1], 0.308, Math.PI / 2);
    });
    cx(0.15, 0.090, 0.026, alu, 0.16, 0.800, 0.318);               // difusor central (alumínio)

    // CONSOLE CENTRAL
    cx(0.25, 0.26, 0.62, couro, 0, 0.585, 0.02);                   // túnel forrado
    cx(0.23, 0.018, 0.50, alu, 0, 0.722, 0.04, -0.02);             // tampa em alumínio escovado
    cyl(0.018, 0.15, cromo, 0, 0.795, 0.10);                       // haste do câmbio
    (function () {
      var k = new THREE.Mesh(new THREE.SphereGeometry(0.040, 16, 12), couroE);
      k.position.set(0, 0.868, 0.098); k.scale.set(1, 0.8, 1); G.add(k);
    })();
    cx(0.05, 0.04, 0.22, preto, -0.07, 0.745, -0.14, 0.16);        // freio de mão
    cx(0.16, 0.016, 0.14, alu, 0.03, 0.735, -0.30);                // porta-copos
    cyl(0.048, 0.014, preto, -0.02, 0.740, -0.28);
    cyl(0.048, 0.014, preto, 0.08, 0.740, -0.28);

    // PORTAS — forro 3 cm para dentro do casco (|x| do modelo ~0,78)
    [-1, 1].forEach(function (s) {
      cx(0.045, 0.34, 0.86, couro, s * 0.742, 0.775, 0.02);        // forro caramelo
      cx(0.09, 0.06, 0.42, couroE, s * 0.685, 0.665, 0.0);         // apoio de braço
      cx(0.045, 0.045, 0.13, cromo, s * 0.715, 0.80, -0.26);       // maçaneta
      var sp = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.026, 20), preto);
      sp.position.set(s * 0.725, 0.655, -0.18); sp.rotation.z = Math.PI / 2; G.add(sp);
      var cone = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.02, 18), couroE);
      cone.position.set(s * 0.718, 0.655, -0.18); cone.rotation.z = Math.PI / 2; G.add(cone);
    });

    // BANCOS — deslocados para fora do casco do modelo (x ±0,40)
    [0.40, -0.40].forEach(function (x) {
      cx(0.44, 0.12, 0.48, couro, x, 0.565, -0.34);                // assento
      cx(0.44, 0.50, 0.13, couro, x, 0.80, -0.58, 0.16);           // encosto
      cx(0.09, 0.38, 0.11, couroE, x + 0.185, 0.78, -0.58, 0.16);
      cx(0.09, 0.38, 0.11, couroE, x - 0.185, 0.78, -0.58, 0.16);
      cx(0.42, 0.055, 0.15, preto, x, 0.90, -0.97, 0.16);          // descanso de cabeça
    });

    // CARPETE E TETO
    var carp = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.02, 1.00), carpet);
    carp.position.set(0, 0.345, -0.16); G.add(carp);
    var teto = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.02, 1.20), tecido);
    teto.position.set(0, 1.150, -0.10); G.add(teto);

    carro.add(G);
    console.log('[amb] kit interior C5: ' + G.children.length + ' pecas modeladas');
    return G;
  }

  function ajeitarInterior(carro) {
    if (!carro) return 0;
    var tex = texCouro(), n = 0;
    carro.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var ms = Array.isArray(o.material) ? o.material : [o.material];
      var trocou = false;
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (!m || !/interior/i.test(m.name || '') || m.map) continue;
        // Lambert não tem specular: vira Phong para o couro ter brilho baixo de verdade
        var novo = new THREE.MeshPhongMaterial({
          name: m.name, color: 0x14161a, map: tex,
          specular: 0x0a0a0c, shininess: 9, side: m.side
        });
        ms[i] = novo; trocou = true; n++;
      }
      if (trocou) o.material = Array.isArray(ms) ? ms : ms[0];
    });
    if (n) console.log('[amb] interior texturizado: ' + n + ' material(is) de couro');
    return n;
  }

  // ------------------------------------------------- QUADRO DE INSTRUMENTOS (C5)
  // 15/11 (dono: "é pra você colocar textura, cores, materiais etc. no interior da corvette").
  // Modelado em código, foto do C5 como referência: bolha oval com 2 relógios grandes
  // (conta-giros 0-7000 com zona vermelha em 6.500 e velocímetro 0-320 km/h) e 4 pequenos
  // (combustível, temperatura, volts, pressão de óleo), números brancos e ponteiro laranja.
  var _texCluster = null;
  function texClusterC5() {
    if (_texCluster) return _texCluster;
    _texCluster = canvasTex(1024, 512, function (g, W, H) {
      // A BOLHA DO C5 É OVAL: pinta dentro de uma elipse e deixa o resto TRANSPARENTE,
      // senão a placa aparece como retângulo preto colado no painel (defeito medido no frame).
      g.clearRect(0, 0, W, H);
      g.save();
      g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.495, H * 0.475, 0, 0, 6.2832); g.clip();
      // fundo preto fosco com vinheta (o cluster do C5 é preto)
      g.fillStyle = '#0a0b0d'; g.fillRect(0, 0, W, H);
      var gr = g.createRadialGradient(W * 0.5, H * 0.55, 40, W * 0.5, H * 0.55, W * 0.55);
      gr.addColorStop(0, 'rgba(40,42,46,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);

      function mostrador(cx, cy, r, max, passo, rotulo, zona) {
        g.save();
        g.beginPath(); g.arc(cx, cy, r * 1.06, 0, 6.2832);
        g.fillStyle = '#101114'; g.fill();
        g.strokeStyle = '#3a3d42'; g.lineWidth = 3; g.stroke();
        var a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
        // zona vermelha
        if (zona) {
          g.beginPath(); g.arc(cx, cy, r * 0.98, a0 + (a1 - a0) * zona, a1);
          g.strokeStyle = '#c2261e'; g.lineWidth = 9; g.stroke();
        }
        g.textAlign = 'center'; g.textBaseline = 'middle';
        for (var i = 0; i <= passo; i++) {
          var t = i / passo, a = a0 + (a1 - a0) * t;
          var maior = (i % 1 === 0);
          var r1 = r * 0.96, r2 = r * (maior ? 0.80 : 0.88);
          g.strokeStyle = maior ? '#f2f4f7' : '#8b9097';
          g.lineWidth = maior ? 4 : 2;
          g.beginPath();
          g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
          g.stroke();
          if (maior) {
            var tx = cx + Math.cos(a) * r * 0.66, ty = cy + Math.sin(a) * r * 0.66;
            g.fillStyle = '#eef1f5'; g.font = 'bold ' + Math.round(r * 0.19) + 'px sans-serif';
            g.fillText(String(Math.round(max * t)), tx, ty);
          }
        }
        g.fillStyle = '#9aa0a8'; g.font = Math.round(r * 0.13) + 'px sans-serif';
        g.fillText(rotulo, cx, cy + r * 0.42);
        // ponteiro laranja (posição de marcha lenta)
        var ap = a0 + (a1 - a0) * 0.06;
        g.strokeStyle = '#f07022'; g.lineWidth = 6; g.lineCap = 'round';
        g.beginPath(); g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(ap) * r * 0.72, cy + Math.sin(ap) * r * 0.72); g.stroke();
        g.fillStyle = '#d8dade'; g.beginPath(); g.arc(cx, cy, r * 0.07, 0, 6.2832); g.fill();
        g.restore();
      }
      // dois grandes
      mostrador(W * 0.27, H * 0.52, H * 0.34, 7, 7, 'x1000 RPM', 0.82);
      mostrador(W * 0.73, H * 0.52, H * 0.34, 320, 8, 'km/h', 0);
      // quatro pequenos na faixa de baixo
      var xs = [0.34, 0.44, 0.56, 0.66];
      for (var i = 0; i < 4; i++) mostrador(W * xs[i], H * 0.90, H * 0.10, 100, 2, '', 0);
      // nome do carro gravado entre os dois grandes
      g.fillStyle = '#c9ced6'; g.font = 'bold 26px serif'; g.textAlign = 'center';
      g.fillText('CORVETTE', W * 0.50, H * 0.30);
      g.restore();   // fim do recorte oval
    });
    return _texCluster;
  }

  // placa do quadro assentada no oval do próprio modelo (posição medida por raio do olho)
  function clusterC5(carro, olho) {
    if (!carro || !olho) return null;
    var P = new THREE.Vector3(0.305, 0.860, 0.325);    // medido por raycast do olho (raio 0,63 m), ajustado no frame
    var tex = texClusterC5();
    var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    var pl = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), mat);
    pl.name = 'cluster-c5';
    pl.position.copy(P.clone().lerp(new THREE.Vector3(olho[0], olho[1], olho[2]), 0.06));
    carro.add(pl);
    carro.updateMatrixWorld(true);
    pl.lookAt(carro.localToWorld(new THREE.Vector3(olho[0], olho[1], olho[2])));
    return pl;
  }

  function texturaMostrador() {
    return canvasTex(256, 256, function (g, w) {
      var C = 128;
      g.fillStyle = '#0b0d10';
      g.beginPath(); g.arc(C, C, 127, 0, 6.2832); g.fill();
      g.strokeStyle = '#8d939b'; g.lineWidth = 6;
      g.beginPath(); g.arc(C, C, 118, 0, 6.2832); g.stroke();
      for (var i = 0; i <= 20; i++) {
        var a = -2.356 + (i / 20) * 4.712;          // 135° .. 405°
        var r1 = 108, r2 = (i % 4 === 0) ? 84 : 94;
        g.strokeStyle = (i % 4 === 0) ? '#e9eff7' : '#7f8790';
        g.lineWidth = (i % 4 === 0) ? 5 : 3;
        g.beginPath(); g.moveTo(C + Math.cos(a) * r1, C + Math.sin(a) * r1);
        g.lineTo(C + Math.cos(a) * r2, C + Math.sin(a) * r2); g.stroke();
      }
      g.strokeStyle = '#e0612a'; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(C, C); g.lineTo(C + Math.cos(-2.356) * 78, C + Math.sin(-2.356) * 78); g.stroke();
      g.fillStyle = '#2a2e34'; g.beginPath(); g.arc(C, C, 12, 0, 6.2832); g.fill();
    });
  }

  function construirPainelCockpit() {
    var G = new THREE.Group();
    G.name = 'cockpit_proc';

    // (o slab de painel do 1o build saiu: ficava COPLANAR ao cowl do modelo a 0,355 m e brigava
    //  com ele no z-buffer. O cowl do modelo, escurecido, e' a superficie do painel.)

    // --- cluster (dois mostradores) em cima do cowl, atras do volante
    var matCluster = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.94, metalness: 0.03 });
    var base = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.115, 0.028), matCluster);
    base.position.set(0, -0.185, 0.570);
    base.rotation.x = -0.30;     // face inclinada para cima/olho
    G.add(base);
    var texMost = texturaMostrador();
    // mostradores na face que OLHA PARA O MOTORISTA (-z do cluster): no 1o ajuste ficaram
    // no lado de tras da placa e nao apareciam em nenhuma posicao.
    var geoMost = new THREE.CircleGeometry(0.046, 24);
    var matMost = new THREE.MeshBasicMaterial({ map: texMost });
    var mostEsq = new THREE.Mesh(geoMost, matMost);
    mostEsq.position.set(-0.074, 0, -0.016);
    mostEsq.rotation.y = Math.PI;
    base.add(mostEsq);
    var mostDir = new THREE.Mesh(geoMost, matMost);
    mostDir.position.set(0.074, 0, -0.016);
    mostDir.rotation.y = Math.PI;
    mostDir.rotation.z = -0.9;   // ponteiro em outra posicao
    base.add(mostDir);

    // --- volante (3 raios): grupo interno gira com a curva da pista
    var vol = new THREE.Group();
    vol.name = 'volante';
    vol.position.set(VOLANTE.centro[0], VOLANTE.centro[1], VOLANTE.centro[2]);
    vol.rotation.x = VOLANTE.tilt;
    var aro = new THREE.Group();
    vol.add(aro);
    var matCouro = new THREE.MeshStandardMaterial({ color: 0x121417, roughness: 0.94, metalness: 0.02 });
    var matAlu = new THREE.MeshStandardMaterial({ color: 0x6f757d, roughness: 0.55, metalness: 0.45 });
    aro.add(new THREE.Mesh(new THREE.TorusGeometry(VOLANTE.raio, VOLANTE.tubo, 10, 40), matCouro));
    var cubo = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.055, 20), matCouro);
    cubo.rotation.x = Math.PI / 2;
    cubo.position.z = -0.014;
    aro.add(cubo);
    var angRaios = [Math.PI * 50 / 180, Math.PI * 130 / 180, -Math.PI / 2];
    for (var s = 0; s < 3; s++) {
      var ang = angRaios[s];
      var raio = new THREE.Mesh(new THREE.BoxGeometry(VOLANTE.raio * 0.86, 0.020, 0.012), matAlu);
      raio.position.set(Math.cos(ang) * VOLANTE.raio * 0.5, Math.sin(ang) * VOLANTE.raio * 0.5, 0);
      raio.rotation.z = ang;
      aro.add(raio);
    }
    G.add(vol);
    G.userData.aro = aro;
    G.userData.cluster = base;
    G.userData.volante = vol;
    G.visible = false;   // so no modo cockpit
    return G;
  }

  // ---- BOCA DO ARCO (ciclo 3). A boca do para-lama vem folgada na DIANTEIRA e o dono
  // le isso como "roda pequena". Medido: dianteira folgada, traseira ja encostada.
  // O aperto radial uniforme de 23:39 melhorou a frente e enterrou o pneu traseiro
  // dentro do para-lama -> aqui o aperto e SO no par dianteiro (z > 0 em RODAS_C5).
  // CICLO 4: UMA passada com forca 0,92 parava em 0,068 m (medido, c3_shot). Cada passada
  // leva a folga a 92% do alvo, entao a convergencia e geometrica e repetivel:
  // 3 passadas -> ~0,039 m. ?passes=N (0..6) para A/B no MESMO build.
  var ARCO = { folgaAlvo: 0.038, faixa: 0.110, forca: 0.92, soDianteira: true, passes: 3 };
  function apertarArco(carro, rodas) {
    if (!carro || !rodas || !rodas.length) return null;
    var nPasses = ARCO.passes;
    var mP = /[?&]passes=(\d+)/.exec(location.search || '');
    if (mP) {
      var vp = parseInt(mP[1], 10);
      if (vp >= 0 && vp <= 6) nPasses = vp;
    }
    var alvoRodas = rodas.filter(function (w) {
      return !ARCO.soDianteira || w.z > 0;
    });
    if (!alvoRodas.length) return null;
    carro.updateMatrixWorld(true);
    var carInv = new THREE.Matrix4().copy(carro.matrixWorld).invert();
    var vistos = {}, mexidos = 0, porRoda = [], maiorD = 0, passadas = 0;
    for (var k = 0; k < alvoRodas.length; k++) porRoda.push(0);
    var p = new THREE.Vector3(), q = new THREE.Vector3();
    var mInv = new THREE.Matrix4();
    for (var pass = 0; pass < nPasses; pass++) {
      vistos = {};
      carro.traverse(function (o) {
        if (!o.isMesh || o.visible === false || o.name === 'rodas') return;
        if (o.parent && o.parent.name === 'rodas') return;
        var g = o.geometry;
        if (!g || !g.attributes || !g.attributes.position) return;
        if (vistos[g.uuid]) return;              // geometria compartilhada: mexe uma vez so
        vistos[g.uuid] = 1;
        var pos = g.attributes.position;
        mInv.copy(o.matrixWorld).invert();
        var tocou = false;
        for (var i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).applyMatrix4(carInv);
          for (var k2 = 0; k2 < alvoRodas.length; k2++) {
            var w = alvoRodas[k2];
            var dz = p.z - w.z;
            if (dz > 0.5 || dz < -0.5) continue;
            var dy = p.y - w.y;
            var d = Math.sqrt(dz * dz + dy * dy);
            var r0 = w.r + ARCO.folgaAlvo, r1 = r0 + ARCO.faixa;
            if (d <= r0 || d >= r1) continue;
            // peso maximo na boca do arco e zero na borda externa => aperta sem vincos
            var t = (d - r0) / ARCO.faixa;
            var wt = 1 - t * t * (3 - 2 * t);
            var sc = (d - (d - r0) * wt * ARCO.forca) / d;
            p.set(p.x, w.y + dy * sc, w.z + dz * sc);
            tocou = true; mexidos++; porRoda[k2]++; if (d > maiorD) maiorD = d;
            break;
          }
          if (tocou) {
            q.copy(p).applyMatrix4(carro.matrixWorld).applyMatrix4(mInv);
            pos.setXYZ(i, q.x, q.y, q.z);
            tocou = false;
          }
        }
        pos.needsUpdate = true;
        if (g.computeBoundingSphere) g.computeBoundingSphere();
        if (g.computeBoundingBox) g.computeBoundingBox();
      });
      passadas++;
    }
    return { mexidos: mexidos, porRoda: porRoda, folgaAlvo: ARCO.folgaAlvo,
             faixa: ARCO.faixa, forca: ARCO.forca, soDianteira: ARCO.soDianteira,
             rodas: alvoRodas.length, dMax: +maiorD.toFixed(3), passadas: passadas };
  }


  // ---------------------------------------------------------------- cena base
  function base(container, opcoes) {
    var R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    R.setSize(container.clientWidth, container.clientHeight, false);
    R.shadowMap.enabled = false;                       // orçamento: nada de sombra dinâmica
    R.outputEncoding = THREE.sRGBEncoding;
    container.appendChild(R.domElement);

    var scene = new THREE.Scene();
    window.__cena = scene;   // CICLO 5: era escrito ANTES de a scene existir (var hoisted) e ficava undefined
    var camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.1, 1200);
    window.__camera = camera;   // QA: sonda do ceu projeta a meridia da emenda

    scene.fog = new THREE.Fog(opcoes.fogCor, opcoes.fogNear, opcoes.fogFar);

    // céu: esfera invertida com gradiente assado. Fica num grupo que SEGUE a câmera:
    // a pista tem 1,2 km e a esfera tem raio 900 — sem isto o céu some no fim do traçado.
    // CICLO 5: wrapS repetido (era ClampToEdge) — com a textura periodica a filtragem da
    // emenda passa a casar x=0 com x=1023 em vez de repetir a borda.
    var texDomo = texCeu(!!opcoes.noite);
    texDomo.wrapS = THREE.RepeatWrapping;
    texDomo.wrapT = THREE.ClampToEdgeWrapping;
    texDomo.needsUpdate = true;
    var ceu = new THREE.Mesh(
      new THREE.SphereGeometry(900, 16, 12),
      new THREE.MeshBasicMaterial({ map: texDomo, side: THREE.BackSide, fog: false, depthWrite: false })
    );
    ceu.name = 'ceu';
    var grupoCeu = new THREE.Group();
    grupoCeu.add(ceu);
    scene.add(grupoCeu);

    // luz única, barata: ambiente + direcional (sem sombra)
    scene.add(new THREE.HemisphereLight(opcoes.ceuLuz || 0xbfd4ff, opcoes.soloLuz || 0x8a6a44, opcoes.noite ? 0.55 : 0.85));
    var sol = new THREE.DirectionalLight(opcoes.noite ? 0xa8bcd8 : 0xffe6c0, opcoes.noite ? 0.22 : 0.65);
    sol.position.set(-60, 80, 40);
    scene.add(sol);
    // luz de recorte: sem ela o painel lateral fica chapado (hemisfério não desenha forma)
    var recorte = new THREE.DirectionalLight(opcoes.noite ? 0x9fb4d0 : 0xfff2dc, opcoes.noite ? 0.18 : 0.55);
    recorte.position.set(70, 35, -90);
    scene.add(recorte);
    var recorte2 = new THREE.DirectionalLight(0xdfe8f5, 0.28);
    recorte2.position.set(10, 12, 90);
    scene.add(recorte2);

    window.addEventListener('resize', function () {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      R.setSize(container.clientWidth, container.clientHeight, false);
    });

    return { R: R, scene: scene, camera: camera, ceu: grupoCeu };
  }

  function chaoPlano(scene, tam, tex, rep) {
    var t = tex.clone(); t.needsUpdate = true;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep, rep);
    var g = new THREE.PlaneGeometry(tam, tam, 1, 1);
    var m = new THREE.MeshBasicMaterial({ map: t });   // cor assada na textura: sem luz
    var mesh = new THREE.Mesh(g, m);
    mesh.rotation.x = -Math.PI / 2;
    scene.add(mesh);
    return mesh;
  }

  function blob(scene, tex, x, z, w, l, opac) {
    // SOMBRA DE CONTATO: blending normal com a textura em ALFA (rgba preto -> transparente).
    // MultiplyBlending virava retângulo preto (a textura não é pré-multiplicada).
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, l),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false,
        opacity: opac === undefined ? 0.8 : opac }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, z);
    scene.add(m);
    return m;
  }


  // ---- cenário: assets gerados na placa (TRELLIS.2) e postos na cena
  function colocarAsset(scene, url, cfg, cb) {
    carregarCarro(url, function (err, root) {
      if (err || !root) { console.log('[amb] asset falhou: ' + url); cb && cb(null); return; }
      prepararCarro(root);
      var box = new THREE.Box3().setFromObject(root);
      var tam = new THREE.Vector3(); box.getSize(tam);
      var alvo = cfg.largura || 8;                       // metros de largura desejada
      var k = alvo / Math.max(tam.x, tam.z, 0.001);
      root.scale.setScalar(k);
      var b2 = new THREE.Box3().setFromObject(root);
      root.position.set(cfg.x || 0, -(b2.min.y) + (cfg.y || 0), cfg.z || 0);
      root.rotation.y = cfg.rotY || 0;
      root.name = 'cenario';
      scene.add(root);
      cb && cb(root);
    });
  }

  // ---------------------------------------------------------------- LOBBY
  AMB.lobby = function (container, opcoes) {
    opcoes = opcoes || {};
    var b = base(container, { fogCor: 0xd9b48a, fogNear: 40, fogFar: 320, ceuLuz: 0xffd9b0, soloLuz: 0x8a6a44 });
    var scene = b.scene, camera = b.camera, R = b.R;

    chaoPlano(scene, 420, texDeserto(), 34);
    var asf = chaoPlano(scene, 30, texAsfalto(), 1);
    asf.position.y = 0.01;
    asf.material.map.repeat.set(0.35, 1.2);

    // o letreiro vem no próprio motel gerado; aqui só um portal de madeira na entrada
    var portal = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.4, 0.4),
      new THREE.MeshBasicMaterial({ color: 0x6b4a30 }));
    portal.position.set(9, 2.7, -12);
    scene.add(portal);

    var sombra = texSombra();

    // SILHUETA DE MORROS: bute de TOPO CHATO, 7 lados (o cone de 5 lados lia como pirâmide —
    // foi a queixa do dono: "esses morros que parecem pirâmides"). 1 draw call.
    var geoMorro = new THREE.CylinderGeometry(0.78, 1.30, 1, 7, 1, false);
    var matMorro = new THREE.MeshBasicMaterial({ color: 0x6b4a3a, fog: true });
    var morros = new THREE.InstancedMesh(geoMorro, matMorro, 14);
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    var seed = { s: 7 };
    for (var i = 0; i < 14; i++) {
      var ang = (i / 14) * Math.PI * 2;
      var dist = 150 + rand(seed) * 90;
      var alt = 22 + rand(seed) * 40;
      v.set(Math.cos(ang) * dist, alt / 2 - 2, Math.sin(ang) * dist);
      sc.set(38 + rand(seed) * 40, alt, 38 + rand(seed) * 40);
      m4.compose(v, q, sc);
      morros.setMatrixAt(i, m4);
    }
    morros.instanceMatrix.needsUpdate = true;
    scene.add(morros);

    // dois carros: o meu e o do outro
    var carros = { p1: null, p2: null };
    var refs = { p1: null, p2: null };
    carregarCarro(opcoes.modelo || '/models/sketchfab/c5_amb.glb', function (err, root) {
      if (err || !root) { console.log('[amb] carro falhou', err); return; }
      var box = new THREE.Box3().setFromObject(root);
      var tam = new THREE.Vector3(); box.getSize(tam);
      var escala = 4.55 / Math.max(tam.x, tam.z);   // C5 real: 4,55 m
      root.scale.setScalar(escala);
      root.rotation.y = -Math.PI / 2;
      root.traverse(function (o) { if (o.isMesh) { o.frustumCulled = true; o.castShadow = false; } });

      // assenta no chão: y = -min.y da caixa já escalada (antes ficava flutuando)
      var bx = new THREE.Box3().setFromObject(root);
      var yChao = -bx.min.y;

      var c1 = root.clone(true);
      c1.position.set(-2.4, yChao, 0);
      c1.rotation.y = 0.30;
      scene.add(c1);
      carros.p1 = c1; refs.p1 = root;

      var c2 = root.clone(true);
      c2.position.set(2.4, yChao, 0.4);
      c2.rotation.y = -0.30;
      scene.add(c2);
      carros.p2 = c2;

      blob(scene, sombra, -2.4, 0, 3.0, 6.2);
      blob(scene, sombra, 2.4, 0.4, 3.0, 6.2);

      prepararCarro(c1); prepararCarro(c2);
      if (opcoes.cor1) pintarCarro(c1, opcoes.cor1);
      // BITOLA: RODAS_C5 já é a bitola correta deste casco (1,496 m entre centros, ficha do Z06).
      // Já tentei "corrigir pela caixa" duas vezes e piorei: num carro ROTACIONADO (0,30 rad) a
      // Box3 do mundo mede 3,35 m de largura em vez de 2,10 — vira 1,79x e joga a roda pra fora.
      porPneus(c1); porPneus(c2);
      var bY1 = new THREE.Box3().setFromObject(c1); var bY2 = new THREE.Box3().setFromObject(c2);
      c1.position.y = -bY1.min.y; c2.position.y = -bY2.min.y;
      if (opcoes.cor2) pintarCarro(c2, opcoes.cor2);
      if (opcoes.onCarregado) opcoes.onCarregado(carros);
    });

    colocarAsset(scene, '/models/amb/wigwam_motel.glb',
      { x: -12, z: -44, largura: 20, rotY: 0.22, y: -0.05 });

    camera.position.set(0, 2.4, 8.4);
    camera.lookAt(0, 1.1, 0);
    var ang = 0, auto = true;
    var orbL = { yaw: 0, pitch: 0.10, dist: 8.4 };
    var arrastando = false, ux = 0, uy = 0;
    var cvL = R.domElement;
    cvL.addEventListener('pointerdown', function (e) { arrastando = true; auto = false; ux = e.clientX; uy = e.clientY; });
    window.addEventListener('pointerup', function () { arrastando = false; });
    window.addEventListener('pointermove', function (e) {
      if (!arrastando) return;
      orbL.yaw -= (e.clientX - ux) * 0.006;
      orbL.pitch = Math.max(-0.05, Math.min(0.9, orbL.pitch + (e.clientY - uy) * 0.004));
      ux = e.clientX; uy = e.clientY;
    });
    cvL.addEventListener('wheel', function (e) {
      e.preventDefault();
      orbL.dist = Math.max(5, Math.min(26, orbL.dist + e.deltaY * 0.01));
    }, { passive: false });
    window.addEventListener('keydown', function (e) { if (e.code === 'KeyC') auto = !auto; });
    function frame() {
      // RODAS GIRANDO no lobby: mostruário. 1,2 rad/s no eixo da roda (X local). O lado
      // esquerdo gira ao contrário porque está espelhado 180° em Y.
      for (var iw = 0; iw < RODAS_GIRANDO.length; iw++) {
        var rw = RODAS_GIRANDO[iw];
        rw.rotation.x += (rw.userData.lado < 0 ? -1 : 1) * 0.02;
      }
      if (auto) { ang += 0.0016; orbL.yaw = Math.sin(ang * 6) * 0.55; }
      var cy = 1.2 + Math.sin(orbL.pitch) * orbL.dist;
      var rad = Math.cos(orbL.pitch) * orbL.dist;
      camera.position.set(Math.sin(orbL.yaw) * rad, cy, Math.cos(orbL.yaw) * rad);
      camera.lookAt(0, 1.05, 0);
      R.render(scene, camera);
      requestAnimationFrame(frame);
    }
    frame();

    return {
      carros: carros,
      pintar: function (quem, hex) { if (carros[quem]) return pintarCarro(carros[quem], hex); return 0; },
      info: function () { return { calls: R.info.render.calls, tri: R.info.render.triangles, cam: auto ? 'giro' : 'livre' }; }
    };
  };

  // ---------------------------------------------------------------- texturas novas
  function texAsfaltoRico() {
    return canvasTex(512, 1024, function (g, w, h) {
      g.fillStyle = '#2b2c2f'; g.fillRect(0, 0, w, h);
      // grão fino
      for (var i = 0; i < 14000; i++) {
        var v = 30 + Math.floor(Math.random() * 30);
        g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 3) + ',.5)';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // remendos de asfalto (a Rota 66 é feita de remendo)
      for (var k = 0; k < 9; k++) {
        g.fillStyle = 'rgba(30,31,34,.30)';
        var x = Math.random() * w, y = Math.random() * h;
        g.beginPath();
        g.ellipse(x, y, 26 + Math.random() * 70, 12 + Math.random() * 40, Math.random() * 3, 0, 6.283);
        g.fill();
      }
      // trincas
      g.strokeStyle = 'rgba(22,23,25,.28)'; g.lineWidth = 1;
      for (var c = 0; c < 7; c++) {
        g.beginPath();
        var cx = Math.random() * w, cy = Math.random() * h;
        g.moveTo(cx, cy);
        for (var s = 0; s < 4; s++) { cx += (Math.random() - .5) * 34; cy += (Math.random() - .3) * 40; g.lineTo(cx, cy); }
        g.stroke();
      }
      // MARCAS DE PNEU (o resto das marcas de pista é geometria própria: faixa amarela em
      // mesh separado NÃO tem como desalinhar; linha pintada na textura de asfalto sempre
      // acaba emendando torto quando o tile encontra a curva)
      g.fillStyle = 'rgba(26,26,28,.16)';
      g.fillRect(w * .22, 0, 26, h); g.fillRect(w * .70, 0, 26, h);
      // bordas brancas (constantes no eixo u → estas alinham sempre)
      g.fillStyle = '#cfcfc6';
      g.fillRect(26, 0, 7, h); g.fillRect(w - 33, 0, 7, h);
    });
  }

  // remendo: asfalto NOVO — tom SÓ um pouco mais escuro que o velho (remendo muito preto vira
  // "placa preta em cima da pista") e com borda irregular em alfa: na vida real a junção do
  // remendo esfarela e engole o asfalto velho, não tem canto de régua.
  function texRemendo() {
    return canvasTex(256, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#232529'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 4200; i++) {
        var v = 26 + Math.floor(Math.random() * 28);
        g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 4) + ',.55)';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // agregado graúdo do asfalto novo (o remendo é mais fechado que a pista velha)
      for (var j = 0; j < 300; j++) {
        g.fillStyle = 'rgba(78,76,74,.26)';
        g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
      // cordão de piche: fica na parte OPA do remendo (a erosão da borda não pode comê-lo,
      // senão o remendo vira mancha difusa e some a assinatura de reparo)
      g.strokeStyle = 'rgba(12,12,14,.72)'; g.lineWidth = 9; g.strokeRect(34, 34, w - 68, h - 68);
      g.strokeStyle = 'rgba(64,64,68,.28)'; g.lineWidth = 2; g.strokeRect(40, 40, w - 80, h - 80);
      // BORDA IRREGULAR: come a franja externa em dentes (junção esfarelada)
      g.globalCompositeOperation = 'destination-out';
      for (var k = 0; k < 760; k++) {
        var lado = k % 4;
        var x, y;
        if (lado === 0) { x = Math.random() * w; y = Math.random() * 20; }
        else if (lado === 1) { x = Math.random() * w; y = h - Math.random() * 20; }
        else if (lado === 2) { x = Math.random() * 20; y = Math.random() * h; }
        else { x = w - Math.random() * 20; y = Math.random() * h; }
        g.beginPath(); g.arc(x, y, 3 + Math.random() * 8, 0, 6.283); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    });
  }

  // marca de derrapagem: núcleo preto com ponta esfumada e falhas (pneu não deixa linha perfeita)
  function texDerrapagem() {
    return canvasTex(64, 512, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      var lg = g.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0, 'rgba(12,12,14,0)');
      lg.addColorStop(.14, 'rgba(12,12,14,.72)');
      lg.addColorStop(.55, 'rgba(8,8,10,.80)');
      lg.addColorStop(.86, 'rgba(8,8,10,.52)');
      lg.addColorStop(1, 'rgba(8,8,10,0)');
      g.fillStyle = lg; g.fillRect(5, 0, w - 10, h);
      // borda esfumada nas laterais
      g.globalCompositeOperation = 'destination-out';
      var lg2 = g.createLinearGradient(0, 0, w, 0);
      lg2.addColorStop(0, 'rgba(0,0,0,.95)'); lg2.addColorStop(.22, 'rgba(0,0,0,0)');
      lg2.addColorStop(.78, 'rgba(0,0,0,0)'); lg2.addColorStop(1, 'rgba(0,0,0,.95)');
      g.fillStyle = lg2; g.fillRect(0, 0, w, h);
      // falhas: a marca some e volta
      for (var i = 0; i < 22; i++) {
        g.fillStyle = 'rgba(0,0,0,' + (0.25 + Math.random() * 0.6) + ')';
        g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 9);
      }
      g.globalCompositeOperation = 'source-over';
    });
  }

  function texAreia() {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#c39a68'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 12000; i++) {
        var k = Math.random();
        g.fillStyle = k > .5 ? 'rgba(186,144,98,.45)' : 'rgba(210,172,124,.45)';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // manchas de vegetação seca e pedrisco
      for (var j = 0; j < 90; j++) {
        g.fillStyle = 'rgba(150,136,80,' + (0.08 + Math.random() * 0.16) + ')';
        g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 8 + Math.random() * 26, 0, 6.283); g.fill();
      }
    });
  }

  function texGrama() {
    return canvasTex(128, 128, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      for (var i = 0; i < 60; i++) {
        var x = 20 + Math.random() * (w - 40);
        var alt = 26 + Math.random() * 46;
        g.strokeStyle = 'rgba(' + (120 + Math.random() * 40) + ',' + (110 + Math.random() * 30) + ',' + (60 + Math.random() * 30) + ',.9)';
        g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (Math.random() - .5) * 14, h - alt * .6, x + (Math.random() - .5) * 20, h - alt);
        g.stroke();
      }
    });
  }

  function texNuvem() {
    return canvasTex(256, 128, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      for (var i = 0; i < 26; i++) {
        var x = 40 + Math.random() * (w - 80), y = 40 + Math.random() * (h - 70);
        var r = 16 + Math.random() * 34;
        var rg = g.createRadialGradient(x, y, 2, x, y, r);
        rg.addColorStop(0, 'rgba(255,255,255,.55)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
      }
    });
  }

  function texHaze() {
    return canvasTex(8, 256, function (g, w, h) {
      var lg = g.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0, 'rgba(232,196,150,0)');
      lg.addColorStop(.62, 'rgba(232,196,150,.55)');
      lg.addColorStop(1, 'rgba(240,208,166,.95)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
    });
  }

  // ---------------------------------------------------------------- ROTA 66
  AMB.rota66 = function (container, opcoes) {
    opcoes = opcoes || {};
    var noite = !!opcoes.noite;
    var b = base(container, {
      noite: noite,
      fogCor: noite ? 0x0e1424 : 0xdcc096,
      fogNear: noite ? 50 : 120,
      fogFar: noite ? 400 : 620,
      ceuLuz: noite ? 0x2a3a5a : 0xffe2bc,
      soloLuz: noite ? 0x201a1a : 0x9a7a52
    });
    var scene = b.scene, camera = b.camera, R = b.R;
    var m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), vv = new THREE.Vector3(), s2 = new THREE.Vector3();
    var seed = { s: 91 };

    // ---- chão (a pista termina em z=-1240: o chão tem de cobrir o traçado inteiro,
    // senão o deserto "acaba" no último terço e a pista flutua sobre o céu)
    var chao = chaoPlano(scene, 3400, texAreia(), 148);
    chao.position.y = -0.02;

    // ---- pista com ONduLAÇÃO (a irregularidade que faz o carro tremer)
    var COMP = 1240, PASSOS = 320, LARG = 9.6;
    var curva = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(10, 0, -170),
      new THREE.Vector3(-16, 0, -350),
      new THREE.Vector3(14, 0, -560),
      new THREE.Vector3(-8, 0, -790),
      new THREE.Vector3(4, 0, -1040),
      new THREE.Vector3(0, 0, -1240)
    ]);
    // perfil de altura da pista: duas senoides (uma longa, uma curta) — mesma função
    // usada para o carro e para a câmera, então o carro "lê" o asfalto
    function alturaPista(t) {
      // suavizado: era 0,167 m de pico em alta frequência (carro pulando); agora 0,052 m
      return Math.sin(t * 61.0) * 0.022 + Math.sin(t * 197.0 + 1.7) * 0.008 +
             Math.sin(t * 13.0) * 0.022;
    }
    function asperezaPista(t) {
      return (Math.abs(Math.sin(t * 177.0 + .4)) * 0.6 + Math.abs(Math.sin(t * 431.0)) * 0.4) * 0.55;
    }
    var pts = curva.getSpacedPoints(PASSOS);
    var posR = [], uvR = [], idxR = [], posS = [], uvS = [], idxS = [];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var t = i / (pts.length - 1);
      var y = alturaPista(t * 12);
      var n = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
      var lado = new THREE.Vector3(-n.z, 0, n.x);
      var a = p.clone().addScaledVector(lado, LARG / 2);
      var c = p.clone().addScaledVector(lado, -LARG / 2);
      // leve caimento (camber) para o lado de fora
      posR.push(a.x, y + 0.33, a.z, c.x, y + 0.28, c.z);
      uvR.push(0, t * 46, 1, t * 46);
      if (i < pts.length - 1) {
        var k = i * 2;
        idxR.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
      // acostamento de terra batida de cada lado (2 tiras)
      var a2 = p.clone().addScaledVector(lado, LARG / 2 + 1.7);
      var c2 = p.clone().addScaledVector(lado, -LARG / 2 - 1.7);
      var baseIdx = posS.length / 3;
      posS.push(a.x, y + 0.31, a.z, a2.x, -0.02, a2.z);
      posS.push(c.x, y + 0.31, c.z, c2.x, -0.02, c2.z);
      uvS.push(0, t * 30, 1, t * 30, 0, t * 30, 1, t * 30);
      if (i < pts.length - 1) {
        idxS.push(baseIdx, baseIdx + 1, baseIdx + 4, baseIdx + 1, baseIdx + 5, baseIdx + 4);
        idxS.push(baseIdx + 2, baseIdx + 6, baseIdx + 3, baseIdx + 3, baseIdx + 6, baseIdx + 7);
      }
    }
    var geoR = new THREE.BufferGeometry();
    geoR.setAttribute('position', new THREE.Float32BufferAttribute(posR, 3));
    geoR.setAttribute('uv', new THREE.Float32BufferAttribute(uvR, 2));
    geoR.setIndex(idxR); geoR.computeVertexNormals();
    var texR = texAsfaltoRico();
    texR.wrapT = THREE.RepeatWrapping;
    var meshPista = new THREE.Mesh(geoR, new THREE.MeshBasicMaterial({ map: texR, side: THREE.DoubleSide }));
    scene.add(meshPista);

    var geoS = new THREE.BufferGeometry();
    geoS.setAttribute('position', new THREE.Float32BufferAttribute(posS, 3));
    geoS.setAttribute('uv', new THREE.Float32BufferAttribute(uvS, 2));
    geoS.setIndex(idxS); geoS.computeVertexNormals();
    var texSh = texAreia(); texSh.wrapT = THREE.RepeatWrapping;
    var meshAcost = new THREE.Mesh(geoS, new THREE.MeshBasicMaterial({ map: texSh, color: 0xb08e66, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
    scene.add(meshAcost);

    // ---- instancing helper (1 draw call por família)
    function instancia(geoI, matI, n, colocar) {
      var im = new THREE.InstancedMesh(geoI, matI, n);
      var mm = new THREE.Matrix4();
      for (var i = 0; i < n; i++) { q0.identity(); colocar(i, vv, s2, q0); mm.compose(vv, q0, s2); im.setMatrixAt(i, mm); }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;          // instanced sem bounding recalculada era cortada pela câmera
      if (im.computeBoundingSphere) im.computeBoundingSphere();
      scene.add(im);
      return im;
    }
    function noLado(t, off) {
      var p = curva.getPointAt(Math.max(0, Math.min(1, t)));
      var d = curva.getTangentAt(Math.max(0, Math.min(1, t)));
      var lado = new THREE.Vector3(-d.z, 0, d.x);
      return p.clone().addScaledVector(lado, off);
    }

    // ================================================================ DETALHES DE PISTA
    // Item 7 da fila. Tudo aqui é geometria PRÓPRIA colada na curva: a ondulação da pista
    // (alturaPista) e o caimento lateral entram em cada vértice, então a marca não descola,
    // não flutua e não afunda no asfalto.
    // A pista tem CAIMENTO: a borda do lado `lado` está em y+0.33 e a outra em y+0.28 nos
    // 9,6 m de largura (0,33 no meio → 0,305). Marca plana "deitada" em cima disso flutua de
    // 0 a 5 cm conforme o lado — o remendo parecia uma placa preta solta. Agora cada vértice
    // herda a altura do asfalto na SUA posição lateral.
    function alturaLateral(t, off) {
      return alturaPista(t * 12) + 0.305 + 0.0052083 * off;
    }

    // fita = tira que segue a curva com largura `larg` centrada em `off`, colada no asfalto
    function fita(t0, t1, off, larg, passos, folga) {
      var n = Math.max(1, passos || 1);
      var fg = (folga === undefined) ? 0.008 : folga;
      var pos = [], uv = [], idx = [];
      for (var i = 0; i <= n; i++) {
        var t = t0 + (t1 - t0) * (i / n);
        var p = curva.getPointAt(Math.max(0, Math.min(1, t)));
        var d = curva.getTangentAt(Math.max(0, Math.min(1, t)));
        var ld = new THREE.Vector3(-d.z, 0, d.x).normalize();
        var oA = off + larg / 2, oC = off - larg / 2;
        var a = p.clone().addScaledVector(ld, oA);
        var c = p.clone().addScaledVector(ld, oC);
        pos.push(a.x, alturaLateral(t, oA) + fg, a.z, c.x, alturaLateral(t, oC) + fg, c.z);
        uv.push(0, i / n, 1, i / n);
        if (i < n) { var k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      return { pos: pos, uv: uv, idx: idx };
    }
    // junta várias fitas num só BufferGeometry = 1 draw call para a família inteira
    function juntaFitas(pedacos) {
      var pos = [], uv = [], idx = [], base = 0;
      for (var i = 0; i < pedacos.length; i++) {
        var f = pedacos[i];
        for (var a = 0; a < f.pos.length; a++) pos.push(f.pos[a]);
        for (var b = 0; b < f.uv.length; b++) uv.push(f.uv[b]);
        for (var c = 0; c < f.idx.length; c++) idx.push(f.idx[c] + base);
        base += f.pos.length / 3;
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    }

    // ---- 7.1 FAIXA AMARELA DUPLA (mesh próprio, não textura)
    // Padrão americano de duas mãos: a linha do lado esquerdo do eixo é SEMPRE contínua e a do
    // lado direito é tracejada nos retos (ultrapassagem liberada de um lado) e contínua nas
    // curvas (sem ultrapassagem). 15 cm cada, 8 cm de vão entre elas.
    // A grade de amostragem é a MESMA da pista (PASSOS): os vértices caem exatamente sobre a
    // malha do asfalto, então a faixa acompanha a ondulação sem ondular por conta própria.
    var CURVAS_T = [[0.050, 0.170], [0.570, 0.690]];
    function emCurva(t) {
      for (var i = 0; i < CURVAS_T.length; i++)
        if (t >= CURVAS_T[i][0] && t <= CURVAS_T[i][1]) return true;
      return false;
    }
    var fitasFaixa = [];
    for (var ft = 0; ft < PASSOS; ft++) {
      var ft0 = ft / PASSOS, ft1 = (ft + 1) / PASSOS;
      fitasFaixa.push(fita(ft0, ft1, -0.10, 0.13));                    // esquerda: contínua
      if (emCurva(ft0) || (ft % 3) === 0)                              // direita: cheia na curva
        fitasFaixa.push(fita(ft0, ft1, 0.10, 0.13));                   // tracejada 3,9 m / 7,7 m no reto
    }
    // cor TINTA, não cor de tela: com outputEncoding sRGB o hex sobe muito (0xcfae4a saía
    // amarelo-creme quase branco). 0xa8871e é o que aparece como amarelo de pista (~211,190,98).
    var meshFaixa = new THREE.Mesh(juntaFitas(fitasFaixa),
      new THREE.MeshBasicMaterial({ color: 0xa8871e, side: THREE.DoubleSide }));
    meshFaixa.name = 'faixa dupla pista';
    scene.add(meshFaixa);

    // ---- 7.2 REMENDOS de asfalto novo (placa preta com cordão de piche, 1 draw call)
    var REMENDOS = [   // [t do começo, deslocamento lateral, comprimento em m]
      [0.235, 2.3, 7.0], [0.412, -2.9, 5.2], [0.782, 1.4, 8.4], [0.905, -1.9, 5.8]
    ];
    var fitasRem = [];
    for (var rm = 0; rm < REMENDOS.length; rm++) {
      var rc = REMENDOS[rm][0], roff = REMENDOS[rm][1], rlen = REMENDOS[rm][2] / COMP;
      fitasRem.push(fita(rc, rc + rlen, roff, 3.0, 8, 0.006));
    }
    var texRem = texRemendo();
    var meshRem = new THREE.Mesh(juntaFitas(fitasRem),
      new THREE.MeshBasicMaterial({ map: texRem, transparent: true, depthWrite: false,
                                    side: THREE.DoubleSide }));
    meshRem.name = 'remendos asfalto';
    scene.add(meshRem);

    // ---- 7.3 MARCAS DE DERRAPAGEM nas entradas das duas curvas (par de pneus, 1 draw call)
    // Entram freando por fora da curva: duas tiras por evento, 1,56 m entre eixos, com ponta
    // esfumada e falhas na textura (linha de pneu perfeita não existe).
    var DERRAPAGENS = [   // [t0, t1, centro lateral]
      [0.048, 0.135, -2.15], [0.560, 0.648, 2.15]
    ];
    var fitasDer = [];
    for (var dr = 0; dr < DERRAPAGENS.length; dr++) {
      var d0 = DERRAPAGENS[dr][0], d1 = DERRAPAGENS[dr][1], dc = DERRAPAGENS[dr][2];
      fitasDer.push(fita(d0, d1, dc - 0.80, 0.22, 12));
      fitasDer.push(fita(d0, d1, dc + 0.80, 0.22, 12));
    }
    var texDer = texDerrapagem();
    texDer.anisotropy = 4;          // tira fina no asfalto: sem isso o mipmap borra as duas em uma
    var meshDer = new THREE.Mesh(juntaFitas(fitasDer),
      new THREE.MeshBasicMaterial({ map: texDer, transparent: true, opacity: 1.0,
                                    depthWrite: false, side: THREE.DoubleSide }));
    meshDer.name = 'derrapagem curvas';
    scene.add(meshDer);

    // ---- 7.4 TAMPAS DE BUEIRO esporádicas (1 InstancedMesh)
    var geoBueiro = new THREE.CylinderGeometry(0.42, 0.42, 0.035, 14);
    var matBueiro = new THREE.MeshBasicMaterial({ color: 0x0a0a0c });   // ferro: escuro de verdade
    var TBUEIRO = [0.302, 0.447, 0.712, 0.828, 0.958];
    instancia(geoBueiro, matBueiro, TBUEIRO.length, function (i, v, s, q) {
      var T = TBUEIRO[i];
      var off = (i % 2 ? 1 : -1) * 2.35;
      var p = noLado(T, off);
      v.copy(p); v.y = alturaLateral(T, off) + 0.026;   // assenta no caimento da pista
      s.set(1, 1, 1);
      q.setFromEuler(new THREE.Euler(0, rand(seed) * 6.28, 0));
    });

    // ---- balizadores refletores nas duas margens (o "pisca-pisca" de estrada americana)
    var geoBal = new THREE.BoxGeometry(0.10, 1.05, 0.10);
    var matBal = new THREE.MeshBasicMaterial({ color: 0xd8d2c4 });
    instancia(geoBal, matBal, 64, function (i, v, s, q) {
      var t = i / 63;
      var off = (i % 2 ? 1 : -1) * (LARG / 2 + 1.1);
      var p = noLado(t, off);
      v.copy(p); v.y = alturaPista(t * 12) + 0.85;
      s.set(1, 1, 1);
    });

    // ---- postes de telefone com travessa (um lado, espaçados)
    var geoPoste = new THREE.CylinderGeometry(0.10, 0.14, 7.6, 5);
    var matPoste = new THREE.MeshBasicMaterial({ color: 0x3a332c });
    instancia(geoPoste, matPoste, 20, function (i, v, s, q) {
      var t = (i + .5) / 20;
      var p = noLado(t, 11.5);
      v.copy(p); v.y = alturaPista(t * 12) + 4.1; s.set(1, 1, 1);
    });
    var geoTrave = new THREE.BoxGeometry(2.4, 0.12, 0.12);
    instancia(geoTrave, matPoste, 20, function (i, v, s, q) {
      var t = (i + .5) / 20;
      var p = noLado(t, 11.5);
      v.copy(p); v.y = alturaPista(t * 12) + 7.2; s.set(1, 1, 1);
    });

    // ---- CACTOS de verdade: tronco afunilado + topo arredondado + 2 braços em L
    // (elbow + subida) e uma flor em ~1 a cada 5. Tudo instanciado.
    var geoTronco = new THREE.CylinderGeometry(0.24, 0.34, 3.3, 8, 1, false);
    var geoTopo = new THREE.SphereGeometry(0.24, 8, 6);
    var geoBracoL = new THREE.CylinderGeometry(0.15, 0.17, 0.55, 6);   // deitado (saída do tronco)
    var geoBracoV = new THREE.CylinderGeometry(0.13, 0.15, 1.15, 6);   // em pé (subida)
    var geoFlor = new THREE.SphereGeometry(0.13, 6, 5);
    var matCacto = new THREE.MeshBasicMaterial({ color: 0x4f7040 });
    var matFlor = new THREE.MeshBasicMaterial({ color: 0xe8d36a });
    function lugarCacto(i, v, s, q) {
      var t = (i * 0.041) % 1;
      var off = (i % 2 ? 1 : -1) * (12 + rand(seed) * 26);
      var p = noLado(t, off);
      var k = 0.8 + rand(seed) * 0.85;
      v.copy(p); v.y = 1.65 * k;
      s.set(k, k, k);
      q.setFromEuler(new THREE.Euler(0, rand(seed) * 6.28, 0));
    }
    instancia(geoTronco, matCacto, 34, lugarCacto);
    instancia(geoTopo, matCacto, 34, function (i, v, s, q) {
      lugarCacto(i, v, s, q); v.y += 1.65 * s.y;
    });
    // braço direito: cotovelo deitado + subida
    instancia(geoBracoL, matCacto, 34, function (i, v, s, q) {
      lugarCacto(i, v, s, q); v.y += 0.55 * s.y; v.x += 0.26 * s.y;
      q.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    });
    instancia(geoBracoV, matCacto, 34, function (i, v, s, q) {
      lugarCacto(i, v, s, q); v.y += 1.05 * s.y; v.x += 0.50 * s.y;
      q.setFromEuler(new THREE.Euler(0, 0, 0));
    });
    // braço esquerdo (mais baixo)
    instancia(geoBracoL, matCacto, 34, function (i, v, s, q) {
      lugarCacto(i, v, s, q); v.y += 0.15 * s.y; v.x -= 0.24 * s.y;
      q.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
    });
    instancia(geoBracoV, matCacto, 34, function (i, v, s, q) {
      lugarCacto(i, v, s, q); v.y += 0.62 * s.y; v.x -= 0.46 * s.y;
      q.setFromEuler(new THREE.Euler(0, 0, 0));
    });
    instancia(geoFlor, matFlor, 7, function (i, v, s, q) {
      lugarCacto(i * 5, v, s, q); v.y += 1.78 * s.y;
    });

    // ---- GUARD-RAIL nas duas curvas: poste + barriga metálica
    var geoPosteGR = new THREE.BoxGeometry(0.12, 0.85, 0.12);
    var matGR = new THREE.MeshBasicMaterial({ color: 0x8d8f92 });
    var geoBarriga = new THREE.BoxGeometry(3.0, 0.28, 0.08);
    instancia(geoPosteGR, matGR, 60, function (i, v, s, q) {
      var t = (i < 30) ? 0.10 + i * 0.0022 : 0.62 + (i - 30) * 0.0022;
      var p = noLado(t, -6.4);
      v.copy(p); v.y = 0.45; s.set(1, 1, 1);
      var d = curva.getTangentAt(t);
      q.setFromEuler(new THREE.Euler(0, Math.atan2(d.x, d.z), 0));
    });
    instancia(geoBarriga, matGR, 60, function (i, v, s, q) {
      var t = (i < 30) ? 0.10 + i * 0.0022 : 0.62 + (i - 30) * 0.0022;
      var p = noLado(t, -6.4);
      v.copy(p); v.y = 0.78; s.set(1, 1, 1);
      var d = curva.getTangentAt(t);
      q.setFromEuler(new THREE.Euler(0, Math.atan2(d.x, d.z) + Math.PI / 2, 0));
    });

    // ---- MARCOS DE MILHA (poste branco + placa)
    var geoPosteMI = new THREE.CylinderGeometry(0.06, 0.06, 1.1, 5);
    var matPosteMI = new THREE.MeshBasicMaterial({ color: 0xdedad0 });
    instancia(geoPosteMI, matPosteMI, 16, function (i, v, s, q) {
      var t = (i + 0.5) / 16;
      var p = noLado(t, 7.2);
      v.copy(p); v.y = 0.55; s.set(1, 1, 1);
    });
    var geoPlacaMI = new THREE.BoxGeometry(0.34, 0.24, 0.03);
    var matPlacaMI = new THREE.MeshBasicMaterial({ color: 0x2e6b3c });
    instancia(geoPlacaMI, matPlacaMI, 16, function (i, v, s, q) {
      var t = (i + 0.5) / 16;
      var p = noLado(t, 7.2);
      v.copy(p); v.y = 1.02; s.set(1, 1, 1);
    });

    // ---- mato seco (billboards)
    var geoMato = new THREE.PlaneGeometry(1.5, 1.0);
    var matMato = new THREE.MeshBasicMaterial({ map: texGrama(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    instancia(geoMato, matMato, 260, function (i, v, s, q) {
      var t = (i * 0.017) % 1;
      var off = (i % 2 ? 1 : -1) * (8 + rand(seed) * 46);
      var p = noLado(t, off);
      v.copy(p); v.y = 0.45;
      var k = 0.7 + rand(seed) * 0.8; s.set(k, k, k);
      q0.setFromEuler(new THREE.Euler(0, rand(seed) * 6.28, 0));
    });

    // ---- pedras
    var geoPedra = new THREE.IcosahedronGeometry(1, 0);
    var matPedra = new THREE.MeshBasicMaterial({ color: 0x8a6a50 });
    instancia(geoPedra, matPedra, 56, function (i, v, s, q) {
      var t = (i * 0.019) % 1;
      var off = (i % 2 ? 1 : -1) * (16 + rand(seed) * 55);
      var p = noLado(t, off);
      var k = 0.4 + rand(seed) * 2.4;
      v.copy(p); v.y = k * 0.32; s.set(k, k * 0.62, k);
      q0.setFromEuler(new THREE.Euler(rand(seed), rand(seed) * 6.28, rand(seed)));
    });

    // ---- horizonte em 2 anéis: mesetas perto, serra longe (com cor por instância)
    var geoMeseta = new THREE.CylinderGeometry(0.62, 1.0, 1, 9, 1, false);   // topo chato = meseta, não pirâmide
    var matMeseta = new THREE.MeshBasicMaterial({ color: 0xffffff });
    var mesetas = new THREE.InstancedMesh(geoMeseta, matMeseta, 26);
    var qMesa = new THREE.Quaternion();
    var corA = new THREE.Color(0x9a6a4a), corB = new THREE.Color(0x7d543c);
    // meseta SEMPRE ao lado da pista, a 260..520 m de distância perpendicular:
    // assim nunca cai em cima da estrada (foi o defeito da primeira versão)
    for (var mi = 0; mi < 26; mi++) {
      var tm = (mi / 26 + 0.013);
      var sinal = (mi % 2 ? 1 : -1);
      var pp = noLado(tm, sinal * (380 + rand(seed) * 260));
      var alt = 14 + rand(seed) * 20;
      vv.set(pp.x, alt / 2 - 8, pp.z);
      s2.set(30 + rand(seed) * 34, alt, 30 + rand(seed) * 34);
      m4.compose(vv, qMesa, s2); mesetas.setMatrixAt(mi, m4);
      mesetas.setColorAt(mi, corA.clone().lerp(corB, rand(seed)));
    }
    mesetas.instanceMatrix.needsUpdate = true;
    mesetas.frustumCulled = false;
    if (mesetas.computeBoundingSphere) mesetas.computeBoundingSphere();
    if (mesetas.instanceColor) mesetas.instanceColor.needsUpdate = true;
    scene.add(mesetas);

    var geoSerra = new THREE.CylinderGeometry(0.30, 1.0, 1, 8, 1, true);   // serra: topo estreito, nunca bico
    var matSerra = new THREE.MeshBasicMaterial({ color: 0x8f7c8c, transparent: true, opacity: .8, fog: true });
    instancia(geoSerra, matSerra, 18, function (i, v, s, q) {
      var ts = i / 18 + 0.02;
      var sg = (i % 2 ? 1 : -1);
      var ps = noLado(ts, sg * (900 + rand(seed) * 380));
      var alt2 = 40 + rand(seed) * 70;
      v.set(ps.x, alt2 / 2 - 20, ps.z);
      s.set(90 + rand(seed) * 90, alt2, 90 + rand(seed) * 90);
    });

    // (bruma cilíndrica removida: mostrava emenda vertical no céu; o fog faz o horizonte)


    // ---- nuvens e sol (só de dia: à noite o céu é estrelado)
    if (!noite) {
    var solTex = canvasTex(128, 128, function (g, w, h) {
      var rg = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      rg.addColorStop(0, 'rgba(255,246,214,1)');
      rg.addColorStop(.35, 'rgba(255,226,160,.75)');
      rg.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = rg; g.fillRect(0, 0, w, h);
    });
    // (disco do sol removido: a placa 95x95 aparecia como faixa retangular no céu;
    //  o brilho do sol fica no gradiente do domo e na luz direcional)
    }

    // ---------------------------------------------------------------- MODO NOITE
    // ?noite=1 — céu estrelado (1 draw call), lua (1), letreiros de neon aditivos (1 cada),
    // poça de luz dos faróis na pista (1) e cenário escurecido. Zero luz dinâmica extra:
    // a pista é MeshBasicMaterial, então farol se faz com textura aditiva, não com SpotLight.
    var neonTex = null, poça = null;
    function escurecer(obj, k) {
      if (!noite || !obj) return;
      var f = k || 1;
      var ESC = new THREE.Color(0.30 * f, 0.34 * f, 0.48 * f);   // luar: azul, e bem mais escuro
      obj.traverse(function (o) {
        if (!o.isMesh && !o.isPoints && !o.isSprite) return;
        if (o.userData && o.userData.escuro) return;
        if (/^(ceu|estrelas|lua|neon|poca)/.test(o.name || '')) return;
        var mats = Array.isArray(o.material) ? o.material : [o.material];
        for (var i = 0; i < mats.length; i++) {
          var m = mats[i];
          if (!m || !m.color) continue;
          m.color.multiply(ESC);
          if (m.emissive) m.emissive.multiplyScalar(0.35);
        }
        if (o.userData) o.userData.escuro = true;
      });
    }

    if (noite) {
      // estrelas: pontos num raio fixo DENTRO do grupo do céu (acompanha a câmera)
      var NS = 1400;
      var posE = new Float32Array(NS * 3), corE = new Float32Array(NS * 3);
      for (var si = 0; si < NS; si++) {
        var u = rand(seed) * 2 - 1;                       // -1..1 (altura)
        var th = rand(seed) * 6.283185;
        var rr = Math.sqrt(Math.max(0, 1 - u * u));
        var Rr = 820;
        posE[si * 3] = Math.cos(th) * rr * Rr;
        posE[si * 3 + 1] = Math.abs(u) * Rr * 0.98 + 15;
        posE[si * 3 + 2] = Math.sin(th) * rr * Rr;
        var br = 0.55 + rand(seed) * 0.45;
        corE[si * 3] = br * 0.94; corE[si * 3 + 1] = br * 0.96; corE[si * 3 + 2] = br;
      }
      var gE = new THREE.BufferGeometry();
      gE.setAttribute('position', new THREE.BufferAttribute(posE, 3));
      gE.setAttribute('color', new THREE.BufferAttribute(corE, 3));
      var estrelas = new THREE.Points(gE, new THREE.PointsMaterial({
        size: 2.2, sizeAttenuation: false, vertexColors: true,
        transparent: true, opacity: 0.95, depthWrite: false, fog: false
      }));
      estrelas.name = 'estrelas';
      estrelas.frustumCulled = false;
      b.ceu.add(estrelas);

      // lua (sprite = sempre de frente para a câmera, 1 draw call)
      var luaTex = canvasTex(128, 128, function (g, w, h) {
        var rg = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
        rg.addColorStop(0, 'rgba(244,246,255,1)');
        rg.addColorStop(.30, 'rgba(226,232,248,.95)');
        rg.addColorStop(.42, 'rgba(200,214,240,.35)');
        rg.addColorStop(1, 'rgba(160,180,220,0)');
        g.fillStyle = rg; g.fillRect(0, 0, w, h);
      });
      var lua = new THREE.Sprite(new THREE.SpriteMaterial({
        map: luaTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending
      }));
      lua.name = 'lua';
      lua.scale.set(86, 86, 1);
      lua.position.set(-330, 340, -640);
      b.ceu.add(lua);

      // letreiros de neon: canvas transparente + blending aditivo = brilho sem glow caro
      function neon(texto, cor, t, off, alt, larg) {
        var tex = canvasTex(512, 192, function (g, w, h) {
          g.clearRect(0, 0, w, h);
          g.textAlign = 'center'; g.textBaseline = 'middle';
          var tam = 96;
          do {
            g.font = 'bold ' + tam + 'px Helvetica, Arial, sans-serif';
            tam -= 3;
          } while (g.measureText(texto).width > w - 70 && tam > 14);
          g.shadowColor = cor; g.shadowBlur = 30;
          g.fillStyle = cor;
          g.fillText(texto, w / 2, h / 2 + 4);
          g.lineWidth = 5; g.strokeStyle = cor;
          g.strokeRect(14, 14, w - 28, h - 28);
          g.shadowBlur = 0;
        });
        var p = noLado(t, off), pc = noLado(t, 0);
        var m = new THREE.Mesh(new THREE.PlaneGeometry(larg, larg * 0.375),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending,
                                       depthWrite: false, fog: false, side: THREE.DoubleSide }));
        m.name = 'neon ';
        m.position.set(p.x, alturaPista(t * 12) + alt, p.z);
        m.lookAt(pc.x, m.position.y, pc.z);
        scene.add(m);
        return m;
      }
      neon('ROUTE 66', '#ffd24a', 0.055, -13, 6.4, 13);
      neon("PETE'S GAS", '#ff5a3c', 0.18, 21, 7.6, 12);
      neon('MOTEL', '#3ce0ff', 0.52, -30, 8.4, 11);

      // poça de luz dos faróis varrendo o asfalto (some com a velocidade: aponta com o carro)
      var luzTex = canvasTex(128, 128, function (g, w, h) {
        var rg = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
        rg.addColorStop(0, 'rgba(255,246,214,.95)');
        rg.addColorStop(.45, 'rgba(255,232,170,.45)');
        rg.addColorStop(1, 'rgba(255,220,150,0)');
        g.fillStyle = rg; g.fillRect(0, 0, w, h);
      });
      neonTex = luzTex;
      poça = new THREE.Mesh(new THREE.PlaneGeometry(13, 34),
        new THREE.MeshBasicMaterial({ map: luzTex, transparent: true, blending: THREE.AdditiveBlending,
                                      depthWrite: false, opacity: 0.9, fog: false }));
      poça.name = 'poca';
      poça.rotation.x = -Math.PI / 2;
      scene.add(poça);
    }

    // escurece tudo o que já está na cena (assets assíncronos escurecem no próprio callback).
    // O deserto leva fator extra: areia clara é a maior superfície e sozinha "acende" a noite.
    escurecer(chao, 0.34);
    escurecer(meshAcost, 0.45);
    escurecer(meshPista, 0.85);
    // marcas de pista: escurecem pouco de propósito — sob luar a faixa amarela continua legível
    escurecer(meshFaixa, 1.15);
    escurecer(meshRem, 1.0);
    escurecer(meshDer, 1.0);
    escurecer(scene);


    // ---- cenário gerado na placa (1 draw call cada)
    function porNaPista(url, t, off, largura, rotY) {
      var p = noLado(t, off);
      colocarAsset(scene, url, {
        x: p.x, z: p.z, largura: largura, rotY: rotY || 0,
        y: alturaPista(t * 12) - 0.02
      }, function (root) { escurecer(root); });
    }
    porNaPista('/models/amb/pete_gas.glb', 0.18, 27, 15, 1.2);
    porNaPista('/models/amb/wigwam_motel.glb', 0.52, -34, 26, 0.5);
    porNaPista('/models/amb/williams_gas.glb', 0.74, 22, 13, -1.1);
    porNaPista('/models/amb/water_tower.glb', 0.62, 26, 12, 0.3);
    porNaPista('/models/amb/amboy_sign.glb', 0.88, -12, 4, 2.6);

    // ---- LETREIRO DO MOTEL, feito em código.
    // Item 6 da fila era "retry do motel_sign.glb": o gerador morreu 2x por OOM na placa e o
    // 404 ficava no console a cada load (console error = defeito). Solução sem asset pendente:
    // placa pintada em canvas + postes instanciados = 2 draw calls, zero requisição, zero 404.
    (function letreiroMotel() {
      var tS = 0.33, offS = -14;
      var pS = noLado(tS, offS), pC = noLado(tS, 0);
      var gS = new THREE.Group();
      gS.name = 'letreiro motel';
      gS.position.set(pS.x, alturaPista(tS * 12) - 0.02, pS.z);
      gS.rotation.y = Math.atan2(pC.x - pS.x, pC.z - pS.z);   // +Z da placa mira a pista

      var texLet = canvasTex(512, 256, function (c, w, h) {
        c.fillStyle = '#12503a'; c.fillRect(0, 0, w, h);            // fundo verde-garrafa
        c.fillStyle = '#efe3c4'; c.fillRect(10, 10, w - 20, h - 20); // moldura creme
        c.fillStyle = '#12503a'; c.fillRect(22, 22, w - 44, h - 44);
        // lâmpadas da borda (assadas na textura: zero luz na cena)
        c.fillStyle = '#ffd98a';
        for (var bx = 36; bx < w - 24; bx += 30) {
          c.beginPath(); c.arc(bx, 16, 4, 0, 6.284); c.fill();
          c.beginPath(); c.arc(bx, h - 16, 4, 0, 6.284); c.fill();
        }
        for (var by = 46; by < h - 34; by += 30) {
          c.beginPath(); c.arc(16, by, 4, 0, 6.284); c.fill();
          c.beginPath(); c.arc(w - 16, by, 4, 0, 6.284); c.fill();
        }
        c.textAlign = 'center'; c.textBaseline = 'middle';
        // texto ajustado à largura da placa (fonte cai até caber) — senão sobra verde e a
        // leitura some a 40 m de distância
        function linha(txt, tam, alvo, yy, cor, fonte) {
          var f = tam;
          do {
            c.font = 'bold ' + f + 'px ' + fonte;
            f -= 2;
          } while (c.measureText(txt).width > alvo && f > 10);
          c.fillStyle = cor;
          c.fillText(txt, w / 2, yy);
        }
        linha('WIGWAM', 46, w * 0.56, 58, '#efe3c4', 'Georgia, "Times New Roman", serif');
        linha('MOTEL', 104, w * 0.84, 128, '#f3e8cc', 'Georgia, "Times New Roman", serif');
        linha('VACANCY', 44, w * 0.58, 200, '#ff6a4a', 'Helvetica, Arial, sans-serif');
      });
      var placa = new THREE.Mesh(
        new THREE.PlaneGeometry(8.0, 4.0),
        new THREE.MeshBasicMaterial({ map: texLet, side: THREE.DoubleSide, fog: true })
      );
      placa.name = 'neon motel placa';     // prefixo 'neon' = não escurece à noite (letreiro aceso)
      placa.position.set(0, 6.3, 0);
      gS.add(placa);

      // postes: 1 InstancedMesh (2 pernas)
      var geoP = new THREE.BoxGeometry(0.22, 4.6, 0.22);
      var matP = new THREE.MeshBasicMaterial({ color: 0x2f2a24 });
      var postes = new THREE.InstancedMesh(geoP, matP, 2);
      var mP = new THREE.Matrix4(), vP = new THREE.Vector3(), sP = new THREE.Vector3(1, 1, 1), qP = new THREE.Quaternion();
      for (var pi = 0; pi < 2; pi++) {
        vP.set(pi ? 2.45 : -2.45, 2.3, 0.02);
        mP.compose(vP, qP, sP);
        postes.setMatrixAt(pi, mP);
      }
      postes.instanceMatrix.needsUpdate = true;
      postes.frustumCulled = false;
      if (postes.computeBoundingSphere) postes.computeBoundingSphere();
      gS.add(postes);

      scene.add(gS);
      escurecer(gS, 1.0);    // postes escurecem à noite; a placa é pulada pelo nome
    })();

    // ---- carro + câmera com sensação de velocidade
    _cenaRodas = scene;
    var carro = null, carroY = 0, prog = 0.02, vel = 0, sombraTex = texSombra(), blobCar = null, poeira = null;
    carregarCarro(opcoes.modelo || '/models/sketchfab/c5_amb.glb', function (err, root) {
      if (err || !root) { console.log('[amb] carro falhou'); return; }
      // ---- DIMENSÕES REAIS (ficha C5 Z06 2001-2004, fonte c5corvettes.com)
      // comprimento 4,563 m · largura 1,869 m · altura 1,214 m · vão livre 130 mm
      // entre-eixos 2,655 m · bitola 1,573 dianteira / 1,578 traseira
      // pneu 265/40ZR17 (Ø 0,644) na frente e 295/35ZR18 (Ø 0,664) atrás
      var FICHA = {
        comprimento: 4.563, largura: 1.869, altura: 1.214, vao: 0.130,
        entreEixos: 2.655, bitolaD: 1.573, bitolaT: 1.578,
        rD: 0.322, rT: 0.332, wD: 0.265, wT: 0.295,
        balancoD: 0.950, balancoT: 0.958
      };
      var box = new THREE.Box3().setFromObject(root);
      var tam = new THREE.Vector3(); box.getSize(tam);
      // escala NÃO uniforme: o modelo não está nas proporções reais (é 9% largo e 8% baixo)
      // escala UNIFORME pelo comprimento: a não uniforme deformava o painel (carro "derretido")
      var kUni = FICHA.comprimento / Math.max(tam.z, tam.x);
      root.scale.setScalar(kUni);
      prepararCarro(root);
      // ---- CICLO 3: a única proporção fora da ficha é a ALTURA.
      // Medido em unidades de MUNDO (a caixa local do casco está na escala do modelo; ler
      // 4,422 ali e chamar de metro foi erro meu: ×kUni = 4,563 = ficha).
      //   comprimento 4,563 ✓   largura sem retrovisor 1,858 ✓ (retrovisor inflava p/ 2,109)
      //   altura sobre o plano do pneu 1,279 contra ficha 1,214 (+5,4%)
      //   ⇒ comprimento/altura 3,57 (meta 3,76) e pneu/altura 0,503 (meta 0,53).
      // Compressão só em Y até a altura da ficha. A caixa do casco NÃO inclui o vão livre
      // (o corpo é assentado 0,130 acima do plano do pneu depois), então o alvo da caixa é
      // altura - vão = 1,084 e ky = 1,084 / caixa.y. Subtrair o vão duas vezes dava ky 1,064.
      var bxW = boxSemRodas(root), tamW = new THREE.Vector3(); bxW.getSize(tamW);
      var kyP = (FICHA.altura - FICHA.vao) / tamW.y;
      var kzP = FICHA.comprimento / tamW.z;
      if (isFinite(kzP) && isFinite(kyP) && kzP > 0.5 && kzP < 2 && kyP > 0.5 && kyP < 2) {
        root.scale.set(kUni, kUni * kyP, kUni * kzP);
      }
      window.__proporcao = { tamMundo: [+tamW.x.toFixed(3), +tamW.y.toFixed(3), +tamW.z.toFixed(3)],
                             ky: +kyP.toFixed(4), kz: +kzP.toFixed(4) };
      var bx2 = new THREE.Box3().setFromObject(root);
      // fundo da carroceria no vão livre real, não no chão
      carroY = -bx2.min.y + FICHA.vao;
      // rodas medidas pela ficha, no referencial do carro (eixo X = bitola, Z = entre-eixos)
      RODAS_C5 = [
        { x:  FICHA.bitolaD / 2, y: FICHA.rD - carroY, z: bx2.max.z - FICHA.balancoD, r: FICHA.rD, w: FICHA.wD },
        { x: -FICHA.bitolaD / 2, y: FICHA.rD - carroY, z: bx2.max.z - FICHA.balancoD, r: FICHA.rD, w: FICHA.wD },
        { x:  FICHA.bitolaT / 2, y: FICHA.rT - carroY, z: bx2.min.z + FICHA.balancoT, r: FICHA.rT, w: FICHA.wT },
        { x: -FICHA.bitolaT / 2, y: FICHA.rT - carroY, z: bx2.min.z + FICHA.balancoT, r: FICHA.rT, w: FICHA.wT }
      ];
      carro = root;
      scene.add(carro);
      if (opcoes.cor) pintarCarro(carro, opcoes.cor);
      porPneus(carro, opcoes.roda);
      // recalcula a altura COM as rodas novas (senão o carro afunda ou flutua)
      window.__carro = carro;
      var _ocultos = limparModelo(carro);
      var _post = ajustarPostura(carro, 'c5', -carroY);
      if (_post) _post.ocultos = _ocultos;
      window.__postura = _post;
      // boca do para-lama: SO o par dianteiro (?arco=0 desliga para A/B no mesmo build)
      var _arco = null;
      try {
        if ((location.search || '').indexOf('arco=0') < 0) _arco = apertarArco(carro, RODAS_C5);
      } catch (e) { console.log('[amb] arco falhou: ' + e.message); }
      window.__arco = _arco;
      // CICLO 8: âncora do olho do cockpit medida no modelo (depois da postura, que desloca o casco)
      try { window.__cockpit = ancoraCockpit(carro); } catch (e) { console.log('[amb] ancoraCockpit falhou: ' + e.message); }
      // 15/11: interior por REGIÃO (couro/painel/porta/carpete/teto/alu). ?regiao=0 volta ao
      // passe antigo (só grão de couro num material único) para A/B no MESMO build.
      try {
        var qr = (location.search || '');
        if (qr.indexOf('regiao=corte') >= 0) window.__regioes = pintaPorRegiao(carro);
        else if (qr.indexOf('regiao=0') >= 0) window.__intTex = ajeitarInterior(carro);
        else {
          // interior já vem separado por região DENTRO do c5_amb.glb (materiais próprios) —
          // nenhum passe de cor em runtime. Só a luz interna, para o couro ler na cabine.
          luzCabine(carro);
        }
      } catch (e) { console.log('[amb] interior falhou: ' + e.message); }
      // quadro de instrumentos do C5: relógios/textura/cor modelados (foto como referência)
      try { window.__cluster = clusterC5(carro, window.__cockpit && window.__cockpit.olho); }
      catch (e) { console.log('[amb] cluster falhou: ' + e.message); }
      // CICLO 10: painel+volante procedurais (fora do carro, so visiveis no cockpit; ?painel=0 = A/B)
      // 15/11 (dono: "tem um volante a mais no meio do carro"): se o MODELO já traz interior,
      // o painel/volante de código vira peça duplicada em cima do volante real. Medido no C5 do
      // ar: mesh `c5_interior` = 13.005 tri (volante + painel + forro). Regra: interior próprio
      // acima de 5 mil tri desliga o cockpit procedural.
      var _intReal = 0;
      carro.traverse(function (o) {
        if (!o.isMesh || !o.material) return;
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        var tri = o.geometry && o.geometry.index ? o.geometry.index.count / 3
                  : (o.geometry && o.geometry.attributes ? o.geometry.attributes.position.count / 3 : 0);
        for (var mi = 0; mi < ms.length; mi++) {
          if (ms[mi] && /interior/i.test(ms[mi].name || '')) _intReal += tri;
        }
      });
      window.__intReal = Math.round(_intReal);
      if (window.__regioes > 0 || _intReal > 5000) {
        console.log('[amb] interior proprio no modelo (' + Math.round(_intReal) + ' tri) — painel/volante procedural desligado');
      } else if ((location.search || '').indexOf('painel=0') < 0) {
        try {
          _cockpitProc = construirPainelCockpit();
          scene.add(_cockpitProc);
          window.__cockpitProc = _cockpitProc;
          console.log('[amb] cockpit proc: painel+cluster+volante · filhos ' + _cockpitProc.children.length);
        } catch (e2) { console.log('[amb] painel proc falhou: ' + e2.message); }
      }
      escurecer(carro, 2.1);     // depois da pintura, senão a cor do carro volta clara
      blobCar = blob(scene, sombraTex, 0, 0, 3.4, 6.8, .72);

      // poeira atrás das rodas quando acelera (Points: 1 draw call)
      var g = new THREE.BufferGeometry();
      var n = 90, arr = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) { arr[i * 3] = 0; arr[i * 3 + 1] = -99; arr[i * 3 + 2] = 0; }
      g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      var mt = new THREE.PointsMaterial({ color: 0xc9a97e, size: 0.5, transparent: true, opacity: .5, depthWrite: false });
      poeira = new THREE.Points(g, mt);
      scene.add(poeira);
    });

    var teclas = {};
    window.addEventListener('keydown', function (e) { teclas[e.code] = true; });
    window.addEventListener('keyup', function (e) { teclas[e.code] = false; });

    var camY = 2.35, fovBase = 58, shake = 0, poeiraT = 0;
    var MODOS = ['auto', 'cockpit', 'celula', 'frente', 'roletes', 'motor', 'escape', 'lado', 'livre', 'rua', 'alto'];
    var PLANOS_AUTO = ['rua', 'cockpit', 'frente', 'roletes', 'motor', 'escape', 'celula', 'alto'];
    var camModoReal = 'rua';
    var POV = { vib: 0.55, fx: 0, fy: 0, fz: 0, fs: 1, fr: 0 };
    var camModo = (opcoes.cam && MODOS.indexOf(opcoes.cam) >= 0) ? opcoes.cam : 'auto';
    var orb = { yaw: 0.9, pitch: 0.35, dist: (opcoes.dist || 9.5) };
    var arrastando = false, ultimoX = 0, ultimoY = 0;
    window.addEventListener('keydown', function (e) {
      if (e.code === 'KeyC') {
        camModo = MODOS[(MODOS.indexOf(camModo) + 1) % MODOS.length];
        if (opcoes.onCam) opcoes.onCam(camModo);
      }
    });
    var cv = R.domElement;
    cv.addEventListener('pointerdown', function (e) { arrastando = true; ultimoX = e.clientX; ultimoY = e.clientY; });
    window.addEventListener('pointerup', function () { arrastando = false; });
    window.addEventListener('pointermove', function (e) {
      if (!arrastando || camModo !== 'livre') return;
      orb.yaw -= (e.clientX - ultimoX) * 0.006;
      orb.pitch = Math.max(-0.2, Math.min(1.2, orb.pitch + (e.clientY - ultimoY) * 0.004));
      ultimoX = e.clientX; ultimoY = e.clientY;
    });
    cv.addEventListener('wheel', function (e) {
      if (camModo !== 'livre') return;
      e.preventDefault();
      orb.dist = Math.max(3.5, Math.min(30, orb.dist + e.deltaY * 0.01));
    }, { passive: false });
    function frame() {
      var acel = (teclas.KeyW || teclas.ArrowUp) ? 11 : 0;
      var freio = (teclas.KeyS || teclas.ArrowDown) ? 16 : 0;
      vel += (acel - freio - vel * 0.30) * 0.016;
      vel = Math.max(0, Math.min(58, vel));
      prog += (vel * 0.016) / COMP;
      if (prog > 0.996) prog = 0.004;

      if (carro) {
        var t = prog;
        var p = curva.getPointAt(t);
        var dir = curva.getTangentAt(t);
        var yR = alturaPista(t * 12) + 0.30;
        var asp = asperezaPista(t * 12);
        // balanço: amplitude cresce com velocidade e com a aspereza do trecho
        var amp = (vel / 58) * (0.02 + asp * 0.055);
        var tremer = Math.sin(performance.now() * 0.017) * amp;
        carro.position.set(p.x, yR + carroY + Math.abs(tremer) * 0.35, p.z);
        carro.rotation.y = Math.atan2(dir.x, dir.z);
        // CICLO 10: painel+volante acompanham o carro (posicao no OLHO medido, rotacao = do carro)
        // e o volante gira pela CURVATURA da pista (angulo de esterco fisico, nao ruido):
        // kappa por 3 pontos da curva -> delta = kappa * entre-eixos * relacao de direcao.
        // 15/11: cowl/console do MODELO escurecido no cockpit — independe do painel procedural.
        // (antes isto vivia dentro de `if (_cockpitProc)`, e com o cockpit de código desligado o
        //  painel real ficava claro/cinza: era o "interior sem textura" do print do dono)
        // Modo resolvido por DISTÂNCIA da câmera ao olho (não por variável de modo, que sofre
        // hoisting e já mentiu 2x): câmera a menos de 0,45 m do olho = POV de cockpit.
        if (!_cockpitProc && carro) {
          var _soCock = false;
          try {
            var CKd = window.__cockpit;
            if (CKd && CKd.olho && window.__camera) {
              var _eW = carro.localToWorld(new THREE.Vector3(CKd.olho[0], CKd.olho[1], CKd.olho[2]));
              _soCock = window.__camera.position.distanceTo(_eW) < 0.45;
            }
          } catch (eD) {}
          window.__povCock = _soCock;
          // 15/11: o interior agora vem SEPARADO NO ASSET (couro/painel/porta/carpete/teto/alu).
          // Pintar o casco em runtime apagava a carroceria inteira — não pintar mais.
          // if (_soCock !== _cowlPintado) { pintarCowl(_soCock); _cowlPintado = _soCock; }
        }
        if (_cockpitProc) {
          // NOTA (medido 02:55): ler o `cm` da seção de câmeras aqui dava `undefined` (hoisting de
          // `var cm` só vale depois da atribuição, e o bloco roda antes dela no mesmo quadro) ->
          // `visible` nunca subia. Aqui o modo é resolvido localmente, sem depender de ordem.
          var cmProc = (camModo === 'auto') ? camModoReal : camModo;
          var soCock = (cmProc === 'cockpit');
          _cockpitProc.visible = soCock;
          window.__procDbg = { hb: ((window.__procDbg && window.__procDbg.hb) || 0) + 1,
                               cmProc: cmProc, camModo: camModo, so: soCock, vis: _cockpitProc.visible };
          // cowl/console do modelo: couro escuro so no cockpit (troca so quando o estado muda;
          // o laco roda a 60 Hz numa cena que mira notebook simples)
          if (soCock !== _cowlPintado) { pintarCowl(soCock); _cowlPintado = soCock; }
          if (soCock) {
            var CKp = window.__cockpit;
            if (CKp && CKp.olho) {
              var eoP = carro.localToWorld(new THREE.Vector3(CKp.olho[0], CKp.olho[1], CKp.olho[2]));
              _cockpitProc.position.copy(eoP);
              _cockpitProc.rotation.copy(carro.rotation);
            }
            var t1 = Math.max(0.001, prog - 0.004), t3 = Math.min(0.999, prog + 0.004);
            var Pa = curva.getPointAt(t1), Pb = curva.getPointAt(t3);
            var ax2 = Pa.x - p.x, az2 = Pa.z - p.z, bx2 = Pb.x - p.x, bz2 = Pb.z - p.z;
            var cx2 = Pb.x - Pa.x, cz2 = Pb.z - Pa.z;
            var den = Math.sqrt(ax2 * ax2 + az2 * az2) * Math.sqrt(bx2 * bx2 + bz2 * bz2) *
                      Math.sqrt(cx2 * cx2 + cz2 * cz2);
            var kappa = den > 1e-9 ? 2 * (ax2 * bz2 - az2 * bx2) / den : 0;
            var esterco = Math.max(-0.55, Math.min(0.55, kappa * 2.655 * 16));
            _volAng += (esterco - _volAng) * 0.12;
            if (_cockpitProc.userData.aro) _cockpitProc.userData.aro.rotation.z = _volAng;
          }
        }
        if (window.__rodasG) {
          window.__rodasG.position.copy(carro.position);
          window.__rodasG.rotation.copy(carro.rotation);
        }
        carro.rotation.z = Math.sin(performance.now() * 0.011) * amp * 1.6;
        carro.rotation.x = Math.sin(performance.now() * 0.009 + 1) * amp * 0.8;

        if (blobCar) { blobCar.position.set(p.x, yR + 0.03, p.z); blobCar.rotation.z = carro.rotation.y; }

        // farol (noite): poça de luz 15 m à frente do carro, colada no asfalto
        if (poça) {
          poça.position.set(p.x + dir.x * 15, yR + 0.05, p.z + dir.z * 15);
          poça.rotation.z = Math.atan2(dir.x, dir.z);
          poça.material.opacity = 0.75 + Math.min(0.25, vel / 120);
        }

        // ---- CÂMERAS (C troca o modo; arrasto orbita no livre; roda do mouse aproxima)
        // ---- CÂMERAS copiadas do tutorial online (app.js): ruaCam, cockpitCam, directorCam, orbitCam
        var spdN = Math.min(1, vel / 200), rpmN = Math.min(1.2, (vel * 145) / 7000);
        var amp = (0.0022 + rpmN * rpmN * 0.011 + spdN * spdN * 0.010) * (POV.vib / 0.55);
        var ph = performance.now() * 0.001 * 42;
        var vx = Math.sin(ph) * 0.62 + Math.sin(ph * 2.03) * 0.26;
        var vy = Math.cos(ph * 0.98) * 0.55 + Math.sin(ph * 1.97) * 0.22;
        var lateral = new THREE.Vector3(-dir.z, 0, dir.x);
        // DIREÇÃO AUTO: troca de plano a cada 7 s (igual ao tutorial)
        if (camModo === 'auto') {
          var agora = performance.now();
          if (!window.__autoT) window.__autoT = agora;
          if (agora - window.__autoT > 7000) {
            window.__autoT = agora;
            var PLANOS = ['rua', 'cockpit', 'frente', 'roletes', 'motor', 'escape', 'celula', 'alto'];
            window.__autoI = ((window.__autoI || 0) + 1) % PLANOS.length;
          }
          camModoReal = PLANOS_AUTO[(window.__autoI || 0)];
        }
        var cm = (camModo === 'auto') ? camModoReal : camModo;
        if (cm === 'rua') {
          // ruaCam do tutorial: 3/4 traseiro, 4,35 m atrás e 2,25 m ao lado, 1,28 m de altura
          var base3 = p.clone().addScaledVector(dir, -4.35).addScaledVector(lateral, 2.25);
          base3.y = yR + 1.28 - spdN * 0.10;
          camera.position.set(base3.x + vx * amp, base3.y + vy * amp, base3.z + vx * amp * 0.35);
          camera.lookAt(p.x + dir.x * 1.15 + vx * amp * 0.5, yR + 0.60 + vy * amp * 0.7, p.z + dir.z * 1.15);
        } else if (cm === 'cockpit') {
          // CICLO 8: olho ancorado no PARA-BRISA medido (window.__cockpit), não em altura fixa.
          // POV do jogador (fx frente/trás, fy altura, fz lado, fs escala, fr inclinação) agora
          // é aplicado no referencial DO CARRO e convertido por localToWorld — segue o carro
          // quando ele é assentado (vão livre) ou girado na pista.
          var CK = window.__cockpit;
          if (CK && CK.olho) {
            carro.updateMatrixWorld();
            var lx = CK.olho[0] + POV.fz;
            var ly = (CK.olho[1] + POV.fy) * POV.fs;
            var lz = CK.olho[2] + POV.fx;
            var eo = carro.localToWorld(new THREE.Vector3(lx, ly, lz));
            camera.position.set(eo.x + vx * amp, eo.y + vy * amp, eo.z);
            var alvo = carro.localToWorld(new THREE.Vector3(lx, ly + 0.06 * POV.fr, lz + 14));
            camera.lookAt(alvo.x, alvo.y, alvo.z);
          } else {
            // fallback (build sem âncora): fórmula antiga, só para não ficar sem câmera
            var ex = p.x + dir.x * (0.25 + POV.fx) + lateral.x * POV.fz;
            var ez = p.z + dir.z * (0.25 + POV.fx) + lateral.z * POV.fz;
            var ey = yR + (1.12 + POV.fy) * POV.fs;
            camera.position.set(ex + vx * amp, ey + vy * amp, ez);
            camera.lookAt(p.x + dir.x * 14, yR + 1.06 + POV.fy + POV.fr * 0.06, p.z + dir.z * 14);
          }
        } else if (false) {
          // directorCam: órbita lenta com aproximação conforme a velocidade
          var ang = performance.now() * 0.00016;
          var dirc = 13.5 - spdN * 3.0;
          camera.position.set(p.x - Math.sin(ang) * dirc, yR + 2.6 + spdN * 0.8, p.z - Math.cos(ang) * dirc);
          camera.lookAt(p.x, yR + 0.75, p.z);
        } else if (camModo === 'lado') {
          // câmera de MEDIÇÃO (QA): vista lateral perpendicular, 7,5 m, altura fixa.
          // Voltou porque o protocolo do DIMENSOES.md mede folga/altura em pixel nesta vista.
          camera.position.set(p.x + lateral.x * 7.5, yR + carroY + 1.3, p.z + lateral.z * 7.5);
          camera.lookAt(p.x, yR + carroY + 0.75, p.z);
        } else if (cm === 'celula' || cm === 'frente' || cm === 'roletes' ||
                   cm === 'motor' || cm === 'escape') {
          // poses de bancada do tutorial, transplantadas para o carro na pista
          var POSE = {
            // tf = 0 e th = 0,62 em TODOS: a mira é o CENTRO do carro, então ele fica
            // sempre no eixo óptico da câmera (mesmo eixo do quadro)
            celula:  { f:  0.20, s: -3.30, h: 1.05, tf: 0, th: 0.62 },
            frente:  { f:  5.20, s:  1.10, h: 0.85, tf: 0, th: 0.62 },
            roletes: { f: -0.40, s: -5.00, h: 0.55, tf: 0, th: 0.62 },
            motor:   { f:  4.20, s: -1.90, h: 2.30, tf: 0, th: 0.62 },
            escape:  { f: -4.20, s:  1.40, h: 0.95, tf: 0, th: 0.62 }
          }[cm];
          var cp = p.clone().addScaledVector(dir, POSE.f).addScaledVector(lateral, POSE.s);
          camera.position.set(cp.x + vx * amp * 0.6, yR + POSE.h + vy * amp * 0.6, cp.z);
          var ct = p.clone().addScaledVector(dir, POSE.tf);
          camera.lookAt(ct.x, yR + POSE.th, ct.z);
        } else if (cm === 'alto') {
          camera.position.set(p.x - dir.x * 12, yR + 9.5, p.z - dir.z * 12);
          camera.lookAt(p.x, yR, p.z);
        } else { // livre
          var cx = p.x - Math.sin(orb.yaw) * Math.cos(orb.pitch) * orb.dist;
          var cz = p.z - Math.cos(orb.yaw) * Math.cos(orb.pitch) * orb.dist;
          var cy = yR + carroY + Math.sin(orb.pitch) * orb.dist + 0.6;
          camera.position.set(cx, cy, cz);
          camera.lookAt(p.x, yR + carroY + 0.7, p.z);
        }
        // vidro fora do caminho no cockpit (o tutorial faz o mesmo)
        // CICLO 8: o teste era SÓ pelo nome do MATERIAL e não pegava `pickup_signalglass_R-material`
        // (material `c5_interior`, nome com glass): com o olho atrás do para-brisa esse mesh
        // desenhava linhas finas atravessando céu/estrada (medido: 10.970 px mudam ao esconder,
        // piso de ruído 0). Agora testa nome do mesh E dos materiais (array inclusive).
        if (carro) {
          carro.traverse(function (o) {
            if (!o.isMesh || !o.material) return;
            var mats = Array.isArray(o.material) ? o.material : [o.material];
            var ehVidro = /glass/i.test(o.name || '');
            for (var mi = 0; mi < mats.length; mi++) {
              if (mats[mi] && /glass/i.test(mats[mi].name || '')) ehVidro = true;
            }
            if (ehVidro) o.visible = (cm !== 'cockpit');
          });
        }
        var fovAlvo = fovBase + spdN * 8 + rpmN * 2.5;
        camera.fov += (fovAlvo - camera.fov) * 0.05;
        camera.updateProjectionMatrix();

        // poeira
        if (poeira && vel > 4) {
          poeiraT += 0.016;
          var arr = poeira.geometry.attributes.position.array;
          for (var i = 0; i < arr.length; i += 3) {
            if (arr[i + 1] < 0) {
              if (Math.random() < vel / 58) {
                arr[i] = p.x - dir.x * 2.2 + (Math.random() - .5) * 2.4;
                arr[i + 1] = yR + 0.15 + Math.random() * 0.5;
                arr[i + 2] = p.z - dir.z * 2.2 + (Math.random() - .5) * 2.4;
              }
            } else {
              arr[i + 1] += 0.02 + Math.random() * 0.03;
              arr[i] += (Math.random() - .5) * 0.06;
            }
          }
          poeira.geometry.attributes.position.needsUpdate = true;
          poeira.material.opacity = 0.15 + Math.min(0.45, vel / 90);
        }
      }
      scene.fog.near = noite ? 50 : 120;
      scene.fog.far = noite ? 400 : 620;
      // o céu (esfera 900 m) acompanha a câmera: a pista tem 1,2 km e o fim do traçado
      // ficava fora da esfera, então o céu desaparecia
      b.ceu.position.set(camera.position.x, 0, camera.position.z);
      R.render(scene, camera);
      requestAnimationFrame(frame);
    }
    frame();

    return {
      scene: scene, camera: camera, renderer: R,
      info: function () {
        return { calls: R.info.render.calls, tri: R.info.render.triangles, vel: vel,
                 cam: camModo, aspereza: asperezaPista(prog * 12) };
      },
      setProg: function (t) { prog = t; },
      setCam: function (m) {
        if (m && typeof m === 'object') {
          if (m.modo && MODOS.indexOf(m.modo) >= 0) camModo = m.modo;
          if (m.vib !== undefined) POV.vib = m.vib / 100;
          if (m.fx !== undefined) POV.fx = m.fx;
          if (m.fy !== undefined) POV.fy = m.fy;
          if (m.fz !== undefined) POV.fz = m.fz;
          if (m.fs !== undefined) POV.fs = m.fs;
          if (m.fr !== undefined) POV.fr = m.fr;
          return camModo;
        }
        if (MODOS.indexOf(m) >= 0) camModo = m;
        return camModo;
      },
      modos: function () { return MODOS.slice(); }
    };
  };

  // ---------------------------------------------------------------- HUD simples
  AMB.hud = function (alvo) {
    var el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:10px;top:10px;font:12px/1.45 ui-monospace,monospace;' +
      'color:#dfe7ee;background:rgba(8,10,14,.62);padding:8px 10px;border-radius:8px;' +
      'border:1px solid rgba(255,255,255,.10);pointer-events:none;white-space:pre';
    alvo.appendChild(el);
    var frames = 0, t0 = performance.now(), fps = 0;
    function loop() {
      frames++;
      var t = performance.now();
      if (t - t0 > 500) { fps = Math.round(frames * 1000 / (t - t0)); frames = 0; t0 = t; }
      requestAnimationFrame(loop);
    }
    loop();
    return {
      set: function (txt) { el.textContent = txt + '\nfps ' + fps; },
      fps: function () { return fps; }
    };
  };
})();
