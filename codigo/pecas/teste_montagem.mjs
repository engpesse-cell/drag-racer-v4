// pecas/teste_montagem.mjs — prova ponta a ponta: montar, trocar roda, gastar pneu, prever.
// node pecas/teste_montagem.mjs
import { confere, monta, trocaPneu, trocaAro, rodaKm, previsao } from './montagem.js';

// Ferrari 458 — mesmos numeros de carros/ferrari.js
function carroFerrari() {
  return { id: 'ferrari', massa: 1485, dist_peso: 0.42, roda: 0.335, mu: 1.05, entre_eixos: 2.65 };
}

const FABRICA = { di: { aro: 'ferrari_458_diant', pneu: '235_35_20' }, te: { aro: 'ferrari_458_tras', pneu: '295_35_20' } };

let carro = carroFerrari();
console.log('--- carro de fabrica (antes) ---');
console.log('massa', carro.massa, 'kg | roda', carro.roda, 'm | mu', carro.mu);

let r = monta(carro, 'ferrari', FABRICA);
console.log('\n--- montou de fabrica ---');
console.log('ok', r.ok, '| avisos', r.avisos.length);
console.log('massa', r.carro.massa, 'kg | roda', r.carro.roda, 'm | mu', r.carro.mu,
  '| 4 rodas', r.carro.massaRodasKg, 'kg | delta', r.numeros.deltaMassaKg, 'kg');
console.log('medidas:', r.numeros.medidaDi, 'dianteiro /', r.numeros.medidaTras, 'traseiro');

console.log('\n--- 1) trocar o aro traseiro por magnesio forjado ---');
let r2 = trocaAro(r.carro, 'ferrari', 'te', 'magnesio_20x11');
console.log('ok', r2.ok, '| massa', r2.carro.massa, 'kg (-' + (r.carro.massa - r2.carro.massa).toFixed(1) + ' kg)',
  '| mu', r2.carro.mu, '| delta', r2.numeros.deltaMassaKg, 'kg');

console.log('\n--- 2) Ferrari com roda de Porsche (o caso do dono) ---');
let r3 = trocaAro(r.carro, 'ferrari', 'te', 'porsche_991_tras');
console.log('sem adaptador: ok', r3.ok, '|', r3.motivo);
let r3b = trocaAro(r.carro, 'ferrari', 'te', 'porsche_991_tras', 22);
console.log('com adaptador 22 mm: ok', r3b.ok, '|', (r3b.avisos || []).join(' / ') || 'sem aviso');

console.log('\n--- 3) pneu: trocar o traseiro por slick ---');
let r4 = trocaPneu(r.carro, 'ferrari', 'te', 'slick');
console.log('ok', r4.ok, '| mu', r4.carro.mu, '(era', r.carro.mu + ')', '| roda', r4.carro.roda, 'm');

console.log('\n--- 4) rodar 4.000 km de arrancada (estilo 1,6) com semi slick ---');
let r5 = trocaPneu(r.carro, 'ferrari', 'te', 'semi_slick');
console.log('montado: condicao tras', r5.carro.conjunto.te.condicao, '| mu', r5.carro.mu);
let km = rodaKm(r5.carro, 'ferrari', 4000, 1.6);
console.log('depois : condicao tras', km.depois.te, '| dianteiro', km.depois.di, '| mu', km.numeros.mu,
  '| careca?', km.careca);

console.log('\n--- 5) previsao de vida (loja) ---');
console.log(JSON.stringify(km.carro ? previsao(km.carro) : previsao(r5.carro), null, 1));

console.log('\n--- 6) sanidade: montar duas vezes NAO soma massa duas vezes ---');
let a = monta(carroFerrari(), 'ferrari', FABRICA);
let b = monta(a.carro, 'ferrari', FABRICA);
console.log('massa 1a', a.carro.massa, '| massa 2a', b.carro.massa, '| igual?', a.carro.massa === b.carro.massa);
