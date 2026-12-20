// s15.js — FRENTE 15 (cinemática da suspensão: anti-squat / centro instantâneo)
// O que a cinemática PODE mudar aqui: a repartição do momento de transferência entre
//   (a) os LINKS (vão direto ao pneu, sem deflexão -> instantâneo) e
//   (b) as MOLAS (defletem -> oscilador de arfagem, com atraso e sobre-sinal).
// Modelo medido: dz = p*l + (1-p)*oscilador(l), p = anti-squat (1 = 100% AS = o que o
// build faz hoje, dz algébrico; 0 = 0% AS = suspensão totalmente complacente).
// Mais: h_cg (altura do CG -> rebaixar o carro) varrido, que é a alavanca de SETUP real.
var L = require('/root/arrancada/conhecimento/bench/lib-fis.js');
var J = require('/root/arrancada/conhecimento/bench/lib-jogo.js');

var ANCORA = '      var dz = (!c.awd && c.h_cg && c.entre_eixos) ? (c.massa * s.ax * c.h_cg / c.entre_eixos) : 0;';
var PRE = [
  'var __est = { x: 0, v: 0, init: false };',
  'function __dz(l, dt) {',
  '  var w = 2 * Math.PI * (global.__fn || 1.5), z = (global.__zeta === undefined ? 0.5 : global.__zeta);',
  '  if (!__est.init) { __est.x = l; __est.v = 0; __est.init = true; return l; }',
  '  var n = Math.max(1, Math.ceil(dt / 0.0005)), h = dt / n;',
  '  for (var i = 0; i < n; i++) { var a = w * w * (l - __est.x) - 2 * z * w * __est.v; __est.v += a * h; __est.x += __est.v * h; }',
  '  return __est.x;',
  '}'
].join('\n');

function fonte(comAs) {
  return L.fonte({ pre: function (txt) {
    var a = txt;
    txt = txt.replace('    function muPneu(slip) {', PRE + '\n    function muPneu(slip) {');
    if (txt === a) throw new Error('ancora PRE');
    a = txt;
    txt = txt.replace(ANCORA,
      ANCORA + '\n      var __p = (global.__as === undefined ? 1 : global.__as);' +
      '\n      dz = __p * dz + (1 - __p) * __dz(dz, dt);\n      global.__dzUlt = dz;');
    if (txt === a) throw new Error('ancora ANCORA');
    return txt;
  } });
}

// corre a corrida e mede Fz do eixo motriz em t = 0.10 / 0.20 / 0.30 s e o tempo a 90%
function corre(F, car, opts) {
  opts = opts || {};
  var tracao = car.tracao === 'traseiro' ? 'rwd' : (car.tracao === 'dianteiro' ? 'fwd' : (car.tracao === 'integral' ? 'awd' : 'rwd'));
  var carro = F.cria({ curva: car.curva, redline: car.corte || 7000, massa: car.massa, cilindros: 8,
    mu: car.mu || 1.15, nitroHp: 0, nitroKg: 0, dist_peso: car.dist_peso,
    h_cg: opts.hCg !== undefined ? opts.hCg : car.h_cg, entre_eixos: car.entre_eixos,
    cd: car.cd, area: car.area, roda: car.roda, tracao: tracao, awd: tracao === 'awd' });
  if (car.mu_liso) carro.cfg.mu_liso = car.mu_liso;
  if (car.slip_pico) carro.cfg.slip_pico = car.slip_pico;
  J.aplicaCaixa(carro, car);
  if (car.final) carro.cfg.final = Math.max(2.2, Math.min(9.0, car.final));
  carro.reinicia();
  var dt = 1 / 60, t = 0, et = null, t60 = null, xAnt = 0, PASSOU = false;
  var Fz0 = null, amostras = {}, FzEst = null;
  while (t < 40) {
    var ped = t > 0.05 ? 1 : 0; carro.s.pedalComandado = ped;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var s = carro.s, c = carro.cfg;
    var Fz = c.massa * 9.81 * (c.awd ? 1 : c.dist_peso) + (global.__dzUlt || 0);
    [0.10, 0.20, 0.30, 0.50].forEach(function (tt) {
      if (!amostras[tt] && t >= tt) amostras[tt] = Math.round(Fz);
    });
    if (Fz > 1 && FzEst === null) FzEst = Fz;
    if (t60 === null && xAnt < 18.288 && s.x >= 18.288) t60 = t;
    if (et === null && s.x >= 402) { et = t; break; }
    xAnt = s.x;
  }
  return { et: +et.toFixed(3), t60: +t60.toFixed(3), Fz: amostras, FzEst: Math.round(FzEst || 0) };
}

var CARROS = ['corvette', 'ferrari', 'corsa16'];
var out = { frente: 15, data: '2026-12-15', medido: {}, antiSquat: {}, hcg: {}, calc: {} };

// (1) h_cg: setup de altura do CG (rebaixar o carro). 1 cm = uma linha da grade.
CARROS.forEach(function (id) {
  var car = L.ficha(id);
  out.hcg[id] = {};
  [-0.08, -0.06, -0.04, -0.02, 0, 0.02, 0.04].forEach(function (d) {
    var h = +(car.h_cg + d).toFixed(2);
    global.__as = 1; global.__fn = 0;
    var r = corre(fonte(true), car, { hCg: h });
    out.hcg[id][h] = { et: r.et, t60: r.t60 };
  });
});

// (2) anti-squat: p = 1 (hoje, algébrico) / 0.5 / 0. Fração do momento que passa pelos links.
CARROS.forEach(function (id) {
  var car = L.ficha(id);
  out.antiSquat[id] = {};
  [1, 0.5, 0].forEach(function (p) {
    global.__as = p; global.__fn = 1.5; global.__zeta = 0.5;
    var r = corre(fonte(true), car, {});
    out.antiSquat[id][p] = r;
  });
});

// (3) cálculo: tempo para o transfer chegar a 90% (oscilador 2a ordem, degrau)
out.calc.t90 = [0.25, 0.3, 0.5, 0.7, 1.0].map(function (z) {
  return [1.2, 1.5, 2.0, 2.5].map(function (fn) {
    var w = 2 * Math.PI * fn, x = 0, v = 0, h = 0.0005, t = 0;
    while (t < 5) { var a = w * w * (1 - x) - 2 * z * w * v; v += a * h; x += v * h; t += h; if (x >= 0.9) break; }
    return { fn: fn, zeta: z, t90: +t.toFixed(3) };
  });
});

console.log(JSON.stringify(out, null, 1));
