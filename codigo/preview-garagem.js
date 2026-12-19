/* preview-garagem.js — O CARRO NA GARAGEM (Designer de Interface, 16/11)
 *
 * O dono cobrou: a garagem não mostra carro (0% do quadro). Aqui entra o painel de
 * preview 16:9 no card do carro selecionado, com a arte da garagem recortada no carro
 * (arte/lote/garagem-carro-3q.png, 880x495) e a ficha do carro que está selecionado.
 *
 * Por que arte e não o palco 3D: nesta bancada (SwiftShader) um segundo WebGL custa
 * segundos por quadro e o painel ficaria vazio no teste e no aparelho fraco. O gêmeo
 * 3D continua a um clique: o botão VER NO PALCO chama __jogo.exposicao(id), que é o
 * mesmo palco da corrida. Quando o preview 3D entrar, este painel é o lugar dele.
 *
 * Não escreve em arquivo de outro cargo: só lê a API pública (__jogo) e cria DOM.
 */
(function () {
  'use strict';
  var ARTE = '/arte/lote/garagem-carro-3q.png';
  var PAINEL_ID = 'gar-preview';

  function el(tag, cls, pai, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    if (pai) pai.appendChild(e);
    return e;
  }

  function carroAtual() {
    var j = window.__jogo;
    if (!j || !j.catalogo) return null;
    try {
      var lista = j.catalogo() || [];
      for (var i = 0; i < lista.length; i++) if (lista[i].tem && lista[i].selecionado) return lista[i];
      for (var k = 0; k < lista.length; k++) if (lista[k].tem) return lista[k];
    } catch (e) { }
    return null;
  }

  function monta() {
    var gar = document.getElementById('garagem');
    if (!gar || !gar.classList.contains('on')) return;
    var velho = document.getElementById(PAINEL_ID);
    if (velho && velho.parentNode) velho.parentNode.removeChild(velho);

    var c = carroAtual();
    var painel = el('div', '', null);
    painel.id = PAINEL_ID;
    gar.insertBefore(painel, gar.firstChild);   // no celular o painel fica no topo

    var img = el('img', 'gp-foto', painel);
    img.src = ARTE;
    img.alt = c ? ('Carro na garagem: ' + c.nome) : 'Carro na garagem';

    var pe = el('div', 'gp-pe', painel);
    el('b', 'gp-nome', pe, c ? c.nome : 'Sem carro selecionado');
    el('span', 'gp-ficha', pe, c
      ? (c.hp + ' hp · ' + c.tq + ' Nm · ' + Math.round(c.kg) + ' kg' +
         (c.tracao ? ' · tração ' + c.tracao : ''))
      : 'escolha um carro com carro na grade');

    if (c) {
      var bt = el('button', 'gp-palco', pe, 'VER NO PALCO 3D');
      bt.onclick = function () {
        if (window.__jogo && window.__jogo.exposicao) window.__jogo.exposicao(c.id);
      };
    }
    document.body.classList.add('gar-preview');
  }

  function observa() {
    var gar = document.getElementById('garagem');
    if (!gar) { setTimeout(observa, 300); return; }
    // a garagem é repintada por innerHTML: observa o conteúdo e redesenha o painel
    var mo = new MutationObserver(function () {
      if (!document.getElementById('garagem').classList.contains('on')) {
        document.body.classList.remove('gar-preview');
        return;
      }
      monta();
    });
    mo.observe(gar, { childList: true });
    if (gar.classList.contains('on')) monta();
    // entrar/sair da garagem muda a classe 'on'
    new MutationObserver(function () {
      if (gar.classList.contains('on')) monta();
      else document.body.classList.remove('gar-preview');
    }).observe(gar, { attributes: true, attributeFilter: ['class'] });
  }

  window.GAR_PREVIEW = { monta: monta, arte: ARTE };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observa);
  } else {
    observa();
  }
})();
