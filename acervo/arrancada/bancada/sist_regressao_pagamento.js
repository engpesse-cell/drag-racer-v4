// bancada/sist_regressao_pagamento.js — TRAVA DO PAGAMENTO (Designer de Sistemas)
// Regra do contrato (03-SISTEMAS-CARROS.md): paga UMA vez por corrida, só quando o resultado
// é final; bônus de margem tem teto de 1,0 s; recorde só grava se o ET for melhor.
//
// Não é cópia: extrai `fecharCorrida()` e `premioCorrida()` do próprio jogo.js e roda com
// carros.json real, com HUD/localStorage falsos.
//
// Uso: node bancada/sist_regressao_pagamento.js [--verboso]
// Exit: 0 = contrato respeitado · 1 = regressão · 2 = não deu para medir
var fs = require('fs');
var path = require('path');
var RAIZ = path.join(__dirname, '..');
var VERBOSO = process.argv.indexOf('--verboso') >= 0;

var dados = JSON.parse(fs.readFileSync(path.join(RAIZ, 'carros.json'), 'utf8'));
// ESCOPO 16/11/26: o carro mora em carros/<id>.js (um carro = um arquivo) e carros.json e'
// so' a vitrine. O catalogo do jogo nasce da vitrine + arquivo; aqui montamos o mesmo mapa.
var CARROS = (dados.vitrine || []).map(function (v) { return { id: v.id, nome: v.nome, preco: 0 }; });
var PREMIOS = dados.premios || {};
var PRECO_MAX = 1;                                   // carro nao tem preco -> fator vale 1
var PORID = {};
CARROS.forEach(function (c) { PORID[c.id] = c; });
var CARRO_UNICO = (CARROS[0] || {}).id || 'ferrari';

function extrai(nomeFuncao, fonte) {
  var src = fonte || fs.readFileSync(process.env.SIST_JOGO || path.join(RAIZ, 'jogo.js'), 'utf8');
  var ini = src.indexOf('function ' + nomeFuncao + '(');
  if (ini < 0) return null;
  var abre = src.indexOf('{', src.indexOf(')', ini));
  if (abre < 0) return null;
  var nivel = 0;
  for (var i = abre; i < src.length; i++) {
    var ch = src[i];
    if (ch === '{') nivel++;
    else if (ch === '}') { nivel--; if (nivel === 0) return src.slice(ini, i + 1); }
  }
  return null;
}
var txtFecha = extrai('fecharCorrida'), txtPremio = extrai('premioCorrida');
if (!txtFecha || !txtPremio) { console.error('FALHA: fecharCorrida/premioCorrida não achados em jogo.js'); process.exit(2); }

function novoJogo() {
  var mensagens = [], gravacoes = 0;
  var HUD = { mensagem: function (t, cls, ms) { mensagens.push({ t: t, cls: cls }); } };
  var fabrica = new Function(
    'PREMIOS', 'PRECO_MAX', 'porId', 'save', 'gravaSave', 'HUD', 'fmt', 'resultado', 'carroAtualId', 'dist', 'pagoInicial',
    'teleAtual', 'TETO_TELE',
    'var pagoNestaCorrida = pagoInicial;\n' + txtPremio + '\n' + txtFecha +
    '\nreturn { fecha: fecharCorrida, pago: function () { return pagoNestaCorrida; },' +
    ' setResultado: function (r) { resultado = r; }, setCarro: function (id) { carroAtualId = id; },' +
    ' setDist: function (d) { dist = d; }, setPago: function (p) { pagoNestaCorrida = p; } };'
  );
  var save = { v: 2, cr: 0, carro: 'kohler', tem: ['kohler'], vitorias: 0, corridas: 0, recorde: {}, ts: 0 };
  // (o save do teste e' so' caixa: o pagamento nao olha posse, olha o carro da corrida)
  var api = fabrica(PREMIOS, PRECO_MAX, PORID, save, function () { gravacoes++; }, HUD,
    function (n) { return String(n); }, null, CARRO_UNICO, 402, null, null, 50);
  api.save = save;
  api.mensagens = mensagens;
  api.gravacoes = function () { return gravacoes; };
  return api;
}

var falhas = [];
function caso(nome, fn) {
  var r;
  try { r = fn(); } catch (e) { falhas.push(nome + ' → explodiu: ' + e.message); return; }
  if (r !== true) falhas.push(nome + ' → ' + r);
  else if (VERBOSO) console.log('ok  ' + nome);
}

// 1. sem resultado final não entra dinheiro nenhum
caso('resultado nulo → não paga', function () {
  var j = novoJogo();
  j.fecha();
  if (j.save.cr !== 0) return 'pagou ' + j.save.cr + ' sem resultado';
  if (j.pago() !== null) return 'marcou pago=' + j.pago();
  if (j.gravacoes() !== 0) return 'gravou save sem ter pago';
  return true;
});

// 2. carro fora do catálogo não paga
caso('carro inexistente → não paga', function () {
  var j = novoJogo();
  j.setResultado({ venceu: true, dif: 0.4, et: 20 });
  j.setCarro('nao-existe');
  j.fecha();
  if (j.save.cr !== 0) return 'pagou com carro inexistente: ' + j.save.cr;
  return true;
});

// 3. paga UMA vez por corrida — a segunda chamada não duplica carteira
caso('paga uma vez por corrida', function () {
  var j = novoJogo();
  j.setResultado({ venceu: true, dif: 0.2, et: 20.5 });
  j.fecha();
  var primeiro = j.save.cr, corridas = j.save.corridas;
  j.fecha(); j.fecha();
  if (j.save.cr !== primeiro) return 'pagou de novo: ' + j.save.cr + ' depois de ' + primeiro;
  if (j.save.corridas !== corridas) return 'contou corrida 2x: ' + j.save.corridas;
  if (primeiro <= 0) return 'não pagou nada na primeira';
  if (j.gravacoes() !== 1) return 'gravou ' + j.gravacoes() + 'x (esperado 1)';
  return true;
});

// 4. derrota paga derrota (sem bônus de margem) e vitória paga mais
caso('derrota < vitória, sem bônus de margem', function () {
  var jd = novoJogo();
  jd.setResultado({ venceu: false, dif: 0.2, et: 21 });
  jd.fecha();
  var jv = novoJogo();
  jv.setResultado({ venceu: true, dif: 0.2, et: 20 });
  jv.fecha();
  var pd = PREMIOS['402'].derrota, pv = PREMIOS['402'].vitoria;
  if (jd.save.cr !== pd) return 'derrota pagou ' + jd.save.cr + ' (esperado ' + pd + ' = base, carro sem preço)';
  if (jv.save.cr !== pv + Math.round(PREMIOS['402'].bonusMargem * 0.2)) {
    return 'vitória pagou ' + jv.save.cr + ' (esperado ' + (pv + Math.round(PREMIOS['402'].bonusMargem * 0.2)) + ')';
  }
  if (jd.save.cr >= jv.save.cr) return 'derrota pagou igual ou mais que vitória';
  return true;
});

// 5. bônus de margem tem teto de 1,0 s
caso('bônus de margem satura em 1,0 s', function () {
  var a = novoJogo(); a.setResultado({ venceu: true, dif: 1.0, et: 20 }); a.fecha();
  var b = novoJogo(); b.setResultado({ venceu: true, dif: 9.9, et: 20 }); b.fecha();
  if (a.save.cr !== b.save.cr) return 'margem de 9,9 s pagou ' + b.save.cr + ' contra ' + a.save.cr + ' com 1,0 s';
  return true;
});

// 6. recorde: só grava se o ET melhorar, e é por carro+distância
caso('recorde só melhora e é por carro|distância', function () {
  var j = novoJogo();
  j.setResultado({ venceu: true, dif: 0.2, et: 21.5 }); j.fecha();
  var k = CARRO_UNICO + '|402';
  if (j.save.recorde[k] !== 21.5) return 'não gravou o primeiro ET: ' + JSON.stringify(j.save.recorde);
  j.setPago(null); j.setResultado({ venceu: true, dif: 0.2, et: 23.0 }); j.fecha();
  if (j.save.recorde[k] !== 21.5) return 'piorou o recorde para ' + j.save.recorde[k];
  j.setPago(null); j.setResultado({ venceu: true, dif: 0.2, et: 20.9 }); j.fecha();
  if (j.save.recorde[k] !== 20.9) return 'não gravou ET melhor: ' + j.save.recorde[k];
  j.setPago(null); j.setDist(804); j.setResultado({ venceu: true, dif: 0.2, et: 33 }); j.fecha();
  if (j.save.recorde[CARRO_UNICO + '|804'] !== 33) return 'recorde não separou por distância';
  return true;
});

if (falhas.length) {
  falhas.forEach(function (f) { console.log('FALHA  ' + f); });
  process.exit(1);
}
console.log('OK — pagamento respeitado: 1x por corrida, margem com teto, recorde por carro|distância (' + CARROS.length + ' carros)');
process.exit(0);
