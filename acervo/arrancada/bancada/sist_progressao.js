// bancada/sist_progressao.js — LAB isolado (Designer de Sistemas)
// Prova a curva de progressao com numero: quanto entra por corrida, quantas corridas
// para comprar cada carro e quanto tempo real isso custa.
// Uso: node bancada/sist_progressao.js [dist] [taxaVitoria]
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');
var dados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8'));

var DIST = process.argv[2] || '402';
var TAXA = parseFloat(process.argv[3] || '0.70');       // vitoria esperada de quem troca bem
var MARGEM_MEDIA = 0.20;                                // s de vantagem media na vitoria
var T_CORRIDA = { '201': 15, '402': 20, '804': 30 };    // s: arvore + corrida + clique

var premios = dados.premios[DIST];
var carros = dados.carros.slice().sort(function (a, b) { return a.ordem - b.ordem; });
var precoMax = Math.max.apply(null, carros.map(function (c) { return c.preco; }));

function fator(c) { return 1 + 2 * c.preco / precoMax; }
function premio(c, venceu) {
  var base = venceu ? premios.vitoria : premios.derrota;
  var margem = venceu ? premios.bonusMargem * Math.min(1, MARGEM_MEDIA / 1.0) : 0;
  return Math.round(base * fator(c) + margem);
}
function ev(c) { return Math.round(TAXA * premio(c, true) + (1 - TAXA) * premio(c, false)); }

console.log('PROGRESSAO ' + DIST + ' m | vitoria esperada ' + Math.round(TAXA * 100) + '% | margem media ' + MARGEM_MEDIA + ' s\n');
console.log('ordem carro            preco   fator  premio(vit)  premio(der)  EV/corrida  corridas  tempo');
console.log('----- ---------------- ------- ------ ------------ ------------ ----------- --------- ------');
var corridas = 0, cr = 0;
carros.forEach(function (c) {
  var falta = c.preco;
  var n = 0;
  while (cr < c.preco) { cr += ev(c); n++; }
  corridas += n;
  var min = corridas * (T_CORRIDA[DIST] || 20) / 60;
  var saldo = cr - c.preco; cr = saldo > ev(c) ? saldo : 0;   // sobra vira saldo
  if (c.preco > 0) cr = Math.max(0, saldo - c.preco);
  console.log(
    ('  ' + c.ordem).slice(-5) + ' ' + (c.nome + '                ').slice(0, 16) + ' ' +
    (c.preco ? c.preco.toLocaleString('pt-BR') : ' gratis ').padStart(7) + ' ' +
    fator(c).toFixed(2).padStart(6) + ' ' + String(premio(c, true)).padStart(12) + ' ' +
    String(premio(c, false)).padStart(12) + ' ' + String(ev(c)).padStart(11) + ' ' +
    String(n).padStart(9) + ' ' + (min.toFixed(1) + ' min').padStart(6)
  );
  cr = 0; // conservador: cada compra consome o que entrou, sem sobra acumulada
});
console.log('\nTOTAL para destravar a garagem inteira: ' + corridas + ' corridas = ' +
  (corridas * (T_CORRIDA[DIST] || 20) / 60).toFixed(0) + ' min de jogo a ' + DIST + ' m');
