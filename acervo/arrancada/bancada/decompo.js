// decompo.js — orcamento de forca do ET. Responde: o carro e' limitado pelo PNEU
// (aderencia) ou pelo MOTOR (torque)? E quanto torque falta para fechar a meta?
var fs = require('fs');
var path = require('path');
var dir = path.join(__dirname, '..');
var FONTE = fs.readFileSync(dir + '/fisica.js', 'utf8');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));

function carregaFisica(patch) {
  var src = FONTE;
  if (patch) src = patch(src);
  var w = {};
  new Function('window', src)(w);
  return w.Fisica;
}
var patchEmbreagem = function (src) {
  var a = "var Tclt2 = escorregando\n          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))";
  return src.replace(a, "var Tclt2 = escorregando ? (dw > 0 ? cap : -cap)");
};
var patchTroca = function (src) {
  return src.replace('s.emTroca = 0.16 + 0.05 * Math.abs(alvo - s.marcha);', 's.emTroca = 0.10 + 0.02 * Math.abs(alvo - s.marcha);');
};
var patchLargada = function (src) {          // engata assim que sai da lenta (0,09 s)
  return src.replace('else if (s.rpm > rpmAlvoLar * 0.55) s.embAlvo = 1;', 'else if (s.rpm > 1500) s.embAlvo = 1;');
};
var patch4marchas = function (src) {
  return src.replace('var n = c.redline >= 8000 ? 6 : (c.redline >= 6000 ? 5 : (c.redline >= 4500 ? 5 : 4));', 'var n = 4;');
};
function escala(curva, k) { return curva.map(function (p) { return [p[0], p[1] * k]; }); }

function roda(Fis, id, opts) {
  opts = opts || {};
  var c = curvas[id];
  var m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({
    curva: opts.curva || c.curva, redline: c.redline, massa: opts.massa || m.kg,
    cilindros: c.cyl, mu: opts.mu || 1.20, nitroHp: 0, nitroKg: 0
  });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, et = null, trap = 0, PASSOU = false;
  var firstMove = null, tTroca = 0, distGrip = 0, distTorque = 0, xPrev = 0;
  var marchas = [], t100 = null;
  var Fgrip = 0;
  while (t < 45) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var s = carro.s;
    if (firstMove === null && s.v > 0.5) firstMove = t;
    if (s.emTroca > 0) tTroca += dt;
    if (marchas[marchas.length - 1] !== s.marcha) marchas.push(s.marcha);
    if (t100 === null && s.v * 3.6 >= 100) t100 = t;
    // orcamento: a aceleracao e' limitada pelo pneu quando Fx encosta na aderencia
    Fgrip = cfg.mu * cfg.massa * 9.81 * cfg.dist_peso;
    var dx = s.x - xPrev; xPrev = s.x;
    if (s.patinando || Math.abs(s.Fx) >= Fgrip * 0.985) distGrip += dx; else distTorque += dx;
    if (et === null && s.x >= 402) { et = t; trap = s.v * 3.6; break; }
  }
  return { et: et, trap: trap, t100: t100, firstMove: firstMove, tTroca: tTroca,
           distGrip: distGrip, distTorque: distTorque, Fgrip: Fgrip,
           marchas: marchas.join('>'), final: cfg.final,
           rels: cfg.marchas.map(function (r) { return +(r * cfg.final).toFixed(2); }),
           trocaEm: cfg.trocaEm.map(Math.round) };
}

function f(v, d) { return v === null || v === undefined ? ' -- ' : v.toFixed(d === undefined ? 2 : d); }

var id = process.argv[2] || 'ej25';
var base = curvas[id];
var F_now = carregaFisica(null);
var F_din = carregaFisica(function (s) { return patchLargada(patchTroca(patchEmbreagem(s))); });
var F_lar = carregaFisica(patchLargada);
var F_4 = carregaFisica(function (s) { return patch4marchas(patchLargada(s)); });
var F_inf = carregaFisica(function (s) { return patchLargada(patchEmbreagem(s)); });

console.log('=== CARRO:', base.nome, '| massa', engines.find(function (e) { return e.id === id; }).kg, 'kg ===');
var r0 = roda(F_now, id, {});
console.log('cambio atual:', r0.marchas, '| relacoes na roda', JSON.stringify(r0.rels), '| trocaEm', r0.trocaEm.join(','));
console.log('aderencia disponivel:', Math.round(r0.Fgrip), 'N  (= ' + (r0.Fgrip / (engines.find(function (e) { return e.id === id; }).kg)).toFixed(2) + ' m/s2)');
console.log('');
console.log('cenario                                     ET     km/h  1o mov  troca   %dist aderencia');
function linha(nome, r) {
  console.log((nome + '                                            ').slice(0, 42) +
    (r.et ? r.et.toFixed(3) : ' -- ') + '  ' + String(Math.round(r.trap)).padStart(4) + '  ' +
    f(r.firstMove).padStart(6) + '  ' + f(r.tTroca).padStart(5) + '  ' +
    String(Math.round(100 * r.distGrip / (r.distGrip + r.distTorque))).padStart(6) + '%');
  return r;
}
linha('V0 como esta hoje (jogo)', roda(F_now, id, {}));
linha('V_lar so largada imediata', roda(F_lar, id, {}));
linha('V_din dinamica corrigida (emb+troca+largada)', roda(F_din, id, {}));
linha('V_4m 4 marchas + largada', roda(F_4, id, {}));
console.log('');
console.log('--- motor sem limite (curva x6): teto de ADERENCIA do carro ---');
linha('V_inf curva x6 + dinamica corrigida', roda(F_inf, id, { curva: escala(base.curva, 6) }));
console.log('');
console.log('--- quanto torque falta: dinamica corrigida, curva escalada ---');
[1.0, 1.15, 1.3, 1.45, 1.6, 1.8, 2.0].forEach(function (k) {
  var r = roda(F_din, id, { curva: escala(base.curva, k) });
  var pk = base.curva[base.curva.length - 1][1] * k;
  linha('k=' + k.toFixed(2) + '  (pico ' + Math.round(pk) + ' Nm)', r);
});
console.log('');
console.log('--- massa: quanto pesa o chassi ---');
[1400, 1250, 1100, 950].forEach(function (kg) {
  var r = roda(F_din, id, { massa: kg });
  linha('massa ' + kg + ' kg', r);
});
