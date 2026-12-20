// Prova do pneu termico + borrachao. Nao altera nada: mede o fisica.js atual.
// 1) borrachao de 3 s com freio: temperatura por eixo e velocidade final do carro
//    (RWD ~0 / FWD ~0 / AWD > 0)
// 2) curva de aderencia: temperatura subindo, plato, queda depois do ponto
// 3) ET com pneu frio x ideal x passado do ponto
var path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'fisica.js'));
var F = global.window.Fisica;

var FICHA = {
  ferrari: { nome: 'Ferrari 458 (RWD)', massa: 1485, dist_peso: 0.42, roda: 0.335, h_cg: 0.42,
             entre_eixos: 2.65, corte: 9000, marchas: [3.08, 2.19, 1.63, 1.29, 1.04, 0.84, 0.69],
             final: 5.14, mu: 1.424, cd: 0.33, area: 1.95,
             curva: [[850, 250], [2000, 400], [3000, 470], [4000, 510], [6000, 540], [7500, 520], [8500, 490], [9000, 455]] },
  corvette: { nome: 'Corvette Z06 (RWD)', massa: 1421, dist_peso: 0.52, roda: 0.34, h_cg: 0.46,
              entre_eixos: 2.685, corte: 7000, marchas: [2.66, 1.78, 1.30, 1.00, 0.74, 0.50],
              final: 3.42, mu: 1.15, cd: 0.34, area: 1.90,
              curva: [[800, 300], [1500, 420], [2500, 520], [3500, 590], [4800, 637], [5500, 620], [6300, 560], [7000, 470]] }
};

function cria(f, extra) {
  var cfg = Object.assign({
    curva: f.curva, redline: f.corte, massa: f.massa, cilindros: 8, mu: f.mu,
    nitroHp: 0, nitroKg: 0, dist_peso: f.dist_peso, cd: f.cd, area: f.area,
    h_cg: f.h_cg, entre_eixos: f.entre_eixos, roda: f.roda
  }, extra || {});
  var c = F.cria(cfg);
  c.cfg.marchas = f.marchas.slice(); c.cfg.final = f.final;
  c.cfg.Tcap = Math.max(90, c.cfg.picoTq * 1.35);
  c.reinicia();
  return c;
}

// ---- 1) BORRACHAO: freio segurado, acelerador no fundo, 3 s -----------------------
console.log('1) BORRACHAO de 3 s (freio 1, pedal 1, 1a marcha) — RWD / FWD / AWD');
['rwd', 'fwd', 'awd'].forEach(function (tracao) {
  var c = cria(FICHA.corvette, tracao === 'awd' ? { awd: true } : { tracao: tracao });
  var dt = 0.002, t = 0;
  var amostras = [];
  for (var i = 0; i < Math.round(3 / dt); i++) {
    c.passo(dt, { pedal: 1, emb: 'auto', freio: 1 });
    t += dt;
    if (!(i % 250)) amostras.push([+t.toFixed(2), +c.s.v.toFixed(2), +c.estadoPneu().tempTraseira.toFixed(1),
                                   +c.estadoPneu().tempDianteira.toFixed(1), +Math.abs(c.s.slip).toFixed(2)]);
  }
  var p = c.estadoPneu();
  console.log('   ' + tracao.toUpperCase() + ': v final ' + c.s.v.toFixed(2) + ' m/s (' +
    (c.s.v * 3.6).toFixed(1) + ' km/h) | T traseira ' + p.tempTraseira + ' °C | T dianteira ' +
    p.tempDianteira + ' °C | slip ' + Math.abs(c.s.slip).toFixed(2) + ' | mu ' + p.mu + ' (nominal ' + p.muNominal + ')');
  console.log('      (t, v, Ttras, Tdiant, slip): ' + JSON.stringify(amostras.slice(0, 7)));
});

// ---- 2) CURVA DA JANELA: temperatura x aderencia ---------------------------------
console.log('\n2) JANELA DE ADERENCIA (composto de fabrica do Corvette: PS2) — 1 passo forcado por temperatura');
var c2 = cria(FICHA.corvette);
console.log('   T °C | mu efetivo | fator | leitura');
[30, 35, 50, 70, 90, 110, 140, 160, 190, 220, 260].forEach(function (T) {
  c2.s.tempT = T;
  var p = c2.estadoPneu();
  var barra = '='.repeat(Math.round(p.fatorJanela * 30));
  console.log('   ' + String(T).padStart(4) + ' | ' + p.mu.toFixed(3).padStart(10) + ' | ' +
    p.fatorJanela.toFixed(3) + ' | ' + barra);
});

// ---- 3) ET: frio x ideal x passado do ponto --------------------------------------
function corre(f, T, tracao) {
  var c = cria(f, tracao ? { tracao: tracao } : null);
  c.s.tempT = T; c.s.tempD = T;
  var dt = 0.002, t = 0, PA = false, t60 = null;
  while (t < 40) {
    var alvo = null;
    if (!PA && c.s.emTroca <= 0 && c.s.rpm > c.cfg.trocaEm[c.s.marcha - 1] && c.s.marcha < c.cfg.marchas.length) { alvo = c.s.marcha + 1; PA = true; }
    else if (PA && c.s.emTroca <= 0) PA = false;
    c.passo(dt, { pedal: 1, emb: 'auto', marchaAlvo: alvo });
    t += dt;
    if (t60 === null && c.s.x >= 18.288) t60 = t;
    if (c.s.x >= 402) return { et: t, t60: t60, tempFim: c.estadoPneu().tempMotriz, mu: c.estadoPneu().mu };
  }
  return null;
}
console.log('\n3) ET com o pneu em cada temperatura (mesma largada, mesma semente)');
[['corvette', 'Corvette Z06'], ['ferrari', 'Ferrari 458']].forEach(function (par) {
  var f = FICHA[par[0]];
  [[35, 'frio'], [90, 'ideal'], [220, 'passado do ponto']].forEach(function (caso) {
    var r = corre(f, caso[0]);
    console.log('   ' + par[1].padEnd(15) + ' ' + String(caso[0]).padStart(4) + ' °C (' + caso[1].padEnd(16) + '): ET ' +
      r.et.toFixed(3) + ' s | 60 ft ' + r.t60.toFixed(3) + ' s | mu ' + r.mu.toFixed(3) +
      ' | T fim ' + r.tempFim.toFixed(0) + ' °C');
  });
});
