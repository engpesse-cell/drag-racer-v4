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

  var P = {
    LARG: 4.6,          // largura de cada faixa
    L0: -45,            // inicio do asfalto
    L1: 520,            // fim do asfalto
    ZJOG: 0,            // faixa do jogador
    ZADV: -9.0,         // faixa do adversario (9 m entre eixos: pista real)
    META: 402,          // 1/4 de milha em metros
    partida: 0          // x da linha de largada
  };
  P.ZMEIO = (P.ZJOG + P.ZADV) / 2;                 // -4,5: eixo das duas faixas
  P.ZMURO = P.ZADV - P.LARG / 2 - 1.1;             // -12,4: muro de fora
  P.ZRAIL = P.ZJOG + P.LARG / 2 + 1.1;             // +3,4: guard-rail do lado da camera

  var grp = null, arvore = null, arvoreLuzes = [];
  var torres = [], fumaca = [], marcas = [], camadas = {};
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
  function texAsfalto() {
    return canvasTex(512, 512, function (g, w, h) {
      g.fillStyle = '#15181c'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 26000; i++) {
        var v = 13 + Math.random() * 33;
        g.fillStyle = 'rgba(' + (v + 6) + ',' + (v + 7) + ',' + (v + 9) + ',' + (0.25 + Math.random() * 0.5) + ')';
        g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
      var gr = g.createLinearGradient(0, h * 0.55, 0, h);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.5)');
      g.fillStyle = gr; g.fillRect(0, h * 0.55, w, h * 0.45);
    }, 40, 3);
  }

  // divisor entre as duas faixas: asfalto gasto, remendo, borracha
  function texDivisor() {
    return canvasTex(256, 256, function (g, w, h) {
      g.fillStyle = '#1b1f23'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 5200; i++) {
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
      for (var i = 0; i < 5200; i++) {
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

    // ---- marcas de distancia + placas laterais
    var marcasDef = [[18.3, '60 ft'], [201, '201 m'], [P.META, '402 m'], [305, '305 m']];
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

    // chapas de patrocinador aparafusadas no rail (a cada 12 m, so' no trecho da largada)
    var chapas = [
      ['#101418', [{ txt: 'THE MASTER SHIFTER', cor: '#e8e4da', px: 60 }]],
      ['#8e2b20', [{ txt: 'ARRANCADA', cor: '#f4efe6', px: 66 }]],
      ['#101418', [{ txt: '1/4 MILE', cor: '#e9a63e', px: 62 }]],
      ['#12202a', [{ txt: 'ALTA DEFINICAO', cor: '#cdd8de', px: 50 }]],
      ['#101418', [{ txt: 'PIT LANE', cor: '#e8e4da', px: 58 }]]
    ];
    for (var i = 0; i < chapas.length; i++) {
      var cxp = -14 + i * 12.5;
      var chapa = new T.Mesh(new T.PlaneGeometry(6.0, 1.0),
        new T.MeshStandardMaterial({ map: texChapa(chapas[i][0], chapas[i][1]), roughness: 0.75 }));
      chapa.position.set(cxp, 0.62, P.ZRAIL - 0.09);
      // frente para +Z (lado da camera). Girar 180 aqui espelhava o texto: medido no lab.
      railG.add(chapa);
    }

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
    railG.add(instPneu);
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
    for (var d = 0; d < degraus; d++) {
      var py = 1.075 + d * degR, pz = zBase - d * degP;
      caixa(comp, degR, degP, matCon, meio, py - degR / 2, pz, arquib);
      // aresta do degrau clara: sem ela a arquibancada le como uma faixa preta so'
      caixa(comp, 0.06, 0.10, new T.MeshStandardMaterial({ color: 0x4a525a, roughness: 0.85 }),
        meio, py + 0.01, pz + degP / 2 - 0.04, arquib);
    }
    var altTopo = 1.075 + degraus * degR;
    var zFundo = zBase - (degraus - 1) * degP;

    // publico em SILHUETA: instanciado. Duas malhas (corpo + cabeca) para toda a plateia.
    // Cada fileira e' mais escura que a da frente: e' isso que faz ler como profundidade.
    var POP = [], coresPop = [];
    for (var r = 0; r < degraus; r++) {
      var yFileira = 1.075 + r * degR;
      var zFileira = zBase - r * degP + 0.35;
      var passo = r < 2 ? 0.50 : 0.58;
      for (var xg = P.L0 + 16; xg < 430; xg += passo) {
        if (Math.random() < 0.10) continue;                    // falha na fila: parece gente, nao textura
        var jx = xg + (Math.random() - 0.5) * 0.34;
        var jz = zFileira + (Math.random() - 0.5) * 0.52;
        // altura variando de crianca a adulto grande: e' isso que mata a cara de cerca
        POP.push([jx, yFileira, jz, 0.78 + Math.random() * 0.52, (Math.random() - 0.5) * 0.7]);
        // fileira de tras mais escura (perspectiva aerea)
        var tom = (0.78 - r * 0.10) * (0.72 + Math.random() * 0.28);
        coresPop.push(new T.Color(tom, tom * 1.02, tom * 1.08));
      }
    }
    var nPop = POP.length;
    var matCorpo = new T.MeshStandardMaterial({ color: 0x141a1f, roughness: 0.96, metalness: 0 });
    var matOmb = new T.MeshStandardMaterial({ color: 0x171d22, roughness: 0.96, metalness: 0 });
    var matCabeca = new T.MeshStandardMaterial({ color: 0x1b2128, roughness: 0.95, metalness: 0 });
    var corpo = new T.InstancedMesh(new T.CylinderGeometry(0.175, 0.235, 0.92, 5), matCorpo, nPop);
    var ombro = new T.InstancedMesh(new T.SphereGeometry(0.24, 6, 4), matOmb, nPop);
    var cabeca = new T.InstancedMesh(new T.SphereGeometry(0.145, 6, 5), matCabeca, nPop);
    var q = new T.Quaternion(), esc = new T.Vector3(), pos = new T.Vector3(), eixoY = new T.Vector3(0, 1, 0);
    for (var i = 0; i < nPop; i++) {
      var p = POP[i];
      esc.set(p[3], p[3], p[3]);
      q.setFromAxisAngle(eixoY, p[4]);
      pos.set(p[0], p[1] + 0.46 * p[3], p[2]);
      mtx.compose(pos, q, esc);
      corpo.setMatrixAt(i, mtx);
      corpo.setColorAt(i, coresPop[i]);
      // ombro achatado: e' o que faz ler como pessoa e nao como poste
      esc.set(p[3] * 1.15, p[3] * 0.55, p[3] * 0.85);
      pos.set(p[0], p[1] + 0.95 * p[3], p[2]);
      mtx.compose(pos, q, esc);
      ombro.setMatrixAt(i, mtx);
      ombro.setColorAt(i, coresPop[i]);
      esc.set(p[3], p[3], p[3]);
      pos.set(p[0], p[1] + 1.12 * p[3], p[2]);
      mtx.compose(pos, q, esc);
      cabeca.setMatrixAt(i, mtx);
      cabeca.setColorAt(i, coresPop[i]);
    }
    [corpo, ombro, cabeca].forEach(function (m) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.frustumCulled = false;
      arquib.add(m);
    });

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

    // ============================================================ C5 — horizonte
    var hor = new T.Group();
    var matArv = new T.MeshBasicMaterial({ map: texArvoredo(), transparent: true, depthWrite: false, fog: true });
    var arv1 = new T.Mesh(new T.PlaneGeometry(P.L1 - P.L0 + 400, 15), matArv);
    arv1.position.set(meio, 6.5, P.ZMURO - 34);
    hor.add(arv1);
    var arv2 = new T.Mesh(new T.PlaneGeometry(P.L1 - P.L0 + 500, 24), matArv.clone());
    arv2.material.opacity = 0.9;
    arv2.position.set(meio, 9.0, P.ZMURO - 58);
    hor.add(arv2);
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
  function montaCarro(scene, url, opcoes) {
    var o = opcoes || {};
    var holder = new T.Group();
    scene.add(holder);
    var info = { grupo: holder, pronto: false, rodas: [], caixa: null, comp: 4.4 };
    new T.GLTFLoader().load(url, function (gl) {
      var m = gl.scene;
      var bb = new T.Box3().setFromObject(m);
      var sz = bb.getSize(new T.Vector3());
      var escala = (o.comprimento || 4.4) / Math.max(sz.x, sz.z);
      m.scale.setScalar(escala);
      bb.setFromObject(m);
      var c = bb.getCenter(new T.Vector3());
      m.position.x -= c.x; m.position.z -= c.z; m.position.y -= bb.min.y;
      m.rotation.y = Math.PI / 2;                // comprimento Z -> X (frente para +X)

      m.traverse(function (n) {
        if (!n.isMesh) return;
        n.castShadow = true; n.receiveShadow = false;
        if (n.material) {
          var mats = Array.isArray(n.material) ? n.material : [n.material];
          mats.forEach(function (mm) {
            if (mm.map) mm.map.anisotropy = 4;
            mm.roughness = Math.min(0.85, (mm.roughness === undefined ? 0.7 : mm.roughness));
            if (mm.emissive) { mm.emissive.setHex(0x000000); }
          });
        }
        if (/wheel|roda|tire|pneu/i.test(n.name)) {
          var eixoMundo = new T.Vector3(0, 0, 1);
          var inv = new T.Matrix4().copy(n.matrixWorld).invert();
          var eixoLocal = eixoMundo.clone().transformDirection(inv).normalize();
          info.rodas.push({ no: n, eixo: eixoLocal, raio: 0.34, giro: 0 });
        }
      });
      info.caixa = new T.Box3().setFromObject(m);
      info.comp = Math.max(sz.x, sz.z) * escala;
      holder.add(m);
      info.pronto = true;
      if (o.ao) o.ao(info);
    }, undefined, function (e) { console.warn('carro falhou', url, e); });
    return info;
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

  return {
    P: P, monta: monta, montaCarro: montaCarro, sombra: sombra,
    arvoreEstado: arvoreEstado, soltaFumaca: soltaFumaca, atualizaFumaca: atualizaFumaca,
    giraRodas: giraRodas, medeCamadas: medeCamadas,
    get grupo() { return grp; },
    get arvore() { return arvore; }
  };
})();
