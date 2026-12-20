// _diag2.js — o que acontece nos primeiros 3 s da largada do Ferrari com 55 e 70 kg de piloto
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
  var c = carro.cfg;
  console.log('\n=== piloto ' + p + ' kg | massa ' + c.massa.toFixed(0) + ' | 1a x final = ' +
    (c.marchas[0] * c.final).toFixed(3) + ' | Tcap ' + c.Tcap.toFixed(0) + ' | rpmLar ' + c.rpmLar.toFixed(0));
  console.log('   t     v(kph)  rpm   slip  Fx(N)   FzL(N)  ax(m/s2)  patinando');
  var dt = 0.002, t = 0, prox = 0;
  while (t < 3.2) {
    carro.passo(dt, { pedal: t > 0.05 ? 1 : 0, emb: 'auto', marchaAlvo: null });
    t += dt;
    if (t >= prox) {
      prox += 0.2;
      var s = carro.s;
      var FzLbase = c.massa * 9.81 * (c.awd ? 1.0 : c.dist_peso);
      var FzL = FzLbase + (c.massa * s.ax * c.h_cg / c.entre_eixos);
      console.log('  ' + t.toFixed(2) + '   ' + (s.v * 3.6).toFixed(1).padStart(6) + '  ' +
        s.rpm.toFixed(0).padStart(5) + '  ' + s.slip.toFixed(2).padStart(5) + '  ' +
        s.Fx.toFixed(0).padStart(6) + '  ' + FzL.toFixed(0).padStart(6) + '  ' +
        s.ax.toFixed(2).padStart(7) + '   ' + (s.patinando ? 'SIM' : '-'));
    }
  }
}

[55, 70].forEach(roda);
