// bancada/sist_caixas.js — LAB isolado (Designer de Sistemas)
// Mede o efeito da CAIXA própria de cada carro (carros.json) sobre o ET, sem navegador.
// Compara: caixa padrão da fisica (CAIXAS por faixa de giro) x caixa do carro.
// Uso: node bancada/sist_caixas.js
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');
global.window = {};
require(path.join(RAIZ, 'fisica.js'));
var Fisica = global.window.Fisica;

var curvas = JSON.parse(fs.readFileSync(path.join(RAIZ, 'curvas.json'), 'utf8'));
var engines = JSON.parse(fs.readFileSync(path.join(RAIZ, 'engines.json'), 'utf8'));
var carros = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8')).carros;

// mesma rotina que o jogo usa (jogo.js / aplicaCaixa)
function aplicaCaixa(fis, carro) {
  var cfg = fis.cfg;
  var base = cfg.marchas.slice();
  var m = carro.marchas.slice();
  cfg.marchas = m;
  cfg.final = Math.max(2.2, Math.min(9.0, cfg.final * (base[0] / m[0])));
  var tr = [];
  for (var g = 0; g < m.length - 1; g++) {
    var melhor = cfg.redline * 0.95;
    for (var rpm = cfg.redline * 0.55; rpm <= cfg.redline; rpm += 100) {
      var a = Fisica.interp(cfg.curva, rpm) * m[g];
      var b = Fisica.interp(cfg.curva, rpm * m[g + 1] / m[g]) * m[g + 1];
      if (b >= a) { melhor = rpm; break; }
    }
    tr.push(Math.min(cfg.redline * 0.97, Math.max(cfg.redline * 0.6, melhor)));
  }
  tr.push(cfg.redline * 0.97);
  cfg.trocaEm = tr;
}

function mede(id, opts) {
  opts = opts || {};
  var carro = carros.find(function (c) { return c.id === id; });
  var c = curvas[carro.motor];
  var e = engines.find(function (x) { return x.id === carro.motor; }) || {};
  var fis = Fisica.cria({
    curva: c.curva, redline: carro.corte || c.redline, massa: carro.kg,
    cilindros: c.cyl || 4, mu: 1.20, nitroHp: 0, nitroKg: 0, nome: carro.nome
  });
  fis.reinicia();
  var caixaPadrao = fis.cfg.marchas.slice(), finalPadrao = fis.cfg.final;
  if (opts.caixa) aplicaCaixa(fis, carro);

  var dt = 0.002, t = 0, dist = opts.dist || 402, et = null, trap = 0, t100 = null;
  var passou = false, usou = [], maxRpm = 0;
  while (t < 40) {
    var alvo = null;
    if (!passou && fis.s.emTroca <= 0 && fis.s.rpm > fis.cfg.trocaEm[fis.s.marcha - 1] &&
        fis.s.marcha < fis.cfg.marchas.length) { alvo = fis.s.marcha + 1; passou = true; }
    else if (passou && fis.s.emTroca <= 0) passou = false;
    fis.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (fis.s.rpm > maxRpm) maxRpm = fis.s.rpm;
    if (usou[usou.length - 1] !== fis.s.marcha) usou.push(fis.s.marcha);
    if (t100 === null && fis.s.v * 3.6 >= 100) t100 = t;
    if (et === null && fis.s.x >= dist) { et = t; trap = fis.s.v * 3.6; break; }
  }
  return {
    id: id, et: et, trap: trap, t100: t100, maxRpm: Math.round(maxRpm),
    marchas: usou.join('>'), n: fis.cfg.marchas.length,
    final: +fis.cfg.final.toFixed(2), caixaPadrao: caixaPadrao.join('/'),
    finalPadrao: +finalPadrao.toFixed(2),
    nan: !isFinite(et) || et === null
  };
}

console.log('CARRO            | CAIXA PROPRIO (5/6m)            | ET402 padrao x proprio | trap   | 0-100 | NaN');
console.log('-----------------|--------------------------------|------------------------|--------|-------|----');
var ruins = 0;
carros.forEach(function (carro) {
  var a = mede(carro.id, { caixa: false });
  var b = mede(carro.id, { caixa: true });
  if (b.nan) ruins++;
  var delta = (b.et - a.et).toFixed(2);
  console.log(
    (carro.id + '            ').slice(0, 16) + ' | ' +
    (b.n + 'm ' + b.caixaPadrao + ' -> ' + carro.marchas.join('/')).slice(0, 30) + ' | ' +
    (a.et.toFixed(2) + ' -> ' + b.et.toFixed(2) + ' s  (' + (delta > 0 ? '+' : '') + delta + ')').slice(0, 22) + ' | ' +
    (Math.round(b.trap) + ' km/h ').slice(0, 6) + ' | ' +
    (b.t100 === null ? '  -  ' : b.t100.toFixed(2)) + ' | ' + (b.nan ? 'SIM' : 'nao')
  );
});
console.log('\nNaN/estouro:', ruins, 'de', carros.length);
