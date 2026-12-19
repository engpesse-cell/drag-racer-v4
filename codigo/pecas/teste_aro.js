/* pecas/teste_aro.js — prova que a malha do aro obedece a ficha (dado manda, malha obedece).
 * Roda em node, sem navegador: mede a geometria gerada e compara com a ficha do catalogo.
 */
'use strict';
var AroMalha = require('./aro-malha.js');
var Rodas = require('./rodas-catalogo.js');

var falhas = 0, ok = 0;
function linha(s) { console.log(s); }

linha('=== ARO: malha x ficha ===');
linha('aro'.padEnd(28) + 'desenho'.padEnd(13) + 'ficha diam/larg/cubo'.padEnd(26) + 'malha diam/larg/cubo'.padEnd(26) + 'tri   ok');
var nomes = Object.keys(Rodas.AROS);
var desenhoDe = {};
for (var i = 0; i < nomes.length; i++) {
  var id = nomes[i];
  var a = Rodas.AROS[id];
  /* desenho: de fabrica usa estrela5; loja usa o desenho declarado no item */
  var des = a.desenho || (a.preco > 0 ? 'forjado5' : 'estrela5');
  desenhoDe[id] = des;
  var m = AroMalha.constroi(a, des);
  var md = m.medidas;
  var okLinha = m.valido;
  if (okLinha) ok++; else falhas++;
  linha(
    id.slice(0, 27).padEnd(28) +
    des.padEnd(13) +
    ((md.diametroAlvoM * 1000).toFixed(1) + '/' + (md.larguraAlvoM * 1000).toFixed(1) + '/' + (md.cuboAlvoM * 1000).toFixed(1)).padEnd(26) +
    ((md.diametroM * 1000).toFixed(1) + '/' + (md.larguraM * 1000).toFixed(1) + '/' + (md.cuboM * 1000).toFixed(1)).padEnd(26) +
    String(md.triangulos).padEnd(6) +
    (okLinha ? 'SIM' : 'NAO ' + m.erros.join('; '))
  );
}

linha('');
linha('=== ET muda o plano de montagem, nao o diametro ===');
var base = Rodas.AROS[nomes[0]];
['-10', '0', '+22'].forEach(function (delta) {
  var f = Object.assign({}, base, { et: base.et + Number(delta) });
  var m = AroMalha.constroi(f, 'estrela5');
  linha('ET ' + (base.et + Number(delta)) + ' mm -> plano em z=' + (m.medidas.zFace * 1000).toFixed(1) +
        ' mm, diametro ' + (m.medidas.diametroM * 1000).toFixed(1) + ' mm' +
        (m.valido ? ' ok' : ' FALHOU ' + m.erros.join(';')));
});

linha('');
linha('=== desenhos disponiveis (mesma ficha, malhas diferentes) ===');
Object.keys(AroMalha.DESENHOS).forEach(function (d) {
  var m = AroMalha.constroi(base, d);
  linha(d.padEnd(14) + String(m.medidas.raios).padStart(3) + ' raios  ' +
        String(m.medidas.triangulos).padStart(7) + ' tri  diam ' + (m.medidas.diametroM * 1000).toFixed(1) + ' mm  ' +
        (m.valido ? 'ok' : 'FALHOU'));
  if (!m.valido) falhas++;
});

linha('');
linha('=== resumo ===');
linha('aros conferidos: ' + nomes.length + ' | ok: ' + ok + ' | falhas: ' + falhas);
process.exit(falhas ? 1 : 0);
