// tutorial.js — TUTORIAL DE ENTRADA do jogo definitivo (21/11)
// Por que existe: o tutorial antigo (app.js:5870 TUT_PASSOS, 6 passos, com embreagem
// manual) e o cartão do modo moto (moto-v4.js:497) NÃO vieram para o jogo definitivo —
// jogo.js só tem comentário. Aqui o tutorial fala a língua do jogo que está no ar:
// espaço acelera, seta ↑ troca de marcha, N nitro, C/1-4 câmera; e, na Hayabusa,
// a lição de empinar (a física já existe: viaUnica + CG alto, jogo.js:933).
// Regra: painel é DOM puro, não toca no 3D nem no laço do jogo. Se algo faltar,
// ele se cala em vez de quebrar a corrida.
window.Tutorial = (function () {
  var S = { aberto: false, i: 0, el: null, cont: null, camIni: null, rodando: false,
            visto: false, moto: false, cartaoMoto: false, tUltimo: 0 };

  var PASSOS = [
    { t: 'ACELERE', d: 'Segure ESPAÇO. O carro sai da linha quando o verde acender — o conta-giros mostra o motor girando.',
      ok: function (e) { return e.carro && (e.carro.rpm > 1500 || e.carro.v > 1); } },
    { t: 'TROQUE A MARCHA NO CORTE', d: 'Seta ↑ engata a próxima. Trocar antes do corte perde arrancada; deixar cortar e não trocar, também.',
      ok: function (e) { return e.carro && e.carro.marcha >= 2; } },
    { t: 'TROQUE DE CÂMERA', d: 'C passa de plano em plano (ou 1–4 direto). Cockpit mostra o que o piloto vê; painel mostra o motor.',
      ok: function (e) { return !!e.camera && e.camera !== S.camIni; } },
    { t: 'EMPINAR (MOTO)', d: 'Na Hayabusa: 1ª engatada, giro alto e embreagem solta de uma vez — a frente sobe. Acelerar demais empina e tomba.',
      soMoto: true,
      ok: function (e) { return !!e.carro && (e.carro.empina || 0) > 0.05; } }
  ];

  function css(el, s) { el.style.cssText = s; return el; }

  function monta() {
    if (S.el) return;
    var box = document.createElement('div');
    box.id = 'tut';
    css(box, 'position:fixed;left:18px;bottom:18px;z-index:140;width:min(360px,86vw);' +
      'background:rgba(12,14,18,.94);border:1px solid #2a2f38;border-left:3px solid #e0573e;' +
      'border-radius:12px;padding:14px 16px 12px;color:#e6e8ec;' +
      'font:400 12.5px/1.5 system-ui,-apple-system,sans-serif;display:none;' +
      'box-shadow:0 14px 40px rgba(0,0,0,.45);backdrop-filter:blur(4px)');
    var topo = document.createElement('div');
    css(topo, 'display:flex;justify-content:space-between;align-items:center;gap:10px;' +
      'font:700 10px Mono,monospace;letter-spacing:.22em;color:#e0573e;text-transform:uppercase');
    topo.innerHTML = '<span id="tutPasso">PASSO 1</span><span id="tutPontos" style="color:#5d6570;letter-spacing:0"></span>';
    var tit = document.createElement('div');
    css(tit, 'margin:7px 0 5px;font:600 17px/1.25 system-ui,sans-serif;color:#fff');
    tit.id = 'tutTitulo';
    var txt = document.createElement('div');
    css(txt, 'color:#a7aeb8');
    txt.id = 'tutTexto';
    var rod = document.createElement('div');
    css(rod, 'margin-top:11px;display:flex;justify-content:space-between;align-items:center;gap:10px');
    var pular = document.createElement('button');
    pular.type = 'button';
    pular.textContent = 'pular';
    css(pular, 'background:none;border:1px solid #2f3641;color:#8b939e;border-radius:7px;' +
      'padding:6px 12px;font:700 10px Mono,monospace;letter-spacing:.14em;cursor:pointer;text-transform:uppercase');
    pular.onclick = function () { fecha(); };
    rod.appendChild(document.createElement('span')).innerHTML = '';
    rod.appendChild(pular);
    box.appendChild(topo); box.appendChild(tit); box.appendChild(txt); box.appendChild(rod);
    document.body.appendChild(box);
    S.el = box;
  }

  // cartão "como pilotar" da moto — mesma tabela do modo moto antigo (moto-v4.js:560)
  function cartaMoto() {
    if (S.cartaoMoto) return;
    S.cartaoMoto = true;
    var c = document.createElement('div');
    css(c, 'position:fixed;inset:0;z-index:190;display:flex;align-items:center;justify-content:center;' +
      'background:rgba(8,9,12,.86)');
    var cx = document.createElement('div');
    css(cx, 'width:min(540px,92vw);background:#111318;border:1px solid #2a2f38;border-radius:14px;' +
      'padding:20px 22px;color:#e6e8ec;font:400 13px/1.55 system-ui,sans-serif');
    cx.innerHTML =
      '<div style="font:700 11px Mono,monospace;letter-spacing:.24em;color:#e0573e">MODO MOTO &middot; SUZUKI HAYABUSA 1340</div>' +
      '<h2 style="margin:8px 0 12px;font:600 20px system-ui,sans-serif;color:#fff">Como pilotar</h2>' +
      '<table style="width:100%;border-collapse:collapse;font:400 12.5px/1.85 Mono,monospace;color:#c9cdd4">' +
      '<tr><td style="color:#e0573e;width:110px">ESPA&Ccedil;O</td><td>acelerar</td></tr>' +
      '<tr><td style="color:#e0573e">SETAS &uarr; &darr;</td><td>marcha acima / abaixo</td></tr>' +
      '<tr><td style="color:#e0573e">A D</td><td>inclinar</td></tr>' +
      '<tr><td style="color:#e0573e">C / 1&ndash;4</td><td>c&acirc;mera: cockpit, painel, cap&oacute;, lado</td></tr>' +
      '<tr><td style="color:#e0573e">N</td><td>nitro</td></tr>' +
      '<tr><td style="color:#e0573e">X</td><td>raio-x da mec&acirc;nica</td></tr>' +
      '</table>' +
      '<p style="margin:13px 0 0;color:#9aa2ad;font-size:12.5px">Largada: 1&ordf; engatada, giro alto, ' +
      'solte a embreagem &mdash; soltar de uma vez levanta a frente. ' +
      '<b style="color:#e6e8ec">C&acirc;mbio manual de verdade: n&atilde;o existe troca autom&aacute;tica.</b></p>';
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'COMEÇAR';
    css(b, 'margin-top:16px;padding:11px 18px;background:#e0573e;color:#0d0f13;border:0;border-radius:9px;' +
      'font:700 12px Mono,monospace;letter-spacing:.18em;cursor:pointer');
    b.onclick = function () { c.remove(); };
    cx.appendChild(b);
    c.appendChild(cx);
    document.body.appendChild(c);
  }

  function pontos() {
    var el = S.cont && S.cont.querySelector('#tutPontos');
    if (!el) return;
    el.textContent = PASSOS.filter(elegivel).map(function (_, i) {
      return i === S.i ? '●' : (i < S.i ? '○' : '·');
    }).join(' ');
  }

  function elegivel(p) { return !p.soMoto || S.moto; }

  function mostra() {
    var lista = PASSOS.filter(elegivel);
    var p = lista[S.i];
    if (!p) { fecha(true); return; }
    monta();
    S.cont = S.el;
    S.el.querySelector('#tutTitulo').textContent = p.t;
    S.el.querySelector('#tutTexto').textContent = p.d;
    S.el.querySelector('#tutPasso').textContent = 'PASSO ' + (S.i + 1) + ' DE ' + lista.length;
    pontos();
    S.el.style.display = 'block';
    S.aberto = true;
  }

  function fecha(visto) {
    S.aberto = false;
    if (S.el) S.el.style.display = 'none';
    if (visto) { try { localStorage.setItem('tut.v2', 'ok'); } catch (e) {} }
    if (visto && window.HUD && HUD.mensagem) HUD.mensagem('BOM RACHA', 'ok', 1200);
  }

  function tick() {
    if (!window.__jogo || !S.rodando) return;
    var e;
    try { e = window.__jogo.estado(); } catch (err) { return; }
    if (!e) return;
    if (!S.moto) S.moto = (e.carroId || (e.carro && e.carro.id)) === 'busa';
    if (!S.aberto) return;
    var lista = PASSOS.filter(elegivel);
    var p = lista[S.i];
    if (!p) { fecha(true); return; }
    var ok = false;
    try { ok = !!p.ok(e); } catch (err) {}
    if (ok) {
      S.i++;
      if (S.i >= lista.length) { fecha(true); return; }
      if (window.HUD && HUD.mensagem) HUD.mensagem('PASSOU', 'ok', 700);
      mostra();
    }
  }

  function abre(forcar) {
    if (!forcar) { try { if (localStorage.getItem('tut.v2') === 'ok') return; } catch (e) {} }
    S.i = 0; S.moto = false;
    try { S.camIni = (window.__jogo.estado() || {}).camera || null; } catch (e) { S.camIni = null; }
    if (!S.rodando) { S.rodando = true; setInterval(tick, 250); }
    mostra();
  }

  // entra sozinho quando a corrida começa: espera o jogo existir e a tela de largada
  var tentativas = 0;
  var espera = setInterval(function () {
    tentativas++;
    var pronto = false;
    try {
      pronto = !!(window.__jogo && window.__jogo.estado) && !!document.querySelector('#canvas3d, canvas');
      // so' abre quando o CARRO esta' montado (carroId != null): antes disso a deteccao
      // de moto falha (busa) e o painel abre sem saber em que carro esta' — medido 21/11.
      if (pronto) { var e0 = window.__jogo.estado(); pronto = !!e0 && !!e0.carroId; }
    } catch (e) {}
    if (pronto) {
      clearInterval(espera);
      setTimeout(function () { abre(false); }, 1200);
      var e = null;
      try { e = window.__jogo.estado(); } catch (err) {}
      if (e && (e.carroId === 'busa' || (e.carro && e.carro.id === 'busa'))) cartaMoto();
    } else if (tentativas > 120) { clearInterval(espera); }
  }, 500);

  return { abre: abre, fecha: fecha, tick: tick, passos: PASSOS, carta: cartaMoto, estado: function () { return { aberto: S.aberto, i: S.i, moto: S.moto }; } };
})();
