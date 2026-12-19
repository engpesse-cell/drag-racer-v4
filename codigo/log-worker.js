/* log-worker.js — BATIDA AUTOMÁTICA DE LOG (17/11)
 *
 * Ordem do dono: "cria um log automático de cada acesso meu". Este worker roda FORA da
 * thread principal: se a interface travar (é o defeito atual no MacBook dele), os
 * batimentos continuam chegando aqui e eu vejo exatamente o minuto em que travou e qual
 * era a última ação registrada.
 *
 * A cada 2 s manda um POST para /_log com: sessão, tempo, ambiente e as últimas linhas
 * que a página conseguiu produzir.
 */
'use strict';

var ULTIMAS = [];
var LIMITE = 200;
var T0 = Date.now();
var AMB = {};
var SESSAO = 'sem-id';
var ENVIADOS = 0;

self.onmessage = function (ev) {
  var d = ev.data || {};
  if (d.tipo === 'inicio') {
    AMB = d.ambiente || {};
    SESSAO = d.sessao || SESSAO;
    return;
  }
  if (d.tipo === 'linha') {
    ULTIMAS.push(d.linha);
    if (ULTIMAS.length > LIMITE) ULTIMAS.shift();
    return;
  }
  if (d.tipo === 'lote') {
    (d.linhas || []).forEach(function (l) {
      ULTIMAS.push(l);
      if (ULTIMAS.length > LIMITE) ULTIMAS.shift();
    });
  }
};

function envia(motivo) {
  var corpo = JSON.stringify({
    sessao: SESSAO,
    tipo: 'batida',
    motivo: motivo,
    ms_desde_abertura: Date.now() - T0,
    enviados: ++ENVIADOS,
    ambiente: AMB,
    linhas: ULTIMAS.slice(-60)
  });
  try {
    fetch('/_log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpo,
      keepalive: true
    }).catch(function () {});
  } catch (e) {}
}

enviarPrimeiro();

function enviarPrimeiro() {
  envia('abertura');
  setInterval(function () { envia('batida'); }, 2000);
}
