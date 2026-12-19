/* hub.js — AMBIENTES DO JOGO (Designer de Interface, ARRANCADA)
 *
 * O dono cobrou: "não tem menu? não tem os ambientes dinamômetro, loja, preparação?"
 * Este arquivo entrega o HUB de telas com a arte que já existia em /arte/lote/ e
 * devolve navegação clicável com voltar coerente:
 *
 *   LOGIN -> MENU -> GARAGEM -> DINAMÔMETRO -> LOJA/PREPARAÇÃO -> PISTA
 *                  -> RESULTADO -> RANKING -> PERFIL
 *
 * Regras que este arquivo respeita:
 *  - não inventa número: o que a tela mostra vem de window.__jogo (catálogo, estado,
 *    sistemas) ou do próprio save; onde não há dado, a tela DIZ que não há (nada de
 *    "—" fingindo dado, nada de card vazio).
 *  - não escreve em arquivo de outro cargo: só cria DOM e lê a API pública.
 *  - o carro aparece: a garagem/l oja têm "VER O CARRO", que usa o palco 3D do jogo
 *    (__jogo.exposicao) — a cena é a de verdade.
 */
(function () {
  'use strict';

  var HUB = {};
  var ARTE = '/arte/lote/v4/gerados/';   // arte fotorrealista do FLUX (16/11)
  // MEDIDO 17/11 (regente): a arte de SPLASH mora em v4/splash/, IRMÃ de v4/gerados/.
  // Com ARTE+'splash/' o hub pedia /arte/lote/v4/gerados/splash/01-largada-noite.webp e
  // levava 404 em TODAS as 8 telas — a tela inicial caía sempre na arte-base.
  var SPLASH_DIR = '/arte/lote/v4/splash/';
  var telas = {};          // nome -> elemento
  var atual = null;
  var anterior = null;

  // ------------------------------------------------------------------ CSS
  var CSS = [
    // z-index 46: o hub é a PORTA do jogo. MEDIDO (16/11): com 30 ele ficava abaixo do
    // #menu do jogo (34) e o clique no ENTRAR caía no menu velho — a tela não trocava.
    // fundo OPACO de garantia: se a arte falhar (404/permissao), o jogo nao pode aparecer
    // por tras do hub. MEDIDO 16/11: sem isto a garagem inteira vazava entre os chips.
    '#hub{position:fixed;inset:0;z-index:46;display:none;overflow:hidden;background:var(--tinta,#090B0F)}',
    'body:has(#hub.on) #menu{display:none!important}',
    'body:has(#hub.on) #carregando{display:none!important}',
    '#hub .hb-tela[data-tela="login"] h2{display:none!important}',
    // BLINDAGEM (16/11): qualquer camada que fique por cima nao pode engolir o clique.
    'body:has(#hub.on) #carregando{pointer-events:none!important}',
    // ---- GARAGEM NO HUB (17/11): cartão com foto + grade de modelos
    '#hub .hb-gar{grid-template-columns:minmax(280px,44%) 1fr;align-items:start;gap:18px}',
    '#hub .hb-card{background:rgba(13,17,22,.92);border:1px solid var(--aco,#242A33);border-radius:6px;overflow:hidden}',
    '#hub .hb-card-foto{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:#0B0E12}',
    '#hub .hb-card-pe{padding:12px 14px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}',
    '#hub .hb-card-nome{font-size:20px;letter-spacing:.01em;color:var(--papel)}',
    '#hub .hb-card-ficha{font-family:var(--mono,monospace);font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--prata,#BFC4CB)}',
    '#hub .hb-bt-mini{min-height:40px;padding:0 16px;font-size:12px}',
    '#hub .hb-lista{display:grid;grid-template-columns:1fr 1fr;gap:8px;max-height:52vh;overflow:auto}',
    '#hub .hb-item{border:1px solid rgba(255,255,255,.07);border-radius:4px;padding:8px 10px;background:rgba(10,13,17,.72)}',
    '#hub .hb-item b{display:block;font-size:13px;color:var(--papel);letter-spacing:.02em}',
    '#hub .hb-item span{display:block;font-family:var(--mono,monospace);font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#7A828C;margin-top:3px}',
    '#hub .hb-item.tem{border-color:rgba(201,31,44,.55)}',
    '#hub .hb-item.tem span{color:var(--prata,#BFC4CB)}',
    '@media (max-width:47.5em){#hub .hb-gar{grid-template-columns:1fr}#hub .hb-lista{grid-template-columns:1fr 1fr;max-height:none}}',
    '#hub .hb-tela{pointer-events:auto}',
    '#hub .hb-bt,#hub .hb-voltar,#hub .hb-chip{touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}',
    '#hub .hb-tela .hb-centro .hb-bt{position:relative;z-index:2;cursor:pointer}',
    '#hub.on{display:block}',
    '#hub .hb-fundo{position:absolute;inset:0;background-size:cover;background-position:center;pointer-events:none!important;z-index:0}',
    // MEDIDO 17/11: o véu é position:absolute e o conteúdo é estático -> o véu pintava
    // POR CIMA dos botões e comia todos os cliques do MENU (o ENTRAR só funcionava
    // porque ganhou z-index). Véu e fundo nunca recebem clique.
    '#hub .hb-veu{pointer-events:none!important;z-index:0}',
    '#hub .hb-grade,#hub .hb-topo,#hub .hb-centro,#hub .hb-painel,#hub .hb-nota,#hub .hb-linha{position:relative;z-index:2}',
    '  filter:saturate(.92);pointer-events:none}',
    // véu: medido no PIXEL (16/11) — com .86/.52 o título caía sobre área clara da arte
    // (rgb 228,228,216) e dava 1,01:1. Agora o lado do texto é quase opaco.
    '#hub .hb-veu{position:absolute;inset:0;pointer-events:none;',
    // a arte tem de APARECER (direção de arte): véu .75 no lado do texto e .40 na direita.
    // A leitura não depende dele: cabeçalho tem painel, nota tem cama e botão tem fundo.
    '  background:linear-gradient(100deg,rgba(6,8,11,.78) 0%,rgba(6,8,11,.62) 52%,rgba(6,8,11,.38) 100%)}',
    '#hub .hb-olho,#hub h2,#hub .hb-bt b,#hub .hb-bt span,#hub .hb-linha b,',
    '#hub .hb-linha span{text-shadow:0 2px 10px rgba(0,0,0,.85)}',
    // texto solto ganha cama escura própria: a arte aparece, a leitura não depende dela
    '#hub .hb-nota{background:rgba(6,8,11,.78);padding:10px 12px;border-radius:4px}',
    // a tagline cai sobre a área clara da arte do login: medido 3,36:1 com o cinza;
    // em off-white com sombra passa de 6:1. É título, não microcopy.
    '#hub .hb-tag{color:var(--papel,#E8E4DA) !important;text-shadow:0 2px 12px rgba(0,0,0,.95)}',
    // o veu e a arte sao absolutos e precisam continuar absolutos: a regra genérica
    // `>*` os jogava para position:relative e a arte sumia (altura zero). MEDIDO 16/11:
    // o fundo nunca apareceu por causa disto. Agora o z-index é só no conteúdo.
    '#hub .hb-topo,#hub .hb-grade,#hub .hb-centro,#hub .hb-nota,#hub .hb-olho,',
    '#hub h2,#hub .hb-linha,#hub canvas{position:relative;z-index:1}',
    '#hub .hb-tela{position:absolute;inset:0;display:none;flex-direction:column;',
    '  padding:clamp(18px,3.4vw,44px);overflow-y:auto}',
    '#hub .hb-tela.on{display:flex}',
    '#hub .hb-topo{display:flex;align-items:center;justify-content:space-between;gap:16px;',
    '  border-bottom:1px solid rgba(232,228,218,.14);padding:10px 14px;margin:-10px -14px 0;',
    // painel atrás do cabeçalho: medido no PIXEL, o título grande em cima da arte clara
    // dava 1,01:1 em loja/ranking/perfil. O fundo do título passa a ser escuro de verdade.
    '  background:linear-gradient(180deg,rgba(6,8,11,.86),rgba(6,8,11,.62));border-radius:6px}',
    '#hub .hb-olho{font-size:12px;letter-spacing:.28em;text-transform:uppercase;',
    '  color:rgba(150,159,168,.95)}',
    '#hub h2{margin:10px 0 0;font-size:clamp(30px,5.2vw,58px);font-weight:700;',
    '  letter-spacing:.02em;line-height:.94}',
    // vermelho de MARCA como destaque, não preenchimento: régua de 64px sob o título
    '#hub h2::after{content:"";display:block;width:64px;height:2px;margin-top:12px;',
    '  background:var(--vermelho,#C91F2C)}',
    '#hub .hb-voltar{font-family:inherit;font-size:12px;font-weight:600;letter-spacing:.16em;',
    '  text-transform:uppercase;cursor:pointer;padding:10px 16px;min-height:44px;',
    '  background:rgba(8,10,13,.72);color:rgba(232,228,218,.9);',
    '  border:1px solid rgba(232,228,218,.2);border-radius:3px}',
    '#hub .hb-voltar:hover{background:rgba(232,228,218,.14);border-color:rgba(232,228,218,.4)}',
    '#hub .hb-voltar:focus-visible,#hub .hb-bt:focus-visible{outline:2px solid #e9a63e;outline-offset:2px}',
    '#hub .hb-grade{display:grid;gap:12px;margin-top:clamp(18px,3vw,34px);',
    '  grid-template-columns:repeat(auto-fit,minmax(240px,1fr));max-width:1180px}',
    '#hub .hb-bt{font-family:inherit;text-align:left;cursor:pointer;padding:18px 18px;',
    '  min-height:84px;background:rgba(12,15,20,.82);color:#e8e4da;',
    '  border:1px solid rgba(232,228,218,.16);border-radius:8px;transition:border-color .15s,background .15s,transform .12s}',
    '#hub .hb-bt:hover{background:rgba(21,26,32,.94);border-color:rgba(232,228,218,.42);transform:translateY(-2px)}',
    '#hub .hb-bt:active{transform:translateY(1px)}',
    '#hub .hb-bt b{display:block;font-size:18px;letter-spacing:.04em;text-transform:uppercase}',
    '#hub .hb-bt span{display:block;margin-top:6px;font-size:12px;letter-spacing:.1em;',
    '  text-transform:uppercase;color:rgba(150,159,168,.95)}',
    '#hub .hb-linha{display:flex;justify-content:space-between;align-items:baseline;gap:14px;',
    '  border-top:1px solid rgba(232,228,218,.12);padding:12px 0;max-width:820px}',
    '#hub .hb-linha b{font-family:"JetBrains Mono",monospace;font-size:15px}',
    '#hub .hb-linha span{font-size:12px;letter-spacing:.14em;text-transform:uppercase;',
    '  color:rgba(150,159,168,.95)}',
    '#hub .hb-nota{margin-top:18px;max-width:680px;font-size:13px;line-height:1.5;',
    '  color:rgba(232,228,218,.78)}',
    '#hub canvas{display:block;width:100%;max-width:820px;height:auto;margin-top:18px;',
    '  background:rgba(8,10,13,.6);border:1px solid rgba(232,228,218,.14);border-radius:6px}',
    '#hub .hb-emblema{width:120px;height:auto;display:block;margin:0 auto 22px;',
    // o PNG do emblema tem fundo escuro: screen derruba o preto e o logo flutua
    '  mix-blend-mode:screen}',
    '#hub .hb-centro{flex:1;display:flex;flex-direction:column;align-items:center;',
    '  justify-content:center;text-align:center;gap:8px}',
    '@media (max-width:47.5em){#hub .hb-tela{padding:16px}',
    '  #hub .hb-grade{grid-template-columns:1fr}',
    '  #hub .hb-bt{min-height:64px;padding:14px}}',
    // ---- BLOCO PNEU: barra fina, número em mono, palavra do estado (ordem do dono)
    '#hub .hb-pneu{display:flex;flex-direction:column;gap:8px;max-width:820px;margin-top:6px}',
    '#hub .hb-pneu-linha{display:grid;grid-template-columns:270px 1fr 64px 150px;',
    '  align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--aco,#242A33);',
    '  border-radius:4px;background:rgba(23,27,34,.86)}',
    '#hub .hb-pneu-nome{font-size:12px;letter-spacing:.14em;text-transform:uppercase;white-space:nowrap;',
    '  color:var(--apagado,#BFC4CB)}',
    '#hub .hb-pneu-linha .hb-pneu-barra{display:block;height:6px;border-radius:3px;',
    '  background:#6E7681;transition:width .15s linear}',
    '#hub .hb-pneu-linha.ideal .hb-pneu-barra{background:#45A875}',
    '#hub .hb-pneu-linha.quente .hb-pneu-barra{background:#C91F2C}',
    '#hub .hb-pneu-num{font-family:"Roboto Mono","JetBrains Mono",monospace;font-size:15px;',
    '  font-weight:700;text-align:right;color:var(--papel,#F1F2F4)}',
    '#hub .hb-pneu-estado{font-size:12px;letter-spacing:.12em;text-transform:uppercase;',
    '  text-decoration:none;color:var(--apagado,#BFC4CB)}',
    '#hub .hb-pneu-linha.ideal .hb-pneu-estado{color:#45A875}',
    '#hub .hb-pneu-linha.quente .hb-pneu-estado{color:#C91F2C}',
    // grid do manual: dados 4%/12% (27% de largura · 65% de altura), LARGAR 78%/85% (18%x9%)
    // o cabeçalho da pré-corrida é barra fina: o grid manda os dados começarem em 12%,
    // então o título não pode ocupar 18% (medido: sobreposição ANTES DE LARGAR x PISTA).
    '#hub .hb-tela[data-tela="pre"] .hb-topo{padding:4px 12px;margin:-4px -12px 0}',
    '#hub .hb-tela[data-tela="pre"] h2{font-size:clamp(20px,2.2vw,30px);margin:4px 0 0}',
    '#hub .hb-tela[data-tela="pre"] h2::after{display:none}',
    // bloco do pneu: slot livre à direita (45% / 36%), fora da coluna que rola
    '#hub .hb-tela[data-tela="pre"] .hb-pneu-bloco{position:absolute;left:45%;top:36%;',
    '  width:48%;display:flex;flex-direction:column;gap:8px}',
    '#hub .hb-tela[data-tela="pre"] .hb-pneu-bloco .hb-nota{margin-top:4px;max-width:none}',
    '#hub .hb-tela[data-tela="pre"] .hb-dados{position:absolute;left:4%;top:12%;width:27%;',
    '  max-height:65%;overflow-y:auto;padding-right:6px}',
    '#hub .hb-tela[data-tela="pre"] .hb-largar{position:absolute;left:78%;top:85%;width:18%;',
    '  min-width:0;height:9%;display:flex;flex-direction:column;justify-content:center}',
    '@media (max-width:64em){#hub .hb-pneu-linha{grid-template-columns:1fr 44px;',
    '  grid-template-areas:"nome num" "barra barra" "estado estado";row-gap:6px}',
    '  #hub .hb-pneu-nome{grid-area:nome}#hub .hb-pneu-num{grid-area:num}',
    '  #hub .hb-pneu-barra{grid-area:barra}#hub .hb-pneu-estado{grid-area:estado}',
    '  #hub .hb-tela[data-tela="pre"] .hb-dados{position:static;width:auto;max-height:none;',
    '  overflow:visible}',
    '  #hub .hb-tela[data-tela="pre"] .hb-largar{position:static;width:auto;height:auto;',
    '  margin-top:18px}',
    '  #hub .hb-tela[data-tela="pre"] .hb-pneu-bloco{position:static;width:auto;margin-top:14px}}',
    // ================= AUDITORIA UX/UI 18/11 (dupla Hermes + GPT) =================
    // JANELA MEDIDA DO DONO: 678x322. Medido no navegador (Playwright, 18/11): a lista do
    // menu tinha 6 itens de 646x74 = 504 px de altura dentro de uma janela de 322 -> só 2
    // apareciam; o botão ENTRAR terminava em y=383 (61 px abaixo da dobra); o LARGAR da
    // pré-corrida ficava em y=2408 (7,5 telas abaixo) porque abaixo de 1024 px de largura
    // os blocos absolutos viravam coluna. Estas regras valem só em janela BAIXA (<=420 px
    // de altura): o layout grande continua exatamente como foi aprovado.
    '#hub .hb-bt.sel{background:rgba(26,31,38,.96);border-color:rgba(232,228,218,.55);',
    '  box-shadow:inset 3px 0 0 var(--vermelho,#C91F2C)}',
    '#hub .hb-bt.sel b{color:#fff}',
    '#hub .hb-voltar.sel{background:rgba(232,228,218,.18);border-color:rgba(232,228,218,.6)}',
    '@media (max-height:420px){',
    '  #hub .hb-tela{padding:8px 12px}',
    '  #hub .hb-topo{padding:4px 10px;margin:-4px -10px 0}',
    '  #hub .hb-olho{display:none}',
    '  #hub h2{font-size:20px;margin:0;line-height:1}',
    '  #hub h2::after{display:none}',
    '  #hub .hb-voltar{min-height:32px;padding:5px 12px;font-size:11px}',
    '  #hub .hb-grade{margin-top:8px;gap:6px;grid-template-columns:1fr 1fr}',
    '  #hub .hb-bt{min-height:44px;padding:6px 10px}',
    '  #hub .hb-bt b{font-size:14px}',
    '  #hub .hb-bt span{font-size:10px;margin-top:1px;letter-spacing:.06em}',
    '  #hub .hb-nota{display:none}',
    '  #hub .hb-centro{gap:2px}',
    '  #hub .hb-centro .hb-bt{min-height:40px;width:260px}',
    '  #hub .hb-tela[data-tela="login"] .hb-emblema{width:64px;margin:0 auto 4px}',
    '  #hub .hb-tag{font-size:10px}',
    '  #hub .hb-tela[data-tela="login"] .hb-nota{display:-webkit-box;-webkit-line-clamp:2;',
    '    -webkit-box-orient:vertical;overflow:hidden;font-size:10.5px;padding:4px 8px;max-width:52ch}',
    '  #hub .hb-linha{padding:5px 0}',
    '  #hub .hb-linha b{font-size:12px}',
    '  #hub .hb-linha span{font-size:10px}',
    '  #hub canvas{margin-top:8px;max-height:120px}',
    '  #hub .hb-tela[data-tela="pre"] .hb-dados{position:absolute;left:4%;top:14%;width:40%;',
    '    max-height:56%;overflow-y:auto;padding-right:6px}',
    '  #hub .hb-tela[data-tela="pre"] .hb-pneu-bloco{position:absolute;left:47%;top:26%;width:50%}',
    '  #hub .hb-tela[data-tela="pre"] .hb-largar{position:absolute;left:auto;right:12px;top:auto;',
    '    bottom:10px;width:auto;min-width:160px;height:auto;padding:10px 16px;flex-direction:row;',
    '    gap:10px;align-items:center;justify-content:center}',
    '}'
  ].join('\n');

  function estilo() {
    if (document.getElementById('hub-css')) return;
    var s = document.createElement('style');
    s.id = 'hub-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function el(tag, cls, pai, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    if (pai) pai.appendChild(e);
    return e;
  }

  // ------------------------------------------------------------------ dados
  function api() { return window.__jogo || null; }

  // ---- FALLBACK INDEPENDENTE DO BOOT DO JOGO
  // O jogo trava a thread principal ao carregar (item de infra). Se __jogo ainda não
  // existe, o hub lê carros.json + curvas.json direto e monta o catálogo sozinho —
  // assim PRE e DINAMÔMETRO nunca ficam vazios esperando o 3D.
  var DADOS = null, dadosPromessa = null;
  function carregaDados(cb) {
    if (DADOS) { cb(DADOS); return; }
    if (!dadosPromessa) {
      dadosPromessa = Promise.all([
        fetch('carros.json').then(function (r) { return r.json(); }),
        fetch('curvas.json').then(function (r) { return r.json(); }).catch(function () { return {}; })
      ]).then(function (a) { DADOS = { carros: a[0], curvas: a[1] }; return DADOS; });
    }
    dadosPromessa.then(cb).catch(function () { cb(null); });
  }

  function doArquivo(d, id) {
    if (!d || !d.carros) return [];
    // VITRINE primeiro (17/11): o fallback antigo lia d.carros.carros, a lista LEGADA, onde
    // só Ferrari e Corvette tinham `jogavel: true` — por isso a pré-corrida mostrava 2
    // carros mesmo com 8 carrocerias publicadas. A vitrine tem os 21 com temCarro/carro3d.
    var vit = d.carros.vitrine || [];
    if (vit.length) {
      return vit.map(function (v) {
        var cur = (d.curvas || {})[v.motor || v.id] || {};
        var pontos = cur.curva || [];
        var maxTq = 0, maxHp = 0;
        pontos.forEach(function (pt) {
          var hp = (pt[1] * pt[0]) / 7127;
          if (pt[1] > maxTq) maxTq = pt[1];
          if (hp > maxHp) maxHp = hp;
        });
        return {
          id: v.id, nome: v.nome, motor: v.motor || v.id, kg: v.kg,
          redline: v.redline, cyls: v.cyls,
          hp: v.potHp || (maxHp ? Math.round(maxHp) : null),
          tq: v.tqNm || (maxTq ? Math.round(maxTq) : null),
          marchas: Array.isArray(v.marchas) ? v.marchas : [],
          tem: !!(v.temCarro && v.carro3d),
          selecionado: !!v.inicial,
          carroceria: v.carro3d ? { arquivo: v.carro3d, comprimento: v.comprimento, cor: v.cor || '' } : null
        };
      });
    }
    var lista = (d.carros.carros || []).slice();
    return lista.map(function (c) {
      var cur = (d.curvas || {})[c.motor] || {};
      var pontos = cur.curva || [];
      var maxTq = 0, maxHp = 0;
      pontos.forEach(function (p) {
        var hp = (p[1] * p[0]) / 7127;
        if (p[1] > maxTq) maxTq = p[1];
        if (hp > maxHp) maxHp = hp;
      });
      return {
        id: c.id, nome: c.nome, motor: c.motor, kg: c.kg, redline: c.corte,
        marchas: Array.isArray(c.marchas) ? c.marchas : (c.marchas ? [] : []),
        cyls: c.cyls, hp: maxHp ? Math.round(maxHp) : null, tq: maxTq ? Math.round(maxTq) : null,
        tem: !!c.jogavel, selecionado: !!c.inicial, ficha: c.ficha
      };
    });
  }

  function carros() {
    var j = api();
    var lista = [];
    if (j && j.catalogo) { try { lista = j.catalogo() || []; } catch (e) { lista = []; } }
    if (lista.length) return lista;
    return doArquivo(DADOS, null);   // fallback: carros.json + curvas.json
  }

  function sistemas() {
    var j = api();
    if (!j || !j.sistemas) return null;
    try { return j.sistemas(); } catch (e) { return null; }
  }

  // O jogo demora a bootar (main thread trava — item de infra conhecido). Sem isto,
  // PRE/DINO renderizavam "SEM CARRO" e nunca se corrigiam. Aqui a tela se re-renderiza.
  function retenta(nome, telaFn, tentativas) {
    var n = 0;
    var id = setInterval(function () {
      n++;
      if (comCarro().length || n >= (tentativas || 25)) { clearInterval(id); }
      if (comCarro().length) { try { telaFn(); } catch (e) {} clearInterval(id); }
    }, 1000);
    return id;
  }

  // O 3D entra sob demanda. Toda ação que precisa do jogo chama isto primeiro.
  function exigeJogo(cb) {
    if (window.__jogo) { cb && cb(); return; }
    window.__pediuJogo = true;
    // 3D entra por aqui: o carregador injeta os scripts na ordem e chama __iniciaJogo.
    if (window.Jogo && typeof window.Jogo.carrega === 'function') { window.Jogo.carrega(); }
    else if (typeof window.__iniciaJogo === 'function') { try { window.__iniciaJogo(); } catch (e) { console.error('boot', e); } }
    var n = 0;
    var iv = setInterval(function () {
      if (window.__jogo || ++n > 60) { clearInterval(iv); cb && cb(); }
    }, 500);
  }

  function comCarro() {
  // MVP do jogo: um carro só. Trocar aqui quando outro passar no portão do óbvio.
  var MVP_CARRO = 'ej22b';

    // MEDIDO 17/11 (dono: "a pré-corrida lista só 2 carros"): `c.tem` significa CARRO
    // COMPRADO no save, não "tem carroceria". Sem economia no jogo, o save só tinha 2
    // (Ferrari e Corvette) e a lista escondia os outros 6. Agora o critério é ter
    // carroceria/arquivo: é o que decide se o carro pode correr.
    var lista = carros().filter(function (c) {
      if (c.semCarro) return false;
      if (c.carroceria && c.carroceria.arquivo) return true;
      return !!c.tem;
    });
    // MVP DE UM CARRO (ordem do dono, 18/11): enquanto o portão do óbvio não passar em
    // todos os critérios, a pista não oferece elenco. O critério do MVP é medido, não
    // escolhido: `ej22b` é a única carroceria com roda separada, pivô 0,000 m e curva
    // publicada (portão do óbvio, 02:09). Os outros entram quando passarem.
    var mvp = lista.filter(function (c) { return c.id === MVP_CARRO; });
    return mvp.length ? mvp : lista.slice(0, 1);
  }

  function estadoJogo() {
    var j = api();
    if (!j || !j.estado) return null;
    try { return j.estado(); } catch (e) { return null; }
  }

  // ------------------------------------------------------------------ telas
  // BOTÃO VOLTAR ÚNICO (17/11): um só elemento, criado aqui, que viaja para a tela ativa
  // (e para a garagem). Motivo medido: 8 botões com o mesmo texto, 7 escondidos, faziam
  // qualquer clique por texto cair no invisível — o "botão morto" do portão C3.
  // O handler NUNCA é trocado: só o destino (BT_DESTINO). Medido 17/11: trocar o onclick
  // durante o próprio clique fazia o clique disparar a ação ANTIGA e a NOVA (ia para o
  // login em vez do menu). O mesmo evento não é tratado duas vezes.
  var BT_VOLTAR = null, BT_DESTINO = null, BT_EVT = null;
  function voltarEl() {
    if (!BT_VOLTAR) {
      BT_VOLTAR = el('button', 'hb-voltar', null, '← VOLTAR');
      BT_VOLTAR.type = 'button';
      BT_VOLTAR.onclick = function (ev) {
        if (ev && BT_EVT === ev) return;          // capture do hub + onclick do alvo = 1 ação
        BT_EVT = ev;
        if (typeof BT_DESTINO === 'function') BT_DESTINO();
      };
      BT_VOLTAR.__acao = BT_VOLTAR.onclick;
    }
    return BT_VOLTAR;
  }
  function voltarPara(fn) { voltarEl(); BT_DESTINO = fn; }

  function criaTela(nome, arte, olho, titulo) {
    var t = el('div', 'hb-tela', document.getElementById('hub'));
    t.setAttribute('data-tela', nome);
    var f = el('div', 'hb-fundo', t);
    f.style.backgroundImage = 'url("' + (arte.charAt(0) === '/' ? arte : ARTE + arte) + '")';
    el('div', 'hb-veu', t);
    var topo = el('div', 'hb-topo', t);
    var esq = el('div', '', topo);
    el('div', 'hb-olho', esq, olho);
    el('h2', '', esq, titulo);
    telas[nome] = t;
    return t;
  }

  function limpa(t) {
    // mantém fundo, véu, topo; apaga o corpo
    while (t.children.length > 3) t.removeChild(t.lastChild);
  }

  function botao(pai, titulo, sub, acao) {
    var b = el('button', 'hb-bt', pai);
    el('b', '', b, titulo);
    el('span', '', b, sub);
    b.onclick = acao;
    b.__acao = acao;      // ação acessível por delegação (Safari/iOS)
    return b;
  }

  // ---- TELA INICIAL SORTEADA (ordem do dono 16/11: "imagens artisticas pro jogo,
  // exibidas de modo sorteado cada vez que o jogador entra"). Só entra na lista o que
  // carregar de verdade: se a imagem faltar, cai na arte-base sem quebrar a tela.
  var SPLASH = ['01-largada-noite.webp', '02-borrachao.webp', '03-motor-v8.webp', '04-pista-vazia.webp',
                '05-turbo.webp', '06-cockpit.webp', '07-chuva.webp', '08-trofeu.webp'];
  var SPLASH_BASE = 'largada_s20261116_v3.webp';

  function sorteiaSplash() {
    var i = Math.floor(Math.random() * SPLASH.length);
    return SPLASH[i] || SPLASH_BASE;
  }

  function aplicaSplash(arquivo) {
    var tela = telas.login;
    if (!tela) return;
    var f = tela.querySelector('.hb-fundo');
    if (!f) return;
    var base = ARTE + SPLASH_BASE;
    var candidato = SPLASH_DIR + arquivo;
    var teste = new Image();
    teste.onload = function () { f.style.backgroundImage = 'url("' + candidato + '")'; };
    teste.onerror = function () { f.style.backgroundImage = 'url("' + base + '")'; };
    teste.src = candidato;
  }

  // ---- LOGIN
  function montaLogin() {
    var t = telas.login;
    limpa(t);
    aplicaSplash(sorteiaSplash());   // cada entrada sorteia uma arte nova
    var c = el('div', 'hb-centro', t);
    var img = el('img', 'hb-emblema', c);
    // DIREÇÃO DE ARTE (GPT, 17/11): logo sobre foto NUNCA em retângulo. PNG com transparência
    // real + sombra suave; SVG (vetorial) como reserva. Respiro de 25% da altura em cada lado.
    img.src = '/arte/lote/v4/logo-emblema.png'; img.alt = 'Drag Racer V4';
    img.style.maxWidth = 'min(520px,72vw)'; img.style.height = 'auto';
    img.style.margin = '0 auto 12%';
    img.style.filter = 'drop-shadow(0 6px 24px rgba(0,0,0,.65))';
    img.onerror = function () { this.onerror = null; this.src = '/arte/logo-drag-racer-v4.svg'; };
    img.alt = 'DRAG RACER V4';
    el('h2', '', c, 'DRAG RACER V4');
    el('p', 'hb-olho hb-tag', c, 'THE NEXT GENERATION OF DRAG RACING');
    var nota = el('p', 'hb-nota', c, 'Arrancada em primeira pessoa · THE NEXT GENERATION OF ' +
      'DRAG RACING. Nenhum login agora: o progresso fica neste aparelho.');
    // texto solto sobre a foto (sem caixa), legível por sombra — regra do GPT: 0 2px 8px a 65%
    nota.style.background = 'transparent';
    nota.style.border = '0';
    nota.style.padding = '0';
    nota.style.maxWidth = '46ch';
    nota.style.margin = '0 auto';
    nota.style.textShadow = '0 2px 8px rgba(0,0,0,.75)';
    var b = el('button', 'hb-bt', c);
    b.style.minWidth = '260px';
    b.style.textAlign = 'center';
    el('b', '', b, 'ENTRAR');
    el('span', '', b, 'ir para o menu');
    b.onclick = function () { HUB.abre('menu'); };
  }

  // ---- MENU
  function montaMenu() {
    var t = telas.menu;
    limpa(t);
    var g = el('div', 'hb-grade', t);
    // JOGAR primeiro (22/11): é a porta do jogador, não um cômodo da casa.
    botao(g, 'Jogar', 'carro ou moto — a escolha vem na próxima tela', function () { HUB.abre('jogar'); });
    // MEDIDO (17/11, M2): o subtítulo era fixo ("os 21 modelos · 2 com carro") e ficou
    // mentindo no mesmo minuto em que os 5 GLBs do disco entraram. Agora ele CONTA do
    // carros.json publicado: modelos na vitrine e quantos têm carroceria.
    var bGar = botao(g, 'Garagem', 'contando os modelos…', function () { HUB.garagem(); });
    carregaDados(function (d) {
      var vit = (d && d.carros && d.carros.vitrine) || [];
      var sp = bGar && bGar.querySelector ? bGar.querySelector('span') : null;
      if (!sp) return;
      if (!vit.length) { sp.textContent = 'modelos e carrocerias'; return; }
      var com = vit.filter(function (v) { return !!v.temCarro && (v.carro3d || '').length > 0; }).length;
      sp.textContent = 'os ' + vit.length + ' modelos · ' + com + ' com carro';
    });
    botao(g, 'Dinamômetro', 'curva, trocas e corte do carro', function () { HUB.abre('dino'); });
    botao(g, 'Loja & Preparação', 'catálogo e estado das peças', function () { HUB.abre('loja'); });
    botao(g, 'Pista', 'pré-corrida: pista, carro e regulagem', function () { HUB.abre('pre'); });
    // PISTA LIVRE — ROTA 66 (21/11): o modo livre existe no core (`?modo=livre`) mas não
    // tinha porta de entrada: o dono só chegava digitando a URL. Aqui entra EM TEMPO REAL
    // (`Jogo.pistaLivre()`), sem recarregar. Recarregar por URL foi medido e reprovado: a
    // página nova não boota o jogo sozinha e caía no login por 60 s+.
    botao(g, 'Pista Livre', 'rodovia Rota 66, sem largada', function () {
      // MEDIDO: a API do jogo mora em `window.__jogo`; `window.Jogo` é só o módulo
      // (estado/carrega). Chamar `Jogo.pistaLivre` dava "not a function".
      // E o jogo NÃO boota ao entrar no HUB (medido: `__jogo` null depois de GARAGEM):
      // se a API não existe, ele é bootado aqui e o modo é ligado quando ela aparece.
      var J = window.__jogo || null;
      var d = (J && J.diag) ? J.diag() : null;
      var id = d && d.carro ? d.carro : null;
      try { if (HUB.fecha) HUB.fecha(); } catch (e) {}
      if (J && J.pistaLivre) { J.pistaLivre(id); return; }
      if (window.Jogo && Jogo.carrega) {
        try { window.__pediuJogo = true; Jogo.carrega(); } catch (e) {}
        var n = 0, it = setInterval(function () {
          n++;
          var K = window.__jogo;
          if (K && K.pistaLivre) { clearInterval(it); K.pistaLivre(id); }
          else if (n > 120) { clearInterval(it); }
        }, 500);
        return;
      }
      // último recurso: recarrega já no modo
      location.href = location.pathname + '?modo=livre&pista=rota66' + (id ? '&carro=' + encodeURIComponent(id) : '');
    });
    botao(g, 'Ranking', 'recordes deste aparelho', function () { HUB.abre('ranking'); });
    botao(g, 'Perfil', 'corridas, vitórias e carteira', function () { HUB.abre('perfil'); });
    // LABORATÓRIO DA MOTO (21/11): as bancadas existem no disco desde 15–17/11, mas o dono
    // só chegava digitando a URL. Agora têm porta no menu. É UM botão só; dentro dele ficam
    // as três bancadas, cada uma é página própria (o lab NÃO é copiado para dentro do jogo).
    botao(g, 'Laboratório', 'inércia, som e piloto da moto', function () { HUB.abre('lab'); });
    el('p', 'hb-nota', t, 'Garagem, Pista e Laboratório saem do hub e voltam pelo botão MENU de cada tela.');
  }

  // ---- JOGAR (22/11) — ORDEM DO DONO: "coloca o botão no fluxo do usuário na tela
  // principal... a segunda tela do jogador que acaba de entrar no site: botão JOGAR >
  // segunda tela: modo carro ou moto > etc".
  // Antes disso o modo moto só existia por URL com query (`?carro=busa&pista=rota66...`)
  // ou pelo botão flutuante MODO MOTO dentro do jogo — nenhum dos dois está no fluxo de
  // quem chega. Esta tela é a bifurcação: CARRO entra na pré-corrida que já existia;
  // MOTO chama o mesmo `MOTO4.abre()` do botão flutuante (ele boota o 3D sozinho).
  function montaJogar() {
    var t = telas.jogar;
    if (!t) return;
    limpa(t);
    var g = el('div', 'hb-grade', t);
    botao(g, 'Carro', 'arrancada de 201, 402 ou 804 m', function () { HUB.abre('pre'); });
    botao(g, 'Moto', 'Hayabusa 1340 · Rota 66 livre', function () {
      try { HUB.fecha(); } catch (eF) {}
      var n = 0, it = setInterval(function () {
        n++;
        var M4 = window.MOTO4;
        if (M4 && M4.abre && M4.abre()) { clearInterval(it); return; }
        // abre() devolve false enquanto o 3D carrega; 25 s é o prazo dele (20 s) + folga
        if (n > 85) {
          clearInterval(it);
          location.href = location.pathname + '?carro=busa&pista=rota66&modo=livre&auto=1';
        }
      }, 300);
    });
    el('p', 'hb-nota', t, 'Depois de escolher, a tela de largada pede o COMEÇAR — é ela que libera o som do motor.');
  }

  // ---- LABORATÓRIO (bancadas de teste)
  // MEDIDO 21/11: as três páginas abaixo abrem em teste local. Nenhuma delas altera o jogo —
  // são leitura/medição. O "← VOLTAR AO MENU" de cada página traz de volta para cá.
  var BANCADAS = [
    ['Inércia & som', 'massa, CG, suspensão, buraco e ressalto', '/_lab-inercia/index.html'],
    ['Motor & som', 'motor vivo, embreagem e equalizador do áudio', '/_lab/index.html'],
    ['Piloto & assento', 'encaixe do piloto na Hayabusa (erro em cm)', '/_lab/piloto-glb.html?m=soldier&stig=1&bike=1&view=lado&lean=1.7']
  ];
  function montaLab() {
    var t = telas.lab;
    if (!t) return;
    limpa(t);
    var g = el('div', 'hb-grade', t);
    BANCADAS.forEach(function (b) {
      botao(g, b[0], b[1], function () {
        try { HUB.fecha(); } catch (e) {}
        location.href = b[2];
      });
    });
    el('p', 'hb-nota', t, 'Bancada de teste: aqui se mede, não se joga. Nada do que você mexer muda o jogo.');
  }

  // ---- DINAMÔMETRO
  function montaDino() {
    var t = telas.dino;
    limpa(t);
    var car = comCarro()[0];
    var est = estadoJogo();
    if (!car) {
      // jogo ainda bootando: espera o catalogo e re-renderiza (nunca fica em "sem dado" para sempre)
      el('p', 'hb-nota', t, 'Aguardando o carro e a curva medida…');
      retenta('dino', montaDino);
      return;
    }
    var cfg = (est && est.cfg) || { redline: car.redline, marchas: [], trocaEm: [] };
    var lin = el('div', '', t);
    var linhas = [
      ['CARRO', car.nome],
      ['MOTOR', (car.motor || '—') + ' · ' + (car.cyls || 0) + ' cil'],
      ['POTÊNCIA', (car.hp || 0) + ' hp'],
      ['TORQUE', (car.tq || 0) + ' Nm'],
      ['CORTE', (car.redline || 0) + ' rpm'],
      ['MASSA', Math.round(car.kg || 0) + ' kg'],
      ['TROCAS', (cfg.trocaEm && cfg.trocaEm.length)
        ? cfg.trocaEm.map(function (v) { return Math.round(v); }).join(' · ') + ' rpm'
        : 'caixa não informada'],
      ['MARCHAS', (car.marchas && car.marchas.length) ? String(car.marchas.length) : '—']
    ];
    // curva medida do motor deste carro (curvas.json), desenhada como SVG
    carregaCurvas(function () {
      var chave = car.motor || car.id;
      desenhaCurva(t, CURVAS ? (CURVAS[chave] || CURVAS[car.id]) : null);
    });

    linhas.forEach(function (p) {
      var l = el('div', 'hb-linha', lin);
      el('span', '', l, p[0]);
      el('b', '', l, p[1]);
    });
    // escada de marchas: o que a tela pode provar é a RPM de troca, não a curva do motor
    var cv = document.createElement('canvas');
    cv.width = 820; cv.height = 260;
    t.appendChild(cv);
    var g = cv.getContext('2d');
    var red = cfg.redline || car.redline || 7000;
    var trocas = (cfg.trocaEm || []).slice();
    g.fillStyle = '#0b0e12'; g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = 'rgba(232,228,218,.18)'; g.lineWidth = 1;
    for (var i = 0; i <= 10; i++) {
      var x = 40 + i * (cv.width - 70) / 10;
      g.beginPath(); g.moveTo(x, 20); g.lineTo(x, cv.height - 30); g.stroke();
      g.fillStyle = 'rgba(150,159,168,.95)'; g.font = '12px monospace';
      g.fillText(String(Math.round(red * i / 10)), x - 12, cv.height - 10);
    }
    g.fillStyle = 'rgba(232,228,218,.85)'; g.font = '12px sans-serif';
    g.fillText('RPM DE TROCA POR MARCHA (corte ' + red + ')', 40, 14);
    if (trocas.length) {
      trocas.forEach(function (rpm, n) {
        var x = 40 + (rpm / red) * (cv.width - 70);
        var y = 40 + n * 26;
        g.fillStyle = '#e9a63e';
        g.fillRect(40, y, Math.max(2, x - 40), 14);
        g.fillStyle = '#0b0e12'; g.font = 'bold 12px monospace';
        g.fillText(String(n + 1), 46, y + 11);
        g.fillStyle = 'rgba(232,228,218,.9)';
        g.fillText(Math.round(rpm) + ' rpm', x + 8, y + 11);
      });
    } else {
      g.fillStyle = 'rgba(150,159,168,.95)';
      g.fillText('sem trocas medidas para este carro', 40, 60);
    }
    el('p', 'hb-nota', t, 'A tela desenha a RPM de troca e o corte vindos do jogo. A curva de ' +
      'torque completa não é exposta pela API pública — até expor, não se desenha linha que ' +
      'não existe.');
  }

  // ---- LOJA / PREPARAÇÃO
  function montaLoja() {
    var t = telas.loja;
    limpa(t);
    var g = el('div', 'hb-grade', t);
    comCarro().forEach(function (c) {
      botao(g, c.nome, c.hp + ' hp · ' + c.tq + ' Nm · ' + Math.round(c.kg) + ' kg',
        function () { HUB.fecha(); HUB.palco(c.id); });
    });
    el('p', 'hb-nota', t, 'Preparação (motor, pneu, câmbio) ainda não tem peça publicada: ' +
      'o escopo do dono hoje é o carro único. A loja mostra o que existe — e diz o que falta, ' +
      'em vez de vender o que não há.');
    el('p', 'hb-nota', t, 'Toque num carro para vê-lo no palco 3D.');
  }

  // ---- RANKING
  // ---- DINAMÔMETRO: curva real do carros/<id>.js via curvas.json
  var CURVAS = null;
  function carregaCurvas(cb) {
    if (CURVAS) { cb(); return; }
    fetch('curvas.json').then(function (r) { return r.json(); }).then(function (j) {
      CURVAS = j; cb();
    }).catch(function () { cb(); });
  }

  function desenhaCurva(t, dados) {
    var c = dados || {};
    var curva = c.curva || c.pontos || null;
    if (!curva || !curva.length) {
      el('p', 'hb-nota', t, 'Sem curva no arquivo deste motor.');
      return;
    }
    var maxRpm = 0, maxTq = 0, maxHp = 0;
    var pts = curva.map(function (p) {
      var rpm = p[0], tq = p[1];
      var hp = (tq * rpm) / 7127;
      if (rpm > maxRpm) maxRpm = rpm;
      if (tq > maxTq) maxTq = tq;
      if (hp > maxHp) maxHp = hp;
      return { rpm: rpm, tq: tq, hp: hp };
    });
    var W = 640, H = 260, pad = 30;
    var x = function (rpm) { return pad + (rpm / maxRpm) * (W - pad - 10); };
    var yT = function (tq) { return H - 28 - (tq / maxTq) * (H - 60); };
    var yH = function (hp) { return H - 28 - (hp / maxHp) * (H - 60); };
    var linha = function (f, g) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p.rpm).toFixed(1) + ' ' + g(f(p)).toFixed(1); }).join(' '); };
    var eixo = '';
    for (var k = 0; k <= 4; k++) {
      var yy = 28 + k * ((H - 60) / 4);
      eixo += '<line x1="' + pad + '" y1="' + yy + '" x2="' + (W - 10) + '" y2="' + yy + '" stroke="rgba(191,196,203,.14)" stroke-width="1"/>';
    }
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;background:#0b0f14;border:1px solid rgba(191,196,203,.18);border-radius:6px">' + eixo +
      '<path d="' + linha(function (p) { return p.tq; }, yT) + '" fill="none" stroke="#E1E4E8" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="' + linha(function (p) { return p.hp; }, yH) + '" fill="none" stroke="#C91F2C" stroke-width="3" stroke-linejoin="round"/>' +
      '<text x="' + pad + '" y="' + (H - 8) + '" fill="#98A0A8" font-size="11" font-family="monospace">0</text>' +
      '<text x="' + (W - 70) + '" y="' + (H - 8) + '" fill="#98A0A8" font-size="11" font-family="monospace">' + maxRpm + ' rpm</text>' +
      '</svg>';
    var cx = el('div', 'hb-painel', t);
    cx.innerHTML = svg;
    var leg = el('div', 'hb-linha', t);
    el('span', '', leg, 'TORQUE (prata)');
    el('b', '', leg, Math.round(maxTq) + ' Nm');
    var leg2 = el('div', 'hb-linha', t);
    el('span', '', leg2, 'POTÊNCIA (vermelho)');
    el('b', '', leg2, Math.round(maxHp) + ' hp');
  }

  function montaRanking() {
    var t = telas.ranking;
    limpa(t);
    var s = sistemas();
    if (!s) { el('p', 'hb-nota', t, 'Sem dados de corrida ainda.'); return; }
    var rec = s.recorde || {};
    var chaves = Object.keys(rec);
    var lin = el('div', '', t);
    var l0 = el('div', 'hb-linha', lin);
    el('span', '', l0, 'CORRIDAS');
    el('b', '', l0, String(s.corridas || 0));
    var l1 = el('div', 'hb-linha', lin);
    el('span', '', l1, 'VITÓRIAS');
    el('b', '', l1, String(s.vitorias || 0));
    if (chaves.length) {
      chaves.forEach(function (d) {
        var l = el('div', 'hb-linha', lin);
        el('span', '', l, 'RECORDE · ' + d + ' m');
        el('b', '', l, Number(rec[d]).toFixed(3) + ' s');
      });
    } else {
      el('p', 'hb-nota', t, 'Nenhum recorde gravado: corra uma vez para o ranking acender.');
    }
  }

  // ---- PERFIL

  // ---- GARAGEM: agora é `#garagem` (garagem-dom.js), não uma tela paralela do hub.
  // Medido 17/11 (portão C4): existiam DUAS garagens — a tela do hub (20 itens) e a do jogo
  // (#garagem, 21 cards, só nascia com o 3D). Duas telas com o mesmo nome é slop. A que fica
  // é a do JOGO: o dono pediu que ela abra no clique, com os 21 cards, sem depender do 3D.
  function montaPerfil() {
    var t = telas.perfil;
    limpa(t);
    var s = sistemas();
    var lin = el('div', '', t);
    var pares = s ? [
      ['CARTEIRA', (s.cr || 0) + ' Cr'],
      ['CARRO ATUAL', s.carro || '—'],
      ['CORRIDAS', String(s.corridas || 0)],
      ['VITÓRIAS', String(s.vitorias || 0)],
      ['CARROS NA GARAGEM', String((s.tem || []).length)]
    ] : [['CARTEIRA', 'sem dados']];
    pares.forEach(function (p) {
      var l = el('div', 'hb-linha', lin);
      el('span', '', l, p[0]);
      el('b', '', l, p[1]);
    });
    el('p', 'hb-nota', t, 'Perfil local: nada sai deste aparelho. Sem conta, sem nuvem.');
  }

  // ---- PRÉ-CORRIDA (tela 04 da direção de arte) -----------------------------
  // Escolha de pista, condições, adversário e regulagens ANTES de largar. Só entra o
  // que o jogo sabe fazer: DISTÂNCIA (201/402/804), NITRO e CÂMERA são reais; condição
  // de pista (chuva/noite) NÃO existe no motor — aparece desligada e dizendo isso, em
  // vez de prometer um clima que não muda nada.
  var pre = { dist: 402, nitro: true, cam: 'lado', carro: null };

  function chip(pai, rot, sub, on, acao, desabilitado) {
    var b = el('button', 'hb-bt', pai);
    if (desabilitado) { b.setAttribute('aria-disabled', 'true'); b.style.opacity = '0.55'; b.style.cursor = 'default'; }
    if (on) b.style.borderColor = 'rgba(191,196,203,.66)';
    el('b', '', b, rot);
    el('span', '', b, sub);
    b.onclick = function () { if (!desabilitado) acao(); };
    return b;
  }

  function tracaoDe(id) {
    // eixo motriz declarado no arquivo do carro (carros/<id>.js -> tracao).
    // Sem declaração, a tela NÃO chuta: devolve null e o bloco não marca eixo motriz.
    var j = api();
    if (!j || !j.carros) return null;
    try {
      var lista = j.carros();
      var arr = Array.isArray(lista) ? lista : (lista && lista.CARROS ? Object.keys(lista.CARROS).map(function (k) { return lista.CARROS[k]; }) : []);
      for (var i = 0; i < arr.length; i++) {
        if (arr[i] && arr[i].id === id) return arr[i].tracaoAgregada || arr[i].tracao || null;
      }
    } catch (e) { return null; }
    return null;
  }

  function montaPre() {
    var t = telas.pre;
    limpa(t);
    // bloco do pneu criado ANTES de tudo (é posicionado fora da coluna de dados)
    var blocoPneu = el('div', 'hb-pneu-bloco', t);
    var lista = comCarro();
    if (!pre.carro && lista.length) pre.carro = lista[0].id;
    if (!lista.length) { retenta('pre', montaPre); }   // jogo ainda bootando

    el('p', 'hb-olho', t, 'PISTA');
    var g1 = el('div', 'hb-grade', t);
    [201, 402, 804].forEach(function (d) {
      chip(g1, d + ' m', d === 402 ? 'quarto de milha' : (d === 201 ? 'oitavo de milha' : 'meia milha'),
        pre.dist === d, function () { pre.dist = d; montaPre(); });
    });

    el('p', 'hb-olho', t, 'CARRO');
    var g0 = el('div', 'hb-grade', t);
    lista.forEach(function (c) {
      // NUNCA imprimir "null" na tela (portão do óbvio, O2): sem número medido a linha
      // mostra a ficha do motor; sem ficha, diz que falta — não inventa e não vaza null.
      var sub = (c.hp && c.tq) ? (c.hp + ' hp · ' + c.tq + ' Nm')
        : (c.ficha || 'ficha do motor pendente');
      chip(g0, c.nome, sub, pre.carro === c.id,
        function () { pre.carro = c.id; montaPre(); });
    });

    el('p', 'hb-olho', t, 'CONDIÇÕES');
    var g2 = el('div', 'hb-grade', t);
    chip(g2, 'Seco', 'padrão do motor', true, function () {}, false);
    // Chuva e Noite saíram da tela (portão do óbvio, O3): menu não anuncia o que não
    // existe. Voltam como chip no dia em que a condição estiver jogável.

    el('p', 'hb-olho', t, 'ADVERSÁRIO');
    var g3 = el('div', 'hb-grade', t);
    chip(g3, 'Automático', 'o mais próximo do seu hp/kg', true, function () {}, true);
    el('p', 'hb-nota', t, 'O rival é escolhido pelo jogo comparando potência por quilo. ' +
      'Escolher à mão ainda não está exposto pela API.');

    el('p', 'hb-olho', t, 'REGULAGENS');
    var g4 = el('div', 'hb-grade', t);
    chip(g4, 'Nitro ' + (pre.nitro ? 'ON' : 'OFF'), 'N no volante durante a corrida',
      pre.nitro, function () { pre.nitro = !pre.nitro; montaPre(); });
    [['lado', 'Lateral'], ['ladoBaixo', 'Lateral baixa'], ['ladoLonge', 'Lateral longe']]
      .forEach(function (c) {
        chip(g4, c[1], 'câmera ' + c[0], pre.cam === c[0],
          function () { pre.cam = c[0]; montaPre(); });
      });

    // ---- BLOCO PNEU (temperatura por eixo) — ordem do dono 16/11
    // Esquenta o eixo MOTRIZ: RWD traseiro, FWD dianteiro, AWD os dois. A leitura vem do
    // modelo térmico do motor (estado().pneu); enquanto ele não publicar, a tela DIZ isso
    // em vez de inventar número. A barra fina muda de cor por faixa.
    // bloco do pneu fica FORA da coluna de dados (que rola): tem de estar à vista na
    // hora de esquentar. Slot livre do grid à direita: 45% / 38%.
    el('p', 'hb-olho', blocoPneu, 'PNEU · TEMPERATURA');
    var gp = el('div', 'hb-pneu', blocoPneu);
    var trac = tracaoDe(pre.carro);
    // MEDIDO 16/11: catalogo() não expõe 'tracao' -> trac vinha null e o
    // trac.toUpperCase() matava a tela PISTA inteira (botão morto). Nunca mais.
    if (!trac) {
      var _c = null, _l = comCarro();
      for (var _i = 0; _i < _l.length; _i++) if (_l[_i].id === pre.carro) _c = _l[_i];
      trac = (_c && (_c.tracao || (_c.awd ? 'ambos' : null))) || 'indefinida';
    }
    var e0 = estadoJogo();
    var pneu = (e0 && e0.pneu) || null;
    var leit = {
      dianteiro: pneu ? (pneu.dianteiro || pneu.diant) : null,
      traseiro: pneu ? (pneu.traseiro || pneu.tras) : null
    };
    var eixos = [['DIANTEIRO', 'dianteiro'],
                 ['TRASEIRO', 'traseiro']];
    eixos.forEach(function (eixo) {
      var nome = eixo[0], chave = eixo[1];
      var aquece = (trac === 'ambos') || (trac === chave);
      var v = leit[chave];
      var c = (v && typeof v === 'object') ? v.c : (typeof v === 'number' ? v : null);
      var faixa = c === null ? 'sem' : (c < 60 ? 'frio' : (c <= 95 ? 'ideal' : 'quente'));
      var rotulo = { frio: 'FRIO', ideal: 'IDEAL', quente: 'PASSOU DO PONTO', sem: 'SEM LEITURA' }[faixa];
      var linha = el('div', 'hb-pneu-linha ' + faixa, gp);
      el('span', 'hb-pneu-nome', linha, nome + (aquece ? '' : ' · não aquece'));
      var barra = el('i', 'hb-pneu-barra', linha);
      barra.style.width = c === null ? '0%' : Math.max(2, Math.min(100, (c / 120) * 100)) + '%';
      el('b', 'hb-pneu-num', linha, c === null ? '--' : Math.round(c) + '°');
      el('u', 'hb-pneu-estado', linha, rotulo);
    });
    if (!pneu) {
      el('p', 'hb-nota', blocoPneu, 'O modelo térmico do motor ainda não publica temperatura de ' +
        'pneu (estado().pneu). Os eixos acima são os que o borrachão esquenta neste carro: ' +
        (trac === 'indefinida' ? 'ainda não declarados nesta build' : (trac === 'ambos' ? 'os dois (AWD)' : 'o ' + trac + ' (' + String(trac).toUpperCase().slice(0, 3) + ')')) + '.');
    }
    el('p', 'hb-nota', blocoPneu, 'Segure o FREIO e acelere para esquentar o pneu; solte para largar. ' +
      'Pneu quente demais agarra menos que pneu frio.');

    var largar = el('button', 'hb-bt', t);
    largar.style.marginTop = '22px';
    largar.style.minWidth = '260px';
    largar.style.textAlign = 'center';
    largar.style.background = 'var(--vermelho-acao)';
    largar.style.borderColor = 'var(--vermelho-acao)';
    largar.style.color = 'var(--papel)';
    el('b', '', largar, 'LARGAR').style.color = 'var(--papel)';
    // o subtítulo do botão vermelho não pode usar o cinza nem alfa: medido 3,95:1 com .92
    el('span', '', largar, pre.dist + ' m · ' + (pre.carro || 'sem carro')).style.color =
      '#F1F2F4';
    largar.className = 'hb-bt hb-largar';
    largar.onclick = function () { HUB.largar(); };

    // ---- GRID DO MANUAL (16/11): pré-corrida = dados a 4%/12% (27% de largura) e
    // LARGAR a 78%/85% (18% x 9%). Aqui os blocos são agrupados num wrapper para casar
    // com a prancha; no celular a media query devolve tudo para o fluxo.
    var dados = document.createElement('div');
    dados.className = 'hb-dados';
    var filhos = [].slice.call(t.children).slice(3);   // 0-2 = fundo, véu, topo
    filhos.forEach(function (n) {
      if (n !== largar && n !== blocoPneu) dados.appendChild(n);
    });
    t.appendChild(dados);
    t.appendChild(largar);
  }

  // aplica a pré-corrida no jogo e começa
  HUB.largar = function () {
    var j = api();
    // MEDIDO 17/11 (dono: "botão LARGAR não funciona"): sem o jogo carregado, api()
    // devolve null e a função saía com `return false` em silêncio — clique morto.
    // Agora pede o carregamento, mostra o estado no botão e larga quando estiver pronto.
    if (!j) {
      var bt = document.querySelector('.hb-largar');
      if (bt && !bt.__carregando) {
        bt.__carregando = 1;
        var rotulo = bt.querySelector('b');
        var antes = rotulo ? rotulo.textContent : 'LARGAR';
        if (rotulo) rotulo.textContent = 'CARREGANDO…';
        if (window.Jogo && window.Jogo.carrega) window.Jogo.carrega();
        var tentativas = 0;
        var t = setInterval(function () {
          tentativas++;
          if (api()) {
            clearInterval(t);
            bt.__carregando = 0;
            if (rotulo) rotulo.textContent = antes;
            HUB.largar();
          } else if (tentativas > 60) {
            clearInterval(t);
            bt.__carregando = 0;
            if (rotulo) rotulo.textContent = 'FALHOU — TENTAR DE NOVO';
          }
        }, 250);
      }
      return false;
    }
    if (j.distancia) j.distancia(pre.dist);
    if (j.nitro) j.nitro(pre.nitro);
    if (j.escolhe && pre.carro) {
      HUB.fecha();
      if (window.HUD && window.HUD.menu) window.HUD.menu.fecha();
      j.escolhe(pre.carro);
      if (j.camera) setTimeout(function () { j.camera(pre.cam); }, 120);
      return true;
    }
    return false;
  };

  HUB.pre = function (o) {
    if (o) { for (var k in o) if (o.hasOwnProperty(k)) pre[k] = o[k]; montaPre(); }
    return { dist: pre.dist, nitro: pre.nitro, cam: pre.cam, carro: pre.carro };
  };


  HUB.abre = function (nome) {
    if (!telas[nome]) return false;
    // o menu antigo do jogo abre no boot e ficaria atrás do hub: quando o hub entra, ele sai
    if (window.HUD && window.HUD.menu && window.HUD.menu.fecha) window.HUD.menu.fecha();
    if (atual && atual !== nome) anterior = atual;
    Object.keys(telas).forEach(function (k) { telas[k].classList.remove('on'); });
    telas[nome].classList.add('on');
    document.getElementById('hub').classList.add('on');
    atual = nome;
    // UM ÚNICO "← VOLTAR" NO DOCUMENTO, dentro da tela que está na frente.
    // Medido 17/11 (portão C3): havia 8 botões "← VOLTAR", 7 escondidos — qualquer clique
    // por texto/leitor de tela caía num botão invisível e "morria". Agora o botão é único
    // e viaja para a tela ativa; a garagem usa o MESMO botão na barra dela.
    var btv = voltarEl();
    var topov = telas[nome].querySelector('.hb-topo');
    if (topov && btv) {
      topov.appendChild(btv);
      voltarPara((function (alvo) {
        return function () { HUB.abre(alvo); };
      })(nome === 'menu' ? 'login' : 'menu'));
    }
    var CONSTRUTORES = { login: montaLogin, menu: montaMenu, jogar: montaJogar, pre: montaPre, dino: montaDino,
                         loja: montaLoja, ranking: montaRanking, perfil: montaPerfil, lab: montaLab };
    if (CONSTRUTORES[nome]) {
      try { CONSTRUTORES[nome](); }
      catch (e) {
        // botão nunca fica "morto" sem explicação (ordem do dono 16/11: revisar TODOS)
        console.error('[HUB] falhou montar', nome, e);
        var av = document.createElement('p');
        av.className = 'hb-nota';
        av.style.color = 'var(--vermelho, #C91F2C)';
        av.textContent = 'Esta tela não carregou: ' + (e && e.message ? e.message : e);
        telas[nome].appendChild(av);
      }
    }
    if (nome === 'loja') montaLoja();
    if (nome === 'ranking') montaRanking();
    if (nome === 'perfil') montaPerfil();
    try { document.body.classList.add('hub-on'); } catch (e) {}
    return true;
  };

  HUB.voltarEl = function () { return voltarEl(); };
  HUB.voltarPara = function (fn) { voltarPara(fn); };

  HUB.fecha = function () {
    document.getElementById('hub').classList.remove('on');
    try { document.body.classList.remove('hub-on'); } catch (e) {}
    atual = null;
  };

  HUB.atual = function () { return atual; };
  HUB.anterior = function () { return anterior; };

  // GARAGEM = a tela `#garagem` do JOGO, desenhada no DOM por garagem-dom.js.
  // Abre no clique, com os 21 cards, sem three/__renderer. Se o 3D estiver montado,
  // o jogo.js repinta a mesma tela (mesmos cards) — uma garagem só.
  HUB.garagem = function () {
    HUB.fecha();                                                  // o hub sai de cena
    if (window.HUD && window.HUD.menu && window.HUD.menu.fecha) window.HUD.menu.fecha();
    if (window.GARAGEM_DOM && window.GARAGEM_DOM.abre) return window.GARAGEM_DOM.abre();
    var j = api();
    if (j && j.garagem) { j.garagem(); return true; }
    var g = document.getElementById('garagem');
    if (g) { g.classList.add('on'); return true; }
    return false;
  };

  HUB.correr = function () {
    var j = api();
    var c = comCarro()[0];
    HUB.fecha();
    if (window.HUD && window.HUD.menu) window.HUD.menu.fecha();
    if (j && c && j.escolhe) j.escolhe(c.id);
  };

  HUB.palco = function (id) {
    var j = api();
    if (j && j.exposicao) {
      try { j.exposicao(id); return true; } catch (e) { return false; }
    }
    return false;
  };


  // ---- TOQUE À PROVA DE CAMADA INTERPOSTA (iPhone/Safari)
  // Medido 17/11: no iPhone o toque não chegava no botão do menu. Aqui o toque é
  // resolvido por COORDENADA: se o alvo não for um botão, procura o botão na pilha de
  // elementos daquele ponto e dispara o clique dele. Funciona mesmo com véu, arte ou
  // qualquer camada por cima.
  function botaoNoPonto(x, y) {
    var pilha = (document.elementsFromPoint ? document.elementsFromPoint(x, y) : []) || [];
    for (var i = 0; i < pilha.length; i++) {
      var e = pilha[i];
      if (!e || !e.closest) continue;
      var b = e.closest('.hb-bt, .hb-voltar, .hb-chip');
      if (b && !b.disabled) return b;
    }
    return null;
  }
  function trataToque(ev) {
    var alvo = ev.target;
    if (alvo && alvo.closest && alvo.closest('.hb-bt, .hb-voltar, .hb-chip')) return;  // já é o botão
    var pt = (ev.changedTouches && ev.changedTouches[0]) || ev;
    if (typeof pt.clientX !== 'number') return;
    var b = botaoNoPonto(pt.clientX, pt.clientY);
    if (b) {
      ev.preventDefault();
      if (typeof b.onclick === 'function') { b.onclick(ev); }
      else { b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }
    }
  }
  document.addEventListener('touchend', trataToque, true);
  document.addEventListener('click', function (ev) {
    if (ev.pointerType === 'touch' || ev.sourceCapabilities) return;   // o toque já foi tratado
    trataToque(ev);
  }, true);


  // ---- DELEGAÇÃO DE CLIQUE (à prova de navegador)
  // Medido 17/11 no iPhone: o toque não chegava no handler do botão do menu. Aqui a
  // ação é buscada subindo do alvo até achar um elemento com __acao — não depende de
  // o evento "clicar" o botão certo nem de z-index.
  var ULTIMA_ACAO = 0;
  function acaoDoAlvo(t) {
    var e = t;
    while (e && e !== document) {
      if (e.__acao) return e.__acao;
      e = e.parentElement;
    }
    return null;
  }
  function dispara(ev) {
    var a = acaoDoAlvo(ev.target);
    if (!a) return;
    var agora = Date.now();
    if (agora - ULTIMA_ACAO < 400) return;      // toque + click sintético = 1 ação
    ULTIMA_ACAO = agora;
    ev.preventDefault();
    a(ev);
  }
  document.addEventListener('touchend', dispara, true);
  document.addEventListener('click', dispara, true);

  HUB.monta = function () {
    if (document.getElementById('hub')) return;
    carregaDados(function () {});   // catálogo disponível antes do jogo bootar
    estilo();
    var raiz = document.createElement('div');
    raiz.id = 'hub';
    document.body.appendChild(raiz);
    criaTela('login', 'largada_s20261116_v3.webp', 'DRAG RACER V4', 'ACESSO');
    criaTela('menu', 'garagem_s20261116_v3.webp', 'HUB · AMBIENTES', 'MENU');
    // JOGAR (22/11): a bifurcação carro/moto exigida pelo dono no fluxo de entrada.
    criaTela('jogar', 'precorrida_s20261116_v3.webp', 'ESCOLHA O MODO', 'JOGAR');
    criaTela('pre', 'precorrida_s20261116_v3.webp', 'PRÉ-CORRIDA', 'ANTES DE LARGAR');
    criaTela('dino', 'motor_s20261116_v3.webp', 'DINAMÔMETRO', 'O MOTOR NO PAPEL');
    criaTela('loja', '/arte/lote/lote1/env-002-oficina-dia.webp', 'LOJA & PREPARAÇÃO', 'O QUE EXISTE HOJE');
    criaTela('ranking', 'resultado_s20261116_v3.webp', 'RANKING', 'RECORDES LOCAIS');
    criaTela('perfil', 'garagem_s20261116_v3.webp', 'PERFIL', 'SEU PILOTO');
    // LABORATÓRIO (21/11 — ordem do dono: "coloca um botão no menu pra eu acessar o
    // laboratório de inércia e de som da moto"). Arte do boxe: é bancada, não corrida.
    criaTela('lab', '/arte/lote/lote1/env-016-boxes.webp', 'LABORATÓRIO', 'BANCADA DA MOTO');
    // O OVERLAY DE BOOT (#carregando) TEM z-index 60 — ACIMA do hub (46). Medido 16/11:
    // quando o boot não fecha (GLB/engine lento), ele fica POR CIMA do login e engole
    // o clique do ENTRAR ("cliquei e nada"). Aqui ele é baixado no momento em que o
    // hub monta — o hub é a porta, ele manda.
    var boot = document.getElementById('carregando');
    if (boot) { boot.classList.add('some'); boot.style.display = 'none'; boot.style.pointerEvents = 'none'; }
    // a tela de login é a porta: entra no boot
    document.addEventListener('click', function (ev) {
    var bt = ev.target && ev.target.closest ? ev.target.closest('.hb-tela[data-tela="login"] .hb-bt') : null;
    if (bt && /ENTRAR/i.test(bt.textContent || '')) HUB.abre('menu');   // rede de seguranca
  }, true);
  HUB.abre('login');
  };

  // ============================================================ NAVEGAÇÃO SÓ-TECLADO
  // ORDEM DO DONO (18/11): "para jogos é mais legal texto clicável do que botões; no
  // computador o jogador tem de conseguir ir e vir, selecionar tudo e jogar sem mouse".
  // REFERÊNCIA: Drag Racer V3 (o SWF baixado em /root/_video_ref/dr3.swf) — menu inteiro
  // é lista de TEXTO, item selecionado ganha destaque e descrição, ENTER age, e o
  // "PRESS SPACE TO SKIP" já diz que o teclado é o controle. É o que se copia aqui.
  // CONFLITO RESOLVIDO: no jogo as SETAS acionam acelerador/freio. Por isso a navegação
  // só vale enquanto o #hub está com a classe .on; durante a corrida o teclado é do carro.
  var SEL = {};
  function telaAtiva() {
    var raiz = document.getElementById('hub');
    if (!raiz || !raiz.classList.contains('on')) return null;
    return raiz.querySelector('.hb-tela.on');
  }
  function itensDaTela() {
    var tela = telaAtiva();
    if (!tela) return [];
    var lista = [].slice.call(tela.querySelectorAll('.hb-bt, .hb-voltar')).filter(function (e) {
      var r = e.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    });
    // ORDEM DE LEITURA (medido 18/11): o "← VOLTAR" vem primeiro no DOM (mora no cabeçalho)
    // e o foco inicial nascia nele — o jogador apertava ENTER e saía da tela. Voltar vai
    // para o FIM da fila; a ação principal fica em primeiro.
    var voltar = lista.filter(function (e) { return e.classList.contains('hb-voltar'); });
    var resto = lista.filter(function (e) { return !e.classList.contains('hb-voltar'); });
    return resto.concat(voltar);
  }
  // Colunas do grupo (grade de 2 colunas na janela baixa): seta ↓ tem de descer uma LINHA,
  // não andar uma casa para o lado.
  function colunas(itens, i) {
    var y = Math.round(itens[i].getBoundingClientRect().y);
    var n = 0;
    for (var k = 0; k < itens.length; k++) {
      if (Math.abs(Math.round(itens[k].getBoundingClientRect().y) - y) < 6) n++;
    }
    return n > 1 ? n : 1;
  }
  function pinta() {
    var tela = telaAtiva(), itens = itensDaTela();
    if (!tela || !itens.length) return [];
    var nome = tela.getAttribute('data-tela');
    var i = SEL[nome] || 0;
    if (i > itens.length - 1) i = itens.length - 1;
    if (i < 0) i = 0;
    SEL[nome] = i;
    itens.forEach(function (e, n) { e.classList.toggle('sel', n === i); });
    return itens;
  }
  function foca(i) {
    var itens = pinta();
    if (!itens.length) return;
    var nome = telaAtiva().getAttribute('data-tela');
    var n = itens.length;
    SEL[nome] = ((i % n) + n) % n;      // dá a volta, como menu de console
    itens = pinta();
    var alvo = itens[SEL[nome]];
    try { alvo.focus({ preventScroll: true }); } catch (e) { try { alvo.focus(); } catch (e2) {} }
    try { alvo.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
  }
  function age() {
    var itens = pinta();
    if (!itens.length) return;
    var i = SEL[telaAtiva().getAttribute('data-tela')] || 0;
    var alvo = itens[i];
    if (alvo) alvo.click();
  }
  HUB.foco = foca;      // exposto para prova automatizada (Playwright)
  HUB.sel = function () { return pinta(); };

  document.addEventListener('keydown', function (ev) {
    var tela = telaAtiva();
    if (!tela) return;                              // corrida: teclado pertence ao carro
    var alvo = ev.target;
    if (alvo && /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName)) return;   // sliders do lab/pre
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var k = ev.key, itens = itensDaTela();
    if (!itens.length) return;
    var nome = tela.getAttribute('data-tela');
    var cols = colunas(itens, SEL[nome] || 0);
    var passo = k === 'ArrowDown' ? cols
              : k === 'ArrowUp' ? -cols
              : k === 'ArrowRight' ? 1
              : k === 'ArrowLeft' ? -1 : 0;
    if (passo) {
      ev.preventDefault(); ev.stopPropagation();
      foca((SEL[nome] || 0) + passo);
      return;
    }
    if (k === 'Home' || k === 'End') {
      ev.preventDefault(); ev.stopPropagation();
      foca(k === 'Home' ? 0 : itens.length - 1);
      return;
    }
    if (k === 'Enter' || k === ' ' || k === 'Spacebar' || k === 'NumpadEnter') {
      ev.preventDefault(); ev.stopPropagation();
      age();
      return;
    }
    if (k === 'Escape' || k === 'Backspace') {
      ev.preventDefault(); ev.stopPropagation();
      var v = tela.querySelector('.hb-voltar');
      if (v) v.click();
      return;
    }
    if (k === 'Tab') { setTimeout(function () { sincronizaComFoco(); }, 0); return; }
  }, true);

  // Tab continua funcionando (acessibilidade): o destaque acompanha quem recebeu o foco.
  function sincronizaComFoco() {
    var tela = telaAtiva();
    if (!tela) return;
    var itens = itensDaTela();
    var nome = tela.getAttribute('data-tela');
    var n = itens.indexOf(document.activeElement);
    if (n >= 0) { SEL[nome] = n; pinta(); }
  }
  document.addEventListener('focusin', function () { sincronizaComFoco(); }, true);

  // ao abrir uma tela, o foco nasce no primeiro item (nunca em lugar nenhum)
  var ABRE_ANTES = HUB.abre;
  HUB.abre = function (nome) {
    var r = ABRE_ANTES.apply(HUB, arguments);
    if (r) {
      SEL[nome] = 0;
      setTimeout(function () {
        if (telaAtiva() !== telas[nome]) return;
        // foco nasce na AÇÃO PRIMÁRIA da tela: LARGAR na pré-corrida, ENTRAR no login,
        // primeiro item do menu nas demais. Nunca no "← VOLTAR".
        var itens = itensDaTela();
        var prim = -1;
        for (var i = 0; i < itens.length; i++) {
          if (itens[i].classList.contains('hb-largar')) { prim = i; break; }
        }
        foca(prim >= 0 ? prim : 0);
      }, 30);
    }
    return r;
  };

  window.HUB = HUB;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { HUB.monta(); });
  } else {
    HUB.monta();
  }
})();
