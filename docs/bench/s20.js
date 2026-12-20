// s20.js — frente 20: sensibilidade do ET ao passo de integração + independência do fps.
var exp = require('./exp2.js');
var passos = [0.00005, 0.0005, 0.001, 0.002, 0.004, 0.008, 0.016];
var carros = ['corvette', 'ej25', 'corsa16'];

console.log('=== A. mesmo carro, passo de integração variando (quadro 60 fps) ===');
console.log('carro      passo(ms)   ET(s)    60ft(s)  trap   0-100');
carros.forEach(function (id) {
  passos.forEach(function (p) {
    var r = exp.roda(id, { passo: p });
    console.log((id + '          ').slice(0, 10) + (p * 1000).toFixed(3).padStart(8) + '  ' +
      r.et.toFixed(3).padStart(7) + '  ' + r.t60.toFixed(3).padStart(7) + '  ' +
      r.trap.toFixed(1).padStart(5) + '  ' + r.t100.toFixed(2).padStart(5));
  });
  console.log('');
});

console.log('=== B. passo fixo 2 ms, quadro variando (o defeito "12 s = 13 m") ===');
console.log('carro      fps     ET(s)    60ft(s)  trap');
carros.forEach(function (id) {
  [3.4, 30, 60, 144, 240].forEach(function (fps) {
    var r = exp.roda(id, { passo: 0.002, dtQuadro: 1 / fps });
    console.log((id + '          ').slice(0, 10) + String(fps).padStart(4) + '  ' +
      r.et.toFixed(3).padStart(7) + '  ' + r.t60.toFixed(3).padStart(7) + '  ' + r.trap.toFixed(1).padStart(5));
  });
  console.log('');
});

console.log('=== C. custo CPU real (ms de CPU por corrida de ~15 s de simulação, JIT quente) ===');
console.log('carro      passo(ms)   ms/corrida   ms por segundo simulado   passos/sim');
carros.forEach(function (id) {
  [0.0005, 0.001, 0.002, 0.004, 0.008].forEach(function (p) {
    var ms = exp.custo(id, { passo: p });
    var r = exp.roda(id, { passo: p });
    console.log((id + '          ').slice(0, 10) + (p * 1000).toFixed(3).padStart(8) + '  ' +
      ms.toFixed(1).padStart(9) + '  ' + (ms / r.et).toFixed(2).padStart(20) + '  ' +
      Math.round(r.et / p).toString().padStart(9));
  });
  console.log('');
});
