/* =====================================================================================
   MOTOR AUDI 2.2 20V TURBO (5 CILINDROS) — geometria construída em código.
   Referência medida: fotos de topo do cofre do Audi RS2 (acervo livre) + ficha do motor.
   Dimensões reais usadas (mm): furo 81.0 | curso 86.4 | passo entre cilindros 91
                                 deck (eixo do virabrequim ao plano do bloco) 236
                                 altura do cabeçote 92 | tampa de válvulas 58
                                 comprimento total com capa frontal e volante 660
   Convenção: X = comprimento (frente em -X), Y = cima, Z = largura (admissão -Z, escape +Z).
   ===================================================================================== */
(function () {
  'use strict';
  var T = window.THREE;
  var MM = 0.001;

  // ---------------------------------------------------------------- tabela de medidas (mm → m)
  var D = {
    passo: 91 * MM,          // entre cilindros
    furo: 81 * MM,
    curso: 86.4 * MM,
    deck: 236 * MM,          // eixo do virabrequim → face do bloco
    altCabecote: 92 * MM,
    altTampa: 58 * MM,
    largBloco: 262 * MM,
    compBloco: 0.560,        // 5 cilindros + paredes
    altCarter: 118 * MM,
    largCabecote: 248 * MM
  };
  D.meiaComp = D.compBloco / 2;
  D.yCabecote = D.deck;
  D.yTopoCab = D.deck + D.altCabecote;
  D.yTopoTampa = D.yTopoCab + D.altTampa;

  var M = {};
  function texRuido(tam, forca, rep) {
    var c = document.createElement('canvas'); c.width = c.height = tam;
    var g = c.getContext('2d'), img = g.createImageData(tam, tam);
    for (var i = 0; i < tam * tam; i++) {
      var v = 128 + (Math.random() - 0.5) * 255 * forca;
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rep || 3, rep || 3);
    return t;
  }
  function textoCover() {   // "PORSCHE" gravado na tampa, como na foto
    var c = document.createElement('canvas'); c.width = 512; c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = '#b9bcc0'; g.fillRect(0, 0, 512, 128);
    g.font = 'bold 76px "DejaVu Sans", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#8d1f16'; g.fillText('PORSCHE', 256, 66);
    var t = new T.CanvasTexture(c);
    return t;
  }
  function initMateriais() {
    var ruido = texRuido(128, 0.20, 4);
    var ruidoFino = texRuido(64, 0.30, 8);
    M.alu      = new T.MeshStandardMaterial({ color: 0xb4b8bd, metalness: 0.88, roughness: 0.44, bumpMap: ruido, bumpScale: 0.0012, envMapIntensity: 1.0 });
    M.aluEsc   = new T.MeshStandardMaterial({ color: 0x878d94, metalness: 0.85, roughness: 0.56, bumpMap: ruido, bumpScale: 0.0014, envMapIntensity: 1.0 });
    M.aluPol   = new T.MeshStandardMaterial({ color: 0xd2d6da, metalness: 0.96, roughness: 0.19, envMapIntensity: 1.15 });
    M.ferro    = new T.MeshStandardMaterial({ color: 0x35383b, metalness: 0.7, roughness: 0.76, bumpMap: ruidoFino, bumpScale: 0.0018 });
    M.ferroEsc = new T.MeshStandardMaterial({ color: 0x4a4e52, metalness: 0.68, roughness: 0.72, bumpMap: ruidoFino, bumpScale: 0.0018 });
    M.aco      = new T.MeshStandardMaterial({ color: 0x9ba1a7, metalness: 0.93, roughness: 0.32 });
    M.plastico = new T.MeshStandardMaterial({ color: 0x16191c, metalness: 0.08, roughness: 0.74 });
    M.borracha = new T.MeshStandardMaterial({ color: 0x0c0d0f, metalness: 0.0, roughness: 0.96 });
    M.latao    = new T.MeshStandardMaterial({ color: 0xa8811f, metalness: 0.9, roughness: 0.36 });
    M.cobre    = new T.MeshStandardMaterial({ color: 0x8a5a2b, metalness: 0.9, roughness: 0.42 });
    M.vermelho = new T.MeshStandardMaterial({ color: 0x9d2a1c, metalness: 0.25, roughness: 0.55 });
    M.tampaTex = new T.MeshStandardMaterial({ map: textoCover(), metalness: 0.85, roughness: 0.42 });
  }

  // ---------------------------------------------------------------- helpers
  function caixa(w, h, d, mat) { return new T.Mesh(new T.BoxGeometry(w, h, d), mat); }

  // Perfil extrudado ao longo de Z, centrado; 'bev' arredonda a aresta (fundição não tem quina viva)
  function perfil(pts, prof, mat, bev) {
    var s = new T.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    var g = new T.ExtrudeGeometry(s, { depth: prof, bevelEnabled: !!bev, bevelSize: bev || 0, bevelThickness: bev || 0, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, -prof / 2);
    return new T.Mesh(g, mat);
  }
  function cil(r1, r2, h, mat, seg) { return new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg || 20), mat); }
  function eixoX(m) { m.rotation.z = Math.PI / 2; return m; }
  function eixoZ(m) { m.rotation.x = Math.PI / 2; return m; }
  function tubo(pts, r, mat, seg) {
    var c = new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }));
    return new T.Mesh(new T.TubeGeometry(c, seg || 22, r, 10, false), mat);
  }
  function parafuso(mat, r, h, eixo) {
    var g = new T.Group();
    var cab = cil(r, r, h, mat || M.aco, 6); cab.position.y = h / 2;
    var arruela = cil(r * 1.35, r * 1.35, h * 0.28, mat || M.aco, 10); arruela.position.y = -h * 0.14;
    g.add(cab); g.add(arruela);
    if (eixo === 'z') g.rotation.x = -Math.PI / 2;
    if (eixo === 'x') g.rotation.z = -Math.PI / 2;
    return g;
  }
  function parafusos(grupo, lista, r, h, eixo) {
    lista.forEach(function (p) {
      var s = parafuso(M.aco, r || 0.006, h || 0.005, eixo);
      s.position.set(p[0], p[1], p[2]); grupo.add(s);
    });
  }
  function chapa(a, b, esp, larg, mat) {
    var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]);
    var dir = B.clone().sub(A), len = dir.length();
    var m = caixa(esp, len, larg, mat);
    m.position.copy(A.clone().add(B).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    return m;
  }

  // =====================================================================================
  function buildAudiI5() {
    initMateriais();
    var G = new T.Group(); G.name = 'audi_i5';
    var p = D.passo, L = D.meiaComp, W = D.largBloco;

    // ---------------- BLOCO
    var bloco = perfil([[-L, -0.062], [-L + 0.010, D.deck], [L - 0.010, D.deck], [L, -0.062]], W, M.ferro, 0.005);
    G.add(bloco);

    // nervuras laterais da camisa (5 colunas, uma por cilindro) + tampões de congelamento
    for (var i = 0; i < 5; i++) {
      var x = (-2 + i) * p;
      [1, -1].forEach(function (sz) {
        var tampao = cil(0.019, 0.019, 0.008, M.latao, 16);
        tampao.rotation.x = Math.PI / 2; tampao.position.set(x, 0.055, sz * (W / 2 + 0.002)); G.add(tampao);
        for (var k = -1; k <= 1; k += 2) {
          var nerv = caixa(0.014, 0.155, 0.012, M.ferroEsc);
          nerv.position.set(x + k * p * 0.34, 0.06, sz * (W / 2 + 0.004)); G.add(nerv);
        }
      });
    }
    // flange do cárter + parafusos
    var flange = caixa(2 * L - 0.012, 0.014, W + 0.014, M.ferroEsc);
    flange.position.y = -0.058; G.add(flange);
    var pf = [];
    for (var b = 0; b < 9; b++) { pf.push([-L + 0.03 + b * (2 * L - 0.06) / 8, -0.05, (W / 2) + 0.004]); pf.push([-L + 0.03 + b * (2 * L - 0.06) / 8, -0.05, -(W / 2) - 0.004]); }
    parafusos(G, pf, 0.0055, 0.006, 'y');

    // cárter fundido com quebra-ondas e bujão
    var carter = perfil([[-L + 0.03, -0.062], [-L + 0.005, -0.176], [L - 0.02, -0.176], [L - 0.045, -0.062]], W - 0.020, M.aluEsc, 0.004);
    G.add(carter);
    var bujao = cil(0.012, 0.012, 0.012, M.aco, 6); bujao.position.set(0.06, -0.180, 0.045); G.add(bujao);
    var filtro = cil(0.040, 0.040, 0.062, M.aluEsc, 20);
    filtro.rotation.z = Math.PI / 2; filtro.position.set(0.20, -0.10, -0.155); G.add(filtro);

    // ---------------- CABEÇOTE
    var cab = perfil([[-L + 0.008, D.deck], [-L + 0.020, D.yTopoCab], [L - 0.020, D.yTopoCab], [L - 0.008, D.deck]], D.largCabecote, M.alu, 0.005);
    G.add(cab);
    for (var c = 0; c < 5; c++) {
      var cx = (-2 + c) * p;
      // bocal de admissão (lado -Z)
      var bocal = cil(0.026, 0.028, 0.030, M.alu, 18);
      bocal.rotation.x = Math.PI / 2; bocal.position.set(cx, D.deck + 0.062, -(D.largCabecote / 2 + 0.012)); G.add(bocal);
      // flange de escape (lado +Z) com 2 furos
      var fl = caixa(0.070, 0.058, 0.016, M.ferroEsc);
      fl.position.set(cx, D.deck + 0.040, D.largCabecote / 2 + 0.008); G.add(fl);
      parafusos(G, [[cx - 0.024, D.deck + 0.040, D.largCabecote / 2 + 0.017], [cx + 0.024, D.deck + 0.040, D.largCabecote / 2 + 0.017]], 0.005, 0.012, 'z');
      // castelo de mola/vela no topo
      var vela = cil(0.011, 0.011, 0.030, M.aco, 12);
      vela.position.set(cx, D.yTopoCab + 0.008, 0); G.add(vela);
    }

    // ---------------- TAMPA DE VÁLVULAS (com nervuras e PORSCHE)
    var tampa = perfil([[-L + 0.018, D.yTopoCab], [-L + 0.034, D.yTopoTampa - 0.010],
                        [L - 0.034, D.yTopoTampa - 0.010], [L - 0.018, D.yTopoCab]], 0.196, M.alu, 0.006);
    G.add(tampa);
    // 5 faixas salientes (as nervuras que aparecem na foto)
    for (var t = 0; t < 5; t++) {
      var tx = (-2 + t) * p;
      var faixa = caixa(0.058, 0.010, 0.170, M.alu);
      faixa.position.set(tx, D.yTopoTampa - 0.008, 0); G.add(faixa);
    }
    // placa com PORSCHE gravado, no lado direito da tampa (como na foto)
    var placa = caixa(0.150, 0.006, 0.040, M.tampaTex);
    placa.position.set(0.030, D.yTopoTampa - 0.004, 0.062); placa.rotation.y = Math.PI / 2; G.add(placa);
    // tampa do óleo + bujão de respiro + parafusos da tampa
    var oleo = cil(0.028, 0.028, 0.016, M.plastico, 18);
    oleo.position.set(-L + 0.055, D.yTopoTampa - 0.004, 0); G.add(oleo);
    var pt = [];
    for (var q = 0; q < 6; q++) {
      var qx = -L + 0.045 + q * (2 * L - 0.09) / 5;
      pt.push([qx, D.yTopoTampa - 0.026, 0.088]); pt.push([qx, D.yTopoTampa - 0.026, -0.088]);
    }
    parafusos(G, pt, 0.0055, 0.007, 'y');

    // ---------------- COLETOR DE ADMISSÃO (log + 5 ramais) e flauta
    var logY = D.yTopoCab + 0.055, logZ = -(D.largCabecote / 2) - 0.085;
    var log = cil(0.036, 0.036, 5 * p + 0.075, M.aluEsc, 22);
    eixoX(log); log.position.set(0.01, logY, logZ); G.add(log);
    var tampãoLog = cil(0.037, 0.030, 0.016, M.aluEsc, 22);
    eixoX(tampãoLog); tampãoLog.position.set((5 * p + 0.075) / 2 + 0.018, logY, logZ); G.add(tampãoLog);
    for (var r = 0; r < 5; r++) {
      var rx = (-2 + r) * p;
      G.add(tubo([[rx, logY - 0.004, logZ + 0.01], [rx, logY - 0.040, logZ + 0.045],
                  [rx, D.deck + 0.075, -(D.largCabecote / 2) - 0.030]], 0.024, M.aluEsc, 16));
    }
    // corpo de borboleta na ponta dianteira do log
    var tb = cil(0.034, 0.034, 0.050, M.alu, 20);
    eixoX(tb); tb.position.set(-(5 * p + 0.075) / 2 - 0.028, logY, logZ); G.add(tb);
    var tps = caixa(0.030, 0.034, 0.024, M.plastico);
    tps.position.set(-(5 * p + 0.075) / 2 - 0.062, logY + 0.030, logZ); G.add(tps);
    // flauta de combustível + injetores
    var flauta = cil(0.013, 0.013, 5 * p + 0.050, M.aluPol, 14);
    eixoX(flauta); flauta.position.set(0, D.deck + 0.098, -(D.largCabecote / 2) - 0.048); G.add(flauta);
    for (var inj = 0; inj < 5; inj++) {
      var ix = (-2 + inj) * p;
      var bico = cil(0.007, 0.006, 0.048, M.plastico, 10);
      bico.rotation.x = 0.30; bico.position.set(ix, D.deck + 0.082, -(D.largCabecote / 2) - 0.038); G.add(bico);
      var conector = caixa(0.016, 0.014, 0.020, M.plastico);
      conector.position.set(ix, D.deck + 0.104, -(D.largCabecote / 2) - 0.052); G.add(conector);
    }

    // ---------------- ESCAPE 5x1 + TURBO (lado +Z, turbina à frente)
    var colX = -L + 0.075, colY = D.deck - 0.010, colZ = (D.largCabecote / 2) + 0.070;
    for (var e = 0; e < 5; e++) {
      var ex = (-2 + e) * p;
      G.add(tubo([[ex, D.deck + 0.040, (D.largCabecote / 2) + 0.020],
                  [ex, D.deck + 0.010, (D.largCabecote / 2) + 0.055],
                  [colX + 0.055 - e * 0.008, colY, colZ - 0.012]], 0.017, M.ferroEsc, 16));
    }
    var turbo = new T.Group();
    turbo.position.set(colX, colY - 0.012, colZ + 0.030);
    var caracolEsc = new T.Mesh(new T.TorusGeometry(0.048, 0.026, 10, 20, Math.PI * 1.7), M.ferroEsc);
    caracolEsc.rotation.y = Math.PI / 2; turbo.add(caracolEsc);
    var centroTurbo = cil(0.030, 0.030, 0.048, M.ferroEsc, 16); eixoX(centroTurbo); turbo.add(centroTurbo);
    var caracolAdm = new T.Mesh(new T.SphereGeometry(0.052, 18, 12), M.alu);
    caracolAdm.position.set(0.058, 0, 0); turbo.add(caracolAdm);
    var atuador = caixa(0.034, 0.026, 0.046, M.latao);
    atuador.position.set(0.005, 0.052, -0.018); turbo.add(atuador);
    turbo.add(tubo([[0.0, 0.040, 0.015], [0.03, 0.058, 0.002], [0.07, 0.045, 0.008]], 0.005, M.ferroEsc, 10));
    G.add(turbo);
    // downpipe e linha de óleo
    G.add(tubo([[colX + 0.01, colY - 0.055, colZ + 0.035], [colX + 0.005, colY - 0.140, colZ + 0.055],
                [colX + 0.02, colY - 0.200, colZ + 0.075]], 0.023, M.aco, 14));
    G.add(tubo([[colX + 0.02, colY + 0.030, colZ + 0.020], [colX + 0.06, colY + 0.060, colZ + 0.035]], 0.005, M.cobre, 10));

    // ---------------- FRENTE: capa, polias, correia, alternador
    var capa = perfil([[-L, -0.070], [-L, D.deck - 0.004], [-L + 0.048, D.deck + 0.020], [-L + 0.048, -0.070]], D.largBloco - 0.030, M.alu, 0.004);
    G.add(capa);
    var poliaCrank = cil(0.068, 0.068, 0.024, M.ferroEsc, 32);
    eixoX(poliaCrank); poliaCrank.position.set(-L + 0.004, -0.010, 0); G.add(poliaCrank);
    for (var rb = 0; rb < 6; rb++) {
      var canal = new T.Mesh(new T.TorusGeometry(0.070, 0.0035, 6, 32), M.ferroEsc);
      canal.rotation.y = Math.PI / 2; canal.position.set(-L + 0.016 - rb * 0.004, -0.010, 0); G.add(canal);
    }
    var poliaWA = cil(0.046, 0.046, 0.022, M.ferroEsc, 24);
    eixoX(poliaWA); poliaWA.position.set(-L + 0.020, D.deck - 0.115, -0.050); G.add(poliaWA);
    var poliaAlt = cil(0.036, 0.036, 0.028, M.ferroEsc, 20);
    eixoX(poliaAlt); poliaAlt.position.set(-L + 0.024, D.deck - 0.095, 0.078); G.add(poliaAlt);
    G.add(tubo([[-L + 0.002, -0.078, 0.050], [-L + 0.012, -0.020, 0.082],
                [-L + 0.018, D.deck - 0.100, 0.060]], 0.007, M.borracha, 14));
    var alternador = cil(0.048, 0.048, 0.070, M.alu, 18);
    eixoZ(alternador); alternador.position.set(-L + 0.045, D.deck - 0.095, 0.125); G.add(alternador);
    // tampão da correia (cobertor) dianteiro
    var cobertor = caixa(0.010, 0.150, 0.150, M.plastico);
    cobertor.position.set(-L - 0.004, D.deck - 0.060, -0.010); G.add(cobertor);

    // ---------------- detalhes: suportes, vareta, volante, sensores
    G.add(chapa([-0.055, -0.030, -(W / 2) - 0.004], [-0.020, D.deck - 0.070, -(W / 2) - 0.075], 0.010, 0.045, M.ferroEsc));
    G.add(chapa([0.150, -0.030, (W / 2) + 0.004], [0.115, D.deck - 0.070, (W / 2) + 0.075], 0.010, 0.045, M.ferroEsc));
    G.add(tubo([[-0.045, -0.060, 0.145], [-0.055, D.deck + 0.010, 0.150]], 0.006, M.aco, 8));
    var volante = cil(0.145, 0.145, 0.026, M.ferroEsc, 32);
    eixoX(volante); volante.position.set(L + 0.022, 0, 0); G.add(volante);
    var cremalheira = new T.Mesh(new T.TorusGeometry(0.152, 0.008, 6, 44), M.ferroEsc);
    cremalheira.rotation.y = Math.PI / 2; cremalheira.position.set(L + 0.022, 0, 0); G.add(cremalheira);
    // sensor de temperatura e de detonação
    var st = cil(0.010, 0.010, 0.024, M.latao, 12);
    st.rotation.x = Math.PI / 2; st.position.set(-0.18, D.deck + 0.01, -(D.largCabecote / 2) - 0.008); G.add(st);

    G.userData = {
      nome: 'Audi 2.2 20V turbo', cilindros: 5, layout: 'I5 longitudinal',
      medidas: { passo: p, deck: D.deck, comprimento: 2 * L + 0.06, alturaTotal: D.yTopoTampa + 0.02 },
      pecas: ['bloco ferro', 'cabeçote alu', 'tampa c/ PORSCHE', 'admissão log+5 ramais', 'escape 5x1',
              'turbo', 'capa frontal', 'polias 6PK', 'alternador', 'volante', 'cárter']
    };
    return G;
  }

  window.MotorModelo = { buildAudiI5: buildAudiI5, mats: M, dims: D };
})();
