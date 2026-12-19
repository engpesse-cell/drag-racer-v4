// pista.js — o SET da arrancada em 3D.
//
// EIXOS DO MUNDO (fixos, e' o que toda a cena assume):
//   X = ao longo da pista (o carro anda para +X)
//   Y = para cima
//   Z = travessa: pista do jogador em z=0, pista do adversario em z=-9 (mais longe)
//     A camera fica em z POSITIVO (do lado do publico), entao o adversario
//     aparece mais alto na tela — a composicao do Drag Racer V3, mas em 3D de verdade.
//
// POR QUE 9 m ENTRE AS FAIXAS (medido em arte/MEDICAO-ADVERSARIO-OCLUIDO.md):
//   com 4 m entre faixas, o carro de tras so aparece acima do da frente se a camera
//   estiver acima de 11,4 m. Com 9 m, uma camera de arquibancada (y=6, 19 graus)
//   ja empilha os dois com 107 px de folga. Nove metros tambem e' a distancia real
//   de uma pista de arrancada (30 pes entre eixos de faixa).
//
// CAMADAS DE PROFUNDIDADE (o fundo nao pode ser papel de parede):
//   C1  primeiro plano   z +1,4 a +4,2  -> guard-rail, placas de patrocinador, pilhas de pneu
//   C2  meio             z -2,3 a -12,9 -> asfalto, faixas, arvore, portico, postes
//   C3  arquibancada     z -13,6 a -21   -> degraus de concreto, publico em silhueta, pano de cobertura
//   C4  fundo            z -31 a -34     -> torre de cronometragem, placar, galpoes
//   C5  horizonte        z -62 a -95     -> arvoredo em silhueta, palhetas de nevoa
//
// Paleta: tinta e off-white, luz de sodio (ambar) e neon contido (verde/teal).
// Sem roxo. Sem glow: nada de bloom, nada de halo — so' contraste e poça de luz no chao.

window.Pista = (function () {
  var T = THREE;

  // ---------------------------------------------------------------- WEBP (26/11)
  // As 7 artes de cenário somam 6.061 KB em PNG e 366 KB em WebP q82 — 94% menos
  // download pro MESMO pixel (medido: ffmpeg/PIL, 26/11 20:41). O jogo carrega
  // 7,4 MB em 32 assets; 6,1 MB disso era só PNG de cenário.
  // Só troca a extensão quando o navegador decodifica webp; senão devolve o .png
  // original (Safari antigo continua funcionando igual).
  var APOIA_WEBP = (function () {
    try {
      return document.createElement('canvas').toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (e) { return false; }
  })();
  function urlTex(url) {
    if (!APOIA_WEBP || typeof url !== 'string') return url;
    return url.replace(/\.png(\?|$)/, '.webp$1');
  }

  var P = {
    LARG: 4.6,          // largura de cada faixa
    L0: -45,            // inicio do asfalto
    L1: 1100,           // fim do asfalto (cobre 201/402/804 + margem de frenagem)
    ZJOG: 0,            // faixa do jogador
    ZADV: -9.0,         // faixa do adversario (9 m entre eixos: pista real)
    META: 402,          // 1/4 de milha em metros
    partida: 0          // x da linha de largada
  };
  // PISTA LIVRE (pedido de 21/11): a pista NÃO é esticada. MEDIDO duas vezes: com L1
  // em 3000 m a montagem travava a thread principal ("levantando o cenário 0%" por 21 s)
  // e com 1500 m o quadro passou a engasgar de 30 em 30 s. O cenário já tem a fiação de
  // estrada infinita (Cenario.atualiza recicla a beira para a frente), então quem cuida
  // do "sem fim" é o cenário, não um retângulo de asfalto maior.
  // try { if (/[?&]modo=livre/.test(location.search)) { P.L1 = 1500; } } catch (e) {}
  P.ZMEIO = (P.ZJOG + P.ZADV) / 2;                 // -4,5: eixo das duas faixas
  P.ZMURO = P.ZADV - P.LARG / 2 - 1.1;             // -12,4: muro de fora
  P.ZRAIL = P.ZJOG + P.LARG / 2 + 1.1;             // +3,4: guard-rail do lado da camera

  var grp = null, arvore = null, arvoreLuzes = [];
  var torres = [], fumaca = [], marcas = [], camadas = {}, arteInfo = null, tecidoAsfalto = null;
  var plateiaUniformes = [], plateiaBlocos = [], plateiaInfo = null;
  var relogio = 0;

  // ---------------------------------------------------------------- textura
  function canvasTex(w, h, desenha, repX, repY) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    desenha(c.getContext('2d'), w, h);
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (repX || repY) t.repeat.set(repX || 1, repY || 1);
    t.anisotropy = 4;
    return t;
  }

  // asfalto: base escura + grao + borracha acumulada na saida
  /* MEDIDO 16/11 (material do asfalto): o procedural abaixo tem um degradê vertical
     (borracha acumulada) e ia com `repeat 40 x 3` num plano de 565 x 13,8 m — isso dá
     36 px/m no eixo X e 111 px/m no eixo Z: a textura estava ESTICADA 3x no sentido
     da pista. Agora entra a arte tileável da placa (`asfalto-tile-2x2.png`, 1024x1024,
     emenda medida L|R 4,1 / T|B 4,3 contra 2,3 de diferença interna — é a mais
     uniforme das três) com UM tile de 4,6 m (a largura da faixa): repeat =
     (565/4,6) x (13,8/4,6) = 122,8 x 3,0 -> 222 px/m nos DOIS eixos, sem esticão.
     Se a imagem não carregar, cai no procedural de sempre. */
  function texAsfalto() {
    var tx = canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#15181c'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 6000; i++) {
        var v = 13 + Math.random() * 33;
        g.fillStyle = 'rgba(' + (v + 6) + ',' + (v + 7) + ',' + (v + 9) + ',' + (0.25 + Math.random() * 0.5) + ')';
        g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
    }, 40, 3);
    try {
      new T.TextureLoader().load(urlTex('/_arrancada/arte/lote/asfalto-tile-2x2.png'), function (img) {
        if (T.sRGBEncoding !== undefined) img.encoding = T.sRGBEncoding;
        img.wrapS = img.wrapT = T.RepeatWrapping;
        img.repeat.set(565 / 4.6, 13.8 / 4.6);      // 122,8 x 3,0 -> 222 px/m nos 2 eixos
        if (img.anisotropy !== undefined) img.anisotropy = 8;
        tx.wrapS = tx.wrapT = T.RepeatWrapping;      // aplica no MATERIAL que já está em uso
        tx.repeat.copy(img.repeat);
        if (tx.offset) tx.offset.set(0, 0);
        tx.image = img.image;
        tx.needsUpdate = true;
        tx.userData = tx.userData || {};
        tecidoAsfalto = { img: [img.image.width, img.image.height],
                          repeat: [+img.repeat.x.toFixed(2), +img.repeat.y.toFixed(2)],
                          mPorTile: [+(565 / img.repeat.x).toFixed(2), +(13.8 / img.repeat.y).toFixed(2)],
                          pxPorM: [+(img.image.width / (565 / img.repeat.x)).toFixed(0),
                                   +(img.image.height / (13.8 / img.repeat.y)).toFixed(0)] };
      }, undefined, function () { /* mantém o procedural */ });
    } catch (e) { /* ambiente sem TextureLoader: procedural */ }
    return tx;
  }

  // divisor entre as duas faixas: asfalto gasto, remendo, borracha
  function texDivisor() {
    return canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#1b1f23'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 1600; i++) {
        var v = 16 + Math.random() * 30;
        g.fillStyle = 'rgba(' + (v + 5) + ',' + (v + 6) + ',' + (v + 8) + ',' + (0.2 + Math.random() * 0.5) + ')';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      // emendas retas: a pista e' de concreto asfaltico, tem junta
      g.strokeStyle = 'rgba(8,10,12,.75)'; g.lineWidth = 2;
      for (var y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    }, 30, 3);
  }

  function texConcreto() {
    return canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#2b3037'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 1600; i++) {
        var v = 30 + Math.random() * 26;
        g.fillStyle = 'rgba(' + v + ',' + (v + 3) + ',' + (v + 7) + ',' + (0.2 + Math.random() * 0.4) + ')';
        g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      }
      g.strokeStyle = 'rgba(10,12,15,.85)'; g.lineWidth = 3;
      g.strokeRect(0, 0, w, h);
    }, 60, 1);
  }

  // chapa de patrocinador / placa de largada
  function texChapa(fundo, linhas) {
    return canvasTex(512, 128, function (g, w, h) {
      g.fillStyle = fundo; g.fillRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      var y = h / 2;
      if (linhas.length > 1) y = h * 0.34;
      g.fillStyle = linhas[0].cor;
      g.font = '700 ' + (linhas[0].px || 58) + 'px "Barlow Condensed",Arial';
      g.fillText(linhas[0].txt, w / 2, y);
      if (linhas[1]) {
        g.fillStyle = linhas[1].cor;
        g.font = '600 ' + (linhas[1].px || 30) + 'px "Barlow Condensed",Arial';
        g.fillText(linhas[1].txt, w / 2, h * 0.74);
      }
      // borda
      g.strokeStyle = 'rgba(232,228,218,.28)'; g.lineWidth = 5;
      g.strokeRect(3, 3, w - 6, h - 6);
    });
  }

  // placar de pista: LED ambar sobre preto, com trilho de patrocinio
  function texPlacar() {
    return canvasTex(1024, 448, function (g, w, h) {
      g.fillStyle = '#07090b'; g.fillRect(0, 0, w, h);
      // grade de LED
      g.fillStyle = 'rgba(255,255,255,.045)';
      for (var y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
      for (var x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h);

      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#ffb347';
      g.font = '700 150px "Barlow Condensed",Arial';
      g.fillText('1/4 MILE', w / 2, h * 0.34);
      g.fillStyle = '#ffd9a0';
      g.font = '700 116px "Barlow Condensed",Arial';
      g.fillText('402 m', w / 2, h * 0.68);

      // trilho de patrocinio
      g.fillStyle = '#c0392b'; g.fillRect(0, h - 74, w, 74);
      g.fillStyle = '#f4efe6';
      g.font = '700 46px "Barlow Condensed",Arial';
      g.fillText('THE MASTER SHIFTER', w / 2, h - 37);
    });
  }

  // arvoredo de horizonte: silhueta com alpha (nao e' papel de parede: tem buraco)
  function texArvoredo() {
    return canvasTex(1024, 256, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      var base = h - 8;
      for (var i = 0; i < 42; i++) {
        var cx = Math.random() * w;
        var alt = 46 + Math.random() * 150;
        var larg = 16 + Math.random() * 34;
        g.fillStyle = 'rgba(9,13,17,' + (0.72 + Math.random() * 0.22) + ')';
        // copa: tres circulos empilhados
        for (var k = 0; k < 3; k++) {
          g.beginPath();
          g.arc(cx + (Math.random() - 0.5) * larg * 0.7, base - alt * (0.52 + k * 0.19),
                larg * (0.62 - k * 0.13), 0, 7);
          g.fill();
        }
        g.fillRect(cx - 2, base - alt * 0.55, 4, alt * 0.55);
      }
      // chao: faixa solida para o arvoredo nao flutuar
      g.fillStyle = 'rgba(9,13,17,.95)';
      g.fillRect(0, base, w, h - base);
    }, 3, 1);
  }

  // poça de luz de sodio no asfalto (nao e' glow: e' o chao iluminado)
  function texPoca() {
    return canvasTex(128, 128, function (g, w, h) {
      var r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      r.addColorStop(0.00, 'rgba(255,214,150,0.55)');
      r.addColorStop(0.45, 'rgba(240,190,120,0.20)');
      r.addColorStop(1.00, 'rgba(220,170,100,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
  }

  function texFumacaBase() {
    return canvasTex(128, 128, function (g, w, h) {
      var r = g.createRadialGradient(64, 64, 2, 64, 64, 62);
      r.addColorStop(0, 'rgba(226,222,214,0.95)');
      r.addColorStop(0.45, 'rgba(198,196,192,0.42)');
      r.addColorStop(1, 'rgba(180,178,175,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
  }

  function ceuNoite() {
    var c = document.createElement('canvas'); c.width = 32; c.height = 256;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0.00, '#04060a');
    gr.addColorStop(0.30, '#081019');
    gr.addColorStop(0.55, '#101b24');
    gr.addColorStop(0.72, '#22282a');
    gr.addColorStop(0.82, '#4a3524');
    gr.addColorStop(0.88, '#8a5a2e');
    gr.addColorStop(0.93, '#c07a3e');
    gr.addColorStop(1.00, '#151719');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 256);
    var t = new T.CanvasTexture(c);
    t.magFilter = T.LinearFilter;
    return t;
  }

  // ---------------------------------------------------------------- helpers
  function caixa(w, h, d, mat, x, y, z, pai) {
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    (pai || grp).add(m);
    return m;
  }
  function chao(largX, largZ, mat, x, z, y, pai) {
    var m = new T.Mesh(new T.PlaneGeometry(largX, largZ), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y || 0, z);
    (pai || grp).add(m);
    return m;
  }

  // ---------------------------------------------------------------- construcao
  function monta(scene) {
    var G = new T.Group();
    grp = G;
    scene.add(G);
    scene.background = ceuNoite();
    // nevoa longa: separa as camadas em vez de apaga-las
    scene.fog = new T.Fog(0x111a20, 120, 700);

    var comp = P.L1 - P.L0, meio = (P.L0 + P.L1) / 2;
    var matAsp = new T.MeshStandardMaterial({ map: texAsfalto(), color: 0x8a8f96, roughness: 0.96, metalness: 0 });
    var matDiv = new T.MeshStandardMaterial({ map: texDivisor(), color: 0x80858c, roughness: 0.97, metalness: 0 });
    var branco = new T.MeshStandardMaterial({ color: 0xd9d4c6, roughness: 0.8 });
    var vermelho = new T.MeshStandardMaterial({ color: 0x8e2b20, roughness: 0.85 });
    var aco = new T.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.6, metalness: 0.5 });
    var acoEsc = new T.MeshStandardMaterial({ color: 0x191d21, roughness: 0.7, metalness: 0.45 });
    var matCon = new T.MeshStandardMaterial({ map: texConcreto(), roughness: 0.9 });
    var concretoEsc = new T.MeshStandardMaterial({ color: 0x23282d, roughness: 0.95 });

    // ============================================================ C2 — asfalto
    var largPista = (P.ZJOG + P.LARG / 2) - (P.ZADV - P.LARG / 2);   // 13,8 m
    var asfalto = chao(comp, largPista, matAsp, meio, P.ZMEIO, 0);
    asfalto.receiveShadow = true;

    // divisor entre as faixas (4,4 m): asfalto mais gasto
    chao(comp, Math.abs(P.ZADV + P.LARG / 2 - (P.ZJOG - P.LARG / 2)), matDiv, meio, P.ZMEIO, 0.004);

    // area de servico / piso externo, para nao aparecer o vazio
    chao(comp + 260, 240, new T.MeshStandardMaterial({ color: 0x171a1c, roughness: 1 }), meio, -46, -0.04);
    chao(comp + 260, 90, new T.MeshStandardMaterial({ color: 0x14171a, roughness: 1 }), meio, 46, -0.04);

    function faixa(x0, x1, z, larg, mat, y) {
      var m = new T.Mesh(new T.PlaneGeometry(x1 - x0, larg), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, y || 0.012, z);
      G.add(m); return m;
    }

    // linhas de faixa: cada faixa tem as duas bordas marcadas
    var zBordas = [P.ZJOG + P.LARG / 2, P.ZJOG - P.LARG / 2, P.ZADV + P.LARG / 2, P.ZADV - P.LARG / 2];
    zBordas.forEach(function (z) { faixa(P.L0, P.L1, z, 0.16, branco); });
    // meio do divisor: tracejado central numa chapa so' (textura), nao em 140 meshes
    var texTracejado = canvasTex(64, 8, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#d9d4c6'; g.fillRect(0, 0, w * 0.55, h);
    }, (P.L1 - P.L0) / 4, 1);
    var tracejado = new T.Mesh(new T.PlaneGeometry(P.L1 - P.L0, 0.13),
      new T.MeshStandardMaterial({ map: texTracejado, transparent: true, roughness: 0.8 }));
    tracejado.rotation.x = -Math.PI / 2;
    tracejado.position.set(meio, 0.013, P.ZMEIO);
    G.add(tracejado);

    // bordoes vermelhos no limite externo da pista
    faixa(P.L0, P.L1, P.ZADV - P.LARG / 2 - 1.0, 0.34, vermelho);
    faixa(P.L0, P.L1, P.ZJOG + P.LARG / 2 + 1.0, 0.34, vermelho);

    // ---- linha de largada (xadrez) cobrindo as DUAS faixas
    var lar = 0;
    P.partida = lar;
    var chk = canvasTex(128, 128, function (g, w, h) {
      var n = 8, s = w / n;
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
        g.fillStyle = ((x + y) % 2) ? '#e8e4da' : '#0e1114';
        g.fillRect(x * s, y * s, s, s);
      }
    }, 1, 3);
    var matXadrez = new T.MeshStandardMaterial({ map: chk, roughness: 0.85 });
    var xadrez = chao(2.0, largPista, matXadrez, lar, P.ZMEIO, 0.016);
    xadrez.receiveShadow = true;
    var chk2 = chao(1.2, largPista, matXadrez, lar + P.META, P.ZMEIO, 0.016);
    chk2.receiveShadow = true;
    var chk8 = chao(1.2, largPista, matXadrez, lar + 804, P.ZMEIO, 0.016);   // meta de 804 m
    chk8.receiveShadow = true;

    // ---- marcas de distancia + placas laterais
    var marcasDef = [[18.3, '60 ft'], [201, '201 m'], [P.META, '402 m'], [305, '305 m'], [804, '804 m']];
    marcasDef.forEach(function (md) {
      var x = lar + md[0];
      faixa(x - 0.3, x + 0.3, P.ZJOG + P.LARG / 2 + 0.75, 0.5, branco, 0.017);
      faixa(x - 0.3, x + 0.3, P.ZADV - P.LARG / 2 - 0.75, 0.5, branco, 0.017);
      var cv = canvasTex(256, 128, function (g, w, h) {
        g.fillStyle = '#0e1114'; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#d9d4c6'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
        g.fillStyle = '#e8e4da'; g.font = '700 54px "Barlow Condensed",Arial';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(md[1], w / 2, h / 2 + 2);
      });
      var pl = new T.Mesh(new T.PlaneGeometry(1.7, 0.85),
        new T.MeshStandardMaterial({ map: cv, roughness: 0.7, emissive: 0x1a1206, emissiveIntensity: 0.5 }));
      pl.position.set(x, 1.25, P.ZMURO - 0.5); pl.rotation.y = 0.32;
      G.add(pl);
      caixa(0.13, 1.35, 0.13, aco, x, 0.68, P.ZMURO - 0.55);
      marcas.push(pl);
    });

    // ============================================================ C1 — primeiro plano (lado da camera)
    // guard-rail: postes + duas barras. E' o que da' a sensacao de estar do lado de fora.
    var railG = new T.Group(); G.add(railG);
    var postes = [];
    for (var xr = P.L0; xr < 300; xr += 3.2) postes.push(xr);
    var instPoste = new T.InstancedMesh(new T.BoxGeometry(0.10, 1.05, 0.10), aco, postes.length);
    var mtx = new T.Matrix4();
    postes.forEach(function (x, i) {
      mtx.makeTranslation(x, 0.52, P.ZRAIL);
      instPoste.setMatrixAt(i, mtx);
    });
    instPoste.instanceMatrix.needsUpdate = true;
    instPoste.frustumCulled = false;
    railG.add(instPoste);
    caixa(345, 0.11, 0.13, aco, 127, 1.02, P.ZRAIL, railG);
    caixa(345, 0.09, 0.11, aco, 127, 0.62, P.ZRAIL, railG);

    /* MEDIDO 16/11 (ordem do dono: "decal gigante ARRANCADA e comandos pintados na
       largada parecem resíduo de menu na pista"): NÃO era decal no asfalto — a
       varredura desta pista mostrava 0 texto pintado no chão (linhas, xadrez e
       marcas de distância, nada de letra). O que aparecia era esta CHAPA de
       patrocinador: 6,00 x 1,00 m a 0,62 m de altura, no guard-rail, a partir de
       x = -14 — ou seja, a 1,9 m da câmera de largada, ocupando o quadro inteiro.
       Lia como título colado na pista. Removida do trecho da largada (as 5 chapas
       saíram); o guard-rail fica limpo e o letreiro do jogo vive onde deve: torre,
       pórtico e placar. */
    var chapaNenhuma = true;   // (mantido para o histórico: chapas removidas em 16/11)

    // pilhas de pneu: primeiro plano do lado de fora (da' escala e textura)
    var posPneus = [];
    for (var xp = -30; xp < 200; xp += 7.5) posPneus.push([xp, P.ZRAIL + 0.9], [xp + 3.5, P.ZMURO - 1.7]);
    var instPneu = new T.InstancedMesh(new T.CylinderGeometry(0.34, 0.34, 0.26, 10),
      new T.MeshStandardMaterial({ color: 0x14181b, roughness: 0.95 }), posPneus.length * 3);
    var ip = 0;
    posPneus.forEach(function (pp) {
      var alturas = 2 + (Math.random() * 2 | 0);
      for (var k = 0; k < 3; k++) {
        var vis = k < alturas;
        mtx.makeTranslation(pp[0], vis ? 0.13 + k * 0.27 : -80, pp[1]);
        instPneu.setMatrixAt(ip++, mtx);
      }
    });
    instPneu.instanceMatrix.needsUpdate = true;
    instPneu.frustumCulled = false;
    instPneu.name = 'pneus';
    railG.add(instPneu);
    // PISTA LIVRE (21/11): as pilhas de pneu são mobília de arena (x=-30..200 a 0,9 m
    // do rail, material 0x14181b) e no print da rodovia viravam MANCHA PRETA a poucos
    // metros da câmera. Expostas para o modo livre poder esconder.
    Pista.pneus = instPneu;
    camadas.C1 = railG;

    // ============================================================ C2 — muro de fora
    var muro = caixa(comp, 1.08, 0.36, matCon, meio, 0.54, P.ZMURO);
    muro.receiveShadow = true;
    caixa(comp, 0.07, 0.5, branco, meio, 1.09, P.ZMURO);       // topo claro
    caixa(comp, 0.05, 0.06, vermelho, meio, 0.88, P.ZMURO + 0.2);

    // ============================================================ arvore de largada (pórtico com 2 pendentes)
    // Uma coluna de luzes SOBRE CADA faixa, pendurada num portico. Resolve o defeito
    // antigo (as duas colunas ficavam a 0,64 m uma da outra e nao diziam de quem era
    // cada faixa): agora cada pendente esta' em cima do eixo da sua faixa.
    arvore = new T.Group();
    var matPoste = new T.MeshStandardMaterial({ color: 0x22262b, roughness: 0.6, metalness: 0.6 });
    // O portico fica a 7,5 m DEPOIS da linha: na camera de jogo um poste em x=2 caia
    // bem na frente do carro do jogador e cortava o veiculo ao meio (medido no lab).
    var XARV = lar + 7.5;
    caixa(0.26, 7.2, 0.26, matPoste, 0, 3.6, P.ZJOG + 2.9, arvore);
    caixa(0.26, 7.2, 0.26, matPoste, 0, 3.6, P.ZADV - 2.9, arvore);
    caixa(0.34, 0.3, 15.6, matPoste, 0, 7.15, P.ZMEIO, arvore);
    // contraventamento
    [P.ZJOG + 2.9, P.ZADV - 2.9].forEach(function (z) {
      caixa(0.14, 0.14, 1.5, matPoste, 0, 6.1, z + (z > -4 ? -0.7 : 0.7), arvore);
    });

    var CORES = { ambar: 0xffab2e, verde: 0x3ce06a, vermelho: 0xff2f22, apagado: 0x141719 };
    [P.ZJOG, P.ZADV].forEach(function (cz) {
      var pend = new T.Group();
      // painel escuro: sem ele o ambar sobre asfalto claro some
      caixa(0.30, 2.45, 0.95, new T.MeshStandardMaterial({ color: 0x0b0e11, roughness: 0.55, metalness: 0.3 }),
        0, 0, 0, pend);
      // haste do pendente
      caixa(0.08, 0.55, 0.08, matPoste, 0, 1.45, 0, pend);

      var luzes = [];
      function lampada(y, cor, raio) {
        // duas faces: a de tras (-X, para o piloto) e a da camera (+Z)
        var a = new T.Mesh(new T.SphereGeometry(raio || 0.17, 10, 8), new T.MeshBasicMaterial({ color: cor }));
        a.position.set(-0.19, y, 0); pend.add(a);
        var b = new T.Mesh(new T.SphereGeometry(raio || 0.17, 10, 8), new T.MeshBasicMaterial({ color: cor }));
        b.position.set(0, y, 0.50); pend.add(b);
        return [a, b];
      }
      var ambar = [];
      for (var i = 0; i < 3; i++) ambar = ambar.concat(lampada(0.75 - i * 0.45, CORES.apagado));
      var vd = lampada(0.75 - 3 * 0.45, CORES.apagado);
      var vm = lampada(0.75 - 4 * 0.45 - 0.20, CORES.apagado, 0.15);

      pend.position.set(XARV, 4.75, cz);
      arvore.add(pend);
      arvoreLuzes.push({ ambar: ambar, verde: vd, vermelho: vm, cor: CORES });
    });
    // poca de luz ambar curta na linha (a arvore e' a fonte do plano)
    var luzArvore = new T.PointLight(0xffab2e, 1.15, 16, 2);
    luzArvore.position.set(XARV, 3.6, P.ZMEIO);
    arvore.add(luzArvore);
    arvore.position.set(0, 0, 0);
    G.add(arvore);
    camadas.C2 = arvore;

    // ============================================================ portico da chegada
    var portico = new T.Group();
    portico.name = 'portico';          // modo livre esconde por nome (medido)
    [-P.LARG / 2 - 2.4, P.LARG / 2 + 2.6].forEach(function (pz2) {
      caixa(0.4, 7.6, 0.4, aco, 0, 3.8, pz2 + P.ZMEIO, portico);
    });
    caixa(0.5, 1.5, largPista + 5.0, aco, 0, 7.4, P.ZMEIO, portico);
    var banner = new T.Mesh(new T.PlaneGeometry(largPista + 3, 1.15),
      new T.MeshStandardMaterial({
        map: texChapa('#0e1114', [
          { txt: 'THE MASTER SHIFTER   ·   ARRANCADA', cor: '#e8e4da', px: 46 },
          { txt: '402 METROS   ·   1/4 MILE', cor: '#e9a63e', px: 26 }
        ]), roughness: 0.8, side: T.DoubleSide
      }));
    banner.position.set(0.3, 7.1, P.ZMEIO); banner.rotation.y = Math.PI / 2;
    portico.add(banner);
    portico.position.set(lar + P.META, 0, 0);
    G.add(portico);

    // ============================================================ C2 — postes de luz com braco
    var tPoca = texPoca();
    var matPoca = new T.MeshBasicMaterial({ map: tPoca, transparent: true, opacity: 0.30, depthWrite: false });
    var posPostes = [];
    for (var tx = 26; tx < P.L1; tx += 88) posPostes.push(tx);
    posPostes.forEach(function (tx, idx) {
      // mastro de fora (atras do muro) + braco sobre a pista
      var h = 15;
      var p1 = new T.Group();
      caixa(0.22, h, 0.22, acoEsc, 0, h / 2, 0, p1);
      caixa(0.16, 0.16, 4.6, acoEsc, 0, h - 0.3, 2.2, p1);          // braco
      // luminaria: barra ambar, sem halo
      caixa(0.9, 0.26, 4.0, new T.MeshStandardMaterial({
        color: 0x2a2f35, emissive: 0xffd9a0, emissiveIntensity: 0.85, roughness: 0.4, metalness: 0.4
      }), 0, h - 0.52, 2.4, p1);
      p1.position.set(tx, 0, P.ZMURO - 1.0);
      G.add(p1);
      torres.push(p1);
      // poca de luz no chao, embaixo da luminaria
      var poca = new T.Mesh(new T.PlaneGeometry(11, 11), matPoca);
      poca.name = 'poca-luz';           // seta de luz no chao: sai no modo livre
      poca.rotation.x = -Math.PI / 2;
      poca.position.set(tx, 0.02, P.ZMURO + 1.2 + 1.1);
      G.add(poca);
      // luva real so' nos dois primeiros (custo)
      if (idx < 2) {
        var sp = new T.PointLight(0xffe6bb, 1.5, 60, 2);
        sp.position.set(tx, h - 0.9, P.ZMURO + 2.6);
        G.add(sp);
      }
    });

    // ============================================================ C3 — arquibancada
    var arquib = new T.Group();
    var degraus = 6, degR = 0.62, degP = 1.35;
    var zBase = P.ZMURO - 1.5;
    /* MEDIDO 16/11 (merge de geometria estática): os 6 degraus e as 6 arestas claras
       eram 12 meshes = 12 draw calls para a MESMA caixa repetida. Agora são 2
       InstancedMesh (6 instâncias cada) -> 12 -> 2 chamadas. Mesma geometria, mesmo
       material, mesma sombra; o que muda é só o número de chamadas. */
    var instDeg = new T.InstancedMesh(new T.BoxGeometry(comp, degR, degP), matCon, degraus);
    var matAresta = new T.MeshStandardMaterial({ color: 0x4a525a, roughness: 0.85 });
    var instAresta = new T.InstancedMesh(new T.BoxGeometry(comp, 0.06, 0.10), matAresta, degraus);
    instDeg.receiveShadow = true; instAresta.receiveShadow = true;
    instDeg.castShadow = true; instAresta.castShadow = true;
    for (var d = 0; d < degraus; d++) {
      var py = 1.075 + d * degR, pz = zBase - d * degP;
      mtx.makeTranslation(meio, py - degR / 2, pz);
      instDeg.setMatrixAt(d, mtx);
      mtx.makeTranslation(meio, py + 0.01, pz + degP / 2 - 0.04);
      instAresta.setMatrixAt(d, mtx);
    }
    instDeg.instanceMatrix.needsUpdate = true;
    instAresta.instanceMatrix.needsUpdate = true;
    instDeg.frustumCulled = false; instAresta.frustumCulled = false;
    arquib.add(instDeg); arquib.add(instAresta);
    var altTopo = 1.075 + degraus * degR;
    var zFundo = zBase - (degraus - 1) * degP;

    /* ---------------- PLATEIA INSTANCIADA (substitui o campo de pinos) ----------------
       MEDIDO 16/11 — antes: 3 InstancedMesh (cilindro + esfera de ombro + esfera de
       cabeça) cobrindo ~4.700 pessoas cinzas de L0+16 até 430, ~50 tris cada
       (~235k tri) e cara de "cerca de poste".
       Depois (técnica provada em arte/plateia/prova-plateia.html, ver
       conhecimento/05-PLATEIA-CENA-E-OTIMIZACAO.md): UM corpo genérico mesclado
       (5 caixas: pernas/torso/cabeça/braço E/braço D = 60 tris) com atributo
       `aParte` por vértice; por instância um COMBO sorteado (camisa 8 × calça 4 ×
       pele 4 × animação 4 × fase × velocidade × altura); animação TODA no vertex
       shader (CPU não toca em pessoa); 2 BLOCOS = 2 InstancedMesh -> 2 draw calls,
       com culling por bloco. 1.416 pessoas. */
    function corpoPessoa() {
      /* MEDIDO 16/11 15:1x — ATRIBUTOS: a v2 da prova usava 11 atributos + o
         `instanceMatrix` (mat4 = 4 slots) = 15, e cabia. No jogo eu somei `iLod`
         -> 17 e o WebGL estourou ("Too many attributes (iLod)"): link falhou,
         torcida invisível. Agora a geometria leva SÓ `position` + `aParteLocal`
         (vec2: parte inteira + id da normal em 1/16, e o y local) — a NORMAL
         deixou de ser atributo e é decodificada no shader pelas 6 direções do
         cubo. Total do programa: position(1) + instanceMatrix(4) + aParteLocal(1)
         + iPal(1) + iAnima(1) = 8 atributos. */
      var geos = [];
      function pushBox(w, h, d, x, y, z, p, pivotY) {
        var g = new T.BoxGeometry(w, h, d);
        g.translate(x, y, z);
        geos.push({ g: g, p: p, piv: pivotY });
      }
      pushBox(0.30, 0.86, 0.22, 0, 0.43, 0, 0, 0);         // pernas
      pushBox(0.44, 0.62, 0.26, 0, 1.17, 0, 1, 0.86);      // torso
      pushBox(0.24, 0.26, 0.24, 0, 1.61, 0, 2, 1.48);      // cabeça
      pushBox(0.11, 0.56, 0.12, -0.28, 1.18, 0, 3, 1.44);  // braço E
      pushBox(0.11, 0.56, 0.12, 0.28, 1.18, 0, 4, 1.44);   // braço D
      var total = 0;
      geos.forEach(function (o) { total += o.g.attributes.position.count; });
      var pos = new Float32Array(total * 3), aPL = new Float32Array(total * 2), idx = [], off = 0;
      geos.forEach(function (o) {
        var gp = o.g.attributes.position, gn = o.g.attributes.normal, gi = o.g.index, i;
        for (i = 0; i < gp.count; i++) {
          pos[(off + i) * 3] = gp.getX(i);
          pos[(off + i) * 3 + 1] = gp.getY(i);
          pos[(off + i) * 3 + 2] = gp.getZ(i);
          var nx = gn.getX(i), ny = gn.getY(i), nz = gn.getZ(i), id;
          var ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
          if (ax > ay && ax > az) id = nx > 0 ? 0 : 1;
          else if (ay >= az) id = ny > 0 ? 2 : 3;
          else id = nz > 0 ? 4 : 5;
          aPL[(off + i) * 2] = o.p + id / 16;                  // parte + normal empacotada
          aPL[(off + i) * 2 + 1] = gp.getY(i) - o.piv;         // y local (pivô do braço)
        }
        for (i = 0; i < gi.count; i++) idx.push(gi.getX(i) + off);
        off += gp.count;
      });
      var out = new T.BufferGeometry();
      out.setAttribute('position', new T.BufferAttribute(pos, 3));
      out.setAttribute('aParteLocal', new T.BufferAttribute(aPL, 2));
      out.setIndex(idx);
      return out;
    }

    var VS_PLATEIA = [
      'attribute vec2 aParteLocal;',            // parte + id da normal (1/16) · y local
      'attribute vec3 iPal;',                   // índices de paleta: camisa / calça / pele
      'attribute vec4 iAnima;',                 // anim · fase · período · velocidade
      'uniform float uTempo;',
      'varying vec3 vCor; varying vec3 vNor;',
      'float hash(float n){ return fract(sin(n) * 43758.5453123); }',
      // paletas em UNIFORM (não em atributo): 8 camisas · 4 calças · 4 peles
      // MEDIDO (18/11): a camisa 6 era vec3(0.44,0.29,0.50) = ROXO, e as camisas 2/3/5
      // puxavam verde/amarelo/azul — no print 09-corrida.png a torcida lia como bloco
      // arco-íris, fora da paleta da marca (tinta/papel/vermelho/prata) e contra a regra
      // "nada de roxo" da direção de arte. Camisas passam a sair SÓ da paleta:
      // tinta #090B0F · tinta2 #171B22 · prata #BFC4CB · off-white #E8E4DA · vermelho #C91F2C,
      // com dois cinzas intermediários para a massa não virar bloco preto chapado.
      'vec3 camisa(int i){ if(i==0) return vec3(0.035,0.043,0.059); if(i==1) return vec3(0.788,0.122,0.173);',
      '  if(i==2) return vec3(0.749,0.769,0.796); if(i==3) return vec3(0.910,0.894,0.855);',
      '  if(i==4) return vec3(0.090,0.106,0.133); if(i==5) return vec3(0.220,0.240,0.270);',
      '  if(i==6) return vec3(0.330,0.350,0.375); return vec3(0.140,0.150,0.165); }',
      'vec3 calca(int i){ if(i==0) return vec3(0.11,0.13,0.17); if(i==1) return vec3(0.19,0.21,0.25);',
      '  if(i==2) return vec3(0.29,0.27,0.24); return vec3(0.09,0.11,0.15); }',
      'vec3 pele(int i){ if(i==0) return vec3(0.62,0.44,0.31); if(i==1) return vec3(0.82,0.63,0.48);',
      '  if(i==2) return vec3(0.44,0.29,0.21); return vec3(0.34,0.23,0.17); }',
      // normal do cubo decodificada do id empacotado (0..5)
      'vec3 norDe(float id){',
      '  if(id < 0.5) return vec3(1.0,0.0,0.0); if(id < 1.5) return vec3(-1.0,0.0,0.0);',
      '  if(id < 2.5) return vec3(0.0,1.0,0.0); if(id < 3.5) return vec3(0.0,-1.0,0.0);',
      '  if(id < 4.5) return vec3(0.0,0.0,1.0); return vec3(0.0,0.0,-1.0); }',
      'void main(){',
      '  float parte = floor(aParteLocal.x);',
      '  float norId = floor(fract(aParteLocal.x) * 16.0 + 0.5);',
      '  float aLocal = aParteLocal.y;',
      '  vec3 nrm = norDe(norId);',
      '  float iAnim = iAnima.x, iFase = iAnima.y, iPer = max(iAnima.z, 0.8), iVel = iAnima.w;',
      '  vec3 p = position;',
      // (1) período próprio por pessoa
      '  float ciclo = uTempo / iPer + iFase;',
      '  float jan = floor(ciclo);',
      '  float fj  = fract(ciclo);',
      '  float h1  = hash(jan * 12.9898 + iFase * 78.233);',
      '  float h2  = hash(h1 * 37.719 + iFase * 3.123);',
      // (2) LOD DERIVADO DA DISTÂNCIA — sem atributo por instância: fileira longe
      // não roda o clipe extra (economiza ALU). 0 = perto, 1 = longe.
      '  vec3 posInst = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;',
      '  float lod = smoothstep(34.0, 46.0, length(cameraPosition - posInst));',
      '  float ativa = step(0.60, h1) * (1.0 - lod);',
      '  float env = smoothstep(0.05, 0.22, fj) * (1.0 - smoothstep(0.55, 0.78, fj));',
      '  float extra = ativa * env;',
      '  float tipoExtra = step(0.5, h2);',
      '  float t = uTempo * iVel + iFase * 6.2831;',
      '  if (parte > 2.5) {',
      '    float lado = (parte < 3.5) ? -1.0 : 1.0;',
      '    float aBase = 0.0;',
      '    if (iAnim < 0.5)      aBase = 0.12 * sin(t);',
      '    else if (iAnim < 1.5) aBase = -2.00 + 0.45 * sin(t * 1.6);',
      '    else if (iAnim < 2.5) aBase = -2.55 * step(0.0, lado);',
      '    else                  aBase = -1.15 * abs(sin(t * 0.9));',
      '    float aExtra = (tipoExtra < 0.5)',
      '      ? (-2.10 + 0.50 * sin(t * 1.8) * lado)',
      '      : (-2.60 * step(0.0, lado) + 0.28 * sin(t * 2.4) * lado);',
      '    float ang = mix(aBase, aExtra, extra);',
      '    float c = cos(ang), sn = sin(ang);',
      '    p.y = 1.44 + aLocal * c;',
      '    p.z = -aLocal * sn;',
      '  }',
      '  float bobBase = (iAnim > 0.5 && iAnim < 1.5) ? max(0.0, sin(t * 1.6)) * 0.17 : 0.03 * sin(t);',
      '  float bobExtra = (tipoExtra < 0.5) ? max(0.0, sin(t * 2.2)) * 0.22 : 0.10 * sin(t * 2.4);',
      '  p.y += mix(bobBase, bobExtra, extra);',
      '  vec4 wp = instanceMatrix * vec4(p, 1.0);',
      '  vNor = normalize(mat3(instanceMatrix) * nrm);',
      '  gl_Position = projectionMatrix * modelViewMatrix * wp;',
      '  int iCam = int(iPal.x + 0.5), iCal = int(iPal.y + 0.5), iPel = int(iPal.z + 0.5);',
      '  if (parte < 0.5)                     vCor = calca(iCal);',
      '  else if (parte > 1.5 && parte < 2.5) vCor = pele(iPel);',
      '  else                                 vCor = camisa(iCam);',
      '}'
    ].join('\n');
    var FS_PLATEIA = [
      'varying vec3 vCor; varying vec3 vNor;',
      'void main(){',
      '  vec3 L = normalize(vec3(0.45, 0.82, 0.38));',
      '  float d = max(dot(normalize(vNor), L), 0.0);',
      '  gl_FragColor = vec4(vCor * (0.34 + 0.72 * d), 1.0);',
      '}'
    ].join('\n');

    var P_CAMISA = [[0.16, 0.20, 0.28], [0.72, 0.18, 0.15], [0.16, 0.42, 0.26],
                    [0.84, 0.70, 0.22], [0.86, 0.85, 0.82], [0.20, 0.33, 0.52],
                    [0.44, 0.29, 0.50], [0.34, 0.34, 0.36]];
    var P_CALCA = [[0.11, 0.13, 0.17], [0.19, 0.21, 0.25], [0.29, 0.27, 0.24], [0.09, 0.11, 0.15]];
    var P_PELE = [[0.60, 0.42, 0.30], [0.79, 0.61, 0.47], [0.42, 0.28, 0.20], [0.33, 0.22, 0.16]];
    var sPlat = 20261116;
    function rndPlat() { sPlat = (sPlat * 1103515245 + 12345) & 0x7fffffff; return sPlat / 0x7fffffff; }

    var geoP = corpoPessoa();
    var X_INI = P.L0 + 21, X_FIM = 136, PASSO_COL = 0.68;
    var colsTotal = Math.floor((X_FIM - X_INI) / PASSO_COL);
    var blocos = [[X_INI, X_INI + (X_FIM - X_INI) / 2], [X_INI + (X_FIM - X_INI) / 2, X_FIM]];
    var pessoasTotal = 0;
    plateiaUniformes = [];
    blocos.forEach(function (bx, bi) {
      var c0 = Math.floor((bx[0] - X_INI) / PASSO_COL);
      var c1 = Math.floor((bx[1] - X_INI) / PASSO_COL);
      var nCol = Math.max(1, c1 - c0), n = nCol * degraus;
      var uni = { uTempo: { value: 0 } };
      plateiaUniformes.push(uni);
      var geoB = geoP.clone();
      var iPal = new Float32Array(n * 3), iAnima = new Float32Array(n * 4);
      var instPL = new T.InstancedMesh(geoB, new T.ShaderMaterial({
        uniforms: uni, vertexShader: VS_PLATEIA, fragmentShader: FS_PLATEIA
      }), n);
      var alvoP = new T.Object3D(), ii = 0;
      for (var fi = 0; fi < degraus; fi++) {
        var yF = 1.075 + fi * degR, zF = zBase - fi * degP + 0.35;
        for (var ci = c0; ci < c0 + nCol; ci++) {
          var xF = X_INI + ci * PASSO_COL;
          alvoP.position.set(xF + (rndPlat() - 0.5) * 0.30,
                             yF - 0.04,
                             zF + (rndPlat() - 0.5) * 0.38);
          alvoP.rotation.set(0, Math.PI + (rndPlat() - 0.5) * 0.6, 0);
          var e = 0.86 + rndPlat() * 0.22;
          alvoP.scale.set(e, e * (0.92 + rndPlat() * 0.16), e);
          alvoP.updateMatrix();
          instPL.setMatrixAt(ii, alvoP.matrix);
          var iCam = (rndPlat() * P_CAMISA.length) | 0;
          var iCal = (rndPlat() * P_CALCA.length) | 0;
          var iPel = (rndPlat() * P_PELE.length) | 0;
          iPal[ii * 3] = iCam; iPal[ii * 3 + 1] = iCal; iPal[ii * 3 + 2] = iPel;
          var rr = rndPlat();
          iAnima[ii * 4] = rr < 0.55 ? 0 : (rr < 0.80 ? 1 : (rr < 0.92 ? 2 : 3));  // anim
          iAnima[ii * 4 + 1] = rndPlat() * Math.PI * 2;                            // fase
          iAnima[ii * 4 + 2] = 2.5 + rndPlat() * 3.5;                              // período
          iAnima[ii * 4 + 3] = 1.5 + rndPlat() * 2.1;                              // velocidade
          ii++;
        }
      }
      geoB.setAttribute('iPal', new T.InstancedBufferAttribute(iPal, 3));
      geoB.setAttribute('iAnima', new T.InstancedBufferAttribute(iAnima, 4));
      instPL.instanceMatrix.needsUpdate = true;
      instPL.frustumCulled = false;         // bloco inteiro: o culling é por bloco (bounds do grupo)
      instPL.name = 'plateia-bloco-' + bi;
      arquib.add(instPL);
      pessoasTotal += n;
      plateiaBlocos.push({ bloco: bi, x: [+bx[0].toFixed(1), +bx[1].toFixed(1)], pessoas: n,
                           tris: n * (geoB.index.count / 3) });
    });
    plateiaInfo = { pessoas: pessoasTotal, blocos: plateiaBlocos.length,
                    trisPessoa: geoP.index.count / 3, trisTotal: pessoasTotal * (geoP.index.count / 3),
                    draws: plateiaBlocos.length };

    // bandeiras na arquibancada: quebram a linha reta do publico e dao' vida ao set
    var matBandeira = new T.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.9, side: T.DoubleSide });
    var matBandeiraV = new T.MeshStandardMaterial({ color: 0x8e2b20, roughness: 0.9, side: T.DoubleSide });
    for (var bf = 0; bf < 7; bf++) {
      var xb = P.L0 + 24 + bf * 9.5, zb = zBase - (bf % 3) * degP - 0.6;
      caixa(0.06, 1.7, 0.06, acoEsc, xb, 1.075 + (bf % 3) * degR + 2.6, zb, arquib);
      var fl = new T.Mesh(new T.PlaneGeometry(1.15, 0.72), bf % 2 ? matBandeiraV : matBandeira);
      fl.position.set(xb + 0.6, 1.075 + (bf % 3) * degR + 3.2, zb);
      fl.rotation.z = -0.18;
      arquib.add(fl);
    }

    // estrutura da arquibancada: pilar e tirante instanciados (2 draw calls, nao 94)
    var xsPilar = [];
    for (var cx = P.L0; cx < P.L1; cx += 12) xsPilar.push(cx);
    var altPilar = altTopo + 2.2;
    var instPilar = new T.InstancedMesh(new T.BoxGeometry(0.16, altPilar, 0.16), acoEsc, xsPilar.length);
    var instTirante = new T.InstancedMesh(
      new T.BoxGeometry(0.12, 0.12, Math.abs(zBase - zFundo) + 2.4), acoEsc, xsPilar.length);
    xsPilar.forEach(function (x, i) {
      mtx.makeTranslation(x, altPilar / 2, zFundo - 2.6);
      instPilar.setMatrixAt(i, mtx);
      mtx.makeTranslation(x, altTopo + 0.3, (zBase + zFundo) / 2 - 1.2);
      instTirante.setMatrixAt(i, mtx);
    });
    instPilar.instanceMatrix.needsUpdate = true; instTirante.instanceMatrix.needsUpdate = true;
    instPilar.frustumCulled = false; instTirante.frustumCulled = false;
    arquib.add(instPilar); arquib.add(instTirante);
    // cobertura (pano de aco): da' o teto escuro que faz o publico virar silhueta
    caixa(comp, 0.20, 9.5, new T.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.7, metalness: 0.35 }),
      meio, altTopo + 2.35, zFundo - 3.4, arquib);
    caixa(comp, 0.55, 0.22, concretoEsc, meio, altTopo + 2.12, zBase - 0.2, arquib);   // testa da cobertura
    G.add(arquib);
    camadas.C3 = arquib;

    // ============================================================ C4 — torre de cronometragem
    var torre = new T.Group();
    torre.name = 'torre';              // modo livre esconde por nome
    var TW = 13, TD = 8.5, TH = 17;
    // Posicao: dentro do cone da camera de jogo (que olha de frente para o muro). Uma
    // torre a 46 m de distancia lateral cairia FORA do quadro — foi medido no lab.
    var cxT = 15, czT = P.ZMURO - 20;
    caixa(TW, TH, TD, new T.MeshStandardMaterial({ color: 0x262c33, roughness: 0.85 }), 0, TH / 2, 0, torre);
    // faixas de janela (ambar contido, sem estourar). O caixilho vem na textura:
    // uma chapa por andar em vez de 5 meshes de montante por andar.
    var texJanela = canvasTex(512, 64, function (g, w, h) {
      g.fillStyle = '#0b0e11'; g.fillRect(0, 0, w, h);
      var n = 6, lw = w / n;
      for (var i = 0; i < n; i++) {
        g.fillStyle = i % 3 === 2 ? 'rgba(255,192,122,.14)' : 'rgba(255,192,122,.42)';
        g.fillRect(i * lw + 5, 6, lw - 12, h - 12);
      }
    });
    var matJanela = new T.MeshStandardMaterial({
      map: texJanela, color: 0x2a2f35, emissive: 0xffc07a,
      emissiveMap: texJanela, emissiveIntensity: 0.55, roughness: 0.5
    });
    for (var andar = 0; andar < 5; andar++) {
      var yJan = 3.0 + andar * 3.5;
      caixa(TW + 0.14, 1.05, TD + 0.14, matJanela, 0, yJan, 0, torre);
    }
    // letreiro no topo da torre
    var letreiro = new T.Mesh(new T.PlaneGeometry(TW * 0.92, 2.4),
      new T.MeshStandardMaterial({
        map: texChapa('#0d1114', [
          { txt: 'ARRANCADA', cor: '#e9a63e', px: 78 },
          { txt: 'CRONOMETRAGEM', cor: '#a8b0b6', px: 30 }
        ]), roughness: 0.7, emissive: 0x241a08, emissiveIntensity: 0.6
      }));
    letreiro.position.set(0, TH - 2.2, TD / 2 + 0.05);
    torre.add(letreiro);
    // escada externa e antena (silhueta quebra o retangulo)
    caixa(1.4, TH, 0.12, acoEsc, -TW / 2 - 0.7, TH / 2, TD / 2, torre);
    caixa(0.14, 6.5, 0.14, acoEsc, TW / 2 - 1.2, TH + 3.2, 0, torre);
    caixa(0.10, 0.10, 2.2, acoEsc, TW / 2 - 1.2, TH + 5.6, 0, torre);
    // farol ambar no alto (fonte de luz, nao enfeite)
    var farol = new T.Mesh(new T.SphereGeometry(0.3, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffb347 }));
    farol.position.set(TW / 2 - 1.2, TH + 6.6, 0); torre.add(farol);
    torre.position.set(cxT, 0, czT);
    G.add(torre);
    camadas.C4 = torre;

    // ============================================================ C4 — placar
    var placar = new T.Group();
    placar.name = 'placar';            // modo livre esconde por nome
    caixa(0.28, 5.0, 0.28, acoEsc, 0, 2.5, 0, placar);
    caixa(0.28, 5.0, 0.28, acoEsc, 8.6, 2.5, 0, placar);
    caixa(9.4, 4.1, 0.34, new T.MeshStandardMaterial({ color: 0x14181c, roughness: 0.6, metalness: 0.4 }),
      4.3, 6.6, 0, placar);
    var face = new T.Mesh(new T.PlaneGeometry(8.9, 3.7),
      new T.MeshStandardMaterial({
        map: texPlacar(), roughness: 0.55,
        emissive: 0xffffff, emissiveMap: texPlacar(), emissiveIntensity: 0.42
      }));
    face.position.set(4.3, 6.6, 0.19);
    placar.add(face);
    placar.position.set(-9, 0, P.ZMURO - 18);
    placar.rotation.y = 0.20;
    G.add(placar);

    // ============================================================ C4 — galpoes e muros de fundo
    var fundo = new T.Group();
    var matGalpao = new T.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.95 });
    [[-60, -46, 34, 9, 18], [-8, -52, 44, 11, 20], [58, -50, 40, 8, 16], [130, -54, 52, 10, 22]]
      .forEach(function (gdef) {
        caixa(gdef[2], gdef[3], gdef[4], matGalpao, gdef[0], gdef[3] / 2, gdef[1], fundo);
        // telhado em duas aguas
        caixa(gdef[2] + 0.6, 0.35, gdef[4] + 0.6, acoEsc, gdef[0], gdef[3] + 0.2, gdef[1], fundo);
        // duas janelas acesas (sodio fraco)
        for (var i2 = 0; i2 < 2; i2++) {
          var jx2 = gdef[0] - gdef[2] * 0.25 + i2 * gdef[2] * 0.42;
          caixa(2.2, 1.3, 0.12, new T.MeshStandardMaterial({
            color: 0x0a0d10, emissive: 0xffc07a, emissiveIntensity: 0.22, roughness: 0.6
          }), jx2, gdef[3] * 0.55, gdef[1] + gdef[4] / 2 + 0.05, fundo);
        }
      });
    G.add(fundo);

    // ============================================================ C5 — horizonte: ARTE da placa
    /* MEDIDO 16/11 (ordem do dono: "o fundo é floresta de cones e um poste no meio
       do quadro"): o horizonte era `texArvoredo()` — silhueta procedural de cone —
       mais duas palhetas de neve. Agora o fundo é a ARTE gerada na placa de
       madrugada (`/root/arrancada/arte/lote/`).
       PROPORÇÃO: cada plano é dimensionado pela RAZÃO DE PIXELS da própria imagem —
       nada de 16:9 forçado, nada esticado:
         cenario-noite/dia/entardecer 1280x640 = 2,000
         pista-chuva                  1536x640 = 2,400
         skyline-cidade               1536x512 = 3,000
         arquibancada-publico         1536x512 = 3,000
       Escolha: `?cen=noite|dia|entardecer|chuva` (padrão noite).
       Caminho absoluto `/_arrancada/arte/lote/...` porque o jogo é servido em DOIS
       lugares (raiz e /_arrancada/) e a arte mora só em /_arrancada/arte.
       Neve: com `Fog(0x111a20, 120, 700)` o fundo (108 m da câmera) fica FORA da
       neve — medido; por isso a arte aparece com a cor cheia. */
    var hor = new T.Group();
    var ARTES = {
      noite: '/_arrancada/arte/lote/cenario-noite.png',
      dia: '/_arrancada/arte/lote/cenario-dia.png',
      entardecer: '/_arrancada/arte/lote/cenario-entardecer.png',
      chuva: '/_arrancada/arte/lote/pista-chuva.png'
    };
    var qs = (typeof location !== 'undefined' && location.search) || '';
    var pedido = (/[?&]cen=([a-z]+)/.exec(qs) || [])[1] || '';
    var cenNome = ARTES[pedido] ? pedido : 'noite';
    arteInfo = { cenario: cenNome, arquivo: ARTES[cenNome], pedido: pedido || null,
                 planos: [], prontos: 0 };

    function planoArte(url, altM, z, yCentro, opac) {
      var m = new T.Mesh(new T.PlaneGeometry(altM, altM),
        new T.MeshBasicMaterial({ color: 0x0a0d11, fog: true, depthWrite: false,
                                  transparent: opac !== undefined,
                                  opacity: opac === undefined ? 1 : opac }));
      m.position.set(meio, yCentro, z);
      hor.add(m);
      new T.TextureLoader().load(urlTex(url), function (tx) {
        if (T.sRGBEncoding !== undefined) tx.encoding = T.sRGBEncoding;
        tx.wrapS = T.ClampToEdgeWrapping; tx.wrapT = T.ClampToEdgeWrapping;
        tx.minFilter = T.LinearFilter; tx.generateMipmaps = true;
        if (tx.anisotropy !== undefined) tx.anisotropy = 4;
        m.material.map = tx; m.material.color.setHex(0xffffff);
        m.material.needsUpdate = true;
        var ar = tx.image.width / tx.image.height;
        m.geometry.dispose();
        m.geometry = new T.PlaneGeometry(altM * ar, altM);
        arteInfo.planos.push({
          arquivo: url, px: [tx.image.width, tx.image.height],
          razaoPx: +ar.toFixed(4), larguraM: +(altM * ar).toFixed(2), alturaM: altM,
          razaoPlano: +(altM * ar / altM).toFixed(4),
          esticado: Math.abs((altM * ar / altM) - ar) > 1e-6
        });
        arteInfo.prontos = arteInfo.planos.length;
      }, undefined, function () { console.warn('arte do fundo não carregou', url); });
      return m;
    }
    // céu/cidade do cenário escolhido — 26 m de altura, 74 m além do muro
    planoArte(ARTES[cenNome], 26, P.ZMURO - 74, 11);
    // skyline em paralaxe, na frente do fundo (dá profundidade sem taper o cenário)
    planoArte('/_arrancada/arte/lote/skyline-cidade.png', 16, P.ZMURO - 44, 7);
    // plateia de verdade atrás da arquibancada (o público 3D em silhueta fica na frente)
    planoArte('/_arrancada/arte/lote/arquibancada-publico.png', 13, (typeof zFundo === 'number' ? zFundo : P.ZMURO - 13) - 7.5, 6.5);
    // palhetas de nevoa: separam C4 de C5 sem apagar
    var texNevoa = canvasTex(256, 64, function (g, w, h) {
      var r = g.createLinearGradient(0, 0, 0, h);
      r.addColorStop(0, 'rgba(120,112,100,0)');
      r.addColorStop(0.55, 'rgba(132,120,104,0.26)');
      r.addColorStop(1, 'rgba(140,126,110,0.03)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
    [P.ZMURO - 42, P.ZMURO - 74].forEach(function (zn, i2) {
      var nv = new T.Mesh(new T.PlaneGeometry(P.L1 - P.L0, 14 + i2 * 5),
        new T.MeshBasicMaterial({ map: texNevoa, transparent: true, depthWrite: false, opacity: 0.8 - i2 * 0.2 }));
      nv.position.set(meio, 3.6 + i2 * 1.2, zn);
      hor.add(nv);
    });
    G.add(hor);
    camadas.C5 = hor;

    // ============================================================ fumaca (borracha queimando)
    var texFumaca = texFumacaBase();
    for (var i3 = 0; i3 < 30; i3++) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: texFumaca, transparent: true, opacity: 0, depthWrite: false }));
      s.scale.set(2, 2, 1);
      s.userData = { vida: 0 };
      G.add(s); fumaca.push(s);
    }

    return P;
  }

  // ---------------------------------------------------------------- carros
  // O GLB do kit (Kenney) tem o comprimento no eixo Z. Para o carro apontar para +X
  // (sentido da pista) giramos -90 graus em Y. A roda gira em torno do eixo que,
  // no espaco LOCAL de cada roda, corresponde ao eixo Z do mundo — por isso o eixo
  // e' medido por roda e guardado, em vez de assumir rotation.x.
  //
  // ---------------------------------------------------------------- CORPO EM CÓDIGO
  // ⚠ CONGELADO 16/11 (ordem do dono: "nada de ajustar carro"). O contrato abaixo
  // fica RESERVADO e INATIVO: nenhum `carros.json` usa "codigo:" hoje e o caminho
  // do gltf do 22B NÃO é mais resolvido para o corpo em código — o carro do jogo
  // continua sendo o `scene.gltf`, exatamente como estava. Retomar só por ordem.
  // Medição útil que fica registrada (Diretor de Arte, 16/11):
  //   · gltf 93 malhas / 80.038 tris / 21 texturas; escalado a 4,40 m mede 1,940 m
  //     de largura (ficha 1,770) e 1,365 m de altura (ficha 1,395); as rodas estão
  //     em NÓS de grupo (LOD_A_TYRE_* / LOD_A_WHEEL_*) e o filtro daqui só olha
  //     `isMesh` -> rodas = [] e a roda não gira. NÃO corrigido: o pivô/eixo desses
  //     nós não foi medido, e girar em pivô errado faz a roda tremer.
  //   · código 4,350 x 1,770 x 1,395, entre-eixos 2,520, bitola 1,490 medidos.
  // Corpos construídos em CÓDIGO: um builder por carro. O contrato é o mesmo do
  // EJ25 ({ <chave>(corHex) -> Group }), então carro novo = entrada aqui +
  // arquivo carrocerias-<chave>.js. MEDIDO 17/11: 'lfa' entrou sem tocar em
  // fisica/garagem — o corpo é só a pele.
  var CORPOS_CODIGO = { ej25: 1, lfa: 1 };
  function chaveCorpo(url) {
    var u = String(url || '');
    if (u.indexOf('codigo:') === 0) return u.slice(7);
    return null;                       // gltf/GLB: caminho de sempre, sem troca de corpo
  }
  function apiDoCorpo(chave) {
    return chave === 'lfa' ? window.CarroceriasLFA : window.CarroceriasEJ25;
  }
  function carregaCorpo(chave, cb) {
    if (typeof chave === 'function') { cb = chave; chave = 'ej25'; }
    var A = apiDoCorpo(chave);
    if (A && A[chave]) return cb(true);
    if (window.__corpoPedido) { window.__corpoPedido.push(cb); return; }
    window.__corpoPedido = [cb];
    var s = document.createElement('script');
    s.src = 'carrocerias-' + chave + '.js';
    s.onload = function () {
      var f = window.__corpoPedido || []; window.__corpoPedido = null;
      var B = apiDoCorpo(chave);
      var ok = !!(B && B[chave]);
      f.forEach(function (c) { c(ok); });
    };
    s.onerror = function () {
      var f = window.__corpoPedido || []; window.__corpoPedido = null;
      f.forEach(function (c) { c(false); });
    };
    document.head.appendChild(s);
  }

  function montaCarro(scene, url, opcoes) {
    var o = opcoes || {};
    var holder = new T.Group();
    scene.add(holder);
    var info = { grupo: holder, pronto: false, rodas: [], caixa: null, comp: o.comprimento || 4.4 };

    var chave = chaveCorpo(url);
    if (chave && CORPOS_CODIGO[chave]) {
      carregaCorpo(chave, function (ok) {
        if (ok) {
          var C = apiDoCorpo(chave);
          var g = C[chave](o.cor);
          holder.add(g);
          info.rodas = (g.userData && g.userData.rodas) || [];
          info.caixa = new T.Box3().setFromObject(g);
          info.comp = (C.medidas && C.medidas.comp) || 4.35;
          info.corpo = 'codigo:' + chave;
          info.pronto = true;
          if (o.ao) o.ao(info);
          return;
        }
        montaGLTF(scene, url, o, holder, info);     // reserva: GLTF de sempre
      });
      return info;
    }
    montaGLTF(scene, url, o, holder, info);
    return info;
  }

  // ---------------------------------------------------------------- DRACO
  // MEDIDO 16/11: `ferrari.glb` e `corvette.glb` (os dois carros do jogo) exigem
  // `KHR_draco_mesh_compression` (extensionsRequired nos dois). `new GLTFLoader()`
  // sem DRACOLoader joga "No DRACOLoader instance provided" e o carro NÃO carrega —
  // nenhum dos dois entrava em cena. O decoder já existe no servidor em
  // /models/draco/ (draco_decoder.wasm 195 KB + wrapper) e o DRACOLoader.js está
  // em /models/. Aqui ele é anexado ao loader (e o script é carregado se faltar).
  var dracoPedido = null;
  function garanteDraco(cb) {
    if (T.DRACOLoader) return cb(true);
    if (dracoPedido) { dracoPedido.push(cb); return; }
    dracoPedido = [cb];
    var s = document.createElement('script');
    s.src = '/models/DRACOLoader.js';
    s.onload = function () {
      var f = dracoPedido || []; dracoPedido = null;
      f.forEach(function (c) { c(!!T.DRACOLoader); });
    };
    s.onerror = function () {
      var f = dracoPedido || []; dracoPedido = null;
      f.forEach(function (c) { c(false); });
    };
    document.head.appendChild(s);
  }
  function novoLoader() {
    var l = new T.GLTFLoader();
    if (T.DRACOLoader) {
      var d = new T.DRACOLoader();
      d.setDecoderPath('/models/draco/');
      l.setDRACOLoader(d);
    }
    return l;
  }

  // ------------------------------------------------- VIDRO SEM TRANSMISSAO
  // MEDIDO 21/11 (probe_perfil): o audi-opt.glb traz `KHR_materials_transmission`
  // (extensionsUsed). No three r128 isso vira MeshPhysicalMaterial com transmission=1 e o
  // renderer passa a fazer um SEGUNDO render da cena por quadro (render target de transmissao)
  // + um shader caro por material. Custo pago em todo quadro, nao so na carga.
  // Aqui o vidro vira transparente comum: mesma leitura visual, sem a passada extra.
  // A/B por URL: `&vidro=0` desliga esta troca e mede o custo original.
  function vidroSimples(raiz) {
    var n = 0;
    raiz.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (!m || !(m.transmission > 0)) continue;
        m.transmission = 0;
        if (m.thickness !== undefined) m.thickness = 0;
        if (m.attenuationDistance !== undefined) m.attenuationDistance = 0;
        m.transparent = true;
        m.opacity = 0.42;
        m.depthWrite = false;
        m.roughness = Math.min(0.35, m.roughness === undefined ? 0.35 : m.roughness);
        m.needsUpdate = true;
        n++;
      }
    });
    if (n) console.log('[VIDRO] transmission removida em', n, 'material(is)');
    return n;
  }

  function montaGLTF(scene, url, o, holder, info) {
    console.log('[MONTAGL] entrou url=', url);
    garanteDraco(function () {
      console.log('[MONTAGL] draco pronto, pedindo load');
      novoLoader().load(url, function (gl) {
      var m = gl.scene;
      // A/B medido 21/11: com a troca ligada a carga deu 21,6 s contra 15,1 s sem ela, hosting
      // ruidoso (2 rodadas do MESMO codigo variaram 40%). Ou seja: transmission NAO e' o gargalo
      // da carga. Fica desligada por padrao; so entra com `&vidro=1` para quem quiser testar.
      if (/[?&]vidro=1/.test(location.search)) vidroSimples(m);
      console.log('[RODAS] carregou', url, 'tem ficha de rodas:', !!o.rodas, 'Rodas.js:', typeof window.Rodas);
      // ORDEM QUE FUNCIONA (restaurada 17/11 depois de o carro desaparecer da cena):
      // medir -> escalar pela ficha -> centralizar -> assentar no piso -> girar.
      // O giro leva a FRENTE para +X, que é o sentido da pista. Cada GLB tem o próprio
      // eixo de frente, por isso existe `giro` por carro no carros.json (graus).
      var bb = new T.Box3().setFromObject(m);
      var sz = bb.getSize(new T.Vector3());
      var escala = (o.comprimento || 4.4) / Math.max(sz.x, sz.z);
      m.scale.setScalar(escala);
      bb.setFromObject(m);
      var c = bb.getCenter(new T.Vector3());
      m.position.x -= c.x; m.position.z -= c.z; m.position.y -= bb.min.y;
      var giro = Math.PI / 2 + (o.giroExtra || 0);      // 90° = comprimento Z -> X
      m.rotation.y = giro;

      // ---------------------------------------------------------------- RODA MODULAR
      // E36 piloto (17/11): o GLB do BMW tem as rodas em NÓS NOMEADOS (rim, rim001...).
      // Quando o carro declara `rodas` na ficha, as rodas de fábrica são ESCONDIDAS e as
      // nossas 4 rodas modulares são montadas nos pontos do entre-eixos/bitola da ficha.
      if (o.rodas && window.Rodas) {   // ficha declara roda: a de fábrica NUNCA aparece
        var escondidas = 0;
        m.traverse(function (no) {
          if (!no.isMesh) return;
          if (/rim|wheel|tire|pneu|tyre/i.test(no.name || '')) { no.visible = false; escondidas++; }
        });
        var spec = {
          largura: o.rodas.largura || 205,
          aspecto: o.rodas.aspecto || 60,
          aro: o.rodas.aro || 15,
          raios: o.rodas.raios || 5,
          massa: o.rodas.massa
        };
        var montadas = (o.montarRodas === false) ? [] : window.Rodas.montaRodas(m, {
          entreEixos: (o.rodas.entreEixos || 2700) / 1000,
          bitola: (o.rodas.bitola || 1420) / 1000,
          spec: spec
        });
        // a roda modular herda o mesmo tratamento das outras malhas (sombra)
        montadas.forEach(function (r) { r.traverse(function (n2) { if (n2.isMesh) n2.castShadow = true; }); });
        window.__rodasModulares = {
          montar: o.montarRodas !== false,
          escondidasDeFabrica: escondidas,
          montadas: montadas.length,
          medida: montadas[0] && montadas[0].userData.roda.nome,
          diametroMm: montadas[0] && montadas[0].userData.roda.diametroNominalMm,
          raio: montadas[0] && +montadas[0].userData.roda.raio.toFixed(4),
          inercia: montadas[0] && +montadas[0].userData.roda.inercia.toFixed(3)
        };
      }

      // ---------------------------------------------------------------- RODAS
      // MEDIDO 17/11 (miniaturas): os GLB do elenco saem com as rodas BRANCAS e sem
      // nome de malha — regex de nome não pega. Aqui a roda é achada por GEOMETRIA:
      // centro na metade de baixo do carro, encostado no piso, e deslocado para a
      // lateral (fora de 60% da meia-largura). Isso também é o primeiro passo para
      // separar roda de carroceria (roda vai virar peça trocável: aro, pneu, medida).
      (function marcaRodas(modelo) {
        var caixa = new T.Box3().setFromObject(modelo);
        var tam = caixa.getSize(new T.Vector3());
        var alt = tam.y || 1.2, meiaLarg = Math.max(tam.x, tam.z) / 2, meioComp = Math.min(tam.x, tam.z) / 2;
        var rodas = [], outras = [];
        modelo.traverse(function (o) {
          if (!o.isMesh || !o.geometry) return;
          o.geometry.computeBoundingBox();
          var b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
          var c = b.getCenter(new T.Vector3()), t = b.getSize(new T.Vector3());
          var baixo = (c.y - caixa.min.y) < alt * 0.42;        // metade de baixo
          var noChao = (b.min.y - caixa.min.y) < alt * 0.18;   // encostando no piso
          var naLateral = Math.abs(c.z) > meiaLarg * 0.55 || Math.abs(c.x) > meiaLarg * 0.55;
          var redondo = (Math.abs(t.y - t.z) < t.y * 0.45) || (Math.abs(t.y - t.x) < t.y * 0.45);
          (baixo && noChao && naLateral && redondo ? rodas : outras).push(o);
        });
        var infoRodas = { total: rodas.length, tris: 0, pintadas: 0 };
        rodas.forEach(function (o) {
          infoRodas.tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
          // pneu preto fosco; se o material já tem textura, respeita (é modelo com arte própria)
          var mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach(function (mm) {
            if (!mm) return;
            if (mm.map) return;
            mm.color.setHex(0x111214); mm.metalness = 0.02; mm.roughness = 0.94;
            mm.needsUpdate = true; infoRodas.pintadas++;
          });
        });
        window.__rodas = infoRodas;
      })(m);

      // MEDIDO 18/11 (prova da roda): o `if (!n.isMesh) return` engolia as rodas do 22B,
      // que estão em NÓ de grupo e não em malha — a roda nunca era registrada e por isso
      // não girava. Além disso, uma exceção num nó abortava o traverse inteiro em silêncio
      // (o carro ficava "carregando" e ninguém sabia por quê). Agora: roda é pega em nó OU
      // malha, e cada nó é medido com try/catch — falha vira número, não desaparecimento.
      var traceCarro = { nos: 0, rodas: 0, falhas: 0, primeiraFalha: null };
      function ancestralEhRoda(x) {
        var pp = x.parent;
        while (pp) {
          if (pp.name && /wheel|roda|tire|pneu|tyre/i.test(pp.name)) return true;
          pp = pp.parent;
        }
        return false;
      }
      m.traverse(function (n) {
        traceCarro.nos++;
        try {
        if (n.name && /wheel|roda|tire|pneu|tyre/i.test(n.name) && !/steer/i.test(n.name) &&
            !/^pivo_/.test(n.name) && !ancestralEhRoda(n)) {
          try {
            var bbRoda = new T.Box3().setFromObject(n);
            var centroRoda = bbRoda.getCenter(new T.Vector3());
            var raioRoda = Math.max(0.1, bbRoda.getSize(new T.Vector3()).y / 2);
            var paiRoda = n.parent || m;
            var pivoRoda = new T.Group();
            pivoRoda.name = 'pivo_' + (n.name || 'roda');
            paiRoda.add(pivoRoda);
            pivoRoda.position.copy(paiRoda.worldToLocal(centroRoda.clone()));
            pivoRoda.updateMatrixWorld(true);
            pivoRoda.attach(n);                  // o nó mantém o mundo, mas gira no próprio centro
            var invPiv = new T.Matrix4().copy(pivoRoda.matrixWorld).invert();
            var eixoLocal = new T.Vector3(0, 0, 1).transformDirection(invPiv).normalize();
            info.rodas.push({ no: pivoRoda, eixo: eixoLocal, raio: raioRoda, giro: 0 });
            if (!info.pivos) info.pivos = [];
            info.pivos.push({ nome: n.name || '?', raio: +raioRoda.toFixed(3) });
            traceCarro.rodas++;
          } catch (ePiv) {
            window.__pivoErro = (n.name || '?') + ': ' + (ePiv && ePiv.message);
          }
        }
        if (!n.isMesh) return;
        n.castShadow = true;
        n.receiveShadow = true;                  // o carro tem de escurecer sob a luz
        if (n.material) {
          var mats = Array.isArray(n.material) ? n.material : [n.material];
          mats.forEach(function (mm) {
            // RODA BRANCA (medido 17/11 nas miniaturas: os 8 carros saíam com as rodas
            // brancas). Os GLB não têm textura de pneu (images: 0) — o material da roda é
            // branco puro. Pneu é preto; aro é metal claro. Nome é o único sinal disponível.
            var nomeMalha = (n.name || '') + ' ' + (mm.name || '');
            var ehRoda = /tire|pneu|wheel|roda|rim|aro|tyre/i.test(nomeMalha);
            if (ehRoda && !mm.map) {
              if (/rim|aro|wheel(?!.*tire)/i.test(nomeMalha) && !/tire|pneu|tyre/i.test(nomeMalha)) {
                mm.color.setHex(0xb9c0c8); mm.metalness = 0.85; mm.roughness = 0.28;
              } else {
                mm.color.setHex(0x121316); mm.metalness = 0.05; mm.roughness = 0.92;
              }
              mm.needsUpdate = true;
            }
            if (mm.map) mm.map.anisotropy = 4;
            mm.roughness = Math.min(0.85, (mm.roughness === undefined ? 0.7 : mm.roughness));
            if (mm.emissive) { mm.emissive.setHex(0x000000); }
            // VIDRO (medido 17/11): os GLB de fábrica trazem o vidro branco
            // (`pickup_glass` 0,80/0,80/0,80/0,25 e `Glass_Gray` 0,50 · a=0,50). De cima,
            // esses painéis liam como CHAPA SOLTA no teto e no capô — parecia carro
            // quebrado. Vidro de verdade é escuro: tinge, não lava. Lanterna/farol/LED
            // ficam de fora (são vidro colorido e some se escurecer).
            var nm = mm.name || '';
            if (/glass|vidro|window|windshield/i.test(nm) &&
                !/tail|lantern|farol|head|sinal|signal|led/i.test(nm)) {
              mm.color.setHex(0x0d1116);
              mm.transparent = true;
              mm.opacity = 0.62;
              mm.roughness = 0.06;
              mm.metalness = 0.15;
              mm.needsUpdate = true;
            }
          });
        }
        // roda: o nome no gltf do 22B está no NÓ (grupo), não na malha.
        // MEDIDO 18/11 (portão do óbvio): nos GLB do elenco o nó de roda vem com
        // `translation=[0,0,0]` e a malha lá longe (bmw: centro da malha em z=1,798 m).
        // Girar no nó, então, faz a roda ORBITAR o carro em vez de girar no eixo — era
        // exatamente o defeito que o dono viu. Aqui cada roda ganha um PIVÔ no próprio
        // centro (Object3D.attach preserva o mundo), e o pivô é o que gira.
        } catch (eNo) {
          traceCarro.falhas++;
          if (!traceCarro.primeiraFalha) traceCarro.primeiraFalha = (n.name || '?') + ': ' + (eNo && eNo.message);
        }
      });
      window.__carroTrace = traceCarro;
      holder.add(m);                      // entra em cena SÓ agora (medido e assentado)
      m.updateMatrixWorld(true);
      info.caixa = new T.Box3().setFromObject(m);
      info.comp = Math.max(sz.x, sz.z) * escala;
      info.giro = giro;                       // prova: com que giro o modelo entrou em cena
      info.pronto = true;
      // PROVA EM TEMPO DE EXECUÇÃO (portão do óbvio, O1): quantas rodas entraram com pivô
      // próprio e qual o raio medido. Sem isso a única evidência seria o arquivo do GLB.
      if (info.rodas && info.rodas.length) {
        window.__rodasPivo = {
          total: info.rodas.length,
          url: url,
          raio: info.rodas.map(function (r) { return +r.raio.toFixed(3); }),
          nomes: (info.pivos || []).map(function (x) { return x.nome; })
        };
        // objetos vivos: é o que permite MEDIR o giro (quaternion antes/depois) em vez de
        // confiar que gira. Usado pela prova da roda no portão do óbvio.
        window.__pivosObj = info.rodas.map(function (r) { return r.no; });
      }
      if (o.ao) o.ao(info);
      }, undefined, function (e) { console.warn('carro falhou', url, e); });
    });
  }

  // sombra de contato: sem ela o carro flutua
  function sombra(scene, raio) {
    var tex = canvasTex(64, 64, function (g, w, h) {
      var r = g.createRadialGradient(32, 32, 1, 32, 32, 31);
      r.addColorStop(0, 'rgba(0,0,0,0.62)');
      r.addColorStop(0.55, 'rgba(0,0,0,0.30)');
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    });
    var m = new T.Mesh(new T.PlaneGeometry(raio * 2.6, raio * 2.2),
      new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.02;
    scene.add(m);
    return m;
  }

  // ---------------------------------------------------------------- arvore
  function arvoreEstado(fase, t) {
    if (!arvoreLuzes.length) return;
    arvoreLuzes.forEach(function (L) {
      var c = L.cor;
      function pinta(arr, hex) { for (var i = 0; i < arr.length; i++) arr[i].material.color.setHex(hex); }
      pinta(L.ambar, c.apagado);
      pinta(L.verde, c.apagado);
      pinta(L.vermelho, c.apagado);
      if (fase === 'pre' || !fase) {
        // pre-stage aceso (ambar fraco): a arvore tem de ler como objeto, nao como chapa preta
        L.ambar[0].material.color.setHex(0x7a4f18);
        L.ambar[1].material.color.setHex(0x7a4f18);
        return;
      }
      if (fase === 'apagada') return;
      if (fase === 'ambar') {
        var n = Math.min(3, 1 + Math.floor(t / 0.5));
        for (var i = 0; i < n; i++) {
          L.ambar[i * 2].material.color.setHex(c.ambar);
          L.ambar[i * 2 + 1].material.color.setHex(c.ambar);
        }
      } else if (fase === 'verde') {
        pinta(L.verde, c.verde);
        pinta(L.ambar, c.ambar);
      } else if (fase === 'vermelho') {
        pinta(L.vermelho, c.vermelho);
      }
    });
  }

  // ---------------------------------------------------------------- fumaca
  var idxFumaca = 0;
  function soltaFumaca(x, z, forca) {
    if (forca <= 0.02) return;
    var s = fumaca[idxFumaca = (idxFumaca + 1) % fumaca.length];
    s.position.set(x + (Math.random() - 0.5) * 0.6, 0.22 + Math.random() * 0.2, z + (Math.random() - 0.5) * 0.9);
    s.userData.vida = 1;
    s.userData.vel = 0.6 + Math.random() * 0.7;
    s.userData.giro = (Math.random() - 0.5) * 0.8;
  }

  function atualizaFumaca(dt) {
    // plateia: a animação é 100% no vertex shader — o CPU só empurra o TEMPO
    // (2 uniformes, 1 por bloco). Nada de animar pessoa no JS.
    relogio += dt;
    for (var ipl = 0; ipl < plateiaUniformes.length; ipl++) plateiaUniformes[ipl].uTempo.value = relogio;
    for (var i = 0; i < fumaca.length; i++) {
      var s = fumaca[i], u = s.userData;
      if (u.vida <= 0) { s.material.opacity = 0; continue; }
      u.vida -= dt * 0.9;
      s.material.opacity = Math.max(0, u.vida) * 0.42;
      s.position.y += dt * 0.35;
      s.position.x -= dt * (1.4 - u.vida) * 2.2;
      var esc = 1.6 + (1 - u.vida) * 5.5;
      s.scale.set(esc, esc, 1);
      s.material.rotation += dt * u.giro;
    }
  }

  // roda girando: aplica quaternion no eixo medido (nao em rotation.x)
  var qtmp = new T.Quaternion();
  function giraRodas(carro, dAngulo) {
    if (!carro || !carro.rodas) return;
    for (var i = 0; i < carro.rodas.length; i++) {
      var r = carro.rodas[i];
      r.giro += dAngulo;
      qtmp.setFromAxisAngle(r.eixo, r.giro);
      r.no.quaternion.copy(qtmp);
    }
  }

  // ---------------------------------------------------------------- prova das camadas
  // Conta o que existe em cada faixa de Z. Serve para medir "tem profundidade?"
  // em numero, em vez de confiar no olho.
  function medeCamadas() {
    if (!grp) return null;
    var bandas = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0 };
    var material = { opacos: 0, emissivos: 0, instanciados: 0 };
    var caixaMundo = new T.Box3(), v = new T.Vector3();
    grp.traverse(function (o) {
      if (!o.isMesh && !o.isSprite) return;
      caixaMundo.setFromObject(o);
      if (!isFinite(caixaMundo.min.z)) return;
      var zc = (caixaMundo.min.z + caixaMundo.max.z) / 2;
      var b = zc > -1 ? 'C1' : zc > -13 ? 'C2' : zc > -26 ? 'C3' : zc > -45 ? 'C4' : 'C5';
      bandas[b] = (bandas[b] || 0) + 1;
      if (o.isInstancedMesh) material.instanciados++;
      var mm = o.material;
      if (mm) {
        var mats = Array.isArray(mm) ? mm : [mm];
        mats.forEach(function (m1) {
          if (m1.emissive && (m1.emissiveIntensity || 0) > 0.05) material.emissivos++;
          else material.opacos++;
        });
      }
    });
    return {
      bandas: bandas,
      camadasComConteudo: Object.keys(bandas).filter(function (k) { return bandas[k] > 0; }).length,
      material: material,
      yMax: (function () { caixaMundo.setFromObject(grp); return +caixaMundo.max.y.toFixed(2); })(),
      zMin: (function () { caixaMundo.setFromObject(grp); return +caixaMundo.min.z.toFixed(2); })()
    };
  }

  // (o corpo em código NÃO é pré-carregado: está congelado e o jogo não o usa)

  return {
    P: P, monta: monta, montaCarro: montaCarro, sombra: sombra,
    arvoreEstado: arvoreEstado, soltaFumaca: soltaFumaca, atualizaFumaca: atualizaFumaca,
    giraRodas: giraRodas, medeCamadas: medeCamadas,
    get grupo() { return grp; },
    get arvore() { return arvore; },
    get arte() { return arteInfo; },        // prova da proporção das artes do fundo
    get asfalto() { return tecidoAsfalto; }, // prova do tecido do asfalto (px/m)
    get plateia() { return plateiaInfo; },   // prova: pessoas, blocos, triângulos
    get plateiaBlocos() { return plateiaBlocos; },
    // POSTES DE LUZ (21/11): o grupo inteiro precisa sair em modo livre. MEDIDO no print
    // da Rota 66: o mastro fica em z = ZMURO-1 (= -16,6) e era escondido pela régua da
    // arquibancada, mas a LUMINÁRIA avança até z = -11 e sobrava flutuando no céu a 14 m
    // (barras escuras no alto do quadro). Esconder o grupo resolve mastro+braço+luminária.
    get torres() { return torres; }
  };
})();
