// s14.js — FRENTE 14 (dinamica multicorpo / grau de liberdade de arfagem e altura)
// Pergunta medida: hoje a transferencia de carga dz = m*ax*h/L entra no MESMO passo que a
// aceleracao (algebrica, sem estado). Um corpo rigido com suspensao tem arfagem e altura:
// a transferencia chega com ATRASO e com SOBRE-SINAL (oscilador 2a ordem massa-mola-amortecedor).
// Aqui o dz passa por um oscilador w^2(l - x) - 2*z*w*v, com f_n e zeta varridos.
var L = require('/root/arrancada/conhecimento/bench/lib-fis.js');

var ANCORA_A = '      var dz = (!c.awd && c.h_cg && c.entre_eixos) ? (c.massa * s.ax * c.h_cg / c.entre_eixos) : 0;';
var ANCORA_B = 'var FzL = FzLbase + ((!c.awd && c.h_cg && c.entre_eixos) ? c.massa * s.ax * c.h_cg / c.entre_eixos : 0);';

var PRE = [
  'var __est = { x: 0, v: 0, init: false };',
  'function __dz(l, dt) {',
  '  var w = 2 * Math.PI * (global.__fn || 1.8), z = (global.__zeta === undefined ? 0.5 : global.__zeta);',
  '  if (!global.__fn) return l;',
  '  if (!__est.init) { __est.x = l; __est.v = 0; __est.init = true; return l; }',
  '  var n = Math.max(1, Math.ceil(dt / 0.0005)), h = dt / n;',
  '  for (var i = 0; i < n; i++) { var a = w * w * (l - __est.x) - 2 * z * w * __est.v; __est.v += a * h; __est.x += __est.v * h; }',
  '  return __est.x;',
  '}'
].join('\n');

function fonte(fn, zeta) {
  return L.fonte({ pre: function (txt) {
    var a = txt;
    txt = txt.replace('    function muPneu(slip) {', PRE + '\n    function muPneu(slip) {');
    if (txt === a) throw new Error('ancora PRE');
    a = txt;
    txt = txt.replace(ANCORA_A,
      '      var dz = (!c.awd && c.h_cg && c.entre_eixos) ? (c.massa * s.ax * c.h_cg / c.entre_eixos) : 0;\n      dz = __dz(dz, dt);');
    if (txt === a) throw new Error('ancora A');
    a = txt;
    txt = txt.replace(ANCORA_B,
      'var FzL = FzLbase + ((!c.awd && c.h_cg && c.entre_eixos) ? c.massa * s.ax * c.h_cg / c.entre_eixos : 0);\n        FzL = __dz(FzL - FzLbase, dt) + FzLbase;');
    if (txt === a) throw new Error('ancora B');
    return txt;
  } });
}

// corre uma corrida com uma fonte dada
function corre(F, car, dist) {
  var tracao = car.tracao === 'traseiro' ? 'rwd' : (car.tracao === 'dianteiro' ? 'fwd' : 'rwd');
  var carro = F.cria({ curva: car.curva, redline: car.corte || 7000, massa: car.massa, cilindros: 8,
    mu: car.mu || 1.15, nitroHp: 0, nitroKg: 0, dist_peso: car.dist_peso, h_cg: car.h_cg,
    entre_eixos: car.entre_eixos, cd: car.cd, area: car.area, roda: car.roda, tracao: tracao,
    awd: car.awd || false });
  carro.reinicia();
  var dt = 1 / 60, t = 0, et = null, t60 = null, FzPico = 0, FzMed = 0, nMed = 0;
  var xAnt = 0, PASSOU = false, vAnt = 0, t100 = null;
  while (t < 40) {
    var ped = t > 0.05 ? 1 : 0;
    carro.s.pedalComandado = ped;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var x = carro.s.x, v = carro.s.v;
    // carga no eixo motriz no instante
    var Fz = carro.cfg.massa * 9.81 * (carro.cfg.awd ? 1 : carro.cfg.dist_peso) +
             ((!carro.cfg.awd && carro.cfg.h_cg) ? carro.cfg.massa * carro.s.ax * carro.cfg.h_cg / carro.cfg.entre_eixos : 0);
    if (x < dist && v > 1) { nMed++; FzMed += Fz; if (Fz > FzPico) FzPico = Fz; }
    if (t60 === null && xAnt < 18.288 && x >= 18.288) t60 = t - dt + ((18.288 - xAnt) / Math.max(1e-9, x - xAnt)) * dt;
    if (t100 === null && vAnt < 100 / 3.6 && v >= 100 / 3.6) t100 = t - dt + ((100 / 3.6 - vAnt) / Math.max(1e-9, v - vAnt)) * dt;
    if (et === null && x >= dist) { et = t - dt + ((dist - xAnt) / Math.max(1e-9, x - xAnt)) * dt; break; }
    xAnt = x; vAnt = v;
  }
  return { et: et, t60: t60, t100: t100, FzMed: FzMed / Math.max(1, nMed), FzPico: FzPico };
}

var CARROS = ['corvette', 'ferrari', 'ej25', 'corsa16'];
var out = { frente: 14, medido: [], calc: {} };

// baseline (fn=0 -> dz algebrico, igual ao build no ar)
CARROS.forEach(function (id) {
  var car = L.ficha(id);
  var base = corre(fonte(0, 0.5), car, 402);
  out.medido.push({ carro: id, cenario: 'hoje (dz algebrico)', et: +base.et.toFixed(3),
    t60: +base.t60.toFixed(3), t100: base.t100 === null ? null : +base.t100.toFixed(3),
    FzMed: Math.round(base.FzMed), FzPico: Math.round(base.FzPico) });
});

// varredura: frequencia de arfagem x amortecimento
var grade = [];
[1.2, 1.8, 2.5, 3.5].forEach(function (fn) {
  [0.3, 0.5, 0.7, 1.0].forEach(function (zt) {
    var linha = { fn: fn, zeta: zt, d: {} };
    CARROS.forEach(function (id) {
      var car = L.ficha(id);
      global.__fn = fn; global.__zeta = zt;
      var F = fonte(fn, zt);
      global.__fn = fn; global.__zeta = zt;
      var r = corre(F, car, 402);
      var b = out.medido.filter(function (m) { return m.carro === id; })[0];
      linha.d[id] = { et: +r.et.toFixed(3), dif: +(r.et - b.et).toFixed(3), FzPico: Math.round(r.FzPico) };
    });
    grade.push(linha);
  });
});
out.grade = grade;

// quantas vezes o dz dinamico ultrapassa o estatico (sobre-sinal) — e' o ganho real da frente
// calculo do sobre-sinal teorico de um oscilador 2a ordem para degrau: 1 + exp(-pi*z/sqrt(1-z^2))
out.calc.sobreSinal = [0.2, 0.3, 0.5, 0.7, 0.9, 1.0].map(function (z) {
  var o = z >= 1 ? 1 : 1 + Math.exp(-Math.PI * z / Math.sqrt(1 - z * z));
  return { zeta: z, picoDoDegrau: +o.toFixed(3) };
});
console.log(JSON.stringify(out, null, 1));
