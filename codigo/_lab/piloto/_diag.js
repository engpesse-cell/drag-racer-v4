// _diag.js — por que o ET do Ferrari salta entre 55 e 70 kg de piloto?
// Imprime caixa/giro de largada e a linha do tempo de trocas, com e sem piloto.
var path = require('path');
var raiz = path.resolve(__dirname, '../..');
global.window = {};
require(path.join(__dirname, 'piloto.js'));
var PILOTO = global.window.PILOTO;
require(path.join(__dirname, '../../fisica.js'));
var F = global.window.Fisica;

var CFG = {
  nome: 'ferrari', curva: [[1000, 320], [2000, 400], [3000, 450], [4000, 470],
    [5000, 500], [6000, 520], [7000, 530], [8000, 500], [9000, 450]],
  redline: 9000, massa: 1485, cilindros: 8, mu: 1.30, roda: 0.335,
  dist_peso: 0.42, h_cg: 0.42, entre_eixos: 2.65, awd: false
};

function trace(p) {
  var cfg;
  if (p === 0) cfg = Object.assign({}, CFG, { massaBase: CFG.massa });
  else {
    var f = PILOTO.fisica(CFG, PILOTO.normaliza({ peso: p, altura: 1.75, sexo: 'm' }), 'carro');
    cfg = Object.assign({}, CFG, { massa: f.massa, dist_peso: f.dist_peso, h_cg: f.h_cg, massaBase: CFG.massa });
  }
  var carro = F.cria(cfg);
  carro.reinicia();
  var c = carro.cfg;
  console.log('\n--- piloto ' + p + ' kg | massa ' + c.massa.toFixed(0) + ' | h_cg ' + c.h_cg.toFixed(3) +
    ' | final ' + c.final.toFixed(4) + ' | rpmLar ' + c.rpmLar.toFixed(0) +
    ' | FgLar ' + c.FgLar.toFixed(0) + ' N | trocaEm ' + c.trocaEm.map(function (x) { return x.toFixed(0); }).join(','));
  var dt = 0.002, t = 0, et = null, PASSOU = false, ultima = carro.s.marcha, t100 = null;
  var amostras = [];
  while (t < 40) {
    var alvo = null;
    if (!PASSOU && carro.s.emTroca <= 0 && carro.s.rpm > c.trocaEm[carro.s.marcha - 1] &&
        carro.s.marcha < c.marchas.length) { alvo = carro.s.marcha + 1; PASSOU = true; }
    else if (PASSOU && carro.s.emTroca <= 0) PASSOU = false;
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (t100 === null && carro.s.v * 3.6 >= 100) t100 = t;
    if (carro.s.marcha !== ultima) {
      amostras.push('t=' + t.toFixed(2) + ' ->' + carro.s.marcha + ' @' + (carro.s.v * 3.6).toFixed(0) + 'km/h rpm ' + carro.s.rpm.toFixed(0));
      ultima = carro.s.marcha;
    }
    if (et === null && carro.s.x >= 402) { et = t; break; }
  }
  console.log('  ET ' + et.toFixed(3) + ' | 0-100 ' + (t100 ? t100.toFixed(2) : '--') + ' | trocas:');
  amostras.forEach(function (s) { console.log('   ' + s); });
}

[0, 55, 70, 85].forEach(trace);
