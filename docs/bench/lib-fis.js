// lib-fis.js — bancada v3: carrega a física do BUILD NO AR (/var/www/bancada/fisica.js)
// com dois ganchos de pesquisa:
//   global.__fgrip(muBase, Fz, cfg) -> força (N)   [atrito com sensibilidade à carga]
// e as fichas reais por carro (/var/www/bancada/carros/<id>.js — um carro = um arquivo).
var fs = require('fs');
var BASE = '/var/www/bancada';

function fonte(opts) {
  opts = opts || {};
  var txt = fs.readFileSync(BASE + '/fisica.js', 'utf8'), a;
  a = txt;
  txt = txt.replace(/var PASSO_FIXO = 0\.002, PASSO_TETO = 500/,
    'var PASSO_FIXO = ' + (opts.passo || 0.002) + ', PASSO_TETO = 200000');
  if (txt === a) throw new Error('patch PASSO_FIXO nao casou');
  a = txt;
  txt = txt.replace('var Fgrip = muPneu(s.slip) * fJan * Fz;',
    'var Fgrip = (global.__fgrip ? global.__fgrip(muPneu(s.slip) * fJan, Fz, c) : muPneu(s.slip) * fJan * Fz);');
  if (txt === a) throw new Error('patch Fgrip nao casou');
  a = txt;
  txt = txt.replace('Ttir = (0.97 * c.mu * FzL * c.roda) / (rel * 0.92);',
    'Ttir = (0.97 * (global.__fgrip ? global.__fgrip(c.mu, FzL, c) / FzL : c.mu) * FzL * c.roda) / (rel * 0.92);');
  if (txt === a) throw new Error('patch Ttir nao casou');
  if (opts.pre) {
    a = txt;
    txt = opts.pre(txt);
    if (txt === a) throw new Error('patch opts.pre nao casou');
  }
  global.window = {};
  var m = {};
  new Function('module', 'exports', 'require', txt)(m, m.exports, require);
  return global.window.Fisica;
}

// lê a ficha real do carro (arquivo por carro, ES module -> objeto)
function ficha(id) {
  var t = fs.readFileSync(BASE + '/carros/' + id + '.js', 'utf8');
  t = t.replace(/export\s+default\s*/, 'return ');
  return new Function(t)();
}

function roda(id, opts) {
  opts = opts || {};
  var F = fonte(opts);
  var car = ficha(id);
  var tracao = car.tracao === 'traseiro' ? 'rwd' : (car.tracao === 'dianteiro' ? 'fwd' : (car.tracao === 'integral' ? 'awd' : (car.tracao || 'rwd')));
  var carro = F.cria({
    curva: car.curva, redline: car.corte || 7000, massa: car.massa, cilindros: 8,
    mu: car.mu || 1.15, nitroHp: 0, nitroKg: 0,
    dist_peso: car.dist_peso, h_cg: car.h_cg, entre_eixos: car.entre_eixos,
    cd: car.cd, area: car.area, roda: car.roda, tracao: tracao,
    awd: tracao === 'awd'
  });
  carro.reinicia();

  var dtQ = opts.dtQuadro || 1 / 60, dist = opts.dist || 402, t = 0;
  var et = null, t60 = null, trap = 0, t100 = null, PASSOU = false;
  var xAnt = 0, vAnt = 0, slipMax = 0, tAcima = 0, marchaPico = 0;
  var slipPorMarcha = {}, tEscorregou = 0, ctrl = opts.controle || null;
  var amostras = [];

  while (t < 60) {
    var ped = t > 0.05 ? 1 : 0;
    if (ctrl) ped = ctrl(carro.s, dtQ, t);
    var gmin = opts.gMin || 1;
    if (gmin > 1 && carro.s.marcha < gmin) ped = 1;
    carro.s.pedalComandado = ped;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) {
      alvo = carro.s.marcha + 1; PASSOU = true;
    } else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dtQ, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dtQ;

    var x = carro.s.x, v = carro.s.v, sl = Math.abs(carro.s.slip);
    if (v > 1) {
      if (sl > slipMax) { slipMax = sl; marchaPico = carro.s.marcha; }
      var g = carro.s.marcha;
      if (!(g in slipPorMarcha) || sl > slipPorMarcha[g]) slipPorMarcha[g] = sl;
      if (sl > 0.15) { tAcima += dtQ; tEscorregou += (Math.abs(carro.s.wRoda * carro.cfg.roda) - v) * dtQ; }
    }
    if (opts.serie && Math.round(t / dtQ) % 6 === 0) amostras.push([+t.toFixed(2), +v.toFixed(2), +carro.s.slip.toFixed(3), carro.s.marcha, Math.round(carro.s.rpm)]);

    function cruz(alvo2) {
      if (xAnt < alvo2 && x >= alvo2) {
        var f = (alvo2 - xAnt) / Math.max(1e-9, x - xAnt);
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
  return { id: id, et: et, t60: t60, t100: t100, trap: trap, slipMax: slipMax, marchaPico: marchaPico,
           slipPorMarcha: slipPorMarcha, tAcima: tAcima, derrapagem: tEscorregou, serie: amostras };
}

function custo(id, opts) {
  var melhor = 1e9;
  for (var k = 0; k < 5; k++) {
    var t0 = process.hrtime.bigint();
    roda(id, opts);
    var ms = Number(process.hrtime.bigint() - t0) / 1e6;
    if (ms < melhor) melhor = ms;
  }
  return melhor;
}

module.exports = { roda: roda, custo: custo, ficha: ficha, fonte: fonte };
