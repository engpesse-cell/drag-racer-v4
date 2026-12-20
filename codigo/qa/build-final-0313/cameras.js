// cameras.js — as cameras do jogo.
//
// A CAMERA DE JOGO (a que o dono pediu) e' 'lado': lateral, lente longa, carro no
// terco esquerdo, as duas faixas empilhadas na vertical — a composicao do Drag Racer
// V3, mas em 3D de verdade. Lente longa (FOV baixo) e' o que aplana a perspectiva e
// faz o adversario da faixa de fora aparecer "acima" em vez de longe.
//
// Os outros planos existem para os takes cinematograficos: corte seco entre eles nos
// momentos que importam (largada, troca de marcha, chegada). Nada de crossfade de
// posicao (le como slide de apresentacao, nao como cinema).

window.Cameras = (function () {
  var T = THREE;

  var PLANOS = {
    // ---------------- CAMERA DE JOGO (lateral, lente longa) ----------------
    lado: {
      tipo: 'lado', mao: 0.55, dur: 0,
      pos: function (p, r, k) { return [p.x + 4.6, 2.75, 19.5]; },
      alvo: function (p, r, k) { return [p.x + 4.2, 0.92, -2.2]; },
      fov: function (k) { return 24; }
    },
    ladoBaixo: {
      tipo: 'lado', mao: 0.8, dur: 0,
      pos: function (p, r) { return [p.x + 2.2, 0.62, 9.2]; },
      alvo: function (p, r) { return [p.x + 1.4, 0.72, -1.4]; },
      fov: function () { return 30; }
    },
    ladoLonge: {
      tipo: 'lado', mao: 0.4, dur: 0,
      pos: function (p, r) { return [p.x + 10, 4.2, 26]; },
      alvo: function (p, r) { return [p.x + 2, 0.8, -1.6]; },
      fov: function () { return 17; }
    },

    // ---------------- TAKES CINEMATOGRAFICOS ----------------
    // rasante na beira da pista: o carro passa varrendo o quadro
    rasante: {
      tipo: 'fixo', mao: 1.2, dur: 3.2,
      pos: function (p, r) { return [(p.x < 0 ? 0 : p.x) + 26, 0.45, 5.0]; },
      alvo: function (p) { return [p.x + 1.2, 0.66, 0]; },
      fov: function () { return 41; }
    },
    // traseira baixa: a arrancada vista de tras, o carro empinando
    traseira: {
      tipo: 'segue', mao: 1.0, dur: 3.4,
      pos: function (p) { return [p.x - 5.2, 1.15, 1.5]; },
      alvo: function (p) { return [p.x + 3.5, 0.85, -0.6]; },
      fov: function () { return 42; }
    },
    // roda traseira em detalhe, girando e fumacando
    rodas: {
      tipo: 'segue', mao: 1.4, dur: 2.8,
      pos: function (p) { return [p.x - 0.55, 0.34, 2.05]; },
      alvo: function (p) { return [p.x - 1.35, 0.33, 0]; },
      fov: function () { return 36; }
    },
    // paralela alta: mostra as duas faixas e a distancia entre os carros
    paralela: {
      tipo: 'dupla', mao: 0.6, dur: 3.6,
      pos: function (p, r) { return [Math.max(p.x, r.x) + 12, 7.5, 15]; },
      alvo: function (p, r) { return [(p.x + r.x) / 2 + 4, 0.6, -1.8]; },
      fov: function () { return 30; }
    },
    // chegada: camera parada no portico, o carro atravessa
    chegada: {
      tipo: 'fixo', mao: 0.9, dur: 3.0,
      pos: function (p, r, k) { return [(p.x + 12), 0.9, 7.4]; },
      alvo: function (p) { return [p.x + 1.0, 0.9, -1.6]; },
      fov: function () { return 34; }
    },
    // largada: atras dos carros, arvore de largada no quadro
    largada: {
      tipo: 'fixo', mao: 0.5, dur: 2.6,
      pos: function (p, r) { return [-9.5, 2.1, 8.0]; },
      alvo: function (p, r) { return [1.5, 1.5, -2.2]; },
      fov: function () { return 40; }
    }
  };

  var atual = 'lado', pedido = 'lado', tPlano = 0, shot = null;
  var pos = new T.Vector3(), alvo = new T.Vector3(), fov = 24, roll = 0;
  var posAlvo = new T.Vector3(), alvoAlvo = new T.Vector3(), fovAlvo = 24, rollAlvo = 0;
  var tremor = 0, tremorDecai = 0, relogio = 0;

  function nome(n) { return PLANOS[n] ? n : 'lado'; }

  function usa(n, instantaneo) {
    n = nome(n);
    if (n === atual && !instantaneo) return;
    atual = n; shot = PLANOS[n]; tPlano = 0;
    if (instantaneo) { calcula(0); pos.copy(posAlvo); alvo.copy(alvoAlvo); fov = fovAlvo; roll = rollAlvo; }
  }

  function calcula(dt) {
    if (!shot) shot = PLANOS[atual];
    var p = JOGO ? JOGO.carro : { x: 0 };
    var r = JOGO ? JOGO.rival : { x: 0 };
    var pp = shot.pos(p, r, dt), aa = shot.alvo(p, r, dt);
    posAlvo.set(pp[0], pp[1], pp[2]);
    alvoAlvo.set(aa[0], aa[1], aa[2]);
    fovAlvo = shot.fov(dt);
    // roll leve: e' o que tira a cara de "render parado"
    rollAlvo = Math.sin(relogio * 0.7) * 0.5;
  }

  function passo(dt, t) {
    relogio = t;
    tPlano += dt;
    // plano de duracao: volta sozinho para a camera de jogo
    if (shot && shot.dur && tPlano > shot.dur) usa(pedido === atual ? 'lado' : pedido);
    calcula(dt);

    // seguir: a camera de jogo acompanha com amortecimento (sem grude, sem atraso de trem)
    var seguir = (atual === 'lado' || atual === 'ladoBaixo' || atual === 'ladoLonge' || atual === 'chegada');
    var k = seguir ? 1 - Math.exp(-dt * 9) : 1 - Math.exp(-dt * 4.5);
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
    get fov() { return fov; }
  };
})();
