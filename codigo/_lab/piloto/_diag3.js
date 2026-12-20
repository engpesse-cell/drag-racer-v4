// _diag3.js — estado interno da embreagem/roda na largada do Ferrari com 55 e 70 kg
global.__DBGP = 1;
var path = require('path');
global.window = {};
require(path.join(__dirname, 'piloto.js'));
require(path.join(__dirname, '../../fisica.js'));
var PILOTO = global.window.PILOTO;
var F = global.window.Fisica;

var CFG = {
  nome: 'ferrari', curva: [[1000, 320], [2000, 400], [3000, 450], [4000, 470],
    [5000, 500], [6000, 520], [7000, 530], [8000, 500], [9000, 450]],
  redline: 9000, massa: 1485, cilindros: 8, mu: 1.30, roda: 0.335,
  dist_peso: 0.42, h_cg: 0.42, entre_eixos: 2.65, awd: false
};

function roda(p) {
  var f = PILOTO.fisica(CFG, PILOTO.normaliza({ peso: p, altura: 1.75, sexo: 'm' }), 'carro');
  var cfg = Object.assign({}, CFG, { massa: f.massa, dist_peso: f.dist_peso, h_cg: f.h_cg, massaBase: CFG.massa });
  var carro = F.cria(cfg);
  carro.reinicia();
  console.log('\n=== piloto ' + p + ' kg | massa ' + carro.cfg.massa.toFixed(0) + ' ===');
  console.log('   t    v(kph)  rpm   trav  esc  Ttir   neto  cap   wRod*rel  wMot   slip   Fx');
  var dt = 0.002, t = 0, prox = 0;
  while (t < 1.6) {
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: null });
    t += dt;
    if (t >= prox && carro.s._dbg) {
      prox += 0.1;
      var d = carro.s._dbg, s = carro.s;
      console.log('  ' + t.toFixed(1) + '  ' + (s.v * 3.6).toFixed(1).padStart(6) + '  ' +
        s.rpm.toFixed(0).padStart(5) + '  ' + (d.travada ? 'SIM' : ' - ') + '  ' + (d.esc ? 'SIM' : ' - ') + '  ' +
        d.Ttir.toFixed(0).padStart(5) + '  ' + d.neto.toFixed(0).padStart(4) + '  ' + d.cap.toFixed(0).padStart(4) + '  ' +
        d.wR.toFixed(0).padStart(7) + '  ' + d.wM.toFixed(0).padStart(6) + '  ' + d.slip.toFixed(2).padStart(5) + '  ' + d.Fx.toFixed(0).padStart(5));
    }
  }
}

[55, 70].forEach(roda);
