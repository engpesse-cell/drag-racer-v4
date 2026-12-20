// s13.js — frente 13: sensibilidade do pneu à carga (load sensitivity), medido no build no ar.
//
// Hoje o código faz Fgrip = mu(slip) * fJan * Fz  (Coulomb puro: F ∝ Fz).
// A literatura mede F ∝ Fz^k, com k entre 0,82 e 0,95 -> mu CAI quando a carga sobe.
// Aqui: Fgrip = mu * Fz0 * (Fz/Fz0)^k, com Fz0 = carga estática do eixo motriz.
var B = require('./lib-fis.js');
var carros = ['corvette', 'ferrari', 'ej25', 'corsa16'];

function monta(k) {
  return function (muBase, Fz, c) {
    var Fz0 = c.massa * 9.81 * (c.awd ? 1 : c.dist_peso);
    return muBase * Fz0 * Math.pow(Fz / Fz0, k);
  };
}

console.log('frente 13 — load sensitivity | mesmo carro, mesma ficha, só muda o expoente k de Fz');
console.log('k=1,000 é o código atual (Coulomb). k=0,893 (MDPI 2025, pneu de passeio); 0,95 (OptimumG, pneu de competição); 0,82 (tabela Wikipedia/SAE)\n');
console.log('carro      k       ET(s)    dET     60ft(s)  d60ft   trap    slipMax(marcha)');

carros.forEach(function (id) {
  var base = null;
  [1.0, 0.95, 0.893, 0.82].forEach(function (k) {
    global.__fgrip = k === 1.0 ? null : monta(k);
    var r = B.roda(id, {});
    if (k === 1.0) base = r;
    console.log((id + '        ').slice(0, 11) +
      String(k).padEnd(6) + r.et.toFixed(3).padStart(7) + '  ' +
      ((r.et - base.et >= 0 ? '+' : '') + (r.et - base.et).toFixed(3)).padStart(7) + '  ' +
      r.t60.toFixed(3).padStart(7) + '  ' +
      ((r.t60 - base.t60 >= 0 ? '+' : '') + (r.t60 - base.t60).toFixed(3)).padStart(7) + '  ' +
      r.trap.toFixed(1).padStart(6) + '  ' + r.slipMax.toFixed(3) + '(g' + r.marchaPico + ')');
  });
  global.__fgrip = null;
  console.log('');
});

// custo: o pow() por passo
var t = B.custo('corvette', {});
global.__fgrip = monta(0.893);
var t2 = B.custo('corvette', {});
global.__fgrip = null;
console.log('custo CPU de 1 corrida de 402 m (melhor de 5): sem k = ' + t.toFixed(1) + ' ms | com k = ' + t2.toFixed(1) + ' ms');

// carga no eixo motriz na largada (mostra POR QUE o expoente importa aqui)
var c = B.ficha('corvette');
var Fz0 = c.massa * 9.81 * c.dist_peso;
console.log('\nCorvette: Fz estático no eixo motriz = ' + Fz0.toFixed(0) + ' N de ' +
  (c.massa * 9.81).toFixed(0) + ' N de peso; com ax = 12 m/s² a transferência põe ' +
  (c.massa * 12 * c.h_cg / c.entre_eixos).toFixed(0) + ' N a mais -> Fz/Fz0 = ' +
  (1 + (c.massa * 12 * c.h_cg / c.entre_eixos) / Fz0).toFixed(3));
