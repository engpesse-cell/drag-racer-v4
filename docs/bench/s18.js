// s18.js — frente 18: diferencial, medido na física do build no ar.
// share = fração da reação de torque que chega às rodas (1 = eixo rígido sem braço de reação).
var exp = require('./exp2.js');
var carros = [
  { id: 'corvette', bitola: 1.578, roda: 0.34 },
  { id: 'ej25', bitola: 1.520, roda: 0.33 },
  { id: 'corsa16', bitola: 1.380, roda: 0.29 }
];

console.log('carro      modelo              share   ET(s)    dET    60ft(s)  d60ft   trap');
carros.forEach(function (c) {
  var base = exp.roda(c.id, {});
  console.log((c.id + '          ').slice(0, 10) + 'ATUAL (Fz do eixo num pneu)    -  ' +
    base.et.toFixed(3).padStart(7) + '     0' + base.t60.toFixed(3).padStart(8) + '      0' +
    base.trap.toFixed(1).padStart(7));
  [1, 2.5, 4.0, 1e9].forEach(function (tbr) {
    [1.0, 0.5, 0.0].forEach(function (sh) {
      var r = exp.roda(c.id, { diff: { tbr: tbr, bitola: c.bitola, roda: c.roda, share: sh } });
      console.log((c.id + '          ').slice(0, 10) +
        ('TBR ' + (tbr >= 1e9 ? 'inf (spool)' : tbr)).padEnd(19) + '  ' +
        String(sh).padStart(4) + '  ' +
        r.et.toFixed(3).padStart(7) + '  ' + (r.et - base.et >= 0 ? '+' : '') + (r.et - base.et).toFixed(3).padStart(6) +
        r.t60.toFixed(3).padStart(8) + '  ' + (r.t60 - base.t60 >= 0 ? '+' : '') + (r.t60 - base.t60).toFixed(3).padStart(6) +
        r.trap.toFixed(1).padStart(7));
    });
  });
  console.log('');
});
