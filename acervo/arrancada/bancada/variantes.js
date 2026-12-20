// variantes.js — bancada de DECOMPOSICAO do ET. Uma variavel por vez.
// Nao altera fisica.js: carrega o fonte, aplica o patch pedido e roda em escopo novo.
// Uso: node variantes.js [id]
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

// ---------------------------------------------------------------- patches
// (A) EMBREAGEM: enquanto escorrega, o disco transmite a CAPACIDADE dele (atrito),
// nao "o que o motor tem". Com min(cap, neto) o motor recebe torque liquido ZERO e
// o giro congela: a embreagem nunca mais fecha depois da troca de marcha.
var patchEmbreagem = function (src) {
  var antes = "var Tclt2 = escorregando\n          ? (dw > 0 ? Math.min(cap, Math.max(0, neto)) : -Math.min(cap, Math.max(0, -neto)))";
  if (src.indexOf(antes) < 0) throw new Error('patchEmbreagem: trecho nao encontrado');
  return src.replace(antes, "var Tclt2 = escorregando ? (dw > 0 ? cap : -cap)");
};

// (B) TEMPO DE TROCA: 0,16 + 0,05*|delta| s. Mede-se o custo trocando para 0,10+0,02.
var patchTrocaRapida = function (src) {
  var antes = 's.emTroca = 0.16 + 0.05 * Math.abs(alvo - s.marcha);';
  if (src.indexOf(antes) < 0) throw new Error('patchTrocaRapida: trecho nao encontrado');
  return src.replace(antes, 's.emTroca = 0.10 + 0.02 * Math.abs(alvo - s.marcha);');
};

// ---------------------------------------------------------------- curva
// Redistribuicao de FORMA com a MESMA AREA (∫T drpm constante): o motor mantem a
// capacidade total de torque, so deixa de te-lo todo no topo do giro.
function curvaFormaNA(curva) {
  var rpm0 = curva[0][0], rpm1 = curva[curva.length - 1][0];
  var area = 0;
  for (var i = 1; i < curva.length; i++) area += (curva[i][1] + curva[i - 1][1]) / 2 * (curva[i][0] - curva[i - 1][0]);

  // forma de aspirado: sobe rapido, pico largo em ~4300, cai ~18% ate o corte
  function forma(rpm) {
    var x = (rpm - rpm0) / (rpm1 - rpm0);           // 0..1
    var pico = (4300 - rpm0) / (rpm1 - rpm0);       // onde fica o pico
    if (x <= pico) return 0.62 + 0.38 * Math.sin((x / pico) * Math.PI / 2);
    var y = (x - pico) / (1 - pico);
    return 1 - 0.18 * y * y;
  }
  var areaForma = 0, passo = 50;
  for (var r = rpm0; r < rpm1; r += passo) areaForma += (forma(r) + forma(r + passo)) / 2 * passo;
  var k = area / areaForma;                        // preserva a area medida
  return curva.map(function (p) { return [p[0], +(forma(p[0]) * k).toFixed(1)]; });
}

// ---------------------------------------------------------------- corrida
function roda(Fis, id, opts) {
  opts = opts || {};
  var c = opts.curva ? { curva: opts.curva, redline: curvas[id].redline } : curvas[id];
  var m = engines.find(function (e) { return e.id === id; }) || { kg: 1300 };
  var carro = Fis.cria({
    curva: c.curva, redline: c.redline, massa: m.kg, cilindros: curvas[id].cyl,
    mu: opts.mu || 1.20, nitroHp: 0, nitroKg: 0
  });
  carro.reinicia();
  var dt = 0.002, t = 0, et = null, trap = 0, t100 = null, PASSOU = false;
  var firstMove = null, tTroca = 0, tSlip = 0, rpmSum = 0, n = 0, rpmMax = 0;
  var marchas = [], log = [];
  var cfg = carro.cfg;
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
    if (s.emb > 0 && s.emb < 0.999) tSlip += dt;
    rpmSum += s.rpm; n++;
    if (s.rpm > rpmMax) rpmMax = s.rpm;
    if (marchas[marchas.length - 1] !== s.marcha) marchas.push(s.marcha);
    if (t100 === null && s.v * 3.6 >= 100) t100 = t;
    if (et === null && s.x >= 402) { et = t; trap = s.v * 3.6; break; }
  }
  return {
    et: et, trap: trap, t100: t100, firstMove: firstMove, tTroca: tTroca, tSlip: tSlip,
    rpmMedio: rpmSum / n, rpmMax: rpmMax, marchas: marchas.join('>'),
    pico: Fis.pico(cfg.curva), final: cfg.final
  };
}

function fmt(v, d) { return v === null || v === undefined ? ' -- ' : v.toFixed(d === undefined ? 3 : d); }

var id = process.argv[2] || 'ej25';
var base = curvas[id];
var F0 = carregaFisica(null);
var F1 = carregaFisica(patchEmbreagem);
var F2 = carregaFisica(function (s) { return patchTrocaRapida(patchEmbreagem(s)); });
var curvaNA = curvaFormaNA(base.curva);

console.log('motor:', base.nome, '| massa', (engines.find(function (e) { return e.id === id; }) || {}).kg);
var pk = F0.pico(base.curva);
console.log('curva em uso: pico', pk.tq, 'Nm @', pk.rpm, 'rpm | area', (function () {
  var a = 0; for (var i = 1; i < base.curva.length; i++) a += (base.curva[i][1] + base.curva[i - 1][1]) / 2 * (base.curva[i][0] - base.curva[i - 1][0]); return Math.round(a);
})(), 'Nm.rpm');
var pkN = F0.pico(curvaNA);
console.log('curva NA (mesma area): pico', pkN.tq, 'Nm @', pkN.rpm, 'rpm');
console.log('NA:', JSON.stringify(curvaNA.map(function (p) { return [Math.round(p[0]), p[1]]; })));
console.log('');

var casos = [
  ['V0 base (curva medida + embreagem atual)', F0, {}],
  ['V1 base + embreagem transmite capacidade', F1, {}],
  ['V2 V1 + troca 0,12 s', F2, {}],
  ['V3 base + curva NA (dinamica atual)', F0, { curva: curvaNA }],
  ['V4 V2 + curva NA', F2, { curva: curvaNA }]
];

console.log('caso                                        ET     km/h  0-100  1o mov  troca  patina  rpmMedio  maxRPM');
casos.forEach(function (cs) {
  var r = roda(cs[1], id, cs[2]);
  console.log(
    (cs[0] + '                                             ').slice(0, 42) +
    (r.et ? r.et.toFixed(3) : '  --  ') + '  ' +
    String(Math.round(r.trap)).padStart(4) + '  ' +
    fmt(r.t100, 2).padStart(6) + '  ' +
    fmt(r.firstMove, 2).padStart(6) + '  ' +
    fmt(r.tTroca, 2).padStart(6) + '  ' +
    fmt(r.tSlip, 2).padStart(6) + '  ' +
    String(Math.round(r.rpmMedio)).padStart(8) + '  ' +
    String(Math.round(r.rpmMax)).padStart(6)
  );
});
