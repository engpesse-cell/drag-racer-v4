/* log.js — BOTÃO DE LOG DO DRAG RACER V4 (17/11)
 *
 * Ordem do dono: "cria um botão de gerar log que monitora tudo desde a hora que eu
 * entrar no site". Então este arquivo é carregado PRIMEIRO no <head>, grava desde o
 * primeiro byte e não depende de nenhum outro script do jogo.
 *
 * O que grava:
 *  - build no ar (md5 dos .js publicados) e ambiente (UA, viewport, dpr, toque)
 *  - tempos: DCL, load, primeiro paint e tarefas longas (>200 ms) — o congelamento
 *  - todo toque/clique: alvo, coordenada, e QUEM estava no topo daquele ponto
 *  - se houve handler naquele alvo (é isso que separa "botão morto" de "clique engolido")
 *  - console.error/warn, exceções, promises rejeitadas, requisições que falharam
 *  - trocas de tela (HUB.abre / HUB.fecha)
 *
 * Saída: um .txt baixado (e, se o download falhar, o texto aberto em nova aba).
 */
(function () {
  'use strict';
  var T0 = Date.now();
  var LOG = [];
  var SESSAO = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  var WORKER = null;
  try {
    WORKER = new Worker('/log-worker.js');
    WORKER.onerror = function () { WORKER = null; };
  } catch (e) { WORKER = null; }
  var LIMITE = 4000;

  function t() { return '+' + (Date.now() - T0) + 'ms'; }
  function add(tipo, txt) {
    var linha = t() + ' [' + tipo + '] ' + txt;
    if (LOG.length < LIMITE) LOG.push(linha);
    try { if (WORKER) WORKER.postMessage({ tipo: 'linha', linha: linha }); } catch (e) {}
  }
  function sel(el) {
    if (!el || !el.tagName) return '?';
    var s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    if (el.className && typeof el.className === 'string') {
      s += '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.');
    }
    var txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 28);
    return s + (txt ? ' "' + txt + '"' : '');
  }
  function pilha(x, y) {
    try {
      var ps = document.elementsFromPoint(x, y) || [];
      return ps.slice(0, 3).map(sel).join(' > ');
    } catch (e) { return 'sem elementsFromPoint'; }
  }
  function temAcao(el) {
    var e = el;
    while (e && e !== document) {
      if (e.__acao || e.onclick) return sel(e);
      e = e.parentElement;
    }
    return 'NENHUM';
  }

  // ---------- ambiente
  var amb = {
    quando: new Date().toISOString(),
    url: location.href,
    ua: navigator.userAgent,
    plataforma: navigator.platform,
    tela: screen.width + 'x' + screen.height,
    janela: innerWidth + 'x' + innerHeight,
    dpr: devicePixelRatio,
    toque: ('ontouchstart' in window) + '/' + (navigator.maxTouchPoints || 0),
    memoria: navigator.deviceMemory || 'n/d',
    idioma: navigator.language
  };

  // ---------- build (md5 publicado)
  var BUILD = 'lendo…';
  try {
    fetch('/versoes.json', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { BUILD = JSON.stringify(j); add('build', BUILD); })
      .catch(function () { BUILD = 'sem versoes.json'; });
  } catch (e) { BUILD = 'erro build'; }

  // ---------- erros
  addEventListener('error', function (ev) {
    add('erro', (ev.message || 'erro') + ' @ ' + (ev.filename || '?') + ':' + (ev.lineno || 0) +
      (ev.error && ev.error.stack ? '\n    ' + String(ev.error.stack).split('\n').slice(0, 4).join('\n    ') : ''));
  }, true);
  addEventListener('unhandledrejection', function (ev) {
    add('promise', String(ev.reason && (ev.reason.message || ev.reason)).slice(0, 300));
  });
  ['error', 'warn'].forEach(function (nivel) {
    var orig = console[nivel];
    console[nivel] = function () {
      try {
        add('console.' + nivel, Array.prototype.slice.call(arguments).map(function (a) {
          return (typeof a === 'string' ? a : JSON.stringify(a));
        }).join(' ').slice(0, 400));
      } catch (e) {}
      return orig.apply(console, arguments);
    };
  });

  // ---------- rede
  addEventListener('offline', function () { add('rede', 'OFFLINE'); });
  addEventListener('online', function () { add('rede', 'ONLINE'); });

  // ---------- toque/clique: o que o dedo encontra
  ['pointerdown', 'touchend', 'click'].forEach(function (tipo) {
    addEventListener(tipo, function (ev) {
      if (!ev.target || (ev.target.id === 'log-flutuante')) return;
      var pt = (ev.changedTouches && ev.changedTouches[0]) || ev;
      var x = Math.round(pt.clientX || 0), y = Math.round(pt.clientY || 0);
      var alvo = sel(ev.target);
      var topo = pilha(x, y);
      var acao = temAcao(ev.target);
      var ligado = (acao === 'NENHUM') ? 'SEM ACAO' : acao;
      add(tipo, '(' + x + ',' + y + ') alvo=' + alvo + ' | topo=' + topo + ' | acao=' + ligado);
    }, true);
  });

  // ---------- trocas de tela
  function instrumentaHub() {
    if (!window.HUB || window.HUB.__logado) return false;
    var abre = HUB.abre;
    HUB.abre = function (n) {
      add('tela', 'abre(' + n + ')'); var r = abre.apply(this, arguments); return r;
    };
    if (HUB.fecha) {
      var fecha = HUB.fecha;
      HUB.fecha = function () { add('tela', 'fecha()'); return fecha.apply(this, arguments); };
    }
    HUB.__logado = true;
    add('init', 'HUB instrumentado');
    return true;
  }

  // ---------- tempos e tarefas longas
  function tempos() {
    try {
      var nav = performance.getEntriesByType('navigation')[0];
      if (nav) add('tempo', 'DCL=' + Math.round(nav.domContentLoadedEventEnd) + 'ms load=' +
        Math.round(nav.loadEventEnd) + 'ms total=' + Math.round(nav.duration) + 'ms');
      var paint = performance.getEntriesByType('paint');
      paint.forEach(function (p) { add('tempo', p.name + '=' + Math.round(p.startTime) + 'ms'); });
    } catch (e) {}
    try {
      new PerformanceObserver(function (lista) {
        lista.getEntries().forEach(function (e) {
          if (e.duration > 200) add('TRAVA', 'tarefa longa de ' + Math.round(e.duration) + 'ms');
        });
      }).observe({ entryTypes: ['longtask'] });
    } catch (e) { add('init', 'sem longtask observer'); }
  }

  // ---------- saída
  function texto() {
    var cab = [
      '===== DRAG RACER V4 — LOG DE SESSÃO =====',
      'quando: ' + amb.quando + '  (duração ' + Math.round((Date.now() - T0) / 1000) + 's)',
      'url: ' + amb.url,
      'build: ' + BUILD,
      'ua: ' + amb.ua,
      'tela: ' + amb.tela + ' | janela: ' + amb.janela + ' | dpr: ' + amb.dpr,
      'toque: ' + amb.toque + ' | memória: ' + amb.memoria + ' | idioma: ' + amb.idioma,
      'servidor: quem está no topo está gravado em cada evento (topo=)',
      '========================================='
    ].join('\n');
    return cab + '\n' + LOG.join('\n') + '\n===== FIM (' + LOG.length + ' linhas) =====\n';
  }

  function baixa() {
    var nome = 'log-dragracer-' + new Date().toISOString().replace(/[:.]/g, '-') + '.txt';
    var txt = texto();
    add('log', 'gerado: ' + txt.length + ' bytes');
    try {
      var blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = nome;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
      return;
    } catch (e) { add('log', 'download falhou: ' + e.message); }
    try { window.open('data:text/plain;charset=utf-8,' + encodeURIComponent(txt), '_blank'); } catch (e) {}
  }

  // ---------- botão
  function botao() {
    if (document.getElementById('log-flutuante')) return;
    var b = document.createElement('button');
    b.id = 'log-flutuante';
    b.type = 'button';
    b.textContent = 'LOG';
    b.setAttribute('aria-label', 'Gerar log da sessão (tecla F9)');
    // AUDITORIA UX 18/11: era um botão VERMELHO fixo no canto inferior direito, sobre a
    // lista do menu (sobreposição medida de 67x19 px sobre "Dinamômetro" e "Loja"), com
    // z-index maximo e o MESMO vermelho da ação primária do jogo — o olho lia LOG como o
    // botão principal. Agora: chip neutro no cabeçalho, fora da área de clique do menu,
    // fora da ordem de Tab (tabindex -1) e acessível por F9 ou clique.
    b.tabIndex = -1;
    b.style.cssText = [
      'position:fixed', 'right:172px', 'top:20px', 'z-index:2147483647',
      'min-width:52px', 'min-height:28px', 'padding:0 12px',
      'background:rgba(8,10,13,.72)', 'color:rgba(232,228,218,.62)', 'border:1px solid rgba(232,228,218,.18)',
      'border-radius:3px',
      'font:600 11px/1 system-ui,-apple-system,sans-serif', 'letter-spacing:.18em',
      'touch-action:manipulation',
      '-webkit-tap-highlight-color:transparent', 'cursor:pointer'
    ].join(';');
    var dedo = 0;
    b.addEventListener('pointerdown', function (ev) { dedo = Date.now(); ev.stopPropagation(); }, true);
    b.addEventListener('touchend', function (ev) { if (Date.now() - dedo < 1200) { ev.preventDefault(); ev.stopPropagation(); baixa(); } }, true);
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); baixa(); }, true);
    document.body.appendChild(b);
  }

  function inicia() {
    add('init', 'log iniciado');
    // PROVA DE BUILD REAL: quais scripts o navegador dele efetivamente carregou.
    try {
      var sr = [].map.call(document.querySelectorAll('script[src]'), function (e) { return e.getAttribute('src'); });
      add('scripts', sr.join(' | '));
      add('globais', 'THREE=' + (typeof window.THREE) + ' __jogo=' + (typeof window.__jogo) +
          ' Jogo=' + (typeof window.Jogo) + ' HUB=' + (typeof window.HUB));
    } catch (e) {}
    try {
      if (WORKER) WORKER.postMessage({ tipo: 'inicio', sessao: SESSAO, ambiente: amb });
    } catch (e) {}
    // batida imediata também pela thread principal (se o worker não existir)
    try {
      navigator.sendBeacon && navigator.sendBeacon('/_log', new Blob([JSON.stringify({
        sessao: SESSAO, tipo: 'abertura-principal', ambiente: amb
      })], { type: 'application/json' }));
    } catch (e) {}
    tempos();
    botao();
    // ATALHO DE TECLADO (ordem do dono 18/11: jogar sem mouse). F9 baixa o log sem tirar o
    // foco do menu e sem botão atrapalhando a tela.
    window.addEventListener('keydown', function (ev) {
      if (ev.key === 'F9' || (ev.altKey && (ev.key === 'l' || ev.key === 'L'))) {
        ev.preventDefault();
        try { baixa(); } catch (e) {}
      }
    }, true);
    instrumentaHub();
    var n = 0;
    var iv = setInterval(function () {
      if (instrumentaHub() || ++n > 40) clearInterval(iv);
    }, 500);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inicia);
  } else { inicia(); }
})();
