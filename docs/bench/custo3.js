// custo3.js — custo por passo de fisica: base x com 2 osciladores de arfagem (frente 14)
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
  return t.replace(A2, A2 + '\n        FzL = FzLbase + __osc(__e2, FzL - FzLbase, dt);');
}
function mediana(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }
var N = 600;
function tempo(id, opts) {
  var o = J.cria(id, opts), f = o.fis;
  f.reinicia();
  var t0 = process.hrtime.bigint();
  for (var i = 0; i < N; i++) { f.s.pedalComandado = 1; f.passo(1 / 60, { pedal: 1, emb: 'auto', marchaAlvo: null }); }
  var t1 = process.hrtime.bigint();
  return Number(t1 - t0) / N; // ns por passo
}
var out = { passos: N, repeticoes: 41 };
['corvette', 'ferrari'].forEach(function (id) {
  var base = [], com = [];
  for (var k = 0; k < 3; k++) { tempo(id, {}); tempo(id, { pre: pre }); } // aquecimento
  for (var r = 0; r < 41; r++) {
    global.__fn = 0; base.push(tempo(id, {}));
    global.__fn = 1.5; global.__zeta = 0.5; com.push(tempo(id, { pre: pre }));
  }
  out[id] = { base_ns: Math.round(mediana(base)), com_osc_ns: Math.round(mediana(com)),
    dif_ns: Math.round(mediana(com) - mediana(base)),
    p10_base: Math.round(base.slice().sort(function(a,b){return a-b;})[4]),
    p10_com: Math.round(com.slice().sort(function(a,b){return a-b;})[4]) };
});
console.log(JSON.stringify(out, null, 1));
