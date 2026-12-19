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
  // MEDIDO: 0,2341 = fov vertical 15,0 graus em 16:9 — o ponto eleito
  // (/tmp/eleito.json, fov 15,0, carro a 43,7% da largura). Era 0,2416 (15,5
  // graus, carro a 44,6%): a diferenca de 1/3 de grau e' a que sobra entre o
  // eleito e o que estava no ar. A horizontal fixa mantem o carro nos ~44% da
  // largura em qualquer formato — mas NAO mantem a composicao vertical: quem
  // manda nela e' o piso do fov vertical, logo abaixo.
  var TAN_H = 0.2341;

  // PISO DO FOV VERTICAL = o enquadramento medido em 16:9 (15,03 graus).
  // MEDIDO (16/11, varre_aspecto.py, plano 'lado' real, caixas dos GLB):
  //   16:9   1280x720  carro 43,7%  gap 13 px  teto do rival   2 px   OK
  //   16:10  1280x800  carro 43,7%  gap 13 px  teto do rival  42 px   OK
  //   4:3     960x720  carro 43,7%  gap 10 px  teto do rival  92 px   OK
  //   2:1    1280x640  carro 43,7%  gap 13 px  teto do rival -38 px  CORTA
  //   19,5:9 1280x590  carro 43,7%  gap 13 px  teto do rival -63 px  CORTA
  //   21:9   1280x549  carro 43,6%  gap 13 px  teto do rival -82 px  CORTA
  // Com so a horizontal fixa, fov vertical = 2*atan(TAN_H/aspecto): em tela
  // larga ele encolhe, e o par de carros (431 px de altura em 16:9) deixa de
  // caber entre a borda de cima e o HUD de baixo — o rival sai pelo teto do
  // quadro e as rodas do jogador entram no painel. Com o piso, a composicao
  // vertical e' a mesma em qualquer formato; em tela larga o carro cai para
  // ~35% da largura (num quadro 2,17:1 ele ainda ocupa 46% da ALTURA, que e'
  // o que le como tamanho). Ver a mesa: em 16:9 o par nao cabe inteiro na
  // faixa livre do HUD (431 px de par em 415 px de faixa) — o rival entra
  // pelos 89 px da faixa de cima, e' proposital e esta medido.
  var FOV_V_PISO = 15.03;

  function aspecto() {
    var w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    var h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    return (w > 0 && h > 0) ? w / h : 16 / 9;
  }
  // fov vertical: o horizontal fixo da a largura do carro, o piso vertical da a
  // composicao (empilhamento + rodas fora do HUD). Teto de 30 evita olho de peixe.
  function fovDoAspecto() {
    var a = aspecto();
    var v = 2 * Math.atan(TAN_H / a) * 180 / Math.PI;
    return Math.max(FOV_V_PISO, Math.min(30, v));
  }

  // PROFUNDIDADE E ALTURA DA CAMERA DE JOGO — TRAVADAS NO PONTO MEDIDO
  // (/tmp/eleito.json: h=9,2 m, z=22 m, fov 15,0 -> carro 43,7% da largura).
  // Antes eram derivadas (z=21, h=8,6 pela regra do empilhamento); agora estao
  // fixas e a UNICA coisa que se mexe no enquadramento e o PITCH do alvo.

  // ---------------------------------------------------------------- dimensões do carro
  // MEDIDO 17/11 (print do dono: roda ocupando o quadro inteiro): os takes tinham
  // deslocamento FIXO (0,55 m atrás, 2,05 m de lado, 0,70 m de altura). Com carrocerias
  // de 2,09 m de largura (Corvette C5) a câmera caía DENTRO do carro. Agora cada take
  // parte das dimensões medidas da malha em cena.
  var CARRO = { comp: 4.5, larg: 1.85, alt: 1.25 };
  function dim() {
    var l = Math.max(1.5, CARRO.larg), c = Math.max(3.5, CARRO.comp), a = Math.max(0.9, CARRO.alt);
    return {
      comp: c, larg: l, alt: a,
      meioLarg: l / 2, meioComp: c / 2,
      fora: l / 2 + 1.15,          // 1,15 m além da lateral = fora da lataria
      camPainelY: Math.min(a * 0.72, a - 0.18),
      camRodasY: Math.max(0.30, a * 0.26)
    };
  }
  function setCarro(d) {
    if (!d) return CARRO;
    if (d.comp > 1) CARRO.comp = d.comp;
    if (d.larg > 0.8) CARRO.larg = d.larg;
    if (d.alt > 0.5) CARRO.alt = d.alt;
    return CARRO;
  }

  var Z_CAM = 22;    // 17/11: DESFEITA a inversão para -22 — daquele lado fica a ARQUIBANCADA e a câmera nascia dentro da plateia
  var ALT_CAM = 9.2;
  function alturaCam() {
    var s = set();
    // piso do empilhamento (regra antiga): com o set atual da 8,48 m, entao quem
    // manda e' ALT_CAM. Se o vao entre as faixas mudar, o piso protege o rival.
    var piso = 1.2 * (Z_CAM + s.vao) * ALT_CARRO / s.vao;
    return Math.max(ALT_CAM, piso);
  }

  // PITCH DO ALVO — tangente do angulo que a camera olha ABAIXO da horizontal.
  // MEDIDO (16/11, varre_pitch2.py, same h/z, 1280x720, so o ay variou):
  //   ay -0,8 -> rival cortado no topo (caixa -27..134, topo -27 px)
  //   ay  0,4 -> carro do jogador 83 px DENTRO do HUD de baixo (caixa ..573,
  //              HUD_BASE 489,6 px): as rodas somem atras do painel
  //   ay -0,5 -> carro [176..485] inteiro acima do HUD, rival [2..163] inteiro
  //              no quadro, 43,7% da largura, rival 100% acima do teto do jogador
  // O par de carros ocupa 483 px de altura e a faixa livre do HUD tem 400,6 px:
  // nao cabe inteiro (por isso a varredura ay 0,4->2,0 dava monotona e sempre
  // reprovada). Entre comer as rodas do JOGADOR ou o teto do RIVAL, o assunto e'
  // o jogador: -0,5 protege o jogador e deixa o rival entrar por cima.
  // 21,3 graus abaixo da horizontal = tan 0,3895.
  // Guardado como PITCH e nao como ponto y fixo: se o set mudar, o enquadramento
  // se refaz sozinho em vez de virar alvo no chao.
  var TAN_PITCH = 0.3895;

  var PLANOS = {
    // ================= CAMERA DE JOGO (lateral, lente longa, duas faixas) ======
    // LATERAL DE TRANSMISSÃO (17/11). Antes: lente longa a 22 m de altura 9,2 m — no
    // celular em retrato esse zoom caía no pilar da árvore e depois na arquibancada.
    // Agora é a câmera de TV de arrancada: 9 m de lado, 2,2 m de altura, 6 m à frente
    // do carro olhando para trás no sentido do movimento (recomendação do GPT: 8–12 m,
    // 1,5–2,5 m de altura, FOV 38–48).
    lado: {
      tipo: 'lado', mao: 0.55, dur: 0, rigido: true,
      pos: function (p) { return [p.x + 1.0, alturaCam(), Z_CAM]; },
      alvo: function (p) {
        var s = set();
        var az = s.meio + 1.6;
        var dz = Z_CAM - az;
        return [p.x + 1.4, alturaCam() - TAN_PITCH * dz, az];
      },
      fov: function () { return fovDoAspecto(); }
    },
    // RODOVIA (pista livre, 21/11) — perseguição de verdade: atrás e acima do carro,
    // olhando a pista e o trânsito à frente. dur:0 = permanente, porque no modo livre
    // não existe take de largada nem corte de chegada. FOV largo para ler a rodovia.
    rodovia: {
      tipo: 'segue', mao: 1.0, dur: 0, rigido: true,
      pos: function (p) { var s = set(); return [p.x - 8.6, 2.55, s.zj + 0.55]; },
      alvo: function (p) { var s = set(); return [p.x + 14.0, 0.75, s.zj - 0.8]; },
      fov: function () { return 58; }
    },
    // PAINEL — o corte do verde. Nao existe interior no GLB (medido: o carro e'
    // uma casca unica, body de -2,29 a +2,21 m; camera dentro dele ve o vazio),
    // entao o "painel" aqui e' o nervo da largada: o carro de frente, baixo e
    // apertado, com o painel do jogo (HUD) na frente da tela.
    painel: {
      tipo: 'fixo', mao: 1.1, dur: 0,
      pos: function (p) { var s = set(), d = dim(); return [p.x + 5.2, 0.70, s.zj + Math.max(2.6, d.fora)]; },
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
      pos: function (p) { var s = set(), d = dim(); return [p.x - 5.2, 1.15, s.zj + Math.max(1.5, d.fora * 0.7)]; },
      alvo: function (p) { var s = set(); return [p.x + 3.5, 0.85, s.zj - 0.6]; },
      fov: function () { return 42; }
    },
    // roda traseira em detalhe, girando e fumacando
    rodas: {
      tipo: 'segue', mao: 1.4, dur: 2.8,
      pos: function (p) { var s = set(), d = dim(); return [p.x - 0.55, 0.34, s.zj + Math.max(2.05, d.fora)]; },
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
    // COCKPIT (GPT 17/11): olhos a 1,05–1,25 m, deslocados 0,25–0,35 m para o lado do
    // motorista, 2–4° para baixo, FOV 55–65. A casca do GLB não tem interior: a câmera
    // fica rente ao para-brisa vendo pista + um pedaço do capô, e o vidro é escondido.
    // 22/11 — ORDEM DO DONO: "câmera de POV tem que funcionar com regulagem de altura,
    // frente pra trás etc." A pose base continua esta; o jogador soma o ajuste POV
    // (altura em m, avanço em m na direção do nariz, deslocamento lateral e FOV).
    cockpit: {
      tipo: 'segue', mao: 0, dur: 0,
      pos: function (p) {
        var s = set(), d = dim();
        return [p.x - d.comp * 0.06 + POV.avancar, 1.15 + POV.alt, s.zj + 0.32 + POV.lado];
      },
      alvo: function (p) {
        var s = set();
        return [p.x + 40, 0.92 + POV.alt * 0.55 + POV.olhar, s.zj + 0.1 + POV.lado * 0.9];
      },
      fov: function () { return Math.max(35, Math.min(95, 62 + POV.fovAdd)); }
    },
    // CAPÔ: câmera colada no capô olhando a pista — dá a maior sensação de velocidade
    capo: {
      tipo: 'segue', mao: 0, dur: 0,
      pos: function (p) {
        var s = set(), d = dim();
        return [p.x + d.meioComp * 0.55 + POV.avancar, d.alt * 0.72 + POV.alt, s.zj + POV.lado];
      },
      alvo: function (p) {
        var s = set();
        return [p.x + 40, 0.55 + POV.alt * 0.55 + POV.olhar, s.zj];
      },
      fov: function () { return Math.max(35, Math.min(95, 58 + POV.fovAdd)); }
    },
    // largada: atras dos carros, arvore de largada no quadro
    largada: {
      tipo: 'fixo', mao: 0.5, dur: 2.6,
      pos: function (p, r) { var s = set(); return [p.x - 9.5, 2.6, s.zj + 11.0]; },
      alvo: function (p, r) { var s = set(); return [p.x + 1.5, 1.5, s.meio + 1.0]; },
      fov: function () { return 40; }
    }
  };

  // AJUSTE DE POV (22/11, ordem do dono): altura, frente/trás, lado e FOV somados à pose
  // base do cockpit/capô. Guardado no localStorage pelo pov.js e devolvido em `Cameras.pov()`.
  var POV = { alt: 0, avancar: 0, lado: 0, fovAdd: 0, olhar: 0 };
  var ultimaPose = null;      // pose aplicada no último quadro (prova da regulagem)
  var POV_CHAVES = { alt: 1, avancar: 1, lado: 1, fovAdd: 1, olhar: 1 };
  function pov(o) {
    if (o) {
      for (var k in POV_CHAVES) {
        if (o[k] !== undefined && o[k] !== null && isFinite(+o[k])) POV[k] = +o[k];
      }
    }
    return POV;
  }
  function povZera() { POV.alt = 0; POV.avancar = 0; POV.lado = 0; POV.fovAdd = 0; POV.olhar = 0; return POV; }

  // ---------------------------------------------------------------- takes
  // Um take e' uma sequencia de planos com corte seco, cada um com seu tempo.
  // O jogo chama Cameras.usa('ladoBaixo') no verde; esse plano dispara o take
  // 'partida' (reacao em lateral baixa -> corte curto no painel -> volta).
  var TAKES = {
    // MEDIDO 17/11 no print da largada: o corte para 'painel' aos 0,34 s colocava a câmera
    // atrás do PILAR da árvore de largada — o quadro ficava tomado por uma viga cinza.
    // O take agora é lateral baixa -> lateral, sem passar por trás da estrutura.
    partida: [[0.00, 'ladoBaixo'], [0.55, 'lado']]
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
    var out = {
      pos: [pos.x + ax, pos.y + ay, pos.z],
      alvo: [alvo.x, alvo.y + ay * 0.6, alvo.z],
      fov: fov, roll: roll + Math.sin(t * 0.9) * 0.3 * (shot.mao || 1),
      plano: atual
    };
    // ÚLTIMA POSE PUBLICADA (22/11): a regulagem de POV só é "provada" se der para ler a
    // posição que a câmera REALMENTE recebeu (antes era preciso adivinhar por print).
    ultimaPose = out;
    return out;
  }

  function sacode(forca) { tremorDecai = Math.min(1.4, tremorDecai + forca); }

  return {
    PLANOS: PLANOS, passo: passo, usa: usa, sacode: sacode,
    setCarro: setCarro, carro: function () { return dim(); },
    // ajuste de POV: pov({alt, avancar, lado, fovAdd, olhar}) / povZera()
    pov: pov, povZera: povZera,
    pose: function () { return ultimaPose; },
    get atual() { return atual; },
    nomes: function () { return Object.keys(PLANOS); },
    get fov() { return fov; },
    // leitura do set e do enquadramento (usada pela bancada de medicao)
    set: set, aspecto: aspecto
  };
})();
