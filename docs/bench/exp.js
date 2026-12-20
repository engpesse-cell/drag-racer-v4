// exp.js — bancada de experimento para as frentes 12 / 18 / 20.
// Carrega o fisica.js DO BUILD NO AR (/var/www/bancada/fisica.js) com 2 remendos minúsculos:
//   (1) PASSO_FIXO configurável      -> frente 20 (integração / sensibilidade a dt)
//   (2) gancho de aderência          -> frente 18 (diferencial: spool / TBR / aberto)
// Nada de reescrever a física: é o mesmo arquivo que roda no jogo.
var fs = require('fs');
var path = require('path');
var SRC = '/var/www/bancada/fisica.js';
var BASE = path.dirname(SRC);

var KNOB = { passo: 0.002, diff: null };   // diff: null = comportamento atual

function carrega() {
  var txt = fs.readFileSync(SRC, 'utf8');
  var antes = txt;
  txt = txt.replace(
    /var PASSO_FIXO = 0\.002, PASSO_TETO = 500/,
    'var PASSO_FIXO = (global.__KNOB && global.__KNOB.passo) || 0.002, PASSO_TETO = 500'
  );
  if (txt === antes) throw new Error('patch PASSO_FIXO nao casou — ler o arquivo antes de editar');
  var a2 = txt;
  txt = txt.replace(
    'var Fgrip = muPneu(s.slip) * fJan * Fz;',
    'var Fgrip = (global.__grip ? global.__grip(muPneu(s.slip) * fJan, Fz, Fdem) : muPneu(s.slip) * fJan * Fz);'
  );
  if (txt === a2) throw new Error('patch Fgrip nao casou — ler o arquivo antes de editar');
  global.window = {};
  var m = { exports: {} };
  new Function('module', 'exports', 'require', txt)(m, m.exports, require);
  return global.window.Fisica;
}

var curvas = JSON.parse(fs.readFileSync(path.join(BASE, 'curvas.json'), 'utf8'));
var engines = JSON.parse(fs.readFileSync(path.join(BASE, 'engines.json'), 'utf8'));

// ---------------------------------------------------------------- gancho de diferencial
// lado a lado no eixo: o torque reage na bitola e alivia uma roda.
//   T_axle = F * r ;  dF_total = share * T_axle / bitola  (share = 1 eixo rígido sem braço de reação;
//   share < 1 = braço de reação / anti-squat levando parte ao chassi)
// capacidade do eixo = muEff * (fBaixa + min(fBaixa*TBR, fAlta))
//   TBR = 1   -> aberto  (2 x a roda fraca)
//   TBR = 2.5 -> Torsen T-2 / LSD de disco típico
//   TBR = 1e9 -> spool / soldado (= o que o fisica.js faz hoje, com Fz do eixo inteiro num pneu só)
function fazGrip(o) {
  return function (muEff, Fz, Fdem) {
    if (!o) return muEff * Fz;
    var roda = o.roda || 0.34;
    var T = Math.abs(Fdem) * roda;
    var dF = (o.share === undefined ? 1 : o.share) * T / (o.bitola || 1.55);
    var fAlta = Fz / 2 + dF / 2, fBaixa = Fz / 2 - dF / 2;
    if (fBaixa < 0) fBaixa = 0;
    if (fAlta < 0) fAlta = 0;
    return muEff * (fBaixa + Math.min(fBaixa * o.tbr, fAlta));
  };
}

function roda(id, opts) {
  opts = opts || {};
  global.__KNOB = { passo: opts.passo || 0.002 };
  global.__grip = opts.diff ? fazGrip(opts.diff) : null;
  var F = carrega();
  var c = curvas[id];
  var m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = F.cria({
    curva: c.curva, redline: c.redline, massa: opts.massa || m.kg, cilindros: c.cyl,
    mu: opts.mu || 1.20, nitroHp: 0, nitroKg: 0,
    dist_peso: opts.dist_peso, h_cg: opts.h_cg, entre_eixos: opts.entre_eixos,
    cd: opts.cd, area: opts.area, roda: opts.roda
  });
  carro.reinicia();

  var dtQuadro = 1 / 60, dist = opts.dist || 402, t = 0;
  var et = null, t60 = null, trap = 0, marchas = [], maxRpm = 0, passoLog = 0;
  var nPatinando = 0, nPassos = 0, maxSlip = 0, t100 = null;
  var PASSOU = false;
  var t0 = process.hrtime.bigint();
  while (t < 40) {
    var ped = t > 0.05 ? 1 : 0;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) {
      alvo = carro.s.marcha + 1; PASSOU = true;
    } else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dtQuadro, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dtQuadro;
    if (carro.s.rpm > maxRpm) maxRpm = carro.s.rpm;
    if (marchas[marchas.length - 1] !== carro.s.marcha) marchas.push(carro.s.marcha);
    if (carro.s.patinando) nPatinando++;
    if (Math.abs(carro.s.slip) > maxSlip) maxSlip = Math.abs(carro.s.slip);
    if (t60 === null && carro.s.x >= 18.288) t60 = t;
    if (t100 === null && carro.s.v * 3.6 >= 100) t100 = t;
    if (et === null && carro.s.x >= dist) { et = t; trap = carro.s.v * 3.6; break; }
  }
  var ms = Number(process.hrtime.bigint() - t0) / 1e6;
  return {
    id: id, et: et, t60: t60, trap: trap, t100: t100, maxRpm: Math.round(maxRpm),
    marchas: marchas.join('>'), patinandoPct: +(100 * nPatinando / Math.max(1, t / dtQuadro)).toFixed(1),
    maxSlip: +maxSlip.toFixed(2), msSim: +ms.toFixed(1),
    msPorSegSimulado: +(ms / Math.max(0.001, et || t)).toFixed(2)
  };
}

module.exports = { roda: roda };

if (require.main === module) {
  var id = process.argv[2] || 'corvette';
  var r = roda(id, {});
  console.log(JSON.stringify(r, null, 1));
}
