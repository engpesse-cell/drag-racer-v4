// moto-online.js — multiplayer do MODO MOTO (drag racer v4)
// Usa o servidor que ja esta no ar: wss://<host>/rt (bancada-online, porta 8787).
// Protocolo do servidor (server.js): hello -> welcome, 'online' (presenca),
// invite -> invite, accept -> race_start{room,dist,startAt,rival}, tick -> rival,
// result -> race_result.
//
// Nada de fisica aqui: o rival e' fantasma, a posicao vem do servidor e o
// moto-v4.js desenha. Minha posicao sai de MOTO4.estado().
(function () {
  'use strict';

  var WS_URL = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/rt';
  var DIST_CORRIDA = 1609;          // 1 milha, mesma distancia do servidor

  var O = {
    ws: null, id: null, nick: null, conectado: false, estado: 'off',
    pilotos: [], convite: null, sala: null, rivalNick: null, ultimoTick: 0,
    fimEnviado: false, log: []
  };

  var el = {};   // pedacos de DOM
  var _ultimaLista = null;   // ultima lista de pilotos pintada (evita reescrever o DOM 60x/s)

  function $(id) { return document.getElementById(id); }
  function agora() { return performance.now(); }
  function nota(txt) {
    O.log.push({ t: Date.now(), txt: txt });
    if (O.log.length > 40) O.log.shift();
    console.log('[moto-online] ' + txt);
  }

  // ---------------------------------------------------------------- CSS
  // DESIGN DE JOGO DE CORRIDA (dono, 23/11): a caixa antiga era mono 11px + letter-spacing .16em
  // + border-radius 3px + borda 1px cinza + botao de CONTORNO dourado — o clichê de interface
  // gerada por IA (fonte de terminal, card arredondado de fio fino, acento usado como contorno em
  // vez de cor). Linguagem de corrida se faz com: familia condensada em caixa alta, chapa de
  // canto chanfrado (0 raio), acento como CHAPA cheia, hierarquia por peso e uma unica faixa
  // de equipe na borda. Numero/tempo pode ser mono; rotulo de painel, nao.
  function injetaCss() {
    if (document.getElementById('moCss')) return;
    var st = document.createElement('style');
    st.id = 'moCss';
    st.textContent = [
      '#motoOnline{position:fixed;left:18px;top:52px;z-index:127;display:none;width:238px;',
      '  padding:0 12px 12px;background:linear-gradient(180deg,rgba(17,20,25,.97),rgba(10,12,16,.97));',
      '  clip-path:polygon(0 0,calc(100% - 15px) 0,100% 15px,100% 100%,0 100%);',
      '  box-shadow:0 20px 44px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.045) inset;',
      '  font-family:"Barlow Condensed",Arial,sans-serif;user-select:none;color:#e9edf1}',
      '#motoOnline::before{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:#e9a63e}',
      '#motoOnline::after{content:"";position:absolute;left:3px;right:0;top:0;height:1px;background:rgba(255,255,255,.08)}',
      '.moCab{display:flex;align-items:center;justify-content:space-between;padding:12px 0 8px}',
      '.moRot{font:700 13px/1 "Barlow Condensed",Arial;letter-spacing:.05em;text-transform:uppercase}',
      '.moChip{font:600 10px/1 "Barlow Condensed",Arial;letter-spacing:.13em;text-transform:uppercase;',
      '  padding:4px 7px 3px;background:#22272e;color:#79818b}',
      '.moChip.on{background:#5cc47b;color:#07130c}',
      '.moChip.erro{background:#d2543f;color:#fff}',
      '#moNick{display:block;width:100%;margin:0;background:none;border:0;border-bottom:1px solid #333941;',
      '  border-radius:0;padding:7px 1px 6px;color:#fff;font:600 17px/1 "Barlow Condensed",Arial;',
      '  letter-spacing:.055em;text-transform:uppercase;outline:none}',
      '#moNick::placeholder{color:#5a616b}',
      '#moNick:focus{border-bottom-color:#e9a63e}',
      '.moBt{display:block;width:100%;margin-top:11px;padding:10px 10px 9px;border:0;border-radius:0;',
      '  cursor:pointer;background:#e9a63e;color:#0b0d10;font:700 13px/1 "Barlow Condensed",Arial;',
      '  letter-spacing:.085em;text-transform:uppercase;text-align:center;',
      '  clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%);',
      '  transition:background .12s linear,color .12s linear}',
      '.moBt:hover{background:#f4f6f8}',
      '.moBt:active{background:#c98a2b}',
      '.moBt2{display:block;width:100%;margin-top:9px;padding:7px 1px 6px;border:0;border-bottom:1px solid #333941;',
      '  border-radius:0;background:none;cursor:pointer;color:#b9c0c8;text-align:left;',
      '  font:700 11px/1 "Barlow Condensed",Arial;letter-spacing:.1em;text-transform:uppercase;',
      '  transition:color .12s linear,border-color .12s linear}',
      '.moBt2:hover{color:#fff;border-bottom-color:#e9a63e}',
      '.moDica{color:#6d747e;font:600 10px/1.5 "Barlow Condensed",Arial;letter-spacing:.07em;',
      '  text-transform:uppercase;margin-top:8px}',
      '.moVazio{color:#8a919b;font:600 11px/1.5 "Barlow Condensed",Arial;letter-spacing:.06em;',
      '  text-transform:uppercase;padding-top:2px}',
      '.moP{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 1px 6px;',
      '  border-top:1px solid #22272e;cursor:pointer;transition:background .1s linear}',
      '.moP:hover{background:rgba(233,166,62,.09)}',
      '.moPnome{font:600 14px/1 "Barlow Condensed",Arial;letter-spacing:.04em;text-transform:uppercase}',
      '.moPacao{font:700 10px/1 "Barlow Condensed",Arial;letter-spacing:.14em;text-transform:uppercase;color:#e9a63e}',
      '#motoOnlineTopo{position:fixed;left:0;right:0;top:74px;z-index:127;display:none;text-align:center;',
      '  color:#f2f4f6;font:700 14px/1 "Barlow Condensed",Arial;letter-spacing:.11em;text-transform:uppercase;',
      '  text-shadow:0 2px 16px #000;pointer-events:none}'
    ].join('');
    document.head.appendChild(st);
  }

  // ---------------------------------------------------------------- DOM
  function montaUI() {
    if (el.painel) return;
    injetaCss();
    el.painel = document.createElement('div');
    el.painel.id = 'motoOnline';
    el.painel.innerHTML =
      '<div class="moCab">' +
        '<span class="moRot">Online</span>' +
        '<span id="moEstado" class="moChip">off</span>' +
      '</div>' +
      '<div id="moEntrada">' +
        '<input id="moNick" maxlength="14" placeholder="Seu apelido" autocomplete="off" spellcheck="false">' +
        '<button type="button" id="moEntrar" class="moBt">Entrar online</button>' +
      '</div>' +
      '<div id="moLista" style="display:none"></div>' +
      '<div id="moDica" class="moDica"></div>';
    document.body.appendChild(el.painel);

    el.estado = $('moEstado'); el.entrada = $('moEntrada'); el.lista = $('moLista');
    el.nick = $('moNick'); el.dica = $('moDica');

    el.nick.value = (localStorage.getItem('moto.online.nick') || '').toUpperCase();
    $('moEntrar').addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); conecta();
    });
    el.nick.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') conecta();
    });

    // overlay de convite / largada / gap
    el.topo = document.createElement('div');
    el.topo.id = 'motoOnlineTopo';
    el.topo.style.display = 'none';   // posicao/tipo no #motoOnlineTopo do injetaCss()
    document.body.appendChild(el.topo);
  }

  function pinta() {
    if (!el.painel) return;
    el.painel.style.display = window.MOTO4 && window.MOTO4.estado().aberto ? 'block' : 'none';
    if (!el.painel.style.display || el.painel.style.display === 'none') return;

    el.estado.textContent = O.estado;
    // estado como ETIQUETA CHEIA (verde = dentro, vermelho = erro, cinza = fora). Antes era
    // uma palavra de 11 px em cinza/cor: informacao de estado que ninguem ve' no meio da pista.
    el.estado.className = 'moChip' + (O.conectado ? ' on' : (O.estado === 'erro' ? ' erro' : ''));
    el.entrada.style.display = O.conectado ? 'none' : 'block';

    if (!O.conectado) { el.lista.style.display = 'none'; }
    else {
      el.lista.style.display = 'block';
      var outros = O.pilotos.filter(function (p) { return p.id !== O.id; });
      // pinta() roda TODO QUADRO: sem esta chave o innerHTML era reescrito 60x por
      // segundo e o "LINK COPIADO" do botao sumia no quadro seguinte.
      var chave = outros.length ? outros.map(function (p) { return p.id + '|' + (p.nick || '') + '|' + (p.car || ''); }).join(',') : 'vazio';
      if (chave === _ultimaLista) { /* nada mudou */ }
      else if (!outros.length) {
        _ultimaLista = chave;
        // Convite so' existe se o amigo estiver na MESMA pista (mesma lista). Sem lista,
        // o que resolve e' mandar o link — entao o link tem que ser clicavel.
        el.lista.innerHTML = '<div class="moVazio">Ninguem mais na pista.<br>Manda o link pro seu amigo.</div>' +
          '<button type="button" id="moLink" class="moBt2">Copiar link</button>';
        var btn = $('moLink');
        if (btn) btn.onclick = function (e) {
          e.preventDefault(); e.stopPropagation();
          var url = location.origin + '/jogo.html?moto=1&auto=1';
          var ok = false;
          try { if (navigator.clipboard) { navigator.clipboard.writeText(url); ok = true; } } catch (er) {}
          if (!ok) {
            var ta = document.createElement('textarea');
            ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
            document.body.appendChild(ta); ta.select();
            try { ok = document.execCommand('copy'); } catch (er) {}
            document.body.removeChild(ta);
          }
          btn.textContent = ok ? 'LINK COPIADO' : 'COPIE: ' + url;
        };
      } else {
        _ultimaLista = chave;
        el.lista.innerHTML = outros.map(function (p) {
          return '<div data-id="' + p.id + '" class="moP">' +
            '<span class="moPnome">' + (p.nick || '?') + '</span>' +
            '<span class="moPacao">correr</span></div>';
        }).join('');
        Array.prototype.forEach.call(el.lista.querySelectorAll('.moP'), function (row) {
          row.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            convida(row.getAttribute('data-id'));
          });
        });
      }
    }

    // faixa do topo: convite > largada > gap
    if (O.convite) {
      el.topo.style.display = 'block';
      el.topo.innerHTML = (O.convite.de || '?') + ' te chamou para correr' +
        '<button type="button" id="moAceita" class="moBt" style="display:inline-block;width:auto;' +
        'margin:0 0 0 10px;vertical-align:middle">Aceitar</button>' +
        '<button type="button" id="moRecusa" class="moBt2" style="display:inline-block;width:auto;' +
        'margin:0 0 0 6px;vertical-align:middle;border-bottom:0">Recusar</button>';
      $('moAceita').onclick = function (e) { e.stopPropagation(); aceita(); };
      $('moRecusa').onclick = function (e) { e.stopPropagation(); recusa(); };
    } else if (window.MOTO4) {
      var est = window.MOTO4.estado();
      if (est.conta > 0 && est.corrida) {
        el.topo.style.display = 'block';
        el.topo.innerHTML = est.conta > 0.3
          ? 'LARGADA EM ' + Math.ceil(est.conta)
          : 'GO!';
      } else if (est.corrida && !est.corrida.et) {
        var gap = est.rival ? (est.rival.dist - est.dist) : 0;
        el.topo.style.display = 'block';
        el.topo.innerHTML = (O.rivalNick || 'RIVAL') + ' ' +
          (gap >= 0 ? '+' : '') + gap.toFixed(0) + ' m &nbsp;·&nbsp; FALTAM ' +
          est.corrida.faltam.toFixed(0) + ' m';
      } else if (est.corrida && est.corrida.et) {
        el.topo.style.display = 'block';
        el.topo.innerHTML = 'CHEGOU · ' + est.corrida.et.toFixed(2) + ' s';
      } else { el.topo.style.display = 'none'; }
    }
  }

  // ---------------------------------------------------------------- REDE
  function conecta() {
    var nick = (el.nick && el.nick.value || '').trim().toUpperCase().slice(0, 14);
    if (nick.length < 3) {
      if (el.dica) el.dica.textContent = 'nome com 3 letras ou mais';
      return;
    }
    localStorage.setItem('moto.online.nick', nick);
    O.nick = nick;
    O.estado = 'conectando';
    if (el.dica) el.dica.textContent = '';
    try {
      O.ws = new WebSocket(WS_URL);
    } catch (e) { O.estado = 'erro'; nota('ws: ' + e.message); return; }

    O.ws.onopen = function () {
      O.conectado = true; O.estado = 'na pista';
      O.ws.send(JSON.stringify({ type: 'hello', nick: O.nick, car: 'hayabusa' }));
      nota('conectado como ' + O.nick);
    };
    O.ws.onclose = function () {
      O.conectado = false; O.estado = 'off';
      nota('desconectado');
      setTimeout(function () { if (!O.conectado && window.MOTO4 && window.MOTO4.estado().aberto) conecta(); }, 4000);
    };
    O.ws.onerror = function () { O.estado = 'erro'; };
    O.ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      recebe(m);
    };
  }

  function envia(o) {
    if (O.ws && O.ws.readyState === 1) { O.ws.send(JSON.stringify(o)); return true; }
    return false;
  }

  function convida(id) {
    if (!O.conectado) return;
    envia({ type: 'invite', to: id, wager: 0, dist: DIST_CORRIDA });
    nota('convite enviado');
    if (el.dica) el.dica.textContent = 'convite enviado...';
  }

  function aceita() {
    if (!O.convite) return;
    envia({ type: 'accept', from: O.convite.from, wager: 0, dist: DIST_CORRIDA });
    O.convite = null;
  }

  function recusa() {
    if (O.convite) envia({ type: 'decline', from: O.convite.from });
    O.convite = null;
  }

  function recebe(m) {
    if (!m || !m.type) return;
    if (m.type === 'welcome') { O.id = m.id; O.nick = m.nick; nota('id ' + m.id); return; }
    if (m.type === 'kicked') { O.estado = 'outra janela'; try { O.ws.close(); } catch (e) {} return; }
    if (m.type === 'online') { O.pilotos = m.list || []; return; }
    if (m.type === 'invite') {
      O.convite = { from: m.from, de: m.fromNick };
      return;
    }
    if (m.type === 'declined') { if (el.dica) el.dica.textContent = 'recusou'; return; }
    if (m.type === 'err') { if (el.dica) el.dica.textContent = m.msg || 'erro'; return; }
    if (m.type === 'race_start') {
      O.sala = m.room; O.rivalNick = m.rival; O.fimEnviado = false; O.convite = null;
      if (window.MOTO4) {
        if (!window.MOTO4.estado().aberto) window.MOTO4.abre();
        window.MOTO4.entraCorrida(m.dist, m.startAt);
      }
      nota('largada ' + m.room + ' contra ' + m.rival);
      return;
    }
    if (m.type === 'rival') {
      if (window.MOTO4) window.MOTO4.setRival({ dist: m.dist, kmh: m.kmh });
      return;
    }
    if (m.type === 'race_result') {
      // O servidor manda o ID do vencedor ('c17'), nao o apelido: mostrar id cru na
      // tela e' o mesmo que nao dizer nada. QUEM GANHOU e' o que o jogador le.
      var euGanhei = (m.winner === O.id);
      var txt = euGanhei ? 'VOCE GANHOU' : ('VENCEU ' + (O.rivalNick || 'RIVAL'));
      nota('resultado: ' + txt);
      if (el.dica) el.dica.textContent = txt;
      return;
    }
  }

  // tick posicional (5x por segundo) enquanto a corrida esta andando
  function tique() {
    if (!O.sala || !window.MOTO4) return;
    var e = window.MOTO4.estado();
    if (!e.corrida) return;
    if (agora() - O.ultimoTick < 200) return;
    O.ultimoTick = agora();
    envia({ type: 'tick', room: O.sala, dist: e.dist, kmh: e.kmh, broken: false });
    if (e.corrida.et && !O.fimEnviado) {
      O.fimEnviado = true;
      envia({ type: 'result', room: O.sala, et: e.corrida.et, react: 0, top: e.vMax, broken: false });
    }
  }

  // ---------------------------------------------------------------- LACO
  function laco() {
    requestAnimationFrame(laco);
    try { montaUI(); pinta(); tique(); } catch (e) {}
  }

  window.addEventListener('load', function () {
    montaUI();
    requestAnimationFrame(laco);
    if (window.MOTO4 && window.MOTO4.aoFim) {
      window.MOTO4.aoFim(function (r) { nota('chegou ' + r.et.toFixed(2) + ' s'); });
    }
  });

  // API para teste/console
  window.MOTO_ONLINE = {
    estado: function () {
      return { estado: O.estado, conectado: O.conectado, id: O.id, nick: O.nick,
               pilotos: O.pilotos.map(function (p) { return p.nick; }),
               sala: O.sala, rivalNick: O.rivalNick, log: O.log.slice(-8) };
    },
    conecta: conecta, convida: convida, aceita: aceita, url: WS_URL
  };
})();
