// s28.js — frente 28: controle de largada/tração por ALVO DE ESCORREGAMENTO, medido no build no ar.
//
// Hoje o jogo tem um limitador de torque de embreagem na janela "1ª marcha, v < 12 m/s"
// (fisica.js, Ttir = 0,97 do que o pneu aceita). Fora dessa janela o pé é 1,00:
// o torque vai inteiro na roda e o pneu escorrega até o mu cair.
// Aqui: controlador PI no pedal com alvo de slip — é o que um launch/traction control faz
// de verdade (corta torque para manter slip perto do pico de aderência).
var B = require('./lib-fis.js');
var carros = ['corvette', 'ferrari', 'ej25'];

function lc(alvo, kp, ki) {
  var I = 0;
  return function (s, dt) {
    if (s.v < 1.0) return 1;                       // parado: pé no fundo, quem limita é a embreagem
    var e = Math.abs(s.slip) - alvo;
    I = Math.max(-0.5, Math.min(1.5, I + e * dt * ki));
    return Math.max(0, Math.min(1, 1 - kp * e - I));
  };
}

console.log('frente 28 — alvo de escorregamento (slip target) | mesma ficha, mesmo motor');
console.log('base = pé 1,00 (o que o jogo faz hoje, com o limitador só na janela 1ª/v<12)\n');
console.log('carro      controle        ET(s)    dET     60ft(s)  d60    slipMax(g)  slip por marcha   t>0,15s');

carros.forEach(function (id) {
  var base = B.roda(id, {});
  function linha(nome, r) {
    var porM = Object.keys(r.slipPorMarcha).sort().map(function (g) {
      return g + ':' + r.slipPorMarcha[g].toFixed(2);
    }).join(' ');
    console.log((id + '        ').slice(0, 11) + nome.padEnd(14) + r.et.toFixed(3).padStart(7) + '  ' +
      ((r.et - base.et >= 0 ? '+' : '') + (r.et - base.et).toFixed(3)).padStart(7) + '  ' +
      r.t60.toFixed(3).padStart(7) + '  ' +
      ((r.t60 - base.t60 >= 0 ? '+' : '') + (r.t60 - base.t60).toFixed(3)).padStart(6) + '  ' +
      r.slipMax.toFixed(2) + '(g' + r.marchaPico + ')' +
      '  ' + porM.padEnd(18) + '  ' + r.tAcima.toFixed(2));
  }
  linha('base (pé 1,0)', base);
  [0.06, 0.10, 0.15, 0.25].forEach(function (alvo) {
    linha('alvo ' + alvo.toFixed(2), B.roda(id, { controle: lc(alvo, 4, 12) }));
  });
  console.log('');
});

var t0 = B.custo('corvette', {});
var t1 = B.custo('corvette', { controle: lc(0.10, 4, 12) });
console.log('custo CPU de 1 corrida de 402 m: base ' + t0.toFixed(1) + ' ms | com controle ' + t1.toFixed(1) + ' ms');
