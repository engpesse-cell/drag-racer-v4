// diag.js — falha nunca mais silenciosa.
//
// Regra do projeto (regras-anti-slop, item 96): "erro silencioso (catch vazio) —
// quebra sem avisar". Aqui toda falha deixa rastro com ONDE aconteceu e POR QUE,
// e o jogo segue rodando: nada de try/catch que engole o motivo.
//
// Usado pela pagina (script normal) e pelo motor_worker.js (importScripts).
// Nao depende de nada: roda antes de todo o resto.
(function (escopo) {
  var lista = [];
  var TETO = 40;                       // circular: as ultimas 40 falhas ficam legiveis

  function falhou(onde, e) {
    var motivo = (e && (e.message || e.name)) || String(e || 'sem detalhe');
    var item = { onde: onde, motivo: motivo, quando: Date.now() };
    lista.push(item);
    if (lista.length > TETO) lista.shift();
    try { console.warn('[arrancada] falhou em ' + onde + ': ' + motivo); } catch (_) { /* console ausente */ }
    return motivo;
  }

  // leitura para fora (QA/console): ARQ_DIAG.falhas()
  escopo.ARQ_DIAG = { falhas: function () { return lista.slice(); }, limpa: function () { lista.length = 0; } };
  escopo.falhou = falhou;
})(typeof self !== 'undefined' ? self : this);
