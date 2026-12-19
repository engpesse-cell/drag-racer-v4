// =====================================================================================
// inicio-boot.js — ENTRADA PELO FLUXO NOVO (22/11)
//
// O fluxo do jogador (tela inicial > modo > veículo > oponente) mora na RAIZ do domínio
// (index.html) e manda o jogador para cá com `&auto=1` já trazendo tudo decidido:
//   /jogo.html?carro=audi&modo=solo&auto=1
//
// Nesse caso o HUB antigo (login, garagem, cardápio de botões) NÃO deve aparecer: ele já
// decidiu tudo na tela anterior. Aqui só escondemos o HUB — o motor 3D sobe sozinho
// (`jogo.js` chama `iniciaUmaVez()` quando o DOM está pronto).
// =====================================================================================
(function () {
  'use strict';
  var auto = false;
  try { auto = /[?&]auto=1/.test(location.search); } catch (e) {}
  if (!auto) return;
  document.documentElement.classList.add('fluxo');
  var estilo = document.createElement('style');
  estilo.textContent = '#hub,#garagem,.hdr-entrar{display:none !important}';
  document.head.appendChild(estilo);

  var ate = Date.now() + 20000;
  var t = setInterval(function () {
    ['hub', 'garagem'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.classList.remove('on'); el.style.display = 'none'; }
    });
    if (Date.now() > ate) clearInterval(t);
  }, 120);
  window.__fluxoAuto = true;

  // ---- MOTO PELO FLUXO DA RAIZ (22/11) ------------------------------------------------
  // A tela inicial do domínio (index.html) agora oferece a Hayabusa no passo do veículo e
  // manda `?moto=1&auto=1`. Aqui NÃO se carrega o pipeline do carro (Jogo.carrega baixa 12
  // scripts e monta garagem): a moto tem boot próprio (`MOTO4.abre()`, o mesmo do botão
  // MODO MOTO), então basta chamá-lo. Antes disto a moto só existia pelo menu ANTIGO dentro
  // do jogo — quem entrava pela raiz do domínio nunca a via ("aqui não mudou nada").
  var querMoto = false;
  try { querMoto = /[?&](moto=1|carro=busa|carro=hayabusa)/.test(location.search); } catch (e) {}
  if (querMoto) {
    window.__fluxoMoto = true;
    var n = 0;
    var itM = setInterval(function () {
      n++;
      var M4 = window.MOTO4;
      if (M4 && typeof M4.abre === 'function') {
        var ok = false;
        try { ok = M4.abre(); } catch (eA) { console.log('[fluxo] moto abre falhou: ' + eA); }
        if (ok) { clearInterval(itM); console.log('[fluxo] moto aberta em ' + (n * 300) + 'ms'); return; }
      }
      if (n > 85) {  // ~25 s: o prazo do boot 3D da moto + folga
        clearInterval(itM);
        console.log('[fluxo] moto não abriu · MOTO4=' + (!!M4));
      }
    }, 300);
    window.__fluxoMotoEstado = function () { return { aberto: !!(window.MOTO4 && window.MOTO4.estado && window.MOTO4.estado().ativo), ciclos: n }; };
    return;
  }

  // O carregador (carrega-jogo.js) é SOB DEMANDA: os 12 scripts do 3D só entram quando
  // alguém chama `Jogo.carrega()` — quem chamava era o botão ENTRAR do HUB, que aqui está
  // escondido. Sem esta linha a página ficava com canvas vazio e o jogo nunca montava
  // (medido: `window.Som` indefinido por 24 s).
  var carroAlvo = 'audi';
  try { var m = /[?&]carro=([^&]+)/.exec(location.search); if (m) carroAlvo = decodeURIComponent(m[1]); } catch (e) {}

  var tentou = 0;
  (function pede() {
    if (window.Jogo && typeof Jogo.carrega === 'function') {
      try { Jogo.carrega(); } catch (e) { console.log('[fluxo] carrega falhou: ' + e); }
      setTimeout(vigia, 600);
      return;
    }
    if (++tentou < 60) setTimeout(pede, 100);
  })();

  // Depois que o 3D sobe, o jogo para na GARAGEM esperando alguém escolher um carro.
  // No fluxo novo a escolha já foi feita na tela inicial: aqui só se assume o carro e a
  // corrida começa.
  //
  // MEDIDO (22/11, 3 rodadas de probe_fluxo): não basta chamar `escolhe()` uma vez. O HUB
  // (hub.js/garagem-dom.js) continua montando a garagem DEPOIS do boot e devolve o estado
  // para 'garagem' — a corrida nunca saía. A 1ª versão "tenta até entrar" também falhava,
  // porque no primeiro instante o estado passa por 'largada' e o laço desistia achando que
  // tinha entrado. Agora é vigia: enquanto o estado estiver em 'garagem', assume o carro de
  // novo. Janela de 40 ciclos (~28 s), depois solta (aí o HUB volta a mandar).
  var ciclos = 0, assumidos = 0;
  function estadoJogo() {
    try { return window.__jogo && window.__jogo.diag ? window.__jogo.diag().estado : null; }
    catch (e) { return null; }
  }
  function vigia() {
    var j = window.__jogo;
    if (!j || typeof j.escolhe !== 'function') { setTimeout(vigia, 300); return; }
    if (estadoJogo() === 'garagem') {
      assumidos++;
      try { j.escolhe(carroAlvo); } catch (e) { console.log('[fluxo] escolhe falhou: ' + e); }
    }
    if (++ciclos < 40) setTimeout(vigia, 700);
    else console.log('[fluxo] vigia encerrada · assumidos=' + assumidos + ' · estado=' + estadoJogo());
  }
  window.__fluxoEstado = function () { return { estado: estadoJogo(), assumidos: assumidos, ciclos: ciclos }; };
})();
