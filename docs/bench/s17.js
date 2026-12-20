// s17.js — FRENTE 17 (trem de força: inércias rotativas e perdas)
// Perguntas medidas:
//  (1) o número da bancada v3 e o número do JOGO são o mesmo? (v3 não aplica caixa/final/mu_liso da ficha)
//  (2) qual é o fator de massa (meq/m) por marcha hoje, e como fica contra a literatura (Gillespie)
//  (3) quanto vale em ET: I_roda, I_motor, rendimento (0.92 fixo hoje)
var J = require('/root/arrancada/conhecimento/bench/lib-jogo.js');
var L = require('/root/arrancada/conhecimento/bench/lib-fis.js');

var CARROS = ['corvette', 'ferrari', 'ej25', 'corsa16'];
var out = { frente: 17, data: '2026-12-15', medido: {}, massa: {}, varredura: {} };

// (1) v3 vs jogo
out.medido.bancada = {};
CARROS.forEach(function (id) {
  var v3 = L.roda(id, {});
  var jg = J.roda(id, {});
  out.medido.bancada[id] = {
    v3_et: +v3.et.toFixed(3), jogo_et: +jg.et.toFixed(3),
    dif: +(jg.et - v3.et).toFixed(3),
    jogo_t60: +jg.t60.toFixed(3), jogo_trap: +jg.trap.toFixed(1),
    jogo_marchas: jg.marchas, jogo_final: +jg.final.toFixed(2),
    jogo_I_motor: jg.I_motor, jogo_I_roda: jg.I_roda
  };
});

// (2) fator de massa por marcha (meq/m) — o número que Gillespie chama de mass factor
CARROS.forEach(function (id) { out.massa[id] = J.massaFactor({ id: id }); });

// ficha declara I_motor/I_roda por carro; o jogo não lê (ver fisica.js:109-110)
out.medido.ficha_declarada = {};
CARROS.forEach(function (id) {
  var f = L.ficha(id);
  out.medido.ficha_declarada[id] = { I_motor: f.I_motor, I_roda: f.I_roda };
});

// (3a) I_roda
out.varredura.I_roda = {};
[2.6, 4.0, 5.0, 6.5, 8.0].forEach(function (v) {
  out.varredura.I_roda[v] = {};
  CARROS.forEach(function (id) {
    var r = J.roda(id, { iRoda: v });
    out.varredura.I_roda[v][id] = { et: +r.et.toFixed(3), t60: +r.t60.toFixed(3), trap: +r.trap.toFixed(1) };
  });
});

// (3b) I_motor
out.varredura.I_motor = {};
[0.12, 0.22, 0.30, 0.40, 0.55].forEach(function (v) {
  out.varredura.I_motor[v] = {};
  CARROS.forEach(function (id) {
    var r = J.roda(id, { iMotor: v });
    out.varredura.I_motor[v][id] = { et: +r.et.toFixed(3), t60: +r.t60.toFixed(3) };
  });
});

// (3c) rendimento (0.92 hoje, em 5 pontos do arquivo: final/rpmLar/Ttir/Tclt/Tclt2)
out.varredura.rendimento = {};
[0.92, 0.88, 0.841, 0.95].forEach(function (eff) {
  out.varredura.rendimento[eff] = {};
  CARROS.forEach(function (id) {
    var opts = {};
    if (eff !== 0.92) opts.pre = function (txt) { return txt.split('0.92').join(String(eff)); };
    var r = J.roda(id, opts).et;
    out.varredura.rendimento[eff][id] = +r.toFixed(3);
  });
});

// (3d) combo "ficha corrigida" (I_roda = 4 rodas medidas, I_motor = 1.3x, eff 0.90)
out.varredura.corrigido = {};
CARROS.forEach(function (id) {
  var f = L.ficha(id);
  var iRoda = f.I_roda * 2.5;
  var iMotor = (f.I_motor || 0.22) * 1.3;
  var r = J.roda(id, { iRoda: iRoda, iMotor: iMotor,
    pre: function (txt) { return txt.split('0.92').join('0.90'); } });
  out.varredura.corrigido[id] = {
    iRoda: +iRoda.toFixed(2), iMotor: +iMotor.toFixed(3),
    et: +r.et.toFixed(3), t60: +r.t60.toFixed(3), dif_et: +(r.et - J.roda(id, {}).et).toFixed(3)
  };
});

console.log(JSON.stringify(out, null, 1));
