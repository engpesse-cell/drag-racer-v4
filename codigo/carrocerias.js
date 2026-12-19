// ============================================================================
// carrocerias.js — ARRANCADA · as CARROCERIAS, modeladas À MÃO em código.
//
// Autor: Diretor de Arte.  Ninguém mais escreve neste arquivo.
// Regra do dono: a malha é construída à mão, número por número. Foto/IA não gera
// malha; foto serve só de régua de proporção. É por isso que cada carro começa
// pela tabela de MEDIDAS REAIS (comprimento, largura, altura, entre-eixos) e as
// estações do loft são escritas uma a uma.
//
// COMO A MALHA É FEITA
//   · O corpo é um "loft" de ESTAÇÕES ao longo de X (o carro aponta para +X).
//     Cada estação é um perfil fechado no plano (Z,Y): piso -> costado -> ombro
//     -> topo. Ligando estação com estação nasce a superfície; a tampa de cada
//     ponta fecha o volume.
//   · A cabine (para-brisa/teto/vidro traseiro) é um segundo loft, mais estreito,
//     com o caimento certo. O teto é uma pele separada pintada na cor do carro.
//   · O ARCO DA RODA não é enfeite colado: a borda inferior do costado sobe
//     seguindo o círculo do arco (função arcoDaRoda). O pneu entra no vão, e o
//     poço escuro fecha o fundo. É o que separa "carro" de "caixa com rodinha".
//   · Rodas, para-choques, faróis, lanternas, grade, retrovisores, saia, scoop
//     do capô e aerofólio (quando o carro tem) entram como peças próprias, com
//     nome. O jogo pinta o que se chama /body|spoiler/ e deixa roda/vidro/farol
//     intactos — por isso o nome de cada malha é contrato, não decoração.
//
// CONTRATO COM O RESTO DO JOGO (não mude sem falar com o Eng. de Física)
//   Carrocerias.tem(url, comprimento)  -> id do carro ou null
//   Carrocerias.monta(scene, url, o)   -> info { grupo, pronto, rodas[], caixa, comp }
//   info.rodas[i] = { no, eixo: Vector3(0,0,1), raio, giro }   (Pista.giraRodas)
//   malhas de chapa chamam-se 'body*' / 'spoiler*'              (pintaCarro)
// ============================================================================

window.Carrocerias = (function () {
  var T = THREE;

  // ---------------------------------------------------------------- materiais
  // Paleta do set: tinta e off-white, luz de sódio. Sem roxo, sem glow.
  var M = {
    chapa:    new T.MeshStandardMaterial({ color: 0x24414b, metalness: 0.12, roughness: 0.62, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    vidro:    new T.MeshStandardMaterial({ color: 0x1a242b, metalness: 0.35, roughness: 0.16, emissive: 0x070a0d, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    borracha: new T.MeshStandardMaterial({ color: 0x101214, metalness: 0.00, roughness: 0.96, flatShading: true }),
    aro:      new T.MeshStandardMaterial({ color: 0xdfe4e8, metalness: 0.55, roughness: 0.42, flatShading: true }),
    escuro:   new T.MeshStandardMaterial({ color: 0x14171b, metalness: 0.20, roughness: 0.82, flatShading: true }),
    // MEDIDO (16/11): o aro lia como DISCO porque lip, raios e fundo eram todos
    // claros e coplanares. Estes dois são o vão e o disco de freio que dão o
    // degrau de profundidade; o ombro do pneu separa borracha de aro.
    pneuOmbro: new T.MeshStandardMaterial({ color: 0x1b1f23, metalness: 0.00, roughness: 0.90, flatShading: true }),
    disco:     new T.MeshStandardMaterial({ color: 0x2e3438, metalness: 0.62, roughness: 0.46, flatShading: true }),
    farol:    new T.MeshStandardMaterial({ color: 0xa9b4bc, metalness: 0.70, roughness: 0.22, emissive: 0x0a0c0f, flatShading: true }),
    lanterna: new T.MeshStandardMaterial({ color: 0x8e1a14, metalness: 0.35, roughness: 0.28, emissive: 0x2b0705, emissiveIntensity: 0.7, flatShading: true }),
    cromo:    new T.MeshStandardMaterial({ color: 0x9aa2a9, metalness: 0.92, roughness: 0.24, flatShading: true })
  };

  // ---------------------------------------------------------------- utilidades
  // Volume assinado: se der negativo, a malha está virada para dentro — e um
  // carro com normal invertida fica preto, sem relevo. Corrige na marra.
  function garanteFora(geo) {
    var p = geo.attributes.position.array, ix = geo.index.array, v = 0, i;
    for (i = 0; i < ix.length; i += 3) {
      var a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
      v += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1])
         - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c])
         + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
    }
    if (v < 0) for (i = 0; i < ix.length; i += 3) { var t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
  }

  function malha(geo, mat, nome) {
    var m = new T.Mesh(geo, mat);
    m.name = nome || 'body';
    m.castShadow = true; m.receiveShadow = false;
    return m;
  }

  // TUBO FECHADO: secoes = [{x, pts:[[z,y], ...]}] (pts = loop fechado, mesma
  // contagem em todas as estações). Fecha as duas pontas em leque.
  // `creases` (opcional, boolean por ponto do perfil) DUPLICA o vértice naquela
  // aresta: as normais não se misturam e nasce um vinco duro de chapa — é o que
  // separa a cintura do carro de um sabão. Sem isso o carro fica sem vincos.
  function tunel(secoes, mat, nome, creases, arestas, comTampa) {
    var ns = secoes.length, np = secoes[0].pts.length, i, j;
    var pos = [], idx = [], cop0 = [], cop1 = [], giro;
    for (i = 0; i < ns; i++) {
      var s = secoes[i], a0 = [], a1 = [];
      for (j = 0; j < np; j++) {
        var base = pos.length / 3;
        pos.push(s.x, s.pts[j][1], s.pts[j][0]);
        if (creases && creases[j]) {
          pos.push(s.x, s.pts[j][1], s.pts[j][0]);   // segunda cópia: outra normal
          a0.push(base); a1.push(base + 1);
        } else { a0.push(base); a1.push(base); }
      }
      cop0.push(a0); cop1.push(a1);
    }
    // arestas: quais faixas do perfil entram nesta malha (permite teto pintado
    // e vidro na MESMA cabine, sem laje colada por cima)
    var faixas = arestas || [[0, np - 1]];
    for (var f = 0; f < faixas.length; f++) {
      var de = faixas[f][0], ate = faixas[f][1];
      if (ate < de) ate += np;
      for (i = 0; i < ns - 1; i++) for (j = de; j <= ate; j++) {
        var jj = j % np, jn = (jj + 1) % np;
        // A CÓPIA TEM DE SER A MESMA NAS DUAS ESTAÇÕES: a aresta jj usa sempre
        // cop1 (o lado "depois" do vinco) e a aresta jn sempre cop0 (o lado
        // "antes"). Antes estava em XADREZ (cop1 na estação i e cop0 na i+1):
        // cada vértice de vinco passava a tirar a normal de duas faces DIAGONAIS,
        // virava faceta de um segmento só, e o vinco deixava de ser linha para
        // virar faixa de reflexo. Medido na bancada (arte/lab/lisa.html):
        // 210 cópias presas em 1 quad -> 12 (as 12 são as pontas do loft, onde
        // não existe vizinho, e é o certo).
        var a = cop1[i][jj], b = cop0[i][jn], c = cop0[i + 1][jn], d = cop1[i + 1][jj];
        idx.push(a, b, c, a, c, d);
      }
    }
    for (giro = 0; comTampa !== false && giro < 2; giro++) {
      var si = giro ? ns - 1 : 0, ss = secoes[si], cy = 0, cz = 0;
      for (j = 0; j < np; j++) { cy += ss.pts[j][1]; cz += ss.pts[j][0]; }
      var ci = pos.length / 3;
      pos.push(ss.x, cy / np, cz / np);
      for (j = 0; j < np; j++) {
        idx.push(ci, cop0[si][j], cop0[si][(j + 1) % np]);
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    garanteFora(geo);
    geo.computeVertexNormals();
    return malha(geo, mat, nome);
  }

  // LÂMINA: superfície aberta (teto, scoop, saia). linhas = [[x,y,z], ...][]
  function lamina(linhas, mat, nome) {
    var nl = linhas.length, nc = linhas[0].length, i, j, pos = [], idx = [];
    for (i = 0; i < nl; i++) for (j = 0; j < nc; j++) {
      var q = linhas[i][j]; pos.push(q[0], q[1], q[2]);
    }
    for (i = 0; i < nl - 1; i++) for (j = 0; j < nc - 1; j++) {
      var a = i * nc + j, b = a + 1, c = a + nc + 1, d = a + nc;
      idx.push(a, b, c, a, c, d);
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    var m = malha(geo, mat, nome);
    return m;
  }

  // BARRA em 3D entre dois pontos (pilares, estai de aerofólio, haste de espelho)
  function barra(a, b, espY, espZ, mat, nome) {
    var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]);
    var dir = B.clone().sub(A), len = dir.length();
    if (len < 1e-5) return null;
    var geo = new T.BoxGeometry(len, espY, espZ);
    var m = malha(geo, mat, nome || 'body');
    m.position.copy(A).add(B).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), dir.normalize());
    return m;
  }

  function caixa(w, h, d, mat, x, y, z, nome) {
    var m = malha(new T.BoxGeometry(w, h, d), mat, nome || 'body');
    m.position.set(x, y, z);
    return m;
  }

  // Perfil do CORPO (fechado). hw = meia largura no ombro, wt = meia largura no
  // topo, yb = piso, yt = topo da chapa inferior (capô/tampa/cintura),
  // ybFora = borda inferior do COSTADO (sobe no arco da roda).
  function perfil(hw, wt, yb, yt, ybFora) {
    var ybo = (ybFora === undefined) ? yb : Math.max(yb, ybFora);
    var ym = ybo + (yt - ybo) * 0.58;               // linha de maior largura
    var R = [
      [0, yb],
      [hw * 0.50, yb],                              // assoalho
      [hw * 0.80, Math.max(yb, ybo - 0.02)],        // parede interna do poço
      [hw * 0.945, ybo + (ym - ybo) * 0.34],        // saia do para-lama
      [hw, ym],                                     // costado (mais largo)
      [hw * 0.962, ym + (yt - ym) * 0.52],          // ombro
      [wt, yt - (yt - ym) * 0.13],                  // base do topo
      [wt * 0.72, yt],
      [0, yt]
    ];
    var pts = R.slice(), i;
    for (i = R.length - 2; i >= 1; i--) pts.push([-R[i][0], R[i][1]]);
    return pts;
  }

  // Perfil da CABINE (fechado, ombro mais suave, teto estreito)
  function perfilCab(hwg, hwr, yb, yt) {
    var R = [
      [0, yb],
      [hwg * 0.88, yb],
      [hwg, yb + (yt - yb) * 0.11],
      [hwg * 0.972, yb + (yt - yb) * 0.56],
      [hwr, yt - 0.050],
      [hwr * 0.66, yt],
      [0, yt]
    ];
    var pts = R.slice(), i;
    for (i = R.length - 2; i >= 1; i--) pts.push([-R[i][0], R[i][1]]);
    return pts;
  }

  // Vincos do perfil do corpo (16 pontos). Crease = quina de chapa DE VERDADE,
  // onde a luz tem de quebrar. Superfície lisa (topo do capô, tampa, costado)
  // fica sem crease: a normal é interpolada e a superfície reflete contínua.
  function cresPerfil() {
    var c = [], i;
    for (i = 0; i < 16; i++) c.push(false);
    c[4] = true; c[12] = true;     // linha de cintura (ombro) — quina real, os dois lados
    c[6] = true; c[10] = true;     // aresta do capô / tampa — quina real, os dois lados
    // saia (2/14) e poço não levam crease: são parede interna do arco da roda,
    // não quina de chapa visível.
    return c;
  }

  // ---------------------------------------------------------------- roda
  // roda(lado, raio, largura, raioAro, matAro)
  // O grupo da roda é o nó que Pista.giraRodas gira: quaternion em torno de Z.
  function roda(lado, raio, largura, raioAro, matAro) {
    var w = new T.Group();
    // PNEU COMO TUBO (sem tampa): com tampa, o disco do pneu escondia o aro
    // recuado e a roda voltava a ler como placa. O tubo deixa o aro cavado de
    // verdade, com sombra própria (MEDIDO 16/11).
    var gp = new T.CylinderGeometry(raio, raio, largura, 28, 1, true);
    gp.rotateX(Math.PI / 2);
    var pneu = malha(gp, M.borracha, 'roda_pneu');
    pneu.material = M.borracha.clone();           // tubo aberto: some o fundo se não
    pneu.material.side = T.DoubleSide;
    w.add(pneu);

    // parede lateral do pneu, encostada na borda externa do tubo
    var parede = malha(new T.RingGeometry(raioAro * 0.98, raio, 28), M.pneuOmbro, 'roda_ombro');
    parede.position.z = lado * (largura * 0.5 - 0.002);
    if (lado < 0) parede.rotation.y = Math.PI;
    w.add(parede);

    var face = new T.Group();
    face.position.z = lado * (largura * 0.5 - 0.014);   // 14 mm para dentro: a cuba
    if (lado < 0) face.rotation.y = Math.PI;

    // fundo do vão: escuro, no fundo da cuba — é o contraste que faz ler aro
    var fundo = malha(new T.CircleGeometry(raioAro * 1.02, 28), M.escuro, 'roda_fundo');
    fundo.position.z = -0.010;
    face.add(fundo);

    // lip do aro: fino e claro na BORDA (brilho tem de ser linha, não disco)
    var aroAnel = malha(new T.RingGeometry(raioAro * 0.90, raioAro, 28), matAro || M.aro, 'roda_aro');
    face.add(aroAnel);

    var n = 5, i;
    for (i = 0; i < n; i++) {
      var ang = (i / n) * Math.PI * 2 + 0.31;
      // raio AFINADO: largo no cubo, estreito no aro. Largura constante lê
      // como rodela; o afinamento é o que dá cara de roda.
      var gb = new T.BoxGeometry(raioAro * 0.80, raioAro * 0.20, 0.022);
      var pv = gb.attributes.position;
      for (var v = 0; v < pv.count; v++) {
        if (pv.getX(v) > 0) pv.setY(v, pv.getY(v) * 0.55);
      }
      pv.needsUpdate = true;
      gb.computeVertexNormals();
      var braco = malha(gb, matAro || M.aro, 'roda_raio');
      braco.position.set(Math.cos(ang) * raioAro * 0.50, Math.sin(ang) * raioAro * 0.50, -0.006);
      braco.rotation.z = ang;
      face.add(braco);
    }
    // cubo: no plano do lip, mais escuro que o aro
    var cubo = malha(new T.CylinderGeometry(raioAro * 0.28, raioAro * 0.28, 0.024, 16), M.cromo, 'roda_cubo');
    cubo.geometry.rotateX(Math.PI / 2);
    cubo.position.z = -0.002;
    face.add(cubo);

    w.add(face);
    w.userData.roda = { no: w, eixo: new T.Vector3(0, 0, 1), raio: raio, giro: 0 };
    return w;
  }

  // ==========================================================================
  //  SUBARU IMPREZA EJ25 (GC8 · 2.5 RS sedã)
  //  Medidas de fábrica: 4,375 m x 1,690 m x 1,395 m · entre-eixos 2,520 m
  //  Pneu 205/55 R16 -> raio 0,316 m · bitola 1,490 m (ficha do EJ25 2.5 RS)
  //  Silhueta que tem de aparecer: SEDÃ de três volumes — capô baixo e comprido,
  //  para-brisa inclinado, teto curto, coluna C inclinada, TAMPA DE PORTA-MALAS
  //  separada do vidro traseiro. É isso que impede confundir com o hatch.
  // ==========================================================================
  function impreza(grupo) {
    var L = 4.375, WB = 2.520, HW = 0.845, H = 1.395;
    var XD = 1.260, XT = -1.260;                 // eixos dianteiro / traseiro
    var RAIO = 0.316, PNEU = 0.205, BITOLA = 1.490;
    var ZB = BITOLA / 2;                          // 0,745
    var R_ARCO = 0.372, Y_ARCO = 0.305;

    // Cintura mais alta na faixa da cabine: baixa o VIDRO sem mexer nos 1,395 m
    // de ficha (a altura total é medida real, o vidro era o que lia alto).
    // MEDIDO (16/11): faixa de vidro 0,44 -> 0,40 m, teto intacto em 1,395.
    function sobeCintura(x) {
      var a = 1.00, b = -1.55;
      if (x > a || x < b) return 0;
      var d1 = Math.min(1, (a - x) / 0.18), d2 = Math.min(1, (x - b) / 0.18);
      var f = Math.min(d1, d2);
      f = f * f * (3 - 2 * f);                    // suave nas duas pontas
      return 0.040 * f;
    }

    // borda inferior do costado: sobe no arco da roda
    function arcoDaRoda(x) {
      var y = 0, eixos = [XD, XT], i;
      for (i = 0; i < 2; i++) {
        var dx = Math.abs(x - eixos[i]);
        if (dx < R_ARCO) y = Math.max(y, Y_ARCO + Math.sqrt(R_ARCO * R_ARCO - dx * dx));
      }
      return y;
    }

    // ---- ESTAÇÕES DO CORPO  [x, meiaLargura, meiaLarguraTopo, piso, topoChapa]
    // Nariz chato do GC8, capô baixo, cintura subindo para a traseira, rabeta
    // cortada. Cada linha foi escrita para bater com a silhueta do carro real.
    var CORPO = [
      [ 2.188, 0.680, 0.470, 0.345, 0.788],
      [ 2.120, 0.775, 0.560, 0.300, 0.818],
      [ 2.020, 0.798, 0.600, 0.245, 0.850],
      [ 1.880, 0.826, 0.655, 0.215, 0.862],
      [ 1.700, 0.840, 0.700, 0.200, 0.872],
      [ 1.655, 0.842, 0.708, 0.198, 0.874],
      [ 1.590, 0.843, 0.714, 0.196, 0.876],
      [ 1.500, 0.844, 0.718, 0.195, 0.878],
      [ 1.380, 0.845, 0.724, 0.194, 0.881],
      [ 1.260, 0.845, 0.728, 0.196, 0.884],
      [ 1.140, 0.845, 0.730, 0.192, 0.887],
      [ 1.020, 0.844, 0.734, 0.190, 0.892],
      [ 0.930, 0.843, 0.737, 0.190, 0.898],
      [ 0.865, 0.842, 0.740, 0.190, 0.904],
      [ 0.820, 0.841, 0.742, 0.190, 0.908],
      [ 0.600, 0.838, 0.748, 0.190, 0.930],
      [ 0.300, 0.836, 0.750, 0.190, 0.945],
      [ 0.000, 0.835, 0.750, 0.190, 0.950],
      [-0.300, 0.835, 0.750, 0.190, 0.952],
      [-0.600, 0.835, 0.750, 0.190, 0.955],
      [-0.820, 0.834, 0.749, 0.190, 0.960],
      [-0.865, 0.834, 0.748, 0.192, 0.961],
      [-0.930, 0.833, 0.747, 0.196, 0.963],
      [-1.020, 0.832, 0.745, 0.202, 0.965],
      [-1.140, 0.831, 0.742, 0.206, 0.967],
      [-1.260, 0.829, 0.738, 0.210, 0.970],
      [-1.380, 0.826, 0.734, 0.214, 0.971],
      [-1.500, 0.820, 0.726, 0.218, 0.969],
      [-1.590, 0.815, 0.718, 0.222, 0.966],
      [-1.655, 0.810, 0.712, 0.226, 0.963],
      [-1.700, 0.806, 0.706, 0.228, 0.961],
      [-1.780, 0.797, 0.690, 0.232, 0.956],
      [-1.980, 0.772, 0.640, 0.258, 0.941],
      [-2.120, 0.744, 0.590, 0.310, 0.914],
      [-2.188, 0.664, 0.470, 0.360, 0.868]
    ];
    var sec = [], i;
    for (i = 0; i < CORPO.length; i++) {
      var c = CORPO[i];
      sec.push({ x: c[0], pts: perfil(c[1], c[2], c[3], c[4] + sobeCintura(c[0]), arcoDaRoda(c[0])) });
    }
    grupo.add(tunel(sec, M.chapa, 'body', cresPerfil()));

    // ---- cabins: para-brisa, teto, vidro traseiro  [x, largBase, largTeto, base, topo]
    var CAB = [
      [ 0.868, 0.736, 0.742, 0.902, 0.936],
      [ 0.740, 0.733, 0.700, 0.916, 1.048],
      [ 0.560, 0.727, 0.650, 0.929, 1.192],
      [ 0.380, 0.719, 0.617, 0.939, 1.312],
      [ 0.220, 0.713, 0.602, 0.945, 1.379],
      [ 0.000, 0.709, 0.598, 0.948, 1.395],
      [-0.300, 0.708, 0.600, 0.950, 1.393],
      [-0.620, 0.705, 0.602, 0.952, 1.382],
      [-0.820, 0.698, 0.593, 0.954, 1.300],
      [-1.020, 0.680, 0.573, 0.957, 1.152],
      [-1.220, 0.652, 0.545, 0.961, 1.022],
      [-1.330, 0.612, 0.505, 0.965, 0.978]
    ];
    var secC = [];
    for (i = 0; i < CAB.length; i++) {
      var q = CAB[i];
      secC.push({ x: q[0], pts: perfilCab(q[1], q[2], q[3] + sobeCintura(q[0]), q[4]) });
    }
    // UMA cabine, dois materiais: as arestas 4..7 são o TETO (chapa pintada),
    // o resto é VIDRO. Aresta 4-5 = trilho, 5-6-7 = abóbada. Sem laje colada.
    grupo.add(tunel(secC, M.vidro, 'vidro', null, [[8, 11], [0, 3]], true));
    grupo.add(tunel(secC, M.chapa, 'body_teto', null, [[4, 7]], false));

    // ---- coluna C: vela pintada sobre o vidro (o sedã tem a coluna larga;
    // é ela que fecha a silhueta de três volumes). Assenta na superfície da
    // cabine, 6 mm por fora, seguindo o caimento.
    [1, -1].forEach(function (l) {
      var cols = [
        [-0.830, 0.955, 0.696, 1.300, 0.594],
        [-1.020, 0.957, 0.680, 1.152, 0.574],
        [-1.220, 0.961, 0.652, 1.022, 0.546]
      ];
      var lin = [];
      for (var c3 = 0; c3 < cols.length; c3++) {
        var q3 = cols[c3], row = [];
        for (var m3 = 0; m3 < 3; m3++) {
          var f3 = m3 / 2, b3 = q3[1] + sobeCintura(q3[0]);
          row.push([q3[0], b3 + (q3[3] - q3[1]) * f3, l * (q3[2] + (q3[4] - q3[2]) * f3 + 0.007)]);
        }
        lin.push(row);
      }
      var vela = lamina(lin, M.chapa, 'body_coluna_c');
      vela.material.side = T.DoubleSide;
      grupo.add(vela);
    });

    // ---- PARA-CHOQUES (peça própria, 10 mm mais larga: é o vinco que se vê)
    var FB = [
      [ 2.205, 0.700, 0.510, 0.315, 0.638],
      [ 2.150, 0.792, 0.590, 0.300, 0.648],
      [ 2.060, 0.812, 0.620, 0.278, 0.660],
      [ 1.960, 0.830, 0.665, 0.268, 0.672]
    ];
    var secB = [];
    for (i = 0; i < FB.length; i++) secB.push({ x: FB[i][0], pts: perfil(FB[i][1], FB[i][2], FB[i][3], FB[i][4]) });
    grupo.add(tunel(secB, M.chapa, 'body_para_f'));

    var TB = [
      [-2.205, 0.684, 0.500, 0.322, 0.652],
      [-2.150, 0.776, 0.578, 0.308, 0.662],
      [-2.060, 0.796, 0.610, 0.290, 0.672],
      [-1.975, 0.818, 0.656, 0.282, 0.684]
    ];
    var secT = [];
    for (i = 0; i < TB.length; i++) secT.push({ x: TB[i][0], pts: perfil(TB[i][1], TB[i][2], TB[i][3], TB[i][4]) });
    grupo.add(tunel(secT, M.chapa, 'body_para_t'));

    // ---- friso do para-choque: é a linha que separa chapa de plástico.
    grupo.add(caixa(0.048, 0.026, 1.250, M.escuro, 2.196, 0.636, 0, 'escuro_friso_f'));
    grupo.add(caixa(0.048, 0.026, 1.220, M.escuro, -2.196, 0.650, 0, 'escuro_friso_t'));

    // ---- boca do para-choque dianteiro + faróis de neblina
    var boca = caixa(0.055, 0.145, 0.640, M.escuro, 2.212, 0.455, 0, 'escuro_boca');
    grupo.add(boca);
    [1, -1].forEach(function (l) {
      var neb = new T.Mesh(new T.CylinderGeometry(0.047, 0.047, 0.030, 14), M.farol);
      neb.geometry.rotateZ(Math.PI / 2);
      neb.position.set(2.196, 0.505, l * 0.545);
      neb.name = 'farol_neblina';
      grupo.add(neb);
    });

    // ---- FARÓIS e GRADE: vão NA FACE dianteira (x≈2,19), acima do para-choque.
    // Antes estavam em x=2,09 — dentro da chapa, invisíveis. A face do carro é
    // plana no GC8, então farol retangular encostado nela é o certo.
    [1, -1].forEach(function (l) {
      var borda = caixa(0.052, 0.150, 0.430, M.escuro, 2.178, 0.712, l * 0.398, 'escuro_farol');
      grupo.add(borda);
      var f = caixa(0.040, 0.118, 0.398, M.farol, 2.186, 0.712, l * 0.398, 'farol');
      grupo.add(f);
      // lâmina interna do farol: dá profundidade ao conjunto
      grupo.add(caixa(0.020, 0.030, 0.360, M.escuro, 2.196, 0.676, l * 0.398, 'escuro_lente'));
    });

    // ---- GRADE central (preta, com uma lâmina cromada)
    grupo.add(caixa(0.045, 0.106, 0.300, M.escuro, 2.180, 0.708, 0, 'escuro_grade'));
    grupo.add(caixa(0.050, 0.012, 0.264, M.cromo, 2.186, 0.716, 0, 'cromo_grade'));

    // ---- LANTERNAS traseiras
    [1, -1].forEach(function (l) {
      var lt = caixa(0.070, 0.130, 0.360, M.lanterna, -2.128, 0.862, l * 0.430, 'lanterna');
      lt.rotation.y = l * 0.12;
      grupo.add(lt);
      var moldura = caixa(0.050, 0.158, 0.392, M.escuro, -2.098, 0.862, l * 0.430, 'escuro_lanterna');
      moldura.rotation.y = l * 0.12;
      grupo.add(moldura);
    });
    grupo.add(caixa(0.055, 0.075, 0.300, M.escuro, -2.150, 0.700, 0, 'escuro_placa'));

    // ---- SCOOP do capô (o EJ25 tem): lombada + boca escura
    var SC = [[0.760, 0.918], [1.000, 0.906], [1.230, 0.892], [1.330, 0.886]];
    var lin = [];
    for (i = 0; i < SC.length; i++) {
      var s = SC[i], ln = [];
      for (k = 0; k <= 6; k++) {
        var zz = -0.205 + 0.410 * (k / 6), uu = zz / 0.205;
        ln.push([s[0], s[1] + 0.062 * (1 - uu * uu) - 0.004, zz]);
      }
      lin.push(ln);
    }
    var scoop = lamina(lin, M.chapa, 'body_scoop');
    scoop.material.side = T.DoubleSide;
    grupo.add(scoop);
    // boca do scoop: escura, TUCKADA sob a lombada. Antes era 0,052 de altura com
    // o topo em y=0,944 — exatamente sobre a superfície do scoop (0,944 no
    // centro): lia como uma tijola preta deitada no capô, e 330 mm de largura
    // fazia a ponta sair pela lateral da lombada. Agora topo em 0,9395 (4,5 mm
    // abaixo da lombada), 30 mm de espessura e 280 mm de largura.
    grupo.add(caixa(0.030, 0.075, 0.280, M.escuro, 1.325, 0.902, 0, 'escuro_scoop'));

    // ---- aerofólio discreto de tampa (o sedã 2.5RS usa lip, não asa alta)
    var LIP = [[-1.905, 0.960], [-2.010, 0.952], [-2.090, 0.930]];
    var linL = [];
    for (i = 0; i < LIP.length; i++) {
      var lp = LIP[i], ll = [];
      for (k = 0; k <= 6; k++) {
        var z3 = -0.620 + 1.240 * (k / 6), u3 = z3 / 0.620;
        ll.push([lp[0], lp[1] + 0.030 * (1 - u3 * u3 * 0.55), z3]);
      }
      linL.push(ll);
    }
    var lip = lamina(linL, M.chapa, 'spoiler_lip');
    lip.material.side = T.DoubleSide;
    grupo.add(lip);

    // ---- saias laterais e retrovisores
    [1, -1].forEach(function (l) {
      // saia: encostada no costado. O costado nesta altura (y=0,222) fica em
      // z 0,693..0,700 ao longo do trecho; com centro em 0,822 a peça ficava
      // 98 mm PARA FORA, flutuando como barra solta no ar (visto na prova3).
      // centro 0,684 = 6 a 13 mm proud, sem vão em nenhuma ponta.
      grupo.add(caixa(1.560, 0.050, 0.045, M.escuro, 0.030, 0.222, l * 0.684, 'escuro_saia'));
      // retrovisor: a haste nasce NO OMBRO do carro (z 0,740 / y 0,868 é onde o
      // topo do capô encosta no costado neste x) e sobe para a caixa. Antes ela
      // começava em y=0,958 — 50 mm ACIMA da chapa, com o topo do carro em
      // y=0,909: espelho flutuando solto, com a haste sem encostar em nada.
      // z da caixa segue 0,902 (é ele que fecha a largura de 1,93 com espelhos).
      grupo.add(barra([0.800, 0.868, l * 0.740], [0.790, 0.932, l * 0.862], 0.030, 0.024, M.chapa, 'body_haste'));
      var esp = caixa(0.095, 0.068, 0.128, M.chapa, 0.784, 0.946, l * 0.902, 'body_espelho');
      esp.rotation.y = -l * 0.14;
      grupo.add(esp);
      // maçanetas
      grupo.add(caixa(0.130, 0.028, 0.030, M.escuro, 0.130, 0.928, l * 0.842, 'escuro_macaneta'));
      grupo.add(caixa(0.130, 0.028, 0.030, M.escuro, -0.560, 0.938, l * 0.840, 'escuro_macaneta2'));
    });

    // ---- poço da roda (fecha o vão do arco: sem ele o carro parece flutuando)
    [XD, XT].forEach(function (xe) {
      [1, -1].forEach(function (l) {
        var lin2 = [], z0 = l * 0.840, z1 = l * 0.470, n = 14;
        for (var m2 = 0; m2 < 2; m2++) {
          var zz2 = m2 ? z1 : z0, row = [];
          for (var a2 = 0; a2 <= n; a2++) {
            var ang = Math.PI * (a2 / n);
            row.push([xe + Math.cos(ang) * R_ARCO, Y_ARCO + Math.sin(ang) * R_ARCO, zz2]);
          }
          lin2.push(row);
        }
        var poco = lamina(lin2, M.escuro, 'escuro_poco');
        poco.material.side = T.DoubleSide;
        grupo.add(poco);
      });
    });

    // ---- escapamento
    var esc = new T.Mesh(new T.CylinderGeometry(0.040, 0.040, 0.170, 12), M.cromo);
    esc.geometry.rotateZ(Math.PI / 2);
    esc.position.set(-2.180, 0.330, -0.520);
    esc.name = 'cromo_escape';
    grupo.add(esc);

    // ---- RODAS
    [[XD, 1], [XD, -1], [XT, 1], [XT, -1]].forEach(function (r) {
      var w = roda(r[1], RAIO, PNEU, 0.203, M.aro);
      w.position.set(r[0], RAIO, r[1] * ZB);
      grupo.add(w);
    });

    return { L: L, H: H, W: HW * 2 };
  }

  // ==========================================================================
  //  REGISTRO
  // ==========================================================================
  var CARROS = {
    ej25: {
      nome: 'Subaru Impreza EJ25',
      L: 4.375, W: 1.690, H: 1.395, WB: 2.520,
      constroi: impreza,
      arq: /sedan-sports/i, comp: 4.45
    }
  };

  // chave do carro a partir do arquivo que o jogo pede + comprimento.
  // Aceita também o próprio id ('ej25'), que é como o laboratório pede.
  function chave(url, comprimento) {
    var u = String(url || ''), id;
    if (CARROS[u]) return u;
    for (id in CARROS) {
      if (!CARROS.hasOwnProperty(id)) continue;
      var d = CARROS[id];
      if (!d.arq.test(u)) continue;
      if (comprimento && d.comp && Math.abs(comprimento - d.comp) > 0.06) continue;
      return id;
    }
    return null;
  }

  function tem(url, comprimento) { return chave(url, comprimento) !== null; }

  function monta(scene, url, opcoes) {
    var o = opcoes || {};
    var id = chave(url, o.comprimento);
    if (!id) return null;
    var def = CARROS[id];
    var g = new T.Group();
    g.name = 'carro_' + id;
    def.constroi(g);

    var s = o.comprimento ? (o.comprimento / def.L) : 1;
    g.scale.setScalar(s);
    scene.add(g);

    var info = { grupo: g, pronto: true, rodas: [], caixa: null, comp: def.L * s, carroceria: id };
    g.traverse(function (n) {
      // a roda é um Group, não uma Mesh: o registro tem de olhar qualquer nó
      if (n.userData && n.userData.roda) info.rodas.push(n.userData.roda);
      if (n.isMesh) { n.castShadow = true; n.receiveShadow = false; }
    });
    info.caixa = new T.Box3().setFromObject(g);
    if (o.ao) o.ao(info);
    return info;
  }

  // medição: serve ao laboratório e à revisão do dono
  function mede(id) {
    id = id || 'ej25';
    if (!CARROS[id]) return null;
    var g = new T.Group();
    CARROS[id].constroi(g);
    var b = new T.Box3().setFromObject(g), tris = 0, malhas = 0;
    g.traverse(function (n) {
      if (!n.isMesh) return;
      malhas++;
      var ix = n.geometry.index;
      tris += ix ? ix.count / 3 : n.geometry.attributes.position.count / 3;
    });
    var sz = b.getSize(new T.Vector3());
    return {
      id: id, nome: CARROS[id].nome, malhas: malhas, tris: tris,
      comprimento: +sz.x.toFixed(3), largura: +sz.z.toFixed(3), altura: +sz.y.toFixed(3),
      vaoMin: +b.min.y.toFixed(3), vaoMax: +b.max.y.toFixed(3)
    };
  }

  return {
    versao: '1.0',
    ids: function () { return Object.keys(CARROS); },
    tem: tem,
    monta: monta,
    mede: mede,
    chave: chave
  };
})();
