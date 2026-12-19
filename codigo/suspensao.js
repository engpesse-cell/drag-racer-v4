// suspensao.js — SUSPENSAO 4 GDL do core (porte do /_lab-inercia, 21/11)
//
// ORDEM DO DONO: "no /_lab-inercia a movimentacao da carroceria e suspensao fica
// certa, ja na corrida oficial nao". O core inclinava a carroceria com
//     jogo.js: pitch = -ax * 0.006            (um multiplicador da aceleracao)
// O lab tem um modelo de verdade, validado na rodada 3:
//     carroceria em heave (zs) + pitch (phi), mais as massas nao suspensas de
//     cada eixo (zuf, zur). E isto que responde "como a suspensao se comporta
//     numa descida, numa subida, num buraco e num ressalto".
//
// Este modulo e o modelo do lab, sem depender de three nem de DOM: recebe
// aceleracao longitudinal e perfil de pista, devolve heave/pitch/curso.
// Integrado por subpasso fixo de 1 ms — estavel por construcao.
//
// Unidades SI. Pitch positivo = nariz para BAIXO.
(function (raiz) {
  'use strict';

  var G = 9.81;
  var H = 0.001;                        // subpasso de integracao (s)
  var CURSO_C = 0.09, CURSO_E = -0.07;  // batente: 90 mm comprime, 70 mm estende

  function cria(ficha) {
    ficha = ficha || {};
    var massa   = ficha.massa   != null ? ficha.massa : 1485;
    var eixos   = ficha.eixos   != null ? ficha.eixos : 2.65;
    var distP   = ficha.dist    != null ? ficha.dist  : 42;      // % do peso na frente
    var kRoda   = ficha.mola    != null ? ficha.mola  : 62;      // kN/m POR RODA
    var cRoda   = ficha.amort   != null ? ficha.amort : 6.0;     // kN.s/m por roda
    var hcg     = ficha.hcg     != null ? ficha.hcg   : 0.47;
    var viaUnica = !!ficha.viaUnica;      // moto: 1 roda por eixo
    var rpe = viaUnica ? 1 : 2;           // rodas por eixo

    var ms  = massa * 0.90;
    var muf = massa * 0.05, mur = massa * 0.05;
    var aF  = eixos * (distP / 100);
    var aT  = eixos - aF;
    var Ip  = ms * (eixos * eixos) / 12 + ms * 0.10;

    var kf = kRoda * 1000 * rpe;
    var kr = kRoda * 1000 * rpe * (viaUnica ? 1.0 : 1.15);
    var cf = cRoda * 1000 * rpe;
    var cr = cRoda * 1000 * rpe * (viaUnica ? 1.0 : 1.1);
    var kt = ficha.kt || 230000;
    var ct = ficha.ct || 1400;

    // cargas estaticas (as pre-cargas: e o que faz o repouso ficar parado)
    var Ff0 = ms * G * aT / eixos;        // carga nas molas, frente
    var Fr0 = ms * G * aF / eixos;
    var Fp0f = Ff0 + muf * G;             // carga no pneu, frente
    var Fp0r = Fr0 + mur * G;
    var zf0 = Ff0 / kf, zr0 = Fr0 / kr;   // compressao de repouso das molas
    var dpf = Fp0f / kt, dpr = Fp0r / kt; // deformacao de repouso do pneu

    var s = {
      zs: 0, vzs: 0, phi: 0, vphi: 0,     // carroceria (heave, pitch)
      zuf: 0, vuf: 0, zur: 0, vur: 0,     // massas nao suspensas
      zrf: 0, zrr: 0,                     // perfil de pista
      heave: 0, pitch: 0, cursoF: 0, cursoR: 0,
      contF: 1, contR: 1, Ftf: 0, Ftr: 0,
      fimCursoF: 0, fimCursoR: 0,
      FzFrente: Fp0f, FzTras: Fp0r,
      cargaF: 0, cargaR: 0,               // transferencia (N) em relacao ao repouso
      ms: ms, muf: muf, mur: mur, aF: aF, aT: aT, Ip: Ip,
      kf: kf, kr: kr, cf: cf, cr: cr, kt: kt, ct: ct,
      hcg: hcg, eixos: eixos, Ff0: Ff0, Fr0: Fr0
    };

    function passo(dt, ax, pf) {
      if (!(dt > 0)) return s;
      var n = Math.min(400, Math.max(1, Math.round(dt / H)));
      var h = dt / n;
      var zrf = 0, zrr = 0, i;

      if (pf) {
        var p = (typeof pf === 'function') ? (pf() || {}) : pf;
        zrf = p.zrf || 0; zrr = p.zrr || 0;
      }
      s.zrf = zrf; s.zrr = zrr;

      for (i = 0; i < n; i++) {
        var zSf = s.zs - aF * s.phi;
        var vSf = s.vzs - aF * s.vphi;
        var zSr = s.zs + aT * s.phi;
        var vSr = s.vzs + aT * s.vphi;

        var Fsf = kf * (zf0 + s.zuf - zSf) + cf * (s.vuf - vSf);
        var Fsr = kr * (zr0 + s.zur - zSr) + cr * (s.vur - vSr);

        var cursoF = zSf - s.zuf, cursoR = zSr - s.zur;   // compressao positiva
        if (cursoF > CURSO_C) Fsf += (cursoF - CURSO_C) * 900000;
        if (cursoF < CURSO_E) Fsf += (cursoF - CURSO_E) * 900000;
        if (cursoR > CURSO_C) Fsr += (cursoR - CURSO_C) * 900000;
        if (cursoR < CURSO_E) Fsr += (cursoR - CURSO_E) * 900000;

        var Fpf = kt * (dpf + zrf - s.zuf) + ct * (0 - s.vuf);
        var Fpr = kt * (dpr + zrr - s.zur) + ct * (0 - s.vur);
        var contF = Fpf > 0, contR = Fpr > 0;
        if (!contF) Fpf = 0;
        if (!contR) Fpr = 0;

        // forcas em desvio (o repouso ja e equilibrado pelas pre-cargas).
        // Sinal: a mola comprimida empurra a carroceria PARA CIMA (positivo em
        // heave). Inverter isto cria realimentacao positiva e o sistema explode —
        // foi o que o teste pegou (pitch -25 deg em 0,2 s antes da correcao).
        var Mf = (Fsf - Ff0), Mr = (Fsr - Fr0);
        var azs = (Mf + Mr) / ms;
        var aphi = (-aF * Mf + aT * Mr) / Ip - (ax * ms * hcg) / Ip;

        s.vzs += azs * h; s.zs += s.vzs * h;
        s.vphi += aphi * h; s.phi += s.vphi * h;

        var azuf = ((Fpf - Fp0f) - (Fsf - Ff0)) / muf;
        var azur = ((Fpr - Fp0r) - (Fsr - Fr0)) / mur;
        s.vuf += azuf * h; s.zuf += s.vuf * h;
        s.vur += azur * h; s.zur += s.vur * h;

        s.contF = contF ? 1 : 0; s.contR = contR ? 1 : 0;
        s.Ftf = Fpf; s.Ftr = Fpr;
        s.cursoF = cursoF; s.cursoR = cursoR;
        s.fimCursoF = (cursoF > CURSO_C || cursoF < CURSO_E) ? 1 : 0;
        s.fimCursoR = (cursoR > CURSO_C || cursoR < CURSO_E) ? 1 : 0;
        s.FzFrente = Fpf; s.FzTras = Fpr;
        s.cargaF = Fpf - Fp0f; s.cargaR = Fpr - Fp0r;
      }

      s.heave = s.zs;
      s.pitch = s.phi;
      return s;
    }

    function reseta() {
      s.zs = s.vzs = s.phi = s.vphi = 0;
      s.zuf = s.vuf = s.zur = s.vur = 0;
      s.cursoF = s.cursoR = 0; s.contF = s.contR = 1;
      s.fimCursoF = s.fimCursoR = 0; s.heave = s.pitch = 0;
      s.cargaF = s.cargaR = 0;
      return s;
    }

    return { s: s, passo: passo, reseta: reseta };
  }

  // Perfil de pista (buraco / ressalto) — mesmos botoes do lab
  function perfil() {
    var ev = [];
    return {
      eventos: ev,
      buraco: function (dur, prof) { ev.push({ tipo: 'buraco', t0: 0, dur: dur || 0.45, prof: prof || 0.06 }); return this; },
      ressalto: function (dur, prof) { ev.push({ tipo: 'ressalto', t0: 0, dur: dur || 0.30, prof: prof || 0.05 }); return this; },
      le: function (t) {
        var zrf = 0, zrr = 0, i, e, u, forma;
        for (i = 0; i < ev.length; i++) {
          e = ev[i];
          if (t < e.t0 || t > e.t0 + e.dur) continue;
          u = (t - e.t0) / e.dur;
          forma = Math.sin(Math.PI * u);
          if (e.tipo === 'buraco') { zrf -= e.prof * forma; zrr -= e.prof * forma; }
          else { zrf += e.prof * forma; zrr += e.prof * forma; }
        }
        return { zrf: zrf, zrr: zrr };
      },
      limpa: function () { ev.length = 0; return this; }
    };
  }

  var API = { cria: cria, perfil: perfil, G: G };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  raiz.Suspensao = API;
})(typeof window !== 'undefined' ? window : globalThis);
