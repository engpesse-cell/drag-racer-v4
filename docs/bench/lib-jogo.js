// lib-jogo.js — bancada v4: reproduz o CARRO DO JOGO, não só a ficha.
//
// Por que existe: lib-fis.js (v3, rodadas 2 e 3) passa ao Fisica.cria() só parte da ficha
// (massa, dist_peso, h_cg, entre_eixos, roda, mu, cd, area, tracao/awd). O jogo faz mais
// três coisas que a v3 não fazia:
//   1) aplica a CAIXA da ficha (`aplicaCaixa`, jogo.js:469-487) e depois o `final` da ficha
//      (jogo.js:850);
//   2) aplica `mu_liso` e `slip_pico` da ficha (jogo.js:711-712);
//   3) — NÃO aplica `I_motor` / `I_roda` da ficha: `fisica.js:109-110` usa 0.22 e 2.6 para
//      todos os carros. Isto é um defeito medido (ver frente 17), não uma escolha da bancada.
var fs = require('fs');
var L = require('/root/arrancada/conhecimento/bench/lib-fis.js');

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// cópia de interp() de fisica.js:31-42
function interp(curva, rpm) {
  if (!curva || !curva.length) return 0;
  if (rpm <= curva[0][0]) return curva[0][1];
  for (var i = 1; i < curva.length; i++) {
    if (rpm <= curva[i][0]) {
      var a = curva[i - 1], b = curva[i];
      var f = (rpm - a[0]) / Math.max(1, b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * f;
    }
  }
  return curva[curva.length - 1][1];
}

// cópia fiel de jogo.js:469-487
function aplicaCaixa(fis, car) {
  if (!fis || !car || !car.marchas) return;
  var cfg = fis.cfg, base = cfg.marchas.slice(), m = car.marchas.slice();
  if (!base.length) return;
  cfg.marchas = m;
  cfg.final = clamp(cfg.final * (base[0] / m[0]), 2.2, 9.0);
  var tr = [], g, rpm, a, b, melhor;
  for (g = 0; g < m.length - 1; g++) {
    melhor = cfg.redline * 0.95;
    for (rpm = cfg.redline * 0.55; rpm <= cfg.redline; rpm += 100) {
      a = interp(cfg.curva, rpm) * m[g];
      b = interp(cfg.curva, rpm * m[g + 1] / m[g]) * m[g + 1];
      if (b >= a) { melhor = rpm; break; }
    }
    tr.push(Math.min(cfg.redline * 0.97, Math.max(cfg.redline * 0.60, melhor)));
  }
  tr.push(cfg.redline * 0.97);
  cfg.trocaEm = tr;
}

// cria o carro exatamente como jogo.js:700-716 + aplicaCaixa + final
function cria(id, opts) {
  opts = opts || {};
  var F = L.fonte(opts);
  var car = L.ficha(id);
  var tracao = car.tracao === 'traseiro' ? 'rwd' : (car.tracao === 'dianteiro' ? 'fwd' :
                (car.tracao === 'integral' ? 'awd' : (car.tracao || 'rwd')));
  var fis = F.cria({
    curva: car.curva, redline: car.corte || 7000, massa: car.massa, cilindros: 8,
    mu: car.mu || 1.15, nitroHp: 0, nitroKg: 0,
    dist_peso: car.dist_peso, h_cg: car.h_cg, entre_eixos: car.entre_eixos,
    cd: car.cd, area: car.area, roda: car.roda, tracao: tracao, awd: tracao === 'awd'
  });
  var cfg = fis.cfg;
  if (car.mu_liso) cfg.mu_liso = car.mu_liso;
  if (car.slip_pico) cfg.slip_pico = car.slip_pico;
  aplicaCaixa(fis, car);
  if (car.final) cfg.final = clamp(car.final, 2.2, 9.0);
  // FRENTE 17: o jogo NÃO lê estes dois. Aqui entram só porque a frente os estuda.
  if (opts.iMotor !== undefined) cfg.I_motor = opts.iMotor;
  if (opts.iRoda !== undefined) cfg.I_roda = opts.iRoda;
  if (opts.hCg !== undefined) cfg.h_cg = opts.hCg;
  if (opts.massa !== undefined) cfg.massa = opts.massa;
  if (opts.edits) opts.edits(cfg, fis);
  fis.reinicia();
  return { fis: fis, car: car, cfg: cfg };
}

function roda(id, opts) {
  opts = opts || {};
  var o = cria(id, opts);
  var fis = o.fis, cfg = o.cfg;
  var dtQ = opts.dtQuadro || 1 / 60, dist = opts.dist || 402, t = 0;
  var et = null, t60 = null, trap = 0, t100 = null, PASSOU = false;
  var xAnt = 0, vAnt = 0, slipMax = 0, tAcima = 0, marchaPico = 0, slipPorMarcha = {};
  var FzMed = 0, nMed = 0, FzPico = 0;
  while (t < 60) {
    var ped = t > 0.05 ? 1 : 0;
    fis.s.pedalComandado = ped;
    var alvo = null;
    if (!PASSOU && fis.s.emTroca <= 0 && fis.s.rpm > cfg.trocaEm[fis.s.marcha - 1] &&
        fis.s.marcha < cfg.marchas.length) { alvo = fis.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && fis.s.emTroca <= 0) PASSOU = false;
    fis.passo(dtQ, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dtQ;
    var x = fis.s.x, v = fis.s.v, sl = Math.abs(fis.s.slip);
    if (v > 1) {
      if (sl > slipMax) { slipMax = sl; marchaPico = fis.s.marcha; }
      var g = fis.s.marcha;
      if (!(g in slipPorMarcha) || sl > slipPorMarcha[g]) slipPorMarcha[g] = sl;
      if (sl > 0.15) tAcima += dtQ;
      var Fz = cfg.massa * 9.81 * (cfg.awd ? 1 : cfg.dist_peso) +
        ((!cfg.awd && cfg.h_cg) ? cfg.massa * fis.s.ax * cfg.h_cg / cfg.entre_eixos : 0);
      nMed++; FzMed += Fz; if (Fz > FzPico) FzPico = Fz;
    }
    function cruz(a2) {
      if (xAnt < a2 && x >= a2) {
        var f = (a2 - xAnt) / Math.max(1e-9, x - xAnt);
        return t - dtQ + f * dtQ;
      }
      return null;
    }
    if (t60 === null) { var a1 = cruz(18.288); if (a1 !== null) t60 = a1; }
    if (t100 === null && vAnt < 100 / 3.6 && v >= 100 / 3.6) {
      var f2 = (100 / 3.6 - vAnt) / Math.max(1e-9, v - vAnt); t100 = t - dtQ + f2 * dtQ;
    }
    if (et === null && x >= dist) {
      var f3 = (dist - xAnt) / Math.max(1e-9, x - xAnt);
      et = t - dtQ + f3 * dtQ; trap = v * 3.6; break;
    }
    xAnt = x; vAnt = v;
  }
  return { id: id, et: et, t60: t60, t100: t100, trap: trap, slipMax: slipMax,
    marchaPico: marchaPico, slipPorMarcha: slipPorMarcha, tAcima: tAcima,
    FzMed: FzMed / Math.max(1, nMed), FzPico: FzPico,
    marchas: cfg.marchas.slice(), final: cfg.final, I_motor: cfg.I_motor, I_roda: cfg.I_roda };
}

// massa equivalente girante da frente 17: meq/m por marcha (Gillespie eq. 2-11 / Ubysz eq. 5)
function massaFactor(opts) {
  opts = opts || {};
  var o = cria(opts.id, opts), cfg = o.cfg;
  var out = [];
  for (var g = 0; g < cfg.marchas.length; g++) {
    var rel = cfg.marchas[g] * cfg.final;
    var J = cfg.I_roda + cfg.I_motor * rel * rel;
    var mr = J / (cfg.roda * cfg.roda);
    out.push({ marcha: g + 1, rel: +rel.toFixed(2), meq_kg: Math.round(mr),
      fator: +(1 + mr / cfg.massa).toFixed(3) });
  }
  return { id: opts.id, massa: cfg.massa, roda: cfg.roda, I_roda: cfg.I_roda,
    I_motor: cfg.I_motor, marchas: out };
}

module.exports = { cria: cria, roda: roda, massaFactor: massaFactor, aplicaCaixa: aplicaCaixa };
