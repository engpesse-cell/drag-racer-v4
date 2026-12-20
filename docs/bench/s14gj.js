// frente 14 no CARRO DO JOGO (lib-jogo): 2 osciladores independentes (um por ponto de aplicacao)
var J = require('/root/arrancada/conhecimento/bench/lib-jogo.js');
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
function pre(txt) {
  var t = txt.replace('    function muPneu(slip) {', PRE + '\n    function muPneu(slip) {');
  t = t.replace(A1, A1 + '\n      dz = __osc(__e1, dz, dt);');
  t = t.replace(A2, A2 + '\n        FzL = FzLbase + __osc(__e2, FzL - FzLbase, dt);');
  return t;
}
var CARROS = ['corvette', 'ferrari', 'ej25', 'corsa16'];
function med(id) { var r = J.roda(id, { pre: pre }); return { et: r.et, t60: r.t60, slipMax: r.slipMax, tAcima: r.tAcima }; }
var out = {}, grade = [];
global.__fn = 0; global.__zeta = 0.5;
CARROS.forEach(function (id) { out[id] = med(id); });
[1.2, 1.5, 2.0, 2.5, 3.0, 3.5].forEach(function (fn) {
  [0.3, 0.5, 0.7, 1.0].forEach(function (zt) {
    global.__fn = fn; global.__zeta = zt;
    var l = { fn: fn, zeta: zt, d: {} };
    CARROS.forEach(function (id) {
      var r = med(id);
      l.d[id] = { et: +r.et.toFixed(3), dif: +(r.et - out[id].et).toFixed(3), t60: r.t60, slipMax: +r.slipMax.toFixed(3) };
    });
    grade.push(l);
  });
});
console.log(JSON.stringify({ onde: 'lib-jogo (carro do jogo)', base: out, grade: grade }));
