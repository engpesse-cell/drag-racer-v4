// hud.js — o painel e o fluxo de telas da ARRANCADA.
//
// Duas responsabilidades:
//   1) o painel de corrida: conta-giro, velocimetro, cambio em H e leituras do motor
//      (canvas nos relogios, DOM no resto);
//   2) o fluxo de telas: MENU -> GARAGEM -> CORRIDA -> RESULTADO -> GARAGEM, mais
//      PAUSA e CONFIGURACOES. Todo estado tem botao na tela: nenhum caminho termina
//      sem saida (era o beco sem saida que o Engenheiro apontou).
//
// Contrato com jogo.js (nao mudei nada la): ele chama HUD.resultado(dados) no fim da
// corrida e HUD.resultado(null) ao comecar outra. As acoes daqui entram pela API que
// ele mesmo publica em window.__jogo (reinicia / garagem / escolhe).
//
// PAUSA: nao e' veu em cima de jogo rodando. O laco do jogo e' requestAnimationFrame,
// e este arquivo carrega ANTES de jogo.js — entao a corrente de quadros e' retida aqui:
// pausado, o proximo quadro nao e' reagendado, e fisica, cronometro e som param de
// verdade. Ao voltar, o tempo pausado e' descontado do timestamp (o jogo nao "pula").

window.HUD = (function () {
  // GUARDA (17/11): hud.js chamava falhou() assumindo window.falhou do diag.js — no log do
  // dono isso virou "Can't find variable: falhou" 9x. Fallback local dentro do escopo.
  var falhou = (typeof window !== 'undefined' && typeof window.falhou === 'function')
    ? window.falhou
    : function (onde, e) { try { console.warn('[arrancada] falhou em ' + onde + ': ' + ((e && e.message) || e)); } catch (_) {} };
  var el = {}, cv = {}, ctx = {}, tUltimo = 0;
  var TINTA = '#0b0e12', PAPEL = '#e8e4da', APAGADO = '#6c757d', VERMELHO = '#c0392b',
      AMBAR = '#e9a63e', VERDE = '#3fa46a';

  function ce(tag, cls, pai, txt) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (txt !== undefined) d.textContent = txt;
    (pai || document.body).appendChild(d);
    return d;
  }
  function $(id) { return document.getElementById(id); }

  // ================================================================ CONFIGURACAO
  var CHAVE = 'arrancada.cfg.v1';
  var cfg = { som: true, qualidade: 'alto' };
  var PIXEL = { alto: 1.6, medio: 1.2, baixo: 0.8 };
  (function leCfg() {
    try {
      var j = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (j && typeof j === 'object') {
        if (typeof j.som === 'boolean') cfg.som = j.som;
        if (/^(alto|medio|baixo)$/.test(j.qualidade)) cfg.qualidade = j.qualidade;
      }
    } catch (e) { falhou('cfg:ler', e); }  // save corrompido: cai no padrao, mas o motivo fica registrado
  })();
  function salvaCfg() {
    try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); }
    catch (e) { falhou('cfg:gravar', e); }
  }

  // ================================================================ PAUSA (congela o TEMPO)
  // Nao se para o requestAnimationFrame: pagina congelada deixa de receber clique e some
  // do compositor. Em vez disso o timestamp entregue ao jogo fica CONSTANTE enquanto a
  // pausa dura — dt = 0. Fisica, cronometro e camera nao avancam um passo, e o laco
  // continua vivo (a tela responde, a interface nao morre).
  var _raf = (window.requestAnimationFrame || function (f) {
    return setTimeout(function () { f(performance.now()); }, 16);
  }).bind(window);
  var pausado = false, desloc = 0, tsPausa = 0, ultimoTs = 0;

  function agenda(cb) {
    return _raf(function (ts) {
      var t = ts - desloc;
      // NUNCA anda para tras. Um dt negativo (jitter de timestamp, retorno de pausa)
      // deixa o acumulador da fisica negativo e o carro nao anda mais — foi esse o
      // defeito medido no teste do fluxo.
      if (t < ultimoTs) t = ultimoTs;
      if (pausado) { cb(ultimoTs); return; }   // dt = 0: tempo parado, laco vivo
      ultimoTs = t;
      cb(t);
    });
  }
  window.requestAnimationFrame = function (cb) {
    return agenda(typeof cb === 'function' ? cb : function () {});
  };

  function pausar() {
    if (pausado) return false;
    pausado = true; tsPausa = performance.now();
    document.body.classList.add('jogo-pausado');
    aplicaSom();
    return true;
  }
  function retomar() {
    if (!pausado) return false;
    desloc += performance.now() - tsPausa;   // o tempo pausado nao entra no jogo
    pausado = false;
    document.body.classList.remove('jogo-pausado');
    aplicaSom();
    return true;
  }

  // ================================================================ SOM
  // O motor (AudioWorklet) e o SFX dividem o mesmo AudioContext (window.__ctxAudio).
  // Silenciar = suspender o contexto; e' o unico jeito de calar o motor sem tocar no som.js.
  function aplicaSom() {
    var c = window.__ctxAudio;
    var mudo = !cfg.som || pausado;
    if (window.SFX && SFX.liga) SFX.liga(cfg.som);
    if (!c) return;
    try {
      if (mudo && c.state === 'running') c.suspend();
      else if (!mudo && c.state === 'suspended') c.resume();
    } catch (e) { falhou('audio:suspender', e); }  // contexto morto pelo navegador: som cai, HUD continua
  }
  // o jogo religa o audio sozinho ao apertar ESPACO; se o som esta desligado, volta a calar
  function instalaSom() {
    if (window.Som && !Som.__hudSom && typeof Som.ligaAudio === 'function') {
      var orig = Som.ligaAudio;
      Som.ligaAudio = function () {
        var p = orig.apply(Som, arguments);
        if (p && p.then) p.then(function (ok) { aplicaSom(); return ok; });
        return p;
      };
      Som.__hudSom = true;
    }
    aplicaSom();
  }

  // ================================================================ QUALIDADE
  // O renderer e' criado dentro de jogo.js. Aqui o construtor e' embrulhado (hud.js
  // carrega antes) para guardar a instancia e LIMITAR o pixelRatio: a qualidade e' a
  // resolucao de render, e ela muda ao vivo (setPixelRatio reaplica o tamanho).
  (function instalaRenderer() {
    var T = window.THREE;
    if (!T || !T.WebGLRenderer || T.WebGLRenderer.__arrancada) return;
    var Orig = T.WebGLRenderer;
    function W(p) {
      var r = new Orig(p);
      el.renderer = r;
      if (r.setPixelRatio) {
        var origSet = r.setPixelRatio.bind(r);
        r.setPixelRatio = function (v) {
          var dpr = window.devicePixelRatio || 1;
          var teto = Math.min(dpr, PIXEL[cfg.qualidade] || 1.6);
          return origSet(Math.min(v, teto));
        };
      }
      return r;
    }
    W.prototype = Orig.prototype;
    W.__arrancada = true;
    T.WebGLRenderer = W;
  })();

  function aplicaQualidade() {
    var r = el.renderer;
    if (!r || !r.setPixelRatio) return false;
    var dpr = window.devicePixelRatio || 1;
    r.setPixelRatio(Math.min(dpr, 1.6));   // o teto da qualidade e' aplicado no embrulho
    return true;
  }

  // ================================================================ MONTAGEM DO HUD
  function monta(pai) {
    if (el.raiz) return el;
    var raiz = $('hud');
    if (!raiz) { raiz = ce('div', '', pai || document.body); raiz.id = 'hud'; }
    el.raiz = raiz;

    // ---- arvore de largada em eco (so existe antes de largar)
    var arv = ce('div', 'arvore', raiz); arv.id = 'arvore';
    var col = [];
    for (var c = 0; c < 2; c++) {
      var cu = ce('div', 'arv-col', arv);
      var luzes = [];
      for (var i = 0; i < 3; i++) luzes.push(ce('div', 'arv-luz', cu));
      luzes.push(ce('div', 'arv-luz verde', cu));
      luzes.push(ce('div', 'arv-luz vermelho', cu));
      col.push(luzes);
    }
    el.arvore = arv; el.col = col;

    // ---- faixa de cima: tempo / distancia / reacao | pausa
    var topo = ce('div', 'hud-topo', raiz);
    var esq = ce('div', 'hud-esq', topo);
    el.tempo = ce('div', 'hud-tempo', esq, '0.000');
    el.tempoUn = ce('span', 'hud-un', el.tempo, 's');
    var meio = ce('div', 'hud-meio', topo);
    el.dist = ce('div', 'hud-dist', meio, '0 m');
    el.reacao = ce('div', 'hud-reacao', meio, '');
    var dir = ce('div', 'hud-dir', topo);
    el.btPausa = ce('button', 'hud-pausa', dir);
    el.btPausa.setAttribute('aria-label', 'pausar');
    ce('i', '', el.btPausa); ce('i', '', el.btPausa);
    el.plano = ce('div', 'hud-plano', dir, '');

    // ---- painel de baixo: conta-giro | velocimetro | cambio | leituras
    var base = ce('div', 'hud-base', raiz);
    var g1 = ce('div', 'hud-rel', base);
    var cvT = ce('canvas', '', g1); cvT.width = 260; cvT.height = 260;
    ce('div', 'hud-rot', g1, 'CONTA-GIRO');
    cv.tac = cvT; ctx.tac = cvT.getContext('2d');

    var g2 = ce('div', 'hud-rel pequeno', base);
    var cvV = ce('canvas', '', g2); cvV.width = 190; cvV.height = 190;
    ce('div', 'hud-rot', g2, 'KM/H');
    cv.vel = cvV; ctx.vel = cvV.getContext('2d');

    // celular: mostrador de 86 px nao se le — no lugar dele, o numero
    var gv = ce('div', 'hud-velnum', base);
    el.velNum = ce('b', '', gv, '0');
    ce('span', '', gv, 'km/h');

    var g3 = ce('div', 'hud-cambio', base);
    el.marcha = ce('div', 'hud-marcha', g3, 'N');
    var hShift = ce('canvas', '', g3); hShift.width = 150; hShift.height = 150;
    cv.shift = hShift; ctx.shift = hShift.getContext('2d');

    // ---- LEITURAS: um instrumento, tres niveis de prioridade
    //   1. shift lights (leitura de relance, tempo critico)
    //   2. nitro  — unico recurso que o piloto administra (barra alta)
    //   3. acelerador — espelho do proprio comando (barra fina)
    //   0. agua   — estado ambiente: fica quieta em cinza e so grita quando esquenta
    var g4 = ce('div', 'hud-leituras', base);
    var lTopo = ce('div', 'leit-topo', g4);
    el.leds = ce('div', 'hud-leds', lTopo);
    el.ledsItens = [];
    for (var l = 0; l < 10; l++) el.ledsItens.push(ce('b', '', el.leds));
    el.agua = ce('div', 'leit-agua', lTopo);
    ce('i', 'pt', el.agua);
    ce('span', 'tx', el.agua, 'ÁGUA');
    el.aguaN = ce('b', '', el.agua, '—');

    el.lnNitro = ce('div', 'leit-linha nitro', g4);
    var rotN = ce('div', 'leit-rot', el.lnNitro);
    ce('span', '', rotN, 'NITRO');
    el.nitroN = ce('b', '', rotN, '');
    el.nitro = ce('div', 'hud-barra', el.lnNitro);
    el.nitroB = ce('i', '', el.nitro);

    el.lnAcc = ce('div', 'leit-linha acc', g4);
    var rotA = ce('div', 'leit-rot', el.lnAcc);
    ce('span', '', rotA, 'ACELERADOR');
    el.pedalN = ce('b', '', rotA, '0%');
    el.pedal = ce('div', 'hud-barra', el.lnAcc);
    el.pedalB = ce('i', '', el.pedal);

    // ---- mensagem central
    el.msg = ce('div', 'hud-msg', raiz);
    // ---- linha de ESTADO (falha de som, sem conexao): discreta, fora do #hud para
    //      aparecer tambem na garagem (o #hud so acende na corrida). Pedido do
    //      Designer de Som: nada de banner central tampando o carro.
    el.status = document.getElementById('arrancada-status');
    if (!el.status) {
      el.status = ce('div', '', document.body);
      el.status.id = 'arrancada-status';
    }
    el.status.setAttribute('role', 'status');
    el.status.setAttribute('aria-live', 'polite');
    // ---- dica de controle
    el.dica = ce('div', 'hud-dica', raiz,
      'ESPAÇO acelera · ↑ ↓ troca de marcha · N nitro · C câmera · ESC pausa');

    telas();
    ligaBotoes();
    instalaSom();
    observaPalco();
    abreMenu();          // a garagem ja esta montada embaixo: o menu e' a porta de entrada
    return el;
  }

  // ================================================================ TELAS DE FLUXO
  function telas() {
    // ---------- MENU
    var menu = ce('div', 'tela', document.body);
    menu.id = 'menu';
    var mi = ce('div', 'menu-in', menu);
    ce('div', 'menu-olho', mi, 'MOTORES MEDIDOS NO DYNO');
    ce('h1', 'menu-t', mi, 'DRAG RACER V4');
    ce('div', 'menu-regua', mi);
    ce('p', 'menu-s', mi,
      'Escolha o motor, largue na árvore e cruze a meta. O tempo é medido — o som é o motor calculando cada explosão.');
    var mb = ce('div', 'menu-bt', mi);
    el.btEntrar = ce('button', 'bt bt-p', mb, 'ENTRAR');
    el.btEntrar.id = 'bt-entrar';
    el.btCfg = ce('button', 'bt bt-g', mb, 'CONFIGURAÇÕES');
    ce('div', 'menu-pe', mi,
      'ESPAÇO acelera · ↑ ↓ marcha · N nitro · C câmera · ESC pausa');
    el.menu = menu;

    // ---------- BOTAO MENU (so na garagem)
    el.btMenu = ce('button', '', document.body, 'MENU');
    el.btMenu.id = 'bt-menu';

    // ---------- RESULTADO
    var res = ce('div', 'tela', document.body);
    res.id = 'res';
    res.innerHTML =
      '<div class="res-card">' +
        '<div class="res-olho">CHEGADA · <b id="res-dist">—</b> M</div>' +
        '<div class="res-ver" id="res-ver">—</div>' +
        '<div class="res-duelo">' +
          '<div class="res-lado"><i>VOCÊ</i><b id="res-et">—</b><u>ET</u></div>' +
          '<div class="res-vs">vs</div>' +
          '<div class="res-lado rival"><i>RIVAL</i><b id="res-etr">—</b><u>ET</u></div>' +
        '</div>' +
        '<div class="res-linhas">' +
          '<div><span>VELOCIDADE FINAL</span><b id="res-trap">—</b></div>' +
          '<div><span>REAÇÃO</span><b id="res-reac">—</b></div>' +
          '<div><span>DIFERENÇA</span><b id="res-dif">—</b></div>' +
        '</div>' +
        '<div class="res-bt">' +
          '<button class="bt bt-p" id="res-denovo">CORRER DE NOVO</button>' +
          '<button class="bt bt-g" id="res-garagem">GARAGEM</button>' +
        '</div>' +
        '<div class="res-pe">R corre de novo · G volta à garagem</div>' +
      '</div>';
    el.res = res;

    // ---------- PAUSA / CONFIGURACOES
    var pau = ce('div', 'tela', document.body);
    pau.id = 'pausa';
    pau.innerHTML =
      '<div class="pausa-card">' +
        '<div class="pausa-olho">DRAG RACER V4</div>' +
        '<div class="pausa-t" id="pausa-t">PAUSA</div>' +
        '<div id="pausa-ac">' +
          '<button class="bt bt-p" id="pausa-cont">CONTINUAR</button>' +
          '<button class="bt bt-g" id="pausa-reini">REINICIAR CORRIDA</button>' +
          '<button class="bt bt-g" id="pausa-gar">GARAGEM</button>' +
        '</div>' +
        '<div class="cfg">' +
          '<div class="cfg-l"><span>SOM</span><button class="seg" id="cfg-som">LIGADO</button></div>' +
          '<div class="cfg-l"><span>QUALIDADE</span><div class="segg" id="cfg-qual">' +
            '<button data-q="alto">ALTO</button>' +
            '<button data-q="medio">MÉDIO</button>' +
            '<button data-q="baixo">BAIXO</button>' +
          '</div></div>' +
        '</div>' +
        '<div class="pausa-pe" id="pausa-pe">ESC volta ao jogo</div>' +
      '</div>';
    el.pausa = pau;
    el.pausaAc = $('pausa-ac');
  }

  // ================================================================ LIGACOES
  var menuAberto = true, resAberto = false, pausaAberta = false, pausaFria = false;

  function abreMenu() {
    menuAberto = true;
    document.body.classList.add('menu-on');
    if (el.menu) el.menu.classList.add('on');       // guarda: antes de monta() não há nó
  }
  // MEDIDO (16/11, crash-hub-boot): o HUB chama HUD.menu.fecha() no boot, ANTES de
  // monta() criar #menu -> el.menu === undefined -> "Cannot read properties of
  // undefined (reading 'classList')". O estado booleano é a verdade; o DOM é opcional.
  function fechaMenu() {
    menuAberto = false;
    document.body.classList.remove('menu-on');
    if (el.menu) el.menu.classList.remove('on');
  }

  function resultado(d) {
    if (!d) {
      resAberto = false; el.dadosRes = null;
      el.res.classList.remove('on');
      return;
    }
    el.dadosRes = d;
    resAberto = true;
    pintaResultado();
    el.res.classList.add('on');
  }

  function fmtT(v) { return (v < 0 ? '-' : '') + Math.abs(v).toFixed(3); }

  function pintaResultado() {
    var d = el.dadosRes; if (!d) return;
    var dist = d.distancia || el.ultimaDist || 402;
    $('res-dist').textContent = dist;
    // o vencedor so e' declarado quando o tempo do rival foi MEDIDO. Na primeira
    // chamada o jogo ainda nao tem esse numero — entao a tela diz "na meta", nao mente.
    var medindo = (d.etRival === null || d.etRival === undefined);
    var ver = $('res-ver'), txt, cls;
    if (medindo) { txt = 'NA META'; cls = 'espera'; }
    else if (d.empate) { txt = 'EMPATE'; cls = 'empate'; }
    else if (d.venceu) { txt = 'VITÓRIA'; cls = 'venceu'; }
    else { txt = 'DERROTA'; cls = 'perdeu'; }
    ver.className = 'res-ver ' + cls;
    ver.textContent = txt;
    $('res-et').textContent = fmtT(d.et);
    $('res-etr').textContent = medindo ? '…' : fmtT(d.etRival);
    $('res-trap').textContent = Math.round(d.trap) + ' km/h';
    $('res-reac').textContent = (d.reacao === null || d.reacao === undefined) ? '—' : fmtT(d.reacao) + ' s';
    $('res-dif').textContent = medindo ? '…'
      : (d.dif >= 0 ? '+' : '') + fmtT(d.dif) + ' s';
    el.res.classList.toggle('ganhou', !medindo && !!d.venceu);
  }

  function abrePausa(origem) {
    if (pausaAberta) return false;
    pausaAberta = true;
    pausaFria = (origem === 'menu');
    if (!pausaFria) pausar();
    $('pausa-t').textContent = pausaFria ? 'CONFIGURAÇÕES' : 'PAUSA';
    el.pausaAc.style.display = pausaFria ? 'none' : '';
    $('pausa-pe').textContent = pausaFria ? 'ESC ou VOLTAR fecha' : 'ESC volta ao jogo';
    pintaCfg();
    el.pausa.classList.add('on');
    return true;
  }

  function fechaPausa() {
    if (!pausaAberta) return false;
    pausaAberta = false;
    el.pausa.classList.remove('on');
    if (!pausaFria) retomar();
    pausaFria = false;
    return true;
  }

  function pintaCfg() {
    var b = $('cfg-som');
    b.textContent = cfg.som ? 'LIGADO' : 'DESLIGADO';
    b.className = 'seg' + (cfg.som ? ' on' : '');
    Array.prototype.forEach.call(el.pausa.querySelectorAll('#cfg-qual button'), function (bt) {
      bt.className = (cfg.qualidade === bt.getAttribute('data-q')) ? 'on' : '';
    });
  }

  function ligaBotoes() {
    el.btEntrar.onclick = function () { fechaMenu(); if (window.SFX) SFX.toca('confirmar'); };
    el.btCfg.onclick = function () { abrePausa('menu'); };
    // O MENU da garagem passa a abrir o HUB de ambientes quando ele existe (ordem do
    // dono 16/11: o jogo tem menu/ambientes). Sem hub, cai no menu antigo do jogo.
    el.btMenu.onclick = function () {
      if (window.HUB && window.HUB.abre) { window.HUB.abre('menu'); return; }
      abreMenu();
    };
    el.btPausa.onclick = function () {
      if (resAberto) return;
      abrePausa('jogo');
    };
    $('pausa-cont').onclick = function () { fechaPausa(); };
    $('pausa-reini').onclick = function () {
      fechaPausa();
      if (window.__jogo) __jogo.reinicia();
    };
    $('pausa-gar').onclick = function () {
      fechaPausa();
      if (window.__jogo) __jogo.garagem();
    };
    $('cfg-som').onclick = function () {
      cfg.som = !cfg.som; salvaCfg(); pintaCfg(); aplicaSom();
      if (window.SFX && cfg.som) SFX.toca('clique');
    };
    Array.prototype.forEach.call(el.pausa.querySelectorAll('#cfg-qual button'), function (bt) {
      bt.onclick = function () {
        cfg.qualidade = bt.getAttribute('data-q');
        salvaCfg(); pintaCfg(); aplicaQualidade();
      };
    });
    $('res-denovo').onclick = function () { if (window.__jogo) __jogo.reinicia(); };
    $('res-garagem').onclick = function () { if (window.__jogo) __jogo.garagem(); };
  }

  // O jogo liga e desliga #garagem / #hud por conta propria. Aqui isso e' espelhado no
  // <body> para o CSS decidir o que aparece (botao MENU, botao de pausa).
  function observaPalco() {
    var g = $('garagem'), h = $('hud');
    function espia(node, cls, alvo) {
      if (!node) return;
      var aplica = function () { document.body.classList.toggle(alvo, node.classList.contains(cls)); };
      new MutationObserver(aplica).observe(node, { attributes: true, attributeFilter: ['class'] });
      aplica();
    }
    espia(g, 'on', 'garagem-on');
    espia(h, 'on', 'corrida-on');
    // a corrida pode comecar por fora do botao ENTRAR (atalho, API, exposicao): se o HUD
    // subiu, o menu nao pode ficar por cima do jogo
    if (h) {
      new MutationObserver(function () {
        if (!h.classList.contains('on')) return;
        if (menuAberto) fechaMenu();
        if (pausaAberta && pausaFria) fechaPausa();
      }).observe(h, { attributes: true, attributeFilter: ['class'] });
    }
    // se o jogo sair da corrida por fora (G, exposicao), nada pode ficar congelado
    if (h) {
      new MutationObserver(function () {
        if (h.classList.contains('on')) return;
        if (pausado) retomar();
        if (pausaAberta && !pausaFria) { pausaAberta = false; el.pausa.classList.remove('on'); }
      }).observe(h, { attributes: true, attributeFilter: ['class'] });
    }
  }

  // ================================================================ RELOGIO REDONDO
  // (intocado — o dono aprovou conta-giro e velocimetro)
  function relogio(g, valor, max, unidade, passo, zona, rotulo, digital) {
    var W = g.canvas.width, H = g.canvas.height, cx = W / 2, cy = H / 2 + 6, r = W * 0.40;
    var A0 = Math.PI * 0.78, A1 = Math.PI * 2.22;
    g.clearRect(0, 0, W, H);
    // aro
    g.strokeStyle = 'rgba(232,228,218,.10)'; g.lineWidth = W * 0.048;
    g.beginPath(); g.arc(cx, cy, r, A0, A1); g.stroke();
    if (zona > 0) {
      g.strokeStyle = 'rgba(192,57,43,.60)';
      g.beginPath(); g.arc(cx, cy, r, A0 + (A1 - A0) * (zona / max), A1); g.stroke();
    }
    // marcas
    g.strokeStyle = 'rgba(232,228,218,.38)'; g.lineWidth = W * 0.008;
    for (var v = 0; v <= max; v += passo) {
      var a = A0 + (A1 - A0) * (v / max), co = Math.cos(a), si = Math.sin(a);
      var grande = (passo > 0 && Math.abs(v % (passo * 2)) < 1e-6);
      g.beginPath();
      g.moveTo(cx + co * (r - W * 0.030), cy + si * (r - W * 0.030));
      g.lineTo(cx + co * (r - W * (grande ? 0.085 : 0.062)), cy + si * (r - W * (grande ? 0.085 : 0.062)));
      g.stroke();
      if (grande) {
        g.save();
        g.fillStyle = 'rgba(232,228,218,.55)';
        g.font = '600 ' + (W * 0.072) + 'px "Barlow Condensed",Arial';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        var tr = r - W * 0.155;
        g.fillText(String(Math.round(v / 1000) || v), cx + co * tr, cy + si * tr);
        g.restore();
      }
    }
    // agulha
    var f = Math.max(0, Math.min(1, valor / max)), ang = A0 + (A1 - A0) * f;
    var co2 = Math.cos(ang), si2 = Math.sin(ang);
    var noVermelho = (zona > 0 && valor >= zona);
    g.strokeStyle = noVermelho ? VERMELHO : PAPEL;
    g.lineWidth = W * 0.016; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - co2 * W * 0.045, cy - si2 * W * 0.045);
    g.lineTo(cx + co2 * r * 0.93, cy + si2 * r * 0.93);
    g.stroke();
    g.fillStyle = TINTA; g.beginPath(); g.arc(cx, cy, W * 0.042, 0, 6.283); g.fill();
    g.strokeStyle = noVermelho ? VERMELHO : 'rgba(232,228,218,.7)'; g.lineWidth = W * 0.009; g.stroke();
    // numero
    g.fillStyle = noVermelho ? VERMELHO : PAPEL;
    g.textAlign = 'center';
    g.font = '700 ' + (W * 0.155) + 'px "Barlow Condensed",Arial';
    g.fillText(digital, cx, cy + r * 0.60);
    if (unidade) {
      g.font = '600 ' + (W * 0.060) + 'px "Barlow Condensed",Arial';
      g.fillStyle = APAGADO;
      g.fillText(unidade, cx, cy + r * 0.84);
    }
    if (rotulo) {
      g.font = '600 ' + (W * 0.050) + 'px "Barlow Condensed",Arial';
      g.fillStyle = 'rgba(108,117,125,.9)';
      g.fillText(rotulo, cx, cy - r * 0.34);
    }
  }

  // ================================================================ CAMBIO EM H
  // (intocado)
  function cambioH(g, marcha, n, tipo) {
    var W = g.canvas.width, H = g.canvas.height;
    g.clearRect(0, 0, W, H);
    var pad = W * 0.18, topo = H * 0.20, base = H * 0.80;
    var linhas = [];
    if (n <= 4) { linhas = [topo, base]; }
    else if (n === 5) { linhas = [topo, (topo + base) / 2, base]; }
    else { linhas = [topo, topo + (base - topo) * 0.33, topo + (base - topo) * 0.66, base]; }
    var xs = [pad, W / 2, W - pad];

    var posicoes = {};
    if (n === 4) { posicoes = { 1: [0, 0], 2: [0, 1], 3: [2, 0], 4: [2, 1] }; }
    else if (n === 5) { posicoes = { 1: [0, 0], 2: [0, 2], 3: [1, 0], 4: [1, 2], 5: [2, 0] }; }
    else { posicoes = { 1: [0, 0], 2: [0, 3], 3: [1, 0], 4: [1, 3], 5: [2, 0], 6: [2, 3] }; }

    g.lineWidth = W * 0.018; g.strokeStyle = 'rgba(232,228,218,.16)'; g.lineCap = 'round';
    xs.forEach(function (x) {
      g.beginPath(); g.moveTo(x, topo); g.lineTo(x, base); g.stroke();
    });
    g.beginPath(); g.moveTo(xs[0], linhas[0]); g.lineTo(xs[1], linhas[0]); g.stroke();
    g.beginPath(); g.moveTo(xs[1], linhas[linhas.length - 1]); g.lineTo(xs[2], linhas[linhas.length - 1]); g.stroke();

    Object.keys(posicoes).forEach(function (k) {
      var p = posicoes[k], x = xs[p[0]], y = linhas[p[1]];
      var ativo = (Number(k) === marcha);
      g.beginPath(); g.arc(x, y, W * 0.075, 0, 6.283);
      g.fillStyle = ativo ? VERMELHO : 'rgba(11,14,18,.85)';
      g.fill();
      g.strokeStyle = ativo ? VERMELHO : 'rgba(232,228,218,.22)'; g.lineWidth = W * 0.012; g.stroke();
      g.fillStyle = ativo ? '#fff' : 'rgba(232,228,218,.55)';
      g.font = '700 ' + (W * 0.11) + 'px "Barlow Condensed",Arial';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(k, x, y + 1);
    });
    g.fillStyle = 'rgba(232,228,218,.35)';
    g.font = '600 ' + (W * 0.085) + 'px "Barlow Condensed",Arial';
    g.textAlign = 'center';
    g.fillText('N', xs[1], linhas[0] - H * 0.10);
  }

  // ================================================================ ARVORE
  function arvore(fase, t) {
    if (!el.col) return;
    el.col.forEach(function (luzes) {
      luzes.forEach(function (l) { l.className = l.className.replace(/ (on|ambar|verde|vermelho-on)/g, ''); });
    });
    if (!fase || fase === 'apagada') { el.arvore.classList.remove('ativa'); return; }
    el.arvore.classList.add('ativa');
    el.col.forEach(function (luzes) {
      if (fase === 'ambar') {
        var n = Math.min(3, 1 + Math.floor(t / 0.5));
        for (var i = 0; i < n; i++) luzes[i].className += ' ambar on';
      } else if (fase === 'verde') {
        for (var i = 0; i < 3; i++) luzes[i].className += ' ambar';
        luzes[3].className += ' verde on';
      } else if (fase === 'vermelho') {
        luzes[4].className += ' vermelho on';
      }
    });
  }

  // ================================================================ QUADRO
  function desenha(d, agora) {
    var s = d.carro, c = d.cfg;
    el.ultimaDist = d.distancia;
    // relogios a 22 Hz (nao precisa mais, e o desenho e' caro)
    if (!tUltimo || agora - tUltimo > 44) {
      tUltimo = agora;
      var rpmMax = Math.ceil(c.redline / 1000) * 1000;
      relogio(ctx.tac, s.rpmVisor, rpmMax, '', 1000, c.redline * 0.94, 'RPM ×1000', String(Math.round(s.rpmVisor / 1000 * 10) / 10).replace('.', ','));
      var vMax = Math.max(200, Math.ceil((d.kmhMax || 200) / 40) * 40);
      relogio(ctx.vel, s.v * 3.6, vMax, 'km/h', vMax / 8, 0, 'VELOCIDADE', String(Math.round(s.v * 3.6)));
      cambioH(ctx.shift, s.marcha, c.marchas.length, 'h');
    }
    // textos leves
    el.tempo.firstChild.nodeValue = d.tempo.toFixed(3);
    // PISTA LIVRE (21/11): sem meta não existe "0 / 402 m" — mostra o que o motorista
    // lê numa rodovia: o quanto já andou. `__LIVRE` é posto pelo jogo.js.
    el.dist.textContent = window.__LIVRE
      ? Math.round(s.x) + ' m · pista livre'
      : Math.round(Math.min(s.x, d.distancia)) + ' / ' + d.distancia + ' m';
    el.reacao.textContent = d.reacao === null ? '' : ('reação ' + d.reacao.toFixed(3) + ' s');
    el.marcha.textContent = s.marcha || 'N';
    el.marcha.className = 'hud-marcha' + (s.cortou ? ' corte' : '');
    el.velNum.textContent = Math.round(s.v * 3.6);   // leitura de celular

    // agua: estado ambiente — cinza enquanto esta normal, so acende quando esquenta
    var quente = s.temp > 118, morno = s.temp > 105;
    el.agua.className = 'leit-agua' + (quente ? ' critico' : (morno ? ' quente' : ''));
    el.aguaN.textContent = Math.round(s.temp) + '°';

    // nitro (nivel 1): recurso do piloto — barra alta, estado escrito
    var np = Math.max(0, Math.min(1, s.nitroKg / Math.max(0.01, c.nitroKg)));
    var vazio = np <= 0.02;
    el.nitroB.style.width = (np * 100) + '%';
    el.nitroB.style.background = s.nitro ? VERMELHO : (vazio ? 'rgba(108,117,125,.35)' : APAGADO);
    el.lnNitro.className = 'leit-linha nitro' + (s.nitro ? ' ativo' : '') + (vazio ? ' vazio' : '');
    el.nitroN.textContent = s.nitro ? 'ATIVO'
      : (vazio ? 'VAZIO' : s.nitroKg.toFixed(1).replace('.', ',') + ' kg');

    // acelerador (nivel 2): espelho do comando do piloto — barra fina, sem alarme
    el.pedalB.style.width = (s.pedal * 100) + '%';
    el.pedalB.style.background = s.pedal > 0.95 ? PAPEL : 'rgba(232,228,218,.55)';
    el.pedalN.textContent = Math.round(s.pedal * 100) + '%';

    // leds de troca (shift light) — leitura de relance
    var frac = s.rpm / c.redline;
    var acesos = Math.max(0, Math.min(10, Math.round((frac - 0.55) / 0.45 * 10)));
    for (var i = 0; i < 10; i++) {
      var cor = i < 6 ? VERDE : (i < 8 ? AMBAR : VERMELHO);
      el.ledsItens[i].style.background = i < acesos ? cor : 'rgba(232,228,218,.10)';
    }
    el.plano.textContent = d.plano || '';
  }

  // Linha de estado: uma frase curta e persistente. `alerta` pinta o ponto de vermelho.
  // MEDIDO (16/11): sem áudio e sem conexão eram MUDOS — o aviso de som saía no
  // .hud-msg central (que só acende com o HUD ligado, ou seja, nunca no boot) e
  // 'offline' não tinha nenhum tratador. Agora os dois escrevem aqui.
  var estadoMs = null;
  function estado(txt, alerta, ms) {
    if (!el.status) return;
    el.status.textContent = txt || '';
    el.status.className = (txt ? 'on' : '') + (alerta ? ' alerta' : '');
    if (estadoMs) { clearTimeout(estadoMs); estadoMs = null; }
    if (txt && ms) {
      estadoMs = setTimeout(function () {
        if (el.status.textContent === txt) { el.status.textContent = ''; el.status.className = ''; }
      }, ms);
    }
  }

  function mensagem(txt, tipo, ms) {
    // 'aviso' = falha real do jogo (som, exposição): vai para a linha discreta,
    // NUNCA para o banner central — decisão registrada com o Designer de Som.
    if (tipo === 'aviso') { estado(txt, true, ms || 6000); return; }
    // MODO MOTO: a HUD do carro nao monta o banner central (quem avisa la' e' o MOTO.js).
    // Sem este guarda, TODO C/1-4 estourava TypeError em hud.js:693 e abortava o handler
    // da tecla antes de trocar a camera — 9 erros medidos no log de 23/11 14h09.
    if (!el.msg) return;
    el.msg.textContent = txt || '';
    el.msg.className = 'hud-msg' + (tipo ? ' ' + tipo : '') + (txt ? ' on' : '');
    if (ms) setTimeout(function () { if (el.msg.textContent === txt) el.msg.className = 'hud-msg'; }, ms);
  }

  // ================================================================ CONEXAO
  // sem rede o jogo continua rodando (é tudo local): a tela precisa DIZER isso em vez
  // de ficar muda. Estado curto, sem banner.
  addEventListener('offline', function () { estado('sem conexão — o jogo continua', true); });
  addEventListener('online', function () {
    if (/sem conexão/i.test(el.status ? el.status.textContent : '')) estado('');
  });

  // ================================================================ TECLADO DAS TELAS
  addEventListener('keydown', function (e) {
    var k = e.key;
    if (pausaAberta) {
      // pausado, o jogo nao escuta nada: espaco, marcha, nitro, R, G ficam retidos
      if (k === 'Escape' || k === 'p' || k === 'P') { fechaPausa(); e.preventDefault(); }
      e.stopImmediatePropagation();
      return;
    }
    if (k === 'Escape' || k === 'p' || k === 'P') {
      if (resAberto || menuAberto) return;
      if (document.body.classList.contains('corrida-on')) { abrePausa('jogo'); e.preventDefault(); }
      return;
    }
    if (menuAberto) {
      // o menu e' modal: enquanto ele esta na tela o jogo nao recebe comando nenhum
      if (k === 'Enter') fechaMenu();
      e.stopImmediatePropagation();
    }
  });

  // menu aparece ja no boot (monta() chama abreMenu); nada de esperar evento de load,
  // que chega antes de a tela existir.

  return {
    monta: monta, desenha: desenha, arvore: arvore, mensagem: mensagem, resultado: resultado,
    estado: estado,
    el: el,
    // telas / config (usado pelas telas e pelos testes)
    menu: { abre: abreMenu, fecha: fechaMenu, aberto: function () { return menuAberto; } },
    pausa: { abre: abrePausa, fecha: fechaPausa, aberta: function () { return pausaAberta; },
             congelado: function () { return pausado; } },
    config: {
      ler: function () { return { som: cfg.som, qualidade: cfg.qualidade }; },
      som: function (v) { cfg.som = !!v; salvaCfg(); pintaCfg(); aplicaSom(); return cfg.som; },
      qualidade: function (q) { if (PIXEL[q]) { cfg.qualidade = q; salvaCfg(); pintaCfg(); aplicaQualidade(); } return cfg.qualidade; }
    },
    qualidadeAplicada: function () { return el.renderer ? el.renderer.getPixelRatio() : null; },
    // marcador de versao: serve para provar o que esta no ar (curl + grep)
    versao: '2026-11-16.garagem-1carro'
  };
})();
