// ============================================================================
// piloto.js — O PILOTO (personagem do jogador), parametrico.
// Regra do dono (21/11): cada jogador cria o proprio piloto no primeiro acesso
// — nome, peso e altura — escolhe cor da roupa e masculino/feminino. O peso do
// piloto SOMA no peso do carro/moto e entra no calculo de centro de massa.
//
// POR QUE EM CODIGO E NAO EM MALHA GERADA (Tripo/TRELLIS):
// o piloto e 5 numeros (peso, altura, sexo, cor, nome). Malha gerada custa
// credito por peca e nao aceita parametro: 2 sexos x 6 cores x N alturas
// viraria N x 12 geracoes. Em codigo cada jogador sai da MESMA malha com os
// numeros dele, custo zero, e o corpo obedece a altura/peso de verdade
// (escala do esqueleto e bitola vem dos numeros digitados).
//
// Como o Stig: capacete fechado, viseira escura, sem rosto. Isso mata o
// problema de malha gerada (rosto/cara de IA) e deixa a identidade na cor.
//
// API:
//   PILOTO.criar({nome, sexo:'m'|'f', cor:'#RRGGBB', peso:kg, altura:m})
//     -> {grupo, dados, montarEmPe(), montarPilotando()}
//   PILOTO.fisica(carro, dados, classe)  // classe: 'carro' | 'moto'
//     -> {massa, dist_peso, h_cg, delta:{...}}
// ============================================================================
(function () {
  var ANTROP = {
    alturaRef: 1.75,
    pesoRef: 78,
    ombroM: 0.46, ombroF: 0.395,        // bitola de ombro em m (1,75 m)
    quadrilM: 0.36, quadrilF: 0.395,
    braco: 0.31, antebraco: 0.27,       // comprimentos em m (1,75 m)
    coxa: 0.245, canela: 0.245,
    capaceteR: 0.115,
    // altura do CG do piloto sentado, acima do ASSENTO (m, em 1,75 m):
    cgSentadoCarro: 0.26,
    cgSentadoMoto: 0.22,
    // altura do assento acima do chao, por classe (m):
    assentoCarro: 0.32,
    assentoMoto: 0.80,
    // posicao longitudinal do assento como fracao do entre-eixos contada do
    // eixo DIANTEIRO (= fracao de peso que cai no eixo traseiro/motriz)
    fracTrasCarro: 0.50,
    fracTrasMoto: 0.55
  };

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function num(v, d) { v = parseFloat(v); return isFinite(v) ? v : d; }

  // Normaliza o que o jogador digitou em dados antropometricos coerentes.
  function normaliza(o) {
    o = o || {};
    var altura = clamp(num(o.altura, ANTROP.alturaRef), 1.30, 2.15);
    var peso = clamp(num(o.peso, ANTROP.pesoRef), 38, 160);
    var sexo = (o.sexo === 'f' || o.sexo === 'F') ? 'f' : 'm';
    var cor = /^#?[0-9a-fA-F]{6}$/.test(o.cor || '') ? ('#' + (o.cor || '').replace('#', '')) : '#B22222';
    var escala = altura / ANTROP.alturaRef;
    // bitola cresce com a massa (mesma malha, corpo mais largo/estreito)
    var fPeso = clamp(Math.sqrt(peso / ANTROP.pesoRef), 0.78, 1.34);
    var ombro = (sexo === 'f' ? ANTROP.ombroF : ANTROP.ombroM) * escala * fPeso;
    var quadril = (sexo === 'f' ? ANTROP.quadrilF : ANTROP.quadrilM) * escala * fPeso;
    return {
      nome: (o.nome || 'Piloto').toString().slice(0, 18),
      sexo: sexo, cor: cor, altura: altura, peso: peso,
      escala: escala, fPeso: fPeso, ombro: ombro, quadril: quadril,
      // CG do piloto sentado acima do chao, por classe
      hcg: {
        carro: ANTROP.assentoCarro + ANTROP.cgSentadoCarro * escala,
        moto: ANTROP.assentoMoto + ANTROP.cgSentadoMoto * escala
      },
      fracTras: { carro: ANTROP.fracTrasCarro, moto: ANTROP.fracTrasMoto }
    };
  }

  // ---------------- FISICA: soma do piloto ao veiculo ----------------
  // Soma de ponto de massa: o piloto e uma massa concentrada no assento.
  //   massaTotal  = massaVeiculo + pesoPiloto
  //   dist_peso'  = (m*dist_peso + mp*fracTras) / massaTotal
  //   h_cg'       = (m*h_cg      + mp*hcgPiloto) / massaTotal
  // Nao e chute: e o mesmo calculo de CG que a fisica usa no resto do app
  // (fisica.js le cfg.massa, cfg.dist_peso, cfg.h_cg, cfg.entre_eixos).
  function fisica(carro, dados, classe) {
    classe = (classe === 'moto') ? 'moto' : 'carro';
    var m = num(carro.massa, 1200);
    var dp = num(carro.dist_peso, 0.52);
    var h = num(carro.h_cg, classe === 'moto' ? 0.55 : 0.45);
    var mp = num(dados.peso, ANTROP.pesoRef);
    var hc = num(dados.hcg && dados.hcg[classe], dados.hcg ? 0 : (classe === 'moto' ? 0.95 : 0.58));
    var fr = num(dados.fracTras && dados.fracTras[classe], classe === 'moto' ? 0.55 : 0.50);
    var mt = m + mp;
    var out = {
      massa: +mt.toFixed(2),
      dist_peso: +(((m * dp) + (mp * fr)) / mt).toFixed(4),
      h_cg: +(((m * h) + (mp * hc)) / mt).toFixed(4),
      delta: {
        massa: +mp.toFixed(2),
        massaPct: +((mp / m) * 100).toFixed(1),
        dist_peso: +((((m * dp) + (mp * fr)) / mt) - dp).toFixed(4),
        h_cg: +((((m * h) + (mp * hc)) / mt) - h).toFixed(4),
        hcgPiloto: +hc.toFixed(3),
        fracTras: fr
      }
    };
    return out;
  }

  // ---------------- VISUAL (three.js) ----------------
  var MAT = null;
  function materiais(d) {
    var escuro = new THREE.Color(d.cor).multiplyScalar(0.42);
    return {
      tecido: new THREE.MeshStandardMaterial({ color: new THREE.Color(d.cor), roughness: 0.62, metalness: 0.06 }),
      tecidoEsc: new THREE.MeshStandardMaterial({ color: escuro, roughness: 0.7, metalness: 0.05 }),
      fita: new THREE.MeshStandardMaterial({ color: 0xE8E4DA, roughness: 0.45, metalness: 0.12 }),
      luva: new THREE.MeshStandardMaterial({ color: 0x14171A, roughness: 0.5, metalness: 0.15 }),
      viseira: new THREE.MeshStandardMaterial({ color: 0x0A0C0F, roughness: 0.12, metalness: 0.9 }),
      couro: new THREE.MeshStandardMaterial({ color: 0x0F1214, roughness: 0.55, metalness: 0.2 }),
      pele: new THREE.MeshStandardMaterial({ color: 0x1A1D20, roughness: 0.9 })
    };
  }

  function cil(a, b, r1, r2, mat) {
    // cilindro entre dois pontos (usado para bracos e pernas)
    var dir = new THREE.Vector3().subVectors(b, a);
    var len = dir.length();
    var g = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 10, 1), mat);
    g.position.copy(a).addScaledVector(dir, 0.5);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return g;
  }
  function esfera(r, mat, seg) {
    return new THREE.Mesh(new THREE.SphereGeometry(r, seg || 14, seg ? seg - 2 : 12), mat);
  }
  function V(x, y, z) { return new THREE.Vector3(x, y, z); }

  // capacete: casca na cor do piloto, viseira escura (Stig), faixa central
  function capacete(d, M) {
    var G = new THREE.Group();
    var R = ANTROP.capaceteR * d.escala;
    var casca = esfera(R, M.tecido, 18);
    casca.scale.set(1.0, 1.06, 1.12);
    G.add(casca);
    // viseira: FAIXA escura na frente do capacete (frente = +Z na esfera do three.js,
    // que fica em phi = PI/2). Antes o arco estava centrado em phi = PI, ou seja, a viseira
    // saia nas COSTAS do capacete: de frente o piloto parecia sem viseira e de costas
    // aparecia um borrao escuro.
    var vis = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.008, 26, 14,
        Math.PI * 0.06, Math.PI * 0.88,   // phi: cobre a frente inteira
        Math.PI * 0.34, Math.PI * 0.24),  // theta: faixa na altura dos olhos
      M.viseira);
    vis.scale.set(1.0, 1.06, 1.12);
    G.add(vis);
    // queixeira (capacete fechado): anel escuro abaixo da viseira
    var queixo = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.72, R * 0.13, 8, 18, Math.PI * 1.05), M.tecidoEsc);
    queixo.rotation.x = Math.PI / 2;
    queixo.rotation.z = Math.PI * 1.02;
    queixo.position.set(0, -R * 0.42, R * 0.42);
    G.add(queixo);
    // faixa central da cor de fita (sobre o topo)
    var faixa = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.99, R * 0.075, 6, 22, Math.PI), M.fita);
    faixa.rotation.y = Math.PI / 2;
    faixa.scale.set(1.0, 1.06, 1.12);
    G.add(faixa);
    return G;
  }

  // Tronco: perfil de revolução (lathe) achatado no eixo Z — ombro largo, cintura fina,
  // quadril de novo largo. Cilindro puro lia como caixa de papelao: de frente vira um
  // retangulo com cantos redondos.
  function tronco(d, M) {
    var G = new THREE.Group();
    var e = d.escala;
    var k = (d.ombro * 0.5) / 0.205;         // meia-bitola de ombro / raio do perfil
    //          altura   raio
    var perfil = [[0.000, 0.168], [0.060, 0.160], [0.120, 0.158], [0.200, 0.174],
                  [0.300, 0.193], [0.380, 0.203], [0.440, 0.205], [0.475, 0.188],
                  [0.495, 0.142], [0.510, 0.112]];
    // 0,88: o tronco desenha o "miolo" do corpo; a LARGURA DE OMBRO vem das esferas de
    // ombro. Usando o raio cheio do ombro no perfil inteiro o boneco virava um barril.
    var pts = perfil.map(function (p) { return new THREE.Vector2(p[1] * e * k * 0.88, p[0] * e); });
    var t = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), M.tecido);
    t.scale.z = 0.66;                        // torso tem frente e costas, nao e' tubo
    t.castShadow = true;
    G.add(t);
    // cinto
    var cinto = new THREE.Mesh(new THREE.CylinderGeometry(0.150 * e * k, 0.150 * e * k, 0.05 * e, 20), M.couro);
    cinto.position.y = 0.055 * e; cinto.scale.z = 0.68;
    G.add(cinto);
    // gola
    var gola = new THREE.Mesh(new THREE.TorusGeometry(0.104 * e * k, 0.020 * e, 8, 18), M.tecidoEsc);
    gola.rotation.x = Math.PI / 2; gola.position.y = 0.505 * e; gola.scale.z = 0.8;
    G.add(gola);
    // duas faixas finas no peito = identidade (a cor e' o time do jogador)
    [-1, 1].forEach(function (s) {
      var f = new THREE.Mesh(new THREE.BoxGeometry(0.018 * e, 0.26 * e, 0.010 * e), M.fita);
      f.position.set(s * d.ombro * 0.15, 0.36 * e, 0.128 * e * k);
      G.add(f);
    });
    return G;
  }

  function braco(d, M, lado, ombroP, maoP, dobra) {
    // ombro -> cotovelo -> mao, com cotovelo dobrado conforme a pose
    var G = new THREE.Group();
    var ombro = ombroP;
    var mao = maoP;
    var meio = new THREE.Vector3().addVectors(ombro, mao).multiplyScalar(0.5);
    var cotovelo = meio.clone().add(V(lado * 0.05 * d.escala, -0.05 * d.escala, dobra));
    var e = d.escala;
    // sobrepoe os segmentos nos dois extremos: sem isso o cotovelo aparece como uma
    // emenda branca (era uma esfera de fita) e o braco lia desmontado.
    G.add(esfera(0.060 * e, M.tecido, 12).translateX(ombro.x).translateY(ombro.y).translateZ(ombro.z));
    G.add(cil(ombro, cotovelo, 0.055 * e, 0.047 * e, M.tecido));
    G.add(esfera(0.048 * e, M.tecido, 12).translateX(cotovelo.x).translateY(cotovelo.y).translateZ(cotovelo.z));
    G.add(cil(cotovelo, mao, 0.047 * e, 0.040 * e, M.tecido));
    // luva: punho fechado, escuro, no fim do antebraco
    var g = new THREE.Mesh(new THREE.SphereGeometry(0.050 * e, 12, 10), M.luva);
    g.scale.set(0.85, 1.18, 1.0);
    g.position.copy(mao);
    G.add(g);
    return G;
  }

  function perna(d, M, lado, quadrilP, peP) {
    var G = new THREE.Group();
    var e = d.escala;
    var joelho = new THREE.Vector3().addVectors(quadrilP, peP).multiplyScalar(0.5)
      .add(V(lado * 0.012 * e, 0.015 * e, 0.035 * e));
    // coxa: mais grossa no quadril, afina no joelho; canela afina no tornozelo
    G.add(cil(quadrilP, joelho, 0.088 * e, 0.062 * e, M.tecido));
    // joelho na MESMA cor do macacao (com joelheira escura na frente): esfera escura inteira
    // partia a perna em dois pedacos
    G.add(esfera(0.060 * e, M.tecido, 12).translateX(joelho.x).translateY(joelho.y).translateZ(joelho.z));
    var pad = new THREE.Mesh(new THREE.SphereGeometry(0.050 * e, 10, 8), M.tecidoEsc);
    pad.scale.set(1.0, 0.8, 0.55);
    pad.position.copy(joelho).add(V(0, 0, 0.045 * e));
    G.add(pad);
    G.add(cil(joelho, peP, 0.062 * e, 0.046 * e, M.tecido));
    // bota: torna-se mais larga no peito do pe', com biqueira arredondada
    var bota = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * e, 0.062 * e, 0.10 * e, 12), M.couro);
    bota.position.copy(peP).add(V(0, 0.05 * e, 0));
    G.add(bota);
    var pe = new THREE.Mesh(new THREE.SphereGeometry(0.062 * e, 12, 10), M.couro);
    pe.scale.set(1.0, 0.62, 1.75);
    pe.position.copy(peP).add(V(0, 0.012 * e, 0.055 * e));
    G.add(pe);
    return G;
  }

  // pose EM PE (tela de perfil / garagem)
  // Esqueleto de referencia (x escala): chao 0, tornozelo 0,09, joelho 0,50, quadril 0,93,
  // ombro 1,44, topo do capacete 1,75. Antes: perna de 0,49 m e capacete pequeno — o boneco
  // saia com cara de brinquedo e a cabeca fora de escala.
  function montarEmPe(d) {
    var M = materiais(d);
    var G = new THREE.Group();
    var e = d.escala;
    var quadrilY = 0.93 * e;
    var quadrilX = d.quadril * 0.255;
    G.add(tronco(d, M).translateY(quadrilY));
    // quadril: fecha o vao entre o cinto e as coxas (antes as pernas comecavam soltas,
    // com um buraco escuro embaixo do cinto)
    var pelve = new THREE.Mesh(new THREE.CylinderGeometry(0.152 * e, 0.128 * e, 0.13 * e, 18), M.tecido);
    pelve.position.set(0, quadrilY - 0.075 * e, 0);
    pelve.scale.z = 0.68;
    G.add(pelve);
    var cab = capacete(d, M);
    cab.position.set(0, quadrilY + 0.70 * e, 0.004);
    G.add(cab);
    var pesc = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * e, 0.050 * e, 0.11 * e, 12), M.couro);
    pesc.position.set(0, quadrilY + 0.56 * e, 0);
    G.add(pesc);
    [-1, 1].forEach(function (s) {
      var ombro = V(s * d.ombro * 0.365, quadrilY + 0.44 * e, 0.005);
      var mao = V(s * (d.ombro * 0.52), quadrilY - 0.04 * e, 0.055 * e);
      G.add(braco(d, M, s, ombro, mao, 0.05 * e));
      var quad = V(s * quadrilX, quadrilY - 0.08 * e, 0.0);
      var pe = V(s * quadrilX * 1.10, 0.09 * e, 0.02 * e);
      G.add(perna(d, M, s, quad, pe));
    });
    G.userData.dados = d;
    return G;
  }

  // pose PILOTANDO (cockpit): sentado, maos no volante/manete
  function montarPilotando(d, classe) {
    classe = (classe === 'moto') ? 'moto' : 'carro';
    var M = materiais(d);
    var G = new THREE.Group();
    var e = d.escala;
    var assento = (classe === 'moto' ? ANTROP.assentoMoto : ANTROP.assentoCarro);
    var quadrilY = assento + 0.02;
    G.add(tronco(d, M).translateY(quadrilY).rotateX(classe === 'moto' ? -0.30 : -0.10));
    var cab = capacete(d, M);
    cab.position.set(0, quadrilY + 0.64 * e, (classe === 'moto' ? 0.10 : 0.05) * e);
    G.add(cab);
    var pesc = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * e, 0.06 * e, 0.10 * e, 10), M.couro);
    pesc.position.set(0, quadrilY + 0.55 * e, (classe === 'moto' ? 0.06 : 0.02) * e);
    G.add(pesc);
    [-1, 1].forEach(function (s) {
      var ombro = V(s * d.ombro * 0.44, quadrilY + 0.48 * e, 0.02);
      // carro: 9h15 no aro; moto: manetes a frente
      var mao = (classe === 'moto')
        ? V(s * 0.33, quadrilY + 0.16 * e, 0.52 * e)
        : V(s * 0.155, quadrilY + 0.24 * e, 0.40 * e);
      G.add(braco(d, M, s, ombro, mao, (classe === 'moto' ? 0.10 : 0.16) * e));
      var quad = V(s * d.quadril * 0.26, quadrilY - 0.03 * e, 0.02 * e);
      var pe = (classe === 'moto')
        ? V(s * d.quadril * 0.34, quadrilY - 0.42 * e, 0.34 * e)   // pedaleiras
        : V(s * d.quadril * 0.30, 0.10, 0.46 * e);                // pedais
      G.add(perna(d, M, s, quad, pe));
    });
    G.userData.dados = d;
    G.userData.classe = classe;
    return G;
  }

  function criar(o) {
    var d = normaliza(o);
    var api = {
      dados: d,
      montarEmPe: function () { return montarEmPe(d); },
      montarPilotando: function (classe) { return montarPilotando(d, classe); },
      fisica: function (carro, classe) { return fisica(carro, d, classe); }
    };
    return api;
  }

  window.PILOTO = { criar: criar, fisica: fisica, normaliza: normaliza, ANTROP: ANTROP };
})();
