// exp2.js — bancada v2: mesma física do build no ar, com 2 remendos e medição de tempo
// INTERPOLADA (sem a quantização de 1/60 s do quadro).
var fs = require('fs');
var SRC = '/var/www/bancada/fisica.js';
var BASE = '/var/www/bancada';

function carrega(passo) {
  var txt = fs.readFileSync(SRC, 'utf8');
  var a1 = txt;
  txt = txt.replace(/var PASSO_FIXO = 0\.002, PASSO_TETO = 500/,
    'var PASSO_FIXO = ' + passo + ', PASSO_TETO = 200000');
  if (txt === a1) throw new Error('patch PASSO_FIXO nao casou');
  var a2 = txt;
  txt = txt.replace('var Fgrip = muPneu(s.slip) * fJan * Fz;',
    'var Fgrip = (global.__grip ? global.__grip(muPneu(s.slip) * fJan, Fz, Fdem) : muPneu(s.slip) * fJan * Fz);');
  if (txt === a2) throw new Error('patch Fgrip nao casou');
  global.window = {};
  var m = {};
  new Function('module', 'exports', 'require', txt)(m, m.exports, require);
  return global.window.Fisica;
}

var curvas = JSON.parse(fs.readFileSync(BASE + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(BASE + '/engines.json', 'utf8'));

function fazGrip(o) {
  return function (muEff, Fz, Fdem) {
    if (!o) return muEff * Fz;
    var T = Math.abs(Fdem) * (o.roda || 0.34);
    var dF = (o.share === undefined ? 1 : o.share) * T / (o.bitola || 1.55);
    var fA = Math.max(0, Fz / 2 + dF / 2), fB = Math.max(0, Fz / 2 - dF / 2);
    return muEff * (fB + Math.min(fB * o.tbr, fA));
  };
}

// devolve tempos com interpolação linear no cruzamento (resolução = passo, não 1/60)
function roda(id, opts) {
  opts = opts || {};
  global.__grip = opts.diff ? fazGrip(opts.diff) : null;
  var F = carrega(opts.passo || 0.002);
  var c = curvas[id];
  var m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = F.cria({
    curva: c.curva, redline: c.redline, massa: opts.massa || m.kg, cilindros: c.cyl,
    mu: opts.mu || 1.20, nitroHp: 0, nitroKg: 0,
    dist_peso: opts.dist_peso, h_cg: opts.h_cg, entre_eixos: opts.entre_eixos,
    cd: opts.cd, area: opts.area, roda: opts.roda
  });
  carro.reinicia();

  var dtQ = opts.dtQuadro || 1 / 60, dist = opts.dist || 402, t = 0;
  var et = null, t60 = null, trap = 0, t100 = null, maxRpm = 0, marchas = [];
  var xAnt = 0, vAnt = 0, PASSOU = false, nQuadros = 0;
  while (t < 60) {
    var ped = t > 0.05 ? 1 : 0;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) {
      alvo = carro.s.marcha + 1; PASSOU = true;
    } else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dtQ, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dtQ; nQuadros++;
    var x = carro.s.x, v = carro.s.v;
    if (carro.s.rpm > maxRpm) maxRpm = carro.s.rpm;
    if (marchas[marchas.length - 1] !== carro.s.marcha) marchas.push(carro.s.marcha);
    // cruzamento interpolado
    function cruz(alvo2) {
      if (xAnt < alvo2 && x >= alvo2) {
        var f = (alvo2 - xAnt) / Math.max(1e-9, x - xAnt);
        return t - dtQ + f * dtQ;
      }
      return null;
    }
    if (t60 === null) { var a = cruz(18.288); if (a !== null) t60 = a; }
    if (t100 === null && vAnt < 100 / 3.6 && v >= 100 / 3.6) {
      var f2 = (100 / 3.6 - vAnt) / Math.max(1e-9, v - vAnt); t100 = t - dtQ + f2 * dtQ;
    }
    if (et === null && x >= dist) {
      var f3 = (dist - xAnt) / Math.max(1e-9, x - xAnt);
      et = t - dtQ + f3 * dtQ; trap = v * 3.6; break;
    }
    xAnt = x; vAnt = v;
  }
  return { id: id, et: et, t60: t60, trap: trap, t100: t100, maxRpm: Math.round(maxRpm),
           marchas: marchas.join('>'), quadros: nQuadros };
}

// custo CPU isolado: 5 corridas de 12 s, fica o mínimo (JIT já quente)
function custo(id, opts) {
  opts = opts || {};
  var melhor = 1e9;
  for (var k = 0; k < 5; k++) {
    var t0 = process.hrtime.bigint();
    roda(id, opts);
    var ms = Number(process.hrtime.bigint() - t0) / 1e6;
    if (ms < melhor) melhor = ms;
  }
  return melhor;
}

module.exports = { roda: roda, custo: custo };

if (require.main === module) console.log(JSON.stringify(roda(process.argv[2] || 'corvette', {}), null, 1));
