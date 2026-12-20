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
    'fake-render.js',
    '/models/GLTFLoader.js',
    'rodas.js',
    'pista.js',
    'fisica.js',
    'cameras.js',
    'hud.js',
    'sfx.js',
    'som.js',
    'exposicao.js',
    'jogo.js'
  ];
  var estado = 'parado';
  var ouvintes = [];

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

  function carregaUm(src) {
    return new Promise(function (ok, falha) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { ok(src); };
      s.onerror = function () { falha(new Error('falhou: ' + src)); };
      document.body.appendChild(s);
    });
  }

  function carrega() {
    if (estado === 'carregando' || estado === 'pronto') return;
    avisa({ estado: 'carregando', passo: 0, total: FILA.length });
    watchdog();
    var i = 0;
    function proximo() {
      if (i >= FILA.length) {
        avisa({ estado: 'scripts-ok', passo: i, total: FILA.length });
        if (typeof window.__iniciaJogo === 'function') {
          try { window.__iniciaJogo(); } catch (e) { console.error('iniciaJogo', e); }
        }
        return;
      }
      var src = FILA[i++];
      carregaUm(src).then(function () {
        avisa({ estado: 'carregando', passo: i, total: FILA.length, atual: src });
        proximo();
      }).catch(function (e) {
        avisa({ estado: 'erro', erro: String(e.message || e), src: src });
        console.error(e);
      });
    }
    proximo();
  }

  window.Jogo = {
    carrega: carrega,
    estado: function () { return estado; },
    ao: function (f) { if (typeof f === 'function') ouvintes.push(f); },
    pronto: function () { return !!window.__jogo; }
  };
})();
