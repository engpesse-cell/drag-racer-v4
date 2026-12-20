// emb_largada.js — conserta o controlador de largada (solta o pe e NAO volta) e mede
// o pacote de dinamica: embreagem com atrito + largada monotonica + troca rapida.
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var FONTE = fs.readFileSync(dir + '/fisica.js', 'utf8');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));
function carregaFisica(patch) {
  var src = patch ? patch(FONTE) : FONTE; var w = {};
  new Function('window', src)(w); return w.Fisica;
}
var pEmb = function (s) { return s.replace("var Tclt2 = escorregando\n          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))", "var Tclt2 = escorregando ? (dw > 0 ? cap : -cap)"); };
var pTroca = function (s) { return s.replace('s.emTroca = 0.16 + 0.05 * Math.abs(alvo - s.marcha);', 's.emTroca = 0.10 + 0.02 * Math.abs(alvo - s.marcha);'); };
// largada monotonica: engata uma vez e nao abre mais (o pe nao volta pro pedal)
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
var pLar1500 = function (s) { return s.replace('else if (s.rpm > rpmAlvoLar * 0.55) s.embAlvo = 1;', 'else if (s.rpm > 1500) s.embAlvo = 1;'); };
function fixaFinal(v) {
  return function (src) {
    var a = 'c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));';
    return src.replace(a, 'c.final = ' + v + ';');
  };
}

function roda(Fis, id, opts) {
  opts = opts || {};
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({ curva: opts.curva || c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, et = null, trap = 0, PASSOU = false;
  var fm = null, tTroca = 0, dG = 0, dT = 0, xp = 0, maxG = 0, marchas = [];
  while (t < 90) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var s = carro.s, Fg = cfg.mu * cfg.massa * 9.81 * cfg.dist_peso;
    if (fm === null && s.v > 0.5) fm = t;
    if (s.emTroca > 0) tTroca += dt;
    if (marchas[marchas.length - 1] !== s.marcha) marchas.push(s.marcha);
    var dx = s.x - xp; xp = s.x;
    if (Math.abs(s.Fx) >= Fg * 0.985) dG += dx; else dT += dx;
    if (et === null && s.x >= 402) { et = t; trap = s.v * 3.6; break; }
  }
  return { et: et, trap: trap, fm: fm, tTroca: tTroca, grip: 100 * dG / (dG + dT), marchas: marchas.join('>'), final: cfg.final };
}
function L(nome, r) {
  console.log((nome + '                                        ').slice(0, 44) + r.et.toFixed(3).padStart(7) +
    String(Math.round(r.trap)).padStart(5) + (r.fm === null ? '  -- ' : r.fm.toFixed(2)).padStart(7) +
    r.tTroca.toFixed(2).padStart(7) + String(Math.round(r.grip)).padStart(6) + '%  ' + r.marchas + '  fin ' + r.final.toFixed(2));
}

var id = process.argv[2] || 'ej25';
console.log('cenario                                      ET   km/h 1o mov  troca  %grip  marchas');
L('V0 jogo hoje', roda(carregaFisica(null), id, {}));
L('V_lar largada monotonica (so isso)', roda(carregaFisica(pLarMono), id, {}));
L('V_emb embreagem com atrito', roda(carregaFisica(pEmb), id, {}));
L('V_emb+lar monotonica', roda(carregaFisica(function (s) { return pLarMono(pEmb(s)); }), id, {}));
L('V_pacote = emb+larMono+trocaRapida', roda(carregaFisica(function (s) { return pTroca(pLarMono(pEmb(s))); }), id, {}));
[4.8, 5.2, 5.6, 6.0, 6.4].forEach(function (f) {
  L('V_pacote + final ' + f.toFixed(1), roda(carregaFisica(function (s) { return fixaFinal(f)(pTroca(pLarMono(pEmb(s)))); }), id, {}));
});
