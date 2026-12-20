// cameras.js — as cameras do jogo.  (Diretor de Foto)
//
// EIXOS DO SET (ver pista.js): X corre a pista, Y sobe, Z separa as faixas.
// O jogador corre em z = ZJOG, o adversario em z = ZADV (mais longe), e a camera
// fica em z POSITIVO (lado do publico). Lente longa + camera alta = o adversario
// aparece ACIMA do jogador no quadro: e' o empilhamento do Drag Racer V3, em 3D.
//
// A CAMERA DE JOGO E' 'lado'. Tudo o mais e' take cinematografico, com corte seco
// nos momentos que importam. Nada de crossfade de posicao (le como slide).
//
// ------------------------------------------------------------------------------
// MEDIDO (16/11/26, bancada `_teste/lab-camera.html`, three real, caixas reais dos
// GLB projetadas pela matriz da camera do jogo, 1280x720):
//
//  ANTES  lado pos=[+4.6, 2.75, 19.5] alvo=[+4.2, 0.92, -2.2] fov 24
//         carro = 34,2% da largura | adversario 9,9% visivel (atras do carro)
//         empilhamento 0,9% da altura | 62,8% do quadro vazio a direita
//         -> reprovado no criterio do dono (40%) e o rival desaparecia.
//
//  DEPOIS lado (set de 9 m): carro 44,6% | adversario 100% visivel e 100% acima
//         do teto do jogador | duas faixas inteiras no quadro | vazio 39,7%.
//
//  A CONTA QUE NAO FECHA COM 4 m DE VAO (por isso o set mudou):
//  para o carro de tras aparecer acima do teto do da frente, camY > (cz+vao)*alt/vao.
//  Com vao 4 m e cz 19,5 m isso da camY > 11,4 m. Uma lateral de lente longa a
//  11 m de altura le como drone. Com vao 9 m, 8,6 m de altura ja empilha.
// ------------------------------------------------------------------------------

window.Cameras = (function () {
  var T = THREE;

  // ---------------------------------------------------------------- o set
  // O set e' do Diretor de Arte (pista.js). A camera LE o set em vez de decorar
  // coordenada: se ele mexer no vao entre faixas, o plano se refaz sozinho.
  var SET = null;
  function set() {
    if (SET) return SET;
    var P = (window.Pista && window.Pista.P) || {};
    var zj = (typeof P.ZJOG === 'number') ? P.ZJOG : 0;
    var za = (typeof P.ZADV === 'number') ? P.ZADV : -4;
    var larg = (typeof P.LARG === 'number') ? P.LARG : 3.7;
    var vao = Math.abs(zj - za) || 4;
    SET = {
      zj: zj, za: za, larg: larg, vao: vao, meio: (zj + za) / 2,
      zmax: Math.max(zj, za) + larg / 2, zmin: Math.min(zj, za) - larg / 2
    };
    return SET;
  }

  // altura do carro mais alto do catalogo (medido nos GLB: suv-luxury 2,05 m)
  var ALT_CARRO = 2.05;
  // tangente da metade do FOV HORIZONTAL da camera de jogo.
  // MEDIDO: 0,2416 (= fov vertical 15,5 graus em 16:9) da carro a 44,6% da largura.
  // Fixar a horizontal, e nao a vertical, e' o que mantem o carro nos 40% em
  // qualquer formato de tela — a regra do dono e' sobre a LARGURA do quadro.
  var TAN_H = 0.2416;

  function aspecto() {
    var w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    var h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    return (w > 0 && h > 0) ? w / h : 16 / 9;
  }
  // fov vertical a partir do horizontal fixo; teto e piso evitam olho de peixe e
  // quadro preto em tela muito estreita
  function fovDoAspecto() {
    var a = aspecto();
    var v = 2 * Math.atan(TAN_H / a) * 180 / Math.PI;
    return Math.max(11.5, Math.min(30, v));
  }

  // profundidade e altura da camera de jogo, derivadas do set
  var Z_CAM = 21;          // distancia da camera ao eixo da faixa do jogador
  function alturaCam() {
    var s = set();
    // regra do empilhamento com 20% de folga, com piso no valor medido
    var h = 1.2 * (Z_CAM + s.vao) * ALT_CARRO / s.vao;
    return Math.max(8.6, Math.min(10.5, h));
  }

  var PLANOS = {
    // ================= CAMERA DE JOGO (lateral, lente longa, duas faixas) ======
    lado: {
      tipo: 'lado', mao: 0.55, dur: 0, rigido: true,
      pos: function (p) { return [p.x + 1.0, alturaCam(), Z_CAM]; },
      alvo: function (p) { var s = set(); return [p.x + 1.4, 0.9, s.meio + 1.6]; },
      fov: function () { return fovDoAspecto(); }
    },
    // lateral baixa: detalhe de largada (transferencia de peso, fumaca, roda)
    ladoBaixo: {
      tipo: 'lado', mao: 0.8, dur: 0, take: 'partida',
      pos: function (p) { var s = set(); return [p.x - 1.2, 2.0, s.zj + 9.0]; },
      alvo: function (p) { var s = set(); return [p.x + 1.4, 0.85, s.meio + 1.2]; },
      fov: function () { return 30; }
    },
    // lateral de longe (mais uma opcao de leitura da pista inteira)
    ladoLonge: {
      tipo: 'lado', mao: 0.4, dur: 0, rigido: true,
      pos: function (p) { var s = set(); return [p.x + 2.0, 12.0, s.zj + 30]; },
      alvo: function (p) { var s = set(); return [p.x + 3.0, 0.9, s.meio + 1.5]; },
      fov: function () { return 20; }
    },

    // ================= TAKES CINEMATOGRAFICOS =================================
    // PAINEL — o corte do verde. Nao existe interior no GLB (medido: o carro e'
    // uma casca unica, body de -2,29 a +2,21 m; camera dentro dele ve o vazio),
    // entao o "painel" aqui e' o nervo da largada: o carro de frente, baixo e
    // apertado, com o painel do jogo (HUD) na frente da tela.
    painel: {
      tipo: 'fixo', mao: 1.1, dur: 0,
      pos: function (p) { var s = set(); return [p.x + 5.2, 0.70, s.zj + 2.6]; },
      alvo: function (p) { var s = set(); return [p.x + 0.4, 1.05, s.zj - 0.3]; },
      fov: function () { return 28; }
    },
    // rasante na beira da pista: o carro passa varrendo o quadro
    rasante: {
      tipo: 'fixo', mao: 1.2, dur: 3.2,
      pos: function (p) { var s = set(); return [p.x + 26, 0.45, s.zj + 5.0]; },
      alvo: function (p) { var s = set(); return [p.x + 1.2, 0.66, s.zj]; },
      fov: function () { return 41; }
    },
    // traseira baixa: a arrancada vista de tras, o carro empinando
    traseira: {
      tipo: 'segue', mao: 1.0, dur: 3.4,
      pos: function (p) { var s = set(); return [p.x - 5.2, 1.15, s.zj + 1.5]; },
      alvo: function (p) { var s = set(); return [p.x + 3.5, 0.85, s.zj - 0.6]; },
      fov: function () { return 42; }
    },
    // roda traseira em detalhe, girando e fumacando
    rodas: {
      tipo: 'segue', mao: 1.4, dur: 2.8,
      pos: function (p) { var s = set(); return [p.x - 0.55, 0.34, s.zj + 2.05]; },
      alvo: function (p) { var s = set(); return [p.x - 1.35, 0.33, s.zj]; },
      fov: function () { return 36; }
    },
    // paralela alta: mostra as duas faixas e a distancia entre os carros
    paralela: {
      tipo: 'dupla', mao: 0.6, dur: 3.6,
      pos: function (p, r) { var s = set(); return [Math.max(p.x, r.x) + 12, 9.0, s.zj + 16]; },
      alvo: function (p, r) { var s = set(); return [(p.x + r.x) / 2 + 4, 0.6, s.meio + 1.2]; },
      fov: function () { return 30; }
    },
    // CHEGADA — plano baixo e contra-luz, ancorado na linha de meta.
    // Contraluz: a luz direcional do jogo vem de -X; a camera fica a frente e olha
    // para tras, entao o carro entra em silhueta com rim light na traseira.
    // Ancorada: a pose e' congelada no instante do corte (senao vira dolly e a
    // velocidade relativa some). O corte do jogo cai a 55 m da linha -> ancora em
    // p.x + 55 = a linha de meta.
    chegada: {
      tipo: 'fixo', mao: 0.9, dur: 0, ancora: function (p) { return p.x + 55; },
      pos: function (p, r, k, anc) { var s = set(); return [anc + 6.5, 0.72, s.zj + 8.5]; },
      alvo: function (p, r, k, anc) { var s = set(); return [anc - 1.5, 1.0, s.zj - 3.0]; },
      fov: function () { return 21; }
    },
    // largada: atras dos carros, arvore de largada no quadro
    largada: {
      tipo: 'fixo', mao: 0.5, dur: 2.6,
      pos: function (p, r) { var s = set(); return [p.x - 9.5, 2.6, s.zj + 11.0]; },
      alvo: function (p, r) { var s = set(); return [p.x + 1.5, 1.5, s.meio + 1.0]; },
      fov: function () { return 40; }
    }
  };

  // ---------------------------------------------------------------- takes
  // Um take e' uma sequencia de planos com corte seco, cada um com seu tempo.
  // O jogo chama Cameras.usa('ladoBaixo') no verde; esse plano dispara o take
  // 'partida' (reacao em lateral baixa -> corte curto no painel -> volta).
  var TAKES = {
    partida: [[0.00, 'ladoBaixo'], [0.34, 'painel'], [0.92, 'lado']]
  };

  var atual = 'lado', pedido = 'lado', tPlano = 0, shot = null;
  var seq = null, seqT = 0, seqI = 0;
  var pos = new T.Vector3(), alvo = new T.Vector3(), fov = 24, roll = 0;
  var posAlvo = new T.Vector3(), alvoAlvo = new T.Vector3(), fovAlvo = 24, rollAlvo = 0;
  var tremor = 0, tremorDecai = 0, relogio = 0;
  var ancoraAtual = 0;

  function nome(n) { return PLANOS[n] ? n : 'lado'; }

  function carro() { return (typeof JOGO !== 'undefined' && JOGO && JOGO.carro) ? JOGO.carro : { x: 0 }; }
  function rival() { return (typeof JOGO !== 'undefined' && JOGO && JOGO.rival) ? JOGO.rival : { x: 0 }; }

  // troca de plano sem passar pela logica de take (uso interno)
  function aplica(n, instantaneo) {
    n = nome(n);
    atual = n; shot = PLANOS[n]; tPlano = 0;
    ancoraAtual = shot.ancora ? shot.ancora(carro(), rival()) : 0;
    if (instantaneo) {
      calcula(0);
      pos.copy(posAlvo); alvo.copy(alvoAlvo); fov = fovAlvo; roll = rollAlvo;
    }
  }

  // chamada do jogo: qualquer usa() externo cancela o take em curso
  function usa(n, instantaneo) {
    n = nome(n);
    seq = null;
    if (n === atual && !instantaneo) { shot = PLANOS[n]; return; }
    aplica(n, instantaneo);
    // plano de take dispara a sequencia (o primeiro passo e' ele mesmo)
    var t = PLANOS[n] && PLANOS[n].take;
    if (t && TAKES[t]) { seq = TAKES[t]; seqT = 0; seqI = 1; }
  }

  function calcula(dt) {
    if (!shot) shot = PLANOS[atual];
    var p = carro(), r = rival();
    var pp = shot.pos(p, r, dt, ancoraAtual), aa = shot.alvo(p, r, dt, ancoraAtual);
    posAlvo.set(pp[0], pp[1], pp[2]);
    alvoAlvo.set(aa[0], aa[1], aa[2]);
    fovAlvo = shot.fov(dt);
    // roll leve: e' o que tira a cara de "render parado"
    rollAlvo = Math.sin(relogio * 0.7) * 0.5;
  }

  function passo(dt, t) {
    relogio = t;
    tPlano += dt;

    // take: avanca os cortes por tempo (corte seco, sem transicao)
    if (seq) {
      seqT += dt;
      while (seqI < seq.length && seqT >= seq[seqI][0]) { aplica(seq[seqI][1], false); seqI++; }
      if (seqI >= seq.length) seq = null;
    }
    // plano de duracao: volta sozinho para a camera de jogo
    if (shot && shot.dur && tPlano > shot.dur) usa('lado');

    calcula(dt);

    // seguir: a camera acompanha o carro. A lateral e' RIGIDA em X: com FOV curto,
    // qualquer atraso no pan joga o carro fora do quadro (a 100 m/s, 1/9 s de
    // amortecimento = 11 m de atraso = mais de 25 graus de desvio).
    var k = shot && shot.rigido ? 1 : 1 - Math.exp(-dt * 6);
    pos.lerp(posAlvo, k); alvo.lerp(alvoAlvo, k);
    fov += (fovAlvo - fov) * (1 - Math.exp(-dt * 6));
    roll += (rollAlvo - roll) * (1 - Math.exp(-dt * 5));

    // mao livre: tres senos de frequencias primas (sem padrao perceptivel)
    var h = (shot.mao || 1) * 0.012;
    var mx = (Math.sin(t * 1.31) * 0.6 + Math.sin(t * 3.71) * 0.28 + Math.sin(t * 7.13) * 0.12) * h;
    var my = (Math.sin(t * 1.73) * 0.6 + Math.sin(t * 4.31) * 0.26 + Math.sin(t * 8.31) * 0.10) * h;
    // solavanco acumulado (largada, troca de marcha, nitro)
    tremorDecai *= Math.exp(-dt / 0.16);
    var ax = mx + (Math.random() - 0.5) * tremorDecai * 0.12;
    var ay = my + (Math.random() - 0.5) * tremorDecai * 0.09;
    return {
      pos: [pos.x + ax, pos.y + ay, pos.z],
      alvo: [alvo.x, alvo.y + ay * 0.6, alvo.z],
      fov: fov, roll: roll + Math.sin(t * 0.9) * 0.3 * (shot.mao || 1),
      plano: atual
    };
  }

  function sacode(forca) { tremorDecai = Math.min(1.4, tremorDecai + forca); }

  return {
    PLANOS: PLANOS, passo: passo, usa: usa, sacode: sacode,
    get atual() { return atual; },
    nomes: function () { return Object.keys(PLANOS); },
    get fov() { return fov; },
    // leitura do set e do enquadramento (usada pela bancada de medicao)
    set: set, aspecto: aspecto
  };
})();
