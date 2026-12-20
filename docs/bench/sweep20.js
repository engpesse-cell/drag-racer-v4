// sweep20.js — frente 20: sensibilidade a dt (integração) no build no ar.
var exp = require('./exp.js');
var carros = ['corvette', 'ej25', 'corsa16'];
var passos = [0.0005, 0.001, 0.002, 0.004, 0.008, 0.016];

console.log('carro      passo(ms)   ET(s)   60ft(s)  trap(km/h) 0-100  marchas   patin%  ms/sim');
carros.forEach(function (id) {
  passos.forEach(function (p) {
    var r = exp.roda(id, { passo: p });
    console.log(
      (id + '          ').slice(0, 10) +
      (p * 1000).toFixed(2).padStart(8) + '  ' +
      (r.et ? r.et.toFixed(3) : '  --  ').padStart(7) + '  ' +
      (r.t60 ? r.t60.toFixed(3) : '  --  ').padStart(7) + '  ' +
      (r.trap ? r.trap.toFixed(0) : '0').padStart(9) + '  ' +
      (r.t100 ? r.t100.toFixed(2) : ' -- ').padStart(5) + '  ' +
      (r.marchas + '          ').slice(0, 10) +
      String(r.patinandoPct).padStart(6) + '  ' +
      String(r.msPorSegSimulado).padStart(6)
    );
  });
});
