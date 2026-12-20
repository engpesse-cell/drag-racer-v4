// trio.js — os tres numeros da ordem de servico, num comando.
// (1) pico medido da curva em uso;  (2) ET com cada parcela isolada;  (3) pacote.
var fs = require('fs'), path = require('path');
var dir = path.join(__dirname, '..');
var FONTE = fs.readFileSync(dir + '/fisica.js', 'utf8');
var curvas = JSON.parse(fs.readFileSync(dir + '/curvas.json', 'utf8'));
var engines = JSON.parse(fs.readFileSync(dir + '/engines.json', 'utf8'));
function carregaFisica(patch) { var src = patch ? patch(FONTE) : FONTE; var w = {}; new Function('window', src)(w); return w.Fisica; }

var pEmb = function (s) { return s.replace("var Tclt2 = escorregando\n          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))", "var Tclt2 = escorregando ? (dw > 0 ? cap : -cap)"); };
var pTroca = function (s) { return s.replace('s.emTroca = 0.16 + 0.05 * Math.abs(alvo - s.marcha);', 's.emTroca = 0.10 + 0.02 * Math.abs(alvo - s.marcha);'); };
var pLarMono = function (s) {
  var a = "        var rpmAlvoLar = Math.max(1500, c.picoTqRpm * 0.95);\n        if (s.rpm < 1300 || s.emTroca > 0) s.embAlvo = 0;\n        else if (s.rpm > rpmAlvoLar * 0.55) s.embAlvo = 1;\n        else s.embAlvo = 0;";
  return s.replace(a, "        var rpmAlvoLar = Math.max(1500, c.picoTqRpm * 0.95);\n        if (s.emTroca > 0) s.embAlvo = 0;\n        else if (s.largou) s.embAlvo = 1;\n        else if (s.rpm >= rpmAlvoLar * 0.55) { s.embAlvo = 1; s.largou = true; }\n        else s.embAlvo = 0;");
};
function fixaFinal(v) { return function (src) { return src.replace('c.final = Math.max(2.2, Math.min(8.0, rel1 / c.marchas[0]));', 'c.final = ' + v + ';'); }; }
function escala(c, k) { return c.map(function (p) { return [p[0], p[1] * k]; }); }

// CURVA FISICA: forma de aspirado reconstruida (sobe cedo, pico largo no meio, cai pouco
// no corte) mantendo o pico medido de 256 Nm. Nao inventa potencia: o pico e' o mesmo.
var FISICA = [[800, 78], [1300, 135], [1850, 168], [2400, 192], [2950, 211], [3500, 224],
              [4100, 234], [4650, 242], [5200, 248], [5750, 253], [6300, 256]];

function roda(Fis, id, opts) {
  opts = opts || {};
  var c = curvas[id], m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({ curva: opts.curva || c.curva, redline: c.redline, massa: m.kg, cilindros: c.cyl, mu: 1.20, nitroHp: 0, nitroKg: 0 });
  carro.reinicia();
  var cfg = carro.cfg, dt = 0.002, t = 0, et = null, trap = 0, PASSOU = false;
  var fm = null, tTroca = 0, tSlip = 0, marchas = [];
  while (t < 90) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > cfg.trocaEm[carro.s.marcha - 1] && carro.s.marcha < cfg.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    var s = carro.s;
    if (fm === null && s.v > 0.5) fm = t;
    if (s.emTroca > 0) tTroca += dt;
    if (s.emb < 0.999) tSlip += dt;
    if (marchas[marchas.length - 1] !== s.marcha) marchas.push(s.marcha);
    if (et === null && s.x >= 402) { et = t; trap = s.v * 3.6; break; }
  }
  return { et: et, trap: trap, fm: fm, tTroca: tTroca, tSlip: tSlip, marchas: marchas.join('>'), final: cfg.final,
           pico: Fis.pico(cfg.curva), tcap: cfg.Tcap };
}
function L(nome, r) {
  console.log((nome + '                                          ').slice(0, 46) +
    r.et.toFixed(3).padStart(7) + String(Math.round(r.trap)).padStart(5) +
    (r.fm === null ? ' -- ' : r.fm.toFixed(2)).padStart(7) + r.tTroca.toFixed(2).padStart(6) +
    r.tSlip.toFixed(2).padStart(7) + '   ' + r.marchas + '  fin ' + r.final.toFixed(2));
}
var id = process.argv[2] || 'ej25';
var pk = curvas[id].curva.reduce(function (a, p) { return p[1] > a[1] ? p : a; }, [0, 0]);
console.log('motor', curvas[id].nome, '| massa', engines.find(function (e) { return e.id === id; }).kg,
            'kg | curva em uso: pico', pk[1], 'Nm @', pk[0], 'rpm | redline', curvas[id].redline);
var F0 = carregaFisica(null);
var pkt = roda(F0, id, {}).pico;
console.log('pico que a fisica ve:', pkt.tq, 'Nm @', pkt.rpm, '(comBase incluida)');
console.log('');
console.log('cenario                                        ET   km/h 1o mov troca patina  marchas');
var r0 = roda(F0, id, {});
L('A  jogo hoje', r0);
var r1 = roda(F0, id, { curva: FISICA });
L('B  so curva fisica (mesmo pico)', r1);
var Fd = carregaFisica(function (s) { return pLarMono(pEmb(s)); });
var r2 = roda(Fd, id, {});
L('C  so dinamica (emb atrito + largada mono)', r2);
var Fdt = carregaFisica(function (s) { return pTroca(pLarMono(pEmb(s))); });
var r3 = roda(Fdt, id, {});
L('D  dinamica + troca rapida', r3);
var r4 = roda(Fdt, id, { curva: FISICA });
L('E  curva fisica + dinamica', r4);
var Ff = carregaFisica(function (s) { return fixaFinal(6.0)(pTroca(pLarMono(pEmb(s)))); });
var r5 = roda(Ff, id, { curva: FISICA });
L('F  E + final 6,0 (escalonamento curto)', r5);
var r6 = roda(carregaFisica(function (s) { return fixaFinal(6.0)(pLarMono(pEmb(s))); }), id, { curva: escala(FISICA, 2) });
L('G  F com motor 2x (teto do motor)', r6);
console.log('');
console.log('meta do dono: 12,0 a 14,0 s nos 402 m');
console.log('');
console.log('decomposicao do buraco (17,304 -> 13,000 = 4,304 s):');
console.log('  curva de torque (A->B):      ' + (r0.et - r1.et).toFixed(3) + ' s');
console.log('  dinâmica (B->E, com curva):  ' + (r1.et - r4.et).toFixed(3) + ' s');
console.log('  escalonamento (E->F):        ' + (r4.et - r5.et).toFixed(3) + ' s');
console.log('  sobra depois de F:           ' + (r5.et - 13).toFixed(3) + ' s');
