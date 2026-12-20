// grade limpa da frente 14: DOIS osciladores independentes (um por ponto de aplicacao)
var L = require('/root/arrancada/conhecimento/bench/lib-fis.js');
var A1 = '      var dz = (!c.awd && c.h_cg && c.entre_eixos) ? (c.massa * s.ax * c.h_cg / c.entre_eixos) : 0;';
var A2 = '        var FzL = FzLbase + ((!c.awd && c.h_cg && c.entre_eixos) ? c.massa * s.ax * c.h_cg / c.entre_eixos : 0);';
var PRE = [
  'var __e1 = { x: 0, v: 0, ok: false }, __e2 = { x: 0, v: 0, ok: false };',
  'function __osc(e, l, dt) {',
  '  var w = 2 * Math.PI * (global.__fn || 0), z = (global.__zeta === undefined ? 0.5 : global.__zeta);',
  '  if (!w) return l;',
  '  if (!e.ok) { e.x = l; e.v = 0; e.ok = true; return l; }',
  '  var n = Math.max(1, Math.ceil(dt / 0.0005)), h = dt / n;',
  '  for (var i = 0; i < n; i++) { var a = w * w * (l - e.x) - 2 * z * w * e.v; e.v += a * h; e.x += e.v * h; }',
  '  return e.x;',
  '}'
].join('\n');
function fonte() {
  return L.fonte({ pre: function (txt) {
    txt = txt.replace('    function muPneu(slip) {', PRE + '\n    function muPneu(slip) {');
    txt = txt.replace(A1, A1 + '\n      dz = __osc(__e1, dz, dt);');
    return txt.replace(A2, A2 + '\n        FzL = FzLbase + __osc(__e2, FzL - FzLbase, dt);');
  } });
}
function corre(F, car) {
  var tr = car.tracao === 'traseiro' ? 'rwd' : (car.tracao === 'dianteiro' ? 'fwd' : (car.tracao === 'integral' ? 'awd' : 'rwd'));
  var carro = F.cria({ curva: car.curva, redline: car.corte, massa: car.massa, cilindros: 8, mu: car.mu, nitroHp: 0, nitroKg: 0,
    dist_peso: car.dist_peso, h_cg: car.h_cg, entre_eixos: car.entre_eixos, cd: car.cd, area: car.area, roda: car.roda, tracao: tr, awd: tr === 'awd' });
  carro.reinicia();
  var dt = 1/60, t = 0, et = null, t60 = null, slipMax = 0, tAcima = 0, PASSOU = false, xAnt = 0;
  while (t < 40) {
    var ped = t > 0.05 ? 1 : 0; carro.s.pedalComandado = ped;
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > carro.cfg.trocaEm[carro.s.marcha-1] && carro.s.marcha < carro.cfg.marchas.length) { alvo = carro.s.marcha+1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: ped, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (carro.s.v > 1) { var sl = Math.abs(carro.s.slip); if (sl > slipMax) slipMax = sl; if (sl > 0.15) tAcima += dt; }
    if (t60 === null && xAnt < 18.288 && carro.s.x >= 18.288) t60 = t - dt + ((18.288 - xAnt) / Math.max(1e-9, carro.s.x - xAnt)) * dt;
    if (et === null && xAnt < 402 && carro.s.x >= 402) { et = t - dt + ((402 - xAnt) / Math.max(1e-9, carro.s.x - xAnt)) * dt; break; }
    xAnt = carro.s.x;
  }
  return { et: +et.toFixed(3), t60: +(t60||0).toFixed(3), slipMax: +slipMax.toFixed(3), tAcima: +tAcima.toFixed(2) };
}
var CARROS = ['corvette', 'ferrari', 'ej25', 'corsa16'];
var out = {};
global.__fn = 0; global.__zeta = 0.5;
CARROS.forEach(function (id) { out[id] = { base: corre(fonte(), L.ficha(id)) }; });
var grade = [];
[1.2, 1.5, 2.0, 2.5, 3.0, 3.5].forEach(function (fn) {
  [0.3, 0.5, 0.7, 1.0].forEach(function (zt) {
    global.__fn = fn; global.__zeta = zt;
    var linha = { fn: fn, zeta: zt, d: {} };
    CARROS.forEach(function (id) {
      var r = corre(fonte(), L.ficha(id));
      linha.d[id] = { et: r.et, dif: +(r.et - out[id].base.et).toFixed(3), t60: r.t60, slipMax: r.slipMax };
    });
    grade.push(linha);
  });
});
console.log(JSON.stringify({ base: out, grade: grade }, null, 0));
