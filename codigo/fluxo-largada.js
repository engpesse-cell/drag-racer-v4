// fluxo-largada.js — o fluxo de quem entra em bancada.listerfy.com.br
//
// ORDEM DO DONO (21/11): "o fluxo de quem acessa o bancada.listerfy.com.br tem que ser:
// acessa a tela principal > entrar > escolhe a pista > escolhe o veiculo > jogar".
//
// A tela principal e o "entrar" ja existem (ui.js, tela de Entrada). O que nao existia
// era a escolha de PISTA e o jogo de verdade: a tela de corrida do ui.js rodava em
// modo demonstracao (demo.js). Aqui os dois passos sao reais:
//
//   pista   -> 3 cenarios que o motor aplica de fato (Cenario.pista no cenario.js)
//   veiculo -> os carros com carroceria 3D propria + a Hayabusa
//   jogar   -> /antigo.html?carro=<id>&pista=<id>&auto=1  (motor 3D, fisica e som reais)
//
// Nada de tela falsa: cada card so lista o que existe no motor.
window.FluxoLargada = (function () {
  'use strict';

  var PISTAS = [
    { id: 'rota66', nome: 'Rota 66', sub: 'Deserto · meio-dia · asfalto quente',
      desc: 'Beira de estrada com postes de telefone, cactos e morros ao longe. É o mapa novo.', arte: 'deserto' },
    { id: 'aeroporto', nome: 'Aeroporto', sub: 'Noite · pista molhada · refletores',
      desc: 'Asfalto escuro, refletores altos e neblina baixa. Pista de arrancada clássica.', arte: 'noite' },
    { id: 'litoral', nome: 'Litoral', sub: 'Fim de tarde · maresia · areia clara',
      desc: 'Sol baixo no horizonte, areia branca dos dois lados e vento de través.', arte: 'praia' }
  ];

  // so entra na lista o veiculo que TEM carroceria 3D no acervo (carro3d) ou a moto
  var VEICULOS = [
    { id: 'busa', nome: 'Suzuki Hayabusa', sub: 'GSX1300R · 252 cv · 6 marchas', tag: 'MOTO' },
    { id: 'ferrari', nome: 'Ferrari 458 Italia', sub: 'V8 4.5 · 570 cv', tag: 'CARRO' },
    { id: 'corvette', nome: 'Corvette Z06', sub: 'LS7 7.0 V8 · 505 cv', tag: 'CARRO' },
    { id: 'ej25', nome: 'Impreza WRX STi', sub: 'EJ25 turbo · AWD', tag: 'CARRO' }
    // 'lfa' saiu do card (21/11): nao existe ficha de Lexus LFA em carros.json nem
    // malha com esse id no jogo — o card levava a um JOGAR que nao carregava nada.
  ];

  // MODOS (21/11): a arrancada de 402 m e o modo novo "rua livre" — mesma fisica,
  // mesmo carro, mas sem arvore, sem meta e com a pista em fita infinita (rota 66).
  var MODOS = [
    { id: 'corrida', nome: 'Arrancada', sub: '402 m · árvore de largada · rival', art: 'corrida' },
    { id: 'livre', nome: 'Rua livre', sub: 'sem meta · roda sem fim · só o trânsito', art: 'livre' }
  ];

  var pistaEscolhida = 'rota66', carroEscolhido = 'busa', aberto = false, modoEscolhido = 'corrida';

  function css() {
    if (document.getElementById('fx-css')) return;
    var s = document.createElement('style');
    s.id = 'fx-css';
    s.textContent = [
      '#fx{position:fixed;inset:0;z-index:9000;background:#0b0d11;color:#f4f1ea;display:none;',
      '  font-family:Inter,system-ui,sans-serif;overflow:auto}',
      '#fx.on{display:block}',
      '#fx .fx-topo{display:flex;justify-content:space-between;align-items:center;padding:22px 32px;border-bottom:1px solid #23262d}',
      '#fx .fx-marca{font-weight:800;letter-spacing:.22em;font-size:13px}',
      '#fx .fx-marca i{color:#d1483f;font-style:normal}',
      '#fx .fx-passo{font-size:11px;letter-spacing:.18em;color:#8b8f98;text-transform:uppercase}',
      '#fx .fx-corpo{padding:26px 32px 40px;max-width:1240px;margin:0 auto}',
      '#fx h2{font-size:22px;margin:0 0 4px}',
      '#fx .fx-sub{color:#9aa0aa;font-size:13px;margin:0 0 18px}',
      '#fx .fx-grade{display:grid;gap:14px}',
      '#fx .fx-pistas{grid-template-columns:repeat(3,1fr)}',
      '#fx .fx-modos{grid-template-columns:repeat(2,1fr)}',
      '#fx .fx-arte[data-a=corrida]{background:linear-gradient(#0e131c 0%,#3a3f47 55%,#15181d 100%)}',
      '#fx .fx-arte[data-a=livre]{height:104px;background:linear-gradient(#8fb3d2 0%,#d8c49a 50%,#b79263 100%)}',
      '#fx .fx-carros{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}',
      '#fx .fx-card{background:#14171d;border:1px solid #272b33;border-radius:12px;padding:0;',
      '  text-align:left;color:inherit;cursor:pointer;overflow:hidden;transition:border-color .15s,transform .15s}',
      '#fx .fx-card:hover{border-color:#4a505c;transform:translateY(-2px)}',
      '#fx .fx-card.on{border-color:#d1483f;box-shadow:0 0 0 1px #d1483f inset}',
      '#fx .fx-arte{height:104px;position:relative}',
      '#fx .fx-arte[data-a=deserto]{background:linear-gradient(#7fa8c9 0%,#c9b98e 55%,#b79263 100%)}',
      '#fx .fx-arte[data-a=noite]{background:linear-gradient(#0e131c 0%,#1b2532 60%,#2a3340 100%)}',
      '#fx .fx-arte[data-a=praia]{background:linear-gradient(#e8a05f 0%,#d97f57 45%,#cdb59a 100%)}',
      '#fx .fx-arte:after{content:"";position:absolute;left:0;right:0;bottom:0;height:26px;',
      '  background:repeating-linear-gradient(90deg,#2d3138 0 14px,#3a3f47 14px 16px)}',
      '#fx .fx-arte[data-a=deserto]:after{background:repeating-linear-gradient(90deg,#3a3a3a 0 14px,#4a4a4a 14px 16px)}',
      '#fx .fx-arte[data-a=noite]:after{background:repeating-linear-gradient(90deg,#20252c 0 14px,#2b313a 14px 16px)}',
      '#fx .fx-arte[data-a=praia]:after{background:repeating-linear-gradient(90deg,#4a4640 0 14px,#565049 14px 16px)}',
      '#fx .fx-txt{padding:12px 14px 14px}',
      '#fx .fx-txt b{display:block;font-size:15px;margin-bottom:3px}',
      '#fx .fx-txt small{color:#9aa0aa;font-size:12px;line-height:1.45;display:block}',
      '#fx .fx-tag{display:inline-block;font-size:10px;letter-spacing:.14em;padding:2px 6px;border-radius:4px;',
      '  background:#23272f;color:#b9bfc9;margin-bottom:6px}',
      '#fx .fx-tag.moto{background:#3a2220;color:#e8907f}',
      '#fx .fx-pe{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:26px;',
      '  border-top:1px solid #23262d;padding-top:18px}',
      '#fx .fx-resumo{font-size:13px;color:#9aa0aa}',
      '#fx .fx-resumo b{color:#f4f1ea}',
      '#fx .fx-jogar{background:#d1483f;color:#fff;border:0;border-radius:10px;padding:14px 34px;',
      '  font-weight:700;letter-spacing:.10em;font-size:13px;cursor:pointer}',
      '#fx .fx-jogar:hover{background:#e2574c}',
      '#fx .fx-voltar{background:none;border:1px solid #2b3038;color:#c8cdd5;border-radius:8px;',
      '  padding:8px 14px;font-size:12px;cursor:pointer}',
      '#fx .fx-menu{background:none;border:0;color:#8b8f98;font-size:12px;cursor:pointer;text-decoration:underline}'
    ].join('');
    document.head.appendChild(s);
  }

  function html() {
    var pistas = PISTAS.map(function (p) {
      return '<button class="fx-card' + (p.id === pistaEscolhida ? ' on' : '') + '" data-pista="' + p.id + '">' +
        '<div class="fx-arte" data-a="' + p.arte + '"></div>' +
        '<div class="fx-txt"><b>' + p.nome + '</b><small>' + p.sub + '<br>' + p.desc + '</small></div></button>';
    }).join('');
    var carros = VEICULOS.map(function (c) {
      return '<button class="fx-card' + (c.id === carroEscolhido ? ' on' : '') + '" data-carro="' + c.id + '">' +
        '<div class="fx-txt"><span class="fx-tag' + (c.tag === 'MOTO' ? ' moto' : '') + '">' + c.tag + '</span>' +
        '<b>' + c.nome + '</b><small>' + c.sub + '</small></div></button>';
    }).join('');
    var modos = MODOS.map(function (m) {
      return '<button class="fx-card' + (m.id === modoEscolhido ? ' on' : '') + '" data-modo="' + m.id + '">' +
        '<div class="fx-arte" data-a="' + m.art + '"></div>' +
        '<div class="fx-txt"><b>' + m.nome + '</b><small>' + m.sub + '</small></div></button>';
    }).join('');
    return '<div class="fx-topo"><div class="fx-marca">ARRANCADA <i>/</i> BANCADA</div>' +
      '<div class="fx-passo">Passo 1 de 2 · modo, pista e veículo</div></div>' +
      '<div class="fx-corpo">' +
      '<h2>Escolha o modo</h2><p class="fx-sub">Arrancada é a prova de 402 m. Rua livre é rodar sem meta, na Rota 66, sem fim.</p>' +
      '<div class="fx-grade fx-modos">' + modos + '</div>' +
      '<h2 style="margin-top:30px">Escolha a pista</h2><p class="fx-sub">O cenário muda de verdade na pista: céu, chão e beira.</p>' +
      '<div class="fx-grade fx-pistas">' + pistas + '</div>' +
      '<h2 style="margin-top:30px">Escolha o veículo</h2><p class="fx-sub">Só aparece o que tem modelo 3D no acervo.</p>' +
      '<div class="fx-grade fx-carros">' + carros + '</div>' +
      '<div class="fx-pe"><div class="fx-resumo">Modo <b id="fx-rm">' + nomeModo() + '</b> · Pista <b id="fx-rp">' + nomePista() + '</b> · Veículo <b id="fx-rc">' + nomeCarro() + '</b></div>' +
      '<div style="display:flex;gap:12px;align-items:center">' +
      '<button class="fx-menu" id="fx-menu">menu completo</button>' +
      '<button class="fx-voltar" id="fx-voltar">Voltar</button>' +
      '<button class="fx-jogar" id="fx-jogar">JOGAR →</button></div></div></div>';
  }

  function nomePista() { for (var i = 0; i < PISTAS.length; i++) if (PISTAS[i].id === pistaEscolhida) return PISTAS[i].nome; return pistaEscolhida; }
  function nomeModo() { for (var i = 0; i < MODOS.length; i++) if (MODOS[i].id === modoEscolhido) return MODOS[i].nome; return modoEscolhido; }
  function nomeCarro() { for (var i = 0; i < VEICULOS.length; i++) if (VEICULOS[i].id === carroEscolhido) return VEICULOS[i].nome; return carroEscolhido; }

  function abre() {
    css();
    var el = document.getElementById('fx');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fx';
      document.body.appendChild(el);
    }
    el.innerHTML = html();
    el.classList.add('on');
    aberto = true;

    el.addEventListener('click', function (ev) {
      var alvo = ev.target.closest('[data-pista],[data-carro],[data-modo],#fx-jogar,#fx-voltar,#fx-menu');
      if (!alvo) return;
      if (alvo.dataset.pista) { pistaEscolhida = alvo.dataset.pista; }
      else if (alvo.dataset.carro) { carroEscolhido = alvo.dataset.carro; }
      else if (alvo.dataset.modo) { modoEscolhido = alvo.dataset.modo; }
      else if (alvo.id === 'fx-jogar') { jogar(); return; }
      else if (alvo.id === 'fx-voltar') { fecha(); return; }
      else if (alvo.id === 'fx-menu') {
        // menu completo da ui.js: caminho de quem quer garagem/loja/dinamômetro
        fecha();
        try { window.ARRANCADA_ACOES && ARRANCADA_ACOES.trocarTela('menu'); } catch (e) {}
        return;
      }
      el.innerHTML = html();
    });
  }

  function fecha() {
    var el = document.getElementById('fx');
    if (el) el.classList.remove('on');
    aberto = false;
  }

  function jogar() {
    // O motor 3D lê carro/pista/modo da URL. auto=1 cai direto na árvore (corrida)
    // ou na rua livre, sem passar pela garagem.
    var u = '/antigo.html?carro=' + encodeURIComponent(carroEscolhido) +
            '&pista=' + encodeURIComponent(pistaEscolhida) + '&auto=1' +
            (modoEscolhido === 'livre' ? '&modo=livre' : '');
    try { localStorage.setItem('arrancada:escolha', JSON.stringify({ carro: carroEscolhido, pista: pistaEscolhida, modo: modoEscolhido })); } catch (e) {}
    location.href = u;
  }

  // intercepta o "Entrar na pista" da tela de Entrada (login) da ui.js. Sem isto o
  // jogador entra num menu de demonstração e nunca chega no motor.
  function intercepta() {
    document.addEventListener('submit', function (ev) {
      var f = ev.target;
      if (!f || f.id !== 'entrada') return;
      ev.preventDefault();
      ev.stopPropagation();
      var nome = (f.querySelector('#piloto') || {}).value || 'piloto';
      try { localStorage.setItem('arrancada:piloto', nome); } catch (e) {}
      abre();
    }, true);
    // atalho: se a ui.js já estiver em outra tela, o botão do menu também abre o fluxo
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('button,a');
      if (!a || !/entrar na pista/i.test(a.textContent || '')) return;
      if (a.closest('#fx')) return;
      ev.preventDefault(); ev.stopPropagation(); abre();
    }, true);
    // retomada: voltar do jogo (botão voltar do navegador) reabre a escolha
    var salvo = null;
    try { salvo = JSON.parse(localStorage.getItem('arrancada:escolha') || 'null'); } catch (e) {}
    if (salvo && salvo.carro) carroEscolhido = salvo.carro;
    if (salvo && salvo.pista) pistaEscolhida = salvo.pista;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', intercepta);
  else intercepta();

  return {
    abre: abre, fecha: fecha, jogar: jogar,
    pista: function () { return pistaEscolhida; },
    carro: function () { return carroEscolhido; },
    get aberto() { return aberto; }
  };
})();
