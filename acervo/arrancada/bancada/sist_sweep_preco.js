// bancada/sist_sweep_preco.js — lab isolado: varre escala de preço e mede tempo até destravar
// a garagem inteira. Uso: node bancada/sist_sweep_preco.js [dist] [taxaVitoria]
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');
var dados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8'));

var DIST = process.argv[2] || '402';
var TAXA = parseFloat(process.argv[3] || '0.70');
var MARGEM_MEDIA = 0.20;
var T_CORRIDA = { '201': 15, '402': 20, '804': 30 };
var premios = dados.premios[DIST];

function mede(escala) {
  var carros = dados.carros.slice().sort(function (a, b) { return a.ordem - b.ordem; })
    .map(function (c) {
      var o = Object.assign({}, c);
      o.preco = Math.round(c.preco * escala / 100) * 100;  // preço redondo, múltiplo de 100
      return o;
    });
  var precoMax = Math.max.apply(null, carros.map(function (c) { return c.preco; }));
  function fator(c) { return precoMax ? 1 + 2 * c.preco / precoMax : 1; }
  function premio(c, v) {
    var base = v ? premios.vitoria : premios.derrota;
    var margem = v ? premios.bonusMargem * Math.min(1, MARGEM_MEDIA) : 0;
    return Math.round(base * fator(c) + margem);
  }
  var corridas = 0, linhas = [];
  carros.forEach(function (c) {
    if (!c.preco) return;
    var ev = TAXA * premio(c, true) + (1 - TAXA) * premio(c, false);
    var n = Math.ceil(c.preco / ev);
    corridas += n;
    linhas.push({ nome: c.nome, preco: c.preco, ev: Math.round(ev), n: n });
  });
  return { corridas: corridas, min: corridas * (T_CORRIDA[DIST] || 20) / 60, linhas: linhas };
}

console.log('SWEEP DE PREÇO | ' + DIST + ' m | vitória ' + Math.round(TAXA * 100) + '%\nescala  corridas  tempo   (topo: preço / corridas)\n');
[1, 2, 3, 4, 6, 8, 12].forEach(function (e) {
  var r = mede(e), topo = r.linhas[r.linhas.length - 1];
  console.log((('x' + e).padStart(6)) + String(r.corridas).padStart(9) + '  ' +
    (r.min.toFixed(0) + ' min').padStart(7) + '   ' +
    topo.preco.toLocaleString('pt-BR') + ' Cr / ' + topo.n + ' corridas');
});
