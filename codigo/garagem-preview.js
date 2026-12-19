/* garagem-preview.js — O CARRO NA TELA DA GARAGEM (16/11)
 *
 * O dono cobrou: "não aparece carro em nenhuma das imagens" e o portão mediu 0% de
 * carro na garagem (na corrida já eram 9,58% do quadro).
 *
 * Este módulo é um só arquivo, um só dono: monta o painel #gar-preview (o CSS já
 * existe no index.html) e o mantém sincronizado com o carro selecionado. Não toca
 * em jogo.js, não toca na física: só lê a API pública window.__jogo.
 *
 * Regra de ouro: se qualquer coisa faltar, o painel NÃO aparece e o jogo segue —
 * nada de tela quebrada por causa de preview.
 */
(function () {
  'use strict';

  var ARTE = '/arte/lote/v4/gerados/';

  // Foto de vitrine por carro. Antes: 3 ids (ferrari458, corvette_z06) que NAO
  // existem no catalogo (os ids reais sao ferrari, corvette), entao todo carro
  // caia na mesma imagem. Agora usa a arte de vitrine que foi gerada na placa
  // (vitrine-2026/<carro>/3q.webp, 41 a 43 KB cada -- cabe no celular).
  var VIT = '/vitrine-2026/';
  var FOTO = {
    ferrari:  VIT + 'ferrari/3q.webp',
    corvette: VIT + 'z06/3q.webp',
    corsa16:  VIT + 'corsa16/showroom.webp',
    civic:    VIT + 'civic/3q.webp',
    vr6:      VIT + 'vr6/3q.webp',
    opala:    VIT + 'opala/showroom.webp',
    lfa:      VIT + 'lfa/3q.webp'
  };
  var FOTO_PADRAO = ARTE + 'garagem_s20261116_v3.png';

  var painel = null, img = null, nomeEl = null, fichaEl = null, aberto = false;

  function api() { return window.__jogo || null; }

  function carroAtual() {
    var j = api();
    if (!j) return null;
    try {
      var lista = (j.catalogo && j.catalogo()) || [];
      var sis = (j.sistemas && j.sistemas()) || null;
      var id = sis && sis.carro;                    // o carro ESCOLHIDO vive no save
      for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i];
      for (var k = 0; k < lista.length; k++) if (lista[k].selecionado) return lista[k];
      for (var m = 0; m < lista.length; m++) if (lista[m].tem) return lista[m];
    } catch (e) { /* silencioso: preview nunca derruba o jogo */ }
    return null;
  }

  function num(v, suf) {
    return (v === undefined || v === null || !isFinite(v) || v === 0) ? '—' : (Math.round(v) + suf);
  }

  function monta() {
    if (painel) return painel;
    painel = document.createElement('div');
    painel.id = 'gar-preview';
    img = document.createElement('img');
    img.className = 'gp-foto';
    img.alt = 'Carro selecionado';
    var pe = document.createElement('div');
    pe.className = 'gp-pe';
    nomeEl = document.createElement('div'); nomeEl.className = 'gp-nome';
    fichaEl = document.createElement('div'); fichaEl.className = 'gp-ficha';
    var bt = document.createElement('button');
    bt.className = 'gp-palco';
    bt.type = 'button';
    bt.textContent = 'VER EM 3D';
    bt.onclick = function () {
      var j = api();
      try { if (j && j.exposicao) j.exposicao(); } catch (e) {}
    };
    pe.appendChild(nomeEl); pe.appendChild(fichaEl); pe.appendChild(bt);
    painel.appendChild(img); painel.appendChild(pe);
    document.body.appendChild(painel);
    return painel;
  }

  function atualiza() {
    var c = carroAtual();
    if (!c) return;                       // sem dado: não inventa carro
    var p = monta();
    var src = FOTO[c.id] || FOTO_PADRAO;
    if (img.getAttribute('src') !== src) img.src = src;
    nomeEl.textContent = c.nome || c.id;
    var nm = (c.marchas && c.marchas.length) ? c.marchas.length + 'M' : '—';
    fichaEl.textContent = num(c.hp, ' hp') + ' · ' + num(c.tq, ' Nm') + ' · ' + num(c.kg, ' kg') + ' · ' + nm;
    p.style.display = 'block';
  }

  function esconde() {
    if (painel) painel.style.display = 'none';
    document.body.classList.remove('gar-preview');
  }

  function observa() {
    var g = document.getElementById('garagem');
    if (!g) { setTimeout(observa, 400); return; }
    function sincroniza() {
      aberto = g.classList.contains('on');
      if (aberto) {
        document.body.classList.add('gar-preview');
        atualiza();
      } else {
        esconde();
      }
    }
    new MutationObserver(sincroniza).observe(g, { attributes: true, attributeFilter: ['class'] });
    sincroniza();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observa);
  } else {
    observa();
  }

  window.GaragemPreview = { atualiza: atualiza, esconde: esconde };
})();
