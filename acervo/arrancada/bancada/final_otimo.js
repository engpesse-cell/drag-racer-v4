// final_otimo.js — varre o diferencial de cada carro e acha o final de menor ET
// sem estourar o corte no trap. Pacote de dinamica fixo (emb atrito + largada mono + troca rapida).
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var FONTE = fs.readFileSync(dir + '/fisica.js', 'utf8');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));

function carrega(patch) { var w = {}; new Function('window', patch(FONTE))(w); return w.Fisica; }
var pEmb = function (s) { return s.replace("var Tclt2 = escorregando\n          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))", "var Tclt2 = escorregando ? (dw > 0 ? cap : -cap)"); };
var pTroca = function (s) { return s.replace('s.emTroca = 0.16 + 0.05 * Math.abs(alvo - s.marcha);', 's.emTroca = 0.10 + 0.02 * Math.abs(alvo - s.marcha);'); };
var pLarMono = function (s) {
  var a = "        var rpmAlvoLar = Math.max(1500, c.picoTqRpm * 0.95);\n        if (s.rpm < 1300 || s.emTroca > 0) s.embAlvo = 0;\n        else if (s.rpm > rpmAlvoLar * 0.55) s.embAlvo = 1;\n        else s.embAlvo = 0;";
  if (s.indexOf(a) < 0) throw new Error('pLarMono: trecho nao encontrado');
  return s.replace(a,
    "        var rpmAlvoLar = Math.max(1500, c.picoTqRpm * 0.95);\n" +
    "        if (s.emTroca > 0) s.embAlvo = 0;\n" +
    "        else if (s.largou) s.embAlvo = 1;\n" +
    "        else if (s.rpm >= rpmAlvoLar * 0.55) { s.embAlvo = 1; s.largou = true; }\n" +
    "        else s.embAlvo = 0;");
};
function fixaFinal(v) {
  return function (src) {
    return src.replace('c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));', 'c.final = ' + v.toFixed(2) + ';');
  };
}
function pacote(v) { return function (s) { return fixaFinal(v)(pTroca(pLarMono(pEmb(s)))); }; }

function roda(Fis, id) {
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({ curva: c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, et = null, trap = 0, rpmC = 0, P = false;
  var dG = 0, dT = 0, xp = 0;
  while (t < 90) {
    var alvo = null;
    if (!P && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; P = true; }
    else if (P && carro.s.emTroca <= 0) P = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var Fg = cfg.mu * cfg.massa * 9.81 * cfg.dist_peso, dx = carro.s.x - xp; xp = carro.s.x;
    if (Math.abs(carro.s.Fx) >= Fg * 0.985) dG += dx; else dT += dx;
    if (et === null && carro.s.x >= 402) { et = t; trap = carro.s.v * 3.6; rpmC = carro.s.rpm; break; }
  }
  return { et: et, trap: trap, rpmC: rpmC, marcha: carro.s.marcha, redline: c.redline, final: cfg.final, grip: 100 * dG / (dG + dT) };
}

var ids = process.argv.slice(2);
if (!ids.length) ids = Object.keys(curvas);
console.log('carro    final  ET(s)  km/h  rpm@402  corte  marcha  veredito');
var resumo = {};
ids.forEach(function (id) {
  var best = null, all = [];
  for (var f = 3.6; f <= 8.001; f += 0.1) {
    var r; try { r = roda(carrega(pacote(f)), id); } catch (e) { continue; }
    if (!r.et) continue;
    r.f = f; all.push(r);
    var bateuCorte = r.rpmC >= r.redline * 0.995;
    var ok = !bateuCorte && r.et < 90;
    if (ok && (!best || r.et < best.et)) best = r;
  }
  var base = null; try { base = roda(carrega(function (s) { return s; }), id); } catch (e) { }
  resumo[id] = { base: base && base.et, best: best };
  if (best) console.log(id.padEnd(8) + best.f.toFixed(2).padStart(5) + best.et.toFixed(3).padStart(7) +
    String(Math.round(best.trap)).padStart(6) + String(Math.round(best.rpmC)).padStart(9) +
    String(Math.round(best.redline)).padStart(7) + String(best.marcha).padStart(7) + String(Math.round(best.grip)).padStart(6) + '%' +
    '  ' + (base ? ('era ' + base.et.toFixed(3) + ' s / fin ' + base.final.toFixed(2)) : ''));
  else console.log(id.padEnd(8) + '     --  (nenhum final passou)');
});
