// =====================================================================================
// pov.js — CÂMERA POV COM REGULAGEM (22/11, ordem do dono:
// "Camera de pov tem que funcionar com regulagem de altura, frente pra traz etc...")
//
// O ajuste vive em cameras.js (POV = {alt, avancar, lado, fovAdd, olhar}) e é somado à pose
// base do cockpit/capô. Aqui fica só a interface: painel na tela, teclas e memória do gosto
// do jogador (localStorage), para ele não ter de reajustar a cada corrida.
//
//   V ................ abre/fecha o painel (e já entra no POV)
//   PageUp/PageDown ... altura +/-
//   Home/End .......... frente/trás
//   Shift+Page* ....... passo grande (5x)
// =====================================================================================
(function () {
  'use strict';
  var CHAVE = 'pov.ajuste.v1';
  var PADRAO = { alt: 0, avancar: 0, lado: 0, fovAdd: 0, olhar: 0 };
  var LIM = {
    alt: [-0.35, 0.55], avancar: [-0.50, 0.45], lado: [-0.45, 0.45],
    fovAdd: [-20, 20], olhar: [-6, 8]
  };
  var atual = ler();
  var painel = null, aberto = false;

  function ler() {
    var o = {};
    for (var k in PADRAO) o[k] = PADRAO[k];
    try {
      var t = localStorage.getItem(CHAVE);
      if (t) {
        var d = JSON.parse(t);
        for (var k2 in PADRAO) if (d && isFinite(d[k2])) o[k2] = +d[k2];
      }
    } catch (e) {}
    return o;
  }
  function grava() { try { localStorage.setItem(CHAVE, JSON.stringify(atual)); } catch (e) {} }
  function limita(k, v) {
    var l = LIM[k];
    v = +v;
    if (!isFinite(v)) v = 0;
    return Math.max(l[0], Math.min(l[1], v));
  }

  function aplica() {
    if (window.Cameras && Cameras.pov) Cameras.pov(atual);
  }

  // ------------------------------------------------------------------ interface
  var CSS = [
    '#povbox{position:fixed;left:14px;bottom:14px;z-index:60;background:rgba(9,11,15,.86);',
    'border:1px solid rgba(240,236,228,.18);border-radius:10px;padding:10px 12px;width:250px;',
    'font:12px/1.35 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;',
    'color:#F0ECE4;backdrop-filter:blur(6px);display:none;user-select:none}',
    '#povbox.on{display:block}',
    '#povbox h4{margin:0 0 8px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;',
    'color:#C8352B;font-weight:700}',
    '#povbox label{display:block;margin:7px 0 2px;font-size:11px;color:#b9b4aa;',
    'display:flex;justify-content:space-between;gap:8px}',
    '#povbox label b{color:#F0ECE4;font-weight:600;font-variant-numeric:tabular-nums}',
    '#povbox input[type=range]{width:100%;height:16px;accent-color:#C8352B;margin:0;cursor:pointer}',
    '#povbox .fila{display:flex;gap:6px;margin-top:10px}',
    '#povbox button{flex:1;background:transparent;border:1px solid rgba(240,236,228,.24);',
    'color:#F0ECE4;border-radius:6px;padding:5px 4px;font-size:11px;cursor:pointer}',
    '#povbox button:hover{border-color:#C8352B;color:#fff}',
    '#povbox small{display:block;margin-top:8px;color:#7d7a72;font-size:10px;line-height:1.4}',
    '#povtag{position:fixed;right:14px;bottom:14px;z-index:59;background:rgba(9,11,15,.8);',
    'border:1px solid rgba(240,236,228,.18);color:#F0ECE4;border-radius:8px;padding:6px 10px;',
    'font:11px/1 ui-sans-serif,system-ui,sans-serif;letter-spacing:.08em;cursor:pointer;display:none}',
    '#povtag.on{display:block}'
  ].join('');

  function rotulo(k, v) {
    if (k === 'fovAdd') return (v > 0 ? '+' : '') + v.toFixed(0) + '°';
    if (k === 'olhar') return (v > 0 ? '+' : '') + v.toFixed(0) + '°';
    return (v > 0 ? '+' : '') + (v * 100).toFixed(0) + ' cm';
  }

  function monta() {
    if (painel) return painel;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var box = document.createElement('div');
    box.id = 'povbox';
    box.innerHTML =
      '<h4>Câmera POV</h4>' +
      '<label>Altura (1,15 m) <b data-v="alt"></b></label>' +
      '<input type="range" data-k="alt" min="-0.35" max="0.55" step="0.01">' +
      '<label>Frente / trás <b data-v="avancar"></b></label>' +
      '<input type="range" data-k="avancar" min="-0.50" max="0.45" step="0.01">' +
      '<label>Para o lado <b data-v="lado"></b></label>' +
      '<input type="range" data-k="lado" min="-0.45" max="0.45" step="0.01">' +
      '<label>Campo de visão <b data-v="fovAdd"></b></label>' +
      '<input type="range" data-k="fovAdd" min="-20" max="20" step="1">' +
      '<label>Olhar (sobe/desce) <b data-v="olhar"></b></label>' +
      '<input type="range" data-k="olhar" min="-6" max="8" step="1">' +
      '<div class="fila"><button data-a="padrao">Padrão</button><button data-a="fecha">Fechar</button></div>' +
      '<small>V abre/fecha · PgUp/PgDn altura · Home/End frente-trás</small>';
    document.body.appendChild(box);

    var tag = document.createElement('div');
    tag.id = 'povtag'; tag.textContent = 'CÂMERA';
    document.body.appendChild(tag);

    box.addEventListener('input', function (ev) {
      var k = ev.target.getAttribute('data-k');
      if (!k) return;
      atual[k] = limita(k, ev.target.value);
      sincroniza(); aplica(); grava();
    });
    box.addEventListener('click', function (ev) {
      var a = ev.target.getAttribute('data-a');
      if (a === 'padrao') { atual = { alt: 0, avancar: 0, lado: 0, fovAdd: 0, olhar: 0 }; sincroniza(); aplica(); grava(); }
      if (a === 'fecha') alterna(false);
    });
    tag.addEventListener('click', function () { alterna(true); });
    painel = box;
    sincroniza();
    return box;
  }

  function sincroniza() {
    if (!painel) return;
    var ins = painel.querySelectorAll('input[data-k]');
    for (var i = 0; i < ins.length; i++) {
      var k = ins[i].getAttribute('data-k');
      ins[i].value = atual[k];
      var b = painel.querySelector('[data-v="' + k + '"]');
      if (b) b.textContent = rotulo(k, atual[k]);
    }
  }

  function alterna(forca) {
    monta();
    aberto = (forca === undefined) ? !aberto : !!forca;
    painel.classList.toggle('on', aberto);
    var tag = document.getElementById('povtag');
    if (tag) tag.classList.toggle('on', !aberto);
    if (aberto) {
      // abrir o painel entra no POV: o jogador vê o efeito do ajuste na hora
      if (window.Cameras && Cameras.usa && Cameras.atual !== 'cockpit') Cameras.usa('cockpit', false);
      aplica();
    }
  }

  function nudge(k, passo) {
    atual[k] = limita(k, atual[k] + passo);
    sincroniza(); aplica(); grava();
    if (!aberto) alterna(true);
    if (window.HUD && HUD.mensagem) {
      var nome = { alt: 'Altura', avancar: 'Avanço', lado: 'Lado', fovAdd: 'FOV', olhar: 'Olhar' }[k] || k;
      HUD.mensagem(nome + ' ' + rotulo(k, atual[k]), '', 900);
    }
  }

  document.addEventListener('keydown', function (ev) {
    var alvo = ev.target && ev.target.tagName;
    if (alvo === 'INPUT' || alvo === 'TEXTAREA') return;
    var k = ev.key;
    if (k === 'v' || k === 'V') { alterna(); ev.preventDefault(); return; }
    var grande = ev.shiftKey ? 5 : 1;
    if (k === 'PageUp') { nudge('alt', 0.02 * grande); ev.preventDefault(); }
    else if (k === 'PageDown') { nudge('alt', -0.02 * grande); ev.preventDefault(); }
    else if (k === 'Home') { nudge('avancar', 0.02 * grande); ev.preventDefault(); }
    else if (k === 'End') { nudge('avancar', -0.02 * grande); ev.preventDefault(); }
  });

  window.POV = {
    abre: function () { alterna(true); },
    fecha: function () { alterna(false); },
    alterna: alterna,
    ajuste: function () { return atual; },
    define: function (o) {
      for (var k in o) if (k in LIM) atual[k] = limita(k, o[k]);
      sincroniza(); aplica(); grava(); return atual;
    },
    padrao: function () { atual = { alt: 0, avancar: 0, lado: 0, fovAdd: 0, olhar: 0 }; sincroniza(); aplica(); grava(); }
  };

  // aplica já o gosto salvo, antes do primeiro quadro
  aplica();
})();
