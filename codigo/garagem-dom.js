/* garagem-dom.js — A GARAGEM ABRE NO CLIQUE, SEM 3D. (17/11, ordem do dono/portão C4)
 *
 * Medido no portão: clicando em GARAGEM antes do 3D, `#garagem` ficava `display:none`
 * com 0 cards — a tela só existia depois que o jogo (three + jogo.js) subia. O dono
 * descreve isso como "trava na segunda tela".
 *
 * Aqui a garagem é DESENHADA NO DOM, lendo carros.json (vitrine = 21 modelos) + curvas.json
 * + o arquivo do carro quando existe. Nada de three, nada de __renderer. O 3D só entra
 * quando o jogador pede (VER EM 3D) e, quando o jogo sobe, o jogo.js REPINTA a mesma
 * garagem com os mesmos cards — este arquivo sai de cena sem deixar resto.
 *
 * Regra de ouro: se algo faltar, a garagem aparece com o dado que tem e DIZ o que falta.
 */
(function () {
  'use strict';

  var DADOS = null, CARROS = null, promessa = null;
  var painel = null, sub = null, barra = null, aviso = null, grade = null, barraEsq = null;
  var aberta = false;

  function el(tag, cls, pai, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    if (pai) pai.appendChild(e);
    return e;
  }

  // o ← VOLTAR é o MESMO botão do hub: só o destino muda (handler nunca é trocado —
  // trocar o onclick durante o clique fazia a ação antiga e a nova dispararem juntas)
  function voltaAoHub() {
    fecha();
    if (window.HUB && window.HUB.abre) window.HUB.abre('menu');
  }
  function botaVoltar() {
    if (!window.HUB || !window.HUB.voltarEl) return null;
    var v = window.HUB.voltarEl();
    if (window.HUB.voltarPara) window.HUB.voltarPara(voltaAoHub);
    return v;
  }

  // ---------------------------------------------------------------- estilo
  function estilo() {
    if (document.getElementById('gar-dom-css')) return;
    var s = document.createElement('style');
    s.id = 'gar-dom-css';
    s.textContent = [
      // barra fixa: fica FORA de #garagem para sobreviver ao repintar do jogo.js
      '#gar-barra{position:fixed;left:0;right:0;top:0;z-index:27;display:none;',
      '  align-items:center;justify-content:space-between;gap:12px;padding:12px clamp(14px,4vw,54px);',
      '  pointer-events:none}',
      '#gar-barra.on{display:flex}',
      '#gar-barra>*{pointer-events:auto}',
      '#gar-barra .gar-bt,#gar-barra .hb-voltar{font-family:inherit;font-size:12px;font-weight:600;',
      '  letter-spacing:.16em;padding:10px 16px;border-radius:4px;cursor:pointer;',
      '  background:rgba(9,11,15,.78);color:#BFC4CB;border:1px solid rgba(191,196,203,.34);',
      '  touch-action:manipulation;-webkit-tap-highlight-color:transparent}',
      '#gar-barra .gar-bt:hover,#gar-barra .hb-voltar:hover{background:rgba(232,228,218,.14);',
      '  border-color:rgba(232,228,218,.4)}',
      '#gar-barra .gar-bt-3d{background:#C91F2C;border-color:#C91F2C;color:#F1F2F4}',
      '#gar-dom-aviso{color:#e9a63e}'
    ].join('\n');
    document.head.appendChild(s);
  }

  // ---------------------------------------------------------------- dados
  function carrega(cb) {
    if (DADOS) { cb(DADOS); return; }
    if (!promessa) {
      promessa = Promise.all([
        fetch('carros.json?b=' + Date.now()).then(function (r) { return r.json(); }),
        fetch('curvas.json?b=' + Date.now()).then(function (r) { return r.json(); }).catch(function () { return {}; }),
        // o arquivo do carro manda: massa, corte, marchas e CURVA MEDIDA
        import('./carros/index.js').then(function (m) { return m.CARROS || {}; }).catch(function () { return {}; }),
        // MINIATURAS (21/11): o card pedia 'mini/<id>.png' para TODO carro e 14 deles
        // não existiam — medido no log do servidor: 15 arquivos em 404 (busa, vr6, civic,
        // opala, kohler, c10, trx, shovel, radial5/9, lfa, merlin, f1, corsa16). Agora o
        // mapa diz qual arte REAL cada card usa (foto 3D > render do carro > foto do
        // motor) e quem não tem arte fica sem imagem, sem pedir arquivo inexistente.
        fetch('mini/mapa.json?b=' + Date.now()).then(function (r) { return r.json(); })
          .catch(function () { return { mapa: {} }; })
      ]).then(function (a) {
        DADOS = { carros: a[0], curvas: a[1], defs: a[2], mini: (a[3] && a[3].mapa) || {} };
        return DADOS;
      });
    }
    promessa.then(cb).catch(function () { cb(null); });
  }

  function pico(curva) {
    var hp = 0, tq = 0;
    (curva || []).forEach(function (p) {
      var h = p[1] * p[0] / 7127;
      if (h > hp) hp = h;
      if (p[1] > tq) tq = p[1];
    });
    return { hp: Math.round(hp), tq: Math.round(tq) };
  }

  function num(v) {
    return (v === undefined || v === null || !isFinite(v) || v === 0) ? 0 : Math.round(v);
  }

  // 21 linhas da vitrine, na ordem do dono, com o dado real de cada uma
  function lista() {
    if (!DADOS || !DADOS.carros) return [];
    var vit = (DADOS.carros.vitrine || []).slice()
      .sort(function (a, b) { return (a.ordem || 99) - (b.ordem || 99); });
    return vit.map(function (v) {
      var def = DADOS.defs && DADOS.defs[v.id] ? DADOS.defs[v.id] : null;
      // 'ferrari'/'corvette' são ids de arquivo; a vitrine usa o mesmo id
      var chave = v.motor || v.id;
      var curva = (def && def.curva) || ((DADOS.curvas[chave] || {}).curva) || [];
      var p = pico(curva);
      var hp = p.hp || num(v.potHp);
      var tq = p.tq || num(v.tqNm);
      var kg = (def && def.massa) || v.kg || 0;
      var corte = (def && def.corte) || v.redline || 0;
      var marchas = (def && def.marchas && def.marchas.length) || 0;
      return {
        id: v.id, nome: (def && def.nome) || v.nome || v.id,
        motor: v.motor, cyls: v.cyls || 0, hp: hp, tq: tq, kg: kg,
        corte: corte, marchas: marchas, rotulo: v.rotulo || '',
        cor: v.cor || '', tem: !!def, ficha: v.ficha || ''
      };
    });
  }

  // ---------------------------------------------------------------- tela
  function monta() {
    if (painel) return painel;
    var box = document.getElementById('garagem');
    if (!box) return null;
    box.innerHTML = '';
    box.__domGaragem = true;

    var topo = el('div', 'gar-topo', box);
    el('h1', '', topo, 'DRAG RACER V4');
    sub = el('p', 'gar-sub', topo, 'carregando o catálogo…');
    aviso = el('p', 'gar-sub', box, '');
    aviso.id = 'gar-dom-aviso';
    grade = el('div', 'gar-grade', box);
    painel = box;

    // barra fixa (fora do box: o jogo.js limpa o box quando sobe)
    if (!barra) {
      barra = el('div', '', document.body);
      barra.id = 'gar-barra';
      // o mesmo botão ← VOLTAR do hub é movido para cá: existe UM só no documento
      var v = window.HUB && window.HUB.voltarEl ? window.HUB.voltarEl() : null;
      var esq = barraEsq = el('div', '', barra);
      if (v) {
        esq.appendChild(v);
        botaVoltar();
      }
      var dir = el('div', '', barra);
      dir.style.display = 'flex';
      dir.style.gap = '10px';
      var b3d = el('button', 'gar-bt gar-bt-3d', dir, 'VER EM 3D');
      b3d.type = 'button';
      b3d.onclick = ver3d;
      b3d.__acao = ver3d;
    }
    pinta();
    return box;
  }

  function pinta() {
    if (!grade) return;
    grade.innerHTML = '';
    var l = lista();
    if (!l.length) {
      el('p', 'gar-sub', grade, 'o catálogo não carregou (carros.json) — nada de tela inventada');
      return;
    }
    var com = l.filter(function (c) { return c.tem; });
    if (sub) sub.textContent = com.length && com.length < l.length
      ? 'Correm ' + com.map(function (c) { return c.nome; }).join(' e ') +
        '. Os demais aparecem na vitrine: som e ficha, carro ainda não montado.'
      : 'Escolha o carro. O tempo é medido; o som é o motor calculando cada explosão.';

    l.forEach(function (c) {
      var card = el('button', 'gar-card', grade);
      card.type = 'button';
      card.setAttribute('data-carro', c.id);
      if (!c.tem) { card.setAttribute('aria-disabled', 'true'); card.style.cursor = 'default'; }
      var hd = el('div', 'gc-hd', null);
      el('span', 'gc-badge', hd, c.cyls ? c.cyls + 'CIL' : (c.motor || 'motor').toUpperCase());
      el('span', 'gc-nome', hd, c.nome);
      var chip = el('span', '', hd);
      chip.style.cssText = 'margin-left:auto;width:14px;height:14px;border-radius:3px;flex:0 0 auto;' +
        'border:1px solid rgba(232,228,218,.35);background:' + (c.cor ? '#' + c.cor : 'transparent');
      var nu = el('div', 'gc-num', null);
      [['hp', c.hp], ['Nm', c.tq], ['corte', c.corte], ['kg', c.kg]].forEach(function (par) {
        if (!par[1]) return;
        var d = el('div', '', nu);
        el('b', '', d, String(par[1]));
        el('span', '', d, par[0]);
      });
      // MINIATURA REAL (17/11, corrigida em 21/11): a arte vem do mapa medido em disco
      // (mini/<id>.png = foto do próprio modelo 3D do jogo; senão img/mini/carro_<id>.png;
      // senão img/mini/motor_<id>.webp). Sem arte no mapa o card NÃO pede imagem — antes
      // ele pedia 'mini/<id>.png' para todo mundo e 14 cards davam 404 a cada abertura.
      var arteMini = (DADOS && DADOS.mini) ? DADOS.mini[c.id] : null;
      if (arteMini) {
        var img = document.createElement('img');
        img.className = 'gc-mini';
        // estilo INLINE (17/11): as regras do .gc-mini viviam num cssMini() que nunca era
        // chamado e a imagem saía em 900x520 natural, estourando o card e cortando a grade.
        img.style.cssText = 'width:100%;height:72px;object-fit:cover;object-position:center 62%;' +
          'border-radius:5px;margin:8px 0 4px;background:#0d1014;display:block';
        img.alt = c.nome;
        img.loading = 'lazy';
        img.src = arteMini;
        // arte quebrada (arquivo removido depois do mapa)? some, não deixa card vazio
        img.onerror = function () { this.style.display = 'none'; };
        card.appendChild(hd); card.appendChild(img); card.appendChild(nu);
      } else {
        card.appendChild(hd); card.appendChild(nu);
      }
      var ft = [];
      if (c.hp && c.kg) ft.push((c.hp / c.kg).toFixed(2) + ' hp/kg');
      if (c.rotulo) ft.push(c.rotulo);
      if (c.marchas) ft.push(c.marchas + 'M');
      el('div', 'gc-ft', card, ft.join(' · '));
      var ft2 = el('div', 'gc-ft', card, c.tem ? 'seu carro · clique para ver em 3D' : 'SEM CARRO');
      ft2.style.marginTop = '8px';
      ft2.style.color = c.tem ? 'var(--verde,#7ee08a)' : 'rgba(232,228,218,.45)';
      card.onclick = function () {
        if (!c.tem) {
          if (aviso) aviso.textContent = c.nome + ': som e lugar na garagem, carro ainda não montado.';
          return;
        }
        if (aviso) aviso.textContent = c.nome + ': montando o 3D — a garagem continua aberta.';
        pede3d();
      };
      card.__acao = card.onclick;
    });
  }

  // ---------------------------------------------------------------- 3D
  function pede3d() {
    try { window.__pediuJogo = true; } catch (e) {}
    if (window.Jogo && typeof window.Jogo.carrega === 'function') { window.Jogo.carrega(); return; }
    if (typeof window.__iniciaJogo === 'function') { try { window.__iniciaJogo(); } catch (e) {} }
  }

  function ver3d() {
    pede3d();
    var n = 0;
    var iv = setInterval(function () {
      var j = window.__jogo;
      if (j && j.exposicao) {
        clearInterval(iv);
        try { j.exposicao(); } catch (e) {}
        return;
      }
      if (++n > 80) clearInterval(iv);
    }, 250);
  }

  // A BARRA NÃO MORRE COM O 3D. Medido 17/11: quando o jogo subia, o menu dele (body.menu-on)
  // escondia a garagem e o "← VOLTAR" ficava com 0×0 — botão morto. Aqui a barra segue
  // visível enquanto o jogador estiver na garagem OU no palco 3D (exposição) que ela abriu.
  var vigiaBarra = null;
  function estadoJogo() {
    var j = window.__jogo;
    if (!j || !j.estado) return null;
    try { return (j.estado() || {}).estado || null; } catch (e) { return null; }
  }
  function sincronizaBarra() {
    if (!barra) return;
    var g = document.getElementById('garagem');
    var naGaragem = !!(g && g.classList.contains('on'));
    var e = estadoJogo();
    var noPalco = (e === 'exposicao');
    var quer = aberta && (naGaragem || noPalco || !e);
    barra.classList.toggle('on', quer);
    if (naGaragem && e && e !== 'garagem') {
      // o jogo trocou de estado e escondeu a garagem: mantém o que o jogador pediu
      try { if (window.HUD && window.HUD.menu && window.HUD.menu.fecha) window.HUD.menu.fecha(); } catch (er) {}
      document.body.classList.remove('menu-on');
    }
  }
  function ligaBarra() {
    if (vigiaBarra) return;
    vigiaBarra = setInterval(function () {
      if (!aberta) { clearInterval(vigiaBarra); vigiaBarra = null; return; }
      sincronizaBarra();
    }, 400);
  }

  // ---------------------------------------------------------------- abre/fecha
  function abre() {
    estilo();
    var box = document.getElementById('garagem');
    if (!box) return false;
    monta();
    if (!DADOS) carrega(function () { pinta(); });
    box.classList.add('on');
    document.body.classList.add('garagem-on');
    document.body.classList.remove('menu-on', 'hub-on');
    aberta = true;
    ligaBarra();
    if (barra) {
      // o botão ← VOLTAR vem do hub (um só no documento) e volta com ele depois
      var v = window.HUB && window.HUB.voltarEl ? window.HUB.voltarEl() : null;
      if (v && barraEsq && v.parentElement !== barraEsq) {
        barraEsq.appendChild(v);
        botaVoltar();
      }
      barra.classList.add('on');
    }
    if (window.GaragemPreview && window.GaragemPreview.atualiza) window.GaragemPreview.atualiza();
    return true;
  }

  function fecha() {
    var box = document.getElementById('garagem');
    if (box) box.classList.remove('on');
    document.body.classList.remove('garagem-on');
    if (barra) barra.classList.remove('on');
    aberta = false;
  }

  // o jogo.js repinta #garagem (innerHTML='') quando o 3D sobe: a barra fica, o resto é dele
  function vigia() {
    var box = document.getElementById('garagem');
    if (!box) { setTimeout(vigia, 300); return; }
    new MutationObserver(function () {
      if (!box.classList.contains('on') && aberta && !estadoJogo()) box.classList.add('on');
      if (barra) sincronizaBarra();
    }).observe(box, { attributes: true, attributeFilter: ['class'] });
  }

  window.GARAGEM_DOM = { abre: abre, fecha: fecha, monta: monta, pinta: pinta, lista: lista,
                         aberta: function () { return aberta; } };

  estilo();
  // catálogo adiantado: quando o dedo toca em GARAGEM o dado já está na memória
  function acorda() {
    vigia();
    carrega(function () { if (aberta) pinta(); });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', acorda);
  } else {
    acorda();
  }
})();
