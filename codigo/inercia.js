// =====================================================================================
// inercia.js — DINÂMICA DE MOVIMENTAÇÃO DA CARROÇERIA
// Porte FIEL do modelo que lapidamos no /_lab-inercia (18/11, "dinâmica calibrada no
// aparelho"). Nada de física nova: mesmas equações, mesmos parâmetros, mesmo sinal.
//
// O que estava no jogo antes: `pitch = -fis.s.ax * 0.006` — um número mágico com o SINAL
// INVERTIDO (acelerar afundava o nariz). No lab o dono apontou exatamente esse defeito e a
// correção ficou registrada: "com rotation.z = −theta a traseira SUBIA na aceleração".
//
// Modelo (lab-inercia.js:461-470 e :196-224):
//   ARFAGEM 1 GDL — mola + amortecedor do eixo traseiro, excitada pelo torque de reação:
//     tarf = a · mSusp · hcg
//     acc  = (tarf − k·theta − c·dtheta) / (mSusp·hcg² + 90)
//     theta ∈ [−0,10 ; +0,10] rad  ·  theta > 0 = nariz para cima
//   HEAVE (4 GDL simplificado) — curso = carga na mola / rigidez, média dos dois eixos:
//     cursoF = (FzF/2 − estáticoF) / kRoda     cursoR = (FzR/2 − estáticoR) / kRoda
//     zs = −(cursoF + cursoR) / 2
//   Aplicação na tela (mesma do lab, lab-inercia.js:858-860):
//     rotation.z = phi
//     position.y = 1,15·sin(phi) + zs·3,0     (1,15 m = distância do centro ao eixo traseiro)
// =====================================================================================
window.Inercia = (function () {
  'use strict';
  var G = 9.81;

  // parâmetros calibrados do lab (Ferrari 458, lab-inercia.js:37-42). Carro sem ficha
  // própria herda estes — são os validados no aparelho.
  var PADRAO = { m: 1485, dist: 42, hcg: 0.47, eixos: 2.65, mola: 62, amort: 6.0,
                 pesoDist: 0.42 };
  var FABRICA = {};

  function numero(v, d) { return (typeof v === 'number' && isFinite(v) && v > 0) ? v : d; }

  function cfgDe(c) {
    c = c || {};
    var dist = PADRAO.dist;
    // o carro pode trazer a distribuição como fração (dist_peso 0,42) ou em % (dist 42)
    if (typeof c.dist === 'number' && c.dist > 0) dist = c.dist;
    else if (typeof c.dist_peso === 'number' && c.dist_peso > 0) dist = c.dist_peso * 100;
    var p = {
      id: c.id || '?',
      m: numero(c.massa || c.kg, PADRAO.m),
      dist: dist,
      hcg: numero(c.h_cg || c.hcg, PADRAO.hcg),
      eixos: numero(c.entre_eixos || c.eixos, PADRAO.eixos),
      mola: numero(c.mola, PADRAO.mola),
      amort: numero(c.amort, PADRAO.amort)
    };
    // estáticos por roda (N) — mesma conta do lab (:199-200)
    p.estF = p.m * G * (p.dist / 100) / 2;
    p.estR = p.m * G * (1 - p.dist / 100) / 2;
    p.mSusp = p.m * 0.62;
    p.k = p.mola * 1000 * 2;            // 2 molas no eixo
    p.cAmort = p.amort * 1000;
    p.I = p.mSusp * p.hcg * p.hcg + 90;
    return p;
  }

  function canal() {
    return { phi: 0, dphi: 0, zs: 0, cursoF: 0, cursoR: 0, phiGraus: 0, p: null };
  }

  function zera(s) { s.phi = 0; s.dphi = 0; s.zs = 0; s.cursoF = 0; s.cursoR = 0; }

  function instancia() {
    var s = canal();
    s.cfg = function (c) { s.p = cfgDe(c); zera(s); return s.p; };
    // passo(dt, estadoDaFisica): devolve o MESMO objeto (sem alocar por quadro)
    s.passo = function (dt, st) {
      if (!s.p) return s;
      dt = Math.min(0.05, Math.max(0.001, +dt || 0.016));
      var ax = (st && isFinite(st.ax)) ? st.ax : 0;
      var p = s.p;
      // ---- arfagem (1 GDL), lab :461-470
      var tarf = ax * p.mSusp * p.hcg;
      var acc = (tarf - p.k * s.phi - p.cAmort * s.dphi) / p.I;
      s.dphi += acc * dt;
      s.phi += s.dphi * dt;
      if (s.phi > 0.10) { s.phi = 0.10; s.dphi *= 0.3; }
      if (s.phi < -0.10) { s.phi = -0.10; s.dphi *= 0.3; }
      // ---- heave (4 GDL), lab :196-224 — transferência de carga pelos eixos
      var dFz = p.m * ax * p.hcg / p.eixos;   // acelerar alivia a frente
      var FzF = p.m * G * (p.dist / 100) - dFz;
      var FzR = p.m * G * (1 - p.dist / 100) + dFz;
      s.cursoF = (FzF / 2 - p.estF) / (p.mola * 1000);
      s.cursoR = (FzR / 2 - p.estR) / (p.mola * 1000);
      s.zs = -(s.cursoF + s.cursoR) / 2;
      s.phiGraus = s.phi * 57.2958;
      return s;
    };
    // deslocamento de tela, na fórmula do lab (:858-860)
    s.yTela = function () { return 1.15 * Math.sin(s.phi) + s.zs * 3.0; };
    return s;
  }

  function de(nome) {
    nome = nome || 'jog';
    if (!FABRICA[nome]) FABRICA[nome] = instancia();
    return FABRICA[nome];
  }

  return {
    de: de,
    cfgDe: cfgDe,
    // atalhos para o canal do jogador
    cfg: function (c) { return de('jog').cfg(c); },
    passo: function (dt, st) { return de('jog').passo(dt, st); },
    get phi() { return de('jog').phi; },
    get zs() { return de('jog').zs; },
    get yTela() { return de('jog').yTela(); },
    diag: function () {
      var a = de('jog'), b = de('adv');
      return {
        jog: { carro: a.p ? a.p.id : null, phiGraus: +a.phiGraus.toFixed(3), zs_mm: +(a.zs * 1000).toFixed(1),
               cursoF_mm: +(a.cursoF * 1000).toFixed(1), cursoR_mm: +(a.cursoR * 1000).toFixed(1),
               yTela_mm: +(a.yTela() * 1000).toFixed(1) },
        adv: { carro: b.p ? b.p.id : null, phiGraus: +b.phiGraus.toFixed(3) }
      };
    }
  };
})();
