/* carrega-jogo.js — CARREGADOR SOB DEMANDA DO 3D (17/11)
 *
 * Motivo medido: no iPhone a aba morre/ congela ao abrir o site — nada responde, nem o
 * botão de log. A causa é carregar todo o 3D (three, pista, hud, som, engine_sim,
 * jogo.js) na abertura. Aqui NADA de 3D entra no carregamento inicial: a interface
 * (DOM) aparece em menos de 1 s e o jogo é montado só quando o jogador pede.
 *
 * Ordem obrigatória (a mesma de antes): three -> GLTFLoader -> pista -> fisica ->
 * cameras -> hud -> sfx -> som -> exposicao -> jogo.
 */
(function () {
  'use strict';
  var FILA = [
    '/three.min.js',
    '/models/GLTFLoader.js',
    'rodas.js',
    'pista.js',
    'transito.js',   // pista livre (21/11): carros na rodovia, mesma core
    'fisica.js',
    'inercia.js',    // dinâmica de carroceria portada do /_lab-inercia (22/11)
    'cameras.js',
    'pov.js',        // regulagem da câmera POV (altura, frente/trás, FOV) — 22/11
    'hud.js',
    'sfx.js',
    'som.js',
    // som-amostras.js (23/11): motor por AMOSTRAS pre-gravadas. Entra depois do som.js
    // e assume o tick/tick do motor quando a pagina consegue (SomA). O som.js continua
    // ali para o carro e como segunda rota.
    'som-amostras.js',
    'online.js',     // racha online pela sala do servidor (22/11)
    'exposicao.js',
    'jogo.js'
  ];
  var estado = 'parado';
  var ouvintes = [];
  var VER = (function () {
    try {
      var me = document.currentScript && document.currentScript.src;
      var m = me ? /[?&]v=([^&]+)/.exec(me) : null;
      return m ? m[1] : '1';
    } catch (e) { return '1'; }
  })();

  // WATCHDOG (reunião 01): se o 3D não ficar pronto em 10 s, mostra a etapa em que parou
  // em vez de deixar a tela morta.
  function watchdog() {
    var t0 = Date.now();
    var id = setInterval(function () {
      if (window.__renderer) { clearInterval(id); return; }
      if (Date.now() - t0 > 10000) {
        clearInterval(id);
        var q = document.querySelector('.aviso3d');
        if (q) {
          q.innerHTML = 'O 3D não iniciou. Parou na etapa: <b>' +
            (window.__bootEtapa || 'nenhuma etapa registrada') + '</b>.' +
            ' A interface continua funcionando — use o botão LOG e me mande o arquivo.';
          q.style.color = '#ff8b8b';
        }
      }
    }, 500);
  }

  function avisa(o) {
    estado = o.estado;
    try {
      if (o.estado === 'carregando') console.log('[3D] ' + o.passo + '/' + o.total + ' ' + (o.atual || ''));
      else console.log('[3D] ' + o.estado + (o.erro ? ' ERRO ' + o.erro : ''));
    } catch (e) {}
    ouvintes.forEach(function (f) { try { f(o); } catch (e) {} });
  }

  // MEDIDO 21/11: a fila era SERIAL — cada script só era injetado depois do onload do
  // anterior. São 990 KB em 12 requisições, todas com `cache-control: no-cache`
  // (cada uma paga a revalidação antes de baixar): o 3D esperava ~12 idas ao servidor
  // em fila indiana antes de o primeiro byte do carro sair.
  // Agora todos são inseridos de uma vez com `async = false`. Pela spec, script
  // dinâmico com async=false entra na "in-order list": baixa em PARALELO e EXECUTA
  // na ordem de inserção — three antes de GLTFLoader, GLTFLoader antes de pista, e
  // assim por diante. A ordem obrigatória documentada acima continua garantida.
  function carrega() {
    if (estado === 'carregando' || estado === 'pronto') return;
    avisa({ estado: 'carregando', passo: 0, total: FILA.length });
    watchdog();
    var feitos = 0, quebrou = null;
    var t0 = Date.now();
    window.__carregaFila = { inicio: t0, versao: VER, total: FILA.length, prontos: [], erro: null };
    function umTerminou(src) {
      feitos++;
      if (window.__carregaFila) window.__carregaFila.prontos.push({ src: src, ms: Date.now() - t0 });
      avisa({ estado: 'carregando', passo: feitos, total: FILA.length, atual: src });
      if (feitos < FILA.length) return;
      if (quebrou) return;
      window.__carregaFila.fim = Date.now() - t0;
      avisa({ estado: 'scripts-ok', passo: feitos, total: FILA.length });
      if (typeof window.__iniciaJogo === 'function') {
        try { window.__iniciaJogo(); } catch (e) { console.error('iniciaJogo', e); }
      }
    }
    FILA.forEach(function (src) {
      var s = document.createElement('script');
      // three.min.js fica de fora do cache-buster (700 KB de biblioteca, nunca muda).
      s.src = (src === '/three.min.js') ? src
        : src + (src.indexOf('?') < 0 ? '?' : '&') + 'v=' + VER;
      s.async = false;              // <- ordem de execução, não de download
      s.onload = function () { umTerminou(src); };
      s.onerror = function () {
        quebrou = src;
        if (window.__carregaFila) window.__carregaFila.erro = src;
        avisa({ estado: 'erro', erro: 'falhou: ' + src, src: src });
        umTerminou(src);
      };
      document.body.appendChild(s);
    });
  }

  window.Jogo = {
    carrega: carrega,
    estado: function () { return estado; },
    ao: function (f) { if (typeof f === 'function') ouvintes.push(f); },
    pronto: function () { return !!window.__jogo; }
  };
})();
